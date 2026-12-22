#!/usr/bin/env python3
"""Fine-tune yolo11s.pt on the 10-class construction-site-safety dataset (Roboflow v28). Track A, problem 7 SiteGate.

Real run (1 GPU, inside phase `train`):
  python train/train_yolo.py --data-dir /root/data --out /root/hw/results/train --device 0 --epochs 12

CPU smoke rehearsal (no GPU, tiny subset):
  python train/train_yolo.py --data-dir <data> --out <scratch> --smoke        # = device cpu, 4 epochs, 40/10 images, imgsz 320

What it does
  * seed = int(sha256(NONCE)[:8], 16) (python / numpy / torch / ultralytics); data = train + valid dirs ONLY (test split never read)
  * epochs >= 10 unless --smoke; stops itself cleanly before --max-minutes (default 55; the phase limit is 60)
  * baseline.pt = the checkpoint written at the END of epoch 3 (callback on_model_save; verified through ckpt["epoch"] == 2)
  * train-log.csv (one row per optimizer step) · val-log.csv (one row per epoch, val_metric = mAP50)
  * best.pt = ultralytics best-fitness checkpoint chosen on the validation set; conf_threshold chosen on validation only
  * writes train-config.json · model-card.json · curves.png · conf-threshold-search.json
  * weights land in <out>/weights/ (so recorder.py hashes them before teardown); Ultralytics' own run dir is --project/TAG
"""
import argparse
import csv
import json
import os
import random
import shutil
import sys
import time
from pathlib import Path

T_SCRIPT_START = time.time()
AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sitegate_common import IMG_EXT, NONCE, SEED, TAG, dataset_dirs, load_data_yaml, require_class_names, sha256_file, utc_iso  # noqa: E402

BASE_MODEL = "yolo11s.pt"
BASELINE_EPOCH = 3  # 1-based: end of epoch 3 (ultralytics' ckpt["epoch"] is 0-based -> 2)


def seed_everything(seed, deterministic):
    import numpy as np
    import torch

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    os.environ["PYTHONHASHSEED"] = str(seed)
    if deterministic:
        os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")


class Logs:
    """CSV writers in the central README schema (rewritten per run, appended per step/epoch)."""

    def __init__(self, out_dir):
        self.train_path, self.val_path = out_dir / "train-log.csv", out_dir / "val-log.csv"
        self.step = 0
        for path, header in ((self.train_path, ["tag", "ts_utc", "step", "epoch", "train_loss", "lr", "gpu_mem_mb"]),
                             (self.val_path, ["tag", "ts_utc", "epoch", "step", "val_loss", "val_metric"])):
            with open(path, "w", newline="") as f:
                csv.writer(f).writerow(header)

    def add_train(self, epoch, loss, lr, mem_mb):
        self.step += 1
        with open(self.train_path, "a", newline="") as f:
            csv.writer(f).writerow([TAG, utc_iso(), self.step, epoch, f"{loss:.6f}", f"{lr:.8f}", f"{mem_mb:.0f}"])

    def add_val(self, epoch, val_loss, val_metric):
        with open(self.val_path, "a", newline="") as f:
            csv.writer(f).writerow([TAG, utc_iso(), epoch, self.step, f"{val_loss:.6f}", f"{val_metric:.6f}"])


def gpu_mem_mb():
    try:
        import torch

        return torch.cuda.memory_reserved() / (1 << 20) if torch.cuda.is_available() else 0.0
    except Exception:  # noqa: BLE001  (never let monitoring crash the training)
        return 0.0


def make_runtime_yaml(data_dir, names, run_dir, subset, val_subset):
    """Absolute-path data yaml with train+val only (no `test` key). Subsets are written as image list files."""
    import yaml

    train_dir, val_dir = dataset_dirs(data_dir)
    train, val = str(train_dir.resolve()), str(val_dir.resolve())
    rng = random.Random(SEED)
    for key, d, n in (("train", train_dir, subset), ("val", val_dir, val_subset)):
        if n:
            imgs = sorted(p for p in d.iterdir() if p.suffix.lower() in IMG_EXT)
            chosen = sorted(rng.sample(imgs, min(n, len(imgs))))
            lst = run_dir / f"{key}_subset.txt"
            lst.write_text("\n".join(str(p.resolve()) for p in chosen) + "\n")
            if key == "train":
                train = str(lst)
            else:
                val = str(lst)
    cfg = {"path": str(Path(data_dir).resolve()), "train": train, "val": val, "nc": len(names), "names": {i: n for i, n in enumerate(names)}}
    p = run_dir / "data_runtime.yaml"
    p.write_text(yaml.safe_dump(cfg, sort_keys=False, allow_unicode=True))
    return p


def plot_curves(out):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    tr = list(csv.DictReader(open(out / "train-log.csv")))
    va = list(csv.DictReader(open(out / "val-log.csv")))
    fig, ax = plt.subplots(1, 3, figsize=(15, 4))
    ax[0].plot([int(r["step"]) for r in tr], [float(r["train_loss"]) for r in tr], lw=0.8)
    ax[0].set(title="train loss (per step)", xlabel="step")
    ax[1].plot([int(r["epoch"]) for r in va], [float(r["val_loss"]) for r in va], "o-")
    ax[1].set(title="val loss (per epoch)", xlabel="epoch")
    ax[2].plot([int(r["epoch"]) for r in va], [float(r["val_metric"]) for r in va], "o-", color="tab:green")
    ax[2].set(title="val mAP50 (per epoch)", xlabel="epoch")
    for a in ax:
        a.grid(alpha=0.3)
    fig.suptitle(TAG)
    fig.tight_layout()
    fig.savefig(out / "curves.png", dpi=110)
    plt.close(fig)


def ckpt_epoch(path):
    import torch

    try:
        return int(torch.load(path, map_location="cpu", weights_only=False)["epoch"])
    except Exception:  # noqa: BLE001
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", required=True, help="dataset root (contains data.yaml, train/, valid/)")
    ap.add_argument("--out", required=True, help="results/train directory (or a scratch dir)")
    ap.add_argument("--smoke", action="store_true", help="CPU rehearsal preset: device cpu, epochs 4, subset 40/10, imgsz 320, batch 8, workers 0")
    ap.add_argument("--epochs", type=int, default=None)
    ap.add_argument("--imgsz", type=int, default=None)
    ap.add_argument("--batch", type=int, default=None)
    ap.add_argument("--lr0", type=float, default=0.000714, help="= what optimizer=auto would pick for nc=10 (0.002*5/(4+nc))")
    ap.add_argument("--optimizer", default="AdamW", help="explicit on purpose: optimizer=auto silently IGNORES lr0 (and picks AdamW 0.000714 for nc=10)")
    ap.add_argument("--workers", type=int, default=None)
    ap.add_argument("--device", default=None, help="'0' (default, single GPU, no DDP) or 'cpu'")
    ap.add_argument("--subset", type=int, default=None, help="use only N training images (smoke)")
    ap.add_argument("--val-subset", type=int, default=None, help="use only N validation images during training (smoke)")
    ap.add_argument("--max-minutes", type=float, default=55.0, help="wall-clock guard measured from script start; stops after an epoch")
    ap.add_argument("--base-model", default=BASE_MODEL)
    ap.add_argument("--project", default=str(Path.home() / "sitegate_runs"), help="Ultralytics run dir (keep it OUTSIDE results/)")
    ap.add_argument("--deterministic", action="store_true", help="torch deterministic algorithms (slower on GPU)")
    a = ap.parse_args()
    preset = dict(device="cpu", epochs=4, subset=40, val_subset=10, imgsz=320, batch=8, workers=0) if a.smoke else \
        dict(device="0", epochs=12, subset=None, val_subset=None, imgsz=640, batch=32, workers=8)
    for k, v in preset.items():
        if getattr(a, k) is None:
            setattr(a, k, v)
    if a.epochs < 10 and not a.smoke:
        raise SystemExit("epochs must be >= 10 (task rule); use --smoke for rehearsals")

    data_dir = Path(a.data_dir)
    out = Path(a.out)
    (out / "weights").mkdir(parents=True, exist_ok=True)
    _, names = load_data_yaml(data_dir / "data.yaml")
    require_class_names(names)
    a.project = str(Path(a.project).resolve())
    out = out.resolve()
    run_dir = Path(a.project) / TAG
    shutil.rmtree(run_dir, ignore_errors=True)  # never reuse stale weights/ from an earlier run
    run_dir.mkdir(parents=True)
    runtime_yaml = make_runtime_yaml(data_dir, names, run_dir, a.subset, a.val_subset)

    seed_everything(SEED, a.deterministic)
    from ultralytics import YOLO

    logs = Logs(out)
    budget_s = a.max_minutes * 60
    st = {"stopped_early": False, "epoch_times": [], "last_epoch_t": time.time(), "best_fit": -1.0, "best_epoch": None,
          "baseline_epoch_in_ckpt": None, "epochs_done": 0}

    def on_train_batch_end(trainer):
        tl = trainer.tloss  # dict of running-mean loss items (newer ultralytics) or a tensor (older)
        if isinstance(tl, dict):
            loss = sum(float(v) for v in tl.values())
        elif tl is None:
            loss = float("nan")
        else:
            loss = float(tl.sum()) if hasattr(tl, "sum") else float(tl)
        logs.add_train(trainer.epoch + 1, loss, trainer.optimizer.param_groups[0]["lr"], gpu_mem_mb())
        if not trainer.stop and time.time() - T_SCRIPT_START > budget_s:  # hard guard inside an epoch (ultralytics breaks, validates, saves)
            st["stopped_early"] = True
            trainer.stop = True
            print(f"[guard] {a.max_minutes} min exceeded inside epoch {trainer.epoch + 1}: stopping cleanly", flush=True)

    def on_train_epoch_end(trainer):
        st["pending_val"] = True  # a real epoch finished: the next on_fit_epoch_end is its validation row

    def on_fit_epoch_end(trainer):
        # ultralytics fires on_fit_epoch_end once more from final_eval() (epoch+1, no val losses): do not log that one
        if not st.pop("pending_val", False):
            return
        m = trainer.metrics or {}
        val_loss = sum(float(v) for k, v in m.items() if k.startswith("val/"))
        logs.add_val(trainer.epoch + 1, val_loss, float(m.get("metrics/mAP50(B)", 0.0)))
        st["epochs_done"] = trainer.epoch + 1
        fit = float(trainer.fitness) if trainer.fitness is not None else -1.0
        if fit >= st["best_fit"]:  # ultralytics saves best.pt on >= as well
            st["best_fit"], st["best_epoch"] = fit, trainer.epoch + 1
        now = time.time()
        st["epoch_times"].append(now - st["last_epoch_t"])
        st["last_epoch_t"] = now
        elapsed = now - T_SCRIPT_START
        nxt = sum(st["epoch_times"]) / len(st["epoch_times"]) * 1.15
        if not trainer.stop and elapsed + nxt > budget_s:  # next epoch would not fit in the budget
            st["stopped_early"] = True
            trainer.stop = True
            print(f"[guard] elapsed {elapsed / 60:.1f} min + next epoch ~{nxt / 60:.1f} min > {a.max_minutes} min: stopping after epoch {trainer.epoch + 1}", flush=True)

    def on_model_save(trainer):
        # runs right after last.pt was written for the epoch that just finished
        if trainer.epoch + 1 == BASELINE_EPOCH and Path(trainer.last).exists():
            shutil.copy2(trainer.last, out / "weights" / "baseline.pt")

    base = a.base_model
    if not Path(base).exists() and (Path.home() / base).exists():  # setup_remote.sh prefetches yolo11s.pt into $HOME
        base = str(Path.home() / base)
    model = YOLO(base)
    model.add_callback("on_train_batch_end", on_train_batch_end)
    model.add_callback("on_train_epoch_end", on_train_epoch_end)
    model.add_callback("on_fit_epoch_end", on_fit_epoch_end)
    model.add_callback("on_model_save", on_model_save)
    # nbs=batch: no gradient accumulation, so 1 batch = 1 optimizer step (= 1 train-log.csv row)
    model.train(data=str(runtime_yaml), epochs=a.epochs, imgsz=a.imgsz, batch=a.batch, lr0=a.lr0, optimizer=a.optimizer, nbs=a.batch, workers=a.workers,
                device=a.device, seed=SEED, deterministic=a.deterministic, project=a.project, name=TAG, exist_ok=True,
                patience=0, val=True, plots=False, verbose=False)
    save_dir = Path(model.trainer.save_dir)

    from ultralytics.utils.torch_utils import strip_optimizer

    baseline = out / "weights" / "baseline.pt"
    baseline_ok = False
    if baseline.exists():
        st["baseline_epoch_in_ckpt"] = ckpt_epoch(baseline)
        baseline_ok = st["baseline_epoch_in_ckpt"] == BASELINE_EPOCH - 1
        if not baseline_ok:
            print(f"!! baseline.pt holds epoch index {st['baseline_epoch_in_ckpt']}, expected {BASELINE_EPOCH - 1}", flush=True)
        else:
            try:
                strip_optimizer(baseline)  # drop optimizer state: smaller Release asset, loads the same
            except Exception as e:  # noqa: BLE001
                print(f"strip_optimizer(baseline) skipped: {e}")
    elif st["epochs_done"] >= BASELINE_EPOCH:
        print("!! baseline.pt was NOT produced although >= 3 epochs ran - fix before the real run", flush=True)
    shutil.copy2(save_dir / "weights" / "best.pt", out / "weights" / "best.pt")
    train_seconds = round(time.time() - T_SCRIPT_START)

    # conf_threshold from VALIDATION only (full valid dir; the smoke subset only shrinks the in-training validation)
    from select_conf import select_conf_threshold, write_result

    dev_for_pred = "cpu" if a.device == "cpu" else a.device.split(",")[0]
    conf, f1_val, n_pos, n_img, table = select_conf_threshold(out / "weights" / "best.pt", data_dir, a.imgsz, dev_for_pred)

    n_gpus = 0 if a.device == "cpu" else len([d for d in a.device.split(",") if d.strip()])
    cfg = {"tag": TAG, "base_model": a.base_model, "method": "finetune", "seed": SEED, "epochs": st["epochs_done"],
           "batch_size": a.batch, "learning_rate": a.lr0, "image_size": a.imgsz, "gpus": n_gpus,
           "conf_threshold": conf, "selected_checkpoint": "best.pt"}
    (out / "train-config.json").write_text(json.dumps(cfg, indent=2))
    write_result(out, conf, f1_val, n_pos, n_img, table)
    plot_curves(out)
    files = [{"name": n, "sha256": sha256_file(out / "weights" / n), "bytes": (out / "weights" / n).stat().st_size}
             for n in ("best.pt", "baseline.pt") if (out / "weights" / n).exists()]
    card = {"tag": TAG, "base_model": a.base_model, "train_seconds": train_seconds, "best_epoch": st["best_epoch"], "files": files}
    (out / "model-card.json").write_text(json.dumps(card, indent=2))
    # extra rehearsal facts live in a separate file so model-card.json keeps the exact schema
    (out / "train-extra.json").write_text(json.dumps({"epochs_requested": a.epochs, "epochs_completed": st["epochs_done"],
        "stopped_early_by_guard": st["stopped_early"], "baseline_ckpt_epoch_index": st["baseline_epoch_in_ckpt"], "baseline_ok": baseline_ok,
        "optimizer": a.optimizer, "nbs": a.batch, "max_minutes": a.max_minutes, "device": a.device, "subset": a.subset, "val_subset": a.val_subset, "finished_utc": utc_iso()}, indent=2))
    print(f"done: seed={SEED} nonce_len={len(NONCE)} epochs={st['epochs_done']} train_seconds={train_seconds} conf_threshold={conf} "
          f"f1_val={f1_val} best_epoch={st['best_epoch']} baseline_ok={baseline_ok} stopped_early={st['stopped_early']}")


if __name__ == "__main__":
    main()

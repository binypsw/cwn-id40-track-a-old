# RUNBOOK · เช่า 2 GPU ทำแทร็ก A ข้อ 7 SiteGate (tag `hw-40a-jfk4by`)

เอกสารนี้เขียนจากสิ่งที่ **ซ้อมจริงบน CPU** (ดูหัวข้อ 13) และจากพฤติกรรมจริงของ `_kit/recorder.py` ที่อ่านโค้ดแล้ว
ส่วนที่ยังไม่เคยรันบน GPU จริงเขียนกำกับไว้ว่า **[ยังไม่ได้ลอง]** · ห้ามแก้ `recorder.py` (grader เทียบ sha256)

ค่าสำคัญ: nonce `jfk4byxdle53` · tag `hw-40a-jfk4by` · `--examinee 40a` · SEED `2387194638` · repo `cwn-id40-track-a` · branch หลักฐาน `evidence-live`

## 0. ภาพรวมเวลา/งบ (ประมาณการ ไม่ใช่ค่าที่วัดจริง)

| phase | ทำอะไร | เวลาโดยประมาณบน 2×RTX 3090/4090 |
|---|---|---|
| setup | apt/pip · โหลด data 160 MB · prepare · check_leak | 5–10 นาที |
| train | yolo11s 12 epoch, imgsz 640, 1 GPU | 8–15 นาที (กันเพดาน 55 นาทีไว้ในสคริปต์) |
| eval | baseline + trained × (hidden 82 + val 114) ผ่าน NGINX | 3–5 นาที |
| serve | เปิดระบบ · ฉาก C1 (ทำมือผ่านเว็บ + GIF) | 10–15 นาที (ขึ้นกับความคล่องมือ) |
| load | c1 · c2 · c3 (แต่ละแบบ ≤ 12 ขั้น × 70 วินาที หยุดเมื่อพลาด 2 ขั้นติด) | 15–35 นาที |
| failover | 90 วินาที + เปิดกลับ | 3 นาที |
| teardown | mp4 timelapse · เก็บไฟล์ · ลบเครื่อง | 5–10 นาที |

รวมประมาณ 1–1.5 ชั่วโมงของค่าเช่า · **จ่ายเงินทุกนาทีที่เครื่องเปิด** → ซ้อมทุกอย่างให้ครบก่อน เปิดเครื่องแล้วรันต่อเนื่อง ลบทันทีหลัง teardown

## 1. Pre-flight checklist (ทำบนเครื่องเรา ก่อนกดเช่า)

- [ ] `sha256sum _kit/recorder.py` = `954d3c36115e00a9f0d90f5f1024283e3d6addc6126e3ac0ead50517545d4f3a` (ตรงกับ `_kit/recorder.py.sha256`)
- [ ] สร้าง branch `evidence-live` แบบ orphan แล้ว push 1 ครั้ง มีไฟล์ `evidence/live/TAG` = `hw-40a-jfk4by` (README_central ขั้นที่ 1)
- [ ] fine-grained token `GH_EVIDENCE_TOKEN` เขียนได้เฉพาะ repo `cwn-id40-track-a` (อายุ 7 วัน) · เก็บใน `_private/.env` ห้าม commit
- [ ] storage state ของ Playwright ที่ล็อกอิน Vast.ai แล้ว เก็บนอก repo (ใช้อัดวิดีโอ backcheck หลังลบเครื่อง)
- [ ] เครดิต Vast.ai พอ (งบ ~$1–1.5 ต่อข้อ) · เทียบราคา `dph_total` + ค่า disk (ราคา search ยังไม่รวม disk)
- [ ] เตรียมไฟล์ที่จะ scp ขึ้นเครื่อง: โฟลเดอร์ `hw/app/ai/` ทั้งก้อน · `_kit/recorder.py` · `_kit/hidden_eval/hidden_eval_p07_sitegate.zip`
- [ ] `python hw/app/ai/tests/test_metrics.py` ผ่าน (5 test) และ `bash -n` ผ่านทุกสคริปต์ `.sh`
- [ ] ซ้อมแล้ว (หัวข้อ 13) · ตรวจ `git status` ว่าไม่มี `.pt` / ข้อมูล / `.env` ใน repo (`.gitignore` กัน `*.pt`, `_private/`, `hidden_eval/`, `.env` ไว้แล้ว)
- [ ] ROBOFLOW_API_KEY พร้อม (พิมพ์ใน shell บนเครื่องเช่า **ไม่เขียนลงไฟล์ใน repo**)
- [ ] เตรียมคำสั่งอัด GIF/วิดีโอบนเครื่องเรา และสคริปต์ timelapse (หัวข้อ 11: เขียนแล้ว อยู่ที่ `hw/app/dashboard/`)

## 2. เช่าเครื่อง (สกิล `vastai`)

เงื่อนไข: **2 GPU ในเครื่องเดียว** · label = `hw-40a-jfk4by` · image `pytorch/pytorch:<รุ่น>-cuda12.x-cudnn9-runtime`
(**ห้าม** image ตระกูล `vastai/pytorch` — `torch.cuda.is_available()` เป็น False บนการ์ด GeForce) · disk ~40–60 GB · มี `/usr/bin/nvidia-smi`

ตัวอย่างคำสั่ง (ต้องปรับตามผล search จริง **[ยังไม่ได้ลอง]**):

```bash
vastai search offers 'num_gpus=2 gpu_name in [RTX_3090,RTX_4090] reliability>0.98 inet_down>400 disk_space>=60' -o 'dph+'
vastai create instance <OFFER_ID> --image pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime --disk 50 --label hw-40a-jfk4by --ssh --direct
vastai show instance <ID> --raw > /tmp/si.json     # ลบ extra_env / jupyter_token / onstart / ssh_key ก่อนเก็บ
#   -> เก็บเป็น vast_instance_start.json (ต้องลบค่าลับ)
```

## 3. ขึ้นเครื่องและส่งไฟล์

```bash
ssh -p <PORT> root@<HOST>                      # ครั้งแรก
apt-get update -qq && apt-get install -y -qq git unzip curl   # ต้องมีก่อนหัวข้อ 3–4 (recorder + git clone ใช้ก่อน setup)
# บนเครื่องเรา (อีกหน้าต่าง):
scp -P <PORT> -r hw/app/ai root@<HOST>:/root/hw/app/ai          # mkdir -p /root/hw/app ก่อน
scp -P <PORT> _kit/recorder.py _kit/hidden_eval/hidden_eval_p07_sitegate.zip root@<HOST>:/root/
ssh -p <PORT> root@<HOST> 'cd /root && unzip -q hidden_eval_p07_sitegate.zip && ls hidden_eval | wc -l'   # 83 = 82 ภาพ + manifest.csv
```

ตรวจ GPU ก่อนอื่นใด: `python3 -c "import torch;print(torch.cuda.is_available(), torch.cuda.device_count())"` ต้องได้ `True 2`

## 4. เปิด recorder เป็นงานแรก (ก่อนทุกอย่าง · ก่อน setup)

ใช้ตามที่ `recorder.py` ทำจริง: ต้องมี `--nonce --examinee --repo --watch --phase-file` · tag = `hw-<examinee>-<nonce 6 ตัวแรก>` = `hw-40a-jfk4by`

```bash
export NONCE=jfk4byxdle53
export GH_EVIDENCE_TOKEN=github_pat_...            # พิมพ์ใน shell เท่านั้น
git clone --branch evidence-live --single-branch \
  https://x-access-token:${GH_EVIDENCE_TOKEN}@github.com/<owner>/cwn-id40-track-a.git ~/evidence
mkdir -p ~/hw/results && echo setup > ~/hw/PHASE
nohup python3 /root/recorder.py --nonce "$NONCE" --examinee 40a \
  --repo ~/evidence --watch ~/hw/results --phase-file ~/hw/PHASE > ~/recorder.log 2>&1 &
echo $! > ~/recorder.pid ; sleep 5 ; head -n 3 ~/recorder.log ; tail -n 2 ~/evidence/evidence/live/heartbeat.jsonl | cut -c1-300
```

ตรวจในบรรทัดแรกของ `recorder.log`: `tag=hw-40a-jfk4by`, `instance_id=<ไม่ใช่ None>` (ถ้า `not-found` ให้ restart ด้วย `--instance-id <id>` — chain ต่อได้ เพราะ recorder อ่าน heartbeat เดิมแล้วต่อโซ่)
และใน heartbeat มี `gpus` 2 ตัว + `static.recorder_sha256`

พฤติกรรมของ recorder ที่ต้องรู้ (อ่านจากโค้ด):
- heartbeat ทุก 60 วินาที · ทุก 5 วินาทีใน phase `eval load failover teardown` · มีบรรทัดพิเศษทันทีที่ไฟล์ `PHASE` เปลี่ยน
- hash ไฟล์ใหม่/ที่เปลี่ยนใต้ `~/hw/results` และ `~/evidence/evidence/live` (ไฟล์ >64 MB hash ซ้ำอย่างมากทุก 30 วินาที ยกเว้นเปลี่ยน phase/teardown/ปิด)
- `git add -A evidence/live` → commit → `git push origin HEAD:evidence-live` **ทุก 10 นาที** (push แรกหลังบรรทัดแรก) · push ล้มเหลวจะลองใหม่ทุก 60 วินาที · เข้า `teardown` push ทันที
- **ห้าม push `evidence-live` จากเครื่องเราจนกว่าจะมี heartbeat สุดท้าย**
- หยุดด้วย `kill $(cat ~/recorder.pid)` (SIGTERM ห้าม `kill -9`) แล้วรอ `exit on signal ... final_push=ok` ใน `~/recorder.log`
- `recorder.py` เรียก `/usr/bin/nvidia-smi` ด้วยพาธเต็ม (ต้องมีไฟล์นี้) · ไม่มี GPU ในเครื่องเรา → ซ้อมบน recorder ด้วย `--no-push` ได้แต่ได้ `gpu_error`

วาง `vast_instance_start.json` ไว้ที่ `~/evidence/evidence/live/` (recorder จะ push ให้เอง)

## 5. phase `setup`  (`echo setup > ~/hw/PHASE` — ตั้งไว้แล้วตอนเปิด recorder)

```bash
cd /root/hw/app/ai && bash setup_remote.sh            # apt + pip + ตรวจ torch 2 GPU + nvidia-smi uuid + ดาวน์โหลด yolo11s.pt
export ROBOFLOW_API_KEY=...                           # พิมพ์ใน shell
python3 data/download_data.py --out /root/data        # ตรวจ train 2605 / valid 114 / test 82 (test ไม่ถูกเปิดโดยสคริปต์อื่น)
python3 data/prepare_data.py --data-dir /root/data --out /root/hw/results/train      # DATA-CARD.md split.json data.yaml
mkdir -p /root/hw/results/quality && cp /root/hidden_eval/manifest.csv /root/hw/results/quality/manifest.csv
python3 data/check_leak.py --split /root/hw/results/train/split.json --manifest /root/hidden_eval/manifest.csv --hidden-dir /root/hidden_eval
```
ต้องเห็น `overlap with hidden: 0` · ไฟล์ที่ออก: `results/train/{DATA-CARD.md, split.json, data.yaml}` (ซ้อมแล้ว: hidden 82 ไม่ชน, test 82 ไม่ชน)

## 6. phase `train`  (≤ 60 นาที นับจากบรรทัดแรกถึงสุดท้ายของ phase)

```bash
echo train > ~/hw/PHASE
python3 train/train_yolo.py --data-dir /root/data --out /root/hw/results/train --device 0 --epochs 12 --max-minutes 55 2>&1 | tee /root/train_stdout.txt
echo eval > ~/hw/PHASE                                 # ทันทีที่สคริปต์จบ (อย่าปล่อยให้ phase train ลากยาว)
cat /root/hw/results/train/train-extra.json            # baseline_ok ต้องเป็น true, baseline_ckpt_epoch_index = 2
```
- เทรน GPU เดียว (`--device 0`, ไม่มี DDP) · `batch 32`, `imgsz 640`, `seed 2387194638` · `optimizer=AdamW lr0=0.000714` ตั้งชัดเจน (ถ้าใช้ `optimizer=auto` Ultralytics จะ**ละเลย** `lr0` เงียบ ๆ ทำให้ `train-config.json` ไม่ตรงกับคอลัมน์ `lr`) · `nbs=batch` เพื่อให้ 1 batch = 1 optimizer step = 1 แถวของ `train-log.csv` · ≥ 10 epoch (สคริปต์บังคับ) · guard 55 นาทีหยุดแบบสะอาด (ตรวจทั้งหลัง epoch และระหว่าง batch)
- ผลที่ได้ใน `results/train/`: `train-config.json` `train-log.csv` `val-log.csv` `curves.png` `model-card.json` `conf-threshold-search.json` `train-extra.json` และ `weights/best.pt` `weights/baseline.pt`
- `baseline.pt` = checkpoint ที่เขียนตอนจบ epoch 3 (callback `on_model_save` + ตรวจ `ckpt["epoch"] == 2`) · ซ้อมบน CPU แล้วถูกต้อง
- `conf_threshold` เลือกจาก validation 114 ภาพเท่านั้น (`train/select_conf.py` ถูกเรียกอัตโนมัติ · รันซ้ำเองได้ `python3 train/select_conf.py --weights ... --data-dir /root/data --out ...`) · **ถ้า F1 ชนที่ขอบ 0.10 หรือ 0.90 ให้ดู `conf-threshold-search.json` ก่อนตัดสินใจ**
- ห้ามแก้ไฟล์ใน `results/` หลังจบ phase (sha256 ต้องตรงค่าล่าสุดใน heartbeat)
- **[ยังไม่ได้ลอง บน GPU]**: AMP check ของ Ultralytics ดาวน์โหลด `yolo11n.pt` ตอนเริ่ม (ต้องมีเน็ต) · throughput/เวลา epoch จริง · ความต่าง AMP

## 7. phase `eval`  (ไม่เกิน 60 นาที · NGINX ต้องเปิดตั้งแต่ตรงนี้)

ต้องให้ NGINX เขียน log ลง `~/hw/results/serving/` **ขณะรัน** · ไฟล์ log เป็นไฟล์เดียวต่อเนื่องถึงจบ failover (ห้ามตัด ห้ามหมุน ห้ามลบ — `launch_2gpu.sh` เปิดแบบ append จึงปลอดภัยเวลา restart)

```bash
export AI_API_KEY=$(cat /root/.hw_ai_key 2>/dev/null || (umask 077; head -c16 /dev/urandom | od -An -tx1 | tr -d ' \n' | tee /root/.hw_ai_key))
cd /root/hw/app/ai
# 1) baseline (ได้ GPU ทั้ง 2 กลุ่ม = c3 เพื่อให้ K8 ผ่าน: แต่ละกลุ่ม ≥ 20%)
MODEL_PATH=/root/hw/results/train/weights/baseline.pt bash serve/launch_2gpu.sh c3
python3 eval/run_eval.py --model baseline --out /root/hw/results/quality/baseline_predictions.jsonl
python3 eval/run_eval.py --model baseline --source val --split /root/hw/results/train/split.json \
   --val-dir /root/data/valid/images --data-yaml /root/data/data.yaml --out /root/hw/results/train/val_predictions_baseline.jsonl
# 2) trained
MODEL_PATH=/root/hw/results/train/weights/best.pt bash serve/launch_2gpu.sh c3
python3 eval/run_eval.py --model trained --out /root/hw/results/quality/predictions.jsonl
python3 eval/run_eval.py --model trained --source val --split /root/hw/results/train/split.json \
   --val-dir /root/data/valid/images --data-yaml /root/data/data.yaml --out /root/hw/results/train/val_predictions.jsonl
# 3) ตรวจ K7/K8/K9 ด้วยตัวเอง
python3 eval/check_results.py --access-log /root/hw/results/serving/nginx_access.log --manifest /root/hw/results/quality/manifest.csv \
   --predictions /root/hw/results/quality/baseline_predictions.jsonl /root/hw/results/quality/predictions.jsonl
```
- `run_eval.py` ส่ง 1 คำขอ/ภาพ ตามลำดับ `ORDER`, 4 พร้อมกัน, ไม่ retry, error → `answer=null` · `answer` คำนวณใหม่จากกรอบใน `raw` (ไม่คัดลอกจาก server)
- baseline กับ trained ต้องใช้ `conf_threshold`/`imgsz` เดียวกัน: server อ่านจาก `train-config.json` (ค่าเดียวกัน) ✓
- `val_predictions.jsonl` = โมเดลที่เทรน (id ไม่ซ้ำ) · ของ baseline แยกเป็น `val_predictions_baseline.jsonl` เพื่อใช้ทำ `COMPARE.md` (**คำถามเปิด**: ถ้าผู้สอนต้องการทั้ง 2 โมเดลในไฟล์เดียว ให้ต่อไฟล์ — schema มีช่อง `model`)
- ตัวเลขบน validation สำหรับ `COMPARE.md`: `python3 eval/metrics.py /root/hw/results/train/val_predictions.jsonl` (และของ baseline) — รายงานจำนวนภาพบวกจริง (37 จาก 114) ว่าเชื่อถือได้แค่ไหน
- เขียน `COMPARE.md` ด้วยมือบนเครื่องเรา (M4): ภาพ hidden ที่ตอบผิด ≤ 10 ภาพจัดกลุ่มสาเหตุ + overfitting จาก `train-log.csv`/`val-log.csv`

## 8. phase `serve`  (ฉาก C1 + `gpu-e2e.gif`)

```bash
echo serve > ~/hw/PHASE
MODEL_PATH=/root/hw/results/train/weights/best.pt bash serve/launch_2gpu.sh c3
```
บนเครื่องเรา: `ssh -p <PORT> -L 8080:127.0.0.1:8080 root@<HOST>` · web `AI_MODE=gpu`, `AI_BASE_URL=http://host.docker.internal:8080` (หรือตาม compose) และ `AI_API_KEY` = ค่าใน `/root/.hw_ai_key` ใส่ใน `hw/app/.env` (ห้าม commit)
**[ยังไม่ได้ลอง]** การต่อ web (docker) → tunnel → NGINX บนเครื่องเช่า · ส่ง 10 รายการ อัด `gpu-e2e.gif` (เห็น build-stamp, `/telemetry` สอง upstream group เป็น `up`, `request_id` ต้องพบใน `nginx_access.log`)

## 9. phase `load` และ `failover`

```bash
echo load > ~/hw/PHASE
bash run_all_remote.sh load          # หรือทีละแบบด้านล่าง
MODEL_PATH=.../best.pt bash serve/launch_2gpu.sh c1 && python3 loadgen/run_loadgen.py --config c1 --out /root/hw/results/serving
MODEL_PATH=.../best.pt bash serve/launch_2gpu.sh c2 && python3 loadgen/run_loadgen.py --config c2 --out /root/hw/results/serving
MODEL_PATH=.../best.pt bash serve/launch_2gpu.sh c3 && python3 loadgen/run_loadgen.py --config c3 --out /root/hw/results/serving
# ระหว่าง c3: อัด gpu-load.gif จากหน้า /telemetry
echo failover > ~/hw/PHASE
python3 loadgen/run_loadgen.py --config failover --out /root/hw/results/serving --restart-cmd "bash /root/hw/app/ai/serve/launch_2gpu.sh gpu1"
python3 loadgen/check_summary.py --serving-dir /root/hw/results/serving      # คำนวณ summary.json ซ้ำแบบอิสระ ต้องขึ้น SUMMARY MATCHES RAW
python3 eval/check_results.py --access-log /root/hw/results/serving/nginx_access.log --manifest /root/hw/results/quality/manifest.csv \
   --predictions /root/hw/results/quality/baseline_predictions.jsonl /root/hw/results/quality/predictions.jsonl \
   --loadgen /root/hw/results/serving/loadgen_raw.jsonl
```
- ระดับผู้ใช้ 1,2,4,…,256 · warm-up 10 + วัด 60 วินาที · หยุดเมื่อพลาด SLO (p95 ≤ 500 ms และ error < 1%) 2 ขั้นติด
- Failover: ผู้ใช้ = ⌊0.5 × ความจุ c3⌋ · 90 วินาที · วินาทีที่ 30 `stop_group.py` ฆ่าทุก process ที่ listen พอร์ต 8201–8204 (กลุ่ม GPU 1) · **อย่าเปิดกลับก่อนครบ 90 วินาที** (`--restart-cmd` ทำหลังครบเท่านั้น และบันทึก `restart_utc`) · อัด `gpu-failover.gif` วินาทีที่ 25–45
- ซ้ำขั้นเดียวกันของแบบเดียวกันได้ (ต้องเป็น `run`=2,…) แต่ `run_loadgen.py` ตอนนี้ใช้ `run=1` เสมอ — ถ้าต้องวัดซ้ำให้เริ่มโฟลเดอร์ใหม่หรือแก้เลข run (**ยังไม่ได้ทำ**)
- NGINX: `proxy_next_upstream_tries 8` ตั้งใจให้ ≥ จำนวน upstream ที่อาจตายพร้อมกัน (ค่า 3 เดิม ซ้อมแล้วพบ error หลังหยุดกลุ่ม — หัวข้อ 13)
- ไฟล์ที่ได้: `serving/{loadgen_raw.jsonl, nginx_access.log, nginx_error.log, nginx.conf, nginx_c1.conf, nginx_c2.conf, summary.json, failover_timeline.json}` (`SERVING.md` เขียนมือ)
- GPU 1 memory ต้อง "ลดลงภายใน 15 วินาที" ใน heartbeat ตอน failover → ดูจาก heartbeat หลังจบ

## 10. phase `teardown` และคืนเครื่อง (ตาม README_central ขั้นที่ 7)

```bash
echo teardown > ~/hw/PHASE
# 1) timelapse -> mp4 (ดูหัวข้อ 11), เก็บ vastai show instance <id> --raw (ลบค่าลับ) = vast_instance_end.json
# 2) ตรวจว่า weights อยู่ใน ~/hw/results/train/weights/ (best.pt, baseline.pt) และ recorder เห็น sha256 แล้ว (heartbeat ก่อน teardown)
# 3) บนเครื่องเรา: scp -P <PORT> -r root@<HOST>:/root/hw/results ./hw_results_from_gpu      # ห้ามแก้ไฟล์
#    ไฟล์ที่ต้องกลับ: results/train/* (ยกเว้น weights ไม่ commit แต่ใช้แนบ Release) · results/quality/* · results/serving/*
# 4) ปิด recorder:
kill $(cat ~/recorder.pid); tail -f ~/recorder.log     # รอ "exit on signal ... final_push=ok" แล้วตรวจบน GitHub ว่ามี heartbeat phase teardown
# 5) ลบเครื่อง (vastai) -> instances_empty.txt  -> หยุดจ่ายเงิน
```
หลังลบ (บนเครื่องเรา): `instances_empty.txt` · อัด `vast_backcheck.mp4` ภายใน 60 นาที · `vast_billing.csv` หลัง 1–24 ชม. · push เฉพาะไฟล์ปิดงานขึ้น `evidence-live` · ลบ token · เขียน `results/cost.md` · `git tag hw-final` + Release (`best.pt`, `baseline.pt`)

ปลายทางของไฟล์ → ที่ repo:

| ไฟล์ | อยู่ใน repo ที่ |
|---|---|
| DATA-CARD.md · split.json · data.yaml · train-config.json · train-log.csv · val-log.csv · curves.png · model-card.json · val_predictions.jsonl · COMPARE.md | `hw/results/train/` (+ `conf-threshold-search.json`, `train-extra.json`, `val_predictions_baseline.jsonl` เป็นไฟล์เสริม) |
| manifest.csv · baseline_predictions.jsonl · predictions.jsonl | `hw/results/quality/` |
| loadgen_raw.jsonl · nginx_access.log · nginx_error.log · nginx*.conf · failover_timeline.json · summary.json · SERVING.md | `hw/results/serving/` (**`.gitignore` มี `*.log` — เพิ่ม `!hw/results/serving/*.log` ไว้แล้ว ตรวจด้วย `git status`**; ไฟล์ > 50 MB ให้ gzip) |
| best.pt · baseline.pt | Release `hw-final` เท่านั้น (ไม่ commit) |
| heartbeat.jsonl · vast_*.json · instances_empty.txt · vast_billing.csv · vast_backcheck.mp4 · timelapse/ | branch `evidence-live` → `evidence/live/` |
| GIF (`gpu-e2e` `gpu-load` `gpu-failover`) | `hw/evidence/gif/` |

## 11. Timelapse / Dashboard (เขียนแล้ว · ซ้อม mock ผ่าน · หน้า Vast จริงยังไม่ทดสอบ)

- เครื่องมืออยู่ที่ `hw/app/dashboard/` (README.md ของโฟลเดอร์นั้นมีคำสั่งครบ · ซ้อม mock ผ่านแล้วด้วย `bash rehearse.sh` ใน Docker project `dash40`) · **ทำบนเครื่องเรา** · ต้อง `npm install` และ `node save_vast_state.mjs` (ล็อกอิน Vast.ai เอง 1 ครั้ง · state เก็บที่ `_private/vast_state.json` นอก repo) **ก่อนเช่าเครื่อง**
- ตั้ง env `REMOTE_HOST` `REMOTE_PORT` `REMOTE_USER` `SSH_KEY` แล้วเปิด 2 terminal ตอนเริ่ม `setup`: `node dashboard_server.mjs` (หน้า Live Training Dashboard 1280×720 ที่ http://127.0.0.1:19040/ · 4 ช่อง Vast เบลอ · nvidia-smi · กราฟ loss/val mAP50 · eval progress + นาฬิกา UTC · nonce · sha · phase) และ `node capture_timelapse.mjs` (จับภาพ **ทุก 20 วินาที** ช่วง `train`/`eval` เอง ตาม `~/hw/PHASE` · JPEG q70 กว้าง 1280 ≈ 60 KB · `train_0001.jpg…`/`eval_0001.jpg…` · อัปโหลดทันทีไป `~/evidence/evidence/live/timelapse/frames/` · ช้ากว่า 60 วินาทีหลังเวลาในภาพ = ไม่อยู่ในโซ่ K15)
- ก่อนเข้า `teardown` รวมวิดีโอบนเครื่องเช่า: `scp -P <PORT> hw/app/dashboard/make_timelapse_videos.sh root@<HOST>:~/ && ssh -p <PORT> root@<HOST> 'bash ~/make_timelapse_videos.sh'` → `train.mp4` `eval.mp4` (1 fps 1280×720 · ลด crf/ความกว้างเองถ้าเกิน 10 MB · ตัดที่ 180 วินาที)
- ฉาก GPU 3 GIF: `node capture_gpu_scenes.mjs e2e|load|failover` · หลังลบเครื่อง ≤ 60 นาที: `node record_vast_backcheck.mjs` → `vast_backcheck.mp4` · **ดูภาพ/วิดีโอเบลอด้วยตาก่อนใช้จริงทุกครั้ง** (ยังไม่เคยทดสอบกับหน้า Vast.ai จริง)

## 12. ลดค่าใช้จ่าย

- ซ้อมให้เสร็จก่อนเปิดเครื่อง (ทำแล้วบน CPU) · อย่าเปิดเครื่องทิ้งไว้ระหว่างเขียนเอกสาร/COMPARE.md → เขียนบนเครื่องเรา
- ให้ `run_all_remote.sh` รันต่อเนื่อง (`bash run_all_remote.sh setup train eval`) เพื่อไม่เสียเวลาพิมพ์ · เหลือเฉพาะ serve/GIF ที่ต้องมือ
- เลือก offer ที่ `inet_down` สูง (ดาวน์โหลด 160 MB + 20 MB weights) และ disk เล็กพอ (ค่า disk คิดแยก)
- ลบเครื่องทันทีหลังคัดลอก `results/` กลับ + recorder ปิดแล้ว (`final_push=ok`) · ห้ามรอ billing/วิดีโอบนเครื่องที่ยังเปิดอยู่ (ทำหลังลบได้)
- ถ้า load test c1/c2 ช้าเพราะผ่านหลายขั้นก่อนพลาด SLO ให้ยอมรับตามกติกา (ห้ามข้ามขั้น) แต่ไม่ต้องรันซ้ำ

## 13. สิ่งที่ซ้อมบน CPU แล้ว / ยังไม่ได้ลอง

ซ้อมแล้ว (Windows, CPU, Docker NGINX + **NGINX จริงบน Linux (alpine) ทดสอบ `launch_2gpu.sh` c3→c1→c2→c3→gpu1→stop ด้วย server stub บนพอร์ตจริง 8101–8104/8201–8204**: restart ได้สะอาด (ต้อง `nginx -c <conf> -s stop` ด้วย conf เดียวกับตอนเปิด), access log ต่อเนื่องไฟล์เดียว, ที่ concurrency 1/4/16 ได้ G0/G1 ≈ 50/50, ข้อมูลจริง v28 และ hidden_eval จริง 82 ภาพสำหรับ check_leak): download+prepare+check_leak · `train_yolo.py --smoke` (callback baseline/best, log CSV, guard เวลา, curves) · `select_conf.py` · metrics + unit test · server 2–8 process + NGINX `least_conn` + failover · `run_eval.py` (hidden จำลอง 20 ภาพ + val) · `check_results.py` (K7/K8/K9) · `run_loadgen.py` ทุกโหมด · `check_summary.py` · `launch_2gpu.sh` (c3/c1/gpu1/stop ด้วย nginx ปลอม) · `bash -n` ทุกสคริปต์

ความเสี่ยงที่รู้: `run_loadgen.py` ซ้อมถึงแค่ 8 ผู้ใช้ — ที่ 128–256 ผู้ใช้ client แบบ asyncio/httpx ตัวเดียวอาจเป็นคอขวดเอง (ทำให้ความจุ c3 ต่ำกว่าจริง) ยังไม่ได้วัด · ซ้อมเทรน `--smoke` ครั้งสุดท้ายใช้ lr0=0.001 (ค่าเริ่มต้นเปลี่ยนเป็น 0.000714 หลังจากนั้น แต่ plumbing เดียวกัน)

ยังไม่ได้ลอง (ต้องใช้ GPU/เครื่องจริง): CUDA + `half=True` ใน server · เวลา epoch จริง/ `--max-minutes` บน GPU · `CUDA_VISIBLE_DEVICES` แยก 2 GPU · 4 process/GPU ใช้ VRAM ได้ไหม · ตัวเลข SLO p95 ≤ 500 ms จริง · `nginx` native (apt) กับ `include` key ไฟล์ · `recorder.py` บนเครื่องจริง · `setup_remote.sh` / `run_all_remote.sh` (ผ่าน `bash -n` เท่านั้น) · web gpu mode ผ่าน tunnel · dashboard/timelapse/GIF

#!/usr/bin/env python3
"""FastAPI /detect service for SiteGate (API contract: hw/docs/DESIGN.md section 7).
One process per port; launch_2gpu.sh starts 4 per GPU (CUDA_VISIBLE_DEVICES selects the GPU).
Micro-batching: requests wait up to BATCH_WAIT_MS for up to MAX_BATCH images, then run as one batch.
CPU rehearsal ran OK (DEVICE=cpu); the GPU path (DEVICE=0, half precision) is only exercised on the rented node.

  CUDA_VISIBLE_DEVICES=0 MODEL_PATH=best.pt python server.py --port 8101
Env: MODEL_PATH, CONF_THRESHOLD (default from train-config.json), TRAIN_CONFIG, IMGSZ (default: image_size of train-config.json, else 640),
     MAX_BATCH (32), BATCH_WAIT_MS (5), DEVICE ("0" = first visible GPU, "cpu" for rehearsals),
     API_KEY (optional; NGINX already checks the Bearer key, so it is normally unset)
"""
import argparse
import asyncio
import io
import json
import os
import time
from pathlib import Path

import uvicorn
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from PIL import Image

MODEL_PATH = os.environ.get("MODEL_PATH", "best.pt")
MAX_BATCH = int(os.environ.get("MAX_BATCH", "32"))
BATCH_WAIT_MS = float(os.environ.get("BATCH_WAIT_MS", "5"))
DEVICE = os.environ.get("DEVICE", "0")
API_KEY = os.environ.get("API_KEY", "")
CONF_FLOOR = 0.10  # every box with conf >= 0.10 is returned in raw.boxes
CLASS_TO_KEY = {"Person": "P", "NO-Hardhat": "NH", "NO-Mask": "NM", "NO-Safety Vest": "NV"}


def load_conf_threshold():
    if os.environ.get("CONF_THRESHOLD"):
        return float(os.environ["CONF_THRESHOLD"])
    cfg = Path(os.environ.get("TRAIN_CONFIG", "train-config.json"))
    if cfg.exists():
        return float(json.loads(cfg.read_text())["conf_threshold"])
    return 0.25


def load_imgsz():
    if os.environ.get("IMGSZ"):
        return int(os.environ["IMGSZ"])
    cfg = Path(os.environ.get("TRAIN_CONFIG", "train-config.json"))
    return int(json.loads(cfg.read_text())["image_size"]) if cfg.exists() else 640


CONF_THRESHOLD = load_conf_threshold()
IMGSZ = load_imgsz()
app = FastAPI(title="sitegate-detect")
state = {"model": None, "queue": None, "names": None}


@app.on_event("startup")
async def startup():
    from ultralytics import YOLO

    model = YOLO(MODEL_PATH)
    model.predict(Image.new("RGB", (IMGSZ, IMGSZ)), imgsz=IMGSZ, device=DEVICE, half=DEVICE != "cpu", verbose=False)  # warm-up
    state["model"] = model
    state["names"] = model.names
    state["queue"] = asyncio.Queue()
    asyncio.create_task(batcher())


def run_batch(images):
    return state["model"].predict(images, imgsz=IMGSZ, conf=CONF_FLOOR, device=DEVICE, half=DEVICE != "cpu", verbose=False)


async def batcher():
    loop = asyncio.get_running_loop()
    q = state["queue"]
    while True:
        first = await q.get()
        batch = [first]
        deadline = loop.time() + BATCH_WAIT_MS / 1000
        while len(batch) < MAX_BATCH:
            timeout = deadline - loop.time()
            if timeout <= 0:
                break
            try:
                batch.append(await asyncio.wait_for(q.get(), timeout))
            except asyncio.TimeoutError:
                break
        try:
            results = await loop.run_in_executor(None, run_batch, [img for img, _ in batch])
            for (_, fut), res in zip(batch, results):
                if not fut.done():
                    fut.set_result(res)
        except Exception as e:  # noqa: BLE001
            for _, fut in batch:
                if not fut.done():
                    fut.set_exception(e)


def to_payload(res):
    names = state["names"]
    boxes = []
    answer = {"P": 0, "NH": 0, "NM": 0, "NV": 0}
    for xyxy, conf, cls in zip(res.boxes.xyxy.tolist(), res.boxes.conf.tolist(), res.boxes.cls.tolist()):
        name = names[int(cls)]
        conf = round(float(conf), 4)
        boxes.append({"cls": name, "conf": conf, "xyxy": [int(round(v)) for v in xyxy]})
        key = CLASS_TO_KEY.get(name)
        if key and conf >= CONF_THRESHOLD:
            answer[key] = min(999, answer[key] + 1)
    return {"boxes": boxes, "conf_threshold": CONF_THRESHOLD, "imgsz": IMGSZ, "answer": answer}


@app.get("/health")
async def health():
    return {"status": "ok" if state["model"] is not None else "loading", "max_batch": MAX_BATCH, "conf_threshold": CONF_THRESHOLD,
            "imgsz": IMGSZ, "device": DEVICE, "model": Path(MODEL_PATH).name}


@app.post("/detect")
async def detect(request: Request, file: UploadFile = File(...)):
    if API_KEY and request.headers.get("authorization") != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="unauthorized")
    data = await file.read()
    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception:  # noqa: BLE001
        return JSONResponse({"error": "cannot decode image"}, status_code=400)
    fut = asyncio.get_running_loop().create_future()
    await state["queue"].put((img, fut))
    try:
        res = await asyncio.wait_for(fut, timeout=55)
    except asyncio.TimeoutError:
        return JSONResponse({"error": "inference timeout"}, status_code=504)
    except Exception as e:  # noqa: BLE001
        return JSONResponse({"error": str(e)}, status_code=500)
    return to_payload(res)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, required=True)
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    uvicorn.run(app, host=a.host, port=a.port, log_level="warning")

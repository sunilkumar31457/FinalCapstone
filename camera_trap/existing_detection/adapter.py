"""
WildAI Sentinel — Camera Trap Detection Adapter
================================================
File: camera_trap/existing_detection/adapter.py

Connects incoming camera-trap images to the laptop's existing species detection
pipeline without modifying, replacing, or retraining the existing model.

Provides:
    detect_species(image_path) -> dict
"""

import io
import json
import logging
import os
import sys
import time
from pathlib import Path

# Paths to the existing project resources
CAMERA_TRAP_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT    = CAMERA_TRAP_DIR.parent
MODEL_PATH      = PROJECT_ROOT / "model" / "wildlife_efficientnet_v2s.pth"
CLASS_JSON      = PROJECT_ROOT / "model" / "class_names.json"

# Endpoint of the already running Python inference server
EXISTING_INFERENCE_URL = os.environ.get("EXISTING_INFERENCE_URL", "http://127.0.0.1:5000/predict")

logger = logging.getLogger("camera_trap.adapter")

# Cached direct PyTorch model reference (lazy-loaded fallback if HTTP server is offline)
_DIRECT_MODEL = None
_DIRECT_CLASSES = None
_PREPROCESS = None


def _get_direct_model():
    """
    Fallback loader: loads the existing PyTorch model directly in-process
    if the standalone HTTP serve.py server is offline.
    """
    global _DIRECT_MODEL, _DIRECT_CLASSES, _PREPROCESS
    if _DIRECT_MODEL is not None:
        return _DIRECT_MODEL, _DIRECT_CLASSES, _PREPROCESS

    import torch
    import torch.nn as nn
    from torchvision import models, transforms

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model checkpoint not found at: {MODEL_PATH}")

    logger.info(f"Loading existing PyTorch model fallback: {MODEL_PATH}")
    checkpoint = torch.load(MODEL_PATH, map_location="cpu", weights_only=False)
    class_names = checkpoint["class_names"]
    num_classes = len(class_names)

    FEAT_DIM = 1280
    model = models.efficientnet_v2_s(weights=None)
    model.classifier = nn.Sequential(
        nn.BatchNorm1d(FEAT_DIM),
        nn.Dropout(p=0.4),
        nn.Linear(FEAT_DIM, 512),
        nn.SiLU(),
        nn.BatchNorm1d(512),
        nn.Dropout(p=0.25),
        nn.Linear(512, num_classes),
    )
    model.load_state_dict(checkpoint["model_state"])
    model.eval()

    preprocess = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    _DIRECT_MODEL = model
    _DIRECT_CLASSES = class_names
    _PREPROCESS = preprocess
    return _DIRECT_MODEL, _DIRECT_CLASSES, _PREPROCESS


def detect_species(image_path: Path | str) -> dict:
    """
    Connect this function to the existing species detection system.
    
    Accepts:
        image_path: Path to the image file to analyze
        
    Returns structured dict matching requirements:
        {
            "species": "Bengal Tiger",
            "confidence": 94.2,          # float percentage 0-100
            "boxes": [...],              # bounding boxes if available
            "detections": [              # handles single or multi-animal detections
                {"species": "Bengal Tiger", "confidence": 94.2, "box": null}
            ],
            "pipeline": "MegaDetector V6 → EfficientNetV2-S",
            "top_predictions": [...],
            "timestamp": "2026-09-22 21:35:01",
            "elapsed_sec": 0.35
        }
    """
    image_path = Path(image_path)
    if not image_path.exists():
        raise FileNotFoundError(f"Image not found for detection: {image_path}")

    # Method 1: Query the existing running Python inference server (serve.py on :5000)
    try:
        import urllib.request
        boundary = "----WebKitFormBoundaryCameraTrap7MA4YWxkTrZu0gW"
        with open(image_path, "rb") as f:
            file_bytes = f.read()

        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="image"; filename="{image_path.name}"\r\n'
            f"Content-Type: image/jpeg\r\n\r\n"
        ).encode("utf-8") + file_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

        req = urllib.request.Request(
            EXISTING_INFERENCE_URL,
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST"
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status == 200:
                data = json.loads(resp.read().decode("utf-8"))
                classification = data.get("classification", {})
                species = classification.get("name") or classification.get("class", "Unknown")
                confidence = float(classification.get("confidence", 0.0))
                det_meta = data.get("detection", {})
                box = det_meta.get("box")

                return {
                    "species": species,
                    "confidence": round(confidence, 1),
                    "boxes": [box] if box else [],
                    "detections": [
                        {
                            "species": species,
                            "confidence": round(confidence, 1),
                            "box": box,
                            "color": classification.get("color", "#52b788"),
                            "status": classification.get("status", "Unknown"),
                            "emoji": classification.get("emoji", "🐾"),
                        }
                    ],
                    "top_predictions": data.get("top_predictions", []),
                    "pipeline": data.get("pipeline", "MegaDetector V6 → EfficientNetV2-S"),
                    "elapsed_sec": data.get("elapsed_sec", 0.0),
                    "source": "http_service",
                }
    except Exception as e:
        logger.warning(f"Existing HTTP inference service query failed ({e}), using direct PyTorch model fallback.")

    # Method 2: Direct PyTorch inference fallback using existing weights
    import torch
    import torch.nn.functional as F
    from PIL import Image

    t0 = time.time()
    model, class_names, preprocess = _get_direct_model()

    with Image.open(image_path) as img:
        rgb_img = img.convert("RGB")
        tensor = preprocess(rgb_img).unsqueeze(0)

    with torch.no_grad():
        logits = model(tensor)
        probs = F.softmax(logits, dim=1).squeeze(0)

    top5_vals, top5_idx = torch.topk(probs, min(5, len(class_names)))
    best_idx = top5_idx[0].item()
    best_conf = round(top5_vals[0].item() * 100, 1)
    best_species = class_names[best_idx]

    top_predictions = [
        {"name": class_names[idx.item()], "pct": round(val.item() * 100, 1)}
        for val, idx in zip(top5_vals, top5_idx)
    ]

    elapsed = round(time.time() - t0, 3)

    return {
        "species": best_species,
        "confidence": best_conf,
        "boxes": [],
        "detections": [
            {
                "species": best_species,
                "confidence": best_conf,
                "box": None,
            }
        ],
        "top_predictions": top_predictions,
        "pipeline": "EfficientNetV2-S Classifier (Direct Model Fallback)",
        "elapsed_sec": elapsed,
        "source": "direct_model",
    }

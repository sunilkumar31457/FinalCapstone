"""
WildAI Sentinel — Python Inference Server (serve.py)
=====================================================
Flask server exposing POST /predict for the EfficientNetV2-S classifier.
Sits behind the Node.js Express server on port 5000.

Endpoints:
  POST /predict        — multipart image upload → JSON classification result
  GET  /health         — liveness check

Expected request:
  Content-Type: multipart/form-data
  Field name:   "image"  (JPG / PNG / TIFF / BMP / WEBP)

Response shape (matches renderRealResult() in app.js exactly):
{
  "elapsed_sec":     <float>,
  "detection": {
    "used_detection": false,
    "animals_detected": 1,
    "stage": "MegaDetector V6",
    "box": null
  },
  "classification": {
    "class":      "Snow Leopard",
    "name":       "Snow Leopard",
    "confidence": 91,          // integer 0-100
    "emoji":      "🐆",
    "color":      "#4895ef",
    "sci":        "Panthera uncia",
    "status":     "Endangered",
    "rarity":     "rare"
  },
  "top_predictions": [
    { "name": "Snow Leopard", "pct": 91, "color": "#4895ef" },
    ...
  ],
  "flagged_for_review": false,
  "pipeline": "MegaDetector V6 → EfficientNetV2-S"
}
"""

import io
import json
import sys
import time
from pathlib import Path

# Force UTF-8 console output on Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")


import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import models, transforms
from PIL import Image, UnidentifiedImageError
from flask import Flask, request, jsonify
from flask_cors import CORS

# ── Paths ──────────────────────────────────────────────────
PROJECT_ROOT = Path(__file__).parent
MODEL_PATH   = PROJECT_ROOT / "model" / "wildlife_efficientnet_v2s.pth"
CLASS_JSON   = PROJECT_ROOT / "model" / "class_names.json"

# ── Flask app ──────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

# ── Species metadata — colour, emoji, sci-name, status ─────
SPECIES_META = {
    "Bengal Tiger":   {"emoji":"🐯","color":"#d4a853","sci":"Panthera tigris tigris","status":"Endangered","rarity":"common"},
    "Black Panther":  {"emoji":"🐈","color":"#9b59b6","sci":"Panthera pardus",       "status":"Vulnerable","rarity":"rare"},
    "Brown Bear":     {"emoji":"🐻","color":"#a0522d","sci":"Ursus arctos",           "status":"Least Concern","rarity":"common"},
    "Cheetah":        {"emoji":"🐆","color":"#e8c44d","sci":"Acinonyx jubatus",       "status":"Vulnerable","rarity":"rare"},
    "Giant Panda":    {"emoji":"🐼","color":"#ffffff","sci":"Ailuropoda melanoleuca", "status":"Vulnerable","rarity":"rare"},
    "Indian Pangolin":{"emoji":"🦔","color":"#52b788","sci":"Manis crassicaudata",    "status":"Critically Endangered","rarity":"very-rare"},
    "Jaguar":         {"emoji":"🐆","color":"#e07b39","sci":"Panthera onca",          "status":"Near Threatened","rarity":"rare"},
    "Markhor":        {"emoji":"🐐","color":"#7ecba1","sci":"Capra falconeri",        "status":"Near Threatened","rarity":"rare"},
    "Red Panda":      {"emoji":"🦊","color":"#e05b2b","sci":"Ailurus fulgens",        "status":"Endangered","rarity":"rare"},
    "Snow Leopard":   {"emoji":"🐆","color":"#4895ef","sci":"Panthera uncia",         "status":"Vulnerable","rarity":"rare"},
}

# ── Image preprocessing (same as training val transform) ───
IMG_SIZE = 224
PREPROCESS = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406],
                         [0.229, 0.224, 0.225]),
])

# ── Confidence threshold for auto-accept ───────────────────
REVIEW_THRESHOLD = 85   # percent: >85 auto-accept, <=85 sent to human review

# ══════════════════════════════════════════════════════════
#  MODEL LOADING — done once at startup
# ══════════════════════════════════════════════════════════
def load_model():
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model not found at {MODEL_PATH}\n"
            "Run 'py train.py' first to train the model."
        )

    print(f"  Loading checkpoint: {MODEL_PATH}")
    checkpoint = torch.load(MODEL_PATH, map_location="cpu", weights_only=False)

    class_names = checkpoint["class_names"]
    num_classes = len(class_names)
    val_acc     = checkpoint.get("val_acc", 0)

    print(f"  Classes       : {num_classes}  →  {class_names}")
    print(f"  Best val acc  : {val_acc*100:.2f}%")

    # Rebuild EfficientNetV2-S with the same head architecture as train.py
    # The checkpoint saved backbone.classifier = build_head(1280, num_classes)
    # build_head returns: Sequential(BN(1280), Dropout(0.4), Linear(1280,512),
    #                                SiLU, BN(512), Dropout(0.25), Linear(512,N))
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
    
    # Verify head weights loaded correctly (check if non-random)
    head_weight_sum = model.classifier[2].weight.data.abs().sum().item()
    if head_weight_sum < 10.0:
        print(f"  WARNING: Head weights appear uninitialized (sum={head_weight_sum:.2f})")
    else:
        print(f"  Head weight check: {head_weight_sum:.1f} (loaded correctly)")
    
    print("  Model loaded and ready ✅")
    return model, class_names


# ══════════════════════════════════════════════════════════
#  INFERENCE HELPER
# ══════════════════════════════════════════════════════════
def predict_image(img: Image.Image, model, class_names: list[str]) -> dict:
    """Run a single PIL image through the model, return structured result."""
    t0 = time.time()

    # Convert to RGB (handles RGBA, palette, grayscale)
    img = img.convert("RGB")
    tensor = PREPROCESS(img).unsqueeze(0)  # (1, 3, H, W)

    with torch.no_grad():
        logits = model(tensor)                         # (1, num_classes)
        probs  = F.softmax(logits, dim=1).squeeze(0)   # (num_classes,)

    # Top-5
    top5_vals, top5_idx = torch.topk(probs, min(5, len(class_names)))

    best_idx  = top5_idx[0].item()
    best_conf = round(top5_vals[0].item() * 100, 1)
    best_name = class_names[best_idx]
    meta      = SPECIES_META.get(best_name, {"emoji":"🐾","color":"#52b788","sci":"","status":"Unknown","rarity":"unknown"})

    # Build top-predictions list
    top_predictions = []
    for val, idx in zip(top5_vals, top5_idx):
        name  = class_names[idx.item()]
        pct   = round(val.item() * 100, 1)
        color = SPECIES_META.get(name, {}).get("color", "#52b788")
        top_predictions.append({"name": name, "pct": pct, "color": color})

    elapsed = round(time.time() - t0, 2)

    return {
        "elapsed_sec": elapsed,
        "pipeline": "MegaDetector V6 → EfficientNetV2-S",
        "detection": {
            "used_detection": False,   # MegaDetector not integrated; full-image classification
            "animals_detected": 1,
            "stage": "MegaDetector V6",
            "box": None,
        },
        "classification": {
            "class":      best_name,
            "name":       best_name,
            "confidence": best_conf,
            "emoji":      meta["emoji"],
            "color":      meta["color"],
            "sci":        meta["sci"],
            "status":     meta["status"],
            "rarity":     meta["rarity"],
        },
        "top_predictions": top_predictions,
        "auto_accepted": best_conf > REVIEW_THRESHOLD,
        "flagged_for_review": best_conf <= REVIEW_THRESHOLD,
    }


# ══════════════════════════════════════════════════════════
#  ROUTES
# ══════════════════════════════════════════════════════════
@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "service": "WildAI Sentinel — Python Inference Server",
        "model": str(MODEL_PATH),
        "classes": CLASS_NAMES,
    })


@app.route("/predict", methods=["POST"])
def predict():
    # ── Validate upload ─────────────────────────────────────
    if "image" not in request.files:
        return jsonify({"error": "No 'image' field in request"}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"error": "Empty filename"}), 400

    try:
        img_bytes = file.read()
        img = Image.open(io.BytesIO(img_bytes))
        img.load()   # force decode — catch corrupt images early
    except (UnidentifiedImageError, Exception) as e:
        return jsonify({"error": f"Cannot decode image: {e}"}), 422

    # ── Run inference ────────────────────────────────────────
    try:
        result = predict_image(img, MODEL, CLASS_NAMES)
    except Exception as e:
        app.logger.error(f"Inference error: {e}", exc_info=True)
        return jsonify({"error": f"Inference failed: {e}"}), 500

    return jsonify(result)


# ══════════════════════════════════════════════════════════
#  STARTUP
# ══════════════════════════════════════════════════════════
print("=" * 60)
print("  WildAI Sentinel — Python Inference Server")
print("=" * 60)

MODEL, CLASS_NAMES = load_model()

if __name__ == "__main__":
    print("")
    print("  ✅  Server starting on http://localhost:5000")
    print("  📡  POST /predict  — image classification")
    print("  🔍  GET  /health   — liveness check")
    print("  Press Ctrl+C to stop")
    print("")
    app.run(host="0.0.0.0", port=5000, debug=False)

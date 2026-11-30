# -*- coding: utf-8 -*-
"""
Calibrate BatchNorm statistics in saved model
==============================================
Loads the saved checkpoint, runs val images through it to populate
BN running_mean/running_var, then resaves the checkpoint.

Usage: py calibrate_bn.py
"""
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

from pathlib import Path
import torch
import torch.nn as nn
from torchvision import models, datasets, transforms

PROJECT_ROOT = Path(r"c:\Users\B SUNIL KUMAR\Downloads\FinalCapstone")
CHECKPOINT   = PROJECT_ROOT / "model" / "wildlife_efficientnet_v2s.pth"
STAGING_DIR  = PROJECT_ROOT / "dataset_staged"
IMG_SIZE     = 224

print("=" * 60)
print("  Calibrate BatchNorm Statistics")
print("=" * 60)

# Load checkpoint
print(f"\n[1] Loading checkpoint: {CHECKPOINT}")
ckpt = torch.load(CHECKPOINT, map_location='cpu', weights_only=False)
print(f"    Epoch   : {ckpt['epoch']}")
print(f"    Val acc : {ckpt.get('val_acc',0)*100:.2f}%")

# Rebuild model with BN head (matches resume_train.py architecture)
print("\n[2] Rebuilding model with BN-style head ...")
model = models.efficientnet_v2_s(weights=None)
num_classes = len(ckpt['class_names'])
model.classifier = nn.Sequential(
    nn.BatchNorm1d(1280),
    nn.Dropout(p=0.3),
    nn.Linear(1280, 512),
    nn.SiLU(),
    nn.BatchNorm1d(512),
    nn.Dropout(p=0.2),
    nn.Linear(512, num_classes),
)
model.load_state_dict(ckpt['model_state'])
model.eval()

# Check BN stats before
bn0_mean_before = model.classifier[0].running_mean.clone()
bn0_var_before  = model.classifier[0].running_var.clone()
print(f"    BN0 running_mean before: min={bn0_mean_before.min():.4f}, max={bn0_mean_before.max():.4f}")
print(f"    BN0 running_var before:  min={bn0_var_before.min():.4f}, max={bn0_var_before.max():.4f}")

# Calibrate with real val images
print(f"\n[3] Calibrating BN with validation images ...")
if not (STAGING_DIR / "val").exists():
    print(f"    ERROR: Staging dir not found: {STAGING_DIR}")
    sys.exit(1)

tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(IMG_SIZE),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

ds = datasets.ImageFolder(str(STAGING_DIR / "val"), transform=tf)
loader = torch.utils.data.DataLoader(ds, batch_size=32, shuffle=False, num_workers=0)

model.train()  # Set to train mode so BN updates running stats
print(f"    Processing {len(ds)} images ...")
with torch.no_grad():
    for i, (imgs, _) in enumerate(loader):
        _ = model(imgs)
        if (i+1) % 10 == 0:
            print(f"      Batch {i+1}/{len(loader)}", end='\r')
print(f"      Batch {len(loader)}/{len(loader)} [DONE]")

model.eval()

# Check BN stats after
bn0_mean_after = model.classifier[0].running_mean
bn0_var_after  = model.classifier[0].running_var
print(f"\n    BN0 running_mean after: min={bn0_mean_after.min():.4f}, max={bn0_mean_after.max():.4f}")
print(f"    BN0 running_var after:  min={bn0_var_after.min():.4f}, max={bn0_var_after.max():.4f}")

# Save updated checkpoint
print(f"\n[4] Saving calibrated checkpoint ...")
ckpt['model_state'] = model.state_dict()
torch.save(ckpt, CHECKPOINT)
print(f"    Checkpoint saved: {CHECKPOINT}")

print("\n" + "=" * 60)
print("  Calibration complete. Restart serve.py to use updated model.")
print("=" * 60)

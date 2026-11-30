# -*- coding: utf-8 -*-
"""
WildAI Sentinel -- Resume Training from Epoch 9
================================================
Continues EfficientNetV2-S classifier training from epoch 5,
reusing the cached backbone features and saved checkpoint.

  - Loads feature cache (no CNN forward pass needed, ~seconds)
  - Auto-detects checkpoint head architecture
  - Restores LR scheduler to epoch-8 state (cosine schedule correct)
  - Trains epochs 9 to 20  (12 epochs)
  - Optionally fine-tunes end-to-end for FINETUNE_EP epochs
  - Saves best checkpoint to model/wildlife_efficientnet_v2s.pth

Usage:
  py resume_train.py
"""
import io
import sys

# Force UTF-8 console output on Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

import json
import time
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset, WeightedRandomSampler
from torchvision import models

# ---- Reproducibility ---------------------------------------------------------
SEED = 42
random.seed(SEED)
torch.manual_seed(SEED)
np.random.seed(SEED)

# ==============================================================================
#  CONFIG  -- must be consistent with original train.py
# ==============================================================================
PROJECT_ROOT = Path(r"c:\Users\B SUNIL KUMAR\Downloads\FinalCapstone")
CACHE_DIR    = PROJECT_ROOT / "feature_cache"
MODEL_DIR    = PROJECT_ROOT / "model"
CHECKPOINT   = MODEL_DIR   / "wildlife_efficientnet_v2s.pth"
STAGING_DIR  = PROJECT_ROOT / "dataset_staged"

TOTAL_EPOCHS = 20          # original total epoch count
RESUME_EPOCH = 9           # continue FROM this epoch number (set to 21 to skip to fine-tune)
HEAD_BATCH   = 256
LR_HEAD      = 3e-3
WEIGHT_DECAY = 1e-4
FEAT_DIM     = 1280        # EfficientNetV2-S backbone output dimension

# Fine-tune phase (end-to-end on full images after head training)
FINETUNE_EP    = 3         # set 0 to skip
LR_FINETUNE    = 5e-5
BATCH_FINETUNE = 32
IMG_SIZE       = 224
NUM_WORKERS    = 0


# ==============================================================================
#  STEP 1 -- Load cached backbone features
# ==============================================================================
def load_features():
    print("\n[CACHE] Loading cached backbone features ...")
    if not (CACHE_DIR / "train_X.pt").exists():
        print(f"ERROR: Feature cache not found at {CACHE_DIR}")
        print("       Run train.py first to generate the cache.")
        sys.exit(1)

    train_X = torch.load(CACHE_DIR / "train_X.pt", weights_only=True)
    train_y = torch.load(CACHE_DIR / "train_y.pt", weights_only=True)
    val_X   = torch.load(CACHE_DIR / "val_X.pt",   weights_only=True)
    val_y   = torch.load(CACHE_DIR / "val_y.pt",   weights_only=True)

    with open(CACHE_DIR / "class_names.json") as f:
        class_names = json.load(f)

    print(f"  Train : {len(train_X)} samples")
    print(f"  Val   : {len(val_X)} samples")
    print(f"  Feat  : {train_X.shape[1]}-dim")
    print(f"  Classes ({len(class_names)}): {', '.join(class_names)}")
    return train_X, train_y, val_X, val_y, class_names


# ==============================================================================
#  STEP 2 -- Load head from checkpoint (auto-detect architecture)
# ==============================================================================
def load_head_from_checkpoint(num_classes: int, device):
    print(f"\n[LOAD] Loading checkpoint: {CHECKPOINT}")
    if not CHECKPOINT.exists():
        print(f"ERROR: Checkpoint not found: {CHECKPOINT}")
        sys.exit(1)

    ckpt = torch.load(CHECKPOINT, map_location=device, weights_only=False)
    saved_val_acc = ckpt.get("val_acc", 0.0)
    saved_epoch   = ckpt.get("epoch",   "?")
    print(f"  Saved epoch   : {saved_epoch}")
    print(f"  Saved val acc : {saved_val_acc * 100:.2f}%")

    # Inspect saved classifier keys to detect architecture
    cls_keys = {k: v for k, v in ckpt["model_state"].items() if "classifier" in k}
    has_bn   = any("running_mean" in k for k in cls_keys)
    print(f"  Classifier keys detected: {list(cls_keys.keys())}")

    if has_bn:
        # BN-style head: BN->Drop->Lin(1280,512)->SiLU->BN->Drop->Lin(512,N)
        # indices:        0    1    2               3    4   5     6
        head = nn.Sequential(
            nn.BatchNorm1d(FEAT_DIM),
            nn.Dropout(p=0.4),
            nn.Linear(FEAT_DIM, 512),
            nn.SiLU(),
            nn.BatchNorm1d(512),
            nn.Dropout(p=0.25),
            nn.Linear(512, num_classes),
        )
        print("  Head type: BN-style (7 layers)")
        full = models.efficientnet_v2_s(weights=None)
        full.classifier = head
        full.load_state_dict(ckpt["model_state"])
        head = full.classifier.to(device)

    else:
        # Original-style head: Drop->Lin(1280,512)->SiLU->Drop->Lin(512,N)
        # indices:              0    1               2    3     4
        head_orig = nn.Sequential(
            nn.Dropout(p=0.3),
            nn.Linear(FEAT_DIM, 512),
            nn.SiLU(),
            nn.Dropout(p=0.2),
            nn.Linear(512, num_classes),
        )
        print("  Head type: original-style (5 layers) -- will upgrade to BN-style")
        full = models.efficientnet_v2_s(weights=None)
        full.classifier = head_orig
        full.load_state_dict(ckpt["model_state"])
        head_orig = full.classifier

        # Upgrade to BN-style -- copy Linear weights, initialise BN fresh
        w1 = head_orig[1].weight.data.clone()
        b1 = head_orig[1].bias.data.clone()
        w2 = head_orig[4].weight.data.clone()
        b2 = head_orig[4].bias.data.clone()

        head = nn.Sequential(
            nn.BatchNorm1d(FEAT_DIM),
            nn.Dropout(p=0.3),
            nn.Linear(FEAT_DIM, 512),
            nn.SiLU(),
            nn.BatchNorm1d(512),
            nn.Dropout(p=0.2),
            nn.Linear(512, num_classes),
        ).to(device)

        head[2].weight.data = w1
        head[2].bias.data   = b1
        head[6].weight.data = w2
        head[6].bias.data   = b2
        print("  Linear weights transferred to upgraded BN-style head [OK]")

    trainable = sum(p.numel() for p in head.parameters() if p.requires_grad)
    print(f"  Trainable head params : {trainable:,}")
    print("  Head loaded [OK]")
    return head, saved_val_acc


# ==============================================================================
#  STEP 3 -- Resume head training  epochs RESUME_EPOCH..TOTAL_EPOCHS
# ==============================================================================
def resume_head_training(train_X, train_y, val_X, val_y,
                         head, num_classes, device, initial_best_acc):

    remaining = TOTAL_EPOCHS - RESUME_EPOCH + 1
    print(f"\n[TRAIN] Resuming head training: epoch {RESUME_EPOCH} -> {TOTAL_EPOCHS}"
          f"  ({remaining} epochs)")
    print(f"        Starting best val acc: {initial_best_acc * 100:.2f}%")

    # Weighted sampler to balance classes
    counts  = torch.bincount(train_y)
    weights = 1.0 / counts[train_y].float()
    sampler = WeightedRandomSampler(weights, len(weights), replacement=True)

    train_loader = DataLoader(TensorDataset(train_X, train_y),
                              batch_size=HEAD_BATCH, sampler=sampler)
    val_loader   = DataLoader(TensorDataset(val_X, val_y),
                              batch_size=HEAD_BATCH, shuffle=False)

    criterion = nn.CrossEntropyLoss(label_smoothing=0.05)
    optimizer = optim.AdamW(head.parameters(), lr=LR_HEAD, weight_decay=WEIGHT_DECAY)

    # Full 20-epoch cosine schedule -- fast-forward to where epoch 4 ended
    scheduler = optim.lr_scheduler.CosineAnnealingLR(
        optimizer, T_max=TOTAL_EPOCHS, eta_min=1e-5
    )
    print(f"        Fast-forwarding LR scheduler to epoch {RESUME_EPOCH - 1} ...")
    for _ in range(RESUME_EPOCH - 1):
        scheduler.step()
    print(f"        Resumed LR : {scheduler.get_last_lr()[0]:.4e}")

    best_acc   = initial_best_acc
    best_state = {k: v.clone() for k, v in head.state_dict().items()}
    history    = []

    print("-" * 76)
    print(f"{'Epoch':>6}  {'TrainLoss':>9}  {'TrainAcc':>8}  "
          f"{'ValLoss':>8}  {'ValAcc':>7}  {'LR':>9}")
    print("-" * 76)

    for epoch in range(RESUME_EPOCH, TOTAL_EPOCHS + 1):
        t0 = time.time()

        # Train
        head.train()
        tl, tc, tt = 0.0, 0, 0
        for X, y in train_loader:
            X, y = X.to(device), y.to(device)
            optimizer.zero_grad()
            out  = head(X)
            loss = criterion(out, y)
            loss.backward()
            optimizer.step()
            tl += loss.item() * len(X)
            tc += (out.argmax(1) == y).sum().item()
            tt += len(X)
        tr_loss = tl / tt
        tr_acc  = tc / tt

        # Validate
        head.eval()
        vl, vc, vt = 0.0, 0, 0
        with torch.no_grad():
            for X, y in val_loader:
                X, y = X.to(device), y.to(device)
                out  = head(X)
                loss = criterion(out, y)
                vl += loss.item() * len(X)
                vc += (out.argmax(1) == y).sum().item()
                vt += len(X)
        val_loss = vl / vt
        val_acc  = vc / vt

        scheduler.step()
        lr  = scheduler.get_last_lr()[0]
        ela = time.time() - t0

        mark = ""
        if val_acc > best_acc:
            best_acc   = val_acc
            best_state = {k: v.clone() for k, v in head.state_dict().items()}
            mark = "  << best"

        print(f"  {epoch:4d}   {tr_loss:9.4f}  {tr_acc*100:7.2f}%  "
              f"{val_loss:8.4f}  {val_acc*100:6.2f}%  {lr:.3e}  ({ela:.1f}s){mark}")

        history.append({
            "epoch":      epoch,
            "phase":      "head-resume",
            "train_loss": round(tr_loss,   4),
            "train_acc":  round(tr_acc  * 100, 2),
            "val_loss":   round(val_loss,  4),
            "val_acc":    round(val_acc * 100, 2),
        })

    print("-" * 76)
    print(f"\n  [OK] Head resume complete.  Best val acc = {best_acc * 100:.2f}%")
    head.load_state_dict(best_state)
    return head, history, best_acc


# ==============================================================================
#  STEP 4 -- Assemble full model + calibrate BN stats, then save
# ==============================================================================
def calibrate_bn_stats(head, device):
    """
    Run real images through head to populate BN running_mean/running_var.
    This is needed because training on cached features doesn't update BN stats.
    """
    from torchvision import datasets, transforms
    
    if not (STAGING_DIR / "train").exists():
        print(f"  WARNING: Cannot calibrate BN — staging dir not found: {STAGING_DIR}")
        return
    
    print(f"\n[CALIBRATE] Populating BatchNorm running statistics ...")
    
    tf = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(IMG_SIZE),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    
    # Use the validation set (smaller, representative)
    ds = datasets.ImageFolder(str(STAGING_DIR / "val"), transform=tf)
    loader = torch.utils.data.DataLoader(ds, batch_size=32, shuffle=False, num_workers=NUM_WORKERS)
    
    # Build full model with the head
    full = models.efficientnet_v2_s(
        weights=models.EfficientNet_V2_S_Weights.IMAGENET1K_V1
    ).to(device)
    full.classifier = head
    full.train()  # Set to train mode so BN updates running stats
    
    print(f"    Processing {len(ds)} val images through full model ...")
    with torch.no_grad():
        for imgs, _ in loader:
            imgs = imgs.to(device)
            _ = full(imgs)  # forward pass updates BN running stats
    
    full.eval()
    print("    BN calibration complete [OK]")
    return full


def save_full_model(head, class_names, val_acc, label="resumed", device="cpu"):
    print(f"\n[BUILD] Assembling full model + calibrating BN stats ...")
    
    # Calibrate BN stats with real images
    full = calibrate_bn_stats(head, device)
    
    if full is None:
        # Fallback if calibration couldn't run
        full = models.efficientnet_v2_s(weights=None)
        full.classifier = head
    
    full.eval()
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    torch.save({
        "epoch":       label,
        "model_state": full.state_dict(),
        "class_names": class_names,
        "val_acc":     val_acc,
        "img_size":    IMG_SIZE,
        "arch":        "efficientnet_v2_s",
    }, CHECKPOINT)
    with open(MODEL_DIR / "class_names.json", "w") as f:
        json.dump({str(i): n for i, n in enumerate(class_names)}, f, indent=2)
    print(f"  [SAVE] Checkpoint saved -> {CHECKPOINT}  (val_acc={val_acc*100:.2f}%)")


# ==============================================================================
#  STEP 5 -- Optional end-to-end fine-tune on real images
# ==============================================================================
def finetune(head, class_names, device, history, best_acc):
    if FINETUNE_EP <= 0:
        print("\n  (Fine-tune skipped; set FINETUNE_EP > 0 to enable)")
        return best_acc

    from torchvision import datasets, transforms

    print(f"\n[FINETUNE] End-to-end fine-tune -- {FINETUNE_EP} epochs on real images")
    if not (STAGING_DIR / "train").exists():
        print(f"  ERROR: Staging dir not found: {STAGING_DIR}. Run train.py first.")
        return best_acc

    full = models.efficientnet_v2_s(
        weights=models.EfficientNet_V2_S_Weights.IMAGENET1K_V1
    ).to(device)
    full.classifier = head

    for p in full.parameters():
        p.requires_grad = False
    for blk in list(full.features.children())[-2:]:
        for p in blk.parameters():
            p.requires_grad = True
    for p in full.classifier.parameters():
        p.requires_grad = True

    print(f"  Trainable params: "
          f"{sum(p.numel() for p in full.parameters() if p.requires_grad):,}")

    tf_tr = transforms.Compose([
        transforms.RandomResizedCrop(IMG_SIZE, scale=(0.75, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.1),
        transforms.RandomRotation(15),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    tf_val = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(IMG_SIZE),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    tr_ds = datasets.ImageFolder(str(STAGING_DIR / "train"), transform=tf_tr)
    v_ds  = datasets.ImageFolder(str(STAGING_DIR / "val"),   transform=tf_val)
    tr_ld = DataLoader(tr_ds, batch_size=BATCH_FINETUNE, shuffle=True,
                       num_workers=NUM_WORKERS, drop_last=True)
    v_ld  = DataLoader(v_ds,  batch_size=BATCH_FINETUNE, shuffle=False,
                       num_workers=NUM_WORKERS, drop_last=False)

    crit  = nn.CrossEntropyLoss(label_smoothing=0.05)
    optim_ = optim.AdamW(
        filter(lambda p: p.requires_grad, full.parameters()),
        lr=LR_FINETUNE, weight_decay=WEIGHT_DECAY,
    )
    sched = optim.lr_scheduler.CosineAnnealingLR(optim_, T_max=FINETUNE_EP, eta_min=1e-6)

    ft_best = best_acc
    print("-" * 68)
    print(f"{'FT-Ep':>6}  {'TrainLoss':>9}  {'TrainAcc':>8}  {'ValLoss':>8}  {'ValAcc':>7}")
    print("-" * 68)

    for ep in range(1, FINETUNE_EP + 1):
        t0 = time.time()
        full.train()
        tl, tc, tt = 0.0, 0, 0
        for imgs, lbls in tr_ld:
            imgs, lbls = imgs.to(device), lbls.to(device)
            optim_.zero_grad()
            out  = full(imgs)
            loss = crit(out, lbls)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(full.parameters(), 1.0)
            optim_.step()
            tl += loss.item() * len(imgs)
            tc += (out.argmax(1) == lbls).sum().item()
            tt += len(imgs)

        full.eval()
        vl, vc, vt = 0.0, 0, 0
        with torch.no_grad():
            for imgs, lbls in v_ld:
                imgs, lbls = imgs.to(device), lbls.to(device)
                out  = full(imgs)
                loss = crit(out, lbls)
                vl += loss.item() * len(imgs)
                vc += (out.argmax(1) == lbls).sum().item()
                vt += len(imgs)

        tl /= tt; ta = tc / tt
        vl /= vt; va = vc / vt
        sched.step()
        ela = time.time() - t0

        mark = ""
        if va > ft_best:
            ft_best = va
            save_full_model(full.classifier, class_names, va, label=f"finetune-ep{ep}", device=device)
            mark = "  << best"

        print(f"  FT-{ep:02d}   {tl:9.4f}  {ta*100:7.2f}%  {vl:8.4f}  {va*100:6.2f}%"
              f"  ({ela:.0f}s){mark}")

        history.append({
            "epoch": f"ft{ep}", "phase": "finetune-resume",
            "train_loss": round(tl, 4), "train_acc": round(ta * 100, 2),
            "val_loss":   round(vl, 4), "val_acc":   round(va * 100, 2),
        })

    print("-" * 68)
    print(f"\n  [OK] Fine-tune done.  Best val acc = {ft_best * 100:.2f}%")
    return ft_best


# ==============================================================================
#  MAIN
# ==============================================================================
def main():
    print("=" * 72)
    print("  WildAI Sentinel -- Resume Training from Epoch 9")
    print("=" * 72)
    print(f"  PyTorch     : {torch.__version__}")
    print(f"  Resuming    : epoch {RESUME_EPOCH} -> {TOTAL_EPOCHS}  "
          f"({TOTAL_EPOCHS - RESUME_EPOCH + 1} epochs)")
    print(f"  Fine-tune   : {FINETUNE_EP} epochs end-to-end after head training")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"  Device      : {device}")

    # 1. Load cached features
    train_X, train_y, val_X, val_y, class_names = load_features()
    num_classes = len(class_names)

    # 2. Load checkpoint -> head
    head, initial_best_acc = load_head_from_checkpoint(num_classes, device)

    # 3. Resume head training  epochs 5..20
    head, history, best_acc = resume_head_training(
        train_X, train_y, val_X, val_y,
        head, num_classes, device, initial_best_acc
    )

    # 4. Calibrate BN + save best model
    save_full_model(head, class_names, best_acc, label=f"resumed-ep{TOTAL_EPOCHS}", device=device)

    # 5. Save history
    with open(MODEL_DIR / "training_history.json", "w") as f:
        json.dump(history, f, indent=2)

    # 6. Optional fine-tune
    final_acc = finetune(head, class_names, device, history, best_acc)

    # Update history after fine-tune
    with open(MODEL_DIR / "training_history.json", "w") as f:
        json.dump(history, f, indent=2)

    print("\n" + "=" * 72)
    print(f"  Training complete!")
    print(f"  Final best val accuracy : {final_acc * 100:.2f}%")
    print(f"  Model saved             : {CHECKPOINT}")
    print("=" * 72)
    print("\n  Restart serve.py to load the updated model weights.\n")


if __name__ == "__main__":
    main()

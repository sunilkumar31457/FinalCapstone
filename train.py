"""
WildAI Sentinel — EfficientNetV2-S Classifier Training
=======================================================
Two-phase training strategy for fast CPU training:

  Phase 1 — Feature Extraction (one-time, ~5 min):
    Run ALL images through frozen EfficientNetV2-S backbone once.
    Cache the 1280-dim feature vectors to disk as .pt tensors.

  Phase 2 — Head Training (20 epochs, ~30 sec/epoch on CPU):
    Train only the classifier MLP on the cached features.
    No forward pass through the heavy CNN backbone needed.

  Phase 3 — Final Fine-tune (3 epochs, optional):
    Unfreeze last 2 blocks and fine-tune end-to-end on full images.

Output:
  model/wildlife_efficientnet_v2s.pth  — full model checkpoint
  model/class_names.json               — class index → label mapping

Dataset folder → class name mapping:
  Bear        → Brown Bear
  Leopard     → Snow Leopard  (merged with leopards)
  leopards    → Snow Leopard
  Markhor     → Markhor
  PANGOLINS   → Indian Pangolin
  tigers      → Bengal Tiger
  panthers    → Black Panther
  cheetahs    → Cheetah
  jaguars     → Jaguar
  panda       → Giant Panda
  red panda   → Red Panda
"""

import io
import sys

# Force UTF-8 console output on Windows
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

import json
import random
import shutil
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset, WeightedRandomSampler
from torchvision import datasets, models, transforms
from PIL import Image, UnidentifiedImageError

# ─── Reproducibility ──────────────────────────────────────
SEED = 42
random.seed(SEED)
torch.manual_seed(SEED)
np.random.seed(SEED)

# ══════════════════════════════════════════════════════════
#  CONFIG
# ══════════════════════════════════════════════════════════
DATASET_ROOT = Path(r"c:\Users\B SUNIL KUMAR\Downloads\Wildlife Animals Dataset (Snow Leopard, Brown Bear, Markhor)")
PROJECT_ROOT = Path(r"c:\Users\B SUNIL KUMAR\Downloads\FinalCapstone")
STAGING_DIR  = PROJECT_ROOT / "dataset_staged"
CACHE_DIR    = PROJECT_ROOT / "feature_cache"
MODEL_DIR    = PROJECT_ROOT / "model"

IMG_SIZE     = 224          # Full resolution for quality features
BATCH_SIZE   = 32           # Feature extraction batch size
HEAD_BATCH   = 256          # Head training batch (fast, small vectors)
NUM_EPOCHS   = 20           # Head training epochs
FINETUNE_EP  = 3            # Set >0 if you want end-to-end fine-tune after head training
LR_HEAD      = 3e-3         # Head LR
LR_FINETUNE  = 5e-5         # Fine-tune LR
WEIGHT_DECAY = 1e-4
VAL_SPLIT    = 0.2
NUM_WORKERS  = 0

FOLDER_CLASS_MAP = {
    "Bear":      "Brown Bear",
    "Leopard":   "Snow Leopard",
    "leopards":  "Snow Leopard",
    "Markhor":   "Markhor",
    "PANGOLINS": "Indian Pangolin",
    "tigers":    "Bengal Tiger",
    "panthers":  "Black Panther",
    "cheetahs":  "Cheetah",
    "jaguars":   "Jaguar",
    "panda":     "Giant Panda",
    "red panda": "Red Panda",
}
VALID_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".tif", ".webp"}


# ══════════════════════════════════════════════════════════
#  STEP 1 — Stage dataset into ImageFolder layout
# ══════════════════════════════════════════════════════════
def build_staged_dataset():
    print("\n📂  Stage 1 — Building dataset layout …")

    class_images: dict[str, list[Path]] = {}

    for folder, class_name in FOLDER_CLASS_MAP.items():
        folder_path = DATASET_ROOT / folder
        if not folder_path.exists():
            print(f"  ⚠  Skipping missing folder: {folder}")
            continue
        imgs = [p for p in folder_path.rglob("*") if p.is_file() and p.suffix.lower() in VALID_EXTS]
        good = []
        for p in imgs:
            try:
                with Image.open(p) as im:
                    im.verify()
                good.append(p)
            except Exception:
                pass
        if class_name not in class_images:
            class_images[class_name] = []
        class_images[class_name].extend(good)
        print(f"  ✅  {folder:12s} → {class_name:18s}  ({len(good)} images)")

    # Check if staging already valid
    if (STAGING_DIR / "train").exists():
        n = sum(1 for _ in (STAGING_DIR / "train").rglob("*") if _.is_file())
        print(f"  ♻️   Reusing existing staging ({n} train files)")
        return class_images

    if STAGING_DIR.exists():
        shutil.rmtree(STAGING_DIR)
    for split in ("train", "val"):
        (STAGING_DIR / split).mkdir(parents=True)

    for class_name, imgs in class_images.items():
        random.shuffle(imgs)
        split_i = max(1, int(len(imgs) * VAL_SPLIT))
        splits  = {"val": imgs[:split_i], "train": imgs[split_i:]}
        for split, split_imgs in splits.items():
            dest = STAGING_DIR / split / class_name
            dest.mkdir(parents=True, exist_ok=True)
            for i, src in enumerate(split_imgs):
                shutil.copy2(src, dest / f"{i:05d}{src.suffix.lower()}")
        print(f"  📁  {class_name:20s}  train={len(splits['train']):4d}  val={len(splits['val']):3d}")

    return class_images


# ══════════════════════════════════════════════════════════
#  STEP 2 — Extract and cache backbone features
# ══════════════════════════════════════════════════════════
def extract_features(backbone, device):
    cache_info = CACHE_DIR / "cache_info.json"

    # Check if valid cache exists
    if CACHE_DIR.exists() and cache_info.exists():
        with open(cache_info) as f:
            info = json.load(f)
        if info.get("img_size") == IMG_SIZE:
            print(f"  ♻️   Reusing feature cache (img_size={IMG_SIZE})")
            train_X = torch.load(CACHE_DIR / "train_X.pt", weights_only=True)
            train_y = torch.load(CACHE_DIR / "train_y.pt", weights_only=True)
            val_X   = torch.load(CACHE_DIR / "val_X.pt",   weights_only=True)
            val_y   = torch.load(CACHE_DIR / "val_y.pt",   weights_only=True)
            with open(CACHE_DIR / "class_names.json") as f:
                class_names = json.load(f)
            return train_X, train_y, val_X, val_y, class_names

    print(f"\n🔬  Stage 2 — Extracting backbone features (one-time, ~5 min) …")

    tf = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(IMG_SIZE),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    backbone.eval()

    all_X, all_y, class_names = {}, {}, None

    for split in ("train", "val"):
        ds = datasets.ImageFolder(str(STAGING_DIR / split), transform=tf)
        if class_names is None:
            class_names = ds.classes
        loader = DataLoader(ds, batch_size=BATCH_SIZE, shuffle=False,
                            num_workers=NUM_WORKERS)

        feats, labels = [], []
        t0 = time.time()
        total_batches = len(loader)

        with torch.no_grad():
            for i, (imgs, lbls) in enumerate(loader):
                imgs = imgs.to(device)
                f    = backbone(imgs).squeeze(-1).squeeze(-1)
                feats.append(f.cpu())
                labels.append(lbls)
                if (i + 1) % 10 == 0 or (i + 1) == total_batches:
                    elapsed = time.time() - t0
                    pct = (i + 1) / total_batches * 100
                    print(f"    [{split}] {i+1:4d}/{total_batches}  ({pct:.0f}%)  {elapsed:.0f}s", end="\r")

        print(f"    [{split}] ✅  {len(ds)} images → features extracted in {time.time()-t0:.0f}s          ")
        all_X[split] = torch.cat(feats,  dim=0)
        all_y[split] = torch.cat(labels, dim=0)

    # Save cache
    torch.save(all_X["train"], CACHE_DIR / "train_X.pt")
    torch.save(all_y["train"], CACHE_DIR / "train_y.pt")
    torch.save(all_X["val"],   CACHE_DIR / "val_X.pt")
    torch.save(all_y["val"],   CACHE_DIR / "val_y.pt")
    with open(CACHE_DIR / "class_names.json", "w") as f:
        json.dump(class_names, f)
    with open(cache_info, "w") as f:
        json.dump({"img_size": IMG_SIZE}, f)

    print(f"  💾  Feature cache saved to {CACHE_DIR}")
    return all_X["train"], all_y["train"], all_X["val"], all_y["val"], class_names


# ══════════════════════════════════════════════════════════
#  STEP 3 — Build classifier head
# ══════════════════════════════════════════════════════════
def build_head(in_features: int, num_classes: int) -> nn.Module:
    return nn.Sequential(
        nn.BatchNorm1d(in_features),
        nn.Dropout(p=0.4),
        nn.Linear(in_features, 512),
        nn.SiLU(),
        nn.BatchNorm1d(512),
        nn.Dropout(p=0.25),
        nn.Linear(512, num_classes),
    )


# ══════════════════════════════════════════════════════════
#  STEP 4 — Train head on cached features (fast)
# ══════════════════════════════════════════════════════════
def train_head(train_X, train_y, val_X, val_y, num_classes, device):
    print(f"\n🏋   Stage 3 — Training classifier head ({NUM_EPOCHS} epochs) …")
    print(f"     Feature dim : {train_X.shape[1]}   Train samples : {len(train_X)}   Val : {len(val_X)}")

    in_features = train_X.shape[1]
    head = build_head(in_features, num_classes).to(device)

    # Weighted sampler
    counts  = torch.bincount(train_y)
    weights = 1.0 / counts[train_y].float()
    sampler = WeightedRandomSampler(weights, len(weights), replacement=True)

    train_ds = TensorDataset(train_X, train_y)
    val_ds   = TensorDataset(val_X,   val_y)
    train_loader = DataLoader(train_ds, batch_size=HEAD_BATCH, sampler=sampler)
    val_loader   = DataLoader(val_ds,   batch_size=HEAD_BATCH, shuffle=False)

    criterion = nn.CrossEntropyLoss(label_smoothing=0.05)
    optimizer = optim.AdamW(head.parameters(), lr=LR_HEAD, weight_decay=WEIGHT_DECAY)
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=NUM_EPOCHS, eta_min=1e-5)

    best_val_acc = 0.0
    best_state   = None
    history      = []

    print("─" * 72)
    print(f"{'Epoch':>6}  {'Train Loss':>10}  {'Train Acc':>9}  {'Val Loss':>9}  {'Val Acc':>8}  {'LR':>10}")
    print("─" * 72)

    for epoch in range(1, NUM_EPOCHS + 1):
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
        train_loss = tl / tt
        train_acc  = tc / tt

        # Val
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
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_state   = {k: v.clone() for k, v in head.state_dict().items()}
            mark = "  💾 best"

        print(f"  {epoch:4d}   {train_loss:10.4f}  {train_acc*100:8.2f}%  {val_loss:9.4f}  {val_acc*100:7.2f}%  {lr:.2e}  ({ela:.1f}s){mark}")

        history.append({
            "epoch": epoch, "phase": "head",
            "train_loss": round(train_loss, 4), "train_acc": round(train_acc * 100, 2),
            "val_loss":   round(val_loss,   4), "val_acc":   round(val_acc   * 100, 2),
        })

    print("─" * 72)
    print(f"\n  ✅  Head training done.  Best val acc = {best_val_acc*100:.2f}%")
    head.load_state_dict(best_state)
    return head, history, best_val_acc


# ══════════════════════════════════════════════════════════
#  STEP 5 — Assemble full model + optional end-to-end finetune
# ══════════════════════════════════════════════════════════
def assemble_and_finetune(backbone, head, num_classes, class_names, device, history, best_acc):
    print(f"\n🔧  Stage 4 — Assembling full model …")

    # Attach trained head to backbone
    in_features = head[2].in_features   # Linear after BN+Dropout
    backbone.classifier = head
    model = backbone.to(device)

    # Save initial assembled checkpoint
    MODEL_DIR.mkdir(parents=True, exist_ok=True)

    def save_checkpoint(val_acc):
        torch.save({
            "epoch":       "assembled",
            "model_state": model.state_dict(),
            "class_names": class_names,
            "val_acc":     val_acc,
            "img_size":    IMG_SIZE,
            "arch":        "efficientnet_v2_s",
        }, MODEL_DIR / "wildlife_efficientnet_v2s.pth")
        with open(MODEL_DIR / "class_names.json", "w") as f:
            json.dump({str(i): n for i, n in enumerate(class_names)}, f, indent=2)

    save_checkpoint(best_acc)
    print(f"  💾  Checkpoint saved  (val_acc={best_acc*100:.2f}%)")

    # ── End-to-end fine-tune on real images ───────────────
    if FINETUNE_EP > 0:
        print(f"\n🔥  Stage 5 — End-to-end fine-tune ({FINETUNE_EP} epochs on full images) …")

        # Unfreeze last 2 feature blocks
        for param in model.parameters():
            param.requires_grad = False
        blocks = list(model.features.children())
        for block in blocks[-2:]:
            for param in block.parameters():
                param.requires_grad = True
        for param in model.classifier.parameters():
            param.requires_grad = True

        trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
        print(f"  Trainable params for fine-tune: {trainable:,}")

        tf_train = transforms.Compose([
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

        train_ds = datasets.ImageFolder(str(STAGING_DIR / "train"), transform=tf_train)
        val_ds   = datasets.ImageFolder(str(STAGING_DIR / "val"),   transform=tf_val)
        train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True,  num_workers=NUM_WORKERS)
        val_loader   = DataLoader(val_ds,   batch_size=BATCH_SIZE, shuffle=False, num_workers=NUM_WORKERS)

        criterion = nn.CrossEntropyLoss(label_smoothing=0.05)
        optimizer = optim.AdamW(
            filter(lambda p: p.requires_grad, model.parameters()),
            lr=LR_FINETUNE, weight_decay=WEIGHT_DECAY
        )
        scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=FINETUNE_EP, eta_min=1e-6)

        ft_best = best_acc
        print("─" * 72)
        print(f"{'Epoch':>6}  {'Train Loss':>10}  {'Train Acc':>9}  {'Val Loss':>9}  {'Val Acc':>8}")
        print("─" * 72)

        for epoch in range(1, FINETUNE_EP + 1):
            t0 = time.time()
            model.train()
            tl, tc, tt = 0.0, 0, 0
            for imgs, lbls in train_loader:
                imgs, lbls = imgs.to(device), lbls.to(device)
                optimizer.zero_grad()
                out  = model(imgs)
                loss = criterion(out, lbls)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                optimizer.step()
                tl += loss.item() * len(imgs)
                tc += (out.argmax(1) == lbls).sum().item()
                tt += len(imgs)

            model.eval()
            vl, vc, vt = 0.0, 0, 0
            with torch.no_grad():
                for imgs, lbls in val_loader:
                    imgs, lbls = imgs.to(device), lbls.to(device)
                    out  = model(imgs)
                    loss = criterion(out, lbls)
                    vl += loss.item() * len(imgs)
                    vc += (out.argmax(1) == lbls).sum().item()
                    vt += len(imgs)

            tl /= tt; ta = tc/tt
            vl /= vt; va = vc/vt
            scheduler.step()
            ela = time.time() - t0

            mark = ""
            if va > ft_best:
                ft_best = va
                save_checkpoint(va)
                mark = "  💾 best"
            print(f"  FT{epoch}    {tl:10.4f}  {ta*100:8.2f}%  {vl:9.4f}  {va*100:7.2f}%  ({ela:.0f}s){mark}")

            history.append({
                "epoch": f"ft{epoch}", "phase": "finetune",
                "train_loss": round(tl, 4), "train_acc": round(ta * 100, 2),
                "val_loss":   round(vl, 4), "val_acc":   round(va * 100, 2),
            })

        print("─" * 72)
        print(f"\n  ✅  Fine-tune done.  Best val acc = {ft_best*100:.2f}%")
        best_acc = ft_best

    # Final save regardless
    save_checkpoint(best_acc)
    with open(MODEL_DIR / "training_history.json", "w") as f:
        json.dump(history, f, indent=2)

    return best_acc


# ══════════════════════════════════════════════════════════
#  MAIN
# ══════════════════════════════════════════════════════════
def main():
    print("=" * 72)
    print("  WildAI Sentinel — EfficientNetV2-S Training Pipeline")
    print("=" * 72)
    print(f"  PyTorch      : {torch.__version__}")
    print(f"  Strategy     : Feature caching → fast head training → fine-tune")
    print(f"  Head epochs  : {NUM_EPOCHS}")
    print(f"  Finetune eps : {FINETUNE_EP}")
    print(f"  Image size   : {IMG_SIZE}×{IMG_SIZE}")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"  Device       : {device}")

    # Stage dataset
    build_staged_dataset()

    # Load EfficientNetV2-S backbone (features only, no head)
    print(f"\n🤖  Loading EfficientNetV2-S backbone …")
    full_model = models.efficientnet_v2_s(
        weights=models.EfficientNet_V2_S_Weights.IMAGENET1K_V1
    )
    backbone = nn.Sequential(
        full_model.features,
        full_model.avgpool,
        nn.Flatten(),
    ).to(device)
    backbone.eval()
    for p in backbone.parameters():
        p.requires_grad = False

    feat_dim = 1280
    print(f"  Feature dim  : {feat_dim}")

    # Extract + cache features
    train_X, train_y, val_X, val_y, class_names = extract_features(backbone, device)
    num_classes = len(class_names)
    print(f"\n  Classes ({num_classes}): {', '.join(class_names)}")

    # Train head
    head, history, best_acc = train_head(
        train_X, train_y, val_X, val_y, num_classes, device
    )

    # Reassemble + fine-tune
    full_model2 = models.efficientnet_v2_s(
        weights=models.EfficientNet_V2_S_Weights.IMAGENET1K_V1
    ).to(device)
    final_acc = assemble_and_finetune(
        full_model2, head, num_classes, class_names, device, history, best_acc
    )

    print("\n" + "=" * 72)
    print(f"  🎉  All done!  Final best val accuracy: {final_acc*100:.2f}%")
    print(f"  Model : {MODEL_DIR / 'wildlife_efficientnet_v2s.pth'}")
    print(f"  Classes: {MODEL_DIR / 'class_names.json'}")
    print("=" * 72)
    print("\n  ▶  Run 'py serve.py' to start the inference server.\n")


if __name__ == "__main__":
    main()

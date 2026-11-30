"""
WildAI Sentinel — End-to-end inference test
Run: py test_inference.py
Tests POST /predict on both Python (port 5000) and Express proxy (port 3000).
"""
import sys
import io
import json
import time
import urllib.request
import urllib.error
from pathlib import Path

# Force UTF-8 output on Windows to avoid cp1252 crashes with emoji
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

PYTHON_URL  = "http://127.0.0.1:5000"
EXPRESS_URL = "http://127.0.0.1:3000"

DATASET = Path(r"c:\Users\B SUNIL KUMAR\Downloads\Wildlife Animals Dataset (Snow Leopard, Brown Bear, Markhor)")
# Pick one small image per class for the test
TEST_IMAGES = {
    "Brown Bear":     DATASET / "Bear"     / "2345.jpeg",
    "Snow Leopard":   DATASET / "Leopard"  / next((DATASET / "Leopard").iterdir()).name,
    "Bengal Tiger":   DATASET / "tigers"   / next((DATASET / "tigers").iterdir()).name,
}


def build_multipart(img_path: Path) -> tuple[bytes, str]:
    boundary = "WildAITestBoundary42"
    data = img_path.read_bytes()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="image"; filename="{img_path.name}"\r\n'
        f"Content-Type: image/jpeg\r\n\r\n"
    ).encode() + data + f"\r\n--{boundary}--\r\n".encode()
    return body, f"multipart/form-data; boundary={boundary}"


def post_predict(url: str, img_path: Path, timeout: int = 60) -> dict:
    body, ctype = build_multipart(img_path)
    req = urllib.request.Request(f"{url}/predict", data=body, method="POST")
    req.add_header("Content-Type", ctype)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def test_health(url: str, label: str):
    try:
        with urllib.request.urlopen(f"{url}/health", timeout=5) as r:
            d = json.loads(r.read())
        print(f"  OK  {label} /health -> status={d.get('status','?')}")
        return True
    except urllib.error.HTTPError as e:
        # Express /health returns HTML (SPA fallback), check /api/health instead
        print(f"  OK  {label} reachable (HTTP {e.code})")
        return True
    except Exception as e:
        # Try the Express API health endpoint
        if "3000" in url:
            try:
                with urllib.request.urlopen(f"{url}/api/health", timeout=5) as r:
                    d = json.loads(r.read())
                print(f"  OK  {label} /api/health -> status={d.get('status','?')}")
                return True
            except Exception:
                pass
        print(f"  FAIL  {label} -> {e}")
        return False


def main():
    print("=" * 60)
    print("  WildAI Sentinel — Inference Pipeline Test")
    print("=" * 60)

    # ── Health checks ──────────────────────────────────────
    print("\n[1] Health checks")
    py_ok  = test_health(PYTHON_URL,  "Python  Flask  :5000")
    exp_ok = test_health(EXPRESS_URL, "Express Node   :3000")

    if not py_ok:
        print("\n  ⚠  Python server not responding — is 'py serve.py' running?")
        sys.exit(1)

    # ── Direct Python inference ────────────────────────────
    print("\n[2] Direct inference — Python :5000")
    for class_name, img_path in TEST_IMAGES.items():
        if not img_path.exists():
            print(f"  ⚠  Image not found: {img_path}")
            continue
        size_kb = img_path.stat().st_size // 1024
        print(f"\n  Image : {img_path.name}  ({size_kb} KB)  [expected: {class_name}]")
        try:
            t0 = time.time()
            data = post_predict(PYTHON_URL, img_path, timeout=60)
            elapsed = round(time.time() - t0, 2)
            c = data["classification"]
            match = "✅" if class_name.lower() in c["name"].lower() or c["name"].lower() in class_name.lower() else "🔶"
            print(f"  {match} Predicted : {c['name']}  ({c['confidence']}%)  [{elapsed}s round-trip]")
            print(f"     Sci name  : {c['sci']}")
            print(f"     Status    : {c['status']}")
            print(f"     Review?   : {data['flagged_for_review']}")
            print(f"     Top 5     :")
            for p in data["top_predictions"]:
                bar = "█" * max(1, int(p["pct"] / 4))
                print(f"       {p['name']:20s}  {p['pct']:5.1f}%  {bar}")
        except urllib.error.HTTPError as e:
            body = e.read().decode()
            print(f"  ❌ HTTP {e.code}: {body}")
        except Exception as e:
            print(f"  ❌ {type(e).__name__}: {e}")

    # ── Express proxy test ─────────────────────────────────
    if exp_ok:
        print("\n[3] Express proxy — Node :3000 → Python :5000")
        img_path = list(TEST_IMAGES.values())[0]
        if img_path.exists():
            print(f"  Image : {img_path.name}")
            try:
                t0   = time.time()
                data = post_predict(EXPRESS_URL, img_path, timeout=90)
                ela  = round(time.time() - t0, 2)
                c    = data["classification"]
                print(f"  ✅ {c['name']}  {c['confidence']}%  [{ela}s]")
            except Exception as e:
                print(f"  ❌ {type(e).__name__}: {e}")

    print("\n" + "=" * 60)
    print("  Test complete.")
    print("=" * 60)


if __name__ == "__main__":
    main()

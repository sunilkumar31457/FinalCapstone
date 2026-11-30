"""
WildAI Sentinel — Camera Trap Receiver & Integration Server
============================================================
File: camera_trap/server/server.py

Features:
- Lightweight Flask server on port 8000 (0.0.0.0 for LAN access)
- POST /upload: receives camera-trap images from phone, validates, saves to incoming/,
  and immediately acknowledges without blocking capture flow.
- Background Ingestion Worker: watches incoming/, calls existing detection adapter,
  saves structured detection records to results/, moves file to processed/ (or failed/).
- Section 13 & 14 Camera Trap Dashboard with live stats, preview, detection badges, and table.
- Section 2 & 3 Zero-Install Mobile Web Camera-Trap Client (/mobile).
- Structured logging to console and logs/camera_trap.log.
"""

import datetime
import io
import json
import logging
import os
import re
import shutil
import socket
import sys
import threading
import time
from pathlib import Path

# Force UTF-8 console output on Windows
if sys.stdout and hasattr(sys.stdout, 'buffer'):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
if sys.stderr and hasattr(sys.stderr, 'buffer'):
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

from flask import Flask, request, jsonify, render_template, send_from_directory
from werkzeug.utils import secure_filename

# Paths
SERVER_DIR       = Path(__file__).resolve().parent
CAMERA_TRAP_DIR  = SERVER_DIR.parent
PROJECT_ROOT     = CAMERA_TRAP_DIR.parent

INCOMING_DIR     = CAMERA_TRAP_DIR / "incoming"
PROCESSED_DIR    = CAMERA_TRAP_DIR / "processed"
FAILED_DIR       = CAMERA_TRAP_DIR / "failed"
RESULTS_DIR      = CAMERA_TRAP_DIR / "results"
LOGS_DIR         = CAMERA_TRAP_DIR / "logs"

for d in [INCOMING_DIR, PROCESSED_DIR, FAILED_DIR, RESULTS_DIR, LOGS_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# Add parent directory to sys.path so existing_detection can be imported
if str(CAMERA_TRAP_DIR) not in sys.path:
    sys.path.insert(0, str(CAMERA_TRAP_DIR))

from existing_detection.adapter import detect_species

# Setup Logging
LOG_FILE = LOGS_DIR / "camera_trap.log"

class TrapLogFormatter(logging.Formatter):
    def format(self, record):
        timestamp = datetime.datetime.fromtimestamp(record.created).strftime("%H:%M:%S")
        return f"[{timestamp}] {record.getMessage()}"

logger = logging.getLogger("CameraTrap")
logger.setLevel(logging.INFO)

file_handler = logging.FileHandler(LOG_FILE, encoding="utf-8")
file_handler.setFormatter(TrapLogFormatter())
console_handler = logging.StreamHandler(sys.stdout)
console_handler.setFormatter(TrapLogFormatter())

logger.addHandler(file_handler)
logger.addHandler(console_handler)

# Flask Application
app = Flask(__name__, template_folder=str(SERVER_DIR / "templates"), static_folder=str(SERVER_DIR / "static"))
app.config['MAX_CONTENT_LENGTH'] = 30 * 1024 * 1024  # 30MB max upload

# In-Memory Telemetry & State
STATE = {
    "server_start_time": datetime.datetime.now().isoformat(),
    "images_received": 0,
    "images_processed": 0,
    "images_failed": 0,
    "latest_image": None,
    "latest_detection": None,
    "latest_confidence": None,
    "latest_boxes": [],
    "latest_top_predictions": [],
    "last_phone_heartbeat": None,
    "phone_device_name": None,
    "phone_battery_pct": None,
}

STATE_LOCK = threading.Lock()
ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff'}


def get_local_ip():
    """Detect local LAN IPv4 address to display in dashboard and CLI."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


AUTO_IP = get_local_ip()
LOCAL_IP = os.environ.get("CAMERA_TRAP_IP") or AUTO_IP
PORT = int(os.environ.get("CAMERA_TRAP_PORT", 8000))


def sanitize_filename(name: str) -> str:
    """Ensure safe, compliant camera-trap filename: CAMERA_YYYYMMDD_HHMMSS_XXX.jpg"""
    base = os.path.basename(name)
    clean = re.sub(r'[^a-zA-Z0-9_.-]', '_', base)
    if not clean or not any(clean.lower().endswith(ext) for ext in ALLOWED_EXTENSIONS):
        now = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        seq = int(time.time() * 1000) % 1000
        clean = f"CAMERA_{now}_{seq:03d}.jpg"
    return clean


# ═══════════════════════════════════════════════════════════════
#  BACKGROUND INGESTION & DETECTION WORKER
# ═══════════════════════════════════════════════════════════════
def background_ingestion_worker():
    """
    Monitors incoming/ for new images, runs the existing species detection adapter,
    saves structured results to results/, moves image to processed/ or failed/.
    """
    logger.info("Background camera-trap ingestion watcher started.")

    while True:
        try:
            # Find all image files in incoming directory
            incoming_files = [
                f for f in INCOMING_DIR.iterdir()
                if f.is_file() and f.suffix.lower() in ALLOWED_EXTENSIONS
            ]

            # Sort by creation time to process in order
            incoming_files.sort(key=lambda p: p.stat().st_ctime)

            for img_path in incoming_files:
                if not img_path.exists():
                    continue

                filename = img_path.name

                # Wait slightly if file is still being actively written by an HTTP upload
                try:
                    s1 = img_path.stat().st_size
                    time.sleep(0.15)
                    if not img_path.exists() or img_path.stat().st_size != s1 or s1 == 0:
                        continue  # still uploading, skip to next loop iteration
                except Exception:
                    continue

                logger.info(f"Image received: {filename}")
                logger.info(f"Detection started for {filename}")

                try:
                    # Run existing species detection model
                    det_result = detect_species(img_path)
                    species = det_result.get("species", "Unknown")
                    confidence = det_result.get("confidence", 0.0)

                    logger.info("Detection completed")
                    logger.info(f"Species: {species}")
                    logger.info(f"Confidence: {confidence:.1f}%")

                    # Structured result payload
                    timestamp_str = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                    record = {
                        "filename": filename,
                        "timestamp": timestamp_str,
                        "species": species,
                        "confidence": confidence,
                        "boxes": det_result.get("boxes", []),
                        "detections": det_result.get("detections", []),
                        "top_predictions": det_result.get("top_predictions", []),
                        "pipeline": det_result.get("pipeline", "MegaDetector V6 → EfficientNetV2-S"),
                        "status": "Processed",
                    }

                    # Write JSON to results/
                    json_path = RESULTS_DIR / f"{img_path.stem}.json"
                    with open(json_path, "w", encoding="utf-8") as jf:
                        json.dump(record, jf, indent=2)

                    # Safely copy image to processed/ first, verify, then remove incoming
                    dest_path = PROCESSED_DIR / filename
                    shutil.copy2(str(img_path), str(dest_path))
                    if dest_path.exists() and dest_path.stat().st_size > 0:
                        try:
                            img_path.unlink()
                        except Exception:
                            pass

                    # Update State
                    with STATE_LOCK:
                        STATE["images_processed"] += 1
                        STATE["latest_image"] = filename
                        STATE["latest_detection"] = species
                        STATE["latest_confidence"] = confidence
                        STATE["latest_boxes"] = det_result.get("boxes", [])
                        STATE["latest_top_predictions"] = det_result.get("top_predictions", [])

                except Exception as ex:
                    logger.error(f"Detection error on {filename}: {ex}")
                    if img_path.exists():
                        dest_failed = FAILED_DIR / filename
                        try:
                            shutil.copy2(str(img_path), str(dest_failed))
                            img_path.unlink()
                        except Exception:
                            pass

                    with STATE_LOCK:
                        STATE["images_failed"] += 1

            time.sleep(0.4)

        except Exception as e:
            logger.error(f"Ingestion worker loop error: {e}")
            time.sleep(1.0)


# Start background ingestion thread
watcher_thread = threading.Thread(target=background_ingestion_worker, daemon=True)
watcher_thread.start()


# ═══════════════════════════════════════════════════════════════
#  HTTP ENDPOINTS
# ═══════════════════════════════════════════════════════════════

@app.route("/upload", methods=["POST"])
def upload_image():
    """
    Primary image ingestion endpoint for Android phone / mobile client.
    Saves image to incoming/ and immediately returns JSON acknowledgement.
    """
    file = None
    if "image" in request.files:
        file = request.files["image"]
    elif "file" in request.files:
        file = request.files["file"]
    
    if not file or file.filename == "":
        logger.warning("Upload rejected: No file provided in request.")
        return jsonify({"success": False, "error": "No image file provided"}), 400

    orig_name = file.filename
    clean_name = sanitize_filename(orig_name)
    dest_path = INCOMING_DIR / clean_name

    # Handle duplicate filename collision safely
    if dest_path.exists():
        now = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        seq = int(time.time() * 1000) % 1000
        clean_name = f"CAMERA_{now}_{seq:03d}_{clean_name}"
        dest_path = INCOMING_DIR / clean_name

    file.save(str(dest_path))

    with STATE_LOCK:
        STATE["images_received"] += 1
        STATE["last_phone_heartbeat"] = time.time()

    return jsonify({
        "success": True,
        "filename": clean_name,
        "size_bytes": dest_path.stat().st_size,
        "timestamp": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }), 200


@app.route("/heartbeat", methods=["GET", "POST"])
def phone_heartbeat():
    """Phone periodically pings to maintain 🟢 Connected status and report device telemetry."""
    data = request.get_json(silent=True) or {}
    device_name = data.get("device") or request.args.get("device")
    if not device_name:
        ua = request.headers.get("User-Agent", "")
        if "Android" in ua:
            device_name = "Android Phone"
        elif "iPhone" in ua:
            device_name = "iPhone Camera"
        else:
            device_name = "Mobile Phone"

    with STATE_LOCK:
        STATE["last_phone_heartbeat"] = time.time()
        STATE["phone_device_name"] = device_name
        if "battery" in data:
            STATE["phone_battery_pct"] = data["battery"]

    return jsonify({"status": "ok", "server_time": time.time(), "connected": True})


@app.route("/health", methods=["GET"])
@app.route("/status", methods=["GET"])
def server_status():
    """Liveness check and connection diagnostics."""
    # If request comes from phone (remote IP or ?from=phone), update heartbeat
    if request.args.get("from") == "phone" or (request.remote_addr and request.remote_addr not in ("127.0.0.1", "::1", "localhost")):
        with STATE_LOCK:
            STATE["last_phone_heartbeat"] = time.time()
            if not STATE["phone_device_name"]:
                STATE["phone_device_name"] = "Android Phone"

    with STATE_LOCK:
        is_connected = False
        if STATE["last_phone_heartbeat"]:
            is_connected = (time.time() - STATE["last_phone_heartbeat"]) < 25  # active within 25s

        pending_count = len(list(INCOMING_DIR.glob("*")))

        curr_ip = os.environ.get("CAMERA_TRAP_IP") or get_local_ip()
        return jsonify({
            "status": "ok",
            "server": "WildAI Camera-Trap Receiver",
            "local_ip": curr_ip,
            "port": PORT,
            "phone_status": "Connected" if is_connected else "Disconnected",
            "images_received": STATE["images_received"],
            "images_processed": STATE["images_processed"],
            "images_pending": pending_count,
            "images_failed": STATE["images_failed"],
            "latest_image": STATE["latest_image"],
            "latest_detection": STATE["latest_detection"],
            "latest_confidence": STATE["latest_confidence"],
        })


@app.route("/api/stats", methods=["GET"])
def api_stats():
    """Live stats for dashboard polling."""
    with STATE_LOCK:
        is_connected = False
        if STATE["last_phone_heartbeat"]:
            is_connected = (time.time() - STATE["last_phone_heartbeat"]) < 20

        pending_count = len(list(INCOMING_DIR.glob("*")))

        # Check if latest_image actually exists on disk in processed/
        latest_img = STATE["latest_image"]
        if not latest_img or not (PROCESSED_DIR / latest_img).exists():
            existing = sorted(PROCESSED_DIR.glob("*.jpg"), key=lambda p: p.stat().st_mtime, reverse=True)
            if existing:
                latest_img = existing[0].name
                STATE["latest_image"] = latest_img
                # Load corresponding metadata
                meta_json = RESULTS_DIR / f"{existing[0].stem}.json"
                if meta_json.exists():
                    try:
                        with open(meta_json, "r", encoding="utf-8") as jf:
                            mdata = json.load(jf)
                            STATE["latest_detection"] = mdata.get("species", STATE["latest_detection"])
                            STATE["latest_confidence"] = mdata.get("confidence", STATE["latest_confidence"])
                            STATE["latest_top_predictions"] = mdata.get("top_predictions", STATE["latest_top_predictions"])
                    except Exception:
                        pass

        curr_ip = os.environ.get("CAMERA_TRAP_IP") or get_local_ip()
        return jsonify({
            "phone_connected": is_connected,
            "phone_device": STATE["phone_device_name"] or "Android Camera",
            "phone_battery": STATE["phone_battery_pct"],
            "images_received": STATE["images_received"],
            "images_processed": STATE["images_processed"],
            "images_pending": pending_count,
            "images_failed": STATE["images_failed"],
            "latest_image": latest_img,
            "latest_detection": STATE["latest_detection"],
            "latest_confidence": STATE["latest_confidence"],
            "latest_top_predictions": STATE["latest_top_predictions"],
            "local_ip": curr_ip,
            "port": PORT
        })


@app.route("/api/records", methods=["GET"])
def api_records():
    """Returns history table of processed camera trap detections."""
    records = []
    json_files = list(RESULTS_DIR.glob("*.json"))
    # Sort newest first
    json_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)

    for jf in json_files[:100]:
        try:
            with open(jf, "r", encoding="utf-8") as f:
                data = json.load(f)
                img_name = data.get("filename", "")
                data["has_image"] = (PROCESSED_DIR / img_name).exists()
                records.append(data)
        except Exception:
            continue

    return jsonify({"records": records, "total": len(json_files)})


@app.route("/api/logs", methods=["GET"])
def api_logs():
    """Returns the last 50 log lines for live dashboard console."""
    if not LOG_FILE.exists():
        return jsonify({"logs": []})
    try:
        with open(LOG_FILE, "r", encoding="utf-8", errors="replace") as f:
            lines = f.readlines()
        return jsonify({"logs": [line.strip() for line in lines[-50:]]})
    except Exception as e:
        return jsonify({"logs": [f"Error reading logs: {e}"]})


@app.route("/image/processed/<path:filename>")
def serve_processed_image(filename):
    """Serves processed images for dashboard preview."""
    target = PROCESSED_DIR / filename
    if target.exists():
        return send_from_directory(PROCESSED_DIR, filename)
    target_in = INCOMING_DIR / filename
    if target_in.exists():
        return send_from_directory(INCOMING_DIR, filename)
    target_fail = FAILED_DIR / filename
    if target_fail.exists():
        return send_from_directory(FAILED_DIR, filename)
    # If the requested file is missing, fallback to newest valid processed image
    existing = sorted(PROCESSED_DIR.glob("*.jpg"), key=lambda p: p.stat().st_mtime, reverse=True)
    if existing:
        return send_from_directory(PROCESSED_DIR, existing[0].name)
    abort(404)


@app.route("/image/incoming/<path:filename>")
def serve_incoming_image(filename):
    return send_from_directory(INCOMING_DIR, filename)


@app.route("/")
def index_dashboard():
    """Serves the rich desktop Camera Trap Dashboard."""
    curr_ip = os.environ.get("CAMERA_TRAP_IP") or get_local_ip()
    return render_template("dashboard.html", local_ip=curr_ip, auto_ip=curr_ip, port=PORT)


@app.route("/mobile")
def mobile_trap_client():
    """Serves the zero-install mobile web camera-trap client for phone browsers."""
    with STATE_LOCK:
        STATE["last_phone_heartbeat"] = time.time()
        ua = request.headers.get("User-Agent", "")
        STATE["phone_device_name"] = "Android Phone" if "Android" in ua else "Mobile Phone"
    curr_ip = os.environ.get("CAMERA_TRAP_IP") or get_local_ip()
    return render_template("mobile_trap.html", local_ip=curr_ip, auto_ip=curr_ip, port=PORT)


# ═══════════════════════════════════════════════════════════════
#  SERVER ENTRYPOINT
# ═══════════════════════════════════════════════════════════════
if __name__ == "__main__":
    print("")
    print("=" * 65)
    print("  🌿 WildAI Sentinel — Camera Trap Image Transfer System")
    print("=" * 65)
    print(f"  💻 Laptop Dashboard  : http://localhost:{PORT} or http://{LOCAL_IP}:{PORT}")
    print(f"  📱 Mobile Phone Client: http://{LOCAL_IP}:{PORT}/mobile")
    print(f"  📡 Upload Endpoint   : http://{LOCAL_IP}:{PORT}/upload")
    print(f"  📁 Incoming Storage  : {INCOMING_DIR}")
    print(f"  📁 Processed Storage : {PROCESSED_DIR}")
    print(f"  📁 Detection Results : {RESULTS_DIR}")
    print("=" * 65)
    print("  Press Ctrl+C to stop")
    print("")

    app.run(host="0.0.0.0", port=PORT, debug=False, threaded=True)

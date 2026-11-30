/* ============================================================
   WildAI Sentinel — Backend Server
   Serves static frontend + REST API endpoints
   ============================================================ */

const express  = require('express');
const path     = require('path');
const multer   = require('multer');

const app  = express();
const PORT        = process.env.PORT        || 3000;
const PYTHON_PORT = process.env.PYTHON_PORT || 5000;
const PYTHON_URL  = `http://127.0.0.1:${PYTHON_PORT}`;

// multer: store uploads in memory, 20 MB limit
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

/* ── Middleware ─────────────────────────────────────────── */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve all static frontend files (index.html, app.js, charts.js, styles.css)
app.use(express.static(path.join(__dirname)));

/* ── CORS headers (useful if frontend calls API from browser) ── */
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

/* ── Species data ───────────────────────────────────────── */
const species = [
  { id: 'snow-leopard',  name: 'Snow Leopard',    emoji: '🐆', sciName: 'Panthera uncia',           status: 'Endangered',           color: '#4895ef', rarity: 'rare',      count: 142, conf: 91 },
  { id: 'red-panda',     name: 'Red Panda',        emoji: '🦊', sciName: 'Ailurus fulgens',           status: 'Endangered',           color: '#e05b2b', rarity: 'rare',      count: 87,  conf: 88 },
  { id: 'bengal-tiger',  name: 'Bengal Tiger',     emoji: '🐯', sciName: 'Panthera tigris tigris',    status: 'Endangered',           color: '#d4a853', rarity: 'common',    count: 324, conf: 94 },
  { id: 'black-panther', name: 'Black Panther',    emoji: '🐈', sciName: 'Panthera pardus',           status: 'Vulnerable',           color: '#9b59b6', rarity: 'rare',      count: 61,  conf: 85 },
  { id: 'pangolin',      name: 'Indian Pangolin',  emoji: '🦔', sciName: 'Manis crassicaudata',       status: 'Critically Endangered',color: '#52b788', rarity: 'very-rare', count: 23,  conf: 79 },
];

/* ── Camera zone data ───────────────────────────────────── */
const cameraZones = [
  { id: 'CZ01', name: 'Corbett Alpha',    x: 28, y: 38, count: 187, species: ['Bengal Tiger', 'Snow Leopard'],          active: true,  hotLevel: 'high' },
  { id: 'CZ02', name: 'Sundarbans Beta',  x: 62, y: 55, count: 134, species: ['Bengal Tiger'],                          active: true,  hotLevel: 'high' },
  { id: 'CZ03', name: 'Kaziranga East',   x: 70, y: 30, count: 89,  species: ['Red Panda', 'Bengal Tiger'],             active: true,  hotLevel: 'med'  },
  { id: 'CZ04', name: 'Namdapha Ridge',   x: 82, y: 22, count: 67,  species: ['Red Panda', 'Black Panther'],            active: true,  hotLevel: 'med'  },
  { id: 'CZ05', name: 'Satpura South',    x: 45, y: 65, count: 41,  species: ['Bengal Tiger', 'Indian Pangolin'],       active: true,  hotLevel: 'low'  },
  { id: 'CZ06', name: 'Hemis Highlands',  x: 18, y: 18, count: 29,  species: ['Snow Leopard'],                          active: false, hotLevel: 'low'  },
  { id: 'CZ07', name: 'Periyar Depth',    x: 40, y: 82, count: 53,  species: ['Black Panther', 'Indian Pangolin'],      active: true,  hotLevel: 'med'  },
];

/* ── Alerts data ────────────────────────────────────────── */
const alerts = [
  { id: 1, type: 'danger',  icon: '🔴', title: 'Critical: Indian Pangolin sighted — review required',  desc: 'Camera CZ05 · Confidence 55% · Awaiting expert verification', time: 'Just now',  tag: 'Rare Species'    },
  { id: 2, type: 'warn',    icon: '⚠️',  title: 'Low-confidence prediction flagged for human review',   desc: 'Snow Leopard prediction · Camera CZ06 · Confidence 42%',      time: '8 min ago', tag: 'Low Confidence'  },
  { id: 3, type: 'info',    icon: '📡', title: 'High wildlife activity detected in Camera Zone 02',    desc: '18 detections in the last 4 hours · Sundarbans Beta zone',    time: '22 min ago',tag: 'Activity Spike'  },
  { id: 4, type: 'success', icon: '✅', title: 'Batch processing completed — 47 images analyzed',      desc: 'Auto-accepted: 41 · Flagged for review: 6 · Errors: 0',       time: '1h ago',    tag: 'System'          },
  { id: 5, type: 'warn',    icon: '🌙', title: 'Night-time IR detection — reduced model accuracy',     desc: 'Camera CZ04 · Black Panther · Confidence 48%',               time: '2h ago',    tag: 'Night Detection' },
  { id: 6, type: 'info',    icon: '📸', title: 'Multiple animals detected in single frame',            desc: 'Camera CZ01 · Bengal Tiger × 2 · Confidence 89%',            time: '3h ago',    tag: 'Multi-Animal'    },
  { id: 7, type: 'success', icon: '🎯', title: 'Snow Leopard re-sighting confirmed by ranger',        desc: 'Camera CZ06 · Manual review completed',                       time: '5h ago',    tag: 'Verified'        },
];

/* ── Review items ───────────────────────────────────────── */
const reviewItems = [
  { id: 1, species: 'Snow Leopard',   conf: 42, alt: 'Black Panther',  loc: 'Hemis Highlands', date: '2026-09-19 22:14', reason: 'Low confidence', status: 'pending',  emoji: '🐆', color: '#4895ef' },
  { id: 2, species: 'Indian Pangolin',conf: 55, alt: 'Red Panda',       loc: 'Satpura South',   date: '2026-09-19 19:02', reason: 'Rare species',   status: 'pending',  emoji: '🦔', color: '#52b788' },
  { id: 3, species: 'Black Panther',  conf: 48, alt: 'Bengal Tiger',    loc: 'Namdapha Ridge',  date: '2026-09-18 03:45', reason: 'Night IR image', status: 'pending',  emoji: '🐈', color: '#9b59b6' },
  { id: 4, species: 'Red Panda',      conf: 61, alt: 'Snow Leopard',    loc: 'Kaziranga East',  date: '2026-09-18 11:20', reason: 'Motion blur',    status: 'reviewed', emoji: '🦊', color: '#e05b2b' },
  { id: 5, species: 'Snow Leopard',   conf: 38, alt: 'Indian Pangolin', loc: 'Corbett Alpha',   date: '2026-09-17 07:55', reason: 'Occlusion',      status: 'pending',  emoji: '🐆', color: '#4895ef' },
  { id: 6, species: 'Bengal Tiger',   conf: 57, alt: 'Black Panther',   loc: 'Sundarbans Beta', date: '2026-09-17 16:30', reason: 'Multi-animal',   status: 'pending',  emoji: '🐯', color: '#d4a853' },
];

/* ══════════════════════════════════════════════════════════
   REST API ROUTES
══════════════════════════════════════════════════════════ */

/* ── Health check ───────────────────────────────────────── */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'WildAI Sentinel API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

/* ── Dashboard stats ────────────────────────────────────── */
app.get('/api/stats', (req, res) => {
  res.json({
    totalImages:      12847,
    animalsDetected:  637,
    speciesCount:     species.length,
    pendingReview:    reviewItems.filter(r => r.status === 'pending').length,
    rareSpecies:      113,
    reviewQueue:      reviewItems.length,
    activeCameras:    cameraZones.filter(z => z.active).length,
    totalCameras:     cameraZones.length,
  });
});

/* ── Species endpoints ──────────────────────────────────── */
app.get('/api/species', (req, res) => {
  res.json(species);
});

app.get('/api/species/:id', (req, res) => {
  const found = species.find(s => s.id === req.params.id);
  if (!found) return res.status(404).json({ error: 'Species not found' });
  res.json(found);
});

/* ── Camera zones ───────────────────────────────────────── */
app.get('/api/cameras', (req, res) => {
  res.json(cameraZones);
});

app.get('/api/cameras/:id', (req, res) => {
  const found = cameraZones.find(c => c.id === req.params.id);
  if (!found) return res.status(404).json({ error: 'Camera zone not found' });
  res.json(found);
});

/* ── Alerts ─────────────────────────────────────────────── */
app.get('/api/alerts', (req, res) => {
  const { type } = req.query;
  const result = type ? alerts.filter(a => a.type === type) : alerts;
  res.json(result);
});

/* ── Review queue ───────────────────────────────────────── */
app.get('/api/review', (req, res) => {
  const { status } = req.query;
  const result = status ? reviewItems.filter(r => r.status === status) : reviewItems;
  res.json(result);
});

app.put('/api/review/:id', (req, res) => {
  const item = reviewItems.find(r => r.id === parseInt(req.params.id));
  if (!item) return res.status(404).json({ error: 'Review item not found' });
  const { status } = req.body;
  if (!['pending', 'reviewed', 'accepted', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value' });
  }
  item.status = status;
  res.json({ success: true, item });
});

/* ── Detection (mock AI result) ─────────────────────────── */
app.post('/api/detect', (req, res) => {
  // Simulates the two-stage AI pipeline response
  const mockResults = [
    { stage1: 'Animal detected', megadetector_conf: 0.98 },
  ];
  const randomSpecies = species[Math.floor(Math.random() * species.length)];
  res.json({
    success: true,
    pipeline: 'MegaDetector V6 → EfficientNetV2-S',
    stage1: { model: 'MegaDetector V6', label: 'animal', confidence: 0.98 },
    stage2: {
      model: 'EfficientNetV2-S',
      prediction: randomSpecies.name,
      confidence: randomSpecies.conf / 100,
      species_id: randomSpecies.id,
      color: randomSpecies.color,
      emoji: randomSpecies.emoji,
      status: randomSpecies.status,
    },
    flagged_for_review: randomSpecies.conf <= 85,
    auto_accepted: randomSpecies.conf > 85,
    timestamp: new Date().toISOString(),
  });
});

/* ── Detection trend (last 7 days) ─────────────────────── */
app.get('/api/trend', (req, res) => {
  const days   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const data   = [42, 58, 51, 73, 66, 89, 78];
  res.json({ labels: days, data });
});

/* ── /predict — proxy to Python inference server ─────────── */
app.post('/predict', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No 'image' field in request" });
  }

  // Forward to Python Flask using Node 18+ built-in fetch + FormData
  const form = new FormData();
  form.append(
    'image',
    new Blob([req.file.buffer], { type: req.file.mimetype || 'image/jpeg' }),
    req.file.originalname || 'upload.jpg'
  );

  try {
    const pyResp = await fetch(`${PYTHON_URL}/predict`, {
      method:  'POST',
      body:    form,
      signal:  AbortSignal.timeout(120000),   // 2 min max
    });

    const body = await pyResp.json();
    if (!pyResp.ok) return res.status(pyResp.status).json(body);
    return res.json(body);

  } catch (err) {
    const msg = err.cause?.code === 'ECONNREFUSED' || err.message?.includes('ECONNREFUSED')
      ? `Python inference server is not running on port ${PYTHON_PORT}. Start it with: py serve.py`
      : `Proxy error: ${err.message}`;
    return res.status(502).json({ error: msg });
  }
});


/* ── Serve index.html for any unknown route (SPA fallback) ── */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

/* ── Start server ───────────────────────────────────────── */
app.listen(PORT, () => {
  console.log('');
  console.log('  🌿 WildAI Sentinel Server');
  console.log('  ─────────────────────────────────────────');
  console.log(`  ✅  Running at  : http://localhost:${PORT}`);
  console.log(`  📡  API base    : http://localhost:${PORT}/api`);
  console.log(`  🔍  Health check: http://localhost:${PORT}/api/health`);
  console.log('  ─────────────────────────────────────────');
  console.log('  Press Ctrl+C to stop');
  console.log('');
});

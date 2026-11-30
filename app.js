/* ============================================================
   WildAI Sentinel — App Router + All Page Logic
   ============================================================ */

/* ── Global State ────────────────────────────────────────── */
const State = {
  currentPage: 'dashboard',
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  reviewFilter: 'all',
  confidenceThreshold: 85,
  detectionStep: 'idle',  // idle | uploading | processing | done
  uploadedImageSrc: null,
  reviewItems: generateReviewItems(),
  detectionMode: 'upload', // 'upload' | 'camera'
  cameraStream: null,
  cameraScanning: false,
  cameraScanTimer: null,
  cameraDeviceId: null,
  isInferring: false,
};

/* ── Species Data ────────────────────────────────────────── */
const SPECIES = [
  { id: 'snow-leopard', name: 'Snow Leopard', emoji: '🐆', sciName: 'Panthera uncia', status: 'Endangered', color: '#4895ef', rarity: 'rare', count: 142, conf: 91 },
  { id: 'red-panda', name: 'Red Panda', emoji: '🦊', sciName: 'Ailurus fulgens', status: 'Endangered', color: '#e05b2b', rarity: 'rare', count: 87, conf: 88 },
  { id: 'bengal-tiger', name: 'Bengal Tiger', emoji: '🐯', sciName: 'Panthera tigris tigris', status: 'Endangered', color: '#d4a853', rarity: 'common', count: 324, conf: 94 },
  { id: 'black-panther', name: 'Black Panther', emoji: '🐈‍⬛', sciName: 'Panthera pardus', status: 'Vulnerable', color: '#9b59b6', rarity: 'rare', count: 61, conf: 85 },
  { id: 'pangolin', name: 'Indian Pangolin', emoji: '🦔', sciName: 'Manis crassicaudata', status: 'Critically\u00A0Endangered', color: '#52b788', rarity: 'very-rare', count: 23, conf: 79 },
];

/* ── Camera Zone Data ────────────────────────────────────── */
const CAMERA_ZONES = [
  { id: 'CZ01', name: 'Corbett Alpha', x: 28, y: 38, count: 187, species: ['Bengal Tiger', 'Snow Leopard'], active: true, hotLevel: 'high' },
  { id: 'CZ02', name: 'Sundarbans Beta', x: 62, y: 55, count: 134, species: ['Bengal Tiger'], active: true, hotLevel: 'high' },
  { id: 'CZ03', name: 'Kaziranga East', x: 70, y: 30, count: 89, species: ['Red Panda', 'Bengal Tiger'], active: true, hotLevel: 'med' },
  { id: 'CZ04', name: 'Namdapha Ridge', x: 82, y: 22, count: 67, species: ['Red Panda', 'Black Panther'], active: true, hotLevel: 'med' },
  { id: 'CZ05', name: 'Satpura South', x: 45, y: 65, count: 41, species: ['Bengal Tiger', 'Indian Pangolin'], active: true, hotLevel: 'low' },
  { id: 'CZ06', name: 'Hemis Highlands', x: 18, y: 18, count: 29, species: ['Snow Leopard'], active: false, hotLevel: 'low' },
  { id: 'CZ07', name: 'Periyar Depth', x: 40, y: 82, count: 53, species: ['Black Panther', 'Indian Pangolin'], active: true, hotLevel: 'med' },
];

/* ── Review Items ────────────────────────────────────────── */
function generateReviewItems() {
  return [
    { id: 1, species: 'Snow Leopard', conf: 42, alt: 'Black Panther', loc: 'Hemis Highlands', date: '2026-08-29 22:14', reason: 'Low confidence', status: 'pending', emoji: '🐆', color: '#4895ef' },
    { id: 2, species: 'Indian Pangolin', conf: 55, alt: 'Red Panda', loc: 'Satpura South', date: '2026-08-29 19:02', reason: 'Rare species', status: 'pending', emoji: '🦔', color: '#52b788' },
    { id: 3, species: 'Black Panther', conf: 48, alt: 'Bengal Tiger', loc: 'Namdapha Ridge', date: '2026-08-28 03:45', reason: 'Night IR image', status: 'pending', emoji: '🐈‍⬛', color: '#9b59b6' },
    { id: 4, species: 'Red Panda', conf: 61, alt: 'Snow Leopard', loc: 'Kaziranga East', date: '2026-08-28 11:20', reason: 'Motion blur', status: 'reviewed', emoji: '🦊', color: '#e05b2b' },
    { id: 5, species: 'Snow Leopard', conf: 38, alt: 'Indian Pangolin', loc: 'Corbett Alpha', date: '2026-08-27 07:55', reason: 'Occlusion', status: 'pending', emoji: '🐆', color: '#4895ef' },
    { id: 6, species: 'Bengal Tiger', conf: 57, alt: 'Black Panther', loc: 'Sundarbans Beta', date: '2026-08-27 16:30', reason: 'Multi-animal', status: 'pending', emoji: '🐯', color: '#d4a853' },
  ];
}

/* ── Activity Feed Data ──────────────────────────────────── */
const ACTIVITY = [
  { icon: '🐯', title: 'Bengal Tiger detected', desc: 'Camera CZ02 · Sundarbans Beta · 94% confidence', time: '2m ago', color: '#d4a853', type: 'success' },
  { icon: '⚠️', title: 'Low-confidence prediction flagged', desc: 'Snow Leopard · Camera CZ06 · 42% confidence', time: '8m ago', color: '#e05b2b', type: 'danger' },
  { icon: '🦔', title: 'Rare species sighting', desc: 'Indian Pangolin · Camera CZ05 · 79% confidence', time: '23m ago', color: '#52b788', type: 'success' },
  { icon: '🐈‍⬛', title: 'Night-time detection recorded', desc: 'Black Panther · Camera CZ04 · 48% confidence', time: '1h ago', color: '#9b59b6', type: 'warn' },
  { icon: '📷', title: 'Camera CZ01 batch complete', desc: '34 images processed · 12 animals detected', time: '2h ago', color: '#4895ef', type: 'info' },
  { icon: '🦊', title: 'Red Panda cluster detected', desc: 'Camera CZ03 · 3 sightings in 2 hours', time: '3h ago', color: '#e05b2b', type: 'success' },
];

/* ── Alerts Data ─────────────────────────────────────────── */
const ALERTS = [
  { type: 'danger', icon: '🔴', title: 'Critical: Indian Pangolin sighted — review required', desc: 'Camera CZ05 · Confidence 55% · Awaiting expert verification', time: 'Just now', tag: 'Rare Species' },
  { type: 'warn', icon: '⚠️', title: 'Low-confidence prediction flagged for human review', desc: 'Snow Leopard prediction · Camera CZ06 · Confidence 42%', time: '8 min ago', tag: 'Low Confidence' },
  { type: 'info', icon: '📡', title: 'High wildlife activity detected in Camera Zone 02', desc: '18 detections in the last 4 hours · Sundarbans Beta zone', time: '22 min ago', tag: 'Activity Spike' },
  { type: 'success', icon: '✅', title: 'Batch processing completed — 47 images analyzed', desc: 'Auto-accepted: 41 · Flagged for review: 6 · Errors: 0', time: '1h ago', tag: 'System' },
  { type: 'warn', icon: '🌙', title: 'Night-time IR detection — reduced model accuracy', desc: 'Camera CZ04 · Black Panther · Confidence 48%', time: '2h ago', tag: 'Night Detection' },
  { type: 'info', icon: '📸', title: 'Multiple animals detected in single frame', desc: 'Camera CZ01 · Bengal Tiger × 2 · Confidence 89%', time: '3h ago', tag: 'Multi-Animal' },
  { type: 'success', icon: '🎯', title: 'Snow Leopard re-sighting confirmed by ranger', desc: 'Camera CZ06 · Manual review completed', time: '5h ago', tag: 'Verified' },
];

/* ── Page Meta ───────────────────────────────────────────── */
const PAGE_META = {
  dashboard: { title: 'Dashboard', subtitle: 'Ranger Overview', icon: '📊' },
  detection: { title: 'Detection', subtitle: 'Upload & Analyze', icon: '📷' },
  species: { title: 'Species Analytics', subtitle: 'Distribution & Trends', icon: '🦎' },
  review: { title: 'Human Verification', subtitle: 'Review Queue', icon: '👁️' },
  cameras: { title: 'Camera Zones', subtitle: 'Wildlife Hotspots', icon: '📡' },
  pipeline: { title: 'AI Pipeline', subtitle: 'Two-Stage Architecture', icon: '🤖' },
  performance: { title: 'Model Performance', subtitle: 'Evaluation Metrics', icon: '📈' },
  longtail: { title: 'Long-Tail Learning', subtitle: 'Rare Species Recognition', icon: '📉' },
  alerts: { title: 'Alerts & Insights', subtitle: 'Intelligent Monitoring', icon: '🔔' },
  reports: { title: 'Reports', subtitle: 'Export & Summaries', icon: '📋' },
  settings: { title: 'Settings', subtitle: 'System Configuration', icon: '⚙️' },
};

/* ── Router ──────────────────────────────────────────────── */
function navigate(page) {
  if (State.currentPage === 'detection' && page !== 'detection') {
    if (typeof stopCameraStream === 'function') stopCameraStream();
  }
  State.currentPage = page;
  updateNavActive(page);
  updateSidebarBadges();
  updateTopbar(page);
  renderPage(page);
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Close mobile sidebar
  if (State.mobileSidebarOpen) toggleMobileSidebar();
}

function updateNavActive(page) {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
}

function updateSidebarBadges() {
  const pendingCount = State.reviewItems.filter(r => r.status === 'pending').length;
  const reviewNav = document.querySelector('.nav-item[data-page="review"]');
  if (reviewNav) {
    let badge = reviewNav.querySelector('.nav-badge');
    if (pendingCount > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'nav-badge';
        reviewNav.appendChild(badge);
      }
      badge.textContent = pendingCount;
    } else if (badge) {
      badge.remove();
    }
  }
}

function updateTopbar(page) {
  const meta = PAGE_META[page] || { title: page, subtitle: '' };
  const titleEl = document.getElementById('topbar-title');
  const subtitleEl = document.getElementById('topbar-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;
}

/* ── Sidebar toggle ──────────────────────────────────────── */
function toggleSidebar() {
  if (window.innerWidth <= 768) {
    toggleMobileSidebar();
    return;
  }
  State.sidebarCollapsed = !State.sidebarCollapsed;
  document.getElementById('sidebar').classList.toggle('collapsed', State.sidebarCollapsed);
  document.getElementById('topbar').classList.toggle('collapsed-sidebar', State.sidebarCollapsed);
  document.getElementById('main-content').classList.toggle('collapsed-sidebar', State.sidebarCollapsed);
}

function toggleMobileSidebar() {
  State.mobileSidebarOpen = !State.mobileSidebarOpen;
  document.getElementById('sidebar').classList.toggle('mobile-open', State.mobileSidebarOpen);
  document.getElementById('sidebar-overlay').classList.toggle('active', State.mobileSidebarOpen);
}

/* ── Toast ───────────────────────────────────────────────── */
function showToast(msg, type = 'success') {
  const icons = { success: '✅', warn: '⚠️', danger: '❌', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast-icon">${icons[type] || '✅'}</span><span class="toast-msg">${msg}</span>`;
  const container = document.getElementById('toast-container');
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 350);
  }, 3000);
}

/* ── Render Page ─────────────────────────────────────────── */
function renderPage(page) {
  const container = document.getElementById('page-container');
  container.className = 'page-fade-in';
  void container.offsetWidth; // reflow trigger

  const renderers = {
    dashboard,
    detection,
    species,
    review,
    cameras,
    pipeline,
    performance,
    longtail,
    alerts,
    reports,
    settings,
  };

  const fn = renderers[page];
  if (fn) {
    container.innerHTML = fn();
    initPageScripts(page);
  } else {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔧</div><div class="empty-title">Coming Soon</div><div class="empty-desc">This page is under construction</div></div>`;
  }
}

/* ── Page-specific script init ───────────────────────────── */
function initPageScripts(page) {
  if (page === 'dashboard') initDashboard();
  if (page === 'detection') initDetection();
  if (page === 'species') initSpecies();
  if (page === 'review') initReview();
  if (page === 'cameras') initCameras();
  if (page === 'performance') initPerformance();
  if (page === 'longtail') initLongtail();
  if (page === 'pipeline') initPipeline();
}

/* ══════════════════════════════════════════════════════════
   PAGE: DASHBOARD
══════════════════════════════════════════════════════════ */
function dashboard() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Leaf -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,10 C75,25 75,60 50,90 C25,60 25,25 50,10 Z M50,10 L50,90 M35,40 L50,50 M65,40 L50,50 M30,60 L50,70 M70,60 L50,70" stroke="currentColor" stroke-width="2"/>
    </svg>
    <!-- Feline Paw -->
    <svg class="floating-watermark-paw" viewBox="0 0 100 100" fill="currentColor">
      <ellipse cx="50" cy="65" rx="18" ry="14"/>
      <ellipse cx="30" cy="42" rx="7" ry="11"/>
      <ellipse cx="44" cy="34" rx="6.5" ry="11"/>
      <ellipse cx="56" cy="34" rx="6.5" ry="11"/>
      <ellipse cx="70" cy="42" rx="7" ry="11"/>
    </svg>
    <!-- Jungle Tree -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,10 C65,22 75,40 65,58 C78,64 82,78 70,92 L30,92 C18,78 22,64 35,58 C25,40 35,22 50,10 Z"/>
      <rect x="46" y="90" width="8" height="10"/>
    </svg>
  </div>

  <!-- Hero with Layered Wildlife & Tree Watermarks -->
  <div class="dashboard-hero mb-8">
    <!-- Ambient Tree & Animal Watermarks -->
    <div class="hero-watermark-bg">
      <div class="hero-firefly"></div>
      <div class="hero-firefly"></div>
      <div class="hero-firefly"></div>
      <div class="hero-firefly"></div>
      
      <!-- Forest Canopy & Pines SVG Watermark -->
      <svg class="hero-watermark-trees" viewBox="0 0 600 300" fill="currentColor" style="color:var(--clr-accent)">
        <!-- Distant jungle layer -->
        <path opacity="0.3" d="M0,300 L0,210 Q40,160 80,205 T160,170 T240,210 T320,150 T400,200 T480,160 T560,195 L600,180 L600,300 Z"/>
        <!-- Mid forest layer -->
        <path opacity="0.5" d="M50,300 L50,180 Q100,130 150,185 T250,140 T350,180 T450,130 T550,170 L600,150 L600,300 Z"/>
        <!-- Front Pines & Foliage -->
        <polygon points="120,300 100,160 140,160" opacity="0.6"/>
        <polygon points="120,180 80,240 160,240" opacity="0.6"/>
        <polygon points="120,120 90,190 150,190" opacity="0.6"/>
        <polygon points="380,300 360,130 400,130" opacity="0.7"/>
        <polygon points="380,160 330,230 430,230" opacity="0.7"/>
        <polygon points="380,90 350,170 410,170" opacity="0.7"/>
        <polygon points="520,300 505,170 535,170" opacity="0.5"/>
        <polygon points="520,190 490,250 550,250" opacity="0.5"/>
      </svg>

      <!-- Bengal Tiger / Wildlife Silhouette Watermark -->
      <svg class="hero-watermark-animal" viewBox="0 0 200 160" fill="currentColor" style="color:var(--clr-accent-light)">
        <!-- Majestic Tiger/Leopard Silhouette -->
        <path d="M170,120 C165,110 160,95 155,80 C150,65 142,50 130,42 C120,35 110,38 105,42 C98,32 88,28 75,30 C65,32 55,40 50,52 C45,62 42,75 38,88 C32,102 24,115 15,122 C10,126 15,130 22,128 C35,122 45,110 50,96 C55,85 58,74 65,65 C70,60 76,58 82,60 C80,68 82,78 86,85 C92,95 102,105 112,112 C120,118 132,122 145,124 C155,125 165,124 170,120 Z"/>
        <!-- Animal Head profile -->
        <path d="M130,42 C135,38 142,32 148,30 C152,28 155,30 156,35 C158,40 154,46 150,50 C160,48 168,52 172,58 C175,64 172,70 165,72 C172,76 175,84 170,90 C162,98 148,96 142,88 Z"/>
        <!-- Alert Ears -->
        <polygon points="144,32 152,18 158,30"/>
        <polygon points="132,38 136,22 142,35"/>
      </svg>
    </div>

    <!-- Content -->
    <div class="hero-content">
      <div class="hero-title">Welcome back, <span>Ranger Arjun</span> 🌿</div>
      <p class="hero-subtitle">AI-powered wildlife monitoring across <strong style="color:var(--clr-accent-light)">7 camera zones</strong>. MegaDetector V6 and EfficientNetV2-S are analyzing field camera-traps in real-time.</p>
      <div class="hero-meta">
        <span class="hero-meta-item"><span>📅</span> ${new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        <span class="hero-meta-item"><span>📷</span> 7 Active Camera Zones</span>
        <span class="hero-meta-item"><span>🌲</span> Corbett Forest Corridor</span>
        <span class="hero-meta-item"><span>🔄</span> Live AI Pipeline Active</span>
        <span class="hero-meta-item"><span>🎯</span> 5 Monitored Species</span>
      </div>
    </div>
  </div>

  <!-- KPI Cards with Wildlife & Forest Watermarks -->
  <div class="kpi-grid mb-8">
    ${kpiCard('📸', '12,847', 'Total Images Processed', '+8.3%', 'up', 'accent', 'camera-forest')}
    ${kpiCard('🐾', '637', 'Animals Detected', '+12.1%', 'up', 'info', 'paw')}
    ${kpiCard('🦎', '5', 'Species Identified', '0%', 'flat', 'gold', 'tree')}
    ${kpiCard('⚠️', '6', 'Pending Review', '-2', 'down', 'danger', 'alert-eye')}
    ${kpiCard('⭐', '113', 'Rare Species Sightings', '+5', 'up', 'purple', 'pangolin-star')}
    ${kpiCard('📋', '6', 'Review Queue', 'Active', 'flat', 'warn', 'ranger-shield')}
  </div>

  <!-- Charts Row -->
  <div class="grid-2 mb-6">
    <div class="card p-6 card-with-watermark">
      <!-- Pine Tree Watermark in corner -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <polygon points="50,10 20,60 40,60 15,90 85,90 60,60 80,60"/>
        <rect x="45" y="90" width="10" height="10"/>
      </svg>
      <div class="section-header">
        <div>
          <div class="section-title"><span class="title-icon">📊</span> Species Detection Count</div>
          <div class="section-subtitle">Total detections by species · All time</div>
        </div>
        <span class="header-watermark-pill">🌲 Forest Corridor</span>
      </div>
      <div class="chart-container" style="height:260px"><canvas id="dash-bar"></canvas></div>
    </div>
    <div class="card p-6 card-with-watermark">
      <!-- Tropical Leaf Watermark in corner -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
        <path d="M50,10 C70,25 80,55 50,90 C20,55 30,25 50,10 Z M50,10 L50,90 M35,40 L50,50 M65,40 L50,50 M30,60 L50,70 M70,60 L50,70"/>
      </svg>
      <div class="section-header">
        <div>
          <div class="section-title"><span class="title-icon">🥧</span> Species Distribution</div>
          <div class="section-subtitle">Proportional share of all detections</div>
        </div>
        <span class="header-watermark-pill">🐾 5 Target Species</span>
      </div>
      <div class="flex items-center gap-5 flex-wrap">
        <div style="flex-shrink:0"><canvas id="dash-donut" style="width:220px;height:220px"></canvas></div>
        <div style="flex:1;min-width:120px">
          ${SPECIES.map(s => `
            <div class="flex items-center gap-3 mb-4">
              <div style="width:10px;height:10px;border-radius:50%;background:${s.color};flex-shrink:0"></div>
              <div style="flex:1;font-size:0.8rem;color:var(--clr-text-secondary)">${s.name}</div>
              <div style="font-size:0.8rem;font-weight:700;color:var(--clr-text-primary)">${s.count}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  </div>

  <!-- Trend + Activity -->
  <div class="grid-2 mb-6">
    <div class="card p-6 card-with-watermark">
      <!-- Animal paw print watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <ellipse cx="50" cy="65" rx="20" ry="16"/>
        <ellipse cx="28" cy="40" rx="8" ry="12"/>
        <ellipse cx="44" cy="32" rx="7" ry="12"/>
        <ellipse cx="58" cy="32" rx="7" ry="12"/>
        <ellipse cx="74" cy="40" rx="8" ry="12"/>
      </svg>
      <div class="section-header">
        <div>
          <div class="section-title"><span class="title-icon">📈</span> Detection Trend</div>
          <div class="section-subtitle">Last 7 days · All species</div>
        </div>
        <div class="tabs">
          <button class="tab-btn active">7D</button>
          <button class="tab-btn">30D</button>
        </div>
      </div>
      <div class="chart-container" style="height:220px"><canvas id="dash-line"></canvas></div>
    </div>
    <div class="card p-6 card-with-watermark" style="overflow:auto">
      <!-- Tree watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-forest-med)">
        <path d="M50,5 C65,20 75,40 65,60 C80,65 85,80 70,95 L30,95 C15,80 20,65 35,60 C25,40 35,20 50,5 Z"/>
      </svg>
      <div class="section-header">
        <div class="section-title"><span class="title-icon">⚡</span> Live Activity Feed</div>
        <span class="badge badge-accent" style="font-size:0.68rem">● Real-Time</span>
      </div>
      <div>
        ${ACTIVITY.map((a, i) => `
          <div class="activity-item">
            <div class="activity-dot-col">
              <div class="activity-dot" style="background:${a.color}"></div>
              ${i < ACTIVITY.length - 1 ? '<div class="activity-line"></div>' : ''}
            </div>
            <div class="activity-content" style="flex:1">
              <div class="activity-title">${a.icon} ${a.title}</div>
              <div class="activity-desc">${a.desc}</div>
            </div>
            <div class="activity-time">${a.time}</div>
          </div>
        `).join('')}
      </div>
    </div>
  </div>

  <!-- Species quick cards with Individual Animal & Botanical Watermarks -->
  <div class="section-header">
    <div class="section-title"><span class="title-icon">🦎</span> Species Performance & Population Health</div>
    <button class="btn btn-secondary btn-sm" onclick="navigate('species')">Full Species Analytics →</button>
  </div>
  <div class="grid-auto mb-8">
    ${SPECIES.map(s => `
      <div class="card p-5 species-card-wrap" style="border-color:${s.color}33">
        <!-- Tree watermark on left side -->
        ${getSpeciesTreeWatermark(s.id, s.color)}
        <!-- Animal silhouette watermark on right side -->
        ${getSpeciesAnimalWatermark(s.id, s.color)}

        <div class="flex items-center gap-4 mb-4" style="position:relative;z-index:1">
          <div class="species-avatar sp-${s.id}" style="background:linear-gradient(135deg,${s.color}33,${s.color}55)">
            <span style="font-size:28px">${s.emoji}</span>
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;font-size:0.95rem;color:var(--clr-text-primary)">${s.name}</div>
            <div style="font-size:0.72rem;color:var(--clr-text-muted);font-style:italic">${s.sciName}</div>
          </div>
          <span class="badge ${s.rarity === 'very-rare' ? 'badge-danger' : s.rarity === 'rare' ? 'badge-warn' : 'badge-accent'}" style="font-size:0.65rem">${s.status}</span>
        </div>
        <div class="conf-bar-wrap" style="position:relative;z-index:1">
          <div class="conf-bar-label">
            <span>Classification Confidence</span>
            <span class="conf-pct">${s.conf}%</span>
          </div>
          <div class="conf-bar-track">
            <div class="conf-bar-fill ${s.conf >= 85 ? 'high' : s.conf >= 65 ? 'medium' : 'low'}" style="width:${s.conf}%;background:${s.color}"></div>
          </div>
        </div>
        <div class="flex justify-between mt-4 text-xs text-muted" style="position:relative;z-index:1">
          <span><strong>${s.count}</strong> sightings logged</span>
          <span>${s.rarity === 'very-rare' ? '⭐⭐ Critically Endangered' : s.rarity === 'rare' ? '⭐ Rare Sighting' : '✅ Active Population'}</span>
        </div>
      </div>
    `).join('')}
  </div>
  `;
}

/* ── KPI Card with Watermark Motif ───────────────────────── */
function kpiCard(icon, value, label, delta, deltaDir, color, watermarkType = 'paw') {
  const watermarks = {
    'camera-forest': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Tree branch + Camera silhouette -->
        <path d="M10,80 Q40,60 70,65 T100,50 L100,60 Q70,75 40,70 L10,90 Z"/>
        <rect x="50" y="30" width="36" height="24" rx="4"/>
        <circle cx="68" cy="42" r="7"/>
      </svg>`,
    'paw': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Wild Feline Paw Print -->
        <ellipse cx="50" cy="65" rx="18" ry="14"/>
        <ellipse cx="30" cy="42" rx="7" ry="11"/>
        <ellipse cx="44" cy="34" rx="6.5" ry="11"/>
        <ellipse cx="56" cy="34" rx="6.5" ry="11"/>
        <ellipse cx="70" cy="42" rx="7" ry="11"/>
      </svg>`,
    'tree': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Ancient Forest Tree Silhouette -->
        <path d="M50,10 C65,22 75,40 65,58 C78,64 82,78 70,92 L30,92 C18,78 22,64 35,58 C25,40 35,22 50,10 Z"/>
        <rect x="46" y="90" width="8" height="10"/>
      </svg>`,
    'alert-eye': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Nocturnal Wildlife Eye / Warning Motif -->
        <path d="M15,50 Q50,20 85,50 Q50,80 15,50 Z"/>
        <circle cx="50" cy="50" r="14"/>
        <ellipse cx="50" cy="50" rx="4" ry="12" fill="#0a1a0f"/>
      </svg>`,
    'pangolin-star': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Scaled Pangolin Curl & Star Motif -->
        <path d="M30,30 Q70,20 80,50 Q90,80 50,80 Q20,80 25,50 Q30,30 50,35 Q60,40 55,55 Q50,65 40,60"/>
        <polygon points="75,20 78,28 86,28 80,33 82,41 75,36 68,41 70,33 64,28 72,28" opacity="0.8"/>
      </svg>`,
    'ranger-shield': `
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor">
        <!-- Ranger Shield with Leaf Emblem -->
        <path d="M50,15 L80,25 L80,60 Q80,85 50,95 Q20,85 20,60 L20,25 Z"/>
        <path d="M50,30 C60,40 65,55 50,75 C35,55 40,40 50,30 Z" fill="#0a1a0f"/>
      </svg>`
  };

  const wmSvg = watermarks[watermarkType] || watermarks['paw'];

  return `
  <div class="card kpi-card ${color} card-with-watermark" onclick="navigate('${label.toLowerCase().includes('review') || label.toLowerCase().includes('pending') ? 'review' : 'species'}')">
    ${wmSvg}
    <div class="kpi-icon">${icon}</div>
    <div class="kpi-value">${value}</div>
    <div class="kpi-label">${label}</div>
    <span class="kpi-delta ${deltaDir}">${deltaDir === 'up' ? '↑' : deltaDir === 'down' ? '↓' : '→'} ${delta}</span>
  </div>`;
}

/* ── Species Specific Watermarks (Animals + Botanical Trees) ── */
function getSpeciesTreeWatermark(speciesId, color) {
  const treeSvgs = {
    'snow-leopard': `
      <!-- Alpine Pine Tree Silhouette -->
      <svg class="species-watermark-tree" viewBox="0 0 80 100" fill="${color}">
        <polygon points="40,5 25,35 32,35 15,65 28,65 10,95 70,95 52,65 65,65 48,35 55,35"/>
        <rect x="36" y="95" width="8" height="5"/>
      </svg>`,
    'red-panda': `
      <!-- Bamboo Forest Stalks -->
      <svg class="species-watermark-tree" viewBox="0 0 80 100" fill="${color}">
        <rect x="20" y="10" width="6" height="85" rx="2"/>
        <rect x="38" y="5" width="5" height="90" rx="2"/>
        <rect x="55" y="18" width="6" height="77" rx="2"/>
        <!-- Bamboo leaves -->
        <path d="M26,30 Q45,25 50,32 M43,45 Q65,40 70,48 M18,55 Q5,50 0,56 M60,65 Q75,60 80,68" stroke="${color}" stroke-width="2.5" fill="none"/>
      </svg>`,
    'bengal-tiger': `
      <!-- Dense Jungle Canopy & Vines -->
      <svg class="species-watermark-tree" viewBox="0 0 80 100" fill="${color}">
        <path d="M40,5 C55,18 65,35 55,55 C70,62 75,78 60,92 L20,92 C5,78 10,62 25,55 C15,35 25,18 40,5 Z"/>
        <path d="M10,25 Q30,50 15,80 M70,25 Q50,50 65,80" stroke="${color}" stroke-width="1.5" fill="none"/>
      </svg>`,
    'black-panther': `
      <!-- Deep Night Rainforest Canopy -->
      <svg class="species-watermark-tree" viewBox="0 0 80 100" fill="${color}">
        <path d="M40,8 Q60,15 70,35 Q78,60 65,85 L15,85 Q2,60 10,35 Q20,15 40,8 Z"/>
        <path d="M40,85 L40,40 M40,60 L20,45 M40,50 L60,35" stroke="${color}" stroke-width="2" fill="none"/>
      </svg>`,
    'pangolin': `
      <!-- Ancient Forest Fern Fronds -->
      <svg class="species-watermark-tree" viewBox="0 0 80 100" fill="${color}">
        <path d="M15,95 Q40,60 65,15" stroke="${color}" stroke-width="3" fill="none"/>
        <ellipse cx="30" cy="70" rx="10" ry="4" transform="rotate(-30 30 70)"/>
        <ellipse cx="45" cy="50" rx="10" ry="4" transform="rotate(-35 45 50)"/>
        <ellipse cx="58" cy="30" rx="9" ry="3.5" transform="rotate(-40 58 30)"/>
        <ellipse cx="25" cy="80" rx="8" ry="3.5" transform="rotate(30 25 80)"/>
        <ellipse cx="38" cy="60" rx="9" ry="3.5" transform="rotate(25 38 60)"/>
      </svg>`
  };
  return treeSvgs[speciesId] || treeSvgs['bengal-tiger'];
}

function getSpeciesAnimalWatermark(speciesId, color) {
  const animalSvgs = {
    'snow-leopard': `
      <!-- Snow Leopard Head & Rosettes Silhouette -->
      <svg class="species-watermark-animal" viewBox="0 0 120 120" fill="${color}">
        <path d="M30,70 C25,50 35,30 55,25 C75,20 95,35 90,60 C88,75 75,90 60,95 C45,95 32,85 30,70 Z"/>
        <polygon points="40,30 32,12 50,22"/>
        <polygon points="75,26 88,14 82,32"/>
        <!-- Snout profile -->
        <path d="M85,55 C95,60 98,70 92,76 C85,82 75,80 70,75 Z"/>
        <!-- Leopard rosettes -->
        <circle cx="48" cy="45" r="4" fill="none" stroke="${color}" stroke-width="2"/>
        <circle cx="62" cy="40" r="4" fill="none" stroke="${color}" stroke-width="2"/>
        <circle cx="55" cy="60" r="5" fill="none" stroke="${color}" stroke-width="2"/>
        <circle cx="42" cy="72" r="4" fill="none" stroke="${color}" stroke-width="2"/>
      </svg>`,
    'red-panda': `
      <!-- Red Panda Face & Ringed Tail Silhouette -->
      <svg class="species-watermark-animal" viewBox="0 0 120 120" fill="${color}">
        <ellipse cx="50" cy="55" rx="28" ry="24"/>
        <polygon points="28,40 18,20 38,30"/>
        <polygon points="72,40 82,20 62,30"/>
        <!-- Snout -->
        <ellipse cx="50" cy="65" rx="10" ry="8" fill="#0a1a0f"/>
        <!-- Bushy Tail Silhouette curving up -->
        <path d="M72,70 Q105,60 110,90 Q95,115 65,95 Q85,85 72,70 Z"/>
        <path d="M88,72 L96,82 M82,85 L90,95 M72,92 L78,102" stroke="${color}" stroke-width="2"/>
      </svg>`,
    'bengal-tiger': `
      <!-- Bengal Tiger Silhouette with Stripes -->
      <svg class="species-watermark-animal" viewBox="0 0 120 120" fill="${color}">
        <path d="M25,65 C20,45 32,25 55,22 C78,20 95,38 92,62 C90,80 75,95 55,95 C35,95 28,82 25,65 Z"/>
        <polygon points="36,28 26,10 46,20"/>
        <polygon points="76,26 90,12 80,30"/>
        <!-- Bold Tiger Stripes -->
        <path d="M55,25 L55,42 M42,32 L48,45 M68,32 L62,45 M32,50 L46,55 M78,50 L64,55 M35,70 L50,70 M75,70 L60,70" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    'black-panther': `
      <!-- Sleek Stalking Black Panther Silhouette -->
      <svg class="species-watermark-animal" viewBox="0 0 120 120" fill="${color}">
        <path d="M10,85 C20,80 30,65 45,62 C60,60 70,68 85,60 C95,54 105,40 108,30 C110,45 105,65 95,78 C80,95 55,98 35,95 C20,95 12,90 10,85 Z"/>
        <ellipse cx="98" cy="35" rx="14" ry="12"/>
        <polygon points="90,26 92,14 100,24"/>
        <polygon points="104,26 110,16 112,28"/>
        <!-- Curved predator tail -->
        <path d="M15,86 Q0,75 5,55 Q10,40 2,30" stroke="${color}" stroke-width="4" stroke-linecap="round" fill="none"/>
      </svg>`,
    'pangolin': `
      <!-- Indian Pangolin Curled Armor Scales -->
      <svg class="species-watermark-animal" viewBox="0 0 120 120" fill="${color}">
        <path d="M20,60 C20,30 50,15 80,30 C105,45 110,80 85,100 C60,115 25,100 20,60 Z"/>
        <!-- Conical head -->
        <path d="M85,30 L110,22 L100,45 Z"/>
        <!-- Keratin Scales pattern -->
        <path d="M40,40 Q55,30 65,42 M55,42 Q70,32 80,48 M35,55 Q50,45 62,60 M55,58 Q72,48 85,62 M40,75 Q58,62 72,78 M55,78 Q72,68 82,85" stroke="#0a1a0f" stroke-width="2.5" fill="none"/>
      </svg>`
  };
  return animalSvgs[speciesId] || animalSvgs['bengal-tiger'];
}

function initDashboard() {
  setTimeout(() => {
    Charts.drawBar('dash-bar',
      SPECIES.map(s => s.name),
      SPECIES.map(s => s.count),
      SPECIES.map(s => s.color)
    );
    Charts.drawDonut('dash-donut',
      SPECIES.map(s => s.name),
      SPECIES.map(s => s.count),
      SPECIES.map(s => s.color)
    );
    Charts.drawLine('dash-line',
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      [
        { data: [12, 19, 14, 22, 18, 28, 24], color: '#d4a853', label: 'Bengal Tiger' },
        { data: [4, 6, 3, 8, 5, 7, 6], color: '#4895ef', label: 'Snow Leopard' },
        { data: [2, 4, 3, 5, 4, 6, 5], color: '#e05b2b', label: 'Red Panda' },
      ]
    );
  }, 80);
}

/* ══════════════════════════════════════════════════════════
   PAGE: DETECTION
══════════════════════════════════════════════════════════ */
function detection() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Camera/Lens motif -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,10 C75,25 75,60 50,90 C25,60 25,25 50,10 Z M50,10 L50,90"/>
      <circle cx="50" cy="50" r="12" fill="none" stroke="currentColor" stroke-width="3"/>
    </svg>
    <!-- Forest canopy branches -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <path d="M10,80 Q40,65 70,70 T100,55 M50,10 C60,30 55,60 50,90" stroke="currentColor" stroke-width="2.5" fill="none"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>📷 Wildlife Detection</h1>
    <p>Upload camera-trap images for AI-powered animal detection and species classification</p>
  </div>

  <div class="grid-2 gap-6 mb-6" style="position:relative;z-index:1">
    <!-- Input Panel (File Upload or Live Laptop Camera) -->
    <div>
      <div class="card p-6 mb-5 card-with-watermark">
        <!-- Leaf / Branch watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <path d="M50,15 C65,30 70,50 50,75 C30,50 35,30 50,15 Z M50,15 L50,75 M38,40 L50,48 M62,40 L50,48" stroke="currentColor" stroke-width="2"/>
        </svg>

        <!-- Detection Mode Switcher -->
        <div class="detection-mode-tabs mb-4">
          <button class="detection-mode-tab ${State.detectionMode !== 'camera' ? 'active' : ''}" id="tab-upload-mode" onclick="switchDetectionMode('upload')">
            <span>📁</span> File Upload
          </button>
          <button class="detection-mode-tab ${State.detectionMode === 'camera' ? 'active' : ''}" id="tab-camera-mode" onclick="switchDetectionMode('camera')">
            <span>📹</span> Live Laptop Camera
          </button>
        </div>

        <!-- UPLOAD MODE VIEW -->
        <div id="upload-mode-container" style="display:${State.detectionMode !== 'camera' ? 'block' : 'none'}">
          <div class="section-title mb-4"><span class="title-icon">⬆️</span> Upload Image</div>

          <div class="upload-zone" id="upload-zone">
            <input type="file" id="file-input" accept="image/*" style="display:none">
            <span class="upload-icon">📷</span>
            <div class="upload-title">Drop your camera-trap image here</div>
            <div class="upload-subtitle">Supports JPG, PNG, TIFF · Max 20MB</div>
            <button class="btn btn-primary mt-4" onclick="document.getElementById('file-input').click()">
              📂 Browse Files
            </button>
          </div>
        </div>

        <!-- LIVE LAPTOP CAMERA VIEW -->
        <div id="camera-mode-container" style="display:${State.detectionMode === 'camera' ? 'block' : 'none'}">
          <div class="section-title mb-3 flex items-center justify-between" style="width:100%">
            <div class="flex items-center gap-2"><span class="title-icon">📹</span> Live Camera Feed</div>
            <span class="camera-live-beacon" id="camera-status-beacon">
              <span class="camera-beacon-dot" id="camera-beacon-dot"></span>
              <span id="camera-status-text">Standby</span>
            </span>
          </div>

          <!-- Viewfinder container -->
          <div class="camera-container mb-4" id="camera-viewport">
            <video id="camera-video" class="camera-video" autoplay playsinline muted style="display:none"></video>
            <div class="camera-scanline" id="camera-scanline"></div>

            <!-- Target Reticle & Brackets -->
            <div class="camera-reticle" id="camera-reticle" style="display:none">
              <div style="position:absolute;bottom:8px;left:10px;font-size:0.65rem;color:var(--clr-accent-light);font-weight:700;letter-spacing:0.06em">AI TRAP FOCUS</div>
            </div>

            <!-- Standby Placeholder -->
            <div class="camera-standby-view" id="camera-standby-view" style="padding:var(--sp-8);text-align:center">
              <div style="font-size:3rem;margin-bottom:var(--sp-2)">📷</div>
              <div style="font-family:var(--font-display);font-size:1.1rem;font-weight:700;color:var(--clr-text-primary);margin-bottom:6px">Laptop Camera Inactive</div>
              <div style="font-size:0.8rem;color:var(--clr-text-muted);max-width:320px;margin:0 auto var(--sp-4)">Click "Start Camera" to enable live animal detection through your webcam.</div>
              <button class="btn btn-primary" onclick="startCameraStream()">
                ▶️ Start Camera
              </button>
            </div>
          </div>

          <!-- Camera Controls Bar -->
          <div class="camera-controls-bar">
            <div class="flex gap-2 flex-wrap mb-3">
              <button class="btn btn-primary" id="btn-camera-capture" onclick="captureCameraFrame()" style="flex:1;min-width:140px" disabled>
                📸 Capture &amp; Detect
              </button>
              <button class="btn btn-secondary" id="btn-camera-autoscan" onclick="toggleAutoScan()" style="flex:1;min-width:140px" disabled>
                🔄 Live Auto-Scan
              </button>
              <button class="btn btn-danger" id="btn-camera-stop" onclick="stopCameraStream()" style="display:none">
                ⏹️ Stop Camera
              </button>
            </div>

            <!-- Camera device & status info -->
            <div class="flex items-center justify-between text-xs text-muted flex-wrap gap-2">
              <div class="flex items-center gap-2">
                <span>Camera:</span>
                <select id="camera-device-select" class="form-select" style="padding:2px 24px 2px 8px;font-size:0.75rem;width:auto;display:inline-block" onchange="changeCameraDevice(this.value)">
                  <option value="">Default Webcam</option>
                </select>
              </div>
              <div id="camera-fps-info" style="font-weight:600;color:var(--clr-accent)">720p HD Ready</div>
            </div>
          </div>

          <!-- Hidden canvas for capturing high-res frame -->
          <canvas id="camera-canvas" style="display:none"></canvas>
        </div>
      </div>

      <!-- Processing Status -->
      <div class="card p-5 mb-5 card-with-watermark" id="processing-status" style="display:none">
        <!-- Gears + branches watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" stroke-width="3"/>
          <path d="M50,28 L50,34 M50,66 L50,72 M28,50 L34,50 M66,50 L72,50" stroke="currentColor" stroke-width="3"/>
          <path d="M10,90 Q40,75 70,80" stroke="currentColor" stroke-width="2.5" fill="none"/>
        </svg>
        <div class="section-title mb-4"><span class="title-icon">🔄</span> Processing Pipeline</div>
        <div id="pipeline-steps">
          ${pipelineStep('megadetector', 'MegaDetector V6', 'Class-agnostic animal detection', 'pending')}
          ${pipelineStep('crop', 'Animal Crop Extraction', 'Bounding box crop generation', 'pending')}
          ${pipelineStep('classifier', 'EfficientNetV2-S Classifier', 'Species classification', 'pending')}
          ${pipelineStep('decision', 'Confidence Evaluation', 'Auto-accept or human review', 'pending')}
        </div>
      </div>

      <!-- Sample images -->
      <div class="card p-5 card-with-watermark">
        <!-- Paw watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <ellipse cx="50" cy="65" rx="15" ry="12"/>
          <ellipse cx="32" cy="45" rx="6" ry="9"/>
          <ellipse cx="45" cy="38" rx="5" ry="9"/>
          <ellipse cx="55" cy="38" rx="5" ry="9"/>
          <ellipse cx="68" cy="45" rx="6" ry="9"/>
        </svg>
        <div class="section-title mb-4"><span class="title-icon">🖼️</span> Sample Images</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--sp-3)">
          ${SPECIES.slice(0, 3).map(s => `
            <div onclick="loadSample('${s.id}')" style="cursor:pointer;border-radius:var(--r-md);overflow:hidden;aspect-ratio:1;background:linear-gradient(135deg,${s.color}33,${s.color}11);display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid ${s.color}33;transition:all var(--tr-fast)" class="sample-thumb" data-species="${s.id}">
              <span style="font-size:2.5rem">${s.emoji}</span>
              <span style="font-size:0.65rem;color:var(--clr-text-muted);margin-top:4px">${s.name.split(' ')[0]}</span>
            </div>
          `).join('')}
        </div>
        <div class="text-xs text-muted mt-3 text-center">Click to load a sample for demonstration</div>
      </div>
    </div>

    <!-- Results Panel -->
    <div>
      <!-- Image preview with bbox -->
      <div class="card p-6 mb-5 card-with-watermark" id="image-preview-card">
        <!-- Forest tree watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <path d="M50,15 C60,30 70,45 60,65 C75,70 80,85 70,95 L30,95 C20,85 25,70 40,65 C30,45 40,30 50,15 Z"/>
        </svg>
        <div class="section-title mb-4"><span class="title-icon">🖼️</span> Image Preview</div>
        <div class="img-preview-wrap" id="img-preview-wrap" style="min-height:280px">
          <div class="empty-state" id="preview-placeholder">
            <div class="empty-icon">🌿</div>
            <div class="empty-title">No image loaded</div>
            <div class="empty-desc">Upload or select a sample image to begin</div>
          </div>
          <img id="preview-img" style="display:none;max-height:400px;object-fit:contain;width:100%;background:#000" alt="Camera trap preview">
          <div id="bbox-overlay" style="display:none;position:absolute;pointer-events:none">
            <div class="bbox-visual" style="top:18%;left:22%;width:58%;height:62%">
              <span class="bbox-visual-label" id="bbox-label">Animal · 94%</span>
            </div>
          </div>
        </div>
        <div id="detection-meta" style="display:none;margin-top:var(--sp-4)" class="flex gap-4 flex-wrap">
          <span class="badge badge-accent" id="det-count">1 Animal Detected</span>
          <span class="badge badge-info" id="det-stage">MegaDetector V6</span>
          <span class="badge badge-muted" id="det-time">⏱ 1.2s</span>
        </div>
      </div>

      <!-- Classification Result -->
      <div id="classification-result" style="display:none">
        <div class="card p-6 mb-5 card-with-watermark">
          <!-- Star/Endangered leaf seal watermark -->
          <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
            <path d="M50,20 L60,40 L82,40 L65,55 L72,78 L50,65 L28,78 L35,55 L18,40 L40,40 Z"/>
          </svg>
          <div class="section-title mb-5"><span class="title-icon">🦎</span> Classification Result</div>
          <div class="flex gap-5 items-center mb-5">
            <div id="result-avatar" style="width:72px;height:72px;border-radius:var(--r-xl);display:flex;align-items:center;justify-content:center;font-size:36px;flex-shrink:0;background:linear-gradient(135deg,#d4a85333,#d4a85355)">🐯</div>
            <div style="flex:1">
              <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:var(--clr-text-primary);margin-bottom:4px" id="result-species">Bengal Tiger</div>
              <div style="font-size:0.82rem;font-style:italic;color:var(--clr-text-muted);margin-bottom:8px" id="result-sciname">Panthera tigris tigris</div>
              <div class="flex gap-3 flex-wrap">
                <span class="badge badge-accent" id="result-status-badge">✅ Auto-Accepted</span>
                <span class="badge badge-muted" id="result-conf-badge">94% Confidence</span>
              </div>
            </div>
            <div>
              <canvas id="result-dial" style="width:100px;height:100px"></canvas>
              <div style="text-align:center;font-size:0.7rem;color:var(--clr-text-muted);margin-top:2px">Confidence</div>
            </div>
          </div>

          <!-- Top predictions -->
          <div style="background:rgba(255,255,255,0.03);border-radius:var(--r-md);padding:var(--sp-4)">
            <div class="text-xs text-muted font-bold mb-3" style="text-transform:uppercase;letter-spacing:.08em">Top-5 Predictions</div>
            <div class="prediction-rank" id="top-predictions"></div>
          </div>

          <!-- Metrics row -->
          <div class="flex gap-4 flex-wrap mt-4">
            <div class="text-center" style="flex:1">
              <div class="text-xs text-muted mb-1">Detection Time</div>
              <div style="font-weight:700;font-size:0.9rem;color:var(--clr-text-primary)">1.24s</div>
            </div>
            <div class="text-center" style="flex:1">
              <div class="text-xs text-muted mb-1">Classification</div>
              <div style="font-weight:700;font-size:0.9rem;color:var(--clr-text-primary)">0.38s</div>
            </div>
            <div class="text-center" style="flex:1">
              <div class="text-xs text-muted mb-1">Total Pipeline</div>
              <div style="font-weight:700;font-size:0.9rem;color:var(--clr-text-primary)">1.62s</div>
            </div>
            <div class="text-center" style="flex:1">
              <div class="text-xs text-muted mb-1">Decision</div>
              <div id="det-decision" style="font-weight:700;font-size:0.9rem;color:var(--clr-accent)">Auto-Accept</div>
            </div>
          </div>
          <!-- Human review auto-routing notification banner -->
          <div id="review-routing-banner" style="display:none;margin-top:var(--sp-4)"></div>
        </div>
      </div>
    </div>
  </div>
  `;
}

function pipelineStep(id, title, desc, status) {
  const icons = { pending: '⏳', running: '🔄', done: '✅', error: '❌' };
  return `
  <div class="flex items-center gap-4 mb-4" id="step-${id}">
    <div style="width:36px;height:36px;border-radius:var(--r-md);background:var(--clr-surface-2);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0" id="step-icon-${id}">${icons[status]}</div>
    <div style="flex:1">
      <div style="font-size:0.85rem;font-weight:600;color:var(--clr-text-primary)">${title}</div>
      <div style="font-size:0.75rem;color:var(--clr-text-muted)">${desc}</div>
    </div>
    <span class="badge ${status === 'done' ? 'badge-accent' : status === 'running' ? 'badge-info' : 'badge-muted'}" id="step-badge-${id}">${status.charAt(0).toUpperCase() + status.slice(1)}</span>
  </div>`;
}

function initDetection() {
  const zone = document.getElementById('upload-zone');
  const fileInput = document.getElementById('file-input');
  if (zone && fileInput) {
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', e => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) handleImageUpload(file);
    });

    fileInput.addEventListener('change', e => {
      if (e.target.files[0]) handleImageUpload(e.target.files[0]);
    });
  }

  // If in camera mode when initialized, populate camera list
  if (State.detectionMode === 'camera') {
    populateCameraDevices();
  }
}

/* ── Detection Mode Switcher (Upload vs Live Camera) ─────── */
function switchDetectionMode(mode) {
  State.detectionMode = mode;

  const uploadTab = document.getElementById('tab-upload-mode');
  const cameraTab = document.getElementById('tab-camera-mode');
  const uploadContainer = document.getElementById('upload-mode-container');
  const cameraContainer = document.getElementById('camera-mode-container');

  if (uploadTab) uploadTab.classList.toggle('active', mode === 'upload');
  if (cameraTab) cameraTab.classList.toggle('active', mode === 'camera');

  if (uploadContainer) uploadContainer.style.display = mode === 'upload' ? 'block' : 'none';
  if (cameraContainer) cameraContainer.style.display = mode === 'camera' ? 'block' : 'none';

  if (mode === 'upload') {
    stopCameraStream();
  } else if (mode === 'camera') {
    populateCameraDevices();
    startCameraStream();
  }
}

/* ── Live Laptop Camera Stream Management ────────────────── */
async function startCameraStream(deviceId = null) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Camera access is not supported by your browser.', 'danger');
    return;
  }

  // Stop any existing stream
  if (State.cameraStream) {
    State.cameraStream.getTracks().forEach(t => t.stop());
    State.cameraStream = null;
  }

  const videoEl = document.getElementById('camera-video');
  const standbyEl = document.getElementById('camera-standby-view');
  const reticleEl = document.getElementById('camera-reticle');
  const beaconDot = document.getElementById('camera-beacon-dot');
  const beaconText = document.getElementById('camera-status-text');
  const btnCapture = document.getElementById('btn-camera-capture');
  const btnAutoScan = document.getElementById('btn-camera-autoscan');
  const btnStop = document.getElementById('btn-camera-stop');
  const fpsInfo = document.getElementById('camera-fps-info');

  try {
    if (beaconText) beaconText.textContent = 'Connecting...';

    const constraints = {
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        deviceId: deviceId ? { exact: deviceId } : (State.cameraDeviceId ? { exact: State.cameraDeviceId } : undefined),
        facingMode: 'user',
      },
      audio: false,
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    State.cameraStream = stream;

    if (videoEl) {
      videoEl.srcObject = stream;
      videoEl.style.display = 'block';
      await videoEl.play().catch(() => { });
    }

    if (standbyEl) standbyEl.style.display = 'none';
    if (reticleEl) reticleEl.style.display = 'block';

    if (beaconDot) {
      beaconDot.className = 'camera-beacon-dot live';
    }
    if (beaconText) beaconText.textContent = 'LIVE CAMERA';

    if (btnCapture) btnCapture.disabled = false;
    if (btnAutoScan) btnAutoScan.disabled = false;
    if (btnStop) btnStop.style.display = 'inline-flex';

    if (fpsInfo && videoEl) {
      videoEl.onloadedmetadata = () => {
        fpsInfo.textContent = `${videoEl.videoWidth || 1280}x${videoEl.videoHeight || 720} HD Live`;
      };
      if (videoEl.videoWidth) {
        fpsInfo.textContent = `${videoEl.videoWidth}x${videoEl.videoHeight} HD Live`;
      }
    }

    showToast('Laptop camera activated. Point at animal picture or object.', 'success');
    populateCameraDevices();

  } catch (err) {
    console.error('Camera access error:', err);
    if (beaconDot) beaconDot.className = 'camera-beacon-dot';
    if (beaconText) beaconText.textContent = 'Standby';
    if (standbyEl) standbyEl.style.display = 'block';
    if (videoEl) videoEl.style.display = 'none';

    let msg = 'Failed to access camera: ' + err.message;
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      msg = 'Camera permission denied. Please allow camera access in browser permissions.';
    } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      msg = 'No camera found on your system.';
    }
    showToast(msg, 'danger');
  }
}

function stopCameraStream() {
  stopAutoScan();

  if (State.cameraStream) {
    State.cameraStream.getTracks().forEach(t => t.stop());
    State.cameraStream = null;
  }

  const videoEl = document.getElementById('camera-video');
  const standbyEl = document.getElementById('camera-standby-view');
  const reticleEl = document.getElementById('camera-reticle');
  const scanline = document.getElementById('camera-scanline');
  const beaconDot = document.getElementById('camera-beacon-dot');
  const beaconText = document.getElementById('camera-status-text');
  const btnCapture = document.getElementById('btn-camera-capture');
  const btnAutoScan = document.getElementById('btn-camera-autoscan');
  const btnStop = document.getElementById('btn-camera-stop');
  const fpsInfo = document.getElementById('camera-fps-info');

  if (videoEl) {
    videoEl.srcObject = null;
    videoEl.style.display = 'none';
  }
  if (standbyEl) standbyEl.style.display = 'block';
  if (reticleEl) reticleEl.style.display = 'none';
  if (scanline) scanline.classList.remove('active');

  if (beaconDot) beaconDot.className = 'camera-beacon-dot';
  if (beaconText) beaconText.textContent = 'Standby';

  if (btnCapture) btnCapture.disabled = true;
  if (btnAutoScan) {
    btnAutoScan.disabled = true;
    btnAutoScan.innerHTML = '🔄 Live Auto-Scan';
    btnAutoScan.className = 'btn btn-secondary';
  }
  if (btnStop) btnStop.style.display = 'none';
  if (fpsInfo) fpsInfo.textContent = 'Offline';
}

function toggleCameraStream() {
  if (State.cameraStream) {
    stopCameraStream();
  } else {
    startCameraStream();
  }
}

/* ── Enumerate Camera Devices ────────────────────────────── */
async function populateCameraDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const select = document.getElementById('camera-device-select');
  if (!select) return;

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(d => d.kind === 'videoinput');
    if (videoDevices.length === 0) return;

    select.innerHTML = videoDevices.map((d, i) => `
      <option value="${d.deviceId}" ${d.deviceId === State.cameraDeviceId ? 'selected' : ''}>
        ${d.label || `Camera ${i + 1}`}
      </option>
    `).join('');
  } catch (e) {
    console.warn('Could not enumerate cameras:', e);
  }
}

function changeCameraDevice(deviceId) {
  State.cameraDeviceId = deviceId;
  startCameraStream(deviceId);
}

/* ── Capture Frame from Camera and Run Inference ─────────── */
function captureCameraFrame() {
  const videoEl = document.getElementById('camera-video');
  const canvasEl = document.getElementById('camera-canvas');
  if (!videoEl || !canvasEl || !State.cameraStream) {
    showToast('Camera is not active.', 'warn');
    return;
  }

  const w = videoEl.videoWidth || 640;
  const h = videoEl.videoHeight || 480;
  canvasEl.width = w;
  canvasEl.height = h;

  const ctx = canvasEl.getContext('2d');
  // Match mirrored preview for natural front-camera orientation
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, -w, 0, w, h);
  ctx.restore();

  const dataUrl = canvasEl.toDataURL('image/jpeg', 0.95);
  showImagePreview(dataUrl);

  canvasEl.toBlob(blob => {
    if (!blob) return;
    const file = new File([blob], `cam-trap-${Date.now()}.jpg`, { type: 'image/jpeg' });
    runRealInference(file);
  }, 'image/jpeg', 0.95);
}

/* ── Live Auto-Scan Mode ─────────────────────────────────── */
function toggleAutoScan() {
  if (State.cameraScanning) {
    stopAutoScan();
  } else {
    startAutoScan();
  }
}

function startAutoScan() {
  if (!State.cameraStream) {
    startCameraStream().then(() => {
      if (State.cameraStream) startAutoScan();
    });
    return;
  }

  State.cameraScanning = true;
  const btnAutoScan = document.getElementById('btn-camera-autoscan');
  const scanline = document.getElementById('camera-scanline');
  const beaconDot = document.getElementById('camera-beacon-dot');
  const beaconText = document.getElementById('camera-status-text');

  if (btnAutoScan) {
    btnAutoScan.className = 'btn btn-danger';
    btnAutoScan.innerHTML = '🛑 Stop Auto-Scan';
  }
  if (scanline) scanline.classList.add('active');
  if (beaconDot) beaconDot.className = 'camera-beacon-dot scanning';
  if (beaconText) beaconText.textContent = 'SCANNING...';

  // Run immediate capture, then repeat every 2.8s
  captureCameraFrame();

  clearInterval(State.cameraScanTimer);
  State.cameraScanTimer = setInterval(() => {
    if (!State.isInferring && State.cameraStream && State.currentPage === 'detection') {
      captureCameraFrame();
    }
  }, 2800);

  showToast('Live Auto-Scan started. Show animal images to the camera.', 'info');
}

function stopAutoScan() {
  State.cameraScanning = false;
  clearInterval(State.cameraScanTimer);
  State.cameraScanTimer = null;

  const btnAutoScan = document.getElementById('btn-camera-autoscan');
  const scanline = document.getElementById('camera-scanline');
  const beaconDot = document.getElementById('camera-beacon-dot');
  const beaconText = document.getElementById('camera-status-text');

  if (btnAutoScan) {
    btnAutoScan.className = 'btn btn-secondary';
    btnAutoScan.innerHTML = '🔄 Live Auto-Scan';
  }
  if (scanline) scanline.classList.remove('active');
  if (beaconDot && State.cameraStream) beaconDot.className = 'camera-beacon-dot live';
  if (beaconText && State.cameraStream) beaconText.textContent = 'LIVE CAMERA';
}

function handleImageUpload(file) {
  const reader = new FileReader();
  reader.onload = e => {
    State.uploadedImageSrc = e.target.result;
    // Show the preview right away, then run REAL inference on the backend.
    showImagePreview(e.target.result);
    runRealInference(file);
  };
  reader.readAsDataURL(file);
}

/* ── Real model inference via /predict backend ───────────── */
async function runRealInference(file) {
  if (State.isInferring) return; // Prevent duplicate concurrent requests
  State.isInferring = true;

  const steps = ['megadetector', 'crop', 'classifier', 'decision'];
  steps.forEach(s => updateStep(s, 'pending'));
  updateStep('megadetector', 'running');

  const classificationResult = document.getElementById('classification-result');
  if (classificationResult) classificationResult.style.display = 'none';

  const form = new FormData();
  form.append('image', file, file.name || 'upload.jpg');

  let data;
  try {
    const resp = await fetch('/predict', { method: 'POST', body: form });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.error || `server ${resp.status}`);
    }
    data = await resp.json();
  } catch (e) {
    steps.forEach(s => updateStep(s, 'error'));
    showToast(`Inference failed: ${e.message}. Is the backend running (python serve.py)?`, 'danger');
    return;
  } finally {
    State.isInferring = false;
  }

  // Reflect the real pipeline stages as done.
  updateStep('megadetector', 'done');
  updateStep('crop', data.detection?.used_detection ? 'done' : 'done');
  updateStep('classifier', 'done');
  updateStep('decision', 'done');

  renderRealResult(data);
}

function loadSample(speciesId) {
  const sp = SPECIES.find(s => s.id === speciesId);
  if (!sp) return;
  // Create a canvas-based placeholder image
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 480;
  const ctx = canvas.getContext('2d');

  // Forest background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 480);
  grad.addColorStop(0, '#0d2116');
  grad.addColorStop(1, '#0a1a0f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 480);

  // Forest texture dots
  for (let i = 0; i < 120; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 640, Math.random() * 480, Math.random() * 4 + 1, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(82,183,136,${Math.random() * 0.08})`;
    ctx.fill();
  }

  // Center glow
  const glow = ctx.createRadialGradient(320, 240, 20, 320, 240, 180);
  glow.addColorStop(0, `${sp.color}44`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 480);

  // Camera trap watermark text
  ctx.fillStyle = 'rgba(82,183,136,0.3)';
  ctx.font = 'bold 13px Inter,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CAM-TRAP · CZ01 · 2026-08-30 06:42:11 · 22°C', 16, 24);
  ctx.fillText('IR MODE OFF · TRIGGER: PIR', 16, 44);

  // Bottom bar
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 460, 640, 20);
  ctx.fillStyle = 'rgba(82,183,136,0.6)';
  ctx.font = '11px Inter,sans-serif';
  ctx.fillText(`WildAI Sentinel · DEMO IMAGE · ${sp.name.toUpperCase()}`, 16, 475);

  // Species emoji placeholder
  ctx.font = '140px serif';
  ctx.textAlign = 'center';
  ctx.fillText(sp.emoji, 320, 290);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  showImagePreview(dataUrl);
  // Sample tiles are synthetic emoji placeholders (not real photos), so they
  // won't classify meaningfully. Send them through the real pipeline anyway
  // for consistency; upload a real photo for a genuine result.
  canvas.toBlob(blob => {
    const f = new File([blob], `sample-${speciesId}.jpg`, { type: 'image/jpeg' });
    runRealInference(f);
  }, 'image/jpeg', 0.92);
}

function showImagePreview(src) {
  const img = document.getElementById('preview-img');
  const placeholder = document.getElementById('preview-placeholder');
  const processingStatus = document.getElementById('processing-status');
  const classificationResult = document.getElementById('classification-result');
  const bbox = document.getElementById('bbox-overlay');

  if (!img) return;

  placeholder.style.display = 'none';
  img.src = src;
  img.style.display = 'block';
  processingStatus.style.display = 'block';
  classificationResult.style.display = 'none';
  if (bbox) bbox.style.display = 'none';
}

function updateStep(id, status) {
  const icons = { pending: '⏳', running: '🔄', done: '✅', error: '❌' };
  const icon = document.getElementById(`step-icon-${id}`);
  const badge = document.getElementById(`step-badge-${id}`);
  if (icon) icon.textContent = icons[status];
  if (badge) {
    badge.className = `badge ${status === 'done' ? 'badge-accent' : status === 'running' ? 'badge-info' : 'badge-muted'}`;
    badge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    if (status === 'running') badge.innerHTML = '<span class="processing-pulse"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span>';
  }
}

/* ── Render REAL results returned by /predict ────────────── */
function renderRealResult(data) {
  const det = data.detection || {};
  const cls = data.classification || {};
  const conf = cls.confidence != null ? cls.confidence : 0;

  const bbox = document.getElementById('bbox-overlay');
  const bboxLabel = document.getElementById('bbox-label');
  const detectionMeta = document.getElementById('detection-meta');
  const classificationResult = document.getElementById('classification-result');
  const resultAvatar = document.getElementById('result-avatar');
  const resultSpecies = document.getElementById('result-species');
  const resultSciname = document.getElementById('result-sciname');
  const resultStatusBadge = document.getElementById('result-status-badge');
  const resultConfBadge = document.getElementById('result-conf-badge');
  const topPreds = document.getElementById('top-predictions');

  // Bounding box overlay — position from the real detection (normalized coords).
  if (bbox) {
    const inner = bbox.querySelector('.bbox-visual');
    if (det.used_detection && det.box && inner) {
      inner.style.left = `${(det.box.x * 100).toFixed(1)}%`;
      inner.style.top = `${(det.box.y * 100).toFixed(1)}%`;
      inner.style.width = `${(det.box.w * 100).toFixed(1)}%`;
      inner.style.height = `${(det.box.h * 100).toFixed(1)}%`;
      bbox.style.display = 'block';
    } else {
      bbox.style.display = 'none';
    }
  }
  if (bboxLabel) {
    bboxLabel.textContent = det.box && det.box.conf != null
      ? `Animal · ${det.box.conf}%` : 'Animal';
  }

  if (detectionMeta) {
    detectionMeta.style.display = 'flex';
    const n = det.animals_detected || 0;
    document.getElementById('det-count').textContent =
      det.used_detection ? `${n} Animal${n === 1 ? '' : 's'} Detected` : 'No box (full image)';
    document.getElementById('det-stage').textContent = det.stage || 'MegaDetector V6';
    document.getElementById('det-time').textContent = `⏱ ${data.elapsed_sec}s`;
  }

  if (classificationResult) classificationResult.style.display = 'block';

  if (resultAvatar) {
    resultAvatar.textContent = cls.emoji || '🐾';
    resultAvatar.style.background = `linear-gradient(135deg,${cls.color}33,${cls.color}55)`;
  }
  if (resultSpecies) resultSpecies.textContent = cls.name || cls.class;
  if (resultSciname) resultSciname.textContent = cls.sci || '';
  const isAutoAccept = conf > 85;

  if (resultStatusBadge) {
    resultStatusBadge.className = `badge ${isAutoAccept ? 'badge-accent' : 'badge-warn'}`;
    resultStatusBadge.textContent = isAutoAccept ? '✅ Auto-Accepted (>85%)' : '⚠️ Sent to Human Review (<85%)';
  }
  if (resultConfBadge) {
    resultConfBadge.textContent = `${conf}% Confidence`;
    resultConfBadge.className = `badge ${isAutoAccept ? 'badge-accent' : 'badge-warn'}`;
  }

  // Top predictions — straight from the model's softmax output.
  const preds = data.top_predictions || [];
  if (topPreds) {
    topPreds.innerHTML = preds.map((p, i) => `
      <div class="prediction-row">
        <div class="prediction-rank-num">${i + 1}</div>
        <div class="prediction-species">${p.name}</div>
        <div class="prediction-bar-wrap">
          <div class="prediction-bar" style="width:${p.pct}%;background:${p.color}"></div>
        </div>
        <div class="prediction-pct" style="color:${p.color}">${p.pct}%</div>
      </div>
    `).join('');
  }

  const decisionEl = document.getElementById('det-decision');
  if (decisionEl) {
    decisionEl.textContent = isAutoAccept ? 'Auto-Accept (>85%)' : 'Human Review (<85%)';
    decisionEl.style.color = isAutoAccept ? 'var(--clr-accent)' : 'var(--clr-warn)';
  }

  const routingBanner = document.getElementById('review-routing-banner');
  if (routingBanner) {
    routingBanner.style.display = 'block';
    if (isAutoAccept) {
      routingBanner.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);background:rgba(82,183,136,0.12);border:1px solid rgba(82,183,136,0.35);padding:var(--sp-3) var(--sp-4);border-radius:var(--r-md);flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:var(--sp-3)">
            <span style="font-size:1.4rem">✅</span>
            <div>
              <div style="font-weight:700;font-size:0.88rem;color:var(--clr-accent)">Auto-Accepted (&gt; 85% Score)</div>
              <div style="font-size:0.78rem;color:var(--clr-text-muted)">Detection accuracy score is <strong>${conf}%</strong> (&gt; 85%). Automatically verified and accepted into the wildlife database.</div>
            </div>
          </div>
          <span class="badge badge-accent" style="padding:5px 12px">Auto-Verified ✅</span>
        </div>
      `;
    } else {
      routingBanner.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);background:rgba(232,166,48,0.12);border:1px solid rgba(232,166,48,0.4);padding:var(--sp-3) var(--sp-4);border-radius:var(--r-md);flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:var(--sp-3)">
            <span style="font-size:1.4rem">👁️</span>
            <div>
              <div style="font-weight:700;font-size:0.88rem;color:var(--clr-warn)">Sent to Human Review Automatically (&lt; 85% Score)</div>
              <div style="font-size:0.78rem;color:var(--clr-text-muted)">Detection accuracy score is <strong>${conf}%</strong> (&lt; 85% threshold). Dispatched to Human Verification Queue for ranger review.</div>
            </div>
          </div>
          <button class="btn btn-gold btn-sm" onclick="navigate('review')" style="white-space:nowrap;font-weight:700">Open Review Queue 👁️</button>
        </div>
      `;
    }
  }

  // Automatic routing: if accuracy score <= 85%, automatically send to Human Review
  if (!isAutoAccept) {
    const newReviewItem = {
      id: Date.now(),
      species: cls.name || cls.class || 'Unknown Species',
      conf: Math.round(conf),
      alt: (preds && preds[1]) ? preds[1].name : 'Unknown',
      loc: 'Detection Upload',
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      reason: `Accuracy score ${conf}% < 85% threshold`,
      status: 'pending',
      emoji: cls.emoji || '🐾',
      color: cls.color || '#e05b2b',
      imageSrc: State.uploadedImageSrc || null,
    };
    State.reviewItems.unshift(newReviewItem);
    updateSidebarBadges();

    ACTIVITY.unshift({
      icon: '⚠️',
      title: `${cls.name || cls.class} Sent to Human Review`,
      desc: `Detection score: ${conf}% (< 85%) · Dispatched to Human Review Queue`,
      time: 'Just now',
      color: '#e05b2b',
      type: 'warn'
    });
  } else {
    ACTIVITY.unshift({
      icon: cls.emoji || '🐾',
      title: `${cls.name || cls.class} Auto-Accepted`,
      desc: `Detection score: ${conf}% (> 85%) · Automatically accepted`,
      time: 'Just now',
      color: cls.color || '#52b788',
      type: 'success'
    });
  }

  setTimeout(() => Charts.drawDial('result-dial', conf), 80);
  showToast(
    isAutoAccept
      ? `✅ Auto-Accepted: ${cls.name || cls.class} (${conf}% score > 85%)`
      : `⚠️ Sent to Human Review: ${cls.name || cls.class} (${conf}% score < 85%)`,
    isAutoAccept ? 'success' : 'warn'
  );
}

/* ══════════════════════════════════════════════════════════
   PAGE: SPECIES ANALYTICS
══════════════════════════════════════════════════════════ */
function species() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Palm leaf/botanical leaf -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,10 C75,25 75,60 50,90 C25,60 25,25 50,10 Z M50,10 L50,90 M35,40 L50,50 M65,40 L50,50 M30,60 L50,70 M70,60 L50,70" stroke="currentColor" stroke-width="2"/>
    </svg>
    <!-- Footprint / Paw tracks -->
    <svg class="floating-watermark-paw" viewBox="0 0 100 100" fill="currentColor" style="opacity: 0.025">
      <ellipse cx="50" cy="65" rx="18" ry="14"/>
      <ellipse cx="30" cy="42" rx="7" ry="11"/>
      <ellipse cx="44" cy="34" rx="6.5" ry="11"/>
      <ellipse cx="56" cy="34" rx="6.5" ry="11"/>
      <ellipse cx="70" cy="42" rx="7" ry="11"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>🦎 Species Analytics</h1>
    <p>Detection distribution, trends, and performance metrics across all five target species</p>
  </div>

  <!-- Tabs -->
  <div class="tabs mb-6" style="position:relative;z-index:1">
    <button class="tab-btn active" onclick="speciesTab('overview',this)">Overview</button>
    <button class="tab-btn" onclick="speciesTab('trends',this)">Trends</button>
    <button class="tab-btn" onclick="speciesTab('compare',this)">Comparison</button>
    <button class="tab-btn" onclick="speciesTab('confidence',this)">Confidence</button>
  </div>

  <!-- Charts row -->
  <div class="grid-2 mb-6" style="position:relative;z-index:1">
    <div class="card p-6 card-with-watermark">
      <!-- Pine tree watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <polygon points="50,10 20,60 40,60 15,90 85,90 60,60 80,60"/>
        <rect x="45" y="90" width="10" height="10"/>
      </svg>
      <div class="section-title mb-2"><span class="title-icon">📊</span> Detection Count by Species</div>
      <div class="section-subtitle mb-5">Total camera-trap detections · All zones</div>
      <div class="chart-container" style="height:270px"><canvas id="sp-bar"></canvas></div>
    </div>
    <div class="card p-6 card-with-watermark">
      <!-- Tropical leaf watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
        <path d="M50,10 C70,25 80,55 50,90 C20,55 30,25 50,10 Z M50,10 L50,90 M35,40 L50,50 M65,40 L50,50 M30,60 L50,70 M70,60 L50,70"/>
      </svg>
      <div class="section-header">
        <div>
          <div class="section-title mb-2"><span class="title-icon">🥧</span> Species Distribution</div>
          <div class="section-subtitle mb-5">Proportional share of detections</div>
        </div>
      </div>
      <div class="flex items-center gap-5 flex-wrap">
        <canvas id="sp-donut" style="width:200px;height:200px;flex-shrink:0"></canvas>
        <div style="flex:1">
          ${SPECIES.map(s => `
            <div style="margin-bottom:var(--sp-3)">
              <div class="flex justify-between mb-1">
                <span style="font-size:0.8rem;color:var(--clr-text-secondary)">${s.emoji} ${s.name}</span>
                <span style="font-size:0.8rem;font-weight:700;color:${s.color}">${Math.round(s.count / 637 * 100)}%</span>
              </div>
              <div class="conf-bar-track">
                <div class="conf-bar-fill" style="width:${Math.round(s.count / 637 * 100)}%;background:${s.color}"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  </div>

  <!-- Trend line -->
  <div class="card p-6 mb-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Paw prints track watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
      <ellipse cx="40" cy="50" rx="8" ry="6" transform="rotate(-20 40 50)"/>
      <ellipse cx="30" cy="38" rx="3" ry="5"/>
      <ellipse cx="37" cy="34" rx="3" ry="5"/>
      <ellipse cx="45" cy="36" rx="3" ry="5"/>
      
      <ellipse cx="70" cy="30" rx="8" ry="6" transform="rotate(20 70 30)"/>
      <ellipse cx="60" cy="18" rx="3" ry="5"/>
      <ellipse cx="67" cy="14" rx="3" ry="5"/>
      <ellipse cx="75" cy="16" rx="3" ry="5"/>
    </svg>
    <div class="flex justify-between items-center mb-5 flex-wrap gap-3">
      <div>
        <div class="section-title"><span class="title-icon">📈</span> Detection Trends — Last 4 Weeks</div>
        <div class="section-subtitle">Weekly detection counts per species</div>
      </div>
      <div class="flex gap-3 flex-wrap">
        ${SPECIES.map(s => `<span style="font-size:0.72rem;color:${s.color};display:flex;align-items:center;gap:4px"><span style="width:8px;height:8px;border-radius:50%;background:${s.color};display:inline-block"></span>${s.name.split(' ')[0]}</span>`).join('')}
      </div>
    </div>
    <div class="chart-container" style="height:240px"><canvas id="sp-line"></canvas></div>
  </div>

  <!-- Species detail cards -->
  <div class="section-title mb-5"><span class="title-icon">🦎</span> Species Deep Dive</div>
  <div class="grid-auto mb-8" style="position:relative;z-index:1">
    ${SPECIES.map(s => `
      <div class="card p-5 species-card-wrap card-${s.rarity === 'very-rare' ? 'danger' : s.rarity === 'rare' ? 'gold' : 'elevated'}" style="border-left:3px solid ${s.color};border-color:${s.color}33">
        <!-- Tree watermark on left side -->
        ${getSpeciesTreeWatermark(s.id, s.color)}
        <!-- Animal silhouette watermark on right side -->
        ${getSpeciesAnimalWatermark(s.id, s.color)}
        
        <div class="flex items-center gap-4 mb-4" style="position:relative;z-index:1">
          <div style="width:52px;height:52px;border-radius:var(--r-lg);background:linear-gradient(135deg,${s.color}33,${s.color}55);display:flex;align-items:center;justify-content:center;font-size:28px;flex-shrink:0">${s.emoji}</div>
          <div style="flex:1">
            <div style="font-weight:800;font-size:0.95rem;color:var(--clr-text-primary)">${s.name}</div>
            <div style="font-size:0.7rem;font-style:italic;color:var(--clr-text-muted)">${s.sciName}</div>
          </div>
        </div>
        <div class="grid-2 gap-3 mb-4" style="grid-template-columns:1fr 1fr;position:relative;z-index:1">
          <div style="background:rgba(255,255,255,0.03);padding:var(--sp-3);border-radius:var(--r-md);text-align:center">
            <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:${s.color}">${s.count}</div>
            <div style="font-size:0.68rem;color:var(--clr-text-muted)">Detections</div>
          </div>
          <div style="background:rgba(255,255,255,0.03);padding:var(--sp-3);border-radius:var(--r-md);text-align:center">
            <div style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;color:${s.color}">${s.conf}%</div>
            <div style="font-size:0.68rem;color:var(--clr-text-muted)">Avg Confidence</div>
          </div>
        </div>
        <div class="conf-bar-wrap mb-3" style="position:relative;z-index:1">
          <div class="conf-bar-label"><span>Model Confidence</span><span class="conf-pct">${s.conf}%</span></div>
          <div class="conf-bar-track">
            <div class="conf-bar-fill ${s.conf >= 85 ? 'high' : s.conf >= 65 ? 'medium' : 'low'}" style="width:${s.conf}%;background:${s.color}"></div>
          </div>
        </div>
        <div class="flex justify-between items-center" style="position:relative;z-index:1">
          <span class="badge ${s.rarity === 'very-rare' ? 'badge-danger' : s.rarity === 'rare' ? 'badge-warn' : 'badge-accent'}">${s.status}</span>
          <span class="text-xs text-muted">${s.rarity === 'very-rare' ? '⭐⭐ Critical' : s.rarity === 'rare' ? '⭐ Rare' : '✅ Detected'}</span>
        </div>
      </div>
    `).join('')}
  </div>

  <!-- Rare vs Common -->
  <div class="grid-2 gap-6" style="position:relative;z-index:1">
    <div class="card p-6 card-with-watermark">
      <!-- Shield watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <path d="M50,15 L80,25 L80,60 Q80,85 50,95 Q20,85 20,60 L20,25 Z"/>
      </svg>
      <div class="section-title mb-4"><span class="title-icon">⭐</span> Rare vs Common Species</div>
      <div class="flex gap-4 mb-5">
        <div style="flex:1;background:var(--clr-success-dim);border:1px solid rgba(82,183,136,0.25);border-radius:var(--r-lg);padding:var(--sp-4);text-align:center">
          <div style="font-size:1.8rem;font-weight:800;color:var(--clr-accent)">1</div>
          <div style="font-size:0.75rem;color:var(--clr-text-muted)">Common Species</div>
        </div>
        <div style="flex:1;background:var(--clr-warn-dim);border:1px solid rgba(232,166,48,0.25);border-radius:var(--r-lg);padding:var(--sp-4);text-align:center">
          <div style="font-size:1.8rem;font-weight:800;color:var(--clr-warn)">3</div>
          <div style="font-size:0.75rem;color:var(--clr-text-muted)">Rare Species</div>
        </div>
        <div style="flex:1;background:var(--clr-danger-dim);border:1px solid rgba(224,91,43,0.25);border-radius:var(--r-lg);padding:var(--sp-4);text-align:center">
          <div style="font-size:1.8rem;font-weight:800;color:var(--clr-danger)">1</div>
          <div style="font-size:0.75rem;color:var(--clr-text-muted)">Critically Rare</div>
        </div>
      </div>
      <div style="font-size:0.82rem;color:var(--clr-text-muted);line-height:1.6">Long-tail learning techniques (class-weighted loss, oversampling) are applied during training to improve recognition of rare species with limited training samples.</div>
    </div>
    <div class="card p-6 card-with-watermark">
      <!-- Target/Crosshair watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
        <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" stroke-width="2"/>
        <circle cx="50" cy="50" r="12" fill="none" stroke="currentColor" stroke-width="2"/>
        <line x1="50" y1="10" x2="50" y2="90" stroke="currentColor" stroke-width="2"/>
        <line x1="10" y1="50" x2="90" y2="50" stroke="currentColor" stroke-width="2"/>
      </svg>
      <div class="section-title mb-4"><span class="title-icon">🎯</span> Confidence by Species</div>
      ${SPECIES.sort((a, b) => b.conf - a.conf).map(s => `
        <div class="conf-bar-wrap mb-4">
          <div class="conf-bar-label">
            <span>${s.emoji} ${s.name}</span>
            <span class="conf-pct" style="color:${s.color}">${s.conf}%</span>
          </div>
          <div class="conf-bar-track">
            <div class="conf-bar-fill" style="width:${s.conf}%;background:linear-gradient(90deg,${s.color}99,${s.color})"></div>
          </div>
        </div>
      `).join('')}
    </div>
  </div>
  `;
}

function initSpecies() {
  setTimeout(() => {
    Charts.drawBar('sp-bar', SPECIES.map(s => s.name), SPECIES.map(s => s.count), SPECIES.map(s => s.color));
    Charts.drawDonut('sp-donut', SPECIES.map(s => s.name), SPECIES.map(s => s.count), SPECIES.map(s => s.color));
    Charts.drawLine('sp-line',
      ['W1', 'W2', 'W3', 'W4'],
      [
        { data: [72, 88, 95, 104], color: '#d4a853', label: 'Bengal Tiger' },
        { data: [28, 32, 38, 44], color: '#4895ef', label: 'Snow Leopard' },
        { data: [19, 22, 25, 21], color: '#e05b2b', label: 'Red Panda' },
        { data: [12, 15, 18, 16], color: '#9b59b6', label: 'Black Panther' },
        { data: [4, 5, 6, 8], color: '#52b788', label: 'Pangolin' },
      ]
    );
  }, 80);
}

function speciesTab(tab, btn) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

/* ══════════════════════════════════════════════════════════
   PAGE: HUMAN VERIFICATION
══════════════════════════════════════════════════════════ */
function review() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Watchful eye silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M10,50 Q50,15 90,50 Q50,85 10,50 Z M50,62 C57,62 62,57 62,50 C62,43 57,38 50,38 C43,38 38,43 38,50 C38,57 43,62 50,62 Z" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
    <!-- Tracking crosshair -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <line x1="50" y1="10" x2="50" y2="90" stroke="currentColor" stroke-width="1.5"/>
      <line x1="10" y1="50" x2="90" y2="50" stroke="currentColor" stroke-width="1.5"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>👁️ Human Verification Queue</h1>
    <p>Low-confidence and rare-species predictions requiring expert ranger review</p>
  </div>

  <!-- Stats row -->
  <div class="kpi-grid mb-6" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr));position:relative;z-index:1">
    ${kpiCard('📋', String(State.reviewItems.filter(r => r.status === 'pending').length), 'Pending Review', '', 'flat', 'warn', 'ranger-shield')}
    ${kpiCard('⚠️', String(State.reviewItems.filter(r => r.conf < 85 && r.status === 'pending').length), 'Low Score (<85%)', '', 'flat', 'danger', 'alert-eye')}
    ${kpiCard('⭐', '2', 'Rare Species', '', 'flat', 'purple', 'pangolin-star')}
    ${kpiCard('✅', String(State.reviewItems.filter(r => r.status === 'reviewed').length), 'Reviewed Today', '', 'flat', 'accent', 'paw')}
  </div>

  <!-- Filter tabs -->
  <div class="flex items-center gap-4 mb-6 flex-wrap" style="position:relative;z-index:1">
    <div class="tabs">
      ${['all', 'pending', 'low-conf', 'rare', 'reviewed'].map(f => `
        <button class="tab-btn ${State.reviewFilter === f ? 'active' : ''}" onclick="filterReview('${f}',this)">${f === 'all' ? 'All Cases' : f === 'pending' ? 'Pending' : f === 'low-conf' ? 'Score <85' : f === 'rare' ? 'Rare Species' : 'Reviewed'
    }</button>
      `).join('')}
    </div>
    <div style="flex:1"></div>
    <select class="form-select" style="width:auto;min-width:160px">
      <option>Sort: Newest First</option>
      <option>Sort: Lowest Confidence</option>
      <option>Sort: Rare Species First</option>
    </select>
  </div>

  <!-- Review cards grid -->
  <div class="grid-auto" id="review-grid" style="position:relative;z-index:1">
    ${renderReviewCards(State.reviewItems)}
  </div>
  `;
}

function renderReviewCards(items) {
  const filtered = items.filter(item => {
    if (State.reviewFilter === 'pending') return item.status === 'pending';
    if (State.reviewFilter === 'reviewed') return item.status === 'reviewed';
    if (State.reviewFilter === 'low-conf') return item.conf < 85;
    if (State.reviewFilter === 'rare') return ['Indian Pangolin', 'Snow Leopard', 'Red Panda', 'Black Panther'].includes(item.species);
    return true;
  });

  if (!filtered.length) return `<div class="empty-state col-span-2"><div class="empty-icon">📭</div><div class="empty-title">No items match this filter</div><div class="empty-desc">Try a different filter</div></div>`;

  return filtered.map(item => {
    const confClass = item.conf < 50 ? 'danger' : item.conf < 85 ? 'warn' : 'accent';
    const isReviewed = item.status === 'reviewed';
    return `
    <div class="card review-card card-with-watermark ${isReviewed ? 'opacity-60' : ''}" id="review-card-${item.id}" style="${isReviewed ? 'opacity:0.6' : ''}">
      <!-- Nocturnal Eye Watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:${item.color}">
        <path d="M15,50 Q50,22 85,50 Q50,78 15,50 Z"/>
        <circle cx="50" cy="50" r="10" fill="#0a1a0f"/>
      </svg>
      <div class="review-image-wrap" style="position:relative;overflow:hidden;border-radius:var(--r-lg) var(--r-lg) 0 0;height:180px">
        ${item.imageSrc ? `
          <img src="${item.imageSrc}" alt="${item.species}" style="width:100%;height:100%;object-fit:cover;display:block;" />
        ` : `
          <div class="review-image-placeholder" style="background:linear-gradient(135deg,${item.color}22,${item.color}11);height:100%;display:flex;align-items:center;justify-content:center">
            <span style="font-size:5rem">${item.emoji}</span>
          </div>
        `}
        <div class="review-badge" style="position:absolute;top:10px;right:10px;z-index:2">
          <span class="badge badge-${confClass}">${item.conf}% Score</span>
        </div>
        ${isReviewed ? `<div style="position:absolute;inset:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;font-size:3rem;z-index:3">✅</div>` : ''}
      </div>
      <div class="review-body">
        <div class="flex justify-between items-start mb-3">
          <div>
            <div style="font-weight:800;font-size:1rem;color:var(--clr-text-primary)">${item.emoji} ${item.species}</div>
            <div style="font-size:0.75rem;color:var(--clr-text-muted)">${item.reason}</div>
          </div>
          <span class="badge badge-${confClass}" style="flex-shrink:0">${item.conf < 50 ? 'Very Low' : item.conf < 85 ? 'Score <85' : 'Accepted'}</span>
        </div>
        <div class="conf-bar-wrap mb-3">
          <div class="conf-bar-label"><span>AI Confidence</span><span class="conf-pct" style="color:${item.conf < 50 ? 'var(--clr-danger)' : item.conf < 85 ? 'var(--clr-warn)' : 'var(--clr-accent)'}">${item.conf}%</span></div>
          <div class="conf-bar-track">
            <div class="conf-bar-fill ${confClass === 'danger' ? 'low' : confClass === 'warn' ? 'medium' : 'high'}" style="width:${item.conf}%"></div>
          </div>
        </div>
        <div class="text-xs text-muted mb-1">📍 ${item.loc}</div>
        <div class="text-xs text-muted mb-1">📅 ${item.date}</div>
        <div class="text-xs text-muted">🔄 Alt: ${item.alt}</div>
      </div>
      <div class="review-actions" style="position:relative;z-index:2">
        ${isReviewed
        ? `<span class="badge badge-accent w-full text-center" style="justify-content:center;padding:var(--sp-2) 0">✅ Already Reviewed</span>`
        : `
          <button class="btn btn-primary btn-sm flex-1" onclick="reviewAction(${item.id},'confirm')">✅ Confirm</button>
          <button class="btn btn-gold btn-sm flex-1" onclick="reviewAction(${item.id},'correct')">✏️ Correct</button>
          <button class="btn btn-danger btn-sm" onclick="reviewAction(${item.id},'reject')">✗</button>
        `}
      </div>
    </div>
    `;
  }).join('');
}

function filterReview(filter, btn) {
  State.reviewFilter = filter;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('review-grid').innerHTML = renderReviewCards(State.reviewItems);
}

function reviewAction(id, action) {
  const item = State.reviewItems.find(r => r.id === id);
  if (!item) return;
  item.status = 'reviewed';
  updateSidebarBadges();
  const card = document.getElementById(`review-card-${id}`);
  if (card) {
    card.style.opacity = '0';
    card.style.transform = 'scale(0.95)';
    card.style.transition = 'all 0.3s ease';
    setTimeout(() => {
      card.style.display = 'none';
      const msgs = { confirm: `${item.species} confirmed ✅`, correct: `Correction logged ✏️`, reject: `Image rejected ✗` };
      showToast(msgs[action], action === 'reject' ? 'danger' : 'success');
    }, 300);
  }
}

function initReview() { }

/* ══════════════════════════════════════════════════════════
   PAGE: CAMERA ZONES
══════════════════════════════════════════════════════════ */
function cameras() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Giant Compass Rose -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <polygon points="50,10 55,45 50,50 45,45" fill="currentColor"/>
      <polygon points="50,90 55,55 50,50 45,55" fill="currentColor"/>
      <polygon points="90,50 55,55 50,50 55,45" fill="currentColor"/>
      <polygon points="10,50 45,55 50,50 45,45" fill="currentColor"/>
    </svg>
    <!-- Radar antenna waves -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="90" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M30,70 A30,30 0 0,1 70,70" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M15,55 A50,50 0 0,1 85,55" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>📡 Camera Zones & Wildlife Hotspots</h1>
    <p>Geographical distribution of camera-trap detections across monitored wildlife corridors</p>
  </div>

  <div class="grid-2 gap-6 mb-6" style="position:relative;z-index:1">
    <!-- Map -->
    <div class="card p-0 overflow-hidden card-with-watermark" style="grid-column:span 1">
      <!-- Compass Rose Watermark inside Map Header -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <polygon points="50,15 54,46 50,50 46,46"/>
        <polygon points="50,85 54,54 50,50 46,54"/>
      </svg>
      <div style="padding:var(--sp-5) var(--sp-6);border-bottom:1px solid var(--clr-border)" class="flex justify-between items-center">
        <div class="section-title"><span class="title-icon">🗺️</span> Wildlife Zone Map</div>
        <div class="flex gap-3">
          <span class="badge badge-accent"><span style="width:6px;height:6px;border-radius:50%;background:var(--clr-accent);display:inline-block"></span> Active</span>
          <span class="badge badge-muted">Inactive</span>
        </div>
      </div>
      <div class="map-container" id="zone-map">
        <div class="map-grid"></div>
        <!-- Compass -->
        <div style="position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;background:rgba(10,26,15,0.8);border:1px solid var(--clr-border);display:flex;align-items:center;justify-content:center;font-size:18px">🧭</div>
        <!-- Legend -->
        <div style="position:absolute;bottom:12px;right:12px;background:rgba(10,26,15,0.85);border:1px solid var(--clr-border);border-radius:var(--r-md);padding:var(--sp-3)">
          <div style="font-size:0.62rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--clr-text-muted);margin-bottom:6px">Detection Density</div>
          ${[['High', '+150', '#e05b2b'], ['Medium', '50-150', '#d4a853'], ['Low', '<50', '#52b788']].map(([l, r, c]) => `
            <div class="flex items-center gap-2 mb-1">
              <div style="width:10px;height:10px;border-radius:50%;background:${c}"></div>
              <span style="font-size:0.68rem;color:var(--clr-text-muted)">${l} (${r})</span>
            </div>
          `).join('')}
        </div>
        <!-- Zone labels -->
        <div class="map-label" style="top:8px;left:8px">North India</div>
        <div class="map-label" style="bottom:28px;left:8px">South India</div>
        <div class="map-label" style="top:8px;right:50px">NE India</div>
        <!-- Hotspots -->
        ${CAMERA_ZONES.map(z => {
    const color = z.hotLevel === 'high' ? '#e05b2b' : z.hotLevel === 'med' ? '#d4a853' : '#52b788';
    const size = z.hotLevel === 'high' ? 22 : z.hotLevel === 'med' ? 18 : 14;
    return `
          <div class="hotspot" style="left:${z.x}%;top:${z.y}%;color:${color};" data-tooltip="${z.name}">
            <div class="hotspot-ring" style="animation-delay:${Math.random()}s"></div>
            <div class="hotspot-dot" style="width:${size}px;height:${size}px;background:${color};font-size:${Math.round(size * 0.5)}px">
              ${z.active ? '📷' : '⭕'}
            </div>
            <div class="hotspot-tooltip">
              <div class="zone-name">${z.id} · ${z.name}</div>
              <div class="zone-info">📷 ${z.count} detections</div>
              <div class="zone-info">🦎 ${z.species.join(', ')}</div>
              <div class="zone-info">${z.active ? '✅ Active' : '⭕ Offline'}</div>
            </div>
          </div>`;
  }).join('')}
      </div>
    </div>

    <!-- Zone table -->
    <div class="card p-0 card-with-watermark" style="overflow:auto">
      <!-- Radar grid watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3"/>
        <circle cx="50" cy="50" r="20" fill="none" stroke="currentColor" stroke-width="1"/>
      </svg>
      <div style="padding:var(--sp-5) var(--sp-6);border-bottom:1px solid var(--clr-border)">
        <div class="section-title"><span class="title-icon">📋</span> Zone Summary</div>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Zone</th>
            <th>Detections</th>
            <th>Species</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${CAMERA_ZONES.sort((a, b) => b.count - a.count).map(z => `
            <tr>
              <td>
                <div style="font-weight:700;font-size:0.85rem;color:var(--clr-text-primary)">${z.id}</div>
                <div style="font-size:0.72rem;color:var(--clr-text-muted)">${z.name}</div>
              </td>
              <td>
                <span style="font-weight:700;color:${z.hotLevel === 'high' ? 'var(--clr-danger)' : z.hotLevel === 'med' ? 'var(--clr-warn)' : 'var(--clr-accent)'}">${z.count}</span>
              </td>
              <td>
                <div class="flex gap-1 flex-wrap">
                  ${z.species.map(s => { const sp = SPECIES.find(x => x.name === s); return sp ? `<span title="${s}">${sp.emoji}</span>` : '' }).join('')}
                </div>
              </td>
              <td><span class="badge ${z.active ? 'badge-accent' : 'badge-muted'}">${z.active ? 'Active' : 'Offline'}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Per-zone detection chart -->
  <div class="card p-6 mb-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Bar charts tree silhouette -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
      <polygon points="50,15 35,45 42,45 25,75 38,75 20,95 80,95 62,75 75,75 58,45 65,45"/>
    </svg>
    <div class="section-title mb-2"><span class="title-icon">📊</span> Detections per Camera Zone</div>
    <div class="section-subtitle mb-5">Total animal detections · All time</div>
    <div class="chart-container" style="height:260px"><canvas id="zone-bar"></canvas></div>
  </div>

  <!-- Zone detail cards -->
  <div class="section-title mb-4"><span class="title-icon">📡</span> Camera Zone Details</div>
  <div class="grid-auto" style="position:relative;z-index:1">
    ${CAMERA_ZONES.map(z => `
      <div class="card p-5 card-with-watermark" style="border-left:3px solid ${z.hotLevel === 'high' ? 'var(--clr-danger)' : z.hotLevel === 'med' ? 'var(--clr-warn)' : 'var(--clr-accent)'}">
        <!-- Small telemetry camera icon watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:${z.hotLevel === 'high' ? 'var(--clr-danger)' : z.hotLevel === 'med' ? 'var(--clr-warn)' : 'var(--clr-accent)'}">
          <rect x="30" y="35" width="40" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M40,25 L60,25 L65,35 L35,35 Z" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="flex justify-between items-start mb-3">
          <div>
            <div style="font-weight:800;color:var(--clr-text-primary)">${z.id}</div>
            <div style="font-size:0.78rem;color:var(--clr-text-muted)">${z.name}</div>
          </div>
          <span class="badge ${z.active ? 'badge-accent' : 'badge-muted'}">${z.active ? '🟢 Live' : '⭕ Offline'}</span>
        </div>
        <div style="font-family:var(--font-display);font-size:2rem;font-weight:800;color:${z.hotLevel === 'high' ? 'var(--clr-danger)' : z.hotLevel === 'med' ? 'var(--clr-warn)' : 'var(--clr-accent)'};margin-bottom:8px">${z.count}</div>
        <div style="font-size:0.72rem;color:var(--clr-text-muted);margin-bottom:12px">Total Detections</div>
        <div class="flex gap-1 flex-wrap" style="position:relative;z-index:2">
          ${z.species.map(s => {
    const sp = SPECIES.find(x => x.name === s);
    return sp ? `<span class="badge badge-muted" style="font-size:0.65rem">${sp.emoji} ${s.split(' ')[0]}</span>` : '';
  }).join('')}
        </div>
      </div>
    `).join('')}
  </div>
  `;
}

function initCameras() {
  setTimeout(() => {
    Charts.drawBar('zone-bar',
      CAMERA_ZONES.sort((a, b) => b.count - a.count).map(z => z.id),
      CAMERA_ZONES.sort((a, b) => b.count - a.count).map(z => z.count),
      CAMERA_ZONES.sort((a, b) => b.count - a.count).map(z => z.hotLevel === 'high' ? '#e05b2b' : z.hotLevel === 'med' ? '#d4a853' : '#52b788')
    );
  }, 80);
}

/* ══════════════════════════════════════════════════════════
   PAGE: AI PIPELINE
══════════════════════════════════════════════════════════ */
function pipeline() {
  const stages = [
    { icon: '📷', title: 'Camera-Trap Image', desc: 'Raw image captured by wildlife camera trap. May contain multiple animals, varying lighting, IR mode, or motion blur.', color: '#6b9478', bg: 'rgba(107,148,120,0.12)' },
    { icon: '🔍', title: 'MegaDetector V6', desc: 'Class-agnostic animal detector. Identifies all animals in the frame and generates bounding boxes without species classification.', color: '#4895ef', bg: 'rgba(72,149,239,0.12)', badge: 'Stage 1: Detection' },
    { icon: '📦', title: 'Animal Detection & Bounding Box', desc: 'All detected animals are localized with bounding boxes. Confidence score from detector is recorded for each detection.', color: '#d4a853', bg: 'rgba(212,168,83,0.12)' },
    { icon: '✂️', title: 'Animal Crop Extraction', desc: 'Detected animals are cropped and normalized to 300×300 px for the classifier input pipeline.', color: '#e05b2b', bg: 'rgba(224,91,43,0.12)' },
    { icon: '🧠', title: 'EfficientNetV2-S Classifier', desc: 'Fine-tuned on five target species. Trained with long-tail learning to improve rare-species recall. Outputs class probabilities.', color: '#52b788', bg: 'rgba(82,183,136,0.12)', badge: 'Stage 2: Classification' },
    { icon: '🎯', title: 'Species Classification', desc: 'Top-1 predicted species and full probability distribution across all five classes are returned.', color: '#52b788', bg: 'rgba(82,183,136,0.1)' },
    { icon: '📊', title: 'Confidence Score', desc: 'The classifier confidence is compared against a configurable threshold (default: 70%). Scores below threshold trigger human review.', color: '#d4a853', bg: 'rgba(212,168,83,0.1)' },
    { icon: '✅', title: 'Auto Accept / Human Review', desc: 'High-confidence predictions are auto-accepted. Low-confidence or rare-species detections are sent to the ranger verification queue.', color: '#52b788', bg: 'rgba(82,183,136,0.12)' },
  ];

  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- DNA / Neural chain silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M30,10 Q50,30 70,50 Q50,70 30,90" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M70,10 Q50,30 30,50 Q50,70 70,90" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="50" cy="30" r="3"/><circle cx="50" cy="50" r="3"/><circle cx="50" cy="70" r="3"/>
    </svg>
    <!-- Microchip grid -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <rect x="30" y="30" width="40" height="40" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <line x1="40" y1="30" x2="40" y2="20" stroke="currentColor" stroke-width="1.5"/>
      <line x1="50" y1="30" x2="50" y2="20" stroke="currentColor" stroke-width="1.5"/>
      <line x1="60" y1="30" x2="60" y2="20" stroke="currentColor" stroke-width="1.5"/>
      <line x1="40" y1="70" x2="40" y2="80" stroke="currentColor" stroke-width="1.5"/>
      <line x1="50" y1="70" x2="50" y2="80" stroke="currentColor" stroke-width="1.5"/>
      <line x1="60" y1="70" x2="60" y2="80" stroke="currentColor" stroke-width="1.5"/>
      <line x1="30" y1="40" x2="20" y2="40" stroke="currentColor" stroke-width="1.5"/>
      <line x1="30" y1="60" x2="20" y2="60" stroke="currentColor" stroke-width="1.5"/>
      <line x1="70" y1="40" x2="80" y2="40" stroke="currentColor" stroke-width="1.5"/>
      <line x1="70" y1="60" x2="80" y2="60" stroke="currentColor" stroke-width="1.5"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>🤖 AI Pipeline Architecture</h1>
    <p>Two-stage deep learning pipeline for wildlife detection and species classification</p>
  </div>

  <div class="grid-2 gap-6 mb-8" style="position:relative;z-index:1">
    <!-- Pipeline flow -->
    <div class="card p-6 card-with-watermark">
      <!-- Circuit-foliage watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
        <circle cx="50" cy="50" r="20" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <line x1="50" y1="10" x2="50" y2="30" stroke="currentColor" stroke-width="1.5"/>
        <line x1="50" y1="70" x2="50" y2="90" stroke="currentColor" stroke-width="1.5"/>
        <line x1="10" y1="50" x2="30" y2="50" stroke="currentColor" stroke-width="1.5"/>
        <line x1="70" y1="50" x2="90" y2="50" stroke="currentColor" stroke-width="1.5"/>
      </svg>
      <div class="section-title mb-6"><span class="title-icon">⚡</span> Processing Pipeline</div>
      <div class="pipeline-flow">
        ${stages.map((s, i) => `
          <div class="pipeline-stage">
            <div class="pipeline-stage-card card" style="background:${s.bg};border-color:${s.color}33;padding:var(--sp-4) var(--sp-5)">
              <div class="flex items-center gap-4">
                <div style="width:44px;height:44px;border-radius:var(--r-lg);background:${s.bg};border:1px solid ${s.color}44;display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0">${s.icon}</div>
                <div style="flex:1;text-align:left">
                  <div style="font-weight:700;font-size:0.88rem;color:var(--clr-text-primary)">${s.title}</div>
                  ${s.badge ? `<span class="badge" style="background:${s.color}22;color:${s.color};border:1px solid ${s.color}33;font-size:0.62rem;margin-top:2px">${s.badge}</span>` : ''}
                </div>
              </div>
            </div>
          </div>
          ${i < stages.length - 1 ? `<div class="pipeline-connector"><div class="pipeline-connector-dot"></div><div class="pipeline-connector-dot"></div><div class="pipeline-connector-dot"></div></div>` : ''}
        `).join('')}
      </div>
    </div>

    <!-- Stage descriptions -->
    <div>
      <div class="mb-6">
        <div class="card p-6 card-info card-with-watermark mb-4">
          <!-- DNA helix watermark -->
          <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-info)">
            <path d="M30,15 Q50,30 70,45 Q50,60 30,75" fill="none" stroke="currentColor" stroke-width="2"/>
            <path d="M70,15 Q50,30 30,45 Q50,60 70,75" fill="none" stroke="currentColor" stroke-width="2"/>
          </svg>
          <div class="flex items-center gap-4 mb-4">
            <div style="width:52px;height:52px;border-radius:var(--r-xl);background:rgba(72,149,239,0.15);border:1px solid rgba(72,149,239,0.3);display:flex;align-items:center;justify-content:center;font-size:28px">🔍</div>
            <div>
              <div style="font-family:var(--font-display);font-weight:800;font-size:1.1rem;color:var(--clr-text-primary)">MegaDetector V6</div>
              <span class="badge badge-info">Stage 1 · Detection</span>
            </div>
          </div>
          <p style="font-size:0.875rem;color:var(--clr-text-secondary);line-height:1.7;margin-bottom:var(--sp-4)">MegaDetector is Microsoft AI for Earth's class-agnostic animal detector. Version 6 detects animals, humans, and vehicles with high recall. It processes each camera-trap image and produces bounding boxes with confidence scores, without attempting species identification.</p>
          <div class="flex gap-3 flex-wrap">
            <span class="badge badge-info">Class-Agnostic</span>
            <span class="badge badge-muted">Bounding Boxes</span>
            <span class="badge badge-muted">Microsoft AI4Earth</span>
            <span class="badge badge-muted">~1.2s per image</span>
          </div>
        </div>

        <div class="card p-6 card-elevated mb-4" style="border-color:rgba(82,183,136,0.3)">
          <div class="flex items-center gap-4 mb-4">
            <div style="width:52px;height:52px;border-radius:var(--r-xl);background:rgba(82,183,136,0.15);border:1px solid rgba(82,183,136,0.3);display:flex;align-items:center;justify-content:center;font-size:28px">🧠</div>
            <div>
              <div style="font-family:var(--font-display);font-weight:800;font-size:1.1rem;color:var(--clr-text-primary)">EfficientNetV2-S</div>
              <span class="badge badge-accent">Stage 2 · Classification</span>
            </div>
          </div>
          <p style="font-size:0.875rem;color:var(--clr-text-secondary);line-height:1.7;margin-bottom:var(--sp-4)">EfficientNetV2-S is fine-tuned on 5 target species using transfer learning. The model is trained with long-tail learning strategies to handle class imbalance inherent in wildlife data (rare species have fewer training images). It outputs a probability distribution over all five species classes.</p>
          <div class="flex gap-3 flex-wrap">
            <span class="badge badge-accent">5-Class Classifier</span>
            <span class="badge badge-muted">Fine-Tuned</span>
            <span class="badge badge-muted">Long-Tail Training</span>
            <span class="badge badge-muted">~0.38s per crop</span>
          </div>
        </div>

        <div class="card p-6 card-gold">
          <div class="flex items-center gap-4 mb-4">
            <div style="width:52px;height:52px;border-radius:var(--r-xl);background:rgba(212,168,83,0.15);border:1px solid rgba(212,168,83,0.3);display:flex;align-items:center;justify-content:center;font-size:28px">⭐</div>
            <div>
              <div style="font-family:var(--font-display);font-weight:800;font-size:1.1rem;color:var(--clr-text-primary)">Long-Tail Learning</div>
              <span class="badge badge-gold">Training Strategy</span>
            </div>
          </div>
          <p style="font-size:0.875rem;color:var(--clr-text-secondary);line-height:1.7;margin-bottom:var(--sp-4)">Wildlife datasets exhibit severe class imbalance — common species (Bengal Tiger) have many images while rare species (Indian Pangolin) have very few. Long-tail learning combines class-weighted loss, oversampling, and data augmentation to ensure the model learns effectively from rare species.</p>
          <div class="flex gap-3 flex-wrap">
            <span class="badge badge-gold">Class-Weighted Loss</span>
            <span class="badge badge-muted">Oversampling</span>
            <span class="badge badge-muted">Data Augmentation</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Decision flow -->
  <div class="card p-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Fork/branch watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
      <line x1="50" y1="10" x2="50" y2="40" stroke="currentColor" stroke-width="2"/>
      <line x1="50" y1="40" x2="20" y2="70" stroke="currentColor" stroke-width="2"/>
      <line x1="50" y1="40" x2="80" y2="70" stroke="currentColor" stroke-width="2"/>
      <circle cx="20" cy="80" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="80" cy="80" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
    <div class="section-title mb-5"><span class="title-icon">🔀</span> Decision Logic</div>
    <div class="flex gap-5 flex-wrap items-start">
      <div class="flex-1" style="min-width:200px;text-align:center;padding:var(--sp-5);background:var(--clr-success-dim);border:1px solid rgba(82,183,136,0.25);border-radius:var(--r-xl)">
        <div style="font-size:2rem;margin-bottom:var(--sp-3)">✅</div>
        <div style="font-weight:800;font-size:0.95rem;color:var(--clr-accent);margin-bottom:var(--sp-2)">Auto-Accepted</div>
        <div style="font-size:0.82rem;color:var(--clr-text-muted)">Confidence &gt; 85%<br>Common &amp; verified species<br>Auto-committed to DB</div>
      </div>
      <div style="display:flex;align-items:center;font-size:1.5rem;color:var(--clr-text-muted);padding-top:40px">⟷</div>
      <div style="flex:1;min-width:200px;text-align:center;padding:var(--sp-5);background:rgba(82,183,136,0.04);border:1px solid var(--clr-border);border-radius:var(--r-xl)">
        <div style="font-size:2rem;margin-bottom:var(--sp-3)">🧠</div>
        <div style="font-weight:800;font-size:0.95rem;color:var(--clr-text-primary);margin-bottom:var(--sp-2)">Threshold: 85%</div>
        <div style="font-size:0.82rem;color:var(--clr-text-muted)">High-accuracy boundary<br>Ranger quality control<br>Automatic dispatch</div>
      </div>
      <div style="display:flex;align-items:center;font-size:1.5rem;color:var(--clr-text-muted);padding-top:40px">⟷</div>
      <div style="flex:1;min-width:200px;text-align:center;padding:var(--sp-5);background:var(--clr-warn-dim);border:1px solid rgba(232,166,48,0.25);border-radius:var(--r-xl)">
        <div style="font-size:2rem;margin-bottom:var(--sp-3)">👁️</div>
        <div style="font-weight:800;font-size:0.95rem;color:var(--clr-warn);margin-bottom:var(--sp-2)">Human Review</div>
        <div style="font-size:0.82rem;color:var(--clr-text-muted)">Confidence &lt; 85%<br>Automatically routed<br>Expert ranger review</div>
      </div>
    </div>
  </div>
  `;
}

function initPipeline() { }

/* ══════════════════════════════════════════════════════════
   PAGE: MODEL PERFORMANCE
══════════════════════════════════════════════════════════ */
function performance() {
  const metrics = [
    { label: 'Accuracy', value: '92.4%', tag: 'Projected' },
    { label: 'Precision', value: '90.8%', tag: 'Projected' },
    { label: 'Recall', value: '91.2%', tag: 'Projected' },
    { label: 'Macro F1', value: '91.0%', tag: 'Projected' },
    { label: 'Inference Time', value: '1.62s', tag: 'Target' },
    { label: 'Review Time Saved', value: '~78%', tag: 'Projected' },
    { label: 'Rare-Class Recall', value: '83.5%', tag: 'Projected' },
    { label: 'AUC-ROC', value: '0.961', tag: 'Projected' },
  ];

  const robustness = [
    { icon: '🌙', name: 'Night / IR', status: 'Tested', tag: 'warn' },
    { icon: '💨', name: 'Motion Blur', status: 'Tested', tag: 'warn' },
    { icon: '🌿', name: 'Occlusion', status: 'Tested', tag: 'warn' },
    { icon: '🔬', name: 'Small Animal', status: 'TBD', tag: 'muted' },
    { icon: '🐾', name: 'Multi-Animal', status: 'Tested', tag: 'accent' },
    { icon: '🖼️', name: 'Empty Frame', status: 'Tested', tag: 'accent' },
    { icon: '❓', name: 'Low Confidence', status: 'Handled', tag: 'accent' },
  ];

  const cmLabels = ['Snow Leopard', 'Red Panda', 'Bengal Tiger', 'Blk Panther', 'Pangolin'];
  const cmMatrix = [
    [38, 0, 2, 1, 0],
    [0, 24, 0, 1, 0],
    [1, 0, 91, 2, 0],
    [2, 1, 1, 17, 0],
    [0, 0, 0, 0, 6],
  ];

  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Laurel/Medal silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,20 C35,25 25,35 25,50 C25,65 35,75 50,80 C65,75 75,65 75,50 C75,35 65,25 50,20 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M20,50 C15,40 15,30 25,25" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M80,50 C85,40 85,30 75,25" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="12" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
    <!-- Circuit lines in background -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <line x1="10" y1="20" x2="40" y2="20" stroke="currentColor" stroke-width="1"/>
      <line x1="40" y1="20" x2="40" y2="50" stroke="currentColor" stroke-width="1"/>
      <line x1="40" y1="50" x2="90" y2="50" stroke="currentColor" stroke-width="1"/>
      <line x1="10" y1="70" x2="60" y2="70" stroke="currentColor" stroke-width="1"/>
      <line x1="60" y1="70" x2="60" y2="90" stroke="currentColor" stroke-width="1"/>
      <circle cx="40" cy="50" r="3" fill="currentColor"/>
      <circle cx="60" cy="70" r="3" fill="currentColor"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>📈 Model Performance</h1>
    <p>Evaluation metrics, confusion matrix, and robustness analysis — values labeled as Projected or Target</p>
  </div>

  <!-- Important disclaimer -->
  <div style="background:rgba(212,168,83,0.1);border:1px solid rgba(212,168,83,0.3);border-radius:var(--r-lg);padding:var(--sp-4) var(--sp-5);margin-bottom:var(--sp-6);display:flex;gap:var(--sp-3);align-items:flex-start">
    <span style="font-size:1.2rem;flex-shrink:0">⚠️</span>
    <div>
      <div style="font-weight:700;font-size:0.875rem;color:var(--clr-gold);margin-bottom:2px">Values are Projected / Target</div>
      <div style="font-size:0.82rem;color:var(--clr-text-muted)">All metric values shown on this page are projected targets based on comparable published literature. Actual experimental results will replace these values once training and evaluation are complete.</div>
    </div>
  </div>

  <!-- Metric cards -->
  <div class="section-title mb-4" style="position:relative;z-index:1"><span class="title-icon">📊</span> Key Evaluation Metrics</div>
  <div class="metric-grid mb-8" style="position:relative;z-index:1">
    ${metrics.map(m => `
      <div class="card metric-card card-with-watermark">
        <!-- Shield watermark on each metric card -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <path d="M50,15 L80,25 L80,60 Q80,82 50,92 Q20,82 20,60 L20,25 Z" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="metric-label">${m.label}</div>
        <div class="metric-value">${m.value}</div>
        <span class="metric-tag ${m.tag.toLowerCase()}">${m.tag}</span>
      </div>
    `).join('')}
  </div>

  <!-- Baseline vs Proposed -->
  <div class="card p-6 mb-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Trophy watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
      <path d="M35,20 L65,20 L62,55 Q50,70 50,70 Q50,70 38,55 Z" fill="none" stroke="currentColor" stroke-width="2"/>
      <line x1="50" y1="70" x2="50" y2="82" stroke="currentColor" stroke-width="2"/>
      <line x1="35" y1="82" x2="65" y2="82" stroke="currentColor" stroke-width="2"/>
      <path d="M35,25 Q20,25 20,40 Q20,55 35,52" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M65,25 Q80,25 80,40 Q80,55 65,52" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
    <div class="section-title mb-2"><span class="title-icon">📊</span> Baseline vs Proposed System</div>
    <div class="section-subtitle mb-6">Performance comparison across key metrics (Projected)</div>
    <div class="chart-container" style="height:280px"><canvas id="perf-bar"></canvas></div>
    <div class="flex gap-5 justify-center mt-4 flex-wrap">
      <span style="font-size:0.78rem;color:var(--clr-text-muted);display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:2px;background:#4895ef;display:inline-block"></span>Baseline (Manual Review)</span>
      <span style="font-size:0.78rem;color:var(--clr-text-muted);display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:2px;background:#52b788;display:inline-block"></span>Proposed (WildAI Sentinel)</span>
    </div>
  </div>

  <!-- Confusion Matrix + Robustness -->
  <div class="grid-2 gap-6 mb-6" style="position:relative;z-index:1">
    <div class="card p-6 card-with-watermark">
      <!-- Grid/heatmap icon watermark -->
      <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-info)">
        <rect x="20" y="20" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <rect x="45" y="20" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <rect x="70" y="20" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <rect x="20" y="45" width="20" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <rect x="45" y="45" width="20" height="20" rx="2" fill="currentColor" opacity="0.3"/>
      </svg>
      <div class="section-title mb-2"><span class="title-icon">🔢</span> Confusion Matrix</div>
      <div class="section-subtitle mb-5">Projected · 5-class species classification</div>
      <div id="confusion-matrix"></div>
      <div style="font-size:0.72rem;color:var(--clr-text-muted);margin-top:var(--sp-4);text-align:center">Rows: Actual · Columns: Predicted · Green: Correct · Red: Misclassified</div>
    </div>
    <div class="card p-6">
      <div class="section-title mb-5"><span class="title-icon">🛡️</span> Robustness Scenarios</div>
      <div class="robustness-grid">
        ${robustness.map(r => `
          <div class="card robustness-card" style="padding:var(--sp-4)">
            <div class="robustness-icon">${r.icon}</div>
            <div class="robustness-name">${r.name}</div>
            <span class="badge badge-${r.tag} robustness-status">${r.status}</span>
          </div>
        `).join('')}
      </div>
    </div>
  </div>

  <!-- Per-species recall -->
  <div class="card p-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Target/arrow watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
      <circle cx="50" cy="50" r="35" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/>
    </svg>
    <div class="section-title mb-2"><span class="title-icon">🎯</span> Per-Species Recall (Projected)</div>
    <div class="section-subtitle mb-5">Recall improvement through long-tail learning strategies</div>
    ${SPECIES.map((s, i) => {
    const baseline = [72, 65, 88, 60, 45][i];
    const proposed = [88, 82, 93, 80, 74][i];
    return `
      <div class="mb-5">
        <div class="flex justify-between mb-2">
          <span style="font-size:0.85rem;font-weight:600;color:var(--clr-text-primary)">${s.emoji} ${s.name}</span>
          <div class="flex gap-3">
            <span style="font-size:0.75rem;color:var(--clr-text-muted)">Baseline: ${baseline}%</span>
            <span style="font-size:0.75rem;font-weight:700;color:${s.color}">Proposed: ${proposed}%</span>
            <span class="badge badge-accent" style="font-size:0.65rem">+${proposed - baseline}%</span>
          </div>
        </div>
        <div style="height:8px;background:rgba(255,255,255,0.04);border-radius:var(--r-full);margin-bottom:4px;overflow:hidden">
          <div style="height:100%;width:${baseline}%;background:#4895ef;border-radius:var(--r-full)"></div>
        </div>
        <div style="height:8px;background:rgba(255,255,255,0.04);border-radius:var(--r-full);overflow:hidden">
          <div style="height:100%;width:${proposed}%;background:${s.color};border-radius:var(--r-full)"></div>
        </div>
      </div>
      `;
  }).join('')}
  </div>
  `;
}

function initPerformance() {
  setTimeout(() => {
    Charts.drawBar('perf-bar',
      ['Accuracy', 'Precision', 'Recall', 'Macro F1', 'Rare Recall'],
      [68, 65, 67, 66, 45],
      ['#4895ef', '#4895ef', '#4895ef', '#4895ef', '#4895ef']
    );
    // Override to draw grouped bar (simplified as two separate overlapping draws)
    const canvas = document.getElementById('perf-bar');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const W = canvas.width / (window.devicePixelRatio || 1);
      const H = 280;
      const PAD = { top: 20, right: 20, bottom: 50, left: 50 };
      const chartW = W - PAD.left - PAD.right;
      const chartH = H - PAD.top - PAD.bottom;
      const labels = ['Accuracy', 'Precision', 'Recall', 'Macro F1', 'Rare Recall'];
      const baseline = [68, 65, 67, 66, 45];
      const proposed = [92, 91, 91, 91, 84];
      const max = 100;
      const groupW = chartW / labels.length;
      const bw = groupW * 0.35;

      // Draw proposed bars on top
      proposed.forEach((val, i) => {
        const x = PAD.left + i * groupW + groupW * 0.55 - bw / 2;
        const h = (val / max) * chartH;
        const y = PAD.top + chartH - h;
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, '#52b788');
        grad.addColorStop(1, 'rgba(82,183,136,0.3)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, h, 4);
        ctx.fill();
        ctx.fillStyle = '#e8f5e9';
        ctx.font = 'bold 10px Inter,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(val + '%', x + bw / 2, y - 4);
      });
    }

    Charts.renderCM('confusion-matrix',
      ['Snow Leopard', 'Red Panda', 'Bengal Tiger', 'Blk Panther', 'Pangolin'],
      [[39, 0, 1, 1, 0], [0, 28, 0, 1, 0], [1, 0, 93, 1, 0], [1, 1, 1, 18, 0], [0, 0, 0, 0, 9]]
    );
  }, 80);
}

/* ══════════════════════════════════════════════════════════
   PAGE: LONG-TAIL LEARNING
══════════════════════════════════════════════════════════ */
function longtail() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Scale / balance silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <line x1="50" y1="15" x2="50" y2="85" stroke="currentColor" stroke-width="2"/>
      <line x1="20" y1="35" x2="80" y2="35" stroke="currentColor" stroke-width="2"/>
      <path d="M20,35 Q10,50 20,65 Q30,50 20,35" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M80,35 Q90,55 80,70 Q70,55 80,35" fill="none" stroke="currentColor" stroke-width="1.5"/>
    </svg>
    <!-- Leaf growth spiral -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,90 Q30,70 35,50 Q40,30 55,20 Q70,35 60,55 Q52,75 50,90" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <line x1="50" y1="90" x2="48" y2="55" stroke="currentColor" stroke-width="1"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>📉 Long-Tail Learning</h1>
    <p>How class imbalance is addressed to improve recognition of rare wildlife species</p>
  </div>

  <!-- Problem statement -->
  <div class="card p-6 mb-6 card-with-watermark" style="border-color:rgba(212,168,83,0.3);position:relative;z-index:1">
    <!-- Pangolin scale watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
      <path d="M50,30 C38,30 28,40 28,55 C28,70 38,80 50,80 C62,80 72,70 72,55 C72,40 62,30 50,30 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M35,45 C35,38 42,34 50,34" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M40,58 C40,50 45,46 50,46" fill="none" stroke="currentColor" stroke-width="1.5"/>
    </svg>
    <div class="section-title mb-3"><span class="title-icon">⚠️</span> The Class Imbalance Problem</div>
    <p style="font-size:0.9rem;color:var(--clr-text-secondary);line-height:1.7;margin-bottom:var(--sp-4)">Wildlife camera-trap datasets exhibit severe long-tail distribution. Common species like Bengal Tiger appear frequently, while critically endangered species like Indian Pangolin appear in very few images. Standard training produces models that are biased toward common classes and perform poorly on rare species.</p>
  </div>

  <!-- Class distribution comparison -->
  <div class="lt-comparison mb-6">
    <div class="card lt-col" style="border-color:rgba(224,91,43,0.3);background:linear-gradient(135deg,rgba(224,91,43,0.06),var(--clr-surface))">
      <div class="lt-col-title text-danger">❌ Without Long-Tail Learning</div>
      <div class="chart-container" style="height:${SPECIES.length * (36 + 8) + 40}px"><canvas id="lt-before"></canvas></div>
      <div style="margin-top:var(--sp-4);padding:var(--sp-3);background:rgba(224,91,43,0.1);border-radius:var(--r-md)">
        <div style="font-size:0.78rem;color:var(--clr-danger);font-weight:700;margin-bottom:var(--sp-2)">⚠️ Baseline — Model Bias Detected</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐆 Bengal Tiger recall: <b style="color:var(--clr-danger)">94%</b></div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐾 Snow Leopard recall: <b style="color:var(--clr-danger)">89%</b></div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🦔 Pangolin recall: <b style="color:var(--clr-danger)">45%</b></div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐼 Red Panda recall: <b style="color:var(--clr-danger)">65%</b></div>
        </div>
        <div style="font-size:0.72rem;color:var(--clr-danger);margin-top:var(--sp-2);font-style:italic">Rare species badly underperform. Pangolin & Red Panda are frequently misclassified as common species.</div>
      </div>
    </div>
    <div class="card lt-col" style="border-color:rgba(82,183,136,0.3);background:linear-gradient(135deg,rgba(82,183,136,0.06),var(--clr-surface))">
      <div class="lt-col-title text-accent">✅ With Long-Tail Learning</div>
      <div class="chart-container" style="height:${SPECIES.length * (36 + 8) + 40}px"><canvas id="lt-after"></canvas></div>
      <div style="margin-top:var(--sp-4);padding:var(--sp-3);background:rgba(82,183,136,0.1);border-radius:var(--r-md)">
        <div style="font-size:0.78rem;color:var(--clr-accent);font-weight:700;margin-bottom:var(--sp-2)">✅ After Long-Tail Learning — Bias Resolved</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐆 Bengal Tiger recall: <b style="color:var(--clr-accent)">94%</b></div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐾 Snow Leopard recall: <b style="color:var(--clr-accent)">92%</b></div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🦔 Pangolin recall: <b style="color:var(--clr-accent)">84%</b> ↑+39%</div>
          <div style="font-size:0.72rem;color:var(--clr-text-muted)">🐼 Red Panda recall: <b style="color:var(--clr-accent)">82%</b> ↑+17%</div>
        </div>
        <div style="font-size:0.72rem;color:var(--clr-accent);margin-top:var(--sp-2);font-style:italic">Class-weighted loss + focal loss + oversampling resolved bias. All species now perform within acceptable range.</div>
      </div>
    </div>
  </div>

  <!-- Techniques -->
  <div class="section-title mb-5" style="position:relative;z-index:1"><span class="title-icon">🔧</span> Long-Tail Training Techniques</div>
  <div class="grid-3 mb-6" style="position:relative;z-index:1">
    ${[
      { icon: '⚖️', title: 'Class-Weighted Loss', desc: 'Higher loss weights are assigned to rare species classes. The model is penalized more for misclassifying a pangolin than a tiger, forcing it to learn rare-class features.', tag: 'Primary Strategy', color: '#52b788' },
      { icon: '🔄', title: 'Weighted Oversampling', desc: 'Rare species training samples are oversampled with repetition during each epoch. This increases the effective frequency of rare-class images during training.', tag: 'Data Strategy', color: '#4895ef' },
      { icon: '🎨', title: 'Data Augmentation', desc: 'Rare species images undergo aggressive augmentation: rotation, flipping, color jitter, cutout, and mosaic. This artificially expands the training set for rare classes.', tag: 'Augmentation', color: '#d4a853' },
      { icon: '📏', title: 'Logit Adjustment', desc: 'Post-hoc logit scaling during inference to correct for prior class frequency bias. Reduces overconfidence on common classes.', tag: 'Inference', color: '#9b59b6' },
      { icon: '🎯', title: 'Focal Loss', desc: 'Focuses training on hard-to-classify examples by down-weighting easy samples. Particularly effective for rare species that are also visually similar to common species.', tag: 'Loss Function', color: '#e05b2b' },
      { icon: '🏋️', title: 'Transfer Learning', desc: 'EfficientNetV2-S pre-trained on ImageNet provides strong feature representations that generalize well even with few training images per rare species.', tag: 'Architecture', color: '#52b788' },
    ].map(t => `
      <div class="card p-5 card-with-watermark" style="border-left:3px solid ${t.color}">
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:${t.color}">
          <path d="M50,20 C35,30 28,45 30,60 C32,75 42,85 50,85 C58,85 68,75 70,60 C72,45 65,30 50,20 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
        </svg>
        <div style="width:44px;height:44px;border-radius:var(--r-lg);background:${t.color}22;display:flex;align-items:center;justify-content:center;font-size:24px;margin-bottom:var(--sp-3)">${t.icon}</div>
        <div style="font-weight:800;font-size:0.9rem;color:var(--clr-text-primary);margin-bottom:var(--sp-2)">${t.title}</div>
        <p style="font-size:0.8rem;color:var(--clr-text-muted);line-height:1.6;margin-bottom:var(--sp-3)">${t.desc}</p>
        <span class="badge" style="background:${t.color}22;color:${t.color};border:1px solid ${t.color}33;font-size:0.65rem">${t.tag}</span>
      </div>
    `).join('')}
  </div>

  <!-- Recall improvement -->
  <div class="card p-6 card-with-watermark" style="position:relative;z-index:1">
    <!-- Rising arrow watermark -->
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
      <polyline points="15,80 40,50 60,62 85,25" fill="none" stroke="currentColor" stroke-width="2"/>
      <polygon points="85,25 75,35 90,38"/>
    </svg>
    <div class="section-title mb-2"><span class="title-icon">📈</span> Recall Improvement (Projected)</div>
    <div class="section-subtitle mb-6">Baseline (no long-tail) vs Proposed (with long-tail strategies)</div>
    <div class="chart-container" style="height:240px"><canvas id="lt-recall"></canvas></div>
  </div>
  `;
}

function initLongtail() {
  const rawCounts = [324, 142, 87, 61, 23];
  const balancedCounts = [180, 150, 130, 120, 100]; // after oversampling

  setTimeout(() => {
    Charts.drawHBar('lt-before',
      SPECIES.map(s => s.name),
      rawCounts,
      SPECIES.map(s => s.color)
    );
    Charts.drawHBar('lt-after',
      SPECIES.map(s => s.name),
      balancedCounts,
      SPECIES.map(s => s.color)
    );
    Charts.drawLine('lt-recall',
      SPECIES.map(s => s.name.split(' ')[0]),
      [
        { data: [89, 65, 94, 72, 45], color: '#e05b2b', label: 'Baseline (Biased)' },
        { data: [92, 82, 94, 80, 84], color: '#52b788', label: 'Proposed (Long-Tail)' },
      ]
    );
  }, 80);
}

/* ══════════════════════════════════════════════════════════
   PAGE: ALERTS
══════════════════════════════════════════════════════════ */
function alerts() {
  const typeConfig = {
    danger: { border: 'rgba(224,91,43,0.3)', dot: '#e05b2b', badge: 'badge-danger' },
    warn: { border: 'rgba(232,166,48,0.3)', dot: '#e8a630', badge: 'badge-warn' },
    info: { border: 'rgba(72,149,239,0.25)', dot: '#4895ef', badge: 'badge-info' },
    success: { border: 'rgba(82,183,136,0.25)', dot: '#52b788', badge: 'badge-accent' },
  };

  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Alert bell silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,15 C38,15 28,28 28,45 L25,70 L75,70 L72,45 C72,28 62,15 50,15 Z" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M42,70 Q42,82 50,82 Q58,82 58,70" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>
    <!-- Paw print watchful background -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="62" r="15"/>
      <circle cx="36" cy="42" r="7"/>
      <circle cx="64" cy="42" r="7"/>
      <circle cx="28" cy="58" r="6"/>
      <circle cx="72" cy="58" r="6"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>🔔 Alerts & Insights</h1>
    <p>Intelligent monitoring alerts, rare species flags, and system notifications</p>
  </div>

  <div class="grid-2 gap-6 mb-6" style="position:relative;z-index:1">
    <div>
      <!-- Filter -->
      <div class="flex gap-3 mb-5 flex-wrap">
        ${['All', 'Critical', 'Warnings', 'Info', 'System'].map((f, i) => `
          <button class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm">${f}</button>
        `).join('')}
      </div>

      <!-- Alert list -->
      ${ALERTS.map(a => {
    const cfg = typeConfig[a.type];
    return `
        <div class="alert-item" style="border-color:${cfg.border}">
          <div class="alert-dot" style="background:${cfg.dot}"></div>
          <div style="flex:1">
            <div class="flex justify-between items-start mb-1 gap-2 flex-wrap">
              <div style="font-size:0.875rem;font-weight:700;color:var(--clr-text-primary)">${a.icon} ${a.title}</div>
              <span class="alert-time">${a.time}</span>
            </div>
            <div style="font-size:0.78rem;color:var(--clr-text-muted);margin-bottom:var(--sp-2)">${a.desc}</div>
            <span class="badge ${cfg.badge}" style="font-size:0.65rem">${a.tag}</span>
          </div>
        </div>
        `;
  }).join('')}
    </div>

    <!-- Stats panel -->
    <div>
      <div class="card p-6 mb-5 card-with-watermark">
        <!-- Radar/Signal watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-warn)">
          <circle cx="50" cy="50" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="25" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 3"/>
          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 4"/>
        </svg>
        <div class="section-title mb-4"><span class="title-icon">📊</span> Alert Summary</div>
        ${[
      { label: 'Critical Alerts', count: 1, color: 'var(--clr-danger)', bg: 'var(--clr-danger-dim)' },
      { label: 'Warnings', count: 2, color: 'var(--clr-warn)', bg: 'var(--clr-warn-dim)' },
      { label: 'Informational', count: 2, color: 'var(--clr-info)', bg: 'var(--clr-info-dim)' },
      { label: 'System Notices', count: 2, color: 'var(--clr-accent)', bg: 'var(--clr-success-dim)' },
    ].map(s => `
          <div class="flex justify-between items-center mb-4">
            <span style="font-size:0.85rem;color:var(--clr-text-secondary)">${s.label}</span>
            <span style="background:${s.bg};color:${s.color};padding:3px 14px;border-radius:var(--r-full);font-size:0.8rem;font-weight:700">${s.count}</span>
          </div>
        `).join('')}
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <span style="font-size:0.85rem;font-weight:700;color:var(--clr-text-primary)">Total Active Alerts</span>
          <span style="font-size:1.2rem;font-weight:800;color:var(--clr-accent)">${ALERTS.length}</span>
        </div>
      </div>

      <div class="card p-6 mb-5 card-with-watermark">
        <!-- Lightbulb leaf watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
          <path d="M50,20 C37,20 28,30 28,43 C28,52 33,59 38,63 L38,72 L62,72 L62,63 C67,59 72,52 72,43 C72,30 63,20 50,20 Z" fill="none" stroke="currentColor" stroke-width="2"/>
          <line x1="42" y1="72" x2="58" y2="72" stroke="currentColor" stroke-width="2"/>
          <line x1="44" y1="78" x2="56" y2="78" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="section-title mb-4"><span class="title-icon">💡</span> Smart Insights</div>
        ${[
      { icon: '📈', text: 'Detection rate increased 12% vs last week' },
      { icon: '⭐', text: 'Pangolin sighting at CZ05 — 3rd this month' },
      { icon: '🌙', text: '67% of low-confidence alerts occur at night' },
      { icon: '📡', text: 'CZ01 is the most active zone this week' },
      { icon: '🔋', text: 'Camera CZ06 battery below 20%' },
    ].map(i => `
          <div style="display:flex;align-items:flex-start;gap:var(--sp-3);margin-bottom:var(--sp-4)">
            <span style="font-size:1.1rem;flex-shrink:0">${i.icon}</span>
            <span style="font-size:0.82rem;color:var(--clr-text-secondary)">${i.text}</span>
          </div>
        `).join('')}
      </div>

      <div class="card p-5 card-gold">
        <div class="section-title mb-3"><span class="title-icon">🚨</span> Rare Species Watchlist</div>
        ${SPECIES.filter(s => s.rarity !== 'common').map(s => `
          <div class="flex items-center gap-3 mb-3">
            <span style="font-size:1.3rem">${s.emoji}</span>
            <div style="flex:1">
              <div style="font-size:0.82rem;font-weight:700;color:var(--clr-text-primary)">${s.name}</div>
              <div style="font-size:0.7rem;color:var(--clr-text-muted)">${s.count} sightings · Monitoring active</div>
            </div>
            <span class="badge badge-${s.rarity === 'very-rare' ? 'danger' : 'warn'}" style="font-size:0.65rem">${s.rarity === 'very-rare' ? 'Critical' : 'Rare'}</span>
          </div>
        `).join('')}
      </div>
    </div>
  </div>
  `;
}

/* ══════════════════════════════════════════════════════════
   PAGE: REPORTS
══════════════════════════════════════════════════════════ */
function reports() {
  const reportTypes = [
    { icon: '📊', title: 'Monthly Detection Report', desc: 'Complete detection summary for the current month with species breakdown and trends', tag: 'Auto-Generated', color: 'var(--clr-accent)', bg: 'var(--clr-success-dim)' },
    { icon: '🦎', title: 'Species Distribution Report', desc: 'Detailed analysis of species distribution across all camera zones and time periods', tag: 'Analytics', color: 'var(--clr-info)', bg: 'var(--clr-info-dim)' },
    { icon: '⭐', title: 'Rare Species Sighting Log', desc: 'Comprehensive log of all rare and critically endangered species detections', tag: 'Conservation', color: 'var(--clr-gold)', bg: 'var(--clr-gold-dim)' },
    { icon: '👁️', title: 'Human Review Audit Log', desc: 'Complete history of all human review decisions with ranger annotations', tag: 'Audit', color: 'var(--clr-warn)', bg: 'var(--clr-warn-dim)' },
    { icon: '📡', title: 'Camera Zone Performance Report', desc: 'Per-zone detection statistics, uptime, and maintenance status', tag: 'Operations', color: 'var(--clr-accent)', bg: 'var(--clr-success-dim)' },
    { icon: '🤖', title: 'AI Model Evaluation Report', desc: 'Model performance metrics, confusion matrix, and confidence distribution analysis', tag: 'Technical', color: 'var(--clr-info)', bg: 'var(--clr-info-dim)' },
  ];

  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Scroll / document silhouette -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <rect x="25" y="15" width="50" height="70" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
      <line x1="35" y1="30" x2="65" y2="30" stroke="currentColor" stroke-width="1.5"/>
      <line x1="35" y1="42" x2="65" y2="42" stroke="currentColor" stroke-width="1.5"/>
      <line x1="35" y1="54" x2="55" y2="54" stroke="currentColor" stroke-width="1.5"/>
      <line x1="35" y1="66" x2="50" y2="66" stroke="currentColor" stroke-width="1.5"/>
    </svg>
    <!-- Quill pen silhouette -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <path d="M20,80 Q50,60 80,20" fill="none" stroke="currentColor" stroke-width="2"/>
      <path d="M80,20 Q65,35 55,50 Q45,65 35,75" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <line x1="20" y1="80" x2="28" y2="72" stroke="currentColor" stroke-width="2"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>📋 Reports</h1>
    <p>Generate and export wildlife monitoring reports for rangers, researchers, and conservation stakeholders</p>
  </div>

  <!-- Quick Export -->
  <div class="card p-6 mb-6 card-with-watermark" style="border-color:rgba(82,183,136,0.3);position:relative;z-index:1">
    <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
      <path d="M30,20 L70,20 L70,70 L50,85 L30,70 Z" fill="none" stroke="currentColor" stroke-width="2"/>
      <line x1="40" y1="35" x2="60" y2="35" stroke="currentColor" stroke-width="1.5"/>
      <line x1="40" y1="45" x2="60" y2="45" stroke="currentColor" stroke-width="1.5"/>
      <line x1="40" y1="55" x2="55" y2="55" stroke="currentColor" stroke-width="1.5"/>
    </svg>
    <div class="flex justify-between items-center flex-wrap gap-4">
      <div>
        <div class="section-title"><span class="title-icon">⬇️</span> Quick Export</div>
        <div class="text-sm text-muted mt-1">Generate a summary report for today's detections</div>
      </div>
      <div class="flex gap-3 flex-wrap">
        <button class="btn btn-primary" onclick="showToast('PDF report generated and downloaded ✅','success')">📄 Export PDF</button>
        <button class="btn btn-secondary" onclick="showToast('CSV data exported ✅','success')">📊 Export CSV</button>
        <button class="btn btn-secondary" onclick="showToast('JSON data exported ✅','success')">{ } Export JSON</button>
      </div>
    </div>
  </div>

  <!-- Date range -->
  <div class="card p-5 mb-6">
    <div class="flex gap-4 flex-wrap items-end">
      <div class="form-group" style="flex:1;min-width:160px;margin-bottom:0">
        <label class="form-label">From Date</label>
        <input type="date" class="form-input" value="2026-08-01">
      </div>
      <div class="form-group" style="flex:1;min-width:160px;margin-bottom:0">
        <label class="form-label">To Date</label>
        <input type="date" class="form-input" value="2026-08-30">
      </div>
      <div class="form-group" style="flex:1;min-width:160px;margin-bottom:0">
        <label class="form-label">Camera Zone</label>
        <select class="form-select">
          <option>All Zones</option>
          ${CAMERA_ZONES.map(z => `<option>${z.id} — ${z.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group" style="flex:1;min-width:160px;margin-bottom:0">
        <label class="form-label">Species</label>
        <select class="form-select">
          <option>All Species</option>
          ${SPECIES.map(s => `<option>${s.name}</option>`).join('')}
        </select>
      </div>
      <button class="btn btn-primary" onclick="showToast('Report generated for selected range ✅','success')">Generate Report</button>
    </div>
  </div>

  <!-- Report types -->
  <div class="section-title mb-5" style="position:relative;z-index:1"><span class="title-icon">📁</span> Available Reports</div>
  <div class="flex flex-col gap-3 mb-8" style="position:relative;z-index:1">
    ${reportTypes.map(r => `
      <div class="card report-card card-with-watermark" onclick="showToast('Generating: ${r.title} ✅','success')">
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:${r.color}">
          <path d="M25,15 L75,15 L75,85 L25,85 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
          <line x1="35" y1="32" x2="65" y2="32" stroke="currentColor" stroke-width="1.5"/>
          <line x1="35" y1="45" x2="65" y2="45" stroke="currentColor" stroke-width="1.5"/>
          <line x1="35" y1="58" x2="55" y2="58" stroke="currentColor" stroke-width="1.5"/>
        </svg>
        <div class="report-icon" style="background:${r.bg};color:${r.color}">${r.icon}</div>
        <div style="flex:1">
          <div style="font-weight:700;font-size:0.92rem;color:var(--clr-text-primary);margin-bottom:3px">${r.title}</div>
          <div style="font-size:0.78rem;color:var(--clr-text-muted)">${r.desc}</div>
        </div>
        <span class="badge badge-muted" style="flex-shrink:0">${r.tag}</span>
        <button class="btn btn-secondary btn-sm" style="flex-shrink:0">⬇️ Download</button>
      </div>
    `).join('')}
  </div>
  `;
}

/* ══════════════════════════════════════════════════════════
   PAGE: SETTINGS
══════════════════════════════════════════════════════════ */
function settings() {
  return `
  <!-- Floating Backdrop Watermarks -->
  <div class="backdrop-watermark-container">
    <!-- Gear-tree hybrid -->
    <svg class="floating-watermark-leaf" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="50" r="18" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="50" cy="50" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => {
    const r1 = 22, r2 = 30, rad = a * Math.PI / 180;
    const x1 = 50 + r1 * Math.cos(rad), y1 = 50 + r1 * Math.sin(rad);
    const x2 = 50 + r2 * Math.cos(rad), y2 = 50 + r2 * Math.sin(rad);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`;
  }).join('')}
    </svg>
    <!-- Ranger badge silhouette -->
    <svg class="floating-watermark-tree" viewBox="0 0 100 100" fill="currentColor">
      <path d="M50,12 L68,22 L80,40 L80,62 L68,78 L50,88 L32,78 L20,62 L20,40 L32,22 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" stroke-width="1.5"/>
    </svg>
  </div>

  <div class="page-header">
    <h1>⚙️ Settings</h1>
    <p>Configure system behaviour, detection thresholds, and notification preferences</p>
  </div>

  <div class="grid-2 gap-6" style="position:relative;z-index:1">
    <div>
      <!-- AI Detection Settings -->
      <div class="card p-6 mb-5 card-with-watermark">
        <!-- Gear watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-accent)">
          <circle cx="50" cy="50" r="18" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="settings-section-title">AI Detection Configuration</div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Confidence Threshold</strong>
            <span>Predictions below this value are sent for human review</span>
          </div>
          <div class="flex items-center gap-3">
            <input type="range" min="50" max="95" value="85" style="width:100px;accent-color:var(--clr-accent)" oninput="document.getElementById('thresh-val').textContent=this.value+'%'">
            <span id="thresh-val" style="font-weight:700;color:var(--clr-accent);min-width:40px">85%</span>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Auto-Accept High Confidence</strong>
            <span>Automatically accept predictions above threshold</span>
          </div>
          <label class="toggle"><input type="checkbox" checked><span class="toggle-slider"></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Flag Rare Species for Review</strong>
            <span>Always require human review for rare species detections</span>
          </div>
          <label class="toggle"><input type="checkbox" checked><span class="toggle-slider"></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Process Night/IR Images</strong>
            <span>Include infrared camera images in batch processing</span>
          </div>
          <label class="toggle"><input type="checkbox" checked><span class="toggle-slider"></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Multi-Animal Detection</strong>
            <span>Detect and classify multiple animals per frame</span>
          </div>
          <label class="toggle"><input type="checkbox" checked><span class="toggle-slider"></span></label>
        </div>
      </div>

      <!-- Camera Settings -->
      <div class="card p-6 card-with-watermark">
        <!-- Camera lens watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-info)">
          <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="18" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="8" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="settings-section-title">Camera Zone Settings</div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Sync Interval</strong>
            <span>How often to poll cameras for new images</span>
          </div>
          <select class="form-select" style="width:auto">
            <option>Every 15 minutes</option>
            <option selected>Every 30 minutes</option>
            <option>Every hour</option>
          </select>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Max Images per Batch</strong>
            <span>Maximum images processed per batch job</span>
          </div>
          <input type="number" class="form-input" value="500" style="width:100px">
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <strong>Low Battery Alert</strong>
            <span>Alert when camera battery falls below threshold</span>
          </div>
          <div class="flex items-center gap-3">
            <input type="range" min="5" max="30" value="20" style="width:80px;accent-color:var(--clr-accent)" oninput="document.getElementById('batt-val').textContent=this.value+'%'">
            <span id="batt-val" style="font-weight:700;color:var(--clr-warn);min-width:35px">20%</span>
          </div>
        </div>
      </div>
    </div>

    <div>
      <!-- Notification Settings -->
      <div class="card p-6 mb-5 card-with-watermark">
        <!-- Bell watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-warn)">
          <path d="M50,18 C38,18 28,30 28,46 L25,72 L75,72 L72,46 C72,30 62,18 50,18 Z" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M43,72 Q43,82 50,82 Q57,82 57,72" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div class="settings-section-title">Notifications & Alerts</div>
        ${[
      ['Rare Species Detected', 'Immediate alert for rare species sightings', true],
      ['Low Confidence Flags', 'Alert when predictions need review', true],
      ['Batch Processing Complete', 'Notify when bulk image batch finishes', true],
      ['Camera Offline Alert', 'Alert when a camera goes offline', true],
      ['Daily Summary Report', 'Daily digest at 07:00 local time', false],
      ['Weekly Analytics Report', 'Weekly performance overview', false],
    ].map(([title, desc, on]) => `
          <div class="setting-row">
            <div class="setting-label"><strong>${title}</strong><span>${desc}</span></div>
            <label class="toggle"><input type="checkbox" ${on ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
        `).join('')}
      </div>

      <!-- Ranger Profile -->
      <div class="card p-6 card-with-watermark">
        <!-- Ranger badge watermark -->
        <svg class="card-watermark" viewBox="0 0 100 100" fill="currentColor" style="color:var(--clr-gold)">
          <path d="M50,12 L68,22 L80,40 L80,62 L68,78 L50,88 L32,78 L20,62 L20,40 L32,22 Z" fill="none" stroke="currentColor" stroke-width="2"/>
          <circle cx="50" cy="50" r="14" fill="none" stroke="currentColor" stroke-width="2"/>
          <path d="M42,50 L47,56 L58,44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="settings-section-title">Ranger Profile</div>
        <div class="flex items-center gap-4 mb-5 p-4" style="background:rgba(82,183,136,0.06);border-radius:var(--r-lg);border:1px solid var(--clr-border)">
          <div style="width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg,var(--clr-forest-med),var(--clr-accent));display:flex;align-items:center;justify-content:center;font-size:1.4rem;font-weight:800;flex-shrink:0">AK</div>
          <div>
            <div style="font-weight:800;color:var(--clr-text-primary)">Ranger Arjun Kumar</div>
            <div style="font-size:0.78rem;color:var(--clr-text-muted)">Senior Wildlife Ranger · Badge #WR-042</div>
            <div style="font-size:0.78rem;color:var(--clr-text-muted)">Corbett National Park Division</div>
          </div>
        </div>
        <div class="grid-2 gap-4" style="grid-template-columns:1fr 1fr">
          <div class="form-group mb-0">
            <label class="form-label">Full Name</label>
            <input class="form-input" value="Arjun Kumar">
          </div>
          <div class="form-group mb-0">
            <label class="form-label">Badge Number</label>
            <input class="form-input" value="WR-042">
          </div>
          <div class="form-group mb-0">
            <label class="form-label">Division</label>
            <input class="form-input" value="Corbett NP">
          </div>
          <div class="form-group mb-0">
            <label class="form-label">Role</label>
            <select class="form-select">
              <option selected>Senior Ranger</option>
              <option>Forest Officer</option>
              <option>Administrator</option>
              <option>Researcher</option>
            </select>
          </div>
        </div>
        <div class="mt-4">
          <button class="btn btn-primary" onclick="showToast('Profile settings saved ✅','success')">Save Profile</button>
        </div>
      </div>
    </div>
  </div>
  `;
}

/* ── Build Sidebar HTML ──────────────────────────────────── */
function buildSidebar() {
  const navItems = [
    {
      group: 'Overview', items: [
        { page: 'dashboard', icon: '📊', label: 'Dashboard' },
        { page: 'alerts', icon: '🔔', label: 'Alerts', badge: ALERTS.filter(a => a.type === 'danger' || a.type === 'warn').length },
      ]
    },
    {
      group: 'Detection & Classification', items: [
        { page: 'detection', icon: '📷', label: 'Detection' },
        { page: 'species', icon: '🦎', label: 'Species Analytics' },
        { page: 'review', icon: '👁️', label: 'Human Review', badge: State.reviewItems.filter(r => r.status === 'pending').length },
      ]
    },
    {
      group: 'Operations', items: [
        { page: 'cameras', icon: '📡', label: 'Camera Zones' },
        { page: 'reports', icon: '📋', label: 'Reports' },
      ]
    },
    {
      group: 'AI & Research', items: [
        { page: 'pipeline', icon: '🤖', label: 'AI Pipeline' },
        { page: 'performance', icon: '📈', label: 'Model Performance' },
        { page: 'longtail', icon: '📉', label: 'Long-Tail Learning' },
      ]
    },
    {
      group: 'System', items: [
        { page: 'settings', icon: '⚙️', label: 'Settings' },
      ]
    },
  ];

  let html = `
  <!-- Logo -->
  <div class="sidebar-logo">
    <div class="sidebar-logo-icon">🌿</div>
    <div class="sidebar-logo-text">
      <strong>WildAI Sentinel</strong>
      <span>Conservation Platform</span>
    </div>
  </div>
  <!-- Nav -->
  <nav class="sidebar-nav">
  `;

  navItems.forEach(group => {
    html += `<div class="sidebar-section-label">${group.group}</div>`;
    group.items.forEach(item => {
      html += `
      <div class="nav-item ${item.page === State.currentPage ? 'active' : ''}" data-page="${item.page}" onclick="navigate('${item.page}')" data-tooltip="${item.label}">
        <span class="nav-icon">${item.icon}</span>
        <span class="nav-label">${item.label}</span>
        ${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}
      </div>`;
    });
  });

  html += `
  </nav>
  <!-- User -->
  <div class="sidebar-user">
    <div class="sidebar-user-avatar">AK</div>
    <div class="sidebar-user-info">
      <strong>Arjun Kumar</strong>
      <span>Senior Ranger · WR-042</span>
    </div>
  </div>`;

  return html;
}

/* ── Bootstrap App ───────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.getElementById('sidebar');
  const topbar = document.getElementById('topbar');

  // Build sidebar
  sidebar.innerHTML = buildSidebar();

  // Topbar toggle
  document.getElementById('sidebar-toggle').addEventListener('click', toggleSidebar);

  // Mobile overlay
  document.getElementById('sidebar-overlay').addEventListener('click', toggleMobileSidebar);

  // Init first page
  updateTopbar(State.currentPage);
  renderPage(State.currentPage);

  // Handle resize
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768 && State.mobileSidebarOpen) {
      State.mobileSidebarOpen = false;
      sidebar.classList.remove('mobile-open');
      document.getElementById('sidebar-overlay').classList.remove('active');
    }
  });

  // Clean up camera stream on tab close or page reload
  window.addEventListener('beforeunload', () => {
    if (typeof stopCameraStream === 'function') stopCameraStream();
  });
});

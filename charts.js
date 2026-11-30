/* ============================================================
   WildAI Sentinel — Chart Library
   Canvas-based charts: Bar, Donut, Line, ConfDial, CM
   ============================================================ */

const Charts = (() => {

  /* ── Palette ─────────────────────────────────────────── */
  const COLORS = {
    snowLeopard:  '#4895ef',
    redPanda:     '#e05b2b',
    bengalTiger:  '#d4a853',
    blackPanther: '#9b59b6',
    pangolin:     '#52b788',
    accent:       '#52b788',
    gold:         '#d4a853',
    danger:       '#e05b2b',
    warn:         '#e8a630',
    info:         '#4895ef',
    muted:        '#6b9478',
  };

  const SPECIES_COLORS = [
    COLORS.snowLeopard,
    COLORS.redPanda,
    COLORS.bengalTiger,
    COLORS.blackPanther,
    COLORS.pangolin,
  ];

  const hexToRgba = (hex, a) => {
    const r = parseInt(hex.slice(1,3),16);
    const g = parseInt(hex.slice(3,5),16);
    const b = parseInt(hex.slice(5,7),16);
    return `rgba(${r},${g},${b},${a})`;
  };

  /* ── DPI helper ──────────────────────────────────────── */
  const setupHiDPI = (canvas, w, h) => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width  = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return ctx;
  };

  /* ── Bar Chart ───────────────────────────────────────── */
  const drawBar = (canvasId, labels, values, colors) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const container = canvas.parentElement;
    const W = container.clientWidth || 500;
    const H = 260;
    const ctx = setupHiDPI(canvas, W, H);
    const PAD = { top: 20, right: 20, bottom: 50, left: 50 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    const max = Math.max(...values) * 1.15;
    const barW = (chartW / values.length) * 0.6;
    const gap  = (chartW / values.length) * 0.4;

    // Grid lines
    const ticks = 5;
    ctx.textAlign = 'right';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = '#6b9478';
    for (let i = 0; i <= ticks; i++) {
      const val = Math.round((max / ticks) * i);
      const y = PAD.top + chartH - (chartH * i / ticks);
      ctx.fillText(val, PAD.left - 8, y + 4);
      ctx.strokeStyle = 'rgba(82,183,136,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + chartW, y);
      ctx.stroke();
    }

    // Bars
    values.forEach((val, i) => {
      const x = PAD.left + i * (barW + gap) + gap / 2;
      const h = (val / max) * chartH;
      const y = PAD.top + chartH - h;
      const color = (colors && colors[i]) ? colors[i] : SPECIES_COLORS[i % SPECIES_COLORS.length];

      // Bar gradient
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, color);
      grad.addColorStop(1, hexToRgba(color, 0.3));
      ctx.fillStyle = grad;

      const radius = Math.min(6, h * 0.1);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + barW - radius, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
      ctx.lineTo(x + barW, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
      ctx.fill();

      // Value label on bar
      ctx.fillStyle = '#e8f5e9';
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px Inter, sans-serif';
      if (h > 18) ctx.fillText(val, x + barW / 2, y - 6);

      // X labels
      ctx.fillStyle = '#a8c5b0';
      ctx.font = '11px Inter, sans-serif';
      const shortLabel = labels[i] ? labels[i].split(' ')[0] : '';
      ctx.fillText(shortLabel, x + barW / 2, PAD.top + chartH + 18);

      // Second line
      if (labels[i] && labels[i].includes(' ')) {
        const rest = labels[i].split(' ').slice(1).join(' ');
        ctx.fillText(rest, x + barW / 2, PAD.top + chartH + 30);
      }
    });
  };

  /* ── Donut Chart ─────────────────────────────────────── */
  const drawDonut = (canvasId, labels, values, colors) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const SIZE = 220;
    const ctx = setupHiDPI(canvas, SIZE, SIZE);
    const cx = SIZE / 2, cy = SIZE / 2;
    const outerR = 90, innerR = 54;
    const total = values.reduce((a, b) => a + b, 0);
    let start = -Math.PI / 2;

    ctx.clearRect(0, 0, SIZE, SIZE);

    values.forEach((val, i) => {
      const slice = (val / total) * 2 * Math.PI;
      const color = (colors && colors[i]) ? colors[i] : SPECIES_COLORS[i % SPECIES_COLORS.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // Separator
      ctx.strokeStyle = '#0a1a0f';
      ctx.lineWidth = 2;
      ctx.stroke();

      start += slice;
    });

    // Inner hole
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#0d2116';
    ctx.fill();

    // Center text
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px Outfit, Inter, sans-serif';
    ctx.fillStyle = '#e8f5e9';
    ctx.fillText(total.toLocaleString(), cx, cy + 2);
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = '#6b9478';
    ctx.fillText('Detections', cx, cy + 18);
  };

  /* ── Line Chart ──────────────────────────────────────── */
  const drawLine = (canvasId, labels, datasets) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const container = canvas.parentElement;
    const W = container.clientWidth || 500;
    const H = 220;
    const ctx = setupHiDPI(canvas, W, H);
    const PAD = { top: 20, right: 20, bottom: 40, left: 44 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;

    ctx.clearRect(0, 0, W, H);

    const allVals = datasets.flatMap(d => d.data);
    const max = Math.max(...allVals) * 1.15;
    const n = labels.length;

    // Grid
    const ticks = 4;
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = '#6b9478';
    for (let i = 0; i <= ticks; i++) {
      const v = Math.round((max / ticks) * i);
      const y = PAD.top + chartH - (chartH * i / ticks);
      ctx.textAlign = 'right';
      ctx.fillText(v, PAD.left - 6, y + 3);
      ctx.strokeStyle = 'rgba(82,183,136,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + chartW, y);
      ctx.stroke();
    }

    // X labels
    ctx.textAlign = 'center';
    labels.forEach((l, i) => {
      const x = PAD.left + (i / (n - 1)) * chartW;
      ctx.fillStyle = '#6b9478';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(l, x, H - 8);
    });

    // Lines
    datasets.forEach((ds, di) => {
      const color = ds.color || SPECIES_COLORS[di % SPECIES_COLORS.length];
      const pts = ds.data.map((v, i) => ({
        x: PAD.left + (i / (n - 1)) * chartW,
        y: PAD.top + chartH - (v / max) * chartH,
      }));

      // Fill
      const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
      grad.addColorStop(0, hexToRgba(color, 0.2));
      grad.addColorStop(1, hexToRgba(color, 0));

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const mx = (pts[i-1].x + pts[i].x) / 2;
        ctx.bezierCurveTo(mx, pts[i-1].y, mx, pts[i].y, pts[i].x, pts[i].y);
      }
      ctx.lineTo(pts[pts.length-1].x, PAD.top + chartH);
      ctx.lineTo(pts[0].x, PAD.top + chartH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Line
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const mx = (pts[i-1].x + pts[i].x) / 2;
        ctx.bezierCurveTo(mx, pts[i-1].y, mx, pts[i].y, pts[i].x, pts[i].y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Dots
      pts.forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#0a1a0f';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });
  };

  /* ── Confidence Dial ─────────────────────────────────── */
  const drawDial = (canvasId, pct, color) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const SIZE = 120;
    const ctx = setupHiDPI(canvas, SIZE, SIZE);
    const cx = SIZE / 2, cy = SIZE / 2, R = 46;
    const startAngle = Math.PI * 0.75;
    const totalArc  = Math.PI * 1.5;
    const endAngle  = startAngle + totalArc * (pct / 100);
    const clr = color || (pct >= 75 ? '#52b788' : pct >= 50 ? '#d4a853' : '#e05b2b');

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Track
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAngle, startAngle + totalArc);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Fill
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAngle, endAngle);
    ctx.strokeStyle = clr;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glow effect
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAngle, endAngle);
    ctx.strokeStyle = hexToRgba(clr, 0.2);
    ctx.lineWidth = 18;
    ctx.stroke();
  };

  /* ── Horizontal Bar (Long-tail) ──────────────────────── */
  const drawHBar = (canvasId, labels, values, colors) => {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const container = canvas.parentElement;
    const W = container.clientWidth || 500;
    const rowH = 36, pad = 20, labelW = 160, rightPad = 60;
    const H = labels.length * (rowH + 8) + pad * 2;
    const ctx = setupHiDPI(canvas, W, H);
    const chartW = W - labelW - rightPad - pad;
    const max = Math.max(...values);

    ctx.clearRect(0, 0, W, H);

    labels.forEach((label, i) => {
      const y = pad + i * (rowH + 8);
      const barLen = (values[i] / max) * chartW;
      const color = (colors && colors[i]) ? colors[i] : SPECIES_COLORS[i % SPECIES_COLORS.length];

      // Label
      ctx.textAlign = 'right';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillStyle = '#a8c5b0';
      ctx.fillText(label, labelW, y + rowH / 2 + 4);

      // Track
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.beginPath();
      ctx.roundRect(labelW + pad, y, chartW, rowH, 4);
      ctx.fill();

      // Fill
      const grad = ctx.createLinearGradient(labelW + pad, 0, labelW + pad + barLen, 0);
      grad.addColorStop(0, hexToRgba(color, 0.9));
      grad.addColorStop(1, hexToRgba(color, 0.5));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(labelW + pad, y, Math.max(barLen, 4), rowH, 4);
      ctx.fill();

      // Value
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillStyle = '#e8f5e9';
      ctx.fillText(values[i].toLocaleString(), labelW + pad + barLen + 8, y + rowH / 2 + 4);
    });
  };

  /* ── Confusion Matrix (HTML-based) ──────────────────── */
  const renderCM = (containerId, labels, matrix) => {
    const el = document.getElementById(containerId);
    if (!el) return;
    const max = Math.max(...matrix.flat());
    const speciesShort = labels.map(l => l.split(' ')[0]);

    let html = '<div class="cm-wrap"><table class="cm-table">';
    // Header row
    html += '<tr><td style="width:80px"></td>';
    speciesShort.forEach(s => {
      html += `<td><div class="cm-header" title="${s}">${s}</div></td>`;
    });
    html += '</tr>';

    matrix.forEach((row, ri) => {
      html += `<tr><td class="cm-header" title="${labels[ri]}">${speciesShort[ri]}</td>`;
      row.forEach((val, ci) => {
        const isDiag = ri === ci;
        const intensity = val / max;
        const bg = isDiag
          ? `rgba(82,183,136,${0.2 + intensity * 0.7})`
          : val > 0
          ? `rgba(224,91,43,${0.1 + intensity * 0.6})`
          : 'rgba(255,255,255,0.03)';
        const textClr = intensity > 0.5 ? '#e8f5e9' : '#a8c5b0';
        html += `<td><div class="cm-cell" style="background:${bg};color:${textClr};width:72px;height:50px">${val}</div></td>`;
      });
      html += '</tr>';
    });

    html += '</table></div>';
    el.innerHTML = html;
  };

  return { drawBar, drawDonut, drawLine, drawDial, drawHBar, renderCM, COLORS, SPECIES_COLORS };
})();

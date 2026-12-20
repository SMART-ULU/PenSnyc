// PenSync v9 — Android / planşet / brauzer lövhəsi
'use strict';
(() => {
  const VERSION = '9.9.1';
  // GitHub Actions yığım zamanı bu yeri reponun adı ilə əvəz edir (owner/repo)
  const UPDATE_REPO = '__PENSYNC_REPO__';
  // Play Store yığımında CI bu yeri 'play' ilə əvəz edir: GitHub yeniləmə yoxlaması sönür, "Qiymətləndir" görünür
  const STORE = '__PENSYNC_STORE__';
  const IS_PLAY = STORE === 'play';
  const APP_ID = 'az.pensync.app';
  // Rəylər bu ünvana gəlir (boşdursa düymə xəbərdarlıq göstərir)
  const FEEDBACK_EMAIL = 'lbagirov83@gmail.com';
  // İstəyə görə: Google Form linki (boşdursa "Təklif forması" düyməsi gizlənir)
  const FEEDBACK_FORM = '';
  const T = window.T || (s => s);
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const cap = window.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const Plug = (cap && cap.Plugins) || {};

  // Lisenziya: 90 günlük sınaq bitəndə premium funksiyalar açar istəyir (license.js).
  // gate(fn) — sınaq/lisenziya varsa fn işləyir, yoxsa lisenziya paneli açılır.
  const LIC = window.LICENSE || { allowed: () => true, lock() { } };
  const gate = (fn, label) => (...a) => LIC.allowed() ? fn(...a) : LIC.lock(label);

  const PALETTE = ['#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#00C7BE', '#007AFF', '#5856D6', '#AF52DE', '#FF2D55', '#8B5A2B', '#111111', '#FFFFFF',
    '#FF8A80', '#FFD180', '#FFF59D', '#B9F6CA', '#A7FFEB', '#82B1FF', '#B388FF', '#F8BBD0', '#D7CCC8', '#8E8E93', '#3A3A3C', '#1E3A5F'];
  const SUBJECTS = [
    ['Riyaziyyat', ['√', '∛', 'π', '∞', '∑', '∏', '∫', '∆', '∠', '⊥', '∥', '≈', '≠', '≡', '≤', '≥', '±', '×', '÷', '°', '∈', '∉', '⊂', '∪', '∩', '∅', 'ℕ', 'ℤ', 'ℚ', 'ℝ', 'α', 'β', 'γ', 'θ', 'φ', 'x²', 'x³', '½', '⅓', '¼', '⇒', '⇔', '∀', '∃', 'log', 'lim', 'sin', 'cos', 'tg', 'ctg']],
    ['Fizika', ['Ω', 'μ', 'λ', 'ρ', 'ω', 'Δ', 'Φ', 'Ψ', 'η', 'τ', 'ν', 'ε', 'σ', '→', '↑', '↓', '←', '⇌', '℃', 'K', 'Å', 'ħ', '∝', 'F⃗', 'v⃗', 'a⃗', 'm/s', 'm/s²', 'N', 'J', 'W', 'Pa', 'Hz', 'V', 'A']],
    ['Kimya', ['→', '⇌', '↑', '↓', 'Δ', 'H₂O', 'CO₂', 'O₂', 'H₂', 'N₂', 'H₂SO₄', 'HCl', 'HNO₃', 'NaOH', 'NaCl', 'CaCO₃', 'NH₃', 'CH₄', 'C₂H₅OH', '⁺', '⁻', '²⁺', '³⁺', '²⁻', '₂', '₃', '₄', '(aq)', '(s)', '(g)', '(l)']],
    ['İnformatika', ['∧', '∨', '¬', '⊕', '⇒', '⇔', '0', '1', '{ }', '[ ]', '( )', '&&', '||', '!=', '==', '<=', '>=', ':=', '←', '→', '✓', '✗', 'if', 'else', 'for', 'while', 'print()', 'input()']],
  ];
  const BGS = [['white', '⬜ Ağ'], ['black', '⬛ Qara'], ['chalk', '🟩 Yaşıl'], ['grid', '▦ Dama'], ['lined', '☰ Xətli'], ['dots', '⠿ Nöqtəli'], ['mm', '📐 Millimetrik'], ['iso', '🔷 İzometrik'], ['staff', '🎼 Nota'], ['hand', '✍️ Xəttatlıq']];

  // ------------------------------------------------------------------ ayarlar
  const loadJSON = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } };
  const S = Object.assign({ collapsed: false, color: '#FF3B30', size: 4, eraserSize: 24, bgScale: 1, angles: true, penOnly: false, snap: true, online: true, mic: true, bottom: false, large: false, strip: false, showSize: true, brush: 'pen', opacity: 1, quickColors: ['#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5856D6'], bgQuickColors: ['#FFFFFF', '#111111', '#0B2545', '#0B3D2E', '#3A2E12', '#1E1E1E'], recent: [], hold: true, recognize: false, gridSnap: true, lang: 'az', lastUpdateCheck: 0, toolbarHidden: [], toolbarOrder: [] }, loadJSON('pensync.settings'));
  const saveSettings = () => { try { localStorage.setItem('pensync.settings', JSON.stringify(S)); } catch (_) { } };

  // ------------------------------------------------------------------ model
  // Qayda: lövhədəki obyektlər DƏYİŞDİRİLMİR, həmişə yenisi ilə əvəzlənir — ona görə geri al çox ucuzdur.
  let nextId = 1;
  const newPage = (bg = 'white') => ({ bg, items: [], undo: [], redo: [] });
  let pages = [newPage()];
  let pi = 0;
  const page = () => pages[pi];

  let tool = 'pen', pendingShape = null, pendingIcon = null, eraseWhole = false, eraseArea = false;
  let flyEdit = null;      // {kind:'pen'|'bg', i} — flyout-da hansı rəng yuvası redaktə olunur
  let faceMode = false;   // 3D üzü lövhədə toxunub rəngləmə rejimi
  let lasso = null; // sahə pozanı: dünya koordinatlarında nöqtələr
  let selection = new Set();
  const view = { s: 1, x: 0, y: 0 };

  // ------------------------------------------------------------------ kətanlar
  const board = $('#board');
  const ctx = board.getContext('2d');
  const cache = document.createElement('canvas');
  const cctx = cache.getContext('2d');
  let dpr = 1, W = 0, H = 0, cacheDirty = true, rafPending = false;

  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    for (const c of [board, cache]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    cacheDirty = true;
    if (cover.mode) drawCover();
    render();
  }

  const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.s, y: (sy - view.y) / view.s });
  const toScreen = (wx, wy) => ({ x: wx * view.s + view.x, y: wy * view.s + view.y });

  // ------------------------------------------------------------------ çəkmə
  // bg rəngdən xətt/nöqtə rəngi (açıq fonda tünd, tünd fonda açıq)
  function lineColorFor(hex, alpha) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    let lum = 1;
    if (m) { const n = parseInt(m[1], 16); lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
    return lum < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(40,90,140,${alpha})`;
  }
  function drawBackground(c, bg, w, h, v, bgColor) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const k = c.canvas.width / w; // piksel/CSS
    c.scale(k, k);
    const scale = S.bgScale || 1;
    if (drawTemplateBg(c, bg, w, h, v, scale)) {
      if (bgColor) { c.globalCompositeOperation = 'multiply'; c.fillStyle = bgColor; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
      c.restore(); return;
    }
    const colors = { white: '#ffffff', black: '#181818', chalk: '#1E3A2F', grid: '#ffffff', lined: '#ffffff', dots: '#ffffff' };
    const fill = bgColor || colors[bg] || '#ffffff';
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
    if (bg === 'grid' || bg === 'lined' || bg === 'dots') {
      const step = (bg === 'lined' ? 32 : 25) * scale * v.s;
      if (step > 4) {
        const ox = ((v.x % step) + step) % step, oy = ((v.y % step) + step) % step;
        if (bg === 'dots') {
          c.fillStyle = bgColor ? lineColorFor(fill, 0.55) : '#9AA5B1';
          for (let x = ox; x < w; x += step) for (let y = oy; y < h; y += step) { c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); }
        } else {
          c.strokeStyle = bgColor ? lineColorFor(fill, 0.45) : (bg === 'grid' ? '#BFDBF5' : '#9CC9F0'); c.lineWidth = bg === 'grid' ? 0.8 : 1;
          c.beginPath();
          for (let y = oy; y < h; y += step) { c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); }
          if (bg === 'grid') for (let x = ox; x < w; x += step) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); }
          c.stroke();
        }
      }
    }
    c.restore();
  }

  const widthAt = (size, p) => size * Math.max(0.25, Math.min(1.8, 0.35 + 1.3 * p));

  function strokePath(c, p) {
    const n = p.length / 3;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    if (n === 2) { c.lineTo(p[3], p[4]); return; }
    for (let i = 1; i < n - 1; i++) {
      const mx = (p[i * 3] + p[(i + 1) * 3]) / 2, my = (p[i * 3 + 1] + p[(i + 1) * 3 + 1]) / 2;
      c.quadraticCurveTo(p[i * 3], p[i * 3 + 1], mx, my);
    }
    c.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1]);
  }

  function drawStroke(c, it) {
    const p = it.pts, n = p.length / 3;
    if (n === 0) return;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = it.color; c.fillStyle = it.color;
    c.globalAlpha = it.opacity ?? 1;
    if (it.tool !== 'marker' && it.brush && it.brush !== 'pen' && drawBrushStroke(c, it)) { c.restore(); return; }
    if (it.tool === 'marker') {
      c.globalAlpha *= 0.35;
      c.lineWidth = it.size * 4;
      if (n === 1) { c.beginPath(); c.arc(p[0], p[1], it.size * 2, 0, 7); c.fill(); }
      else { strokePath(c, p); c.stroke(); }
    } else if (n === 1) {
      c.beginPath(); c.arc(p[0], p[1], widthAt(it.size, p[2]) / 2, 0, 7); c.fill();
    } else {
      let constant = true;
      for (let i = 1; i < n; i++) if (Math.abs(p[i * 3 + 2] - p[2]) > 0.02) { constant = false; break; }
      if (constant) { c.lineWidth = widthAt(it.size, p[2]); strokePath(c, p); c.stroke(); }
      else {
        // Təzyiqə görə dəyişən qalınlıq: hər hissə ayrıca
        let px = p[0], py = p[1];
        for (let i = 1; i < n; i++) {
          const x = p[i * 3], y = p[i * 3 + 1];
          const nx = i < n - 1 ? (x + p[(i + 1) * 3]) / 2 : x, ny = i < n - 1 ? (y + p[(i + 1) * 3 + 1]) / 2 : y;
          c.lineWidth = widthAt(it.size, p[i * 3 + 2]);
          c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(x, y, nx, ny); c.stroke();
          px = nx; py = ny;
        }
      }
    }
    c.restore();
  }

  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const measureCtx = document.createElement('canvas').getContext('2d');

  function noteLines(it) {
    measureCtx.font = `${it.size}px ${FONT}`;
    const maxW = (it.w || 220) - 20, out = [];
    for (const para of String(it.text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (measureCtx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }

  function textBox(it) {
    if (it.note) {
      const lines = noteLines(it);
      return { x: it.x, y: it.y, w: it.w || 220, h: Math.max(it.h || 130, lines.length * it.size * 1.3 + 20) };
    }
    measureCtx.font = `600 ${it.size}px ${FONT}`;
    const lines = String(it.text).split('\n');
    const w = Math.max(10, ...lines.map(l => measureCtx.measureText(l).width));
    return { x: it.x, y: it.y, w: w + 4, h: lines.length * it.size * 1.25 + 4 };
  }

  function drawText(c, it) {
    c.save();
    c.textBaseline = 'top';
    if (it.note) {
      const b = textBox(it);
      c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
      c.fillStyle = '#FFF49C'; roundRect(c, b.x, b.y, b.w, b.h, 4); c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = '#E0C23C'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#111'; c.font = `${it.size}px ${FONT}`;
      noteLines(it).forEach((l, i) => c.fillText(l, b.x + 10, b.y + 10 + i * it.size * 1.3));
    } else {
      c.fillStyle = it.color; c.font = `600 ${it.size}px ${FONT}`;
      String(it.text).split('\n').forEach((l, i) => c.fillText(l, it.x + 2, it.y + 2 + i * it.size * 1.25));
    }
    c.restore();
  }

  const imgCache = new Map();
  function getImage(src) {
    let im = imgCache.get(src);
    if (!im) {
      im = new Image();
      im.onload = () => { cacheDirty = true; render(); thumbCache = new WeakMap(); scheduleThumb(); };
      im.src = src;
      imgCache.set(src, im);
    }
    return im;
  }

  function drawItem(c, it) {
    switch (it.type) {
      case 'stroke': drawStroke(c, it); break;
      case 'shape': if (it.kind === 'Funksiya qrafiki') drawGraph(c, it); else drawShape(c, it, S.angles); break;
      case 'text': drawText(c, it); break;
      case 'image': {
        const im = getImage(it.src);
        if (im.complete && im.naturalWidth) c.drawImage(im, it.x, it.y, it.w, it.h);
        else { c.save(); c.strokeStyle = '#999'; c.setLineDash([6, 4]); c.strokeRect(it.x, it.y, it.w, it.h); c.restore(); }
        break;
      }
    }
  }

  function renderPageTo(c, pg, w, h, v, scale) {
    drawBackground(c, pg.bg, w, h, v, pg.bgColor);
    c.save();
    c.setTransform(scale * v.s, 0, 0, scale * v.s, scale * v.x, scale * v.y);
    for (const it of pg.items) drawItem(c, it);
    c.restore();
  }

  // Canlı (hələ bitməmiş) obyektlər: çəkilən xətt, fiqur önizləməsi
  let live = null;         // {type:'stroke'|'shape', ...}
  let boxRect = null;      // seçim / əl yazısı çərçivəsi (dünya koordinatları)
  let eraserAt = null;     // ekran nöqtəsi
  let hoverAt = null;      // qələmin / siçanın yeri (göstərici halqa üçün)

  function drawLive(c, scale) {
    if (!live) return;
    c.save();
    c.setTransform(scale * view.s, 0, 0, scale * view.s, scale * view.x, scale * view.y);
    drawItem(c, live);
    c.restore();
  }

  function render() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(frame);
  }

  function frame() {
    rafPending = false;
    if (cacheDirty) {
      renderPageTo(cctx, page(), W, H, view, dpr);
      cacheDirty = false;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache, 0, 0);
    drawLive(ctx, dpr);
    drawOverlays();
    if (rec) recordFrame();
    positionSelbar();
  }

  function drawOverlays() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (boxRect) {
      const a = toScreen(boxRect.x, boxRect.y);
      ctx.strokeStyle = tool === 'ocr' ? '#00E676' : '#1E90FF';
      ctx.fillStyle = tool === 'ocr' ? 'rgba(0,255,127,.12)' : 'rgba(30,144,255,.10)';
      ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.fillRect(a.x, a.y, boxRect.w * view.s, boxRect.h * view.s);
      ctx.strokeRect(a.x, a.y, boxRect.w * view.s, boxRect.h * view.s);
      ctx.setLineDash([]);
    }
    const sb = selectionBounds();
    if (sb) {
      const a = toScreen(sb.x, sb.y), w = sb.w * view.s, h = sb.h * view.s;
      ctx.strokeStyle = '#1E90FF'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.strokeRect(a.x - 4, a.y - 4, w + 8, h + 8);
      ctx.setLineDash([]);
      const hs = handles(sb);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1E90FF'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hs.resize.x, hs.resize.y, 9, 0, 7); ctx.fill(); ctx.stroke();
      if (hs.move) {
        ctx.strokeStyle = '#1E90FF'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x + w / 2, a.y - 4); ctx.lineTo(hs.move.x, hs.move.y); ctx.stroke();
        ctx.fillStyle = '#1E90FF'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(hs.move.x, hs.move.y, 14, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✛', hs.move.x, hs.move.y + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
    }
    if (lasers.length) {
      const now = performance.now();
      lasers = lasers.filter(l => now - l.t < 1500);
      ctx.save();
      ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.x, dpr * view.y);
      for (const l of lasers) { ctx.globalAlpha = 1 - (now - l.t) / 1500; drawItem(ctx, l.item); }
      ctx.restore();
      if (lasers.length) render();
    }
    if (lasso && lasso.length >= 4) {
      ctx.save();
      ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.x, dpr * view.y);
      ctx.beginPath(); ctx.moveTo(lasso[0], lasso[1]);
      for (let i = 2; i < lasso.length; i += 2) ctx.lineTo(lasso[i], lasso[i + 1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,59,48,0.12)'; ctx.fill();
      ctx.setLineDash([6 / view.s, 4 / view.s]); ctx.lineWidth = 2 / view.s; ctx.strokeStyle = '#FF3B30'; ctx.stroke();
      ctx.restore();
    }
    if (hoverAt && (tool === 'pen' || tool === 'marker') && !cover.mode) {
      // Qələmin yeri: rəngli halqa (fırçanın real qalınlığında) + mərkəz nöqtəsi
      const r = Math.max(3, (tool === 'marker' ? S.size * 2 : widthAt(S.size, 0.5) / 2 * (S.brush === 'brush' ? 2.4 : 1)) * view.s);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(hoverAt.x, hoverAt.y, r + 2, 0, 7); ctx.stroke();
      ctx.strokeStyle = S.color;
      ctx.beginPath(); ctx.arc(hoverAt.x, hoverAt.y, r + 0.5, 0, 7); ctx.stroke();
      ctx.fillStyle = S.color; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(hoverAt.x, hoverAt.y, 1.6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (eraserAt && tool === 'eraser') {
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(eraserAt.x, eraserAt.y, eraserRadius(), 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ həndəsə
  function itemBounds(it) {
    switch (it.type) {
      case 'stroke': {
        const p = it.pts; let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        for (let i = 0; i < p.length; i += 3) { if (p[i] < x1) x1 = p[i]; if (p[i] > x2) x2 = p[i]; if (p[i + 1] < y1) y1 = p[i + 1]; if (p[i + 1] > y2) y2 = p[i + 1]; }
        const pad = (it.tool === 'marker' ? it.size * 2 : it.size) / 2 + 1;
        return { x: x1 - pad, y: y1 - pad, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 };
      }
      case 'text': return textBox(it);
      default: return { x: it.x, y: it.y, w: it.w, h: it.h };
    }
  }

  const union = (a, b) => {
    if (!a) return b;
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  };
  const intersects = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  function distToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }

  function hitItem(it, x, y, tol) {
    const b = itemBounds(it);
    if (it.type === 'stroke') {
      if (x < b.x - tol || x > b.x + b.w + tol || y < b.y - tol || y > b.y + b.h + tol) return false;
      const p = it.pts, r = (it.tool === 'marker' ? it.size * 2 : it.size / 2) + tol;
      if (p.length === 3) return Math.hypot(x - p[0], y - p[1]) <= r;
      for (let i = 3; i < p.length; i += 3) if (distToSeg(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) <= r) return true;
      return false;
    }
    if (it.type === 'shape') {
      // nöqtəni fiqurun öz (fırlanmamış) koordinatlarına çevir
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2, a = -(it.rot || 0) * Math.PI / 180;
      const lx = Math.cos(a) * (x - cx) - Math.sin(a) * (y - cy) + it.w / 2;
      const ly = Math.sin(a) * (x - cx) + Math.cos(a) * (y - cy) + it.h / 2;
      if (isLineLike(it.kind)) {
        const ax = it.flipX ? it.w : 0, ay = it.flipY ? it.h : 0;
        return distToSeg(lx, ly, ax, ay, it.w - ax, it.h - ay) <= it.size / 2 + tol + 4;
      }
      return lx >= -tol && ly >= -tol && lx <= it.w + tol && ly <= it.h + tol;
    }
    return x >= b.x - tol && y >= b.y - tol && x <= b.x + b.w + tol && y <= b.y + b.h + tol;
  }

  function topItemAt(x, y, tol) {
    const items = page().items;
    for (let i = items.length - 1; i >= 0; i--) if (hitItem(items[i], x, y, tol)) return items[i];
    return null;
  }

  function translateItem(it, dx, dy) {
    if (it.type === 'stroke') {
      const p = it.pts.slice();
      for (let i = 0; i < p.length; i += 3) { p[i] += dx; p[i + 1] += dy; }
      return { ...it, pts: p };
    }
    return { ...it, x: it.x + dx, y: it.y + dy };
  }

  function scaleItem(it, ox, oy, sx, sy) {
    const X = v => ox + (v - ox) * sx, Y = v => oy + (v - oy) * sy;
    switch (it.type) {
      case 'stroke': {
        const p = it.pts.slice();
        for (let i = 0; i < p.length; i += 3) { p[i] = X(p[i]); p[i + 1] = Y(p[i + 1]); }
        return { ...it, pts: p };
      }
      case 'text':
        if (it.note) return { ...it, x: X(it.x), y: Y(it.y), w: Math.max(80, (it.w || 220) * sx), h: Math.max(60, (it.h || 130) * sy) };
        return { ...it, x: X(it.x), y: Y(it.y), size: Math.max(8, Math.min(240, it.size * Math.sqrt(sx * sy))) };
      default:
        return { ...it, x: X(it.x), y: Y(it.y), w: Math.max(4, it.w * sx), h: Math.max(2, it.h * sy) };
    }
  }

  // ------------------------------------------------------------------ geri al
  const snapshot = () => ({ items: page().items, bg: page().bg, bgColor: page().bgColor });
  function restoreSnap(p, s) { p.items = s.items; p.bg = s.bg; if (s.bgColor) p.bgColor = s.bgColor; else delete p.bgColor; cacheDirty = true; }

  function pushUndo(snap) {
    const p = page();
    if (snap.items === p.items && snap.bg === p.bg && snap.bgColor === p.bgColor) return;
    p.undo.push(snap);
    if (p.undo.length > 150) p.undo.shift();
    p.redo = [];
  }

  let keepCache = false;
  function changed() {
    if (!keepCache) cacheDirty = true;
    keepCache = false;
    updateUI();
    scheduleAutosave();
    scheduleThumb();
    render();
  }

  /** Yeni obyekti sona əlavə edir. Bütün səhifəni yenidən çəkmir — yalnız yeni obyekti (səhifə böyüdükcə sürət düşmür). */
  function appendItem(it) {
    setItems([...page().items, it]);
    if (!cacheDirty) {
      cctx.save();
      cctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.x, dpr * view.y);
      drawItem(cctx, it);
      cctx.restore();
      keepCache = true;
    }
  }

  function setItems(items) { page().items = items; }

  function mutate(fn) {
    const snap = snapshot();
    fn();
    pushUndo(snap);
    changed();
  }

  function undo() {
    const p = page();
    if (!p.undo.length) return;
    p.redo.push(snapshot());
    const s = p.undo.pop();
    restoreSnap(p, s);
    selection.clear();
    changed();
  }

  function redo() {
    const p = page();
    if (!p.redo.length) return;
    p.undo.push(snapshot());
    const s = p.redo.pop();
    restoreSnap(p, s);
    selection.clear();
    changed();
  }

  const selectedItems = () => page().items.filter(it => selection.has(it.id));

  function selectionBounds() {
    if (tool !== 'select' || selection.size === 0) return null;
    let b = null;
    for (const it of selectedItems()) b = union(b, itemBounds(it));
    return b;
  }

  function handles(b) {
    const a = toScreen(b.x, b.y), w = b.w * view.s, h = b.h * view.s;
    const one = selection.size === 1 ? selectedItems()[0] : null;
    return {
      resize: { x: a.x + w + 4, y: a.y + h + 4 },
      // Köçürmə tutacağı: fiqurun üstündə ✚ — fırlatma gövdəni dartmaqla olduğu üçün köçürmə buradan
      move: one && one.type === 'shape' ? { x: a.x + w / 2, y: a.y - 34 } : null
    };
  }

  // ------------------------------------------------------------------ pozan
  const eraserRadius = () => Math.max(6, S.eraserSize || 24);

  /** Seyrək nöqtələrin arasını doldurur ki, pozan xəttin ortasından da kəsə bilsin. */
  function resample(p, step) {
    const out = [p[0], p[1], p[2]];
    for (let i = 3; i < p.length; i += 3) {
      const ax = p[i - 3], ay = p[i - 2], ap = p[i - 1], bx = p[i], by = p[i + 1], bp = p[i + 2];
      const n = Math.floor(Math.hypot(bx - ax, by - ay) / step);
      for (let k = 1; k < n; k++) { const t = k / n; out.push(ax + (bx - ax) * t, ay + (by - ay) * t, ap + (bp - ap) * t); }
      out.push(bx, by, bp);
    }
    return out;
  }

  function eraseAt(sx, sy) {
    const w = toWorld(sx, sy), r = eraserRadius() / view.s;
    const items = page().items;
    let out = null;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let replacement = [it];
      if (it.type === 'stroke') {
        if (!hitItem(it, w.x, w.y, r)) { if (out) out.push(it); continue; }
        if (eraseWhole) replacement = [];
        else {
          // Nöqtəvi pozan: xətti pozulan yerdən hissələrə bölür
          replacement = [];
          let run = [];
          const p = resample(it.pts, Math.max(1.5, r / 3));
          for (let j = 0; j < p.length; j += 3) {
            if (Math.hypot(p[j] - w.x, p[j + 1] - w.y) <= r + it.size / 2) {
              if (run.length >= 6) replacement.push({ ...it, id: nextId++, pts: run });
              run = [];
            } else run.push(p[j], p[j + 1], p[j + 2]);
          }
          if (run.length >= 6) replacement.push({ ...it, id: nextId++, pts: run });
          // Seqment arasından keçəndə (nöqtələr uzaqdırsa) bütöv sil
          if (replacement.length === 1 && replacement[0].pts.length === p.length) replacement = [];
        }
      } else {
        if (!hitItem(it, w.x, w.y, r)) { if (out) out.push(it); continue; }
        if (it.type === 'text' && it.note && !eraseWhole) { if (out) out.push(it); continue; }
        replacement = [];
      }
      if (!out) out = items.slice(0, i);
      out.push(...replacement);
    }
    if (out) { setItems(out); cacheDirty = true; }
  }

  // ------------------------------------------------------------------ xətkeş
  const ruler = { x: 0, y: 0, angle: 0, visible: false, placed: false, w: 640, h: 78 };
  const rulerEl = $('#ruler');

  function layoutRuler() {
    rulerEl.hidden = !ruler.visible;
    rulerEl.style.transform = `translate(${ruler.x}px, ${ruler.y}px) rotate(${ruler.angle}deg)`;
    $('#ruler-angle').textContent = `${ruler.angle}°`;
    $('#btn-ruler').classList.toggle('active', ruler.visible);
  }

  function drawRulerTicks() {
    const c = $('#ruler-ticks'), k = Math.min(3, window.devicePixelRatio || 1);
    c.width = ruler.w * k; c.height = ruler.h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const cm = 96 / 2.54;
    g.strokeStyle = '#000'; g.fillStyle = '#000'; g.font = '10px system-ui'; g.textAlign = 'center';
    for (let mm = 0, x = 10; x <= ruler.w - 10; mm++, x += cm / 10) {
      const len = mm % 10 === 0 ? 20 : mm % 5 === 0 ? 13 : 8;
      g.lineWidth = mm % 10 === 0 ? 1.3 : 0.8;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, len); g.stroke();
      if (mm % 10 === 0) g.fillText(String(mm / 10), x, 31);
    }
  }

  function rulerEdges() {
    const cx = ruler.x + ruler.w / 2, cy = ruler.y + ruler.h / 2, a = ruler.angle * Math.PI / 180;
    const R = (lx, ly) => ({ x: cx + lx * Math.cos(a) - ly * Math.sin(a), y: cy + lx * Math.sin(a) + ly * Math.cos(a) });
    const hw = ruler.w / 2, hh = ruler.h / 2;
    return [[R(-hw, -hh), R(hw, -hh)], [R(-hw, hh), R(hw, hh)]];
  }

  /** Xətkeşin kənarından başlayan xətti düz kənara yapışdırır (ekran koordinatlarında hesablanır). */
  function snapToRuler(it) {
    if (!ruler.visible || !S.snap || it.pts.length < 6) return it;
    const p = it.pts, s0 = toScreen(p[0], p[1]);
    for (const [A, B] of rulerEdges()) {
      let ux = B.x - A.x, uy = B.y - A.y; const len = Math.hypot(ux, uy); ux /= len; uy /= len;
      const nx = -uy, ny = ux;
      const sd = (s0.x - A.x) * nx + (s0.y - A.y) * ny, t0 = (s0.x - A.x) * ux + (s0.y - A.y) * uy;
      if (Math.abs(sd) > 30 || t0 < -15 || t0 > len + 15) continue;
      let tmin = Infinity, tmax = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const s = toScreen(p[i], p[i + 1]);
        const t = (s.x - A.x) * ux + (s.y - A.y) * uy;
        tmin = Math.min(tmin, t); tmax = Math.max(tmax, t);
      }
      if (tmax - tmin < 4) return it;
      const off = Math.sign(sd || 1) * ((it.tool === 'marker' ? it.size * 2 : it.size / 2) * view.s + 1);
      const a = toWorld(A.x + ux * tmin + nx * off, A.y + uy * tmin + ny * off);
      const b = toWorld(A.x + ux * tmax + nx * off, A.y + uy * tmax + ny * off);
      return { ...it, pts: [a.x, a.y, 0.5, b.x, b.y, 0.5] };
    }
    return it;
  }

  // ------------------------------------------------------------------ toxunuş / qələm
  const pointers = new Map();
  let action = null;     // {kind:'draw'|'erase'|'move'|'resize'|'spin'|'box'|'shape'|'pan'|'pinch', ...}
  let actionSnap = null;

  function touchCount() { let n = 0; for (const p of pointers.values()) if (p.type === 'touch') n++; return n; }

  function cancelAction() {
    if (!action) return;
    if (actionSnap) restoreSnap(page(), actionSnap);
    live = null; boxRect = null; action = null; actionSnap = null;
    cacheDirty = true; render();
  }

  function startPinch() {
    const pts = [...pointers.values()].filter(p => p.type === 'touch').slice(0, 2);
    if (pts.length < 2) return;
    const cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
    action = { kind: 'pinch', d0: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1, s0: view.s, w0: toWorld(cx, cy) };
  }

  board.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch (_) { }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    closeSheets(['sheet-color', 'sheet-symbols', 'sheet-menu', 'sheet-shapes']);

    if (e.pointerType === 'touch' && touchCount() >= 2) {
      // İki barmaq: böyüt / sürüşdür. Yeni başlamış xətti ləğv et.
      if (action && action.kind !== 'pinch') {
        if (action.kind === 'draw' && live && live.pts.length > 36) finishAction(); else cancelAction();
      }
      startPinch();
      return;
    }
    if (action) return;

    const touchPan = e.pointerType === 'touch' && S.penOnly;
    if (touchPan || e.button === 1 || e.button === 2) {
      action = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, id: e.pointerId };
      return;
    }
    if (e.button > 0) return;
    const w = toWorld(e.clientX, e.clientY);
    const pressure = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
    actionSnap = snapshot();

    switch (tool) {
      case 'pen': case 'marker':
        live = { type: 'stroke', id: nextId++, tool, color: S.color, size: S.size, pts: [w.x, w.y, pressure] };
        if (tool === 'pen' && S.brush !== 'pen') live.brush = S.brush;
        if (S.opacity < 1) live.opacity = S.opacity;
        action = { kind: 'draw', id: e.pointerId, pen: e.pointerType === 'pen', laser: tool === 'pen' && S.brush === 'laser', lastMove: performance.now(), sx: e.clientX, sy: e.clientY };
        armHold();
        break;
      case 'eyedrop': {
        const px = cctx.getImageData(Math.round(e.clientX * dpr), Math.round(e.clientY * dpr), 1, 1).data;
        const hex = '#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
        setTool(eyedropReturn || 'pen');
        setColor(hex);
        toast('Rəng götürüldü: ' + hex);
        actionSnap = null;
        $('#btn-eyedrop').classList.remove('active');
        break;
      }
      case 'eraser':
        if (eraseArea) { lasso = [w.x, w.y]; action = { kind: 'lasso', id: e.pointerId }; break; }
        action = { kind: 'erase', id: e.pointerId };
        eraserAt = { x: e.clientX, y: e.clientY };
        eraseAt(e.clientX, e.clientY);
        break;
      case 'select': {
        const sb = selectionBounds();
        if (sb) {
          const hs = handles(sb);
          if (Math.hypot(e.clientX - hs.resize.x, e.clientY - hs.resize.y) < 22) {
            action = { kind: 'resize', id: e.pointerId, b: sb, orig: selectedItems() };
            break;
          }
          if (hs.move && Math.hypot(e.clientX - hs.move.x, e.clientY - hs.move.y) < 26) {
            action = { kind: 'move', id: e.pointerId, start: w, orig: selectedItems(), moved: false, tapped: null };
            break;
          }
        }
        if (faceMode) {
          const fs = selectedShape();
          if (fs && is3D(fs.kind)) {
            const fid = faceHitAt(fs, w.x, w.y);
            if (fid) { mutate(() => setItems(page().items.map(it => it.id === fs.id ? colorFace(it, fid) : it))); break; }
          }
        }
        const hit = topItemAt(w.x, w.y, 8 / view.s);
        if (hit) {
          if (!selection.has(hit.id)) { selection = new Set([hit.id]); }
          const sel = selectedItems(), one = sel.length === 1 ? sel[0] : null;
          if (one && one.type === 'shape') {
            // Gövdəni dartmaq = fırlatma (3D: sağa/sola/yuxarı/aşağı; 2D: müstəvidə dönmə)
            action = { kind: 'spin', id: e.pointerId, item: one, sx: e.clientX, sy: e.clientY, yaw0: one.yaw || 0, pitch0: one.pitch || 0, rot0: one.rot || 0, is3: is3D(one.kind), moved: false, tapped: hit };
          } else {
            action = { kind: 'move', id: e.pointerId, start: w, orig: sel, moved: false, tapped: hit };
          }
        } else {
          selection.clear();
          action = { kind: 'box', id: e.pointerId, start: w };
          boxRect = { x: w.x, y: w.y, w: 0, h: 0 };
        }
        updateUI();
        break;
      }
      case 'text': case 'note': {
        const hit = topItemAt(w.x, w.y, 6 / view.s);
        if (hit && hit.type === 'text') editText(hit);
        else openTextDialog(tool === 'note', null, w);
        actionSnap = null;
        break;
      }
      case 'shape': {
        const g = gridSnap(w);
        w.x = g.x; w.y = g.y;
        live = { type: 'shape', id: nextId++, kind: pendingShape, x: w.x, y: w.y, w: 1, h: 1, depth: 70, rot: 0, skew: 0, color: S.color, size: S.size, flipX: false, flipY: false, fill: false };
        if (pendingShape === 'Saat siferblatı') live.time = '10:10';
        if (pendingShape === 'İkon') {
          live.icon = pendingIcon;
          const lq = ICON_BY_ID[pendingIcon] && ICON_BY_ID[pendingIcon].liquid;
          if (lq) { live.liqLevel = lq.level != null ? lq.level : 0.5; live.liqColor = lq.color; }
        }
        action = { kind: 'shape', id: e.pointerId, start: w };
        break;
      }
      case 'ocr':
        action = { kind: 'box', id: e.pointerId, start: w };
        boxRect = { x: w.x, y: w.y, w: 0, h: 0 };
        break;
    }
    render();
  }, { passive: false });

  board.addEventListener('pointermove', e => {
    const pt = pointers.get(e.pointerId);
    if (pt) { pt.x = e.clientX; pt.y = e.clientY; }
    if (tool === 'eraser' && e.pointerType !== 'touch') { eraserAt = { x: e.clientX, y: e.clientY }; if (!action) render(); }
    if ((tool === 'pen' || tool === 'marker') && (e.pointerType !== 'touch' || (action && action.kind === 'draw'))) {
      hoverAt = { x: e.clientX, y: e.clientY };
      if (!action) render();
    }
    if (!action) return;

    if (action.kind === 'pinch') {
      const pts = [...pointers.values()].filter(p => p.type === 'touch').slice(0, 2);
      if (pts.length < 2) return;
      const cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      view.s = Math.max(0.25, Math.min(6, action.s0 * d / action.d0));
      view.x = cx - action.w0.x * view.s; view.y = cy - action.w0.y * view.s;
      cacheDirty = true; updateZoomChip(); render();
      return;
    }
    if (e.pointerId !== action.id) return;
    const w = toWorld(e.clientX, e.clientY);

    switch (action.kind) {
      case 'pan':
        view.x = action.vx + (e.clientX - action.sx); view.y = action.vy + (e.clientY - action.sy);
        cacheDirty = true; updateZoomChip();
        break;
      case 'draw': {
        hoverAt = { x: e.clientX, y: e.clientY };
        if (action.straight) {
          // Düz xətt rejimi: son nöqtə barmağı izləyir, bucaq 15°-yə yapışır
          const a0 = { x: live.pts[0], y: live.pts[1] };
          let b0 = snapAngle(a0, gridSnap(w));
          live.pts = [a0.x, a0.y, 0.5, b0.x, b0.y, 0.5];
          break;
        }
        if (Math.hypot(e.clientX - action.sx, e.clientY - action.sy) > 4) { action.sx = e.clientX; action.sy = e.clientY; armHold(); }
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const ev of (evs.length ? evs : [e])) {
          const q = toWorld(ev.clientX, ev.clientY);
          const p = live.pts, lx = p[p.length - 3], ly = p[p.length - 2];
          if (Math.hypot(q.x - lx, q.y - ly) * view.s < 1.2) continue;
          p.push(q.x, q.y, action.pen ? (ev.pressure || 0.5) : 0.5);
        }
        break;
      }
      case 'lasso':
        lasso.push(w.x, w.y);
        break;
      case 'erase':
        eraserAt = { x: e.clientX, y: e.clientY };
        eraseAt(e.clientX, e.clientY);
        break;
      case 'move': {
        const dx = w.x - action.start.x, dy = w.y - action.start.y;
        if (Math.hypot(dx, dy) * view.s > 3) action.moved = true;
        const moved = new Map(action.orig.map(it => [it.id, translateItem(it, dx, dy)]));
        setItems(actionSnap.items.map(it => moved.get(it.id) || it));
        cacheDirty = true;
        break;
      }
      case 'resize': {
        const b = action.b;
        const nw = Math.max(10, w.x - b.x), nh = Math.max(10, w.y - b.y);
        let sx = nw / Math.max(1, b.w), sy = nh / Math.max(1, b.h);
        const one = action.orig.length === 1 ? action.orig[0] : null;
        if (one && (one.type === 'image' || (one.type === 'text' && !one.note)) || e.shiftKey) { const k = Math.max(sx, sy); sx = sy = k; }
        const scaled = new Map(action.orig.map(it => [it.id, scaleItem(it, b.x, b.y, sx, sy)]));
        setItems(actionSnap.items.map(it => scaled.get(it.id) || it));
        cacheDirty = true;
        break;
      }
      case 'spin': {
        // Gövdəni dartmaqla fırlatma. 3D: sağa-sola=yaw, yuxarı-aşağı=pitch (360°). 2D: üfüqi dart=müstəvidə dönmə.
        const dx = e.clientX - action.sx, dy = e.clientY - action.sy;
        if (Math.hypot(dx, dy) > 2) action.moved = true;
        const snap = a => { a = Math.round(a); const m = ((a % 15) + 15) % 15; return (m < 2 || m > 13) ? Math.round(a / 15) * 15 : a; };
        const it = action.item;
        if (action.is3) {
          const yaw = norm180(snap(action.yaw0 + dx * 0.6));
          const pitch = norm180(snap(action.pitch0 + dy * 0.6));
          setItems(actionSnap.items.map(x => x.id === it.id ? { ...x, yaw, pitch } : x));
        } else {
          const rot = norm180(snap(action.rot0 + (dx + dy) * 0.6));
          setItems(actionSnap.items.map(x => x.id === it.id ? { ...x, rot } : x));
        }
        cacheDirty = true;
        break;
      }
      case 'box': {
        const s = action.start;
        boxRect = { x: Math.min(s.x, w.x), y: Math.min(s.y, w.y), w: Math.abs(w.x - s.x), h: Math.abs(w.y - s.y) };
        break;
      }
      case 'shape': {
        const s = action.start;
        const g = gridSnap(w); w.x = g.x; w.y = g.y;
        let ww = Math.abs(w.x - s.x), hh = Math.abs(w.y - s.y);
        if (e.shiftKey && !isLineLike(live.kind)) ww = hh = Math.max(ww, hh);
        live = { ...live, x: Math.min(s.x, w.x), y: Math.min(s.y, w.y), w: Math.max(1, ww), h: Math.max(1, hh),
          flipX: w.x < s.x, flipY: w.y < s.y, depth: is3D(live.kind) ? Math.max(15, Math.round(ww * 0.35)) : live.depth };
        break;
      }
    }
    render();
  });

  // ---- Qələmi saxla → düz xətt
  let holdTimer = null;
  function armHold() {
    clearTimeout(holdTimer);
    if (!S.hold) return;
    holdTimer = setTimeout(() => {
      if (!action || action.kind !== 'draw' || action.straight || !live || action.laser) return;
      const p = live.pts;
      const a = { x: p[0], y: p[1] }, b = { x: p[p.length - 3], y: p[p.length - 2] };
      if (Math.hypot(b.x - a.x, b.y - a.y) * view.s < 30) return;
      // Yalnız təxminən düz çəkilibsə (dairə və s. çəkərkən dayananda pozulmasın)
      let maxDev = 0;
      for (let i = 0; i < p.length; i += 3) maxDev = Math.max(maxDev, distToSeg(p[i], p[i + 1], a.x, a.y, b.x, b.y));
      if (maxDev > Math.max(14 / view.s, 0.18 * Math.hypot(b.x - a.x, b.y - a.y))) return;
      action.straight = true;
      const ga = gridSnap(a), gb = snapAngle(ga, gridSnap(b));
      live.pts = [ga.x, ga.y, 0.5, gb.x, gb.y, 0.5];
      if (navigator.vibrate) navigator.vibrate(15);
      render();
    }, 550);
  }

  // ---- Şəbəkəyə yapışma
  function gridStep() {
    const bg = page().bg, sc = S.bgScale || 1;
    if (!S.gridSnap) return 0;
    if (bg === 'grid' || bg === 'dots') return 25 * sc;
    if (bg === 'mm') return 96 / 25.4 * 5 * sc;
    if (bg === 'iso') return 28 * sc;
    return 0;
  }
  function gridSnap(pt) {
    const st = gridStep();
    if (!st) return pt;
    return { x: Math.round(pt.x / st) * st, y: Math.round(pt.y / st) * st };
  }

  // ---- Lazer izləri (yaddaşa yazılmır)
  let lasers = [];

  // ---- Fiqur tanıma → lövhə obyekti
  function shapeFromStroke(it) {
    const r = recognizeShape(it.pts);
    if (!r) return null;
    const base = { id: nextId++, color: it.color, size: Math.max(2, it.size), depth: 70, rot: 0, skew: 0, flipX: false, flipY: false, fill: false };
    if (r.kind === 'line') {
      const b = snapAngle(r.a, r.b);
      return { ...it, pts: [r.a.x, r.a.y, 0.5, b.x, b.y, 0.5] };
    }
    if (r.kind === 'ellipse') {
      // Demək olar ki, dairədirsə — tam dairə
      let { x, y, w, h } = r;
      if (Math.abs(w - h) < 0.12 * Math.max(w, h)) { const d = (w + h) / 2; x += (w - d) / 2; y += (h - d) / 2; w = h = d; }
      return { type: 'shape', kind: 'Çevrə / Ellips', x, y, w, h, ...base };
    }
    if (r.kind === 'rect') return { type: 'shape', kind: 'Düzbucaqlı', x: r.x, y: r.y, w: r.w, h: r.h, ...base };
    return { type: 'shape', kind: 'Çoxbucaqlı', x: r.x, y: r.y, w: r.w, h: r.h, poly: r.poly, ...base };
  }

  function finishAction() {
    const a = action;
    action = null;
    if (!a) return;
    switch (a.kind) {
      case 'draw':
        clearTimeout(holdTimer);
        if (live && a.laser) {
          // Lazer: lövhəyə yazılmır, 1.5 saniyədə solur
          lasers.push({ item: live, t: performance.now() });
          live = null; actionSnap = null;
          render();
          return;
        }
        if (live) {
          let it = snapToRuler(live);
          live = null;
          const shaped = !a.straight && S.recognize && it.tool === 'pen' ? shapeFromStroke(it) : null;
          if (shaped) { setItems([...page().items, shaped]); toast('Fiqur tanındı ✔ (geri al: ↩️)'); }
          else appendItem(it);
        }
        break;
      case 'shape': {
        let s = live; live = null;
        if (s.w < 10 && s.h < 10) {
          s = { ...s, w: s.kind === 'Transportir' ? 260 : 170, h: s.kind === 'Transportir' ? 130 : isLineLike(s.kind) ? 80 : 140, flipX: false, flipY: false };
          if (is3D(s.kind)) s.depth = 70;
        }
        setItems([...page().items, s]);
        setTool('select');
        selection = new Set([s.id]);
        faceMode = false;
        updateUI();
        toast('Fiquru əllə tənzimlə: künc = ölçü, ↻ = fırlat');
        break;
      }
      case 'lasso': {
        const poly = lasso; lasso = null;
        if (poly && poly.length >= 6) {
          const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) { const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
          const hit = it => {
            if (it.type === 'stroke') { for (let i = 0; i < it.pts.length; i += 3) if (inside(it.pts[i], it.pts[i + 1])) return true; return false; }
            const b = itemBounds(it); return inside(b.x + b.w / 2, b.y + b.h / 2);
          };
          const keep = page().items.filter(it => !hit(it));
          if (keep.length !== page().items.length) { setItems(keep); toast(`${actionSnap.items.length - keep.length} obyekt silindi (geri al: ↩️)`); }
        }
        break;
      }
      case 'box': {
        const r = boxRect; boxRect = null;
        if (tool === 'ocr') { runOcr(r.w * view.s < 12 && r.h * view.s < 12 ? null : r); break; }
        if (r.w * view.s > 6 || r.h * view.s > 6) {
          selection = new Set(page().items.filter(it => intersects(itemBounds(it), r)).map(it => it.id));
        }
        break;
      }
      case 'move':
        if (!a.moved && a.tapped && a.tapped.type === 'text' && a.wasSelected) editText(a.tapped);
        break;
    }
    const nothingChanged = actionSnap && actionSnap.items === page().items && actionSnap.bg === page().bg && !keepCache;
    if (actionSnap) { pushUndo(actionSnap); actionSnap = null; }
    eraserAt = tool === 'eraser' && eraserAt ? eraserAt : null;
    if (nothingChanged) keepCache = true;
    changed();
    if (selection.size === 1 && selectedItems()[0]?.type === 'shape' && !$('#sheet-shape-props').hidden) loadShapeProps();
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (!action) return;
    if (action.kind === 'pinch') {
      if (touchCount() < 2) { action = null; cacheDirty = true; render(); }
      return;
    }
    if (e.pointerId !== action.id) return;
    if (action.kind === 'pan') { action = null; render(); return; }
    finishAction();
  }
  board.addEventListener('pointerup', onUp);
  board.addEventListener('pointercancel', e => {
    pointers.delete(e.pointerId);
    if (action && (action.kind === 'pinch' ? touchCount() < 2 : e.pointerId === action.id)) {
      if (action.kind === 'draw') finishAction(); else if (action.kind === 'pinch' || action.kind === 'pan') { action = null; render(); } else finishAction();
    }
  });
  board.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !action) { eraserAt = null; hoverAt = null; render(); } });
  board.addEventListener('contextmenu', e => e.preventDefault());
  board.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const w0 = toWorld(e.clientX, e.clientY);
      view.s = Math.max(0.25, Math.min(6, view.s * Math.exp(-e.deltaY * 0.0015)));
      view.x = e.clientX - w0.x * view.s; view.y = e.clientY - w0.y * view.s;
    } else { view.x -= e.deltaX; view.y -= e.deltaY; }
    cacheDirty = true; updateZoomChip(); render();
  }, { passive: false });

  // ------------------------------------------------------------------ alətlər
  function setTool(t, shape) {
    tool = t;
    pendingShape = t === 'shape' ? shape : null;
    faceMode = false; hideMarksPop();
    if (t !== 'select') selection.clear();
    if (t !== 'eraser') eraserAt = null;
    board.style.cursor = t === 'text' || t === 'note' ? 'text' : t === 'select' ? 'default' : 'crosshair';
    updateUI();
    render();
  }

  function setColor(c, addRecent = true) {
    c = String(c).toUpperCase();
    S.color = c;
    if (addRecent) { S.recent = [c, ...(S.recent || []).filter(x => x !== c)].slice(0, 10); }
    saveSettings();
    if (tool === 'select' && selection.size && !faceMode) {
      mutate(() => setItems(page().items.map(it => {
        if (!selection.has(it.id) || (it.type === 'text' && it.note) || it.type === 'image') return it;
        return { ...it, color: c };
      })));
    } else if (tool === 'eraser' || tool === 'ocr') setTool('pen');
    updateUI();
  }

  function setSize(v) {
    S.size = Math.max(1, Math.min(60, Math.round(v))); saveSettings();
    updateUI();
  }

  // ------------------------------------------------------------------ mətn
  let textDlg = null;
  function openTextDialog(note, item, at) {
    textDlg = { note, item, at };
    $('#text-size').closest('.row').hidden = false;
    $('#text-title').textContent = T(item ? 'Mətni redaktə et' : note ? 'Yapışqan qeyd' : 'Mətn');
    $('#text-input').value = item ? item.text : '';
    const size = item ? item.size : note ? 16 : Math.round(18 + S.size * 2);
    $('#text-size').value = size; $('#text-size-out').value = size;
    $('#modal-text').hidden = false;
    setTimeout(() => $('#text-input').focus(), 50);
  }
  function editText(it) {
    if (it.type === 'shape' && it.kind === 'Funksiya qrafiki') { openPrompt('Funksiya: y =', it.expr, v => { try { compileExpr(v); mutate(() => setItems(page().items.map(x => x.id === it.id ? { ...x, expr: v } : x))); } catch (e) { toast('İfadədə xəta: ' + e.message); } }); return; }
    if (it.type === 'shape' && it.kind === 'Saat siferblatı') { openPrompt('Saat (məs. 10:10)', it.time || '10:10', v => { if (/^\d{1,2}:\d{2}$/.test(v.trim())) mutate(() => setItems(page().items.map(x => x.id === it.id ? { ...x, time: v.trim() } : x))); else toast('Format: SS:DD, məs. 3:45'); }); return; }
    openTextDialog(!!it.note, it, null);
  }

  function openPrompt(title, value, onOk) {
    textDlg = { custom: onOk };
    $('#text-title').textContent = T(title);
    $('#text-input').value = value || '';
    $('#text-size').closest('.row').hidden = true;
    $('#modal-text').hidden = false;
    setTimeout(() => { $('#text-input').focus(); $('#text-input').select(); }, 50);
  }
  $('#text-size').addEventListener('input', e => { $('#text-size-out').value = e.target.value; });
  $('#text-cancel').addEventListener('click', () => { $('#modal-text').hidden = true; textDlg = null; });
  $('#text-ok').addEventListener('click', () => {
    const d = textDlg; textDlg = null;
    $('#modal-text').hidden = true;
    if (!d) return;
    if (d.custom) { d.custom($('#text-input').value.trim()); return; }
    const text = $('#text-input').value.replace(/\s+$/, '');
    const size = +$('#text-size').value;
    if (d.item) {
      mutate(() => setItems(text ? page().items.map(it => it.id === d.item.id ? { ...it, text, size } : it) : page().items.filter(it => it.id !== d.item.id)));
      return;
    }
    if (!text) return;
    const it = d.note
      ? { type: 'text', id: nextId++, note: true, x: d.at.x, y: d.at.y, w: 220, h: 130, text, size, color: '#111111' }
      : { type: 'text', id: nextId++, x: d.at.x, y: d.at.y, text, size, color: S.color };
    mutate(() => setItems([...page().items, it]));
  });

  function viewCenter() { return toWorld(W / 2, H / 2); }

  let symCount = 0;
  function insertSymbol(sym) {
    const c = viewCenter();
    const it = { type: 'text', id: nextId++, x: c.x - 40 + (symCount % 6) * 36, y: c.y - 40 + (Math.floor(symCount / 6) % 5) * 36, text: sym, size: 32, color: S.color };
    symCount++;
    mutate(() => setItems([...page().items, it]));
    setTool('select');
    selection = new Set([it.id]);
    updateUI(); render();
  }

  // ------------------------------------------------------------------ şəkil
  $('#btn-image').addEventListener('click', gate(() => $('#file-image').click(), T('Şəkil')));
  $('#file-image').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const src = await downscaleImage(await readAsDataURL(f), 2000);
      const im = await loadImage(src);
      const k = Math.min(1, (W * 0.6) / view.s / im.width, (H * 0.6) / view.s / im.height);
      const w = im.width * k, h = im.height * k, c = viewCenter();
      const it = { type: 'image', id: nextId++, x: c.x - w / 2, y: c.y - h / 2, w, h, src };
      mutate(() => setItems([...page().items, it]));
      setTool('select'); selection = new Set([it.id]); updateUI(); render();
    } catch (err) { toast('Şəkil açılmadı: ' + err); }
  });

  const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  const readAsText = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); });
  const loadImage = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej('format'); im.src = src; });

  async function downscaleImage(src, max) {
    const im = await loadImage(src);
    if (im.width <= max && im.height <= max) return src;
    const k = max / Math.max(im.width, im.height);
    const c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  }

  // ------------------------------------------------------------------ əl yazısı → mətn
  function startOcr() {
    const strokes = page().items.filter(it => it.type === 'stroke' && it.tool === 'pen');
    if (!strokes.length) { toast('Əvvəlcə qələmlə yazın, sonra bu düyməyə basın'); return; }
    if (!S.online) { toast('Əl yazısı tanıma üçün Menyu → "internetlə tanı" aktiv olmalıdır'); return; }
    if (tool === 'select' && selectedItems().some(it => it.type === 'stroke')) { convertStrokes(selectedItems().filter(it => it.type === 'stroke' && it.tool === 'pen')); return; }
    setTool('ocr');
    toast('Yazının üstündən çərçivə çəkin — ya da toxunun (hamısı çevrilir)');
  }

  function runOcr(r) {
    const strokes = page().items.filter(it => it.type === 'stroke' && it.tool === 'pen' && (!r || intersects(itemBounds(it), r)));
    if (!strokes.length) { setTool('pen'); toast('Seçilmiş sahədə yazı tapılmadı'); return; }
    convertStrokes(strokes);
  }

  function groupLines(strokes) {
    const items = strokes.map(s => ({ s, b: itemBounds(s) })).sort((a, b) => a.b.y - b.b.y);
    const lines = [];
    let cur = null;
    for (const it of items) {
      const merge = cur && (it.b.y - (cur.b.y + cur.b.h)) <= 0.35 * Math.max(it.b.h, cur.b.h);
      if (!merge) { cur = { strokes: [], b: null }; lines.push(cur); }
      cur.strokes.push(it.s); cur.b = union(cur.b, it.b);
    }
    for (const l of lines) l.strokes.sort((a, b) => strokes.indexOf(a) - strokes.indexOf(b));
    return lines;
  }

  async function recognize(line, lang) {
    const minX = line.b.x, minY = line.b.y;
    const ink = line.strokes.map(s => {
      const xs = [], ys = [], ts = [];
      for (let i = 0; i < s.pts.length; i += 3) { xs.push(+(s.pts[i] - minX).toFixed(1)); ys.push(+(s.pts[i + 1] - minY).toFixed(1)); ts.push(ts.length * 15); }
      if (xs.length === 1) { xs.push(xs[0] + 0.6); ys.push(ys[0] + 0.6); ts.push(15); }
      return [xs, ys, ts];
    });
    const body = { options: 'enable_pre_space', requests: [{ writing_guide: { writing_area_width: Math.max(10, Math.ceil(line.b.w)), writing_area_height: Math.max(10, Math.ceil(line.b.h)) }, ink, language: lang }] };
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch('https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal
      });
      const j = await r.json();
      if (j[0] === 'SUCCESS' && j[1] && j[1][0] && j[1][0][1] && j[1][0][1].length) return String(j[1][0][1][0]).trim();
      return '';
    } finally { clearTimeout(t); }
  }

  async function convertStrokes(strokes) {
    toast('Tanınır...');
    const lines = groupLines(strokes);
    const snap = snapshot();
    let items = page().items, made = 0, err = '';
    for (const ln of lines) {
      let text = '';
      try { text = await recognize(ln, 'az'); if (!text) text = await recognize(ln, 'en'); }
      catch (e) { err = String(e && e.message || e); }
      if (!text) continue;
      const ids = new Set(ln.strokes.map(s => s.id));
      const size = Math.max(20, Math.min(72, Math.round(ln.b.h * 0.7)));
      items = items.filter(it => !ids.has(it.id));
      items.push({ type: 'text', id: nextId++, x: ln.b.x, y: ln.b.y - size * 0.1, text, size, color: ln.strokes[0].color });
      made++;
    }
    page().items = items;
    pushUndo(snap);
    setTool(made ? 'select' : 'pen');
    changed();
    toast(made ? `${made} sətir çap mətninə çevrildi ✔` : 'Əl yazısı tanınmadı' + (err ? ' (internet: ' + err + ')' : '') + '. Əl yazınız silinmədi.');
  }

  // ------------------------------------------------------------------ saxla / paylaş
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };

  async function shareFiles(files, title) { // files: [{name, base64 | text, mime}]
    if (isNative && Plug.Filesystem && Plug.Share) {
      const uris = [];
      for (const f of files) {
        const opts = { path: f.name, directory: 'CACHE', data: f.base64 ?? f.text };
        if (f.text != null) opts.encoding = 'utf8';
        const r = await Plug.Filesystem.writeFile(opts);
        uris.push(r.uri);
      }
      try { await Plug.Share.share({ title, files: uris }); }
      catch (e) { if (!String(e).toLowerCase().includes('cancel')) throw e; }
      return;
    }
    for (const f of files) {
      const blob = f.text != null ? new Blob([f.text], { type: f.mime }) : await (await fetch(`data:${f.mime};base64,${f.base64}`)).blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  }

  function pageCanvas(pg) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    renderPageTo(c.getContext('2d'), pg, W, H, view, dpr);
    return c;
  }
  const pageImage = (pg, type = 'image/png') => pageCanvas(pg).toDataURL(type, 0.92).split(',')[1];

  async function savePng(jpg) {
    try {
      selection.clear(); render();
      const type = jpg ? 'image/jpeg' : 'image/png';
      await shareFiles([{ name: `Lovhe_${stamp()}.${jpg ? 'jpg' : 'png'}`, base64: pageImage(page(), type), mime: type }], 'PenSync lövhə');
      toast('Şəkil hazırdır ✔');
    } catch (e) { toast('Saxlama xətası: ' + e); }
  }

  const b64ToBytes = b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  function bytesToB64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }

  /** Hər səhifə bir JPEG olan PDF (əlavə kitabxanasız). */
  function buildPdf(imgs) { // [{bytes, w, h}] w,h piksel
    const enc = new TextEncoder(), parts = [], offs = [];
    let pos = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
    const obj = n => { offs[n - 1] = pos; put(`${n} 0 obj\n`); };
    put('%PDF-1.4\n'); put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    obj(1); put('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    obj(2); put(`<< /Type /Pages /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${imgs.length} >>\nendobj\n`);
    imgs.forEach((im, i) => {
      const wPt = (im.w / dpr * 0.75).toFixed(2), hPt = (im.h / dpr * 0.75).toFixed(2), po = 3 + i * 3;
      obj(po); put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${po + 2} 0 R >> >> /Contents ${po + 1} 0 R >>\nendobj\n`);
      const content = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q\n`;
      obj(po + 1); put(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
      obj(po + 2); put(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`);
      put(im.bytes); put('\nendstream\nendobj\n');
    });
    const xref = pos;
    put(`xref\n0 ${offs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<< /Size ${offs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(pos);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  async function savePdf() {
    try {
      toast('PDF hazırlanır...');
      selection.clear(); render();
      const imgs = pages.map(pg => { const c = pageCanvas(pg); return { bytes: b64ToBytes(c.toDataURL('image/jpeg', 0.9).split(',')[1]), w: c.width, h: c.height }; });
      const pdf = buildPdf(imgs);
      await shareFiles([{ name: `Dars_${stamp()}.pdf`, base64: bytesToB64(pdf), mime: 'application/pdf' }], 'PenSync PDF');
      toast(`PDF hazırdır ✔ (${pages.length} səhifə)`);
    } catch (e) { toast('PDF xətası: ' + e); }
  }

  async function savePngAll() {
    try {
      const st = stamp();
      await shareFiles(pages.map((p, i) => ({ name: `Lovhe_${st}_sehife${String(i + 1).padStart(2, '0')}.png`, base64: pageImage(p), mime: 'image/png' })), 'PenSync səhifələr');
      toast(`${pages.length} səhifə hazırdır ✔`);
    } catch (e) { toast('Saxlama xətası: ' + e); }
  }

  // Hər səhifənin JSON-u yalnız səhifə dəyişəndə yenidən hazırlanır (avtomatik saxlama sürətli qalsın)
  const jsonCache = new WeakMap();
  function pageJson(p) {
    const c = jsonCache.get(p);
    if (c && c.items === p.items && c.bg === p.bg && c.bgColor === p.bgColor) return c.json;
    const json = JSON.stringify({ bg: p.bg, bgColor: p.bgColor, items: p.items.map(({ id, ...rest }) => rest) });
    jsonCache.set(p, { items: p.items, bg: p.bg, bgColor: p.bgColor, json });
    return json;
  }
  function serialize() {
    return `{"app":"PenSync","format":1,"version":"${VERSION}","platform":"android","pages":[${pages.map(pageJson).join(',')}]}`;
  }

  function deserialize(text) {
    const j = JSON.parse(text);
    if (!j || j.app !== 'PenSync' || !Array.isArray(j.pages)) throw new Error('Bu fayl PenSync layihəsi deyil');
    const fixColor = c => (typeof c === 'string' && /^#[0-9a-f]{8}$/i.test(c)) ? '#' + c.slice(3) : c;
    const ps = j.pages.map(p => {
      const items = (p.items || []).filter(it => it && it.type).map(it => ({ ...it, id: nextId++, color: fixColor(it.color) || '#111111', size: it.size || 4 }));
      const pg = { ...newPage(p.bg || 'white'), items };
      if (p.bgColor) pg.bgColor = p.bgColor;
      return pg;
    });
    pages = ps.length ? ps : [newPage()];
    pi = 0; selection.clear();
    changed();
  }

  async function saveProject() {
    try { await shareFiles([{ name: `Dars_${stamp()}.pensync`, text: serialize(), mime: 'application/json' }], 'PenSync layihəsi'); toast('Layihə hazırdır ✔'); }
    catch (e) { toast('Saxlama xətası: ' + e); }
  }

  $('#file-project').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await readAsText(f);
      if (text.startsWith('PK')) throw new Error('bu köhnə (v9.0) Windows faylıdır — Windows-da açıb yenidən saxlayın');
      deserialize(text); toast('Layihə açıldı ✔');
    }
    catch (err) { toast('Açılmadı: ' + (err.message || err)); }
  });

  // Avtomatik saxlama
  let autosaveTimer = null;
  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => (window.requestIdleCallback || setTimeout)(autosave), 2500);
  }
  async function autosave() {
    const data = serialize();
    try {
      if (isNative && Plug.Filesystem) await Plug.Filesystem.writeFile({ path: 'autosave.json', directory: 'DATA', data, encoding: 'utf8' });
      else localStorage.setItem('pensync.autosave', data);
    } catch (_) { /* yaddaş dolu ola bilər — səssiz keç */ }
  }
  async function restoreAutosave() {
    try {
      let data = null;
      if (isNative && Plug.Filesystem) data = (await Plug.Filesystem.readFile({ path: 'autosave.json', directory: 'DATA', encoding: 'utf8' })).data;
      else data = localStorage.getItem('pensync.autosave');
      if (data) deserialize(data);
    } catch (_) { }
  }

  // ------------------------------------------------------------------ video qeyd
  let rec = null; // {recorder, canvas, ctx, chunks, mime, start, paused, mic, timer}

  function recordFrame() {
    const r = rec, c = r.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cache, 0, 0, r.canvas.width, r.canvas.height);
    drawLive(c, r.canvas.width / W);
  }

  async function startRecording() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('Bu cihazda video qeyd dəstəklənmir'); return; }
    const k = Math.min(1, 1280 / Math.max(W * dpr, H * dpr)) * dpr;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * k) & ~1; canvas.height = Math.round(H * k) & ~1;
    const stream = canvas.captureStream(30);
    let mic = null;
    if (S.mic && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); mic.getAudioTracks().forEach(t => stream.addTrack(t)); }
      catch (_) { toast('Mikrofon icazəsi verilmədi — səssiz qeyd'); }
    }
    const types = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : undefined);
    rec = { recorder, canvas, ctx: canvas.getContext('2d'), chunks: [], mime: recorder.mimeType || mime || 'video/webm', start: Date.now(), pausedMs: 0, pauseAt: 0, mic, stream };
    recorder.ondataavailable = ev => { if (ev.data && ev.data.size) rec && rec.chunks.push(ev.data); };
    recorder.start(1000);
    rec.timer = setInterval(() => { render(); updateRecUI(); }, 250);
    // Kətan dəyişməsə də kadr axsın
    rec.keepAlive = setInterval(() => { if (rec) recordFrame(); }, 100);
    recordFrame();
    updateRecUI();
    toast(mic ? 'Video qeyd başladı (səslə)' : 'Video qeyd başladı');
  }

  function stopRecording() {
    const r = rec;
    if (!r) return;
    rec = null;
    clearInterval(r.timer); clearInterval(r.keepAlive);
    r.recorder.onstop = async () => {
      r.stream.getTracks().forEach(t => t.stop());
      if (r.mic) r.mic.getTracks().forEach(t => t.stop());
      const blob = new Blob(r.chunks, { type: r.mime });
      const ext = r.mime.includes('mp4') ? 'mp4' : 'webm';
      try {
        const base64 = await blobToBase64(blob);
        await shareFiles([{ name: `Izah_Qeydi_${stamp()}.${ext}`, base64, mime: r.mime.split(';')[0] }], 'PenSync izah videosu');
        toast(`Video hazırdır ✔ (${(blob.size / 1048576).toFixed(1)} MB)`);
      } catch (e) { toast('Video saxlanmadı: ' + e); }
    };
    r.recorder.stop();
    updateRecUI();
  }

  const blobToBase64 = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(b); });

  function updateRecUI() {
    const btn = $('#btn-rec'), t = $('#rec-time');
    btn.classList.toggle('rec', !!rec);
    $('#rec-glyph').textContent = rec ? '⏹' : '⏺';
    t.hidden = !rec;
    if (rec) { const s = Math.floor((Date.now() - rec.start) / 1000); t.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  }

  // ------------------------------------------------------------------ səhifələr
  function goPage(i) {
    if (i < 0 || i >= pages.length) return;
    pi = i; selection.clear(); changed();
    showStrip();
  }

  // Səhifə zolağı: kiçik şəkillər yaddaşda saxlanılır, yalnız dəyişən səhifə yenidən çəkilir
  let thumbCache = new WeakMap();
  function thumbUrl(pg) {
    const c = thumbCache.get(pg);
    if (c && c.items === pg.items && c.bg === pg.bg) return c.url;
    const tw = 240, th = Math.round(tw * H / W);
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    renderPageTo(cv.getContext('2d'), pg, W, H, { s: 1, x: 0, y: 0 }, tw / W);
    const url = cv.toDataURL('image/jpeg', 0.75);
    thumbCache.set(pg, { items: pg.items, bg: pg.bg, url });
    return url;
  }

  function buildStrip() {
    const box = $('#ps-tiles');
    if ($('#pagestrip').hidden) return;
    const tiles = box.children;
    if (tiles.length !== pages.length) {
      box.innerHTML = '';
      pages.forEach((_, i) => {
        const b = document.createElement('button');
        b.className = 'ps-tile';
        b.innerHTML = `<img alt=""><span>${i + 1}</span>`;
        b.addEventListener('click', () => goPage(i));
        box.appendChild(b);
      });
    }
    pages.forEach((pg, i) => {
      const t = tiles[i], img = t.firstChild, url = thumbUrl(pg);
      if (img.getAttribute('src') !== url) img.setAttribute('src', url);
      t.classList.toggle('cur', i === pi);
      t.setAttribute('aria-label', T(`Səhifə ${i + 1}`) + (i === pi ? ' ' + T('(cari)') : ''));
    });
    tiles[pi] && tiles[pi].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  let thumbTimer = null;
  function scheduleThumb() {
    if ($('#pagestrip').hidden) return;
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => (window.requestIdleCallback || setTimeout)(buildStrip), 600);
  }
  function showStrip() {
    if (!S.strip) { S.strip = true; saveSettings(); }
    $('#pagestrip').hidden = false;
    document.body.classList.add('strip-open');
    buildStrip();
  }
  function hideStrip() { S.strip = false; saveSettings(); $('#pagestrip').hidden = true; document.body.classList.remove('strip-open'); }
  function movePage(d) {
    const j = pi + d;
    if (j < 0 || j >= pages.length) return;
    [pages[pi], pages[j]] = [pages[j], pages[pi]];
    pi = j;
    $('#ps-tiles').innerHTML = '';
    changed(); buildStrip();
  }
  function addPage() {
    pages.splice(pi + 1, 0, newPage(page().bg));
    goPage(pi + 1);
  }
  function deletePage() {
    if (page().items.length && !confirm(T(`Səhifə ${pi + 1} silinsin? Bunu geri almaq olmur.`))) return;
    if (pages.length === 1) { mutate(() => setItems([])); return; }
    pages.splice(pi, 1);
    pi = Math.min(pi, pages.length - 1);
    selection.clear(); changed();
    $('#ps-tiles').innerHTML = ''; buildStrip();
  }

  // ------------------------------------------------------------------ UI
  function updateUI() {
    $$('.tb[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
    $('#btn-shapes').classList.toggle('active', tool === 'shape');
    $('#btn-ocr').classList.toggle('active', tool === 'ocr');
    $('#eraser-glyph').textContent = eraseArea ? '⭕' : eraseWhole ? '🧽' : '🧹';
    $('#strip-handle-label').textContent = `${pi + 1}/${pages.length}`;
    renderFlyouts();
    { const bd = $('#bg-dot'); if (bd) bd.style.background = page().bgColor || '#FFFFFF'; }
    $('#btn-undo').disabled = !page().undo.length;
    $('#btn-redo').disabled = !page().redo.length;
    $('#page-label').textContent = `${pi + 1}/${pages.length}`;
    $('#color-dot').style.background = S.color;
    $('#color-dot').style.opacity = Math.max(0.25, S.opacity);
    $('#pen-glyph').textContent = brushIcon(S.brush);
    $$('#brushes button').forEach(b => b.classList.toggle('active', b.dataset.b === S.brush));
    $('#opacity-range').value = Math.round(S.opacity * 100); $('#opacity-out').value = Math.round(S.opacity * 100) + '%';
    renderRecent();
    $('.cur-swatch').style.setProperty('--sw', S.color);
    if (document.activeElement !== $('#hex-input')) $('#hex-input').value = S.color;
    $('#size-label').textContent = S.size;
    $('#size-label').style.display = S.showSize === false ? 'none' : '';
    $$('#swatches button').forEach(b => b.classList.toggle('active', b.dataset.c === S.color));
    $('#size-range').value = S.size; $('#size-out').value = S.size;
    drawSizePreview();
    $$('#bg-grid button').forEach(b => b.classList.toggle('active', b.dataset.bg === page().bg));
    document.body.classList.toggle('tb-bottom', !!S.bottom);
    document.body.classList.toggle('large', !!S.large);
    if (!(selection.size === 1 && selectedItems()[0]?.type === 'shape')) $('#sheet-shape-props').hidden = true;
    positionSelbar();
  }

  function positionSelbar() {
    const bar = $('#selbar');
    const sb = action && (action.kind === 'move' || action.kind === 'resize' || action.kind === 'spin') ? null : selectionBounds();
    if (!sb) { bar.hidden = true; hideMarksPop(); if (faceMode) faceMode = false; return; }
    const items = selectedItems(), one = items.length === 1 ? items[0] : null;
    const shp = one && one.type === 'shape' ? one : null;
    $('#sel-edit').hidden = !(one && (one.type === 'text' || one.kind === 'Funksiya qrafiki' || one.kind === 'Saat siferblatı'));
    $('#sel-face').hidden = !(shp && is3D(shp.kind));
    $('#sel-3d').hidden = !(shp && is3D(shp.kind));
    $('#sel-marks').hidden = !(shp && markOptions(shp.kind).length);
    $('#sel-liquid').hidden = !(shp && shp.kind === 'İkon' && ICON_BY_ID[shp.icon] && ICON_BY_ID[shp.icon].liquid);
    $('#sel-fill').hidden = !shp;
    $('#sel-flip').hidden = !shp;
    $('#sel-face').classList.toggle('on', faceMode && !!shp);
    bar.hidden = false;
    const a = toScreen(sb.x, sb.y), bw = bar.offsetWidth || 220, bh = bar.offsetHeight || 48;
    let x = a.x + sb.w * view.s / 2 - bw / 2, y = a.y - bh - (one && one.type === 'shape' ? 52 : 14);
    if (y < 64) y = a.y + sb.h * view.s + 20;
    x = Math.max(6, Math.min(W - bw - 6, x)); y = Math.max(6, Math.min(H - bh - 6, y));
    bar.style.left = x + 'px'; bar.style.top = y + 'px';
  }

  function updateZoomChip() {
    const chip = $('#zoom-reset');
    const off = Math.abs(view.s - 1) > 0.01 || Math.abs(view.x) > 1 || Math.abs(view.y) > 1;
    chip.hidden = !off;
    chip.textContent = Math.round(view.s * 100) + '%';
  }
  function resetView() { view.s = 1; view.x = 0; view.y = 0; cacheDirty = true; updateZoomChip(); render(); }

  function drawSizePreview() {
    const c = $('#size-preview');
    if (!c || c.closest('.sheet').hidden) return;
    const k = window.devicePixelRatio || 1, w = c.clientWidth || 300;
    c.width = w * k; c.height = 40 * k;
    const g = c.getContext('2d'); g.scale(k, k);
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(20 + t * (w - 40), 22 + Math.sin(t * Math.PI * 2) * 10, 0.3 + 0.5 * Math.sin(t * Math.PI)); }
    drawStroke(g, { type: 'stroke', tool: 'pen', brush: S.brush === 'laser' ? 'neon' : S.brush, color: S.color, size: Math.min(S.size, 14), opacity: S.opacity, pts });
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = T(msg); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
  }

  const SHEETS = ['sheet-color', 'sheet-eraser', 'sheet-shapes', 'sheet-shape-props', 'sheet-symbols', 'sheet-menu', 'sheet-panel', 'sheet-license'];
  function closeSheets(ids = SHEETS) {
    ids.forEach(id => { $('#' + id).hidden = true; });
  }

  // Lisenziya: license.js-dəki funksiyaları runtime-da çağırmaq üçün açırıq
  window.toast = toast; window.closeSheets = closeSheets; window.updateUI = updateUI;
  function toggleSheet(id) {
    const el = $('#' + id), open = el.hidden;
    closeSheets();
    el.hidden = !open;
    if (open && id === 'sheet-color') { drawSizePreview(); syncPicker(); }
    if (open && id === 'sheet-eraser') { $('#er-size').value = S.eraserSize; $('#er-size-out').value = S.eraserSize; drawEraserPreview(); updateEraserModeUI(); }
    if (open && id === 'sheet-menu') { syncBgColors(); }
    if (open && id === 'sheet-panel') { buildPanelSheet(); }
  }

  // Fiqur ayarları — yalnız maye + dolğu (həndəsə birbaşa tutacaqlarla)
  let sliderSnap = null;
  function selectedShape() { const it = selection.size === 1 ? selectedItems()[0] : null; return it && it.type === 'shape' ? it : null; }
  // Dünya nöqtəsini fiqurun lokal koordinatına çevirib hansı üzə düşdüyünü tapır
  function faceHitAt(s, wx, wy) {
    const cx = s.w / 2, cy = s.h / 2;
    const vx = wx - s.x - cx, vy = wy - s.y - cy;
    const r = -(s.rot || 0) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
    return faceAtLocal(s, cx + (vx * co - vy * si), cy + (vx * si + vy * co));
  }
  function colorFace(it, fid) {
    const faces = { ...(it.faces || {}) };
    if (faces[fid] === S.color) delete faces[fid]; else faces[fid] = S.color;
    return { ...it, faces };
  }
  function openMarksPop() {
    const s = selectedShape(); if (!s) return;
    const opts = markOptions(s.kind); if (!opts.length) return;
    const pop = $('#marks-pop');
    const active = new Set(s.marks || []);
    pop.innerHTML = '';
    for (const [id, label] of opts) {
      const b = document.createElement('button');
      b.textContent = (active.has(id) ? '✓ ' : '') + T(label);
      b.className = active.has(id) ? 'on' : '';
      b.addEventListener('click', () => {
        const cur = selectedShape(); if (!cur) return;
        const marks = new Set(cur.marks || []);
        marks.has(id) ? marks.delete(id) : marks.add(id);
        mutate(() => setItems(page().items.map(it => it.id === cur.id ? { ...it, marks: [...marks] } : it)));
        openMarksPop();
      });
      pop.appendChild(b);
    }
    const bar = $('#selbar'), br = bar.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.max(6, Math.min(W - (pop.offsetWidth || 150) - 6, br.left)) + 'px';
    pop.style.top = (br.bottom + 6) + 'px';
  }
  /** 3D fırlatma düymələri: 6 istiqamət (hər basış 15°) + sıfırla. */
  function openRot3dPop() {
    const s = selectedShape(); if (!s || !is3D(s.kind)) return;
    const pop = $('#marks-pop');
    pop.innerHTML = '';
    const step = (fn) => {
      const cur = selectedShape(); if (!cur) return;
      mutate(() => setItems(page().items.map(it => it.id === cur.id ? fn({ ...it }) : it)));
      openRot3dPop();
    };
    const btns = [
      ['⬅', 'Sola fırlat (15°)', it => { it.yaw = norm180((it.yaw || 0) - 15); return it; }],
      ['➡', 'Sağa fırlat (15°)', it => { it.yaw = norm180((it.yaw || 0) + 15); return it; }],
      ['⬆', 'Yuxarı fırlat (15°)', it => { it.pitch = norm180((it.pitch || 0) - 15); return it; }],
      ['⬇', 'Aşağı fırlat (15°)', it => { it.pitch = norm180((it.pitch || 0) + 15); return it; }],
      ['⟲', 'Saat əqrəbinin əksinə (15°)', it => { it.rot = norm180((it.rot || 0) - 15); return it; }],
      ['⟳', 'Saat əqrəbi istiqamətində (15°)', it => { it.rot = norm180((it.rot || 0) + 15); return it; }],
      ['0°', 'Fırlatmanı sıfırla', it => { it.yaw = 0; it.pitch = 0; it.rot = 0; return it; }],
    ];
    for (const [g, tip, fn] of btns) {
      const b = document.createElement('button');
      b.textContent = g; b.title = T(tip); b.setAttribute('aria-label', T(tip));
      b.addEventListener('click', () => step(fn));
      pop.appendChild(b);
    }
    const info = document.createElement('span');
    info.className = 'rot3d-info';
    info.textContent = `↔${Math.round(s.yaw || 0)}° ↕${Math.round(s.pitch || 0)}° ↻${Math.round(s.rot || 0)}°`;
    pop.appendChild(info);
    const bar = $('#selbar'), br = bar.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.max(6, Math.min(W - (pop.offsetWidth || 300) - 6, br.left)) + 'px';
    // Fiquru örtməsin: yer varsa seçim panelinin üstündə, yoxsa altında
    const ph = pop.offsetHeight || 80;
    pop.style.top = (br.top - ph - 6 > 60 ? br.top - ph - 6 : br.bottom + 6) + 'px';
  }
  function hideMarksPop() { const p = $('#marks-pop'); if (p) p.hidden = true; }
  function openShapeProps() { if (!selectedShape()) return; closeSheets(); $('#sheet-shape-props').hidden = false; loadShapeProps(); }
  function loadShapeProps() {
    const s = selectedShape();
    if (!s) return;
    $('#shape-title').textContent = T(s.kind);
    $('#sp-fill').checked = !!s.fill;
    // Maye idarəetməsi — yalnız mayesi olan qab ikonlarında
    const lq = s.kind === 'İkon' && ICON_BY_ID[s.icon] ? ICON_BY_ID[s.icon].liquid : null;
    $('#sp-liquid').hidden = !lq;
    if (lq) {
      const lvl = Math.round((s.liqLevel != null ? s.liqLevel : (lq.level != null ? lq.level : 0.5)) * 100);
      $('#sp-liq').value = lvl; $('#sp-liq').nextElementSibling.value = lvl + '%';
      const cur = s.liqColor || lq.color, box = $('#sp-liq-colors');
      box.innerHTML = '';
      for (const c of LIQUID_COLORS) {
        const b = document.createElement('button');
        b.className = 'sw' + (c.toLowerCase() === cur.toLowerCase() ? ' active' : '');
        b.style.background = c; b.dataset.c = c; b.title = c;
        b.addEventListener('click', () => { patchShape({ liqColor: c }, true); loadShapeProps(); });
        box.appendChild(b);
      }
    }
  }
  function patchShape(patch, final) {
    const s = selectedShape();
    if (!s) return;
    if (!sliderSnap) sliderSnap = snapshot();
    setItems(page().items.map(it => it.id === s.id ? { ...it, ...patch } : it));
    cacheDirty = true; render();
    if (final) { pushUndo(sliderSnap); sliderSnap = null; changed(); }
  }
  $('#sp-fill').addEventListener('change', e => patchShape({ fill: e.target.checked }, true));
  const LIQUID_COLORS = ['#4FC3F7', '#4DD0E1', '#81C784', '#AED581', '#FFF176', '#FFB74D', '#FF8A65', '#E57373', '#F06292', '#BA68C8', '#9575CD', '#90A4AE'];
  $('#sp-liq').addEventListener('input', e => {
    const v = +e.target.value; e.target.nextElementSibling.value = v + '%';
    patchShape({ liqLevel: v / 100 }, false);
  });
  $('#sp-liq').addEventListener('change', () => patchShape({}, true));
  $('#sp-done').addEventListener('click', () => { selection.clear(); $('#sheet-shape-props').hidden = true; updateUI(); render(); });

  // ------------------------------------------------------------------ düymələr
  function buildUI() {
    $('#version').textContent = 'v' + VERSION;
    // Əlçatanlıq: ekran oxuyucuları üçün hər düymənin adı
    $$('button[title]').forEach(b => { if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.title); });
    // Fırça növləri
    for (const [id, icon, name] of BRUSHES) {
      const b = document.createElement('button');
      b.dataset.b = id; b.title = T(name); b.setAttribute('aria-label', T(name));
      b.innerHTML = `<span>${icon}</span>${T(name)}`;
      b.addEventListener('click', () => { S.brush = id; saveSettings(); setTool('pen'); drawSizePreview(); if (id === 'laser') toast('Lazer: yazı 1.5 saniyəyə yox olur'); });
      $('#brushes').appendChild(b);
    }
    $('#opacity-range').addEventListener('input', e => { S.opacity = +e.target.value / 100; saveSettings(); updateUI(); });
    $('#hex-input').addEventListener('change', e => {
      let v = e.target.value.trim();
      if (!v.startsWith('#')) v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) { setColor(v); syncPicker(); } else toast('HEX formatı: #RRGGBB');
    });
    $('#btn-eyedrop').addEventListener('click', () => {
      eyedropReturn = tool === 'eyedrop' ? eyedropReturn : tool;
      closeSheets(); setTool('eyedrop');
      $('#btn-eyedrop').classList.add('active');
      toast('💧 Rəngini götürmək istədiyiniz yerə toxunun');
    });
    setupPicker();
    $('#btn-graph').addEventListener('click', gate(() => {
      closeSheets();
      openPrompt('Funksiya: y =  (məs. x^2 - 3, sin(x), 2x+1, sqrt(x))', 'x^2 - 3', v => {
        try { compileExpr(v); } catch (e) { toast('İfadədə xəta: ' + e.message); return; }
        const c = viewCenter(), w = Math.min(560, W * 0.72), h = w * 0.74;
        const it = { type: 'shape', kind: 'Funksiya qrafiki', id: nextId++, x: c.x - w / 2, y: c.y - h / 2, w, h, expr: v, xr: 10, color: S.color, size: 3, rot: 0, skew: 0, depth: 0, flipX: false, flipY: false, fill: false };
        mutate(() => setItems([...page().items, it]));
        setTool('select'); selection = new Set([it.id]); updateUI(); render();
      });
    }, T('Funksiya qrafiki')));
    $('#btn-spot').addEventListener('click', gate(cycleCover, T('Spotlight və pərdə')));
    $('#btn-timer').addEventListener('click', gate(() => { $('#timer').hidden = !$('#timer').hidden; if (!$('#timer').hidden && !timer.total && timer.mode === 'down') setTimer(5); }, T('Taymer')));
    setupTimer();
    setupEraserSheet();
    setupBgControls();
    setupPanelSheet();
    applyToolbar();
    const sw = $('#swatches');
    for (const c of PALETTE) {
      const b = document.createElement('button');
      b.style.background = c; b.dataset.c = c; b.title = c;
      b.addEventListener('click', () => setColor(c));
      sw.appendChild(b);
    }
    $('#size-range').addEventListener('input', e => {
      setSize(+e.target.value);
      if (tool === 'select' && selection.size) {
        if (!sliderSnap) sliderSnap = snapshot();
        setItems(page().items.map(it => selection.has(it.id) && (it.type === 'stroke' || it.type === 'shape') ? { ...it, size: S.size } : it));
        cacheDirty = true; render();
      }
    });
    $('#size-range').addEventListener('change', () => { if (sliderSnap) { pushUndo(sliderSnap); sliderSnap = null; changed(); } });

    const mk = (parent, label, fn, cls) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.addEventListener('click', fn); parent.appendChild(b); return b; };
    const pickShape = k => { if (tool === 'shape' && pendingShape === k) { setTool('pen'); closeSheets(); return; } setTool('shape', k); closeSheets(); toast(`${T(k)}: ${T('lövhədə dartın')}`); };
    for (const k of KINDS_2D) mk($('#kinds-2d'), T(k), () => pickShape(k));
    for (const k of KINDS_3D) mk($('#kinds-3d'), T(k), () => pickShape(k));

    // Fən ikonları paneli — hər fən öz bölməsində, kiçik SVG önizləmə ilə
    const iconSVG = (ic) => {
      let s = `<svg viewBox="0 0 ${ic.vb[0]} ${ic.vb[1]}" width="30" height="30" style="pointer-events:none">`;
      if (ic.liquid) {
        const lq = ic.liquid, lvl = lq.level != null ? lq.level : 0.5, clipY = lq.bottom - lvl * (lq.bottom - lq.top);
        s += `<clipPath id="lq-${ic.id}"><rect x="0" y="${clipY}" width="${ic.vb[0]}" height="${ic.vb[1]}"/></clipPath>`;
        s += `<path d="${lq.d}" fill="${lq.color}" clip-path="url(#lq-${ic.id})"/>`;
      }
      for (const pa of ic.p) {
        s += `<path d="${pa.d}"`;
        s += ` fill="${pa.f || 'none'}"`;
        if (pa.s) s += ` stroke="${pa.s}" stroke-width="${pa.w || 3}"`;
        s += ` stroke-linejoin="round" stroke-linecap="round"/>`;
      }
      return s + '</svg>';
    };
    const pickIcon = (id) => {
      if (tool === 'shape' && pendingShape === 'İkon' && pendingIcon === id) { setTool('pen'); closeSheets(); return; }
      pendingIcon = id; setTool('shape', 'İkon'); pendingIcon = id;
      closeSheets(); toast(`${T(ICON_BY_ID[id].name)}: ${T('lövhədə dartın')}`);
    };
    const iconWrap = $('#icon-subjects');
    if (iconWrap) for (const sub of ICON_SUBJECTS) {
      const list = ICON_LIB[sub.key] || [];
      if (!list.length) continue;
      const h = document.createElement('h5'); h.textContent = sub.label; h.className = 'icon-sub'; iconWrap.appendChild(h);
      const g = document.createElement('div'); g.className = 'grid icon-grid'; iconWrap.appendChild(g);
      for (const ic of list) {
        const b = document.createElement('button');
        b.className = 'icon-btn'; b.title = ic.name;
        b.innerHTML = iconSVG(ic) + `<span>${ic.name}</span>`;
        b.addEventListener('click', () => pickIcon(ic.id));
        g.appendChild(b);
      }
    }

    const tabs = $('#sym-tabs'), grid = $('#sym-grid');
    const loadSyms = (i) => {
      grid.innerHTML = '';
      $$('#sym-tabs button').forEach((b, j) => b.classList.toggle('active', i === j));
      for (const s of SUBJECTS[i][1]) mk(grid, s, () => insertSymbol(s));
    };
    SUBJECTS.forEach(([name], i) => mk(tabs, T(name), () => loadSyms(i)));
    loadSyms(0);

    for (const [id, label] of BGS) {
      // Lövhə növü seçiləndə əl ilə seçilmiş fon rəngi sıfırlanır — "Ağ lövhə" həmişə ağ olsun
      const b = mk($('#bg-grid'), T(label), () => { mutate(() => { page().bg = id; delete page().bgColor; }); cacheDirty = true; syncBgColors(); });
      b.dataset.bg = id;
    }

    $$('.tb[data-tool]').forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'eraser' && tool === 'eraser') { toggleSheet('sheet-eraser'); return; }
      if (t === 'pen' && tool === 'pen') { toggleSheet('sheet-color'); return; }
      if ((t === 'text' || t === 'note') && !LIC.allowed()) { LIC.lock(T('Mətn və qeydlər')); return; }
      setTool(t);
    }));
    $('#btn-shapes').addEventListener('click', gate(() => { if (tool === 'shape') { setTool('pen'); closeSheets(); } else toggleSheet('sheet-shapes'); }, T('Fiqurlar')));
    $('#btn-clear').addEventListener('click', () => {
      if (!page().items.length) { toast('Səhifə artıq boşdur'); return; }
      mutate(() => setItems([])); selection.clear();
      toast('Səhifə təmizləndi (geri al: ↩️)');
    });
    const setCollapsed = on => { S.collapsed = on; saveSettings(); document.body.classList.toggle('tb-collapsed', on); $('#tb-fab').hidden = !on; closeSheets(); };
    $('#btn-collapse').addEventListener('click', () => setCollapsed(true));
    $('#tb-fab').addEventListener('click', () => setCollapsed(false));
    if (S.collapsed) setCollapsed(true);
    $('#btn-side').addEventListener('click', () => { S.bottom = !S.bottom; saveSettings(); updateUI(); });
    $('#strip-handle').addEventListener('click', () => $('#pagestrip').hidden ? showStrip() : hideStrip());
    // Rəng işarələri: klik → flyout aç/bağla (qələm yaxınlaşanda hover ilə də açılır)
    $('#btn-color').addEventListener('click', e => { e.stopPropagation(); toggleFly('pen-marker'); });
    const bgBtn = $('#btn-bg');
    if (bgBtn) bgBtn.addEventListener('click', e => { e.stopPropagation(); toggleFly('bg-marker'); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.cmk') && !e.target.closest('.flyout')) closeFlyouts(); });
    wireMarkers();
    $('#btn-symbols').addEventListener('click', gate(() => toggleSheet('sheet-symbols'), T('Fənn simvolları')));
    $('#btn-menu').addEventListener('click', () => { syncToggles(); toggleSheet('sheet-menu'); });
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-redo').addEventListener('click', redo);
    $('#btn-ocr').addEventListener('click', gate(() => { if (tool === 'ocr') setTool('pen'); else startOcr(); }, T('Əl yazısı → mətn')));
    $('#btn-prev').addEventListener('click', () => goPage(pi - 1));
    $('#btn-next').addEventListener('click', () => pi === pages.length - 1 ? addPage() : goPage(pi + 1));
    $('#btn-page').addEventListener('click', () => $('#pagestrip').hidden ? showStrip() : hideStrip());
    $('#ps-add').addEventListener('click', addPage);
    $('#ps-del').addEventListener('click', deletePage);
    $('#ps-left').addEventListener('click', () => movePage(-1));
    $('#ps-right').addEventListener('click', () => movePage(+1));
    $('#ps-close').addEventListener('click', hideStrip);
    $('#btn-rec').addEventListener('click', gate(() => rec ? stopRecording() : startRecording(), T('Video izah')));
    $('#btn-ruler').addEventListener('click', gate(() => {
      ruler.visible = !ruler.visible;
      if (ruler.visible && (!ruler.placed || ruler.x < -ruler.w + 40 || ruler.x > W - 40 || ruler.y < 0 || ruler.y > H - 40)) {
        ruler.placed = true;
        ruler.x = (W - ruler.w) / 2; ruler.y = H / 2 - ruler.h / 2;
      }
      layoutRuler();
    }, T('Xətkeş')));
    $('#zoom-reset').addEventListener('click', resetView);

    $('#sel-del').addEventListener('click', deleteSelection);
    $('#sel-dup').addEventListener('click', duplicateSelection);
    $('#sel-front').addEventListener('click', () => mutate(() => {
      const items = page().items;
      setItems([...items.filter(it => !selection.has(it.id)), ...items.filter(it => selection.has(it.id))]);
    }));
    $('#sel-edit').addEventListener('click', () => { const it = selectedItems()[0]; if (it) editText(it); });
    $('#sel-face').addEventListener('click', () => {
      const s = selectedShape(); if (!s) return;
      faceMode = !faceMode;
      toast(faceMode ? 'Üz rəngləmə: fiqurun üzünə toxun (rəng: cari qələm rəngi)' : 'Üz rəngləmə bağlandı');
      updateUI(); render();
    });
    $('#sel-fill').addEventListener('click', () => { const s = selectedShape(); if (s) mutate(() => setItems(page().items.map(it => it.id === s.id ? { ...it, fill: !it.fill } : it))); });
    $('#sel-flip').addEventListener('click', () => { const s = selectedShape(); if (s) mutate(() => setItems(page().items.map(it => it.id === s.id ? { ...it, flipX: !it.flipX } : it))); });
    $('#sel-marks').addEventListener('click', openMarksPop);
    $('#sel-liquid').addEventListener('click', openShapeProps);
    $('#sel-3d').addEventListener('click', () => { const p = $('#marks-pop'); if (!p.hidden && p.querySelector('.rot3d-info')) hideMarksPop(); else openRot3dPop(); });

    $('#m-addpage').addEventListener('click', () => { closeSheets(); addPage(); });
    $('#m-delpage').addEventListener('click', () => { closeSheets(); deletePage(); });
    $('#m-clear').addEventListener('click', () => { closeSheets(); mutate(() => setItems([])); });
    $('#m-zoom').addEventListener('click', () => { closeSheets(); resetView(); });
    $('#m-png').addEventListener('click', () => { closeSheets(); savePng(false); });
    $('#m-jpg').addEventListener('click', () => { closeSheets(); savePng(true); });
    $('#m-pdf').addEventListener('click', () => { closeSheets(); savePdf(); });
    $('#m-pngall').addEventListener('click', () => { closeSheets(); savePngAll(); });
    $('#m-save').addEventListener('click', () => { closeSheets(); saveProject(); });
    $('#m-open').addEventListener('click', () => { closeSheets(); $('#file-project').click(); });
    $('#m-help').addEventListener('click', () => { closeSheets(); $('#modal-help').hidden = false; });
    $('#m-pdf-open').addEventListener('click', () => { closeSheets(); $('#file-pdf').click(); });
    $('#file-pdf').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) importPdf(f); });
    $('#m-qr').addEventListener('click', gate(insertQr, T('QR kod')));
    $('#btn-qr').addEventListener('click', gate(insertQr, T('QR kod')));
    tbWire();
    $('#m-update').addEventListener('click', () => { closeSheets(); checkUpdate(true); });
    $('#m-update').hidden = IS_PLAY;
    $('#m-feedback').addEventListener('click', () => { closeSheets(); sendFeedback(); });
    $('#m-form').hidden = !/^https:\/\//.test(FEEDBACK_FORM);
    $('#m-form').addEventListener('click', () => { closeSheets(); openExternal(FEEDBACK_FORM); });
    $('#m-rate').hidden = !IS_PLAY;
    $('#m-rate').addEventListener('click', () => { closeSheets(); openExternal(isNative ? `market://details?id=${APP_ID}` : `https://play.google.com/store/apps/details?id=${APP_ID}`); });
    $('#s-lang').value = S.lang || 'az';
    $('#s-lang').addEventListener('change', e => { S.lang = e.target.value; saveSettings(); location.reload(); });
    $$('[data-close]').forEach(b => b.addEventListener('click', () => { b.closest('.sheet').hidden = true; }));
    $$('[data-close-modal]').forEach(b => b.addEventListener('click', () => { b.closest('.modal').hidden = true; }));

    const toggles = { 's-angles': 'angles', 's-penonly': 'penOnly', 's-snap': 'snap', 's-online': 'online', 's-mic': 'mic', 's-bottom': 'bottom', 's-large': 'large', 's-hold': 'hold', 's-recognize': 'recognize', 's-gridsnap': 'gridSnap', 's-showsize': 'showSize' };
    for (const [id, key] of Object.entries(toggles)) {
      $('#' + id).addEventListener('change', e => {
        S[key] = e.target.checked; saveSettings();
        if (key === 'angles') cacheDirty = true;
        updateUI(); render();
      });
    }
    window.syncToggles = () => { for (const [id, key] of Object.entries(toggles)) $('#' + id).checked = !!S[key]; };

    // Xətkeş: sürüşdür, təkərlə fırlat, düymələr
    let rDrag = null;
    rulerEl.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      e.preventDefault(); e.stopPropagation();
      rulerEl.setPointerCapture(e.pointerId);
      rDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: ruler.x, y: ruler.y };
    });
    rulerEl.addEventListener('pointermove', e => {
      if (!rDrag || e.pointerId !== rDrag.id) return;
      ruler.x = rDrag.x + e.clientX - rDrag.sx; ruler.y = rDrag.y + e.clientY - rDrag.sy;
      layoutRuler();
    });
    const endR = () => { rDrag = null; };
    rulerEl.addEventListener('pointerup', endR);
    rulerEl.addEventListener('pointercancel', endR);
    rulerEl.addEventListener('wheel', e => { e.preventDefault(); rotateRuler(ruler.angle + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 15 : 1)); }, { passive: false });
    $$('.ruler-bar button').forEach(b => b.addEventListener('click', () => {
      const d = +b.dataset.rot;
      rotateRuler(d === 0 ? 0 : ruler.angle + d);
    }));
    drawRulerTicks();
  }

  // ------------------------------------------------------------------ rəng seçici (HSV)
  let eyedropReturn = 'pen';
  const hsv = { h: 0, s: 1, v: 1 };
  function hexToHsv(hex) {
    const n = parseInt(hex.slice(1, 7), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: mx ? d / mx : 0, v: mx };
  }
  function hsvToHex({ h, s: sat, v }) {
    const f = n => { const k = (n + h / 60) % 6; return v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function drawPicker() {
    const sv = $('#sv-canvas'), hu = $('#hue-canvas');
    const k = window.devicePixelRatio || 1;
    const sw = sv.clientWidth || 260, sh = sv.clientHeight || 150;
    if (sv.width !== Math.round(sw * k)) { sv.width = Math.round(sw * k); sv.height = Math.round(sh * k); }
    const g = sv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = hsvToHex({ h: hsv.h, s: 1, v: 1 }); g.fillRect(0, 0, sw, sh);
    let gr = g.createLinearGradient(0, 0, sw, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, sw, sh);
    gr = g.createLinearGradient(0, 0, 0, sh); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, sw, sh);
    g.strokeStyle = hsv.v > 0.5 ? '#000' : '#fff'; g.lineWidth = 2;
    g.beginPath(); g.arc(hsv.s * sw, (1 - hsv.v) * sh, 7, 0, 7); g.stroke();
    const hh = hu.clientHeight || 150;
    if (hu.height !== Math.round(hh * k)) { hu.width = Math.round(28 * k); hu.height = Math.round(hh * k); }
    const q = hu.getContext('2d');
    q.setTransform(k, 0, 0, k, 0, 0);
    const hg = q.createLinearGradient(0, 0, 0, hh);
    for (let i = 0; i <= 6; i++) hg.addColorStop(i / 6, hsvToHex({ h: i * 60, s: 1, v: 1 }));
    q.fillStyle = hg; q.fillRect(0, 0, 28, hh);
    q.strokeStyle = '#fff'; q.lineWidth = 3; q.strokeRect(1.5, hsv.h / 360 * hh - 3, 25, 6);
  }
  function syncPicker() { if (/^#[0-9A-F]{6}$/i.test(S.color)) Object.assign(hsv, hexToHsv(S.color)); drawPicker(); }
  function setupPicker() {
    const drag = (el, fn) => {
      let on = false;
      const go = e => { const r = el.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); };
      el.addEventListener('pointerdown', e => { on = true; el.setPointerCapture(e.pointerId); go(e); });
      el.addEventListener('pointermove', e => { if (on) go(e); });
      el.addEventListener('pointerup', () => { on = false; setColor(S.color, true); });
    };
    drag($('#sv-canvas'), (x, y) => { hsv.s = x; hsv.v = 1 - y; setColor(hsvToHex(hsv), false); drawPicker(); });
    drag($('#hue-canvas'), (x, y) => { hsv.h = Math.min(359.9, y * 360); setColor(hsvToHex(hsv), false); drawPicker(); });
  }
  function renderRecent() {
    const box = $('#recent');
    const list = S.recent || [];
    if (box.dataset.k === list.join()) return;
    box.dataset.k = list.join();
    box.innerHTML = '';
    for (const c of list) {
      const b = document.createElement('button');
      b.style.background = c; b.title = c; b.setAttribute('aria-label', 'Rəng ' + c);
      b.addEventListener('click', () => { setColor(c); syncPicker(); });
      box.appendChild(b);
    }
  }

  // ------------------------------------------------------------------ spotlight / pərdə
  const coverEl = $('#cover');
  const cover = { mode: null, x: 0, y: 0, r: 160, cy: 0 };
  function setCover(mode) {
    cover.mode = mode;
    coverEl.hidden = !mode;
    $('#btn-spot').classList.toggle('active', !!mode);
    if (mode === 'spot') { cover.x = W / 2; cover.y = H / 2; toast('Spotlight: sürüşdürün; təkər / iki dəfə toxunuş — ölçü; 🔦 — pərdə'); }
    if (mode === 'curtain') { cover.cy = H * 0.5; toast('Pərdə: aşağı-yuxarı dartın; 🔦 — bağla'); }
    drawCover();
  }
  function cycleCover() { setCover(cover.mode === null ? 'spot' : cover.mode === 'spot' ? 'curtain' : null); }
  function drawCover() {
    if (!cover.mode) return;
    const k = dpr;
    coverEl.width = Math.round(W * k); coverEl.height = Math.round(H * k);
    const g = coverEl.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    if (cover.mode === 'spot') {
      g.fillStyle = 'rgba(0,0,0,0.86)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-out';
      const gr = g.createRadialGradient(cover.x, cover.y, cover.r * 0.85, cover.x, cover.y, cover.r);
      gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cover.x, cover.y, cover.r, 0, 7); g.fill();
      g.globalCompositeOperation = 'source-over';
    } else {
      g.fillStyle = '#2B2B2E'; g.fillRect(0, 0, W, cover.cy);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 10, cover.cy);
      g.fillStyle = '#FFCC00'; g.fillRect(0, cover.cy - 6, W, 6);
      g.fillStyle = '#1E1E1E'; roundRect(g, W / 2 - 60, cover.cy - 4, 120, 30, 8); g.fill();
      g.fillStyle = '#fff'; g.font = '600 14px system-ui'; g.textAlign = 'center'; g.fillText('⇕ dartın', W / 2, cover.cy + 16);
    }
  }
  {
    let drag = null, lastTap = 0;
    coverEl.addEventListener('pointerdown', e => {
      coverEl.setPointerCapture(e.pointerId);
      drag = { sx: e.clientX, sy: e.clientY, x: cover.x, y: cover.y };
      const now = Date.now();
      if (cover.mode === 'spot' && now - lastTap < 300) { cover.r = cover.r >= 300 ? 110 : cover.r + 90; drawCover(); }
      lastTap = now;
      if (cover.mode === 'curtain') { cover.cy = Math.max(0, Math.min(H, e.clientY)); drawCover(); }
    });
    coverEl.addEventListener('pointermove', e => {
      if (!drag) return;
      if (cover.mode === 'spot') { cover.x = drag.x + e.clientX - drag.sx; cover.y = drag.y + e.clientY - drag.sy; }
      else cover.cy = Math.max(0, Math.min(H, e.clientY));
      drawCover();
    });
    coverEl.addEventListener('pointerup', () => { drag = null; });
    coverEl.addEventListener('wheel', e => { e.preventDefault(); if (cover.mode === 'spot') { cover.r = Math.max(50, Math.min(600, cover.r * Math.exp(-e.deltaY * 0.002))); drawCover(); } }, { passive: false });
  }

  // ------------------------------------------------------------------ taymer
  const timer = { mode: 'down', total: 0, left: 0, running: false, startAt: 0, base: 0, iv: null };
  const fmtT = ms => { const t = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  function timerNow() { return timer.running ? timer.base + (Date.now() - timer.startAt) : timer.base; }
  function showTimer() {
    const el = $('#timer-display'), elapsed = timerNow();
    if (timer.mode === 'up') el.textContent = fmtT(elapsed);
    else {
      const left = timer.total - elapsed;
      el.textContent = fmtT(left);
      if (left <= 0 && timer.running) { timer.running = false; timer.base = timer.total; clearInterval(timer.iv); $('#timer').classList.add('done'); $('#timer-go').textContent = '▶'; beep(); }
    }
  }
  // ---- Pozan paneli
  function drawEraserPreview() {
    const c = $('#er-preview'); if (!c) return;
    const w = c.clientWidth || 240; c.width = w; const h = 40;
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,160,175,0.4)'; g.strokeStyle = '#9AA5B1'; g.lineWidth = 1.5;
    const r = Math.min(h / 2 - 2, (S.eraserSize || 24) / 2);
    g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.fill(); g.stroke();
  }
  function updateEraserModeUI() {
    const p = $('#er-point'), wl = $('#er-whole'), ar = $('#er-area');
    if (p) p.classList.toggle('active', !eraseWhole && !eraseArea);
    if (wl) wl.classList.toggle('active', eraseWhole && !eraseArea);
    if (ar) ar.classList.toggle('active', eraseArea);
    $('#eraser-glyph').textContent = eraseArea ? '⭕' : eraseWhole ? '🧽' : '🧹';
  }
  function setupEraserSheet() {
    const sz = $('#er-size'); sz.value = S.eraserSize; $('#er-size-out').value = S.eraserSize;
    sz.addEventListener('input', e => { S.eraserSize = +e.target.value; $('#er-size-out').value = S.eraserSize; saveSettings(); drawEraserPreview(); if (tool === 'eraser') render(); });
    $('#er-point').addEventListener('click', () => { eraseWhole = false; eraseArea = false; updateEraserModeUI(); });
    $('#er-whole').addEventListener('click', () => { eraseWhole = true; eraseArea = false; updateEraserModeUI(); });
    $('#er-area').addEventListener('click', () => { eraseArea = true; eraseWhole = false; updateEraserModeUI(); });
    updateEraserModeUI();
  }

  // ---- Fon ayarları: dama ölçüsü və fon rəngi
  function setupBgControls() {
    const sc = $('#bg-scale');
    if (sc) {
      sc.value = Math.round((S.bgScale || 1) * 100); $('#bg-scale-out').value = sc.value + '%';
      sc.addEventListener('input', e => { S.bgScale = Math.max(0.4, +e.target.value / 100); $('#bg-scale-out').value = Math.round(S.bgScale * 100) + '%'; saveSettings(); cacheDirty = true; render(); });
    }
    const box = $('#bg-colors');
    if (box) {
      const COLORS = ['', '#FFFFFF', '#F7F7F7', '#1C1C1E', '#0B2027', '#1E3A2F', '#13343B', '#2B2135', '#3A2B5F',
        '#FFF8E7', '#FDEBD0', '#FDE2E4', '#E8F0FE', '#EAF7EE', '#FFF1C9', '#EFE7FF', '#1A2A4F', '#402218', '#14532D'];
      for (const c of COLORS) {
        const b = document.createElement('button');
        b.className = 'bgc'; b.dataset.c = c;
        if (c) b.style.background = c; else { b.textContent = '⟲'; b.title = T('İlkin rəng'); }
        b.addEventListener('click', () => { if (c) page().bgColor = c; else delete page().bgColor; cacheDirty = true; changed(); syncBgColors(); });
        box.appendChild(b);
      }
      $('#bg-color-custom').addEventListener('input', e => { page().bgColor = e.target.value; cacheDirty = true; changed(); syncBgColors(); });
    }
  }
  function syncBgColors() {
    $$('#bg-colors .bgc').forEach(b => b.classList.toggle('on', (b.dataset.c || '') === (page().bgColor || '')));
  }

  // ---- Panel ayarları: düymələrin yeri və göstər/gizlət
  const tbScroll = () => document.querySelector('#toolbar .tb-scroll');
  const tbButtons = () => Array.from(document.querySelectorAll('#toolbar .tb-scroll > .tb'));
  const tbKey = el => el.id || ('tool-' + (el.dataset.tool || ''));
  const tbLabel = el => ((el.title || el.getAttribute('aria-label') || tbKey(el)).split('(')[0].split('—')[0].trim()) || tbKey(el);
  const TB_LOCKED = new Set(['btn-menu']); // menyu düyməsi gizlədilə bilməz (yoxsa panel ayarlarına çıxış itər)
  function applyToolbar() {
    const scroll = tbScroll(); if (!scroll) return;
    const hidden = new Set((S.toolbarHidden || []).filter(k => !TB_LOCKED.has(k)));
    if ((S.toolbarHidden || []).some(k => TB_LOCKED.has(k))) { S.toolbarHidden = [...hidden]; saveSettings(); }
    tbButtons().forEach(el => el.style.display = hidden.has(tbKey(el)) ? 'none' : '');
    const order = (S.toolbarOrder || []).slice();
    const custom = order.length > 0;
    scroll.querySelectorAll('.sep').forEach(s => s.style.display = custom ? 'none' : '');
    if (custom) {
      const map = {}; tbButtons().forEach(el => map[tbKey(el)] = el);
      const seq = order.filter(k => map[k]).concat(tbButtons().map(tbKey).filter(k => !order.includes(k)));
      seq.forEach(k => scroll.appendChild(map[k]));
      // Rəng işarələrini (qələm + fon) qələm alətinin yanında saxla
      const penTool = $('.tb[data-tool="pen"]'), pm = $('#pen-marker'), bm = $('#bg-marker');
      if (penTool && pm && bm && penTool.parentElement === scroll) { penTool.after(pm); pm.after(bm); }
    }
  }
  function buildPanelSheet() {
    const list = $('#panel-list'); if (!list) return;
    list.innerHTML = '';
    const hidden = new Set(S.toolbarHidden || []);
    const btns = tbButtons();
    btns.forEach((el, i) => {
      const key = tbKey(el);
      const row = document.createElement('div'); row.className = 'panel-row';
      const up = document.createElement('button'); up.textContent = '↑'; up.disabled = i === 0;
      const dn = document.createElement('button'); dn.textContent = '↓'; dn.disabled = i === btns.length - 1;
      const name = document.createElement('span'); name.className = 'pn'; name.textContent = (el.textContent || '').trim().slice(0, 2) + '  ' + tbLabel(el);
      const locked = TB_LOCKED.has(key);
      const vis = document.createElement('button'); vis.className = 'pv'; vis.textContent = locked ? '🔒' : (hidden.has(key) ? '🚫' : '👁'); vis.disabled = locked;
      const move = d => { const keys = tbButtons().map(tbKey); const j = i + d; if (j < 0 || j >= keys.length) return; [keys[i], keys[j]] = [keys[j], keys[i]]; S.toolbarOrder = keys; saveSettings(); applyToolbar(); buildPanelSheet(); };
      up.onclick = () => move(-1); dn.onclick = () => move(1);
      vis.onclick = () => { const h = new Set(S.toolbarHidden || []); h.has(key) ? h.delete(key) : h.add(key); S.toolbarHidden = [...h]; saveSettings(); applyToolbar(); buildPanelSheet(); };
      row.append(up, dn, name, vis); list.appendChild(row);
    });
  }
  // Panel sürüşdürmə rejimi: düymələri birbaşa paneldə tutub yerini dəyiş (toxunma da işləyir), sonra kilidlə
  let tbEdit = false, tbDragEl = null;
  function setToolbarEdit(on) {
    tbEdit = on;
    const scroll = tbScroll(); if (!scroll) return;
    scroll.classList.toggle('tb-edit', on);
    $('#tb-done').hidden = !on;
    if (on) { closeSheets(); if (S.collapsed) { S.collapsed = false; saveSettings(); document.body.classList.remove('tb-collapsed'); $('#tb-fab').hidden = true; } toast('Düyməni tutub sürüşdürün, sonra 🔒 Bitir'); }
    else { S.toolbarOrder = tbButtons().map(tbKey); saveSettings(); applyToolbar(); }
  }
  function setupToolbarDrag() {
    const scroll = tbScroll(); if (!scroll) return;
    function onMove(e) {
      if (!tbDragEl) return;
      e.preventDefault();
      const x = e.clientX, y = e.clientY;
      for (const b of tbButtons()) {
        if (b === tbDragEl || b.style.display === 'none') continue;
        const r = b.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          scroll.insertBefore(tbDragEl, x > r.left + r.width / 2 ? b.nextSibling : b);
          break;
        }
      }
    }
    function onUp() {
      if (tbDragEl) tbDragEl.classList.remove('dragging');
      tbDragEl = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }
    scroll.addEventListener('pointerdown', e => {
      if (!tbEdit) return;
      const b = e.target.closest('.tb'); if (!b) return;
      e.preventDefault();
      tbDragEl = b; b.classList.add('dragging');
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
    // Redaktə rejimində kliklər işləməsin
    scroll.addEventListener('click', e => { if (tbEdit) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  function setupPanelSheet() {
    $('#m-panel').addEventListener('click', () => toggleSheet('sheet-panel'));
    $('#panel-reset').addEventListener('click', () => { S.toolbarOrder = []; S.toolbarHidden = []; saveSettings(); applyToolbar(); buildPanelSheet(); });
    $('#panel-drag').addEventListener('click', () => setToolbarEdit(true));
    $('#tb-done').addEventListener('click', () => setToolbarEdit(false));
    setupToolbarDrag();
  }

  function setTimer(min) {
    clearInterval(timer.iv);
    Object.assign(timer, { mode: min ? 'down' : 'up', total: min * 60000, running: false, base: 0 });
    $('#timer').classList.remove('done'); $('#timer-go').textContent = '▶';
    showTimer();
  }
  function setupTimer() {
    // Timer-i sürüşdürüb istənilən yerə qoymaq (vaxt göstəricisindən tutulur); mövqe yadda qalır
    const timerEl = $('#timer'), disp = $('#timer-display');
    if (S.timerX != null) { timerEl.style.left = S.timerX + 'px'; timerEl.style.top = S.timerY + 'px'; timerEl.style.right = 'auto'; }
    let td = null;
    disp.addEventListener('pointerdown', e => { e.preventDefault(); const r = timerEl.getBoundingClientRect(); td = { dx: e.clientX - r.left, dy: e.clientY - r.top }; disp.setPointerCapture && disp.setPointerCapture(e.pointerId); });
    disp.addEventListener('pointermove', e => {
      if (!td) return;
      let x = Math.max(0, Math.min(window.innerWidth - timerEl.offsetWidth, e.clientX - td.dx));
      let y = Math.max(0, Math.min(window.innerHeight - timerEl.offsetHeight, e.clientY - td.dy));
      timerEl.style.left = x + 'px'; timerEl.style.top = y + 'px'; timerEl.style.right = 'auto';
    });
    const tEnd = () => { if (!td) return; td = null; S.timerX = parseInt(timerEl.style.left) || 0; S.timerY = parseInt(timerEl.style.top) || 0; saveSettings(); };
    disp.addEventListener('pointerup', tEnd);
    disp.addEventListener('pointercancel', tEnd);
    $$('#timer [data-min]').forEach(b => b.addEventListener('click', () => setTimer(+b.dataset.min)));
    $('#timer-custom').addEventListener('click', () => {
      openPrompt('Neçə dəqiqə? (məs. 20 — ya da 1:30)', String(Math.round((timer.total || 300000) / 60000)), v => {
        v = String(v).trim(); let min = 0;
        if (v.includes(':')) { const [m, s] = v.split(':'); min = (+m || 0) + (+s || 0) / 60; }
        else min = (+v.replace(',', '.')) || 0;
        if (min > 0) setTimer(min); else toast('Düzgün vaxt yazın');
      });
    });
    $('#timer-go').addEventListener('click', () => {
      if (timer.running) { timer.base = timerNow(); timer.running = false; clearInterval(timer.iv); $('#timer-go').textContent = '▶'; }
      else {
        if (timer.mode === 'down' && timer.base >= timer.total) timer.base = 0;
        $('#timer').classList.remove('done');
        timer.running = true; timer.startAt = Date.now(); timer.iv = setInterval(showTimer, 250); $('#timer-go').textContent = '⏸';
      }
      showTimer();
    });
    $('#timer-reset').addEventListener('click', () => setTimer(timer.mode === 'up' ? 0 : timer.total / 60000));
    $('#timer-close').addEventListener('click', () => { $('#timer').hidden = true; });
  }
  function beep() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach(t => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(0.25, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.3);
        o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.3);
      });
    } catch (_) { }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }

  // ------------------------------------------------------------------ PDF idxalı (hər səhifə ayrıca lövhə səhifəsi)
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
  }
  async function importPdf(file) {
    if (/\.(pptx?|odp|key)$/i.test(file.name)) { toast('PowerPoint faylını əvvəlcə PDF kimi saxlayın (Fayl → Saxla → PDF), sonra açın'); return; }
    try {
      if (!window.pdfjsLib) await loadScript('lib/pdf.min.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const n = doc.numPages;
      if (n > 60 && !confirm(T(`Bu PDF-də ${n} səhifə var. Hamısı açılsın?`))) return;
      const newPages = [];
      for (let i = 1; i <= n; i++) {
        toast(`PDF: ${i} / ${n}`);
        const pg = await doc.getPage(i);
        const v1 = pg.getViewport({ scale: 1 });
        const scale = Math.min(2.5, 1600 / v1.width);
        const vp = pg.getViewport({ scale });
        const c = document.createElement('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: g, viewport: vp }).promise;
        // Ekrana sığdır (yazmaq üçün kənarlarda yer qalsın)
        const k = Math.min((W - 40) / c.width, (H - 120) / c.height);
        const w = c.width * k, h = c.height * k;
        newPages.push({ ...newPage('white'), items: [{ type: 'image', id: nextId++, x: (W - w) / 2, y: Math.max(70, (H - h) / 2), w, h, src: c.toDataURL('image/jpeg', 0.85) }] });
        pg.cleanup();
      }
      pages.splice(pi + 1, 0, ...newPages);
      $('#ps-tiles').innerHTML = '';
      goPage(pi + 1);
      toast(`PDF açıldı: ${n} səhifə ✔`);
    } catch (e) { toast('PDF açılmadı: ' + (e.message || e)); }
  }

  // ------------------------------------------------------------------ Test bankı
  const TB_KEY = 'pensync.testbank';
  let tbBank = tbLoad();      // [{id, src, w, h}]
  let tbPages = [];          // cari idxal: [{canvas, cuts:[y px]}]
  const tbSel = new Set();   // qurulacaq test üçün seçilmiş bank id-ləri
  function tbLoad() { try { return JSON.parse(localStorage.getItem(TB_KEY) || '[]'); } catch { return []; } }
  function tbSave() { try { localStorage.setItem(TB_KEY, JSON.stringify(tbBank)); } catch (e) { toast('Bank yaddaşı doludur — bəzi sualları silin'); } }
  const tbLoadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  function tbImgCanvas(img, maxW) { const k = Math.min(1, maxW / img.naturalWidth); const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }

  function tbOpen() { closeSheets(); $('#tb-overlay').hidden = false; tbShowTab('bank'); tbRenderBank(); }
  function tbClose() { $('#tb-overlay').hidden = true; tbPages = []; }
  function tbShowTab(which) {
    $('#tb-tab-bank').classList.toggle('on', which === 'bank');
    $('#tb-tab-cut').classList.toggle('on', which === 'cut');
    $('#tb-pane-bank').hidden = which !== 'bank';
    $('#tb-pane-cut').hidden = which !== 'cut';
  }

  // Boş (ağ) üfüqi zərlərə görə avtomatik kəsim nöqtələri
  function tbAutoCuts(c) {
    const g = c.getContext('2d'), w = c.width, h = c.height;
    const data = g.getImageData(0, 0, w, h).data;
    const dark = new Float32Array(h), step = 2, cols = Math.ceil(w / step);
    for (let y = 0; y < h; y++) {
      let d = 0, row = y * w * 4;
      for (let x = 0; x < w; x += step) { const i = row + x * 4; const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114; if (lum < 150) d++; }
      dark[y] = d / cols;
    }
    const minGap = Math.max(10, h * 0.012), minQ = Math.max(40, h * 0.035);
    const raw = []; let bandStart = -1;
    for (let y = 0; y <= h; y++) {
      const blank = y < h && dark[y] < 0.012;
      if (blank && bandStart < 0) bandStart = y;
      else if (!blank && bandStart >= 0) { const bh = y - bandStart; if (bh >= minGap && bandStart > 0 && y < h) raw.push(Math.round((bandStart + y) / 2)); bandStart = -1; }
    }
    const res = []; let prev = 0;
    for (const cy of raw) { if (cy - prev >= minQ) { res.push(cy); prev = cy; } }
    return res;
  }

  async function tbImport(file) {
    try {
      tbPages = [];
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(file.name)) {
        const img = await tbLoadImg(await readAsDataURL(file));
        const c = tbImgCanvas(img, 1600);
        tbPages.push({ canvas: c, cuts: tbAutoCuts(c) });
      } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (!window.pdfjsLib) await loadScript('lib/pdf.min.js');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        for (let i = 1; i <= doc.numPages; i++) {
          toast(`PDF: ${i} / ${doc.numPages}`);
          const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 });
          const scale = Math.min(2.5, 1600 / v1.width), vp = pg.getViewport({ scale });
          const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
          await pg.render({ canvasContext: g, viewport: vp }).promise; pg.cleanup();
          tbPages.push({ canvas: c, cuts: tbAutoCuts(c) });
        }
      } else { toast('Yalnız şəkil və ya PDF'); return; }
      tbShowTab('cut'); tbRenderCut();
      toast('Suallar avtomatik ayrıldı — yoxlayın və "Bankı doldur"');
    } catch (e) { toast('Yüklənmədi: ' + (e.message || e)); }
  }

  function tbRenderCut() {
    const wrap = $('#tb-cut-wrap'); wrap.innerHTML = '';
    const availW = Math.min(820, (wrap.clientWidth || 820) - 8);
    tbPages.forEach((p, pi2) => {
      const scale = Math.min(1, availW / p.canvas.width);
      const dw = Math.round(p.canvas.width * scale), dh = Math.round(p.canvas.height * scale);
      const box = document.createElement('div'); box.className = 'tb-cut-page'; box.style.width = dw + 'px';
      const cv = document.createElement('canvas'); cv.width = dw; cv.height = dh;
      cv.getContext('2d').drawImage(p.canvas, 0, 0, dw, dh);
      box.appendChild(cv);
      p._scale = scale; p._dh = dh;
      function drawLines() {
        box.querySelectorAll('.tb-cut-line').forEach(n => n.remove());
        p.cuts.forEach((cy, ci) => {
          const ln = document.createElement('div'); ln.className = 'tb-cut-line'; ln.style.top = Math.round(cy * scale) + 'px';
          ln.addEventListener('pointerdown', ev => {
            ev.stopPropagation();
            const rect = cv.getBoundingClientRect();
            let moved = false;
            const mv = e2 => { moved = true; let ny = (e2.clientY - rect.top) / scale; ny = Math.max(4, Math.min(p.canvas.height - 4, ny)); p.cuts[ci] = Math.round(ny); ln.style.top = Math.round(p.cuts[ci] * scale) + 'px'; };
            const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!moved) { p.cuts.splice(ci, 1); drawLines(); } else { p.cuts.sort((a, b) => a - b); } };
            document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
          });
          box.appendChild(ln);
        });
      }
      cv.addEventListener('click', ev => {
        const rect = cv.getBoundingClientRect(); const y = Math.round((ev.clientY - rect.top) / scale);
        p.cuts.push(Math.max(4, Math.min(p.canvas.height - 4, y))); p.cuts.sort((a, b) => a - b); drawLines();
      });
      drawLines();
      wrap.appendChild(box);
    });
  }

  function tbFillBank() {
    let added = 0;
    for (const p of tbPages) {
      const ys = [0, ...p.cuts.filter(c => c > 2 && c < p.canvas.height - 2).sort((a, b) => a - b), p.canvas.height];
      for (let i = 0; i < ys.length - 1; i++) {
        const y0 = ys[i], y1 = ys[i + 1], sh = y1 - y0;
        if (sh < 24) continue;
        // boş dilimləri at
        const slice = document.createElement('canvas'); slice.width = p.canvas.width; slice.height = sh;
        slice.getContext('2d').drawImage(p.canvas, 0, y0, p.canvas.width, sh, 0, 0, p.canvas.width, sh);
        if (tbBlank(slice)) continue;
        const maxW = 1000, k = Math.min(1, maxW / slice.width);
        const out = document.createElement('canvas'); out.width = Math.round(slice.width * k); out.height = Math.round(sh * k);
        out.getContext('2d').drawImage(slice, 0, 0, out.width, out.height);
        tbBank.push({ id: 'q' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), src: out.toDataURL('image/jpeg', 0.82), w: out.width, h: out.height });
        added++;
      }
    }
    tbSave(); tbPages = []; tbShowTab('bank'); tbRenderBank();
    toast(added ? `${added} sual banka əlavə olundu ✔` : 'Sual tapılmadı');
  }
  function tbBlank(c) {
    const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data;
    let dark = 0, tot = 0;
    for (let i = 0; i < d.length; i += 4 * 7) { tot++; const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; if (lum < 150) dark++; }
    return dark / Math.max(1, tot) < 0.002;
  }

  function tbRenderBank() {
    const grid = $('#tb-grid'); grid.innerHTML = '';
    $('#tb-count').textContent = tbBank.length ? `${tbBank.length} sual · ${tbSel.size} seçili` : '';
    $('#tb-empty').hidden = tbBank.length > 0;
    tbBank.forEach((q, i) => {
      const d = document.createElement('div'); d.className = 'tb-q' + (tbSel.has(q.id) ? ' sel' : '');
      d.innerHTML = `<span class="tb-num">${i + 1}</span><span class="tb-chk">${tbSel.has(q.id) ? '✓' : ''}</span><img src="${q.src}" alt="sual ${i + 1}">`;
      d.addEventListener('click', () => { if (tbSel.has(q.id)) tbSel.delete(q.id); else tbSel.add(q.id); tbRenderBank(); });
      grid.appendChild(d);
    });
  }

  function tbBuild() {
    const chosen = tbBank.filter(q => tbSel.has(q.id));
    if (!chosen.length) { toast('Əvvəlcə sual seçin'); return; }
    const margin = 40, gap = 22, maxW = W - 2 * margin, out = []; let pg = newPage('white'), y = 70;
    out.push(pg);
    for (const q of chosen) {
      let w = q.w, h = q.h; const k = Math.min(1, maxW / w); w *= k; h *= k;
      if (y + h > H - 40 && y > 70) { pg = newPage('white'); out.push(pg); y = 70; }
      pg.items.push({ type: 'image', id: nextId++, x: (W - w) / 2, y, w, h, src: q.src }); y += h + gap;
    }
    pages.splice(pi + 1, 0, ...out); $('#ps-tiles').innerHTML = ''; goPage(pi + 1); tbClose();
    toast(`Yeni test: ${chosen.length} sual, ${out.length} səhifə ✔`);
  }

  function tbWire() {
    $('#m-testbank').addEventListener('click', tbOpen);
    $('#tb-close').addEventListener('click', tbClose);
    $('#tb-tab-bank').addEventListener('click', () => tbShowTab('bank'));
    $('#tb-tab-cut').addEventListener('click', () => { if (tbPages.length) { tbShowTab('cut'); tbRenderCut(); } else toast('Əvvəlcə test yükləyin'); });
    $('#tb-upload').addEventListener('click', () => $('#tb-file').click());
    $('#tb-file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) tbImport(f); });
    $('#tb-cut-add').addEventListener('click', tbFillBank);
    $('#tb-selall').addEventListener('click', () => { tbBank.forEach(q => tbSel.add(q.id)); tbRenderBank(); });
    $('#tb-selnone').addEventListener('click', () => { tbSel.clear(); tbRenderBank(); });
    $('#tb-del').addEventListener('click', () => { if (!tbSel.size) return; tbBank = tbBank.filter(q => !tbSel.has(q.id)); tbSel.clear(); tbSave(); tbRenderBank(); });
    $('#tb-build').addEventListener('click', tbBuild);
  }

  // ------------------------------------------------------------------ QR kod
  function makeQr(text, size = 6) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, 'M');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount(), m = 4, c = document.createElement('canvas');
    c.width = c.height = (n + m * 2) * size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) g.fillRect((col + m) * size, (r + m) * size, size, size);
    return c.toDataURL('image/png');
  }
  function insertQr() {
    closeSheets();
    openPrompt('QR kod: link və ya mətn yazın (şagirdlər telefonla oxuyacaq)', 'https://', v => {
      if (!v || v === 'https://') return;
      try {
        const src = makeQr(v);
        const c = viewCenter(), w = 260;
        const it = { type: 'image', id: nextId++, x: c.x - w / 2, y: c.y - w / 2, w, h: w, src };
        mutate(() => setItems([...page().items, it]));
        setTool('select'); selection = new Set([it.id]); updateUI(); render();
        toast('QR kod hazırdır ✔');
      } catch (e) { toast('QR kod yaranmadı: mətn çox uzundur'); }
    });
  }

  // ------------------------------------------------------------------ yeniləmə yoxlaması (GitHub Releases)
  const verNum = v => String(v).replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
  function newer(a, b) { const x = verNum(a), y = verNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }
  // ------------------------------------------------------------------ rəy bildir
  // Android-də mailto:/market: linklərini Capacitor sistemə ötürür (poçt / Play proqramı açılır)
  function openExternal(url) { if (/^https?:/.test(url) && !isNative) window.open(url, '_blank'); else location.href = url; }
  function sendFeedback() {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(FEEDBACK_EMAIL)) { toast('Rəy ünvanı hələ təyin edilməyib'); return; }
    const kind = isNative ? 'Android' : 'Veb';
    const body = [
      '', '', '---',
      `PenSync v${VERSION} (${kind}${IS_PLAY ? ', Play' : ''})`,
      `Dil: ${S.lang || 'az'}`,
      `Ekran: ${screen.width}×${screen.height} @${window.devicePixelRatio || 1}x`,
      `Cihaz: ${navigator.userAgent}`,
    ].join('\n');
    const subject = `PenSync v${VERSION} — ${T('Rəy')}`;
    openExternal(`mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  }

  async function checkUpdate(manual) {
    if (IS_PLAY) return;
    if (!/^[\w.-]+\/[\w.-]+$/.test(UPDATE_REPO)) { if (manual) toast('Yeniləmə yoxlaması: GitHub reposu təyin edilməyib'); return; }
    try {
      const r = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      S.lastUpdateCheck = Date.now(); saveSettings();
      if (newer(j.tag_name, VERSION)) {
        if (confirm(T(`Yeni versiya var: ${j.tag_name} (sizdə: v${VERSION}). Yükləmə səhifəsi açılsın?`))) window.open(j.html_url, '_blank');
      } else if (manual) toast(`Sizdə ən son versiyadır (v${VERSION}) ✔`);
    } catch (e) { if (manual) toast('Yeniləmə yoxlanmadı (internet?): ' + (e.message || e)); }
  }

  // ---- 2 rəng işarəsi (qələm + fon) — üzərinə gələndə açılan 6 rəng, hər biri dəyişdirilə bilər
  const DEFAULT_QUICK = ['#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5856D6'];
  const DEFAULT_BG_QUICK = ['#FFFFFF', '#111111', '#0B2545', '#0B3D2E', '#3A2E12', '#1E1E1E'];
  function sixColors(arr, def) {
    let l = Array.isArray(arr) ? arr.slice(0, 6) : [];
    while (l.length < 6) l.push(def[l.length]);
    return l;
  }
  const penQuick = () => sixColors(S.quickColors, DEFAULT_QUICK);
  const bgQuick = () => sixColors(S.bgQuickColors, DEFAULT_BG_QUICK);

  // Gizli rəng seçici (yuvaları dəyişmək üçün)
  let _slotInput = null;
  function slotInput() {
    if (_slotInput) return _slotInput;
    _slotInput = document.createElement('input');
    _slotInput.type = 'color';
    _slotInput.style.cssText = 'position:fixed;left:-9999px;width:0;height:0;opacity:0';
    _slotInput.addEventListener('change', () => {
      if (!flyEdit) return;
      const v = _slotInput.value.toUpperCase(), { kind, i } = flyEdit;
      if (kind === 'pen') { const a = penQuick(); a[i] = v; S.quickColors = a; }
      else { const a = bgQuick(); a[i] = v; S.bgQuickColors = a; }
      saveSettings(); flyEdit = null; renderFlyouts();
    });
    document.body.appendChild(_slotInput);
    return _slotInput;
  }
  function editFlySlot(kind, i, cur) {
    flyEdit = { kind, i };
    const inp = slotInput();
    if (/^#[0-9A-F]{6}$/i.test(cur || '')) inp.value = cur;
    inp.click();
  }

  function applyBg(hex) {
    mutate(() => { if (hex) page().bgColor = hex; else delete page().bgColor; });
    cacheDirty = true; syncBgColors(); updateUI(); render();
  }
  const FLY = { 'pen-marker': 'pen-flyout', 'bg-marker': 'bg-flyout' };
  function closeFlyouts() { $$('.flyout').forEach(f => f.classList.remove('show')); }
  function openFly(markerId) {
    const btn = $('#' + markerId + ' .tb'), fly = $('#' + FLY[markerId]);
    if (!btn || !fly) return;
    closeFlyouts();
    fly.classList.add('show');
    const r = btn.getBoundingClientRect(), fr = fly.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - fr.width - 8));
    const top = document.body.classList.contains('tb-bottom') ? r.top - fr.height - 6 : r.bottom + 6;
    fly.style.left = left + 'px'; fly.style.top = Math.max(8, top) + 'px';
  }
  function toggleFly(markerId) {
    const fly = $('#' + FLY[markerId]);
    if (fly && fly.classList.contains('show')) closeFlyouts(); else openFly(markerId);
  }
  function wireMarkers() {
    for (const markerId in FLY) {
      const m = $('#' + markerId), fly = $('#' + FLY[markerId]);
      if (!m || !fly) continue;
      if (fly.parentElement !== document.body) document.body.appendChild(fly); // maska/overflow kəsməsin deyə body-yə köçür
      let ct = null;
      const cancel = () => { if (ct) { clearTimeout(ct); ct = null; } };
      const schedClose = () => { cancel(); ct = setTimeout(() => fly.classList.remove('show'), 220); };
      m.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; cancel(); openFly(markerId); });
      m.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; schedClose(); });
      fly.addEventListener('pointerenter', cancel);
      fly.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; schedClose(); });
    }
  }

  // Bir flyout düyməsi (rəng dairəsi): klik seç, uzun bas / sağ klik dəyiş
  function flySwatch(kind, i, hex, active, onPick) {
    const b = document.createElement('button');
    b.style.background = hex;
    b.title = hex + ' — ' + T('uzun basıb dəyişin');
    b.setAttribute('aria-label', T('Rəng') + ' ' + hex);
    if (active) b.classList.add('on');
    b.addEventListener('click', () => { onPick(hex); closeFlyouts(); });
    b.addEventListener('contextmenu', e => { e.preventDefault(); editFlySlot(kind, i, hex); });
    let lp = null;
    const cancel = () => { if (lp) { clearTimeout(lp); lp = null; } };
    b.addEventListener('pointerdown', () => { lp = setTimeout(() => { lp = null; editFlySlot(kind, i, hex); }, 550); });
    b.addEventListener('pointerup', cancel);
    b.addEventListener('pointerleave', cancel);
    b.addEventListener('pointercancel', cancel);
    return b;
  }

  function renderFlyouts() {
    const pf = $('#pen-flyout');
    if (pf) {
      const list = penQuick(), key = 'p|' + list.join() + '|' + S.color;
      if (pf.dataset.k !== key) {
        pf.dataset.k = key; pf.innerHTML = '';
        list.forEach((c, i) => pf.appendChild(flySwatch('pen', i, c, c === S.color, c => {
          setColor(c); if (tool !== 'pen' && tool !== 'marker' && tool !== 'select') setTool('pen');
        })));
        const more = document.createElement('button');
        more.className = 'fly-more'; more.textContent = '🎨 ' + T('Daha çox…');
        more.addEventListener('click', () => { closeFlyouts(); if (tool !== 'pen' && tool !== 'marker') setTool('pen'); toggleSheet('sheet-color'); });
        pf.appendChild(more);
      }
    }
    const bf = $('#bg-flyout');
    if (bf) {
      const list = bgQuick(), curBg = page().bgColor || '', key = 'b|' + list.join() + '|' + curBg;
      if (bf.dataset.k !== key) {
        bf.dataset.k = key; bf.innerHTML = '';
        list.forEach((c, i) => bf.appendChild(flySwatch('bg', i, c, c.toUpperCase() === curBg.toUpperCase(), c => applyBg(c))));
        const reset = document.createElement('button');
        reset.className = 'fly-more'; reset.textContent = '⟲ ' + T('İlkin fon');
        reset.addEventListener('click', () => { closeFlyouts(); applyBg(null); });
        bf.appendChild(reset);
      }
    }
  }

  function rotateRuler(a) {
    a = Math.round(a) % 360;
    if (a > 180) a -= 360;
    if (a < -180) a += 360;
    ruler.angle = a;
    layoutRuler();
  }
  function syncToggles() { window.syncToggles && window.syncToggles(); }

  function deleteSelection() {
    if (!selection.size) return;
    mutate(() => setItems(page().items.filter(it => !selection.has(it.id))));
    selection.clear(); updateUI(); render();
  }

  function duplicateSelection() {
    const copies = selectedItems().map(it => ({ ...translateItem(it, 24, 24), id: nextId++ }));
    if (!copies.length) return;
    mutate(() => setItems([...page().items, ...copies]));
    selection = new Set(copies.map(c => c.id));
    updateUI(); render();
  }

  // Klaviatura (Chromebook / brauzer / klaviaturalı planşet)
  window.addEventListener('keydown', e => {
    if (!$('#modal-text').hidden) { if (e.key === 'Escape') $('#text-cancel').click(); if (e.key === 'Enter' && e.ctrlKey) $('#text-ok').click(); return; }
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z' && e.shiftKey || k === 'y') { redo(); e.preventDefault(); }
      else if (k === 'z') { undo(); e.preventDefault(); }
      else if (k === 'd') { duplicateSelection(); e.preventDefault(); }
      else if (k === 's') { savePng(false); e.preventDefault(); }
      else if (k === 'p') { savePdf(); e.preventDefault(); }
      return;
    }
    if (k === 'delete' || k === 'backspace') deleteSelection();
    else if (k === 'escape' && cover.mode) { setCover(null); }
    else if (k === 'escape') { if (tool === 'shape' || tool === 'ocr') setTool('pen'); else { selection.clear(); closeSheets(); updateUI(); render(); } }
    else if (k === 'p') setTool('pen');
    else if (k === 'm') setTool('marker');
    else if (k === 'e') setTool('eraser');
    else if (k === 't') setTool('text');
    else if (k === 's') setTool('select');
    else if (k === 'pagedown') pi === pages.length - 1 ? addPage() : goPage(pi + 1);
    else if (k === 'pageup') goPage(pi - 1);
    else if (k === '[') setSize(S.size - 1);
    else if (k === ']') setSize(S.size + 1);
  });

  // Android "Geri" düyməsi: əvvəlcə açıq paneli bağla
  if (isNative && Plug.App && Plug.App.addListener) {
    Plug.App.addListener('backButton', () => {
      const openModal = $$('.modal').find(m => !m.hidden);
      if (openModal) { openModal.hidden = true; return; }
      if (SHEETS.some(id => !$('#' + id).hidden)) { closeSheets(); return; }
      if (selection.size) { selection.clear(); updateUI(); render(); return; }
      if (Plug.App.minimizeApp) Plug.App.minimizeApp();
    });
    Plug.App.addListener('pause', () => autosave());
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isNative) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }

  // ------------------------------------------------------------------ başla
  window.addEventListener('resize', resize);
  buildUI();
  if (window.I18N) I18N.apply(document.body);
  resize();
  if (Date.now() - (S.lastUpdateCheck || 0) > 24 * 3600 * 1000) setTimeout(() => checkUpdate(false), 4000);
  setTool('pen');
  restoreAutosave().then(() => { updateUI(); render(); if (S.strip) showStrip(); });

  // Test və sazlama üçün
  window.PenSync = { get pages() { return pages; }, get lasers() { return lasers.length; }, get tool() { return tool; }, setTool, undo, redo, serialize, deserialize, view };
})();

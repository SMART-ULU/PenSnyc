// PenSync — fırça növləri, fiqur tanıma, riyazi ifadə (funksiya qrafiki), şablon fonlar
'use strict';

const BRUSHES = [
  ['pen', '✒️', 'Qələm'],
  ['pencil', '✏️', 'Karandaş'],
  ['brush', '🖌️', 'Fırça'],
  ['calli', '🖋️', 'Kalliqrafiya'],
  ['neon', '💡', 'Neon'],
  ['spray', '💨', 'Sprey'],
  ['dashed', '┄', 'Qırıq xətt'],
  ['dotted', '⋯', 'Nöqtəli xətt'],
  ['laser', '🔴', 'Lazer (yox olur)'],
];
const brushIcon = id => (BRUSHES.find(b => b[0] === id) || BRUSHES[0])[1];

// Təkrarlanan "təsadüfi" ədədlər: eyni xətt hər dəfə eyni görünsün
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function smoothPath(c, p) {
  const n = p.length / 3;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  if (n === 2) { c.lineTo(p[3], p[4]); return; }
  for (let i = 1; i < n - 1; i++) {
    c.quadraticCurveTo(p[i * 3], p[i * 3 + 1], (p[i * 3] + p[(i + 1) * 3]) / 2, (p[i * 3 + 1] + p[(i + 1) * 3 + 1]) / 2);
  }
  c.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1]);
}

/** Xüsusi fırçalar (qələm və marker app.js-də). true qaytarırsa çəkilib. */
function drawBrushStroke(c, it) {
  const p = it.pts, n = p.length / 3, size = it.size;
  const brush = it.brush || 'pen';
  if (n === 0) return false;
  switch (brush) {
    case 'pencil': {
      const rnd = seededRandom(Math.round(p[0] * 7 + p[1] * 13));
      c.lineWidth = Math.max(1, size * 0.6);
      c.globalAlpha *= 0.8;
      smoothPath(c, p); c.stroke();
      // Qrafit dənəvərliyi: iki nazik, bir az sürüşmüş xətt
      c.globalAlpha *= 0.35; c.lineWidth = Math.max(0.6, size * 0.3);
      for (let k = 0; k < 2; k++) {
        const j = p.slice();
        for (let i = 0; i < j.length; i += 3) { j[i] += (rnd() - 0.5) * size * 0.9; j[i + 1] += (rnd() - 0.5) * size * 0.9; }
        smoothPath(c, j); c.stroke();
      }
      return true;
    }
    case 'brush': {
      // Uclarda incələn, təzyiqə çox həssas fırça
      if (n === 1) { c.beginPath(); c.arc(p[0], p[1], size, 0, 7); c.fill(); return true; }
      const taper = Math.max(2, Math.min(12, Math.floor(n * 0.18)));
      let px = p[0], py = p[1];
      for (let i = 1; i < n; i++) {
        const x = p[i * 3], y = p[i * 3 + 1];
        const nx = i < n - 1 ? (x + p[(i + 1) * 3]) / 2 : x, ny = i < n - 1 ? (y + p[(i + 1) * 3 + 1]) / 2 : y;
        const t = Math.min(1, i / taper, (n - 1 - i + 1) / taper);
        c.lineWidth = Math.max(0.8, size * 2.4 * (0.25 + 0.75 * t) * (0.4 + 1.2 * p[i * 3 + 2]));
        c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(x, y, nx, ny); c.stroke();
        px = nx; py = ny;
      }
      return true;
    }
    case 'calli': {
      // Kalliqrafiya: 45° yastı uc — istiqamətə görə qalın / nazik
      const hw = size * 1.6, ax = Math.cos(-Math.PI / 4) * hw, ay = Math.sin(-Math.PI / 4) * hw;
      c.beginPath();
      for (let i = 1; i < n; i++) {
        const x0 = p[(i - 1) * 3], y0 = p[(i - 1) * 3 + 1], x1 = p[i * 3], y1 = p[i * 3 + 1];
        c.moveTo(x0 + ax, y0 + ay); c.lineTo(x1 + ax, y1 + ay); c.lineTo(x1 - ax, y1 - ay); c.lineTo(x0 - ax, y0 - ay); c.closePath();
      }
      if (n === 1) { c.moveTo(p[0] + ax, p[1] + ay); c.lineTo(p[0] - ax, p[1] - ay); c.lineWidth = 2; c.stroke(); }
      c.fill();
      c.lineWidth = 0.8; c.stroke();
      return true;
    }
    case 'neon': case 'laser': {
      c.shadowColor = it.color; c.shadowBlur = size * 4 + 6;
      c.lineWidth = size * 1.3; smoothPath(c, p); c.stroke();
      c.shadowBlur = size * 2; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(1, size * 0.45);
      smoothPath(c, p); c.stroke();
      return true;
    }
    case 'spray': {
      const rnd = seededRandom(Math.round(p[0] * 11 + p[1] * 17));
      const r = size * 3 + 4, dots = Math.round(6 + size * 1.5);
      c.globalAlpha *= 0.55;
      let lx = p[0], ly = p[1], acc = r;
      for (let i = 0; i < n; i++) {
        const x = p[i * 3], y = p[i * 3 + 1];
        acc += Math.hypot(x - lx, y - ly); lx = x; ly = y;
        if (acc < r * 0.35) continue;
        acc = 0;
        for (let k = 0; k < dots; k++) {
          const a = rnd() * Math.PI * 2, d = r * Math.sqrt(rnd()) * (0.4 + 0.6 * rnd());
          c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.3, 1.3);
        }
      }
      return true;
    }
    case 'dashed': c.lineWidth = size; c.setLineDash([size * 3 + 4, size * 2 + 4]); smoothPath(c, p); c.stroke(); return true;
    case 'dotted': c.lineWidth = size * 1.2; c.setLineDash([0.1, size * 2.4 + 3]); smoothPath(c, p); c.stroke(); return true;
  }
  return false;
}

// ----------------------------------------------------------------------------
// Fiqur tanıma: əl ilə çəkilmiş xətt → düz xətt / ellips / düzbucaqlı / çoxbucaqlı
// ----------------------------------------------------------------------------
function dpSimplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let idx = -1, maxD = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], a, b);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD <= eps) return [a, b];
  const left = dpSimplify(pts.slice(0, idx + 1), eps), right = dpSimplify(pts.slice(idx), eps);
  return left.slice(0, -1).concat(right);
}
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/**
 * Qaytarır: {kind:'line', a, b} | {kind:'ellipse'|'rect'|'poly', x,y,w,h, poly?} | null
 */
function recognizeShape(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 3) pts.push({ x: flat[i], y: flat[i + 1] });
  if (pts.length < 6) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, L = 0;
  pts.forEach((q, i) => { x1 = Math.min(x1, q.x); y1 = Math.min(y1, q.y); x2 = Math.max(x2, q.x); y2 = Math.max(y2, q.y); if (i) L += Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y); });
  const w = x2 - x1, h = y2 - y1, size = Math.max(w, h);
  if (size < 30) return null;
  const first = pts[0], last = pts[pts.length - 1], gap = Math.hypot(last.x - first.x, last.y - first.y);

  if (gap > 0.25 * size) {
    // Açıq xətt: kifayət qədər düzdürsə — düz xətt
    let maxDev = 0;
    for (const q of pts) maxDev = Math.max(maxDev, segDist(q, first, last));
    if (gap > 30 && maxDev < 0.05 * gap + 3) return { kind: 'line', a: first, b: last };
    return null;
  }
  // Qapalı: ellips?
  const cx = x1 + w / 2, cy = y1 + h / 2, rx = Math.max(1, w / 2), ry = Math.max(1, h / 2);
  let err = 0;
  for (const q of pts) err += Math.abs(Math.hypot((q.x - cx) / rx, (q.y - cy) / ry) - 1);
  err /= pts.length;
  // Çoxbucaqlı?
  let v = dpSimplify(pts, 0.07 * size);
  if (v.length > 2 && Math.hypot(v[0].x - v[v.length - 1].x, v[0].y - v[v.length - 1].y) < 0.2 * size) v = v.slice(0, -1);
  // Qapanma nöqtəsi küncün ortasına düşübsə, yaxın təpələri birləşdir
  const merged = [];
  for (const q of v) if (!merged.length || Math.hypot(q.x - merged[merged.length - 1].x, q.y - merged[merged.length - 1].y) > 0.12 * size) merged.push(q);
  if (merged.length > 3 && Math.hypot(merged[0].x - merged[merged.length - 1].x, merged[0].y - merged[merged.length - 1].y) < 0.12 * size) merged.pop();
  v = merged;
  const polyOk = v.length >= 3 && v.length <= 6;
  if (err < 0.1 && (!polyOk || v.length > 4 || err < 0.06)) return { kind: 'ellipse', x: x1, y: y1, w, h };
  if (!polyOk) return null;
  if (v.length === 4) {
    // Oxlara paralel düzbucaqlı?
    let axis = true;
    for (let i = 0; i < 4; i++) {
      const a = v[i], b = v[(i + 1) % 4], ang = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI) % 90;
      if (Math.min(ang, 90 - ang) > 12) axis = false;
    }
    if (axis) return { kind: 'rect', x: x1, y: y1, w, h };
  }
  const bx1 = Math.min(...v.map(q => q.x)), by1 = Math.min(...v.map(q => q.y));
  const bw = Math.max(1, Math.max(...v.map(q => q.x)) - bx1), bh = Math.max(1, Math.max(...v.map(q => q.y)) - by1);
  return { kind: 'poly', x: bx1, y: by1, w: bw, h: bh, poly: v.flatMap(q => [+((q.x - bx1) / bw).toFixed(4), +((q.y - by1) / bh).toFixed(4)]) };
}

/** Düz xəttin bucağını 15°-yə yapışdırır (5° yaxınlıqda). */
function snapAngle(a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const s = Math.round(ang / 15) * 15;
  if (Math.abs(ang - s) > 5) return b;
  const r = s * Math.PI / 180;
  return { x: a.x + Math.cos(r) * len, y: a.y + Math.sin(r) * len };
}

// ----------------------------------------------------------------------------
// Riyazi ifadə (eval istifadə etmədən): + - * / ^, mötərizə, x, pi, e,
// sin cos tan tg ctg sqrt abs ln log exp; "2x" kimi gizli vurma
// ----------------------------------------------------------------------------
function compileExpr(src) {
  const s = String(src).toLowerCase().replace(/\s+/g, '').replace(/,/g, '.').replace(/·|×/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt').replace(/π/g, 'pi');
  let i = 0;
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan, ctg: x => 1 / Math.tan(x), cot: x => 1 / Math.tan(x), sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, lg: Math.log10, exp: Math.exp, arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan, atan: Math.atan };
  const peek = () => s[i];
  function expr() { let n = term(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = term(); const l = n; n = op === '+' ? x => l(x) + r(x) : x => l(x) - r(x); } return n; }
  function term() {
    let n = unary();
    for (;;) {
      if (peek() === '*' || peek() === '/') { const op = s[i++]; const r = unary(); const l = n; n = op === '*' ? x => l(x) * r(x) : x => l(x) / r(x); }
      else if (peek() && /[a-z0-9.(]/.test(peek())) { const r = unary(); const l = n; n = x => l(x) * r(x); } // gizli vurma: 2x, 3sin(x)
      else return n;
    }
  }
  function unary() { if (peek() === '-') { i++; const n = unary(); return x => -n(x); } if (peek() === '+') { i++; return unary(); } return power(); }
  function power() { const b = atom(); if (peek() === '^') { i++; const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
  function atom() {
    const c = peek();
    if (c === '(') { i++; const n = expr(); if (s[i++] !== ')') throw new Error('mötərizə bağlanmayıb'); return n; }
    if (/[0-9.]/.test(c)) { let j = i; while (/[0-9.]/.test(s[i] || '')) i++; const v = parseFloat(s.slice(j, i)); if (isNaN(v)) throw new Error('ədəd'); return () => v; }
    if (/[a-z]/.test(c)) {
      let j = i; while (/[a-z]/.test(s[i] || '')) i++;
      let name = s.slice(j, i);
      // "xsin" kimi birləşmələri ayır
      if (!FN[name] && name !== 'x' && name !== 'pi' && name !== 'e') {
        if (name[0] === 'x') { i = j + 1; return x => x; }
        throw new Error('naməlum: ' + name);
      }
      if (name === 'x') return x => x;
      if (name === 'pi') return () => Math.PI;
      if (name === 'e') return () => Math.E;
      const f = FN[name], arg = atom();
      return x => f(arg(x));
    }
    throw new Error('gözlənilməz simvol: ' + (c || 'son'));
  }
  const f = expr();
  if (i < s.length) throw new Error('gözlənilməz simvol: ' + s[i]);
  return f;
}

/** Funksiya qrafiki fiquru: s = {expr, xr (x yarım-diapazonu)} — ox, bölgülər və əyri. */
function drawGraph(ctx, s) {
  const W = Math.max(40, s.w), H = Math.max(40, s.h);
  const xr = s.xr || 10, unit = W / (2 * xr), yr = H / 2 / unit;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  // Ağ fon paneli: qrafik hər lövhə rəngində (qara, yaşıl) tam aydın görünsün
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  // şəbəkə
  ctx.strokeStyle = 'rgba(90,140,190,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = -Math.floor(xr); k <= xr; k++) { const X = W / 2 + k * unit; ctx.moveTo(X, 0); ctx.lineTo(X, H); }
  for (let k = -Math.floor(yr); k <= yr; k++) { const Y = H / 2 - k * unit; ctx.moveTo(0, Y); ctx.lineTo(W, Y); }
  ctx.stroke();
  // oxlar
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 0); ctx.stroke();
  ctx.fillStyle = '#333'; ctx.font = '11px system-ui, sans-serif';
  const step = unit < 18 ? 5 : unit < 32 ? 2 : 1;
  for (let k = -Math.floor(xr); k <= xr; k++) if (k && k % step === 0) ctx.fillText(String(k), W / 2 + k * unit - 4, H / 2 + 13);
  for (let k = -Math.floor(yr); k <= yr; k++) if (k && k % step === 0) ctx.fillText(String(k), W / 2 + 4, H / 2 - k * unit + 4);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('x', W - 12, H / 2 - 6); ctx.fillText('y', W / 2 + 6, 13);
  // əyri
  let f = null;
  try { f = compileExpr(s.expr); } catch (_) { }
  if (f) {
    ctx.strokeStyle = s.color; ctx.lineWidth = s.size || 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    let pen = false, prevY = 0;
    for (let px = 0; px <= W; px += 1) {
      const x = (px - W / 2) / unit, y = f(x), Y = H / 2 - y * unit;
      if (!isFinite(y) || Math.abs(Y - prevY) > H * 2 && pen) { pen = false; prevY = Y; if (!isFinite(y)) continue; }
      if (!pen) { ctx.moveTo(px, Y); pen = true; } else ctx.lineTo(px, Y);
      prevY = Y;
    }
    ctx.stroke();
  }
  ctx.restore();
  // ad
  ctx.save();
  ctx.font = 'bold 15px system-ui, sans-serif';
  const label = 'y = ' + s.expr;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(s.x + 6, s.y + 6, tw + 10, 22);
  ctx.fillStyle = s.color; ctx.fillText(label, s.x + 11, s.y + 22);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(s.x, s.y, W, H);
  ctx.restore();
}

// ----------------------------------------------------------------------------
// Şablon fonlar: millimetrik, izometrik, nota, xəttatlıq dəftəri
// ----------------------------------------------------------------------------
function drawTemplateBg(c, bg, w, h, v, scale) {
  const s = v.s, ox = v.x, oy = v.y, sc = scale || 1;
  const lines = (step, color, width, vertical, horizontal) => {
    const st = step * s;
    if (st < 3) return;
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    if (vertical) for (let x = ((ox % st) + st) % st; x < w; x += st) { c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, h); }
    if (horizontal) for (let y = ((oy % st) + st) % st; y < h; y += st) { c.moveTo(0, Math.round(y) + 0.5); c.lineTo(w, Math.round(y) + 0.5); }
    c.stroke();
  };
  const mm = 96 / 25.4 * sc;
  switch (bg) {
    case 'mm': // millimetrik kağız (mühəndis, memar)
      c.fillStyle = '#FFFDF7'; c.fillRect(0, 0, w, h);
      lines(mm, 'rgba(240,140,90,0.25)', 0.5, true, true);
      lines(mm * 5, 'rgba(240,140,90,0.45)', 0.8, true, true);
      lines(mm * 10, 'rgba(230,110,60,0.75)', 1.1, true, true);
      return true;
    case 'iso': { // izometrik şəbəkə (3D eskizlər)
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      const st = 28 * sc * s;
      if (st < 4) return true;
      c.strokeStyle = 'rgba(90,140,200,0.35)'; c.lineWidth = 0.8; c.beginPath();
      const t = Math.tan(Math.PI / 6), dx = st / t; // 30° xətləri
      for (let x = ((ox % st) + st) % st; x < w; x += st) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); }
      const span = h * (1 / t) + w;
      for (let k = -span; k < span; k += dx) {
        const x0 = k + (((ox % dx) + dx) % dx);
        c.moveTo(x0, 0); c.lineTo(x0 + h / t, h);
        c.moveTo(x0, h); c.lineTo(x0 + h / t, 0);
      }
      c.stroke();
      return true;
    }
    case 'staff': { // musiqi notu xətləri
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      const gap = 10 * sc * s, block = 110 * sc * s;
      c.strokeStyle = 'rgba(40,40,40,0.55)'; c.lineWidth = 1; c.beginPath();
      for (let y0 = ((oy % block) + block) % block - block + 30 * s; y0 < h; y0 += block)
        for (let k = 0; k < 5; k++) { const y = Math.round(y0 + k * gap) + 0.5; c.moveTo(0, y); c.lineTo(w, y); }
      c.stroke();
      return true;
    }
    case 'hand': { // xəttatlıq (ibtidai sinif): yuxarı / orta (qırıq) / əsas xətt
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      const row = 72 * sc * s;
      for (let y0 = ((oy % row) + row) % row - row; y0 < h; y0 += row) {
        c.strokeStyle = 'rgba(80,130,200,0.55)'; c.lineWidth = 1; c.setLineDash([]);
        c.beginPath(); c.moveTo(0, y0 + 14 * sc * s); c.lineTo(w, y0 + 14 * sc * s); c.moveTo(0, y0 + 54 * sc * s); c.lineTo(w, y0 + 54 * sc * s); c.stroke();
        c.strokeStyle = 'rgba(80,130,200,0.45)'; c.setLineDash([6, 5]);
        c.beginPath(); c.moveTo(0, y0 + 34 * sc * s); c.lineTo(w, y0 + 34 * sc * s); c.stroke();
        c.setLineDash([]);
      }
      const marg = 60 * sc * s;
      c.strokeStyle = 'rgba(230,80,80,0.35)'; c.beginPath(); c.moveTo(marg + ox % marg, 0); c.lineTo(marg + ox % marg, h); c.stroke();
      return true;
    }
  }
  return false;
}

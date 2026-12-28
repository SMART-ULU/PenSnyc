/* Dərs lövhəsi: əsas mühərrik (vəziyyət, çəkmə, alətlər, toxunma) */
var APP = (function () {
  const A = {};
  const cv = document.getElementById('board'), ctx = cv.getContext('2d');
  let DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), VW = 0, VH = 0;
  const TAU = Math.PI * 2;

  /* ---------------- vəziyyət ---------------- */
  const defBg = () => ({ type: 'plain', color: '#ffffff', colors: ['#ffffff', '#1f3b2d', '#0f172a', '#fff8e1'], line: '#9ec5e8', spacing: 40, image: null });
  const newPage = () => ({ id: U.uid(), bg: defBg(), objs: [], cam: { x: 0, y: 0, z: 1 }, undo: [], redo: [] });
  const ST = A.ST = {
    pages: [newPage()], cur: 0, tool: 'pen',
    pen: { type: 'pen', colors: ['#1b1d22', '#e11d48', '#2563eb', '#16a34a'], ci: 0, size: { pen: 3, marker: 10, brush: 9, pencil: 2.5, callig: 10, hl: 22 } },
    eraser: { mode: 'part', size: 26 }, magic: { size: 6, sec: 4, together: true }, ui: { dock: 'top', x: null, y: null, color: null, folded: false }, shape: 'rect', textSize: 28, auto: false, stylusOnly: false, laserColor: '#ff1744'
  };
  A.page = () => ST.pages[ST.cur];
  A.color = () => ST.pen.colors[ST.pen.ci];
  const SEL = A.SEL = new Set();

  /* ---------------- şəkillər ---------------- */
  const IMG = A.IMG = new Map(); // id -> {img, w, h}
  const HI = new Map(); // yüksək keyfiyyətli PDF səhifələri
  const PDFS = new Map(); // id -> pdf.js sənədi
  const pending = new Set();
  A.storeImage = async (blob, id) => {
    id = id || U.uid();
    await U.dbPut('blobs', id, blob);
    const img = await blobImage(blob); IMG.set(id, { img, w: img.width, h: img.height });
    return id;
  };
  async function blobImage(blob) { if (window.createImageBitmap) { try { return await createImageBitmap(blob); } catch (e) { } } return U.loadImg(URL.createObjectURL(blob)); }
  function getImg(id) {
    const e = IMG.get(id); if (e) return e;
    if (!pending.has(id)) { pending.add(id); U.dbGet('blobs', id).then(async b => { if (b) { const img = await blobImage(b); IMG.set(id, { img, w: img.width, h: img.height }); A.render(); } }).catch(console.warn); }
    return null;
  }
  A.getImg = getImg;
  const ICONS = new Map();
  function getIcon(key) {
    const e = ICONS.get(key); if (e) return e === 'l' ? null : e;
    ICONS.set(key, 'l'); const s = LIB.S[key]; if (!s) return null;
    U.svgImg(s).then(i => { ICONS.set(key, i); A.render(); A.thumbDirty(); }).catch(() => ICONS.delete(key));
    return null;
  }
  A.iconAspect = key => { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(LIB.S[key] || ''); return m ? +m[2] / +m[1] : 1; };
  A.registerPdf = (id, doc) => PDFS.set(id, doc);
  async function hiRes(o, pxw) {
    const key = o.img; if (pending.has('hi' + key)) return; pending.add('hi' + key);
    try {
      let doc = PDFS.get(o.pdf.doc);
      if (!doc) { const b = await U.dbGet('blobs', o.pdf.doc); if (!b) return; doc = await pdfjsLib.getDocument({ data: new Uint8Array(await b.arrayBuffer()) }).promise; PDFS.set(o.pdf.doc, doc); }
      const pg = await doc.getPage(o.pdf.page); const v1 = pg.getViewport({ scale: 1 });
      const sc = Math.min(pxw / v1.width, 5000 / v1.width); const vp = pg.getViewport({ scale: sc });
      const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      HI.delete(key); HI.set(key, { img: c, w: c.width });
      // yaddaş dolmasın: ən çoxu 4 böyük səhifə saxlanır
      while (HI.size > 4) { const k0 = HI.keys().next().value; const h0 = HI.get(k0); HI.delete(k0); if (h0 && h0.img) { h0.img.width = 0; h0.img.height = 0; } }
      A.render();
    } catch (e) { console.warn(e); } finally { pending.delete('hi' + key); }
  }

  /* ---------------- ekran ölçüsü ---------------- */
  function resize() {
    DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    VW = cv.clientWidth; VH = cv.clientHeight; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); A.render();
  }
  A.view = () => ({ w: VW, h: VH });
  const toWorld = (sx, sy) => { const c = A.page().cam; return [sx / c.z + c.x, sy / c.z + c.y]; };
  const toScreen = (x, y) => { const c = A.page().cam; return [(x - c.x) * c.z, (y - c.y) * c.z]; };
  A.toWorld = toWorld; A.toScreen = toScreen;
  A.viewRect = () => { const c = A.page().cam; return { x: c.x, y: c.y, w: VW / c.z, h: VH / c.z }; };

  /* ---------------- fon ---------------- */
  function drawBg(c, bg, cam, w, h, scale) {
    const z = cam.z * scale;
    if (bg.type === 'transparent') {
      if (A.transparentWindow) return;
      if (bg.image && getImg(bg.image)) { const e = getImg(bg.image); const r = Math.max(w / e.w, h / e.h); c.drawImage(e.img, (w - e.w * r) / 2, (h - e.h * r) / 2, e.w * r, e.h * r); return; }
      const s = 16 * scale; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { c.fillStyle = ((x / s + y / s) & 1) ? '#e9ecef' : '#f8f9fa'; c.fillRect(x, y, s, s); } return;
    }
    c.fillStyle = bg.color; c.fillRect(0, 0, w, h);
    const sp = bg.spacing * z; if (bg.type === 'plain' || sp < 4) return;
    const ox = (-cam.x * z) % sp, oy = (-cam.y * z) % sp, L = bg.line;
    const lw = Math.max(1, 1 * scale);
    const hl = (y, col, wd) => { c.strokeStyle = col; c.lineWidth = wd || lw; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); };
    const vl = (x, col, wd) => { c.strokeStyle = col; c.lineWidth = wd || lw; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); };
    if (bg.type === 'grid' || bg.type === 'coord') {
      for (let x = ox; x < w; x += sp) vl(x, L); for (let y = oy; y < h; y += sp) hl(y, L);
      if (bg.type === 'coord') { const [ax, ay] = [-cam.x * z, -cam.y * z]; c.strokeStyle = '#1b1d22'; c.lineWidth = 2 * scale; c.beginPath(); c.moveTo(0, ay); c.lineTo(w, ay); c.moveTo(ax, 0); c.lineTo(ax, h); c.stroke(); c.fillStyle = '#1b1d22'; c.font = `600 ${12 * scale}px Manrope`; c.textAlign = 'center'; for (let x = ox; x < w; x += sp) { const v = Math.round((x - ax) / sp); if (v) c.fillText(v, x, ay + 16 * scale); } c.textAlign = 'right'; for (let y = oy; y < h; y += sp) { const v = -Math.round((y - ay) / sp); if (v) c.fillText(v, ax - 5 * scale, y + 4 * scale); } }
    } else if (bg.type === 'lines') { for (let y = oy; y < h; y += sp) hl(y, L); const mx = (60 - cam.x) * z; if (mx > 0 && mx < w) vl(mx, '#f4a3a3'); }
    else if (bg.type === 'dots') { c.fillStyle = L; const r = Math.max(1.2, 1.6 * scale); for (let x = ox; x < w; x += sp) for (let y = oy; y < h; y += sp) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
    else if (bg.type === 'callig') {
      const g = sp * 3, oy2 = (-cam.y * z) % g;
      for (let y = oy2 - g; y < h; y += g) { hl(y + g * 0.25, L); hl(y + g * 0.45, L, lw * 0.6); hl(y + g * 0.65, L, lw * 0.6); hl(y + g * 0.85, L); }
      c.strokeStyle = L; c.lineWidth = lw * 0.5; c.globalAlpha = 0.6; const k = Math.tan(Math.PI / 180 * 25); for (let x = ox - h; x < w + h; x += sp * 1.5) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h * k, 0); c.stroke(); } c.globalAlpha = 1;
    } else if (bg.type === 'music') { const g = sp * 4, oy2 = (-cam.y * z) % g; for (let y = oy2 - g; y < h; y += g) for (let i = 0; i < 5; i++) hl(y + g * 0.15 + i * sp * 0.45, L); }
    else if (bg.type === 'mm') { const s = sp / 10; if (s > 3) { c.globalAlpha = 0.45; for (let x = ox % s; x < w; x += s) vl(x, L, lw * 0.5); for (let y = oy % s; y < h; y += s) hl(y, L, lw * 0.5); c.globalAlpha = 1; } for (let x = ox; x < w; x += sp) vl(x, L, lw * 1.4); for (let y = oy; y < h; y += sp) hl(y, L, lw * 1.4); }
    else if (bg.type === 'iso') {
      const dy = sp * Math.sqrt(3) / 2, oy3 = (-cam.y * z) % (dy * 2); c.fillStyle = L;
      for (let y = oy3 - dy * 2, r = 0; y < h + dy; y += dy, r++) { const off = (r % 2) * sp / 2; for (let x = ox - sp + off; x < w + sp; x += sp) { c.beginPath(); c.arc(x, y, Math.max(1.3, 1.6 * scale), 0, TAU); c.fill(); } }
      c.globalAlpha = 0.35; c.strokeStyle = L; c.lineWidth = lw * 0.6; const k = Math.tan(Math.PI / 6);
      for (let x = ox - h * 2; x < w + h * 2; x += sp) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h / k, h); c.stroke(); c.beginPath(); c.moveTo(x, 0); c.lineTo(x - h / k, h); c.stroke(); } c.globalAlpha = 1;
    }
  }
  A.drawBg = drawBg;

  /* ---------------- obyektlərin çəkilməsi ---------------- */
  const BOX = new Set(['ellipse', 'text', 'image', 'icon', 'solid', 'graph', 'ptable', 'sim', 'map', 'person', 'sheet']);
  A.isBox = o => BOX.has(o.type);
  const ROT = new Set(['ellipse', 'text', 'image', 'icon', 'person', 'sheet']);
  A.canRotate = o => ROT.has(o.type) || o.type === 'poly' || o.type === 'line';
  function strokePath(c, pts, isPath) {
    if (!isPath) c.beginPath(); if (!pts.length) return;
    c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length < 3) { for (const p of pts) c.lineTo(p[0], p[1]); if (pts.length === 1) c.lineTo(pts[0][0] + 0.01, pts[0][1]); return; }
    for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
    const l = pts[pts.length - 1]; c.lineTo(l[0], l[1]);
  }
  /* Qələm növləri (Samsung qeydlərindəki kimi hərəsi öz izini verir):
     qələm: basqıya görə bir az qalınlaşıb incələn təmiz xətt; fırça: güclü qalın-incə, ucları sivri, mürəkkəb kimi;
     marker: enli, yarımşəffaf, düz kənarlı; karandaş: dənəli, açıq, kağız üzərində kimi;
     hüsnü-xət: maili ucluq; vurğulayıcı: şəffaf, düz uclu, altındakı yazı görünür. */
  function widths(p, base, lo, hi, taper, smooth) {
    const n = p.length, w = new Array(n);
    for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = Math.max(0, i - smooth); j <= Math.min(n - 1, i + smooth); j++) { s += (p[j][2] || 0.5); k++; } w[i] = base * (lo + (hi - lo) * (s / k)); }
    if (taper > 0 && n > 3) { const t = Math.min(taper, Math.floor(n / 3)); for (let i = 0; i < n; i++) { const f = Math.min(1, (i + 1) / (t + 1), (n - i) / (t + 1)); w[i] *= 0.25 + 0.75 * Math.sqrt(f); } }
    return w;
  }
  const HAS_P2 = typeof Path2D !== 'undefined';
  const sKey = o => { const p = o.pts, n = p.length, l = p[n - 1]; return n + '|' + p[0][0] + '|' + p[0][1] + '|' + l[0] + '|' + l[1] + '|' + o.size + '|' + o.tool; };
  // hazır yazıların konturu yadda saxlanır: lövhə sürüşəndə və böyüyəndə hər dəfə yenidən hesablanmır
  function cached(o, slot, build) {
    if (!HAS_P2 || o._pred || o.id === 'live' || !o.id) return null;
    const k = sKey(o); let C = o._pc; if (!C || C.k !== k) { C = o._pc = { k }; }
    if (!C[slot]) C[slot] = build();
    return C[slot];
  }
  function ribbonPaths(p, w) {
    const n = p.length, body = new Path2D(), caps = new Path2D();
    if (n === 1) { caps.arc(p[0][0], p[0][1], w[0] / 2, 0, TAU); return [null, caps]; }
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const h = w[i] / 2; L.push([p[i][0] - dy * h, p[i][1] + dx * h]); R.push([p[i][0] + dy * h, p[i][1] - dx * h]);
    }
    body.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n - 1; i++) body.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2);
    body.lineTo(L[n - 1][0], L[n - 1][1]); body.lineTo(R[n - 1][0], R[n - 1][1]);
    for (let i = n - 2; i > 0; i--) body.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i - 1][0]) / 2, (R[i][1] + R[i - 1][1]) / 2);
    body.lineTo(R[0][0], R[0][1]); body.closePath();
    caps.arc(p[0][0], p[0][1], w[0] / 2, 0, TAU); caps.moveTo(p[n - 1][0] + w[n - 1] / 2, p[n - 1][1]); caps.arc(p[n - 1][0], p[n - 1][1], w[n - 1] / 2, 0, TAU);
    return [body, caps];
  }
  function ribbonO(c, o, p, lo, hi, taper, smooth) {
    const P = cached(o, 'rib', () => ribbonPaths(p, widths(p, o.size, lo, hi, taper, smooth)));
    if (P) { if (P[0]) c.fill(P[0]); c.fill(P[1]); return; }
    ribbon(c, p, widths(p, o.size, lo, hi, taper, smooth));
  }
  function strokeO(c, o, p) {
    const P = cached(o, 'line', () => { const q = new Path2D(); strokePath(q, p, true); return q; });
    if (P) { c.stroke(P); return; }
    strokePath(c, p); c.stroke();
  }
  function ribbon(c, p, w) {
    const n = p.length;
    if (n === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], w[0] / 2, 0, TAU); c.fill(); return; }
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const h = w[i] / 2; L.push([p[i][0] - dy * h, p[i][1] + dx * h]); R.push([p[i][0] + dy * h, p[i][1] - dx * h]);
    }
    c.beginPath(); c.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2);
    c.lineTo(L[n - 1][0], L[n - 1][1]); c.lineTo(R[n - 1][0], R[n - 1][1]);
    for (let i = n - 2; i > 0; i--) c.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i - 1][0]) / 2, (R[i][1] + R[i - 1][1]) / 2);
    c.lineTo(R[0][0], R[0][1]); c.closePath(); c.fill();
    c.beginPath(); c.arc(p[0][0], p[0][1], w[0] / 2, 0, TAU); c.arc(p[n - 1][0], p[n - 1][1], w[n - 1] / 2, 0, TAU); c.fill();
  }
  const GRAIN = new Map();
  function grain(c, color) {
    let pat = GRAIN.get(color); if (pat) return pat;
    const g = document.createElement('canvas'); g.width = g.height = 48; const x = g.getContext('2d'); x.fillStyle = color;
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) { x.globalAlpha = 0.25 + rnd() * 0.75; x.fillRect(Math.floor(rnd() * 48), Math.floor(rnd() * 48), 1, 1 + (rnd() < 0.3 ? 1 : 0)); }
    pat = c.createPattern(g, 'repeat'); GRAIN.set(color, pat); return pat;
  }
  // köməkçi vərəq: rəng və fon (sadə, xətli, damalı, nöqtəli)
  function drawSheet(c, o) {
    const fill = o.fill || '#ffffff'; c.save(); c.fillStyle = fill; c.fillRect(o.x, o.y, o.w, o.h);
    const [r, g, b] = U.hexToRgb(fill); const dark = (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
    const sp = o.sp || 32; c.beginPath(); c.rect(o.x, o.y, o.w, o.h); c.clip();
    c.strokeStyle = c.fillStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(30,64,175,.16)'; c.lineWidth = 1;
    if (o.pat === 'lines' || o.pat === 'grid') { c.beginPath(); for (let y = o.y + sp; y < o.y + o.h; y += sp) { c.moveTo(o.x, y); c.lineTo(o.x + o.w, y); } if (o.pat === 'grid') for (let x = o.x + sp; x < o.x + o.w; x += sp) { c.moveTo(x, o.y); c.lineTo(x, o.y + o.h); } c.stroke(); }
    else if (o.pat === 'dots') { for (let y = o.y + sp; y < o.y + o.h; y += sp) for (let x = o.x + sp; x < o.x + o.w; x += sp) { c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill(); } }
    c.restore();
    if (o.border !== false) { c.strokeStyle = dark ? '#475569' : '#cbd5e1'; c.lineWidth = 1; c.strokeRect(o.x, o.y, o.w, o.h); }
  }
  function drawStroke(c, o) {
    const p = o._pred && o._pred.length ? o.pts.concat(o._pred) : o.pts; if (!p.length) return; c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = o.color;
    switch (o.tool) {
      case 'marker': {
        // keçə uclu marker: enli, bir az şəffaf, kənarları düz
        c.globalAlpha = 0.72; c.lineCap = 'square'; c.lineJoin = 'bevel'; c.lineWidth = o.size; strokeO(c, o, p); break;
      }
      case 'hl': {
        c.globalAlpha = 0.33; c.globalCompositeOperation = 'multiply'; c.lineCap = 'butt'; c.lineJoin = 'bevel'; c.lineWidth = o.size; strokeO(c, o, p); break;
      }
      case 'brush': {
        // fırça: basqıya görə çox qalınlaşıb incəlir, başı və sonu sivri
        ribbonO(c, o, p, 0.1, 1.9, 8, 2); break;
      }
      case 'pencil': {
        // karandaş: dənəli, açıq, qrafit kimi
        c.lineWidth = Math.max(o.size * 1.1, 1.2); c.globalAlpha = 0.55; strokeO(c, o, p);
        c.globalAlpha = 0.9; c.strokeStyle = grain(c, o.color); c.lineWidth = Math.max(o.size * 1.6, 1.6); strokeO(c, o, p);
        break;
      }
      case 'callig': {
        const nx = Math.cos(-Math.PI / 4) * o.size / 2, ny = Math.sin(-Math.PI / 4) * o.size / 2;
        c.lineWidth = 0.8;
        for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; c.beginPath(); c.moveTo(a[0] + nx, a[1] + ny); c.lineTo(b[0] + nx, b[1] + ny); c.lineTo(b[0] - nx, b[1] - ny); c.lineTo(a[0] - nx, a[1] - ny); c.closePath(); c.fill(); c.stroke(); }
        if (p.length === 1) { c.beginPath(); c.moveTo(p[0][0] + nx, p[0][1] + ny); c.lineTo(p[0][0] - nx, p[0][1] - ny); c.lineWidth = 2; c.stroke(); }
        break;
      }
      default: {
        // qələm: təmiz, basqıya görə yüngülcə dəyişən xətt, ucları azca incə
        ribbonO(c, o, p, 0.75, 1.2, 2, 2);
      }
    }
    c.restore();
  }
  const unitLen = () => A.page().bg.spacing || 40;
  const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  function polyAngles(pts, closed) {
    const n = pts.length, res = []; let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const sgn = area >= 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const v = pts[i], pv = pts[(i - 1 + n) % n], nx = pts[(i + 1) % n];
      const a1 = Math.atan2(pv[1] - v[1], pv[0] - v[0]), a2 = Math.atan2(nx[1] - v[1], nx[0] - v[0]);
      let d = a1 - a2; while (d < 0) d += TAU; while (d >= TAU) d -= TAU; // a2-dən a1-ə saat əqrəbi istiqamətində
      let start = a2, end = a1, deg = d;
      if (closed) { if (sgn < 0) { start = a1; end = a2; deg = TAU - d; } } else if (d > Math.PI) { start = a1; end = a2; deg = TAU - d; }
      if (closed && deg > TAU) deg -= TAU;
      res.push({ i, start, end, deg: deg * 180 / Math.PI, v, l: Math.min(U.dist(v, pv), U.dist(v, nx)) });
    }
    return res;
  }
  function lineHit(o, a, dir) { // a nöqtəsindən dir istiqamətində şüanın çoxbucaqlı ilə kəsişməsi
    let best = null, bt = 1e18; const n = o.pts.length;
    for (let i = 0; i < n; i++) { const p = o.pts[i], q = o.pts[(i + 1) % n]; const ex = q[0] - p[0], ey = q[1] - p[1]; const den = dir[0] * ey - dir[1] * ex; if (Math.abs(den) < 1e-9) continue; const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dir[1] - (p[1] - a[1]) * dir[0]) / den; if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < bt) { bt = t; best = [a[0] + dir[0] * t, a[1] + dir[1] * t]; } }
    return best;
  }
  function drawAux(c, o, ax) {
    const P = o.pts, n = P.length, v = P[ax.v % n]; if (!v) return;
    c.save(); c.strokeStyle = ax.k === 'height' ? '#2563eb' : ax.k === 'median' ? '#16a34a' : '#e11d48'; c.fillStyle = c.strokeStyle; c.lineWidth = Math.max(2, o.lw * 0.8); c.setLineDash([]);
    const prev = P[(ax.v - 1 + n) % n], next = P[(ax.v + 1) % n]; let end = null;
    if (ax.k === 'bisector') { const u1 = [prev[0] - v[0], prev[1] - v[1]], u2 = [next[0] - v[0], next[1] - v[1]]; const l1 = Math.hypot(...u1), l2 = Math.hypot(...u2); let d = [u1[0] / l1 + u2[0] / l2, u1[1] / l1 + u2[1] / l2]; if (!U.inPoly([v[0] + d[0] * 2, v[1] + d[1] * 2], P)) d = [-d[0], -d[1]]; end = lineHit(o, v, d); }
    else if (n === 3) {
      const a = P[(ax.v + 1) % 3], b = P[(ax.v + 2) % 3];
      if (ax.k === 'median') end = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      else { const ex = b[0] - a[0], ey = b[1] - a[1], t = ((v[0] - a[0]) * ex + (v[1] - a[1]) * ey) / (ex * ex + ey * ey); end = [a[0] + ex * t, a[1] + ey * t]; if (t < 0 || t > 1) { c.save(); c.setLineDash([6, 5]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(...(t < 0 ? a : b)); c.lineTo(...end); c.stroke(); c.restore(); }
        const ux = ex / Math.hypot(ex, ey), uy = ey / Math.hypot(ex, ey), hx = v[0] - end[0], hy = v[1] - end[1], hl = Math.hypot(hx, hy) || 1, s = 12; c.beginPath(); c.moveTo(end[0] + ux * s, end[1] + uy * s); c.lineTo(end[0] + ux * s + hx / hl * s, end[1] + uy * s + hy / hl * s); c.lineTo(end[0] + hx / hl * s, end[1] + hy / hl * s); c.lineWidth = 1.5; c.stroke(); }
    }
    if (end) { c.beginPath(); c.moveTo(v[0], v[1]); c.lineTo(end[0], end[1]); c.lineWidth = Math.max(2, o.lw * 0.8); c.stroke(); c.beginPath(); c.arc(end[0], end[1], 3.5, 0, TAU); c.fill(); c.font = '800 18px Manrope'; c.fillText({ bisector: 'l', median: 'm', height: 'h' }[ax.k], (v[0] + end[0]) / 2 + 8, (v[1] + end[1]) / 2 - 6); }
    c.restore();
  }
  function drawPoly(c, o) {
    const P = o.pts; if (P.length < 2) return;
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (!o.open) c.closePath();
    if (o.fill && !o.open) { c.fillStyle = o.fill; c.globalAlpha = o.fillAlpha != null ? o.fillAlpha : 0.55; c.fill(); c.globalAlpha = 1; }
    c.strokeStyle = o.stroke; c.lineWidth = o.lw; c.stroke();
    const cen = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
    if (o.aux) o.aux.forEach(ax => drawAux(c, o, ax));
    if (o.showAngles) {
      polyAngles(P, !o.open).forEach(a => {
        const r = U.clamp(a.l * 0.22, 14, 34); c.strokeStyle = '#7c3aed'; c.fillStyle = '#7c3aed'; c.lineWidth = 2;
        const right = Math.abs(a.deg - 90) < 0.6;
        if (right) { const u = [Math.cos(a.start), Math.sin(a.start)], w = [Math.cos(a.end), Math.sin(a.end)], s = r * 0.7; c.beginPath(); c.moveTo(a.v[0] + u[0] * s, a.v[1] + u[1] * s); c.lineTo(a.v[0] + u[0] * s + w[0] * s, a.v[1] + u[1] * s + w[1] * s); c.lineTo(a.v[0] + w[0] * s, a.v[1] + w[1] * s); c.stroke(); }
        else { c.beginPath(); c.arc(a.v[0], a.v[1], r, a.start, a.start + a.deg * Math.PI / 180); c.stroke(); }
        const mid = a.start + a.deg * Math.PI / 360; c.font = '700 15px Manrope'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(Math.round(a.deg) + '°', a.v[0] + Math.cos(mid) * (r + 18), a.v[1] + Math.sin(mid) * (r + 18));
      });
    }
    if (o.showSides) {
      c.fillStyle = '#0d9488'; c.font = '700 15px Manrope'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const n = P.length; for (let i = 0; i < (o.open ? n - 1 : n); i++) { const a = P[i], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const nx = -(b[1] - a[1]), ny = b[0] - a[0], nl = Math.hypot(nx, ny) || 1; let s = 16; if (U.dist([m[0] + nx / nl * s, m[1] + ny / nl * s], cen) < U.dist(m, cen)) s = -s; c.fillText(fmt(U.dist(a, b) / unitLen()), m[0] + nx / nl * s, m[1] + ny / nl * s); }
    }
    if (o.labels) {
      c.fillStyle = o.stroke; c.font = '800 19px Manrope'; c.textAlign = 'center'; c.textBaseline = 'middle';
      P.forEach((p, i) => { const dx = p[0] - cen[0], dy = p[1] - cen[1], l = Math.hypot(dx, dy) || 1; c.fillText((o.names && o.names[i]) || 'ABCDEFGHIJKLMNOP'[i], p[0] + dx / l * 18, p[1] + dy / l * 18); });
    }
    c.restore();
  }
  function drawLine(c, o) {
    const a = o.a, b = o.b; c.save(); c.strokeStyle = c.fillStyle = o.color; c.lineWidth = o.lw; c.lineCap = 'round';
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = U.dist(a, b), head = (s) => { c.beginPath(); c.moveTo(...s.p); c.lineTo(s.p[0] - 6 * s.k * Math.cos(s.a - 0.45), s.p[1] - 6 * s.k * Math.sin(s.a - 0.45)); c.lineTo(s.p[0] - 6 * s.k * Math.cos(s.a + 0.45), s.p[1] - 6 * s.k * Math.sin(s.a + 0.45)); c.closePath(); c.fill(); };
    const k = Math.max(2.5, o.lw);
    c.translate(a[0], a[1]); c.rotate(ang);
    const seg = (y, dash) => { c.setLineDash(dash || []); c.beginPath(); c.moveTo(0, y); c.lineTo(L, y); c.stroke(); c.setLineDash([]); };
    switch (o.kind) {
      case 'arrow': seg(0); c.rotate(-ang); c.translate(-a[0], -a[1]); head({ p: b, a: ang, k }); break;
      case 'dim': {
        seg(0); c.lineWidth = Math.max(1.5, o.lw * 0.7); c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 10); c.moveTo(L, -10); c.lineTo(L, 10); c.stroke();
        c.rotate(-ang); c.translate(-a[0], -a[1]); head({ p: b, a: ang, k: k * 0.8 }); head({ p: a, a: ang + Math.PI, k: k * 0.8 });
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.translate(m[0], m[1]); let ra = ang; if (ra > Math.PI / 2 || ra < -Math.PI / 2) ra += Math.PI; c.rotate(ra);
        c.font = `800 ${Math.max(16, o.lw * 6)}px Manrope`; c.textAlign = 'center'; c.textBaseline = 'bottom'; const txt = o.label || fmt(L / unitLen()); const tw = c.measureText(txt).width; c.fillStyle = '#ffffffcc'; c.fillRect(-tw / 2 - 4, -26, tw + 8, 22); c.fillStyle = o.color; c.fillText(txt, 0, -6); break;
      }
      case 'subj': seg(0); break;
      case 'pred': seg(-o.lw * 1.4); seg(o.lw * 1.4); break;
      case 'obj': seg(0, [o.lw * 4, o.lw * 3]); break;
      case 'adv': seg(0, [o.lw * 6, o.lw * 2.5, o.lw * 1, o.lw * 2.5]); break;
      case 'attr': { c.beginPath(); c.moveTo(0, 0); const wl = Math.max(10, o.lw * 5); for (let x = 0; x <= L; x += 2) c.lineTo(x, -Math.sin(x / wl * Math.PI) * o.lw * 1.6); c.stroke(); break; }
      default: seg(0);
    }
    c.restore();
  }
  function wrap(c, text, maxW) { const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out; }
  function drawPerson(c, o) {
    c.save(); c.fillStyle = '#fff'; c.strokeStyle = '#d6dae1'; c.lineWidth = 2; c.shadowColor = '#0002'; c.shadowBlur = 10; rr(c, o.x, o.y, o.w, o.h, 16); c.fill(); c.shadowBlur = 0; c.stroke();
    const ph = o.h - 24, pw = ph * 0.78, px = o.x + 12, py = o.y + 12;
    c.save(); rr(c, px, py, pw, ph, 10); c.clip();
    const e = o.photo && getImg(o.photo);
    if (e) { const r = Math.max(pw / e.w, ph / e.h); c.drawImage(e.img, px + (pw - e.w * r) / 2, py + (ph - e.h * r) / 2, e.w * r, e.h * r); }
    else { c.fillStyle = '#e5e7eb'; c.fillRect(px, py, pw, ph); c.fillStyle = '#9ca3af'; c.beginPath(); c.arc(px + pw / 2, py + ph * 0.38, pw * 0.22, 0, TAU); c.fill(); c.beginPath(); c.ellipse(px + pw / 2, py + ph * 0.95, pw * 0.42, ph * 0.33, 0, Math.PI, 0); c.fill(); c.fillStyle = '#6b7280'; c.font = `700 ${Math.max(10, pw * 0.08)}px Manrope`; c.textAlign = 'center'; c.fillText('Şəkil əlavə edin', px + pw / 2, py + ph - 8); }
    c.restore();
    const tx = px + pw + 16, tw = o.w - (tx - o.x) - 14; c.fillStyle = '#1b1d22'; c.textAlign = 'left'; c.textBaseline = 'top';
    const fs = o.h * 0.12; c.font = `800 ${fs}px Manrope`; let y = o.y + 16; for (const l of wrap(c, o.name, tw)) { c.fillText(l, tx, y); y += fs * 1.15; }
    c.fillStyle = '#ff5a1f'; c.font = `800 ${fs * 0.75}px Manrope`; c.fillText(o.years, tx, y + 2); y += fs * 1.1;
    c.fillStyle = '#374151'; c.font = `600 ${fs * 0.62}px Manrope`; for (const l of wrap(c, o.works, tw)) { if (y > o.y + o.h - fs * 0.6) break; c.fillText(l, tx, y); y += fs * 0.8; }
    c.restore();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  A.rr = rr;
  /* qrafik */
  function nice(range, n) { const raw = range / n, m = 10 ** Math.floor(Math.log10(raw)), f = raw / m; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * m; }
  function graphRange(o) {
    const xr = o.xr || [-10, 10]; if (o.yr) return [xr, o.yr];
    const ys = [];
    for (const e of o.exprs || []) { let f; try { f = U.compileExpr(e.f); } catch (er) { continue; } for (let i = 0; i <= 400; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / 400; const y = f(x); if (isFinite(y)) ys.push(y); } }
    if (!ys.length) { const r = (xr[1] - xr[0]) * o.h / o.w / 2; return [xr, [-r, r]]; }
    ys.sort((a, b) => a - b); let lo = ys[Math.floor(ys.length * 0.02)], hi = ys[Math.ceil(ys.length * 0.98) - 1];
    if (ys[0] >= lo - (hi - lo) * 0.25) lo = ys[0]; if (ys[ys.length - 1] <= hi + (hi - lo) * 0.25) hi = ys[ys.length - 1];
    lo = Math.min(lo, 0); hi = Math.max(hi, 0); if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
    const pad = (hi - lo) * 0.12; return [xr, [lo - pad, hi + pad]];
  }
  A.graphRange = graphRange;
  function drawGraph(c, o) {
    c.save(); c.fillStyle = '#fff'; c.strokeStyle = '#cfd5de'; c.lineWidth = 1.5; rr(c, o.x, o.y, o.w, o.h, 10); c.fill(); c.stroke(); c.clip();
    const [xr, yr] = graphRange(o), X = x => o.x + (x - xr[0]) / (xr[1] - xr[0]) * o.w, Y = y => o.y + o.h - (y - yr[0]) / (yr[1] - yr[0]) * o.h;
    const sx = nice(xr[1] - xr[0], 10), sy = nice(yr[1] - yr[0], 8);
    c.lineWidth = 1; c.strokeStyle = '#e5eaf0'; c.font = '600 12px Manrope'; c.fillStyle = '#6b7280';
    for (let x = Math.ceil(xr[0] / sx) * sx; x <= xr[1]; x += sx) { c.beginPath(); c.moveTo(X(x), o.y); c.lineTo(X(x), o.y + o.h); c.stroke(); }
    for (let y = Math.ceil(yr[0] / sy) * sy; y <= yr[1]; y += sy) { c.beginPath(); c.moveTo(o.x, Y(y)); c.lineTo(o.x + o.w, Y(y)); c.stroke(); }
    const ax = U.clamp(X(0), o.x, o.x + o.w), ay = U.clamp(Y(0), o.y, o.y + o.h);
    c.strokeStyle = '#1b1d22'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x, ay); c.lineTo(o.x + o.w, ay); c.moveTo(ax, o.y + o.h); c.lineTo(ax, o.y); c.stroke();
    c.fillStyle = '#1b1d22'; c.beginPath(); c.moveTo(o.x + o.w, ay); c.lineTo(o.x + o.w - 12, ay - 6); c.lineTo(o.x + o.w - 12, ay + 6); c.fill(); c.beginPath(); c.moveTo(ax, o.y); c.lineTo(ax - 6, o.y + 12); c.lineTo(ax + 6, o.y + 12); c.fill();
    c.font = '800 16px Manrope'; c.fillText('x', o.x + o.w - 16, ay - 10); c.fillText('y', ax + 10, o.y + 18);
    c.font = '600 12px Manrope'; c.fillStyle = '#4b5563'; c.textAlign = 'center';
    const lab = v => (Math.abs(v) < 1e-9 ? 0 : +v.toPrecision(6)).toString().replace('.', ',');
    for (let x = Math.ceil(xr[0] / sx) * sx; x <= xr[1]; x += sx) if (Math.abs(x) > sx / 2) c.fillText(lab(x), X(x), ay + 15);
    c.textAlign = 'right'; for (let y = Math.ceil(yr[0] / sy) * sy; y <= yr[1]; y += sy) if (Math.abs(y) > sy / 2) c.fillText(lab(y), ax - 5, Y(y) + 4);
    let ly = o.y + 12;
    for (const e of o.exprs || []) {
      let f; try { f = U.compileExpr(e.f); } catch (er) { c.fillStyle = '#e11d48'; c.textAlign = 'left'; c.font = '700 14px Manrope'; c.fillText('Xəta: ' + e.f, o.x + 10, ly + 14); ly += 22; continue; }
      c.strokeStyle = e.c || '#2563eb'; c.lineWidth = 3; c.beginPath(); let pen = false, py = 0;
      const N = Math.max(200, Math.round(o.w)); for (let i = 0; i <= N; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / N, y = f(x), sy2 = Y(y); if (!isFinite(y) || (pen && Math.abs(sy2 - py) > o.h * 1.5)) { pen = false; continue; } if (pen) c.lineTo(X(x), sy2); else c.moveTo(X(x), sy2); pen = true; py = sy2; }
      c.stroke(); c.fillStyle = e.c || '#2563eb'; c.textAlign = 'left'; c.font = '800 15px Manrope'; c.fillText('y = ' + e.f, o.x + 10, ly + 14); ly += 22;
    }
    c.restore();
  }
  A.drawObj = function (c, o, z, now) {
    const t = o.type;
    if (t === 'stroke') return drawStroke(c, o);
    if (t === 'poly') return drawPoly(c, o);
    if (t === 'line') return drawLine(c, o);
    const rot = o.rot || 0;
    if (rot) { c.save(); c.translate(o.x + o.w / 2, o.y + o.h / 2); c.rotate(rot); c.translate(-(o.x + o.w / 2), -(o.y + o.h / 2)); }
    switch (t) {
      case 'ellipse': {
        c.save(); c.beginPath(); c.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.abs(o.w / 2), Math.abs(o.h / 2), 0, 0, TAU);
        if (o.fill) { c.fillStyle = o.fill; c.globalAlpha = o.fillAlpha != null ? o.fillAlpha : 0.55; c.fill(); c.globalAlpha = 1; }
        c.strokeStyle = o.stroke; c.lineWidth = o.lw; c.stroke();
        const cx = o.x + o.w / 2, cy = o.y + o.h / 2; c.fillStyle = '#e11d48'; c.strokeStyle = '#e11d48'; c.lineWidth = 2.4; c.font = '800 18px Manrope'; c.textAlign = 'center';
        if (o.showCenter || o.showRadius || o.showDiam) { c.beginPath(); c.arc(cx, cy, 4, 0, TAU); c.fill(); c.fillText('O', cx - 12, cy - 10); }
        if (o.showRadius) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(o.x + o.w, cy); c.stroke(); c.fillText('r', cx + o.w / 4, cy - 8); }
        if (o.showDiam) { c.strokeStyle = '#2563eb'; c.fillStyle = '#2563eb'; c.beginPath(); c.moveTo(cx - (o.w / 2) * 0.7071, cy + (o.h / 2) * 0.7071); c.lineTo(cx + (o.w / 2) * 0.7071, cy - (o.h / 2) * 0.7071); c.stroke(); c.fillText('d', cx - o.w * 0.18, cy + o.h * 0.1); }
        c.restore(); break;
      }
      case 'text': {
        c.save(); c.fillStyle = o.color; c.font = `${o.bold ? 800 : 600} ${o.size}px Manrope, Arial`; c.textBaseline = 'top';
        String(o.text).split('\n').forEach((l, i) => c.fillText(l, o.x, o.y + i * o.size * 1.25)); c.restore(); break;
      }
      case 'image': {
        if (o.sheet) { drawSheet(c, o); break; }
        const e = getImg(o.img);
        if (!e) { c.fillStyle = '#f1f5f9'; c.fillRect(o.x, o.y, o.w, o.h); break; }
        let src = e.img;
        if (o.pdf) { const need = o.w * z * DPR; const hi = HI.get(o.img); if (hi && hi.w >= need * 0.8) src = hi.img; else if (need > e.w * 1.25) { if (hi) src = hi.img; clearTimeout(o._hiT); const want = Math.min(need * 1.3, 5000); o._hiT = setTimeout(() => hiRes(o, want), 300); } }
        c.save(); c.imageSmoothingQuality = 'high';
        if (o.src) { const iw = src.width, ih = src.height; c.drawImage(src, o.src.x * iw, o.src.y * ih, Math.max(1, o.src.w * iw), Math.max(1, o.src.h * ih), o.x, o.y, o.w, o.h); } else c.drawImage(src, o.x, o.y, o.w, o.h);
        c.restore();
        if (o.border) { c.strokeStyle = '#cbd5e1'; c.lineWidth = 1; c.strokeRect(o.x, o.y, o.w, o.h); }
        break;
      }
      case 'icon': { const im = getIcon(o.key); if (im) c.drawImage(im, o.x, o.y, o.w, o.h); else { c.fillStyle = '#f1f5f9'; c.fillRect(o.x, o.y, o.w, o.h); } break; }
      case 'solid': SOLIDS.draw(c, o, z); break;
      case 'graph': drawGraph(c, o); break;
      case 'ptable': c.drawImage(PT.render(), o.x, o.y, o.w, o.h); break;
      case 'sim': { const d = SIM.DEF[o.kind]; if (!d) break; const tt = o.play === false ? (o._tp || 0) : ((now || performance.now()) - (o._t0 || 0)) / 1000; if (!o._t0) o._t0 = (now || performance.now()); d.draw(c, o, tt, () => A.render()); break; }
      case 'map': { const m = SIM.renderMap(o.kind, () => { A.render(); A.thumbDirty(); }); if (m && m !== 'loading') c.drawImage(m, o.x, o.y, o.w, o.h); else { c.fillStyle = '#e0f2fe'; c.fillRect(o.x, o.y, o.w, o.h); c.fillStyle = '#1e3a8a'; c.font = '700 20px Manrope'; c.textAlign = 'center'; c.fillText('Xəritə hazırlanır…', o.x + o.w / 2, o.y + o.h / 2); } break; }
      case 'person': drawPerson(c, o); break;
      case 'sheet': c.save(); c.shadowColor = '#0003'; c.shadowBlur = 16; c.fillStyle = '#fff'; c.fillRect(o.x, o.y, o.w, o.h); c.restore(); break;
    }
    if (rot) c.restore();
  };

  /* ---------------- sərhədlər və toxunma yoxlaması ---------------- */
  A.bounds = function (o) {
    if (o.type === 'stroke') { if (!o.pts.length) return { x: 0, y: 0, w: 0, h: 0 }; const k = sKey(o); if (o._bk === k) return o._bb; const b = U.bbox(o.pts); const p = o.size / 2; o._bk = k; return (o._bb = { x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p }); }
    if (o.type === 'poly') return U.bbox(o.pts);
    if (o.type === 'line') { const b = U.bbox([o.a, o.b]); return { x: b.x - 6, y: b.y - 6, w: b.w + 12, h: b.h + 12 }; }
    if (o.rot) { const c = [o.x + o.w / 2, o.y + o.h / 2]; return U.bbox([[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]].map(p => U.rot(p, c, o.rot))); }
    return { x: o.x, y: o.y, w: o.w, h: o.h };
  };
  A.hit = function (o, p, tol) {
    if (o.type === 'stroke') { const pts = o.pts, r = tol + o.size / 2; if (pts.length === 1) return U.dist(p, pts[0]) < r; for (let i = 1; i < pts.length; i++) if (U.segDist(p, pts[i - 1], pts[i]) < r) return true; return false; }
    if (o.type === 'poly') { if (!o.open && U.inPoly(p, o.pts)) return true; const n = o.pts.length; for (let i = 0; i < (o.open ? n - 1 : n); i++) if (U.segDist(p, o.pts[i], o.pts[(i + 1) % n]) < tol + o.lw) return true; return false; }
    if (o.type === 'line') return U.segDist(p, o.a, o.b) < tol + o.lw * 2;
    let q = p; if (o.rot) q = U.rot(p, [o.x + o.w / 2, o.y + o.h / 2], -o.rot);
    return q[0] >= o.x - tol && q[0] <= o.x + o.w + tol && q[1] >= o.y - tol && q[1] <= o.y + o.h + tol;
  };
  A.topAt = (p, tol, includeLocked) => { const objs = A.page().objs; for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (o.locked && !includeLocked) continue; if (A.hit(o, p, tol)) return o; } return null; };
  A.byId = id => A.page().objs.find(o => o.id === id);

  /* ---------------- obyekt hərəkətləri ---------------- */
  A.moveObj = (o, dx, dy) => {
    if (o.type === 'stroke' || o.type === 'poly') o.pts.forEach(p => { p[0] += dx; p[1] += dy; });
    else if (o.type === 'line') { o.a[0] += dx; o.a[1] += dy; o.b[0] += dx; o.b[1] += dy; }
    else { o.x += dx; o.y += dy; }
  };
  A.scaleObj = (o, ox, oy, sx, sy) => {
    const f = p => { p[0] = ox + (p[0] - ox) * sx; p[1] = oy + (p[1] - oy) * sy; };
    if (o.type === 'stroke') { o.pts.forEach(f); o.size = Math.max(0.5, o.size * Math.sqrt(Math.abs(sx * sy))); }
    else if (o.type === 'poly') o.pts.forEach(f);
    else if (o.type === 'line') { f(o.a); f(o.b); }
    else { const p = [o.x, o.y]; f(p); o.x = p[0]; o.y = p[1]; o.w *= sx; o.h *= sy; if (o.type === 'text') o.size *= Math.sqrt(sx * sy); if (o.w < 0) { o.x += o.w; o.w = -o.w; } if (o.h < 0) { o.y += o.h; o.h = -o.h; } }
  };
  A.rotateObj = (o, cx, cy, da) => {
    if (o.type === 'poly' || o.type === 'stroke') o.pts.forEach(p => { const q = U.rot(p, [cx, cy], da); p[0] = q[0]; p[1] = q[1]; });
    else if (o.type === 'line') { const a = U.rot(o.a, [cx, cy], da), b = U.rot(o.b, [cx, cy], da); o.a = a; o.b = b; }
    else o.rot = (o.rot || 0) + da;
  };

  /* ---------------- geri al / irəli ---------------- */
  const snap = () => JSON.stringify(A.page().objs, (k, v) => k.startsWith('_') ? undefined : v);
  A.commit = () => { const pg = A.page(); pg.undo.push(pg._last || '[]'); let tot = 0; for (const u of pg.undo) tot += u.length; while (pg.undo.length > 80 || (pg.undo.length > 8 && tot > 12e6)) tot -= pg.undo.shift().length; pg.redo = []; pg._last = snap(); A.changed(); };
  A.undo = () => { const pg = A.page(); if (!pg.undo.length) return; pg.redo.push(snap()); pg.objs = JSON.parse(pg.undo.pop()); pg._last = snap(); SEL.clear(); A.changed(); A.onSel(); };
  A.redo = () => { const pg = A.page(); if (!pg.redo.length) return; pg.undo.push(snap()); pg.objs = JSON.parse(pg.redo.pop()); pg._last = snap(); SEL.clear(); A.changed(); A.onSel(); };
  A.baseline = () => { A.page()._last = snap(); };

  /* ---------------- çəkmə dövrü ---------------- */
  let raf = 0, live = null, overlay = null; const LASER = [], MAGIC = [];
  A.magicStart = o => { const e = { o, end: null }; MAGIC.push(e); A.render(); return e; };
  A.magicEnd = e => { e.end = performance.now(); A.render(); };
  A.magicClear = () => { MAGIC.length = 0; A.render(); };
  A.setLive = l => { live = l; renderLive(); };
  A.setOverlay = f => { overlay = f; A.render(); };
  A.laser = (x, y) => { LASER.push([x, y, performance.now()]); A.render(); };
  // yazarkən lövhənin qalan hissəsi yenidən çəkilmir: hazır şəkildən götürülür, üstünə yalnız yazılan xətt çəkilir
  let baseCv = null, baseOk = false, baseKey = '';
  A.render = () => { baseOk = false; if (!raf) raf = requestAnimationFrame(frame); };
  const renderLive = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0; const pg = A.page(), cam = pg.cam;
    const key = cam.x + ',' + cam.y + ',' + cam.z + ',' + cv.width + ',' + cv.height + ',' + ST.cur + ',' + (A.transparentWindow ? 1 : 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    let anim = false;
    if (baseOk && baseKey === key && baseCv) {
      ctx.drawImage(baseCv, 0, 0);
      ctx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, -cam.x * cam.z * DPR, -cam.y * cam.z * DPR);
    } else {
      if (!A.transparentWindow) drawBg(ctx, pg.bg, cam, cv.width, cv.height, DPR);
      ctx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, -cam.x * cam.z * DPR, -cam.y * cam.z * DPR);
      const vr = A.viewRect(), vb = { x: vr.x - 50, y: vr.y - 50, w: vr.w + 100, h: vr.h + 100 };
      const bgl = A.transparentWindow ? A.bgLayer(pg) : null;
      for (const o of pg.objs) {
        if (o._hidden || (bgl && bgl.has(o.id))) continue;
        const b = A.bounds(o); if (!U.rectsHit(b, vb)) continue;
        try { A.drawObj(ctx, o, cam.z, now); } catch (e) { console.warn(e); }
        if (o.type === 'sim' && o.play !== false) anim = true;
      }
      if (live && !anim) {
        try {
          if (!baseCv) baseCv = document.createElement('canvas');
          if (baseCv.width !== cv.width || baseCv.height !== cv.height) { baseCv.width = cv.width; baseCv.height = cv.height; }
          const bx = baseCv.getContext('2d'); bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, baseCv.width, baseCv.height); bx.drawImage(cv, 0, 0); baseOk = true; baseKey = key;
        } catch (e) { baseOk = false; }
      } else baseOk = false;
    }
    if (live) { try { A.drawObj(ctx, live, cam.z, now); } catch (e) { } }
    if (overlay) overlay(ctx, cam.z);
    if (A.onFrameScreen) { ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); try { A.onFrameScreen(ctx); } catch (e) { } ctx.restore(); }
    // lazer
    const tnow = performance.now(); while (LASER.length && tnow - LASER[0][2] > 1100) LASER.shift();
    if (LASER.length) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = ST.laserColor; ctx.shadowBlur = 16 / cam.z;
      for (let i = 1; i < LASER.length; i++) { const a = LASER[i - 1], b = LASER[i]; const al = 1 - (tnow - b[2]) / 1100; if (b[2] - a[2] > 120) continue; ctx.globalAlpha = Math.max(0, al); ctx.strokeStyle = ST.laserColor; ctx.lineWidth = 6 / cam.z; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      const l = LASER[LASER.length - 1]; ctx.globalAlpha = 1; ctx.fillStyle = ST.laserColor; ctx.beginPath(); ctx.arc(l[0], l[1], 7 / cam.z, 0, TAU); ctx.fill(); ctx.restore(); anim = true;
    }
    // sehrli qələm: yazılar bir neçə saniyədən sonra özü silinir
    if (MAGIC.length) {
      const hold = ST.magic.sec * 1000, FADE = 700, active = MAGIC.some(e => e.end == null);
      const lastEnd = Math.max(...MAGIC.map(e => e.end || 0));
      for (let i = MAGIC.length - 1; i >= 0; i--) {
        const e = MAGIC[i]; const fs = ST.magic.together ? (active ? Infinity : lastEnd + hold) : (e.end == null ? Infinity : e.end + hold);
        const al = tnow < fs ? 1 : 1 - (tnow - fs) / FADE;
        if (al <= 0) { MAGIC.splice(i, 1); continue; }
        ctx.save(); ctx.globalAlpha = al; ctx.shadowColor = e.o.color; ctx.shadowBlur = 10 / cam.z; drawStroke(ctx, e.o); ctx.restore();
      }
      if (MAGIC.length) anim = true;
    }
    if (SEL.size) drawSel(ctx, cam.z);
    if (anim) A.render();
  }
  /* seçim çərçivəsi və tutacaqlar */
  A.handles = function () {
    const z = A.page().cam.z, r = 11 / z; const ids = [...SEL]; if (!ids.length) return [];
    const objs = ids.map(A.byId).filter(Boolean); if (!objs.length) return [];
    const H = [];
    if (objs.length === 1) {
      const o = objs[0];
      if (o.type === 'poly') { const d = Math.max(o.lw * 0.8, 4.5 / z); o.pts.forEach((p, i) => H.push({ k: 'v', i, x: p[0], y: p[1], r, d })); const b = U.bbox(o.pts); H.push({ k: 'rot', x: b.x + b.w / 2, y: b.y - 36 / z, r }); return H; }
      if (o.type === 'line') { const d = Math.max(o.lw * 0.6, 3 / z); H.push({ k: 'a', x: o.a[0], y: o.a[1], r, d }, { k: 'b', x: o.b[0], y: o.b[1], r, d }); return H; }
      if (A.isBox(o)) {
        const c = [o.x + o.w / 2, o.y + o.h / 2], R = o.rot || 0, P = (x, y) => U.rot([x, y], c, R);
        [['nw', o.x, o.y], ['ne', o.x + o.w, o.y], ['se', o.x + o.w, o.y + o.h], ['sw', o.x, o.y + o.h]].forEach(([k, x, y]) => { const p = P(x, y); H.push({ k, x: p[0], y: p[1], r }); });
        if (ROT.has(o.type)) { const p = P(o.x + o.w / 2, o.y - 36 / z); H.push({ k: 'rot', x: p[0], y: p[1], r }); }
        if (o.type === 'solid' || (o.type === 'sim' && SIM.DEF[o.kind] && SIM.DEF[o.kind].drag)) { const p = P(o.x + o.w / 2, o.y - 36 / z); H.push({ k: 'move', x: p[0], y: p[1], r: r * 1.3 }); }
        return H;
      }
    }
    const b = selBounds(); [['nw', b.x, b.y], ['ne', b.x + b.w, b.y], ['se', b.x + b.w, b.y + b.h], ['sw', b.x, b.y + b.h]].forEach(([k, x, y]) => H.push({ k, x, y, r }));
    return H;
  };
  function selBounds() { let bb = null; for (const id of SEL) { const o = A.byId(id); if (!o) continue; const b = A.bounds(o); bb = bb ? U.bbox([[bb.x, bb.y], [bb.x + bb.w, bb.y + bb.h], [b.x, b.y], [b.x + b.w, b.y + b.h]]) : b; } return bb || { x: 0, y: 0, w: 0, h: 0 }; }
  A.selBounds = selBounds;
  function drawSel(c, z) {
    c.save(); c.strokeStyle = '#ff5a1f'; c.lineWidth = 1.6 / z; c.setLineDash([6 / z, 4 / z]);
    for (const id of SEL) { const o = A.byId(id); if (!o) continue; if (A.isBox(o) && o.rot) { const cc = [o.x + o.w / 2, o.y + o.h / 2]; const P = [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]].map(p => U.rot(p, cc, o.rot)); c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.stroke(); } else { const b = A.bounds(o); c.strokeRect(b.x - 4 / z, b.y - 4 / z, b.w + 8 / z, b.h + 8 / z); } }
    c.setLineDash([]);
    for (const h of A.handles()) {
      c.beginPath(); c.arc(h.x, h.y, h.d || h.r * 0.75, 0, TAU); c.fillStyle = h.k === 'v' ? '#7c3aed' : '#fff'; c.fill(); c.strokeStyle = '#ff5a1f'; c.lineWidth = (h.d ? 1.2 : 2) / z; c.stroke();
      if (h.k === 'rot') { c.beginPath(); c.arc(h.x, h.y, h.r * 0.38, 0.4, TAU - 0.4); c.stroke(); }
      if (h.k === 'move') { c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(h.x, h.y, h.r * 0.75, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.beginPath(); const s = h.r * 0.45; c.moveTo(h.x - s, h.y); c.lineTo(h.x + s, h.y); c.moveTo(h.x, h.y - s); c.lineTo(h.x, h.y + s); c.stroke(); }
    }
    c.restore();
  }
  /* səhnəni ayrıca kətana çək (ixrac və qayçı üçün) */
  A.drawScene = function (c, page, rect, scale, opts) {
    opts = opts || {}; const cam = { x: rect.x, y: rect.y, z: scale };
    if (opts.bg !== false) drawBg(c, page.bg.type === 'transparent' ? Object.assign({}, page.bg, { type: 'plain', color: '#ffffff' }) : page.bg, cam, c.canvas.width, c.canvas.height, 1);
    else if (opts.white) { c.fillStyle = '#fff'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); }
    c.save(); c.setTransform(scale, 0, 0, scale, -rect.x * scale, -rect.y * scale);
    const now = performance.now();
    for (const o of page.objs) { if (opts.only && !opts.only.has(o.id)) continue; if (!U.rectsHit(A.bounds(o), rect)) continue; try { A.drawObj(c, o, scale, now); } catch (e) { } }
    c.restore();
  };
  // şəffaf ekranda lövhənin «fon qatı» gizlənir: kəsilən testlər, vərəqlər, açılan fayllar və üstlərindəki qeydlər
  A.bgLayer = page => {
    const base = page.objs.filter(o => o.cut || o.sheet || (o.type === 'image' && o.pdf)), ids = new Set(base.map(o => o.id)); if (!base.length) return ids;
    const boxes = base.map(o => A.bounds(o));
    for (const o of page.objs) { if (ids.has(o.id)) continue; const b = A.bounds(o), cx = b.x + b.w / 2, cy = b.y + b.h / 2; if (boxes.some(r => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)) ids.add(o.id); }
    return ids;
  };
  /* Şəffaf ekranın öz qatı: şəffaf ekran açılanda lövhədəki hər şey (yazılar, testlər, fayllar) fonla birlikdə gizlənir,
     orada yazılanlar ayrıca saxlanır; adi ekrana qayıdanda lövhə olduğu kimi geri gəlir. */
  A.layerTr = false;
  const strip = o => JSON.stringify(o, (k, v) => k.startsWith('_') ? undefined : v);
  function swapPage(p) {
    const a = p.objs; p.objs = p._other || []; p._other = a;
    const u = p.undo; p.undo = p._ou || []; p._ou = u; const r = p.redo; p.redo = p._or || []; p._or = r;
    p._last = strip(p.objs);
  }
  A.setLayer = on => { on = !!on; if (A.layerTr === on) return; ST.pages.forEach(swapPage); A.layerTr = on; A.render(); };
  A.normalObjs = p => (A.layerTr ? p._other : p.objs) || [];
  A.contentBounds = page => { let bb = null; for (const o of page.objs) { const b = A.bounds(o); bb = bb ? U.bbox([[bb.x, bb.y], [bb.x + bb.w, bb.y + bb.h], [b.x, b.y], [b.x + b.w, b.y + b.h]]) : b; } return bb; };

  /* ---------------- dəyişiklik və saxlama ---------------- */
  let saveT = 0, thumbT = 0;
  // saxlama və kiçik şəkillər yazı vaxtı işə düşmür: qələm qalxandan sonra edilir
  const whenIdle = fn => function run() { if (A.busy && A.busy()) return setTimeout(run, 600); fn(); };
  const saveIdle = whenIdle(() => A.save()), thumbIdle = whenIdle(() => A.onThumb && A.onThumb(ST.cur));
  A.changed = () => { A.render(); clearTimeout(saveT); saveT = setTimeout(saveIdle, 1500); A.thumbDirty(); };
  A.thumbDirty = () => { clearTimeout(thumbT); thumbT = setTimeout(thumbIdle, 700); };
  /* Dərslər arxivi: hər dərs ayrıca saxlanır (kv 'L:<id>'), siyahısı kv 'archive'-dadır, açıq dərs kv 'current'.
     Şəkillər və PDF-lər 'blobs' anbarında qalır, dərs onlara id ilə istinad edir. */
  const nowTitle = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `Dərs · ${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  A.lesson = { id: null, title: '', created: 0 };
  A.newLessonMeta = () => { A.lesson = { id: 'L' + U.uid(), title: nowTitle(), created: Date.now(), auto: true }; };
  let thumbAt = 0, lastThumb = null;
  function lessonThumb() {
    const pg0 = ST.pages.find(p => A.normalObjs(p).length) || ST.pages[0]; if (!pg0) return null; const pg = Object.assign({}, pg0, { objs: A.normalObjs(pg0) });
    const r = A.contentBounds(pg); if (!r) return null;
    const W = 320, H = 220, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = pg.bg && pg.bg.type !== 'transparent' && pg.bg.color ? pg.bg.color : '#ffffff'; x.fillRect(0, 0, W, H);
    const pad = 20, sc = Math.min(W / (r.w + pad * 2), H / (r.h + pad * 2)), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    // yuxarıdan başla: uzun PDF-in birinci səhifəsi görünsün
    const vh = H / sc, top = r.h + pad * 2 > vh ? r.y - pad : cy - vh / 2;
    try { A.drawScene(x, pg, { x: cx - W / sc / 2, y: top, w: W / sc, h: vh }, sc, {}); } catch (e) { }
    return c.toDataURL('image/jpeg', 0.72);
  }
  const hasContent = () => ST.pages.some(p => p.objs.length || (p._other && p._other.length));
  A.save = async (force) => {
    if (!A.lesson.id) A.newLessonMeta();
    const L = A.lesson;
    const data = { v: 1, id: L.id, title: L.title, created: L.created, cur: ST.cur, pen: ST.pen, eraser: ST.eraser, magic: ST.magic, ui: ST.ui, textSize: ST.textSize, stylusOnly: ST.stylusOnly,
      pages: ST.pages.map(p => {
        const norm = A.layerTr ? (p._other || []) : p.objs, tr = A.layerTr ? p.objs : (p._other || []);
        norm.forEach(o => { delete o.tr; }); tr.forEach(o => { o.tr = true; });
        return { id: p.id, bg: p.bg, cam: p.cam, objs: JSON.parse(strip(norm.concat(tr))) };
      }) };
    data.auto = !!L.auto; data.autoShape = ST.auto;
    await U.dbPut('kv', 'L:' + L.id, data);
    await U.dbPut('kv', 'current', L.id);
    const list = (await U.dbGet('kv', 'archive')) || [];
    let m = list.find(x => x.id === L.id);
    if (!hasContent()) { if (m && !force) { /* boşaldılmış dərs: siyahıda qalır */ } else if (!m) return; }
    if (force || Date.now() - thumbAt > 12000 || !m || !m.thumb) { lastThumb = lessonThumb(); thumbAt = Date.now(); }
    if (!m) { m = { id: L.id, created: L.created }; list.unshift(m); }
    Object.assign(m, { title: L.title, updated: Date.now(), pages: ST.pages.length, objs: ST.pages.reduce((n, p) => n + p.objs.length, 0) });
    if (lastThumb) m.thumb = lastThumb;
    list.sort((a, b) => (b.updated || 0) - (a.updated || 0));
    await U.dbPut('kv', 'archive', list);
  };
  function applyLesson(d) {
    ST.pages = d.pages.map(p => Object.assign(newPage(), p, { undo: [], redo: [] }));
    ST.pages.forEach(p => { p.bg = Object.assign(defBg(), p.bg); });
    ST.cur = Math.min(d.cur || 0, ST.pages.length - 1);
    if (d.pen) ST.pen = Object.assign(ST.pen, d.pen); if (d.magic) ST.magic = Object.assign(ST.magic, d.magic); if (d.ui) ST.ui = Object.assign(ST.ui, d.ui); if (d.eraser) ST.eraser = d.eraser; if (d.textSize) ST.textSize = d.textSize;
    ST.auto = d.autoShape !== undefined ? !!d.autoShape : !!d.auto; ST.stylusOnly = !!d.stylusOnly;
    ST.pages.forEach(p => { const all = p.objs || []; p.objs = all.filter(o => !o.tr); p._other = all.filter(o => o.tr); p._ou = []; p._or = []; p._last = JSON.stringify(p.objs); });
    A.layerTr = false; if (A.transparentWindow) A.setLayer(true);
    A.lesson = { id: d.id || ('L' + U.uid()), title: d.title || nowTitle(), created: d.created || Date.now(), auto: d.title ? !!d.auto : true };
    thumbAt = 0; lastThumb = null;
  }
  A.load = async () => {
    const id = await U.dbGet('kv', 'current');
    let d = id ? await U.dbGet('kv', 'L:' + id) : null;
    if (!d) { d = await U.dbGet('kv', 'lesson'); if (d) { d = Object.assign({}, d, { autoShape: !!d.auto, auto: true }); delete d.id; } } // köhnə versiyadan keçid
    if (!d || !d.pages || !d.pages.length) { A.newLessonMeta(); return false; }
    applyLesson(d);
    if (!id) { try { await A.save(true); await U.dbDel('kv', 'lesson'); } catch (e) { } }
    return true;
  };
  A.lessonData = async id => U.dbGet('kv', 'L:' + id);
  A.archiveList = async () => (await U.dbGet('kv', 'archive')) || [];
  A.openLesson = async id => { const d = await U.dbGet('kv', 'L:' + id); if (!d) return false; await A.save(true); applyLesson(d); await U.dbPut('kv', 'current', id); return true; };
  A.newLesson = async (skipSave) => {
    if (!skipSave) await A.save(true);
    const bg = JSON.parse(JSON.stringify(A.page().bg)); const p = newPage(); p.bg = bg; p._last = '[]'; p._other = [];
    ST.pages = [p]; ST.cur = 0; A.newLessonMeta(); thumbAt = 0; lastThumb = null;
    await U.dbPut('kv', 'current', A.lesson.id);
  };
  A.renameLesson = async (id, title) => {
    title = String(title || '').trim().slice(0, 80); if (!title) return;
    if (A.lesson.id === id) { A.lesson.title = title; A.lesson.auto = false; }
    const d = await U.dbGet('kv', 'L:' + id); if (d) { d.title = title; d.auto = false; await U.dbPut('kv', 'L:' + id, d); }
    const list = await A.archiveList(); const m = list.find(x => x.id === id); if (m) { m.title = title; await U.dbPut('kv', 'archive', list); }
  };
  A.deleteLesson = async id => {
    await U.dbDel('kv', 'L:' + id);
    const list = (await A.archiveList()).filter(x => x.id !== id); await U.dbPut('kv', 'archive', list);
  };
  // fayl açılanda dərsin adı avtomatikdirsə, faylın adı olur
  A.suggestTitle = name => { if (A.lesson.auto && name) { A.lesson.title = String(name).replace(/\.[^.]+$/, '').slice(0, 80); A.lesson.auto = false; } };
  A.newPage = newPage; A.defBg = defBg;
  A.addObj = (o, noCommit) => { o.id = o.id || U.uid(); A.page().objs.push(o); if (!noCommit) A.commit(); return o; };
  A.removeIds = ids => { const pg = A.page(); pg.objs = pg.objs.filter(o => !ids.has(o.id)); };

  window.addEventListener('resize', resize);
  A.init = () => { resize(); A.baseline(); };
  A.cv = cv;
  return A;
})();

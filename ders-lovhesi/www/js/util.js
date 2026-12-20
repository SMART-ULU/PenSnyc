/* Köməkçi funksiyalar: həndəsə, rənglər, ikonlar, yaddaş, düstur oxuyucu, fiqur tanıma */
var U = (function () {
  const U = {};
  U.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  U.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.el = (tag, attrs, html) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html != null) e.innerHTML = html; return e; };

  /* nöqtənin çoxbucaqlı daxilində olması */
  U.inPoly = (p, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if (((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])) c = !c;
    }
    return c;
  };
  U.segDist = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = U.clamp(t, 0, 1);
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  U.rot = (p, c, ang) => { const s = Math.sin(ang), co = Math.cos(ang), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * co - y * s, c[1] + x * s + y * co]; };
  U.bbox = pts => { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
  U.rectsHit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  /* Douglas-Peucker sadələşdirmə */
  U.simplify = (pts, eps) => {
    if (pts.length < 3) return pts.slice();
    let dmax = 0, idx = 0; const a = pts[0], b = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) { const d = U.segDist(pts[i], a, b); if (d > dmax) { dmax = d; idx = i; } }
    if (dmax > eps) { const l = U.simplify(pts.slice(0, idx + 1), eps), r = U.simplify(pts.slice(idx), eps); return l.slice(0, -1).concat(r); }
    return [a, b];
  };

  /* Əllə çəkilmiş xətti düzgün fiqura çevirmə */
  U.recognize = (raw) => {
    const pts = raw.map(p => [p[0], p[1]]);
    if (pts.length < 6) return null;
    let len = 0; for (let i = 1; i < pts.length; i++) len += U.dist(pts[i], pts[i - 1]);
    const bb = U.bbox(pts), diag = Math.hypot(bb.w, bb.h);
    if (diag < 12) return null;
    const ends = U.dist(pts[0], pts[pts.length - 1]);
    if (ends / len > 0.9) return { kind: 'line', a: pts[0], b: pts[pts.length - 1] };
    const closed = ends < Math.max(30, 0.22 * diag);
    if (!closed) {
      const s = U.simplify(pts, 0.05 * diag);
      if (s.length === 3) return { kind: 'polyline', pts: s };
      return null;
    }
    // dairə / ellips yoxlaması
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2, rx = bb.w / 2, ry = bb.h / 2;
    let err = 0; for (const p of pts) { const v = Math.hypot((p[0] - cx) / (rx || 1), (p[1] - cy) / (ry || 1)); err += Math.abs(v - 1); }
    err /= pts.length;
    const closedPts = pts.concat([pts[0]]);
    let s = U.simplify(closedPts, 0.06 * diag); s = s.slice(0, -1);
    // yaxın təpələri birləşdir
    const merged = []; for (const p of s) { if (!merged.length || U.dist(p, merged[merged.length - 1]) > 0.12 * diag) merged.push(p); }
    if (merged.length > 2 && U.dist(merged[0], merged[merged.length - 1]) < 0.12 * diag) merged.pop();
    if (err < 0.13 && (merged.length > 5 || merged.length < 3)) {
      if (Math.abs(rx - ry) / Math.max(rx, ry) < 0.18) { const r = (rx + ry) / 2; return { kind: 'ellipse', x: cx - r, y: cy - r, w: 2 * r, h: 2 * r }; }
      return { kind: 'ellipse', x: bb.x, y: bb.y, w: bb.w, h: bb.h };
    }
    if (merged.length === 4) {
      // düzbucaqlıya yaxındırsa düzəlt
      let ok = true; for (let i = 0; i < 4; i++) { const a = merged[(i + 3) % 4], b = merged[i], c = merged[(i + 1) % 4]; const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]]; const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2)); if (Math.abs(cos) > 0.26) ok = false; }
      if (ok) {
        const ang = Math.atan2(merged[1][1] - merged[0][1], merged[1][0] - merged[0][0]);
        const snap = Math.abs(Math.sin(2 * ang)) < 0.26 ? Math.round(ang / (Math.PI / 2)) * (Math.PI / 2) : ang;
        const c = [merged.reduce((s, p) => s + p[0], 0) / 4, merged.reduce((s, p) => s + p[1], 0) / 4];
        const loc = merged.map(p => U.rot(p, c, -snap));
        const b2 = U.bbox(loc);
        const rect = [[b2.x, b2.y], [b2.x + b2.w, b2.y], [b2.x + b2.w, b2.y + b2.h], [b2.x, b2.y + b2.h]].map(p => U.rot(p, c, snap));
        return { kind: 'poly', pts: rect };
      }
      return { kind: 'poly', pts: merged };
    }
    if (merged.length >= 3 && merged.length <= 8) return { kind: 'poly', pts: merged };
    if (err < 0.2) return { kind: 'ellipse', x: bb.x, y: bb.y, w: bb.w, h: bb.h };
    return null;
  };

  /* Düstur oxuyucu (qrafik üçün): yalnız icazəli simvollar */
  U.compileExpr = (src) => {
    let s = String(src).toLowerCase().replace(/\s+/g, '').replace(/^y=/, '').replace(/^f\(x\)=/, '');
    s = s.replace(/,/g, '.').replace(/·|×/g, '*').replace(/÷/g, '/').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3');
    s = s.replace(/\btg\b/g, 'tan').replace(/\bctg\b/g, 'cot').replace(/\blg\b/g, 'log10');
    const allowed = /^(?:\d+\.?\d*|\.\d+|x|e|pi|sin|cos|tan|cot|asin|acos|atan|sqrt|abs|ln|log10|log|exp|floor|ceil|sign|[+\-*/^()])+$/;
    const tokens = s.match(/\d+\.?\d*|\.\d+|asin|acos|atan|sin|cos|tan|cot|sqrt|abs|ln|log10|log|exp|floor|ceil|sign|pi|x|e|[+\-*/^()]/g);
    if (!tokens || tokens.join('') !== s || !allowed.test(s)) throw new Error('Düsturu oxuya bilmədim');
    const fn = new Set(['sin', 'cos', 'tan', 'cot', 'asin', 'acos', 'atan', 'sqrt', 'abs', 'ln', 'log10', 'log', 'exp', 'floor', 'ceil', 'sign']);
    const out = []; let prev = null;
    for (const t of tokens) {
      const isVal = /^[\d.]/.test(t) || t === 'x' || t === 'e' || t === 'pi';
      const startsVal = isVal || fn.has(t) || t === '(';
      if (prev && startsVal && (prev.val || prev.t === ')')) out.push('*');
      let js = t;
      if (t === '^') js = '**'; else if (t === 'pi') js = 'Math.PI'; else if (t === 'e') js = 'Math.E';
      else if (t === 'ln') js = 'Math.log'; else if (t === 'log') js = 'Math.log10'; else if (t === 'log10') js = 'Math.log10';
      else if (t === 'cot') js = '1/Math.tan'; else if (fn.has(t)) js = 'Math.' + t;
      out.push(js); prev = { t, val: isVal };
    }
    const code = out.join('');
    // eslint-disable-next-line no-new-func
    const f = new Function('x', '"use strict";return (' + code + ');');
    f(1); return f;
  };

  /* rənglər */
  U.PALETTE = ['#000000', '#434343', '#7f7f7f', '#b7b7b7', '#ffffff', '#e11d48', '#ff5a1f', '#f59e0b', '#facc15', '#a3e635',
    '#16a34a', '#0d9488', '#06b6d4', '#2563eb', '#1e3a8a', '#7c3aed', '#c026d3', '#db2777', '#8b4513', '#d2b48c',
    '#fecaca', '#fed7aa', '#fef08a', '#bbf7d0', '#a5f3fc', '#bfdbfe', '#ddd6fe', '#fbcfe8', '#e5e7eb', '#f5f5dc',
    '#7f1d1d', '#7c2d12', '#713f12', '#14532d', '#134e4a', '#0c4a6e', '#312e81', '#581c87', '#1f2937', '#0b3d2e'];
  U.hexToRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  U.shade = (hex, k) => { const [r, g, b] = U.hexToRgb(hex); const f = v => Math.round(U.clamp(v * k, 0, 255)); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  U.mix = (a, b, t) => { const A = U.hexToRgb(a), B = U.hexToRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  /* IndexedDB yaddaşı */
  let dbp = null;
  U.db = () => dbp || (dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open('ders-lovhesi', 1);
      r.onupgradeneeded = () => { const d = r.result; ['kv', 'blobs', 'bank', 'mylib'].forEach(n => d.objectStoreNames.contains(n) || d.createObjectStore(n)); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  }));
  U.dbPut = async (store, key, val) => { try { const d = await U.db(); return await new Promise((res, rej) => { const t = d.transaction(store, 'readwrite'); t.objectStore(store).put(val, key); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { console.warn(e); } };
  U.dbGet = async (store, key) => { try { const d = await U.db(); return await new Promise((res, rej) => { const r = d.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); } catch (e) { return undefined; } };
  U.dbDel = async (store, key) => { try { const d = await U.db(); return await new Promise(res => { const t = d.transaction(store, 'readwrite'); t.objectStore(store).delete(key); t.oncomplete = res; }); } catch (e) { } };
  U.dbAll = async (store) => { try { const d = await U.db(); return await new Promise((res, rej) => { const out = []; const r = d.transaction(store).objectStore(store).openCursor(); r.onsuccess = () => { const c = r.result; if (c) { out.push({ key: c.key, val: c.value }); c.continue(); } else res(out); }; r.onerror = () => rej(r.error); }); } catch (e) { return []; } };

  U.blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  U.dataURLToBlob = async u => (await fetch(u)).blob();
  U.loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Şəkil açılmadı')); i.src = src; });
  U.canvasBlob = (c, type, q) => new Promise(res => c.toBlob(res, type || 'image/png', q));
  U.svgImg = (svg) => U.loadImg(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
  U.loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Kitabxana yüklənmədi: ' + src)); document.head.appendChild(s); });

  /* ikonlar (sadə xətt ikonları) */
  const I = (d, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}>${d}</svg>`;
  U.ICON = {
    select: I('<path d="M5 3l14 8-6 1.5L10 19z"/>'),
    hand: I('<path d="M8 11V5.5a1.5 1.5 0 013 0V10m0-4.5a1.5 1.5 0 013 0V10m0-3a1.5 1.5 0 013 0v6c0 4-2.5 7-6.5 7S5 17 4 14l-1-3a1.4 1.4 0 012.6-1L8 13"/>'),
    pen: I('<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'),
    marker: I('<path d="M6 21l2-6 9-9 3 3-9 9z"/><path d="M4 21h5"/>'),
    brush: I('<path d="M18 3l3 3-9 9-3-3z"/><path d="M9 12c-3 0-5 2-5 5 0 1.5-1 3-2 3 4 1 9 0 9-4"/>'),
    pencil: I('<path d="M4 20l2-5L17 4l3 3L9 18z"/><path d="M6 15l3 3"/><path d="M15 6l3 3"/>'),
    callig: I('<path d="M5 20l4-1 9-9-3-3-9 9z"/><path d="M14 4l6 6"/><path d="M3 21l3-1"/>'),
    hl: I('<path d="M9 14l-4 4h5l2-2"/><path d="M9 14l7-9 4 4-9 7z"/><path d="M3 21h18" stroke-width="3" opacity=".35"/>'),
    eraser: I('<path d="M7 20h12"/><path d="M4 15l9-10 7 7-8 8H8z"/><path d="M9 10l6 6"/>'),
    shapes: I('<rect x="3" y="13" width="8" height="8" rx="1"/><circle cx="17" cy="7" r="4"/><path d="M14 21l3.5-6 3.5 6z"/>'),
    text: I('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    paint: I('<path d="M5 11l7-7 7 7-7 7z"/><path d="M5 11h14"/><path d="M20 15s2 2.5 2 4a2 2 0 01-4 0c0-1.5 2-4 2-4z"/>'),
    scissors: I('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6"/>'),
    laser: I('<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'),
    auto: I('<path d="M3 17c3-6 5 2 8-4s4-6 6-2"/><circle cx="18" cy="17" r="3.5"/><path d="M20 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="currentColor"/>'),
    undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>'),
    redo: I('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>'),
    lib: I('<path d="M4 4h5v16H4z"/><path d="M9 4h5v16H9z"/><path d="M15 5l4-1 3 15-4 1z"/>'),
    bg: I('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
    open: I('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M12 10v6M9 13l3-3 3 3"/>'),
    bank: I('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/><path d="M3 8l2 0M3 12h2M3 16h2"/>'),
    timer: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M9 2h6"/>'),
    send: I('<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>'),
    menu: I('<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>'),
    line: I('<path d="M4 20L20 4"/>'),
    arrow: I('<path d="M4 20L20 4"/><path d="M11 4h9v9"/>'),
    dim: I('<path d="M4 12h16"/><path d="M4 8v8M20 8v8"/><path d="M7 9l-3 3 3 3M17 9l3 3-3 3"/>'),
    rect: I('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
    circle: I('<circle cx="12" cy="12" r="8"/>'),
    tri: I('<path d="M12 4l9 16H3z"/>'),
    trash: I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    copy: I('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>'),
    front: I('<rect x="8" y="8" width="12" height="12" rx="1" fill="currentColor" opacity=".3"/><rect x="4" y="4" width="12" height="12" rx="1"/>'),
    lasso: I('<path d="M5 13c-3-5 3-10 9-9s8 6 3 9-9 2-10 0"/><path d="M7 15c0 3 2 5 3 6"/>'),
    erasePart: I('<circle cx="12" cy="12" r="7" stroke-dasharray="3 3"/><path d="M8 12h8"/>'),
    eraseObj: I('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9l6 6M15 9l-6 6"/>'),
    clear: I('<path d="M3 6h18"/><path d="M8 6V3h8v3"/><path d="M5 6l1 15h12l1-15"/><path d="M10 10v7M14 10v7"/>'),
    full: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    magic: I('<path d="M4 20L15 9"/><path d="M15 9l2-2"/><path d="M18 2l.8 2.2L21 5l-2.2.8L18 8l-.8-2.2L15 5l2.2-.8z" fill="currentColor"/><path d="M9 4v2M8 5h2M20 12v2M19 13h2" /><path d="M4 20l2.5-.5" stroke-width="3"/>'),
    transp: I('<rect x="3" y="4" width="18" height="13" rx="2" stroke-dasharray="3 2.5"/><path d="M8 21h8M12 17v4"/><path d="M7 13l3-4 2 2.5 2-1.5 3 3"/>'),
    fold: I('<path d="M15 6l-6 6 6 6"/>'),
    unfold: I('<path d="M9 6l6 6-6 6"/>'),
    rotate: I('<path d="M20 12a8 8 0 11-3-6.3"/><path d="M20 4v5h-5"/>')
  };
  return U;
})();
if (typeof module !== 'undefined') module.exports = U;

/* 3D fiqurlar: qurma, fırlatma, rəngləmə, gizli tillər */
var SOLIDS = (function () {
  const S = {};
  const TAU = Math.PI * 2;
  const reg = (n, r, y, phase) => Array.from({ length: n }, (_, i) => { const a = phase + TAU * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });

  function prism(n, r, h, curved) {
    const ph = n === 4 ? Math.PI / 4 : -Math.PI / 2;
    const b = reg(n, r, -h / 2, ph), t = reg(n, r, h / 2, ph);
    const verts = b.concat(t), faces = [];
    faces.push({ v: Array.from({ length: n }, (_, i) => i), g: curved ? 'alt' : 'f0' });
    faces.push({ v: Array.from({ length: n }, (_, i) => n + i), g: curved ? 'üst' : 'f1' });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ v: [i, j, n + j, n + i], g: curved ? 'yan' : 'f' + (2 + i) }); }
    return { verts, faces, curved, labels: curved ? null : b.map((_, i) => L(i)).concat(t.map((_, i) => L(i) + '₁')) };
  }
  function pyramid(n, r, h, curved) {
    const ph = n === 4 ? Math.PI / 4 : -Math.PI / 2;
    const b = reg(n, r, -h / 2, ph); const verts = b.concat([[0, h / 2, 0]]), faces = [];
    faces.push({ v: Array.from({ length: n }, (_, i) => i), g: curved ? 'alt' : 'f0' });
    for (let i = 0; i < n; i++) faces.push({ v: [i, (i + 1) % n, n], g: curved ? 'yan' : 'f' + (1 + i) });
    return { verts, faces, curved, apex: n, labels: curved ? null : b.map((_, i) => L(i)).concat(['S']) };
  }
  function frustum(n, r1, r2, h) {
    const b = reg(n, r1, -h / 2, 0), t = reg(n, r2, h / 2, 0); const verts = b.concat(t), faces = [];
    faces.push({ v: Array.from({ length: n }, (_, i) => i), g: 'alt' });
    faces.push({ v: Array.from({ length: n }, (_, i) => n + i), g: 'üst' });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push({ v: [i, j, n + j, n + i], g: 'yan' }); }
    return { verts, faces, curved: true };
  }
  function cuboid() {
    const v = [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]].map(p => p.map(c => c * 0.6));
    const f = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    return { verts: v, faces: f.map((q, i) => ({ v: q, g: 'f' + i })), labels: ['A', 'B', 'C', 'D', 'A₁', 'B₁', 'C₁', 'D₁'] };
  }
  function sphere(nl, nm) {
    const verts = [[0, 1, 0]];
    for (let i = 1; i < nl; i++) { const t = Math.PI * i / nl; for (let j = 0; j < nm; j++) { const p = TAU * j / nm; verts.push([Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]); } }
    verts.push([0, -1, 0]); const bot = verts.length - 1, faces = [];
    const idx = (i, j) => 1 + (i - 1) * nm + (j % nm);
    for (let j = 0; j < nm; j++) faces.push({ v: [0, idx(1, j), idx(1, j + 1)], g: 'səth' });
    for (let i = 1; i < nl - 1; i++) for (let j = 0; j < nm; j++) faces.push({ v: [idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)], g: (i < nl / 2 ? 'səth' : 'səth') });
    for (let j = 0; j < nm; j++) faces.push({ v: [bot, idx(nl - 1, j + 1), idx(nl - 1, j)], g: 'səth' });
    return { verts: verts.map(p => p.map(c => c * 0.8)), faces, curved: true, sphere: true };
  }
  function L(i) { return 'ABCDEFGHIJKLMN'[i]; }

  S.KINDS = {
    cube: { name: 'Kub', make: () => cuboid(), dims: [1, 1, 1] },
    cuboid: { name: 'Düzbucaqlı paralelepiped', make: () => cuboid(), dims: [1.5, 0.9, 0.8] },
    prism3: { name: 'Üçbucaqlı prizma', make: () => prism(3, 0.7, 1.3) },
    prism6: { name: 'Altıbucaqlı prizma', make: () => prism(6, 0.7, 1.2) },
    pyr4: { name: 'Dördbucaqlı piramida', make: () => pyramid(4, 0.85, 1.3) },
    pyr3: { name: 'Tetraedr (üçbucaqlı piramida)', make: () => pyramid(3, 0.85, 1.25) },
    cyl: { name: 'Silindr', make: () => prism(48, 0.65, 1.3, true) },
    cone: { name: 'Konus', make: () => pyramid(48, 0.75, 1.4, true) },
    frustum: { name: 'Kəsik konus', make: () => frustum(48, 0.8, 0.45, 1.1) },
    sphere: { name: 'Kürə', make: () => sphere(18, 36) }
  };
  const cache = {};
  S.model = k => cache[k] || (cache[k] = prep(S.KINDS[k].make()));
  function prep(m) {
    // xarici normal istiqamətini düzəlt
    for (const f of m.faces) {
      const c = [0, 0, 0]; f.v.forEach(i => { c[0] += m.verts[i][0]; c[1] += m.verts[i][1]; c[2] += m.verts[i][2]; }); c.forEach((_, k) => c[k] /= f.v.length);
      const n = normal(f.v.map(i => m.verts[i]));
      if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) f.v.reverse();
    }
    const edges = new Map();
    m.faces.forEach((f, fi) => { for (let i = 0; i < f.v.length; i++) { const a = f.v[i], b = f.v[(i + 1) % f.v.length]; const k = a < b ? a + '-' + b : b + '-' + a; if (!edges.has(k)) edges.set(k, { a: Math.min(a, b), b: Math.max(a, b), f: [] }); edges.get(k).f.push(fi); } });
    m.edges = [...edges.values()];
    m.groups = [...new Set(m.faces.map(f => f.g))];
    return m;
  }
  function normal(p) {
    // Newell üsulu
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
  }
  const mul = (A, B) => { const C = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return C; };
  const Rx = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
  const Ry = a => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
  const Rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  S.defaultR = () => mul(Rx(0.42), Ry(-0.55));
  S.rotate = (o, dx, dy) => { o.R = mul(mul(Ry(dx * 0.012), Rx(dy * 0.012)), o.R); ortho(o.R); };
  S.rotateZ = (o, a) => { o.R = mul(Rz(a), o.R); ortho(o.R); };
  S.preset = (o, name) => { o.R = name === 'front' ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : name === 'top' ? Rx(Math.PI / 2) : name === 'side' ? Ry(-Math.PI / 2) : S.defaultR(); };
  function ortho(R) { // Gram-Schmidt: ədədi sürüşmənin qarşısını al
    const a = [R[0], R[3], R[6]], b = [R[1], R[4], R[7]];
    const na = Math.hypot(...a); a.forEach((v, i) => a[i] = v / na);
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; b.forEach((v, i) => b[i] = v - d * a[i]);
    const nb = Math.hypot(...b); b.forEach((v, i) => b[i] = v / nb);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    R[0] = a[0]; R[3] = a[1]; R[6] = a[2]; R[1] = b[0]; R[4] = b[1]; R[7] = b[2]; R[2] = c[0]; R[5] = c[1]; R[8] = c[2];
  }
  const F = 7;
  function project(o) {
    const m = S.model(o.kind), d = o.dims || [1, 1, 1], R = o.R;
    const sc = Math.min(o.w, o.h) * 0.42, cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    const tv = m.verts.map(p => { const x = p[0] * d[0], y = p[1] * d[1], z = p[2] * d[2]; return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]; });
    const sv = tv.map(p => { const k = F / (F - p[2]); return [cx + p[0] * sc * k, cy - p[1] * sc * k]; });
    const fi = m.faces.map((f, i) => {
      const n = normal(f.v.map(j => tv[j]));
      let c = [0, 0, 0]; f.v.forEach(j => { c[0] += tv[j][0]; c[1] += tv[j][1]; c[2] += tv[j][2]; }); c = c.map(v => v / f.v.length);
      const view = [-c[0], -c[1], F - c[2]];
      return { i, n, z: c[2], front: n[0] * view[0] + n[1] * view[1] + n[2] * view[2] > 0 };
    });
    return { m, tv, sv, fi, sc, cx, cy, proj: p => { const x = p[0] * d[0], y = p[1] * d[1], z = p[2] * d[2]; const q = [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]; const k = F / (F - q[2]); return [cx + q[0] * sc * k, cy - q[1] * sc * k]; } };
  }
  const LIGHT = (() => { const l = [-0.4, 0.6, 0.7], n = Math.hypot(...l); return l.map(v => v / n); })();

  S.draw = (ctx, o, zoom) => {
    const P = project(o), { m, sv, fi } = P;
    const base = o.color || '#7cb3ff', alpha = o.solid ? 1 : 0.42;
    const order = fi.slice().sort((a, b) => a.z - b.z);
    ctx.save(); ctx.lineJoin = 'round';
    for (const f of order) {
      if (o.solid && !f.front) continue;
      const face = m.faces[f.i], col = (o.colors && o.colors[face.g]) || base;
      const lit = Math.max(0, f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1] + f.n[2] * LIGHT[2]);
      const k = f.front ? 0.62 + 0.5 * lit : 0.55;
      ctx.beginPath(); face.v.forEach((j, q) => q ? ctx.lineTo(sv[j][0], sv[j][1]) : ctx.moveTo(sv[j][0], sv[j][1])); ctx.closePath();
      ctx.globalAlpha = alpha; ctx.fillStyle = U.shade(col, k); ctx.fill();
      if (m.curved && f.front) { ctx.globalAlpha = alpha; ctx.strokeStyle = U.shade(col, k); ctx.lineWidth = 0.8 / zoom; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    const lw = (o.lw || 2.2);
    const hiddenOn = o.hidden !== false && !o.solid;
    const draw = (e, dashed) => { ctx.beginPath(); ctx.moveTo(sv[e.a][0], sv[e.a][1]); ctx.lineTo(sv[e.b][0], sv[e.b][1]); ctx.setLineDash(dashed ? [7, 6] : []); ctx.stroke(); };
    ctx.strokeStyle = o.edge || '#1b1d22'; ctx.lineWidth = lw; ctx.lineCap = 'round';
    const vis = [], hid = [];
    for (const e of m.edges) {
      const f1 = fi[e.f[0]], f2 = fi[e.f[1]] || f1;
      const g1 = m.faces[e.f[0]].g, g2 = m.faces[e.f[1] != null ? e.f[1] : e.f[0]].g;
      const sil = f1.front !== f2.front, diff = g1 !== g2;
      if (!sil && !diff) continue;
      if (sil || f1.front || f2.front) vis.push(e); else if (diff) hid.push(e);
    }
    if (hiddenOn) { ctx.globalAlpha = 0.7; hid.forEach(e => draw(e, true)); ctx.globalAlpha = 1; }
    vis.forEach(e => draw(e, false));
    ctx.setLineDash([]);
    // köməkçi xətlər
    if (o.aux) drawAux(ctx, o, P);
    if (o.labels && m.labels) {
      ctx.fillStyle = o.edge || '#1b1d22'; ctx.font = `700 ${Math.max(14, P.sc * 0.13)}px Manrope, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      m.labels.forEach((t, i) => { const p = sv[i], dx = p[0] - P.cx, dy = p[1] - P.cy, l = Math.hypot(dx, dy) || 1; ctx.fillText(t, p[0] + dx / l * 16, p[1] + dy / l * 16); });
    }
    ctx.restore();
  };
  function drawAux(ctx, o, P) {
    const k = o.kind, red = '#e11d48', d = o.dims || [1, 1, 1];
    ctx.save(); ctx.strokeStyle = red; ctx.fillStyle = red; ctx.lineWidth = 2.4; ctx.font = `800 ${Math.max(15, P.sc * 0.14)}px Manrope`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const seg = (a, b, lbl, dash) => { const A = P.proj(a), B = P.proj(b); ctx.setLineDash(dash ? [8, 6] : []); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.stroke(); ctx.setLineDash([]); [A, B].forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, TAU); ctx.fill(); }); if (lbl) ctx.fillText(lbl, (A[0] + B[0]) / 2 + 14, (A[1] + B[1]) / 2 - 10); };
    const m = S.model(k);
    if (k === 'cube' || k === 'cuboid') { seg(m.verts[0], m.verts[6], 'd', true); }
    else if (k === 'pyr4' || k === 'pyr3' || k === 'cone') { const ap = m.verts[m.apex], by = m.verts[0][1]; seg(ap, [0, by, 0], 'h', true); if (k === 'cone') seg([0, by, 0], m.verts[0], 'r', false); }
    else if (k === 'cyl' || k === 'frustum' || k === 'prism3' || k === 'prism6') { const y0 = m.verts[0][1], y1 = -y0; seg([0, y0, 0], [0, y1, 0], 'h', true); if (k === 'cyl' || k === 'frustum') seg([0, y0, 0], m.verts[0], 'r', false); }
    else if (k === 'sphere') { seg([0, 0, 0], [0.8, 0, 0], 'r', false); const c = P.proj([0, 0, 0]); ctx.fillText('O', c[0] - 12, c[1] - 12);
      // ekvator çevrəsi
      ctx.setLineDash([6, 5]); ctx.beginPath(); for (let i = 0; i <= 64; i++) { const a = TAU * i / 64; const p = P.proj([0.8 * Math.cos(a), 0, 0.8 * Math.sin(a)]); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }
  S.faceAt = (o, x, y) => {
    const P = project(o), { m, sv, fi } = P;
    const order = fi.slice().sort((a, b) => b.z - a.z);
    for (const f of order) { if (!f.front) continue; const poly = m.faces[f.i].v.map(j => sv[j]); if (U.inPoly([x, y], poly)) return m.faces[f.i].g; }
    return null;
  };
  S.groupName = g => ({ alt: 'Alt oturacaq', 'üst': 'Üst oturacaq', yan: 'Yan səth', 'səth': 'Səth' }[g] || ('Üz ' + (parseInt(g.slice(1)) + 1)));
  return S;
})();

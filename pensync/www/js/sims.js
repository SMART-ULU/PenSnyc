/* Hərəkətli modellər (fizika, kimya, coğrafiya) və xəritələr */
var SIM = (function () {
  const TAU = Math.PI * 2;
  const font = (s, w) => `${w || 700} ${s}px Manrope, Arial, sans-serif`;
  function panel(ctx, o, title) {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#d6dae1'; ctx.lineWidth = 1.5;
    rr(ctx, o.x, o.y, o.w, o.h, 14); ctx.fill(); ctx.stroke();
    if (title) { ctx.fillStyle = '#1b1d22'; ctx.font = font(Math.max(13, o.h * 0.045), 800); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(title, o.x + 14, o.y + 10); }
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const arrow = (ctx, x1, y1, x2, y2, c) => { ctx.strokeStyle = ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 10 * Math.cos(a - 0.4), y2 - 10 * Math.sin(a - 0.4)); ctx.lineTo(x2 - 10 * Math.cos(a + 0.4), y2 - 10 * Math.sin(a + 0.4)); ctx.fill(); };
  const num = (v, d) => (Math.round(v * 10 ** (d || 1)) / 10 ** (d || 1)).toString().replace('.', ',');

  /* ---------- laboratoriya qabları ---------- */
  const V = {
    beaker: { n: 'Kimyəvi stəkan', top: 0.12, bot: 0.97, path: (c, x, y, w, h) => { c.moveTo(x + 0.1 * w, y + 0.06 * h); c.lineTo(x + 0.17 * w, y + 0.1 * h); c.lineTo(x + 0.17 * w, y + 0.94 * h); c.quadraticCurveTo(x + 0.17 * w, y + 0.98 * h, x + 0.22 * w, y + 0.98 * h); c.lineTo(x + 0.78 * w, y + 0.98 * h); c.quadraticCurveTo(x + 0.83 * w, y + 0.98 * h, x + 0.83 * w, y + 0.94 * h); c.lineTo(x + 0.83 * w, y + 0.08 * h); }, mouth: [0.5, 0.08] },
    flask: { n: 'Konusvari kolba', top: 0.08, bot: 0.97, path: (c, x, y, w, h) => { c.moveTo(x + 0.4 * w, y + 0.04 * h); c.lineTo(x + 0.42 * w, y + 0.06 * h); c.lineTo(x + 0.42 * w, y + 0.36 * h); c.lineTo(x + 0.1 * w, y + 0.92 * h); c.quadraticCurveTo(x + 0.08 * w, y + 0.98 * h, x + 0.16 * w, y + 0.98 * h); c.lineTo(x + 0.84 * w, y + 0.98 * h); c.quadraticCurveTo(x + 0.92 * w, y + 0.98 * h, x + 0.9 * w, y + 0.92 * h); c.lineTo(x + 0.58 * w, y + 0.36 * h); c.lineTo(x + 0.58 * w, y + 0.06 * h); c.lineTo(x + 0.6 * w, y + 0.04 * h); }, mouth: [0.5, 0.05] },
    round: { n: 'Dairəvi kolba', top: 0.08, bot: 0.98, path: (c, x, y, w, h) => { c.moveTo(x + 0.41 * w, y + 0.04 * h); c.lineTo(x + 0.43 * w, y + 0.06 * h); c.lineTo(x + 0.43 * w, y + 0.4 * h); const r = 0.38 * w, cy = y + 0.98 * h - r; const a = Math.asin(0.07 * w / r); c.arc(x + 0.5 * w, cy, r, -Math.PI / 2 - a, -Math.PI / 2 + a, true); c.lineTo(x + 0.57 * w, y + 0.06 * h); c.lineTo(x + 0.59 * w, y + 0.04 * h); }, mouth: [0.5, 0.05] },
    tube: { n: 'Sınaq şüşəsi', top: 0.08, bot: 0.97, path: (c, x, y, w, h) => { c.moveTo(x + 0.36 * w, y + 0.04 * h); c.lineTo(x + 0.39 * w, y + 0.06 * h); c.lineTo(x + 0.39 * w, y + 0.88 * h); c.arc(x + 0.5 * w, y + 0.88 * h, 0.11 * w, Math.PI, 0, true); c.lineTo(x + 0.61 * w, y + 0.06 * h); c.lineTo(x + 0.64 * w, y + 0.04 * h); }, mouth: [0.5, 0.05] },
    cylinder: { n: 'Ölçü silindri', top: 0.08, bot: 0.9, path: (c, x, y, w, h) => { c.moveTo(x + 0.34 * w, y + 0.04 * h); c.lineTo(x + 0.37 * w, y + 0.06 * h); c.lineTo(x + 0.37 * w, y + 0.9 * h); c.lineTo(x + 0.63 * w, y + 0.9 * h); c.lineTo(x + 0.63 * w, y + 0.06 * h); c.lineTo(x + 0.66 * w, y + 0.04 * h); }, mouth: [0.5, 0.05], scale: true }
  };
  function drawLab(ctx, o, t) {
    const p = o.p, v = V[p.vessel] || V.beaker;
    const heat = p.heat ? 0.22 : 0; // alovun yeri
    const x = o.x, y = o.y + o.h * 0.0, w = o.w, h = o.h * (1 - heat - (p.heat ? 0 : 0));
    // ştativ və alov
    if (p.heat) {
      const fx = x + w / 2, fy = o.y + o.h;
      ctx.fillStyle = '#d8dee9'; ctx.beginPath(); ctx.ellipse(fx, fy - 0.05 * o.h, 0.22 * w, 0.06 * o.h, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(fx - 0.03 * w, fy - 0.15 * o.h, 0.06 * w, 0.1 * o.h);
      const fl = 0.06 * o.h + Math.sin(t * 18) * 0.008 * o.h;
      const g = ctx.createRadialGradient(fx, fy - 0.17 * o.h, 2, fx, fy - 0.17 * o.h, fl * 1.4); g.addColorStop(0, '#fff7c2'); g.addColorStop(0.5, '#fb923c'); g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 0.05 * w, fy - 0.15 * o.h); ctx.quadraticCurveTo(fx, fy - 0.15 * o.h - fl * 2.2, fx + 0.05 * w, fy - 0.15 * o.h); ctx.fill();
    }
    ctx.save();
    ctx.beginPath(); v.path(ctx, x, y, w, h); ctx.closePath();
    ctx.save(); ctx.clip();
    const top = y + v.top * h, bot = y + v.bot * h, lvl = bot - U.clamp(p.level, 0, 1) * (bot - top);
    // rəng keçidi
    let col = p.liquid;
    if (p.react && p.reactStart != null) { const k = U.clamp((t - p.reactStart) / 3, 0, 1); col = U.mix(p.liquid, p.target || '#ef4444', k); if (k >= 1) { p.liquid = p.target; p.react = false; p.reactStart = null; } }
    ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fillRect(x, lvl + Math.sin(t * 3) * 1.2, w, bot - lvl + 4);
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, lvl, w, 3);
    // qabarcıqlar
    const rnd = i => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
    if (p.heat || p.gas) {
      const n = p.heat ? 26 : 14;
      for (let i = 0; i < n; i++) { const sp = 0.25 + Math.abs(rnd(i)) * 0.5, ph = (t * sp + Math.abs(rnd(i + 9))) % 1; const by = bot - ph * (bot - lvl); const bx = x + w * (0.3 + 0.4 * Math.abs(rnd(i + 3))) + Math.sin(t * 4 + i) * 3; ctx.beginPath(); ctx.arc(bx, by, (p.heat ? 3 : 4) + Math.abs(rnd(i + 5)) * 3, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    // çöküntü
    if (p.precip) {
      const pc = p.precipColor || '#f5f5f4', n = 70; ctx.fillStyle = pc;
      const pile = Math.min(1, (t - (p.precipStart || 0)) / 6);
      for (let i = 0; i < n; i++) { const ph = ((t - (p.precipStart || 0)) * 0.12 + Math.abs(rnd(i))) % 1; const py = lvl + ph * (bot - lvl); const px = x + w * (0.25 + 0.5 * Math.abs(rnd(i + 2))); ctx.globalAlpha = 0.8; ctx.fillRect(px, py, 3, 3); }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x + w / 2, bot, 0.3 * w, (0.02 + 0.05 * pile) * h, 0, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
    // şüşə
    ctx.beginPath(); v.path(ctx, x, y, w, h);
    ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(2, w * 0.018); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(186,230,253,.18)'; ctx.fill();
    if (v.scale) { ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.2; ctx.font = font(Math.max(9, w * 0.05), 600); ctx.fillStyle = '#475569'; ctx.textAlign = 'right'; for (let i = 0; i <= 10; i++) { const yy = bot - i / 10 * (bot - top); ctx.beginPath(); ctx.moveTo(x + 0.37 * w, yy); ctx.lineTo(x + (i % 5 ? 0.43 : 0.47) * w, yy); ctx.stroke(); if (i % 2 === 0) ctx.fillText(i * 10, x + 0.33 * w, yy + 4); } ctx.fillRect(x + 0.25 * w, y + 0.9 * h, 0.5 * w, 0.035 * h); }
    // buxar
    if (p.heat || p.vapor) {
      const mx = x + v.mouth[0] * w, my = y + v.mouth[1] * h;
      for (let i = 0; i < 10; i++) { const ph = (t * 0.35 + i / 10) % 1; ctx.globalAlpha = 0.45 * (1 - ph); ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(mx + Math.sin(t + i * 2) * 14 * ph, my - ph * h * 0.35, 6 + ph * 18, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (p.label) { ctx.fillStyle = '#1b1d22'; ctx.font = font(Math.max(12, w * 0.07), 800); ctx.textAlign = 'center'; ctx.fillText(p.label, x + w / 2, o.y + o.h + 18); }
  }

  /* ---------- atom ---------- */
  function shells(z) { const s = []; let r = z; for (const c of [2, 8, 8, 18]) { if (r <= 0) break; const k = Math.min(c, r); s.push(k); r -= k; } if (z === 19) return [2, 8, 8, 1]; if (z === 20) return [2, 8, 8, 2]; return s; }
  function drawAtom(ctx, o, t) {
    panel(ctx, o); const z = U.clamp(Math.round(o.p.z || 1), 1, 20), cx = o.x + o.w / 2, cy = o.y + o.h / 2 + 10, R = Math.min(o.w, o.h) * 0.42;
    const e = PT.EL[z - 1], sh = shells(z);
    ctx.fillStyle = '#1b1d22'; ctx.font = font(Math.max(14, o.h * 0.05), 800); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(`${e.n} (${e.s}): ${sh.join(', ')}`, o.x + 14, o.y + 10);
    sh.forEach((n, i) => {
      const r = R * (0.3 + 0.7 * (i + 1) / sh.length);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      for (let k = 0; k < n; k++) { const a = TAU * k / n + t * (0.9 - i * 0.15); ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), Math.max(4, R * 0.04), 0, TAU); ctx.fill(); }
    });
    ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = font(R * 0.13, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+' + z, cx, cy);
  }

  /* ---------- dalğalar və rəqslər ---------- */
  function drawWave(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Eninə dalğa');
    const x0 = o.x + 30, x1 = o.x + o.w - 20, cy = o.y + o.h * 0.55, A = p.A * o.h * 0.3, lam = p.lam * o.w * 0.4, sp = p.v;
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = x0; x <= x1; x += 3) { const y = cy - A * Math.sin(TAU * ((x - x0) / lam - t * sp)); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    for (let x = x0; x <= x1; x += lam / 8) { const y = cy - A * Math.sin(TAU * ((x - x0) / lam - t * sp)); ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
    // λ və A işarələri
    const xs = x0 + lam * (0.25 + ((t * sp) % 1)) % lam; ctx.lineWidth = 2;
    arrow(ctx, x0 + 6, cy, x0 + 6, cy - A, '#16a34a'); ctx.fillStyle = '#16a34a'; ctx.font = font(15, 800); ctx.fillText('A', x0 + 12, cy - A / 2);
    ctx.fillStyle = '#1b1d22'; ctx.font = font(14, 700); ctx.textAlign = 'left'; ctx.fillText(`λ = ${num(p.lam * 4)} m,  v = ${num(p.v * p.lam * 4)} m/s,  T = ${num(1 / p.v, 2)} s`, o.x + 14, o.y + o.h - 26);
  }
  function drawSound(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Səs dalğası: sıxlaşma və seyrəlmə');
    const x0 = o.x + 80, x1 = o.x + o.w - 20, y0 = o.y + 50, y1 = o.y + o.h - 40;
    ctx.fillStyle = '#334155'; ctx.fillRect(o.x + 20, (y0 + y1) / 2 - 40, 30, 80); ctx.beginPath(); ctx.moveTo(o.x + 50, (y0 + y1) / 2 - 20); ctx.lineTo(o.x + 72 + 4 * Math.sin(t * TAU * p.v * 2), y0 + 4); ctx.lineTo(o.x + 72 + 4 * Math.sin(t * TAU * p.v * 2), y1 - 4); ctx.lineTo(o.x + 50, (y0 + y1) / 2 + 20); ctx.fill();
    const lam = p.lam * (x1 - x0) * 0.4, cols = 70, rows = 9;
    for (let i = 0; i < cols; i++) { const bx = x0 + (x1 - x0) * i / cols; const dx = 8 * p.A * Math.sin(TAU * ((bx - x0) / lam - t * p.v)); for (let j = 0; j < rows; j++) { const by = y0 + (y1 - y0) * (j + 0.5) / rows; ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(bx + dx, by, 3, 0, TAU); ctx.fill(); } }
  }
  function drawPend(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Riyazi rəqqas');
    const px = o.x + o.w / 2, py = o.y + 50, L = p.L * (o.h - 110), th0 = p.th * Math.PI / 180, g = 9.8, l = p.L * 2, om = Math.sqrt(g / l);
    const th = th0 * Math.cos(om * t);
    ctx.fillStyle = '#64748b'; ctx.fillRect(px - 60, py - 8, 120, 8);
    ctx.strokeStyle = '#cbd5e1'; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + L + 20); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, L, Math.PI / 2 - th0, Math.PI / 2 + th0); ctx.stroke(); ctx.setLineDash([]);
    const bx = px + L * Math.sin(th), by = py + L * Math.cos(th);
    ctx.strokeStyle = '#1b1d22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b1d22'; ctx.font = font(14, 700); ctx.textAlign = 'left'; ctx.fillText(`l = ${num(l)} m,  T = 2π√(l/g) = ${num(TAU / om, 2)} s`, o.x + 14, o.y + o.h - 26);
  }
  function drawSpring(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Yay rəqqası');
    const cx = o.x + o.w / 2, top = o.y + 50, rest = o.h * 0.45, A = p.A * o.h * 0.18, om = Math.sqrt(p.k / p.m), x = A * Math.cos(om * t), end = top + rest + x;
    ctx.fillStyle = '#64748b'; ctx.fillRect(cx - 60, top - 8, 120, 8);
    ctx.strokeStyle = '#1b1d22'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx, top); const n = 14; for (let i = 1; i <= n; i++) { const yy = top + (end - top) * i / (n + 1); ctx.lineTo(cx + (i % 2 ? 18 : -18), yy); } ctx.lineTo(cx, end); ctx.stroke();
    ctx.fillStyle = '#2563eb'; ctx.fillRect(cx - 30, end, 60, 50); ctx.fillStyle = '#fff'; ctx.font = font(16, 800); ctx.textAlign = 'center'; ctx.fillText('m', cx, end + 31);
    ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(cx - 70, top + rest); ctx.lineTo(cx + 70, top + rest); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#1b1d22'; ctx.font = font(14, 700); ctx.textAlign = 'left'; ctx.fillText(`T = 2π√(m/k) = ${num(TAU / om, 2)} s`, o.x + 14, o.y + o.h - 26);
  }
  function drawMotion(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Təcilli hərəkət');
    const T = 10, tt = t % T, v = p.v0 + p.a * tt, s = p.v0 * tt + p.a * tt * tt / 2;
    const smax = Math.max(1, p.v0 * T + p.a * T * T / 2, p.v0 * T), roadY = o.y + o.h * 0.38, rx0 = o.x + 20, rx1 = o.x + o.w - 20;
    ctx.fillStyle = '#475569'; ctx.fillRect(rx0, roadY, rx1 - rx0, 14); ctx.strokeStyle = '#fff'; ctx.setLineDash([16, 12]); ctx.beginPath(); ctx.moveTo(rx0, roadY + 7); ctx.lineTo(rx1, roadY + 7); ctx.stroke(); ctx.setLineDash([]);
    const cx = rx0 + 40 + (rx1 - rx0 - 90) * U.clamp(s / smax, 0, 1);
    ctx.fillStyle = '#e11d48'; rr(ctx, cx - 36, roadY - 30, 72, 26, 6); ctx.fill(); ctx.fillStyle = '#fda4af'; ctx.fillRect(cx - 14, roadY - 26, 22, 10); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - 20, roadY - 2, 8, 0, TAU); ctx.arc(cx + 20, roadY - 2, 8, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; arrow(ctx, cx, roadY - 44, cx + U.clamp(v, -60, 60) * 2, roadY - 44, '#16a34a');
    // v(t) qrafiki
    const gx = o.x + 50, gy = o.y + o.h - 40, gw = o.w - 80, gh = o.h * 0.38, vmax = Math.max(1, Math.abs(p.v0), Math.abs(p.v0 + p.a * T)) * 1.15;
    ctx.strokeStyle = '#1b1d22'; ctx.lineWidth = 1.5; arrow(ctx, gx, gy, gx + gw, gy, '#1b1d22'); arrow(ctx, gx, gy, gx, gy - gh, '#1b1d22');
    ctx.fillStyle = '#1b1d22'; ctx.font = font(13, 700); ctx.fillText('t, s', gx + gw - 28, gy + 18); ctx.fillText('v, m/s', gx + 6, gy - gh + 4);
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 50; k++) { const ti = T * k / 50; if (ti > tt) break; const vv = p.v0 + p.a * ti; const X = gx + gw * ti / T, Y = gy - gh * vv / vmax; k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
    ctx.fillStyle = '#1b1d22'; ctx.font = font(14, 700); ctx.fillText(`t = ${num(tt)} s   v = ${num(v)} m/s   s = ${num(s)} m   a = ${num(p.a)} m/s²`, o.x + 14, o.y + 40);
  }
  function drawFall(ctx, o, t) {
    const p = o.p; panel(ctx, o, 'Sərbəst düşmə');
    const H = p.H, g = p.g, Tf = Math.sqrt(2 * H / g), tt = t % (Tf + 1), tc = Math.min(tt, Tf), y = g * tc * tc / 2;
    const top = o.y + 50, bot = o.y + o.h - 30, cx = o.x + o.w * 0.4, sc = (bot - top) / H;
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; for (let i = 0; i <= 10; i++) { const yy = top + (bot - top) * i / 10; ctx.beginPath(); ctx.moveTo(o.x + o.w * 0.65, yy); ctx.lineTo(o.x + o.w * 0.7, yy); ctx.stroke(); ctx.fillStyle = '#64748b'; ctx.font = font(11, 600); ctx.fillText(num(H * i / 10) + ' m', o.x + o.w * 0.72, yy + 4); }
    for (let k = 0; k * 0.2 <= tc; k++) { const yk = g * (k * 0.2) ** 2 / 2; ctx.globalAlpha = 0.25; ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(cx, top + yk * sc, 12, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(cx, top + y * sc, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#16a34a'; ctx.fillRect(o.x + 10, bot + 6, o.w - 20, 6);
    ctx.fillStyle = '#1b1d22'; ctx.font = font(14, 700); ctx.fillText(`t = ${num(tc, 2)} s   v = gt = ${num(g * tc)} m/s`, o.x + 14, o.y + 40);
  }

  /* ---------- xəritələr ---------- */
  const DATA = {}; const MAPC = {};
  async function loadData() {
    if (DATA.world && DATA.az) return;
    const [w, a] = await Promise.all([fetch('data/world-110m.json').then(r => r.json()), fetch('data/az.json').then(r => r.json())]);
    DATA.world = topojson.feature(w, w.objects.countries); DATA.land = topojson.feature(w, w.objects.land || w.objects.countries); DATA.borders = topojson.mesh(w, w.objects.countries, (x, y) => x !== y); DATA.az = a;
  }
  const NAMES = { 'Azerbaijan': 'Azərbaycan', 'Russia': 'Rusiya', 'China': 'Çin', 'United States of America': 'ABŞ', 'Canada': 'Kanada', 'Brazil': 'Braziliya', 'Australia': 'Avstraliya', 'India': 'Hindistan', 'Turkey': 'Türkiyə', 'Iran': 'İran', 'Kazakhstan': 'Qazaxıstan', 'Egypt': 'Misir', 'Argentina': 'Argentina', 'Algeria': 'Əlcəzair', 'Mexico': 'Meksika', 'Saudi Arabia': 'S. Ərəbistan', 'Indonesia': 'İndoneziya', 'Mongolia': 'Monqolustan', 'Dem. Rep. Congo': 'Konqo', 'South Africa': 'CAR', 'Greenland': 'Qrenlandiya', 'Japan': 'Yaponiya', 'France': 'Fransa', 'Germany': 'Almaniya', 'Ukraine': 'Ukrayna', 'Spain': 'İspaniya', 'Peru': 'Peru', 'Nigeria': 'Nigeriya', 'Ethiopia': 'Efiopiya', 'Libya': 'Liviya', 'Sudan': 'Sudan', 'Chad': 'Çad', 'Niger': 'Niger', 'Mali': 'Mali', 'Pakistan': 'Pakistan', 'Afghanistan': 'Əfqanıstan', 'Iraq': 'İraq', 'Italy': 'İtaliya', 'United Kingdom': 'B. Britaniya', 'Norway': 'Norveç', 'Sweden': 'İsveç', 'Finland': 'Finlandiya', 'Poland': 'Polşa', 'Venezuela': 'Venesuela', 'Colombia': 'Kolumbiya', 'Bolivia': 'Boliviya', 'Chile': 'Çili', 'Angola': 'Anqola', 'Tanzania': 'Tanzaniya', 'Kenya': 'Keniya', 'Madagascar': 'Madaqaskar', 'Thailand': 'Tailand', 'Turkmenistan': 'Türkmənistan', 'Uzbekistan': 'Özbəkistan' };
  const OCEANS = [['Sakit okean', -150, -5], ['Sakit okean', 170, 10], ['Atlantik okeanı', -35, 15], ['Hind okeanı', 80, -25], ['Şimal Buzlu okeanı', 0, 82]];
  function drawGlobeCtx(c, size, rot, opts) {
    const proj = d3.geoOrthographic().scale(size * 0.47).translate([size / 2, size / 2]).rotate(rot).clipAngle(90);
    const path = d3.geoPath(proj, c);
    c.fillStyle = '#bfe0ff'; c.beginPath(); path({ type: 'Sphere' }); c.fill();
    c.fillStyle = '#9fd08a'; c.beginPath(); path(DATA.world); c.fill();
    c.fillStyle = '#f59e0b'; c.beginPath(); path(DATA.world.features.find(f => f.properties.name === 'Azerbaijan')); c.fill();
    c.strokeStyle = '#ffffffaa'; c.lineWidth = size / 1200; c.beginPath(); path(DATA.borders); c.stroke();
    if (opts.grid !== false) { c.strokeStyle = '#2563eb66'; c.lineWidth = size / 900; c.beginPath(); path(d3.geoGraticule().step([15, 15])()); c.stroke(); }
    if (opts.lines !== false) {
      c.lineWidth = size / 350;
      c.strokeStyle = '#e11d48'; c.beginPath(); path({ type: 'LineString', coordinates: d3.range(-180, 181, 2).map(x => [x, 0]) }); c.stroke();
      c.strokeStyle = '#16a34a'; c.beginPath(); path({ type: 'LineString', coordinates: d3.range(-90, 91, 2).map(y => [0, y]) }); c.stroke();
      c.setLineDash([size / 80, size / 120]); c.strokeStyle = '#f59e0b'; [23.44, -23.44].forEach(lat => { c.beginPath(); path({ type: 'LineString', coordinates: d3.range(-180, 181, 2).map(x => [x, lat]) }); c.stroke(); }); c.strokeStyle = '#06b6d4'; [66.56, -66.56].forEach(lat => { c.beginPath(); path({ type: 'LineString', coordinates: d3.range(-180, 181, 2).map(x => [x, lat]) }); c.stroke(); }); c.setLineDash([]);
    }
    c.strokeStyle = '#1e3a8a'; c.lineWidth = size / 400; c.beginPath(); path({ type: 'Sphere' }); c.stroke();
    return proj;
  }
  function renderMap(kind, done) {
    if (MAPC[kind]) return MAPC[kind];
    MAPC[kind] = 'loading';
    loadData().then(() => {
      const cv = document.createElement('canvas'); let c;
      if (kind === 'world') {
        cv.width = 2400; cv.height = 1300; c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
        const proj = d3.geoEquirectangular().fitExtent([[30, 90], [2370, 1270]], { type: 'Sphere' }), path = d3.geoPath(proj, c);
        c.fillStyle = '#cfe8ff'; c.beginPath(); path({ type: 'Sphere' }); c.fill();
        c.strokeStyle = '#2563eb44'; c.lineWidth = 1.2; c.beginPath(); path(d3.geoGraticule().step([15, 15])()); c.stroke();
        DATA.world.features.forEach((f, i) => { c.fillStyle = f.properties.name === 'Azerbaijan' ? '#f59e0b' : ['#b7e4a7', '#f9e0a8', '#f8c6b7', '#d5c8f5', '#bfe6e0'][i % 5]; c.beginPath(); path(f); c.fill(); });
        c.strokeStyle = '#4b5563'; c.lineWidth = 1; c.beginPath(); path(DATA.borders); c.stroke();
        c.strokeStyle = '#e11d48'; c.lineWidth = 2.5; c.beginPath(); path({ type: 'LineString', coordinates: d3.range(-180, 181, 2).map(x => [x, 0]) }); c.stroke();
        c.fillStyle = '#1b1d22'; c.font = '800 44px Manrope, Arial'; c.textAlign = 'center'; c.fillText('Dünyanın siyasi xəritəsi', 1200, 60);
        c.font = '700 20px Manrope, Arial';
        DATA.world.features.forEach(f => { const n = NAMES[f.properties.name]; if (!n) return; const a = d3.geoArea(f); if (a < 0.004 && f.properties.name !== 'Azerbaijan') return; const [x, y] = path.centroid(f); c.fillStyle = '#1b1d22'; c.fillText(n, x, y); });
        c.font = 'italic 700 26px Manrope, Arial'; c.fillStyle = '#1d4ed8'; OCEANS.forEach(([n, lo, la]) => { const [x, y] = proj([lo, la]); c.fillText(n, x, y); });
      } else if (kind === 'east' || kind === 'west') {
        cv.width = 1600; cv.height = 1700; c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
        c.save(); c.translate(0, 100); drawGlobeCtx(c, 1600, [kind === 'east' ? -70 : 110, 0], { lines: true }); c.restore();
        c.fillStyle = '#1b1d22'; c.font = '800 54px Manrope, Arial'; c.textAlign = 'center'; c.fillText(kind === 'east' ? 'Şərq yarımkürəsi' : 'Qərb yarımkürəsi', 800, 70);
      } else if (kind === 'az') {
        cv.width = 2200; cv.height = 1700; c = cv.getContext('2d'); c.fillStyle = '#bfe0ff'; c.fillRect(0, 0, cv.width, cv.height);
        const fc = DATA.az, azf = fc.features.find(f => f.properties.az);
        const proj = d3.geoMercator().fitExtent([[120, 160], [2080, 1600]], azf), path = d3.geoPath(proj, c);
        fc.features.forEach(f => { c.fillStyle = f.properties.az ? '#fcd34d' : '#e5e7eb'; c.beginPath(); path(f); c.fill(); c.strokeStyle = f.properties.az ? '#b45309' : '#9ca3af'; c.lineWidth = f.properties.az ? 4 : 2; c.stroke(); });
        c.strokeStyle = '#2563eb33'; c.lineWidth = 1.5; c.beginPath(); path(d3.geoGraticule().step([1, 1])()); c.stroke();
        c.fillStyle = '#1b1d22'; c.font = '800 60px Manrope, Arial'; c.textAlign = 'center'; c.fillText('Azərbaycan Respublikası', 1100, 90);
        c.font = '700 36px Manrope, Arial'; c.fillStyle = '#6b7280';
        const lab = { 'Gürcüstan': [44.6, 41.9], 'Ermənistan': [44.8, 40.3], 'İran': [47.8, 38.0], 'Rusiya': [46.6, 42.3], 'Türkiyə': [43.5, 39.2] };
        for (const n in lab) { const [x, y] = proj(lab[n]); c.fillText(n, x, y); }
        c.font = 'italic 800 44px Manrope, Arial'; c.fillStyle = '#1d4ed8'; let [x, y] = proj([50.6, 40.0]); c.fillText('Xəzər', x, y); c.fillText('dənizi', x, y + 50);
        const cities = [['Bakı', 49.867, 40.409, true], ['Gəncə', 46.36, 40.68], ['Sumqayıt', 49.67, 40.59], ['Mingəçevir', 47.06, 40.76], ['Şəki', 47.17, 41.19], ['Lənkəran', 48.85, 38.75], ['Naxçıvan', 45.41, 39.21], ['Şuşa', 46.75, 39.76], ['Quba', 48.51, 41.36], ['Şirvan', 48.93, 39.93], ['Xankəndi', 46.75, 39.82]];
        cities.forEach(([n, lo, la, cap]) => { const [px, py] = proj([lo, la]); c.fillStyle = cap ? '#e11d48' : '#1b1d22'; c.beginPath(); c.arc(px, py, cap ? 14 : 9, 0, TAU); c.fill(); if (cap) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); } c.font = `${cap ? 800 : 700} ${cap ? 42 : 30}px Manrope, Arial`; c.textAlign = 'left'; c.fillStyle = '#1b1d22'; c.fillText(n, px + 16, py - (n === 'Xankəndi' ? -30 : 12)); });
      }
      MAPC[kind] = cv; done && done();
    }).catch(e => { MAPC[kind] = null; console.error(e); done && done(e); });
    return 'loading';
  }
  function drawGlobe(ctx, o, t, redraw) {
    if (!DATA.world) { loadData().then(redraw).catch(console.error); panel(ctx, o, 'Qlobus yüklənir…'); return; }
    const s = Math.min(o.w, o.h);
    ctx.save(); ctx.translate(o.x + (o.w - s) / 2, o.y + (o.h - s) / 2);
    const lon = o.p.lon + (o.p.spin ? t * 20 : 0);
    drawGlobeCtx(ctx, s, [lon, o.p.lat], { grid: o.p.grid, lines: o.p.lines });
    ctx.restore();
  }

  const DEF = {
    wave: { name: 'Eninə dalğa', w: 640, h: 320, anim: true, draw: drawWave, p: { A: 0.6, lam: 0.6, v: 0.5 }, ui: [['A', 'Amplitud', 0.1, 1, 0.05], ['lam', 'Dalğa uzunluğu', 0.2, 1.5, 0.05], ['v', 'Tezlik', 0.1, 2, 0.05]] },
    sound: { name: 'Səs dalğası', w: 640, h: 300, anim: true, draw: drawSound, p: { A: 1, lam: 0.5, v: 0.6 }, ui: [['A', 'Amplitud', 0.2, 2, 0.1], ['lam', 'Dalğa uzunluğu', 0.2, 1.5, 0.05], ['v', 'Tezlik', 0.1, 2, 0.05]] },
    pendulum: { name: 'Riyazi rəqqas', w: 420, h: 460, anim: true, draw: drawPend, p: { L: 0.8, th: 30 }, ui: [['L', 'Sapın uzunluğu', 0.2, 1, 0.05], ['th', 'Meyl bucağı (°)', 5, 60, 1]] },
    spring: { name: 'Yay rəqqası', w: 360, h: 460, anim: true, draw: drawSpring, p: { A: 0.8, k: 20, m: 1 }, ui: [['A', 'Amplitud', 0.1, 1, 0.05], ['k', 'Sərtlik k', 5, 60, 1], ['m', 'Kütlə m', 0.2, 5, 0.1]] },
    motion: { name: 'Təcilli hərəkət', w: 660, h: 440, anim: true, draw: drawMotion, p: { v0: 2, a: 1.5 }, ui: [['v0', 'Başlanğıc sürət v₀', -10, 20, 0.5], ['a', 'Təcil a', -3, 5, 0.1]] },
    fall: { name: 'Sərbəst düşmə', w: 380, h: 520, anim: true, draw: drawFall, p: { H: 20, g: 9.8 }, ui: [['H', 'Hündürlük (m)', 5, 100, 1], ['g', 'g (m/s²)', 1.6, 24.8, 0.1]] },
    atom: { name: 'Atomun quruluşu', w: 420, h: 440, anim: true, draw: drawAtom, p: { z: 11 }, ui: [['z', 'Sıra nömrəsi (1–20)', 1, 20, 1]] },
    lab: { name: 'Laboratoriya qabı', w: 220, h: 320, anim: true, draw: drawLab, p: { vessel: 'beaker', liquid: '#3b82f6', level: 0.5, target: '#ef4444', precipColor: '#f8fafc' }, ui: [['level', 'Maddənin miqdarı', 0, 1, 0.02]] },
    globe: { name: 'Qlobus', w: 460, h: 460, anim: true, draw: drawGlobe, p: { lon: -48, lat: -25, grid: true, lines: true, spin: false }, ui: [], drag: true }
  };
  return { DEF, V, renderMap, loadData, MAPC };
})();

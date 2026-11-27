// PenSync — 2D / 3D həndəsi fiqurlar və bucaq hesablanması (Windows versiyası ilə eyni həndəsə)
'use strict';

const KINDS_2D = ['Düz xətt', 'Ox (vektor)', 'İkitərəfli ox', 'Düzbucaqlı', 'Çevrə / Ellips', 'Üçbucaq',
  'Düzbucaqlı üçbucaq', 'Paraleloqram', 'Trapesiya', 'Romb', 'Beşbucaqlı', 'Altıbucaqlı', 'Koordinat (XY)', 'Transportir', 'Ölçü xətti', 'Saat siferblatı'];
const KINDS_3D = ['3D Kub / Paralelepiped', '3D Silindr', '3D Piramida', '3D Konus', '3D Sfera', '3D Üçbucaqlı prizma'];
const CURVED = new Set(['Saat siferblatı', 'Çevrə / Ellips', '3D Silindr', '3D Konus', '3D Sfera', 'Transportir']);
const LINE_LIKE = new Set(['Düz xətt', 'Ox (vektor)', 'İkitərəfli ox', 'Ölçü xətti']);
const PX_PER_CM = 96 / 2.54;

function isLineLike(kind) { return LINE_LIKE.has(kind); }
function is3D(kind) { return kind.startsWith('3D'); }

function angleDeg(prev, v, next) {
  const v1x = prev.x - v.x, v1y = prev.y - v.y, v2x = next.x - v.x, v2y = next.y - v.y;
  const m1 = Math.hypot(v1x, v1y), m2 = Math.hypot(v2x, v2y);
  if (m1 < 1 || m2 < 1) return 0;
  const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return Math.round(Math.acos(dot) * 1800 / Math.PI) / 10;
}

function fmtDeg(d) {
  const r = Math.round(d * 10) / 10;
  return (Math.abs(r - Math.round(r)) < 0.05 ? String(Math.round(r)) : r.toFixed(1)) + '°';
}

function rgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * Fiquru çəkir. s = {kind,x,y,w,h,depth,rot,skew,color,size,flipX,flipY,fill}
 * ctx artıq dünya koordinatlarındadır.
 */
function drawShape(ctx, s, showAngles) {
  const W = Math.max(2, s.w), H = Math.max(2, s.h);
  const cx = W / 2, cy = H / 2;
  const curved = CURVED.has(s.kind);
  const skew = s.skew || 0, rot = s.rot || 0;
  const tanK = Math.tan(skew * Math.PI / 180);
  // Çoxbucaqlılarda əyilim nöqtələrə riyazi tətbiq olunur ki, bucaqlar DÜZGÜN hesablansın
  const P = (x, y) => curved ? { x, y } : { x: x + (y - cy) * tanK, y };
  const angles = showAngles && !(curved && Math.abs(skew) > 0.01);
  const color = s.color, lw = s.size;
  const fill = s.fill ? rgba(color, 0.24) : null;

  ctx.save();
  ctx.translate(s.x, s.y);
  if (rot) { ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180); ctx.translate(-cx, -cy); }
  if (curved && skew) { ctx.translate(cx, cy); ctx.transform(1, 0, tanK, 1, 0, 0); ctx.translate(-cx, -cy); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  const markColor = rgba(color, 0.7);

  const line = (a, b, dashed) => {
    ctx.save();
    if (dashed) ctx.setLineDash([lw * 1.6 + 2, lw * 1.6 + 2]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
  };
  const thinDash = (a, b) => {
    ctx.save(); ctx.strokeStyle = markColor; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  };
  const poly = (pts, withAngles) => {
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.stroke();
    if (withAngles) for (let i = 0; i < pts.length; i++) mark(pts[(i - 1 + pts.length) % pts.length], pts[i], pts[(i + 1) % pts.length]);
  };
  const fillPoly = pts => {
    if (!fill) return;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  const arrow = (from, to) => {
    const a = Math.atan2(to.y - from.y, to.x - from.x), L = Math.max(12, lw * 3.5);
    line(to, { x: to.x - L * Math.cos(a - 0.4), y: to.y - L * Math.sin(a - 0.4) });
    line(to, { x: to.x - L * Math.cos(a + 0.4), y: to.y - L * Math.sin(a + 0.4) });
  };
  const badge = (x, y, text) => {
    ctx.save();
    ctx.font = 'bold 11px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(30,30,30,0.8)';
    roundRect(ctx, x, y, tw + 6, 16, 3); ctx.fill();
    ctx.fillStyle = '#FFEB3B'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 3, y + 8.5);
    ctx.restore();
  };
  const label = (x, y, text, size = 13) => {
    ctx.save(); ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.fillStyle = color; ctx.textBaseline = 'top';
    ctx.fillText(text, x, y); ctx.restore();
  };
  const rightMark = (v, a, b) => {
    let u1 = { x: a.x - v.x, y: a.y - v.y }, u2 = { x: b.x - v.x, y: b.y - v.y };
    const m1 = Math.hypot(u1.x, u1.y), m2 = Math.hypot(u2.x, u2.y);
    if (m1 < 8 || m2 < 8) return;
    u1 = { x: u1.x / m1, y: u1.y / m1 }; u2 = { x: u2.x / m2, y: u2.y / m2 };
    const q = 12;
    ctx.save(); ctx.strokeStyle = markColor; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(v.x + u1.x * q, v.y + u1.y * q);
    ctx.lineTo(v.x + (u1.x + u2.x) * q, v.y + (u1.y + u2.y) * q);
    ctx.lineTo(v.x + u2.x * q, v.y + u2.y * q);
    ctx.stroke(); ctx.restore();
  };
  // Təpədəki bucaq: qövs + dərəcə nişanı
  function mark(prev, v, next) {
    if (!angles) return;
    const deg = angleDeg(prev, v, next);
    if (deg <= 0) return;
    let a = { x: prev.x - v.x, y: prev.y - v.y }, b = { x: next.x - v.x, y: next.y - v.y };
    const m1 = Math.hypot(a.x, a.y), m2 = Math.hypot(b.x, b.y);
    if (m1 < 8 || m2 < 8) return;
    a = { x: a.x / m1, y: a.y / m1 }; b = { x: b.x / m2, y: b.y / m2 };
    const r = Math.min(22, Math.min(m1, m2) * 0.35);
    if (r >= 6) {
      ctx.save(); ctx.strokeStyle = markColor; ctx.lineWidth = 1.5;
      if (Math.abs(deg - 90) < 0.5) {
        const q = Math.min(14, r);
        ctx.beginPath();
        ctx.moveTo(v.x + a.x * q, v.y + a.y * q);
        ctx.lineTo(v.x + (a.x + b.x) * q, v.y + (a.y + b.y) * q);
        ctx.lineTo(v.x + b.x * q, v.y + b.y * q);
        ctx.stroke();
      } else {
        const a1 = Math.atan2(a.y, a.x), a2 = Math.atan2(b.y, b.x);
        const cross = a.x * b.y - a.y * b.x;
        ctx.beginPath(); ctx.arc(v.x, v.y, r, a1, a2, cross < 0); ctx.stroke();
      }
      ctx.restore();
    }
    let bx = a.x + b.x, by = a.y + b.y, bm = Math.hypot(bx, by);
    if (bm < 0.01) { bx = -a.y; by = a.x; bm = 1; }
    const dist = Math.min(38, Math.max(22, Math.min(m1, m2) * 0.42));
    badge(v.x + bx / bm * dist - 14, v.y + by / bm * dist - 9, fmtDeg(deg));
  }
  const halfArc = (cyy, ry, width) => { // ellipsin ön (aşağı) yarısı
    ctx.beginPath(); ctx.ellipse(W / 2, cyy, W / 2, ry, 0, 0, Math.PI); ctx.lineWidth = width ?? lw; ctx.stroke(); ctx.lineWidth = lw;
  };
  const dashedEllipse = (cyy, ry, thin) => {
    ctx.save();
    if (thin) { ctx.strokeStyle = markColor; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); }
    else ctx.setLineDash([lw * 1.6 + 2, lw * 1.6 + 2]);
    ctx.beginPath(); ctx.ellipse(W / 2, cyy, W / 2, ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  };

  const d = s.depth || 70;
  const dx = Math.min(d * 0.707, W * 0.6), dy = Math.min(d * 0.5, H * 0.6);

  switch (s.kind) {
    case 'Düz xətt': case 'Ox (vektor)': case 'İkitərəfli ox': {
      const a = P(s.flipX ? W : 0, s.flipY ? H : 0), b = P(s.flipX ? 0 : W, s.flipY ? 0 : H);
      line(a, b);
      if (s.kind !== 'Düz xətt') arrow(a, b);
      if (s.kind === 'İkitərəfli ox') arrow(b, a);
      if (angles && Math.abs(b.x - a.x) > 15 && Math.abs(b.y - a.y) > 8) {
        const r = { x: b.x, y: a.y };
        thinDash(a, r); mark(r, a, b);
      }
      break;
    }
    case 'Ölçü xətti': {
      // Memar / çertyoj: hər iki ucda ox, uclarda perpendikulyar çıxıntı, ortada uzunluq (sm)
      const a = { x: s.flipX ? W : 0, y: s.flipY ? H : 0 }, b = { x: s.flipX ? 0 : W, y: s.flipY ? 0 : H };
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 2) break;
      const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, nx = -uy, ny = ux, e = 10 + lw;
      ctx.save(); ctx.lineWidth = Math.max(1, lw * 0.7);
      line({ x: a.x + nx * e, y: a.y + ny * e }, { x: a.x - nx * e, y: a.y - ny * e });
      line({ x: b.x + nx * e, y: b.y + ny * e }, { x: b.x - nx * e, y: b.y - ny * e });
      line(a, b); arrow(a, b); arrow(b, a);
      ctx.restore();
      const cm = len / PX_PER_CM;
      const txt = cm >= 100 ? (cm / 100).toFixed(2) + ' m' : cm.toFixed(1) + ' sm';
      let ang = Math.atan2(uy, ux);
      if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
      ctx.save();
      ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.rotate(ang);
      ctx.font = `bold ${Math.max(12, 10 + lw)}px system-ui, sans-serif`;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(-tw / 2 - 4, -22 - lw, tw + 8, 18);
      ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(txt, 0, -6 - lw);
      ctx.restore();
      break;
    }
    case 'Saat siferblatı': { // saat öyrənmək üçün: əqrəblər s.time ("10:10")
      const r = Math.min(W, H) / 2, ccx = W / 2, ccy = H / 2;
      ctx.beginPath(); ctx.arc(ccx, ccy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill || 'rgba(255,255,255,0.92)'; ctx.fill(); ctx.stroke();
      ctx.save(); ctx.lineWidth = 1;
      for (let m = 0; m < 60; m++) {
        const a = m * Math.PI / 30, l = m % 5 === 0 ? 0.12 : 0.05;
        ctx.lineWidth = m % 5 === 0 ? 2.5 : 1;
        ctx.beginPath(); ctx.moveTo(ccx + Math.sin(a) * r * (1 - l), ccy - Math.cos(a) * r * (1 - l)); ctx.lineTo(ccx + Math.sin(a) * r * 0.97, ccy - Math.cos(a) * r * 0.97); ctx.stroke();
      }
      ctx.restore();
      ctx.save(); ctx.fillStyle = color; ctx.font = `bold ${Math.max(10, r * 0.16)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let h = 1; h <= 12; h++) { const a = h * Math.PI / 6; ctx.fillText(String(h), ccx + Math.sin(a) * r * 0.74, ccy - Math.cos(a) * r * 0.74); }
      ctx.restore();
      const [hh, mm] = String(s.time || '10:10').split(':').map(Number);
      const ha = ((hh % 12) + (mm || 0) / 60) * Math.PI / 6, ma = (mm || 0) * Math.PI / 30;
      ctx.save(); ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, r * 0.06); ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx + Math.sin(ha) * r * 0.5, ccy - Math.cos(ha) * r * 0.5); ctx.stroke();
      ctx.lineWidth = Math.max(2, r * 0.035); ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx + Math.sin(ma) * r * 0.8, ccy - Math.cos(ma) * r * 0.8); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(ccx, ccy, Math.max(3, r * 0.05), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'Çoxbucaqlı': { // əl ilə çəkilib tanınan fiqur: təpələr 0..1 nisbətində saxlanılır
      const q = s.poly || [];
      const pts = [];
      for (let i = 0; i + 1 < q.length; i += 2) pts.push(P(q[i] * W, q[i + 1] * H));
      if (pts.length >= 3) poly(pts, true);
      break;
    }
    case 'Düzbucaqlı': poly([P(0, 0), P(W, 0), P(W, H), P(0, H)], true); break;
    case 'Üçbucaq': poly([P(W / 2, 0), P(0, H), P(W, H)], true); break;
    case 'Düzbucaqlı üçbucaq': poly([P(0, 0), P(0, H), P(W, H)], true); break;
    case 'Paraleloqram': { const o = W * 0.25; poly([P(o, 0), P(W, 0), P(W - o, H), P(0, H)], true); break; }
    case 'Trapesiya': { const o = W * 0.22; poly([P(o, 0), P(W - o, 0), P(W, H), P(0, H)], true); break; }
    case 'Romb': poly([P(W / 2, 0), P(W, H / 2), P(W / 2, H), P(0, H / 2)], true); break;
    case 'Beşbucaqlı': case 'Altıbucaqlı': {
      const n = s.kind === 'Beşbucaqlı' ? 5 : 6, pts = [];
      for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + i * 2 * Math.PI / n; pts.push(P(W / 2 + W / 2 * Math.cos(t), H / 2 + H / 2 * Math.sin(t))); }
      poly(pts, true); break;
    }
    case 'Çevrə / Ellips': {
      ctx.beginPath(); ctx.ellipse(cx, cy, W / 2, H / 2, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      if (angles) {
        thinDash({ x: 0, y: cy }, { x: W, y: cy }); thinDash({ x: cx, y: 0 }, { x: cx, y: H });
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
        badge(cx + 6, cy - 22, Math.abs(W - H) < 1 ? `r = ${Math.round(W / 2)}` : 'O');
      }
      break;
    }
    case 'Koordinat (XY)': {
      line(P(0, cy), P(W, cy)); line(P(cx, H), P(cx, 0));
      arrow(P(0, cy), P(W, cy)); arrow(P(cx, H), P(cx, 0));
      ctx.save(); ctx.lineWidth = Math.max(1, lw * 0.5);
      const st = 25;
      const tick = (a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
      for (let x = cx + st; x < W - 12; x += st) tick(P(x, cy - 4), P(x, cy + 4));
      for (let x = cx - st; x > 4; x -= st) tick(P(x, cy - 4), P(x, cy + 4));
      for (let y = cy + st; y < H - 4; y += st) tick(P(cx - 4, y), P(cx + 4, y));
      for (let y = cy - st; y > 12; y -= st) tick(P(cx - 4, y), P(cx + 4, y));
      ctx.restore();
      const lx = P(W - 12, cy + 6), ly = P(cx + 8, 2), lo = P(cx - 14, cy + 4);
      label(lx.x, lx.y, 'x'); label(ly.x, ly.y, 'y'); label(lo.x, lo.y, 'O');
      break;
    }
    case 'Transportir': {
      ctx.beginPath(); ctx.ellipse(W / 2, H, W / 2, H, 0, Math.PI, Math.PI * 2); ctx.closePath();
      ctx.fillStyle = 'rgba(0,168,255,0.13)'; ctx.fill(); ctx.stroke();
      ctx.save(); ctx.lineWidth = 1;
      for (let deg = 0; deg <= 180; deg += 5) {
        const t = Math.PI * deg / 180, c = Math.cos(t), sn = Math.sin(t), len = deg % 10 === 0 ? 0.12 : 0.06;
        ctx.beginPath();
        ctx.moveTo(W / 2 - W / 2 * c, H - H * sn);
        ctx.lineTo(W / 2 - W / 2 * (1 - len) * c, H - H * (1 - len) * sn);
        ctx.stroke();
        if (deg % 30 === 0 && W > 140) label(W / 2 - W / 2 * 0.78 * c - 9, H - H * 0.78 * sn - 7, String(deg), 10);
      }
      ctx.restore();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(W / 2, H, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case '3D Kub / Paralelepiped': {
      const fw = W - dx;
      const f1 = P(0, dy), f2 = P(fw, dy), f3 = P(fw, H), f4 = P(0, H);
      const b1 = P(dx, 0), b2 = P(W, 0), b3 = P(W, H - dy), b4 = P(dx, H - dy);
      fillPoly([f1, f2, f3, f4]);
      line(b1, b4, true); line(b4, b3, true); line(f4, b4, true);
      line(f1, f2); line(f2, f3); line(f3, f4); line(f4, f1);
      line(b1, b2); line(b2, b3); line(f1, b1); line(f2, b2); line(f3, b3);
      mark(f1, f4, f3); mark(f2, f1, b1);
      break;
    }
    case '3D Piramida': {
      const apex = P(W / 2, 0), f4 = P(0, H), f3 = P(W - dx, H), b3 = P(W, H - dy), b4 = P(dx, H - dy);
      fillPoly([apex, f4, f3]);
      line(f4, b4, true); line(b4, b3, true); line(apex, b4, true);
      line(f4, f3); line(f3, b3); line(apex, f4); line(apex, f3); line(apex, b3);
      mark(f4, apex, f3); mark(apex, f4, f3); mark(f4, f3, apex);
      break;
    }
    case '3D Üçbucaqlı prizma': {
      const fw = W - dx;
      const fT = P(fw / 2, dy), fL = P(0, H), fR = P(fw, H);
      const bT = P(fw / 2 + dx, 0), bL = P(dx, H - dy), bR = P(W, H - dy);
      fillPoly([fT, fL, fR]);
      line(fL, bL, true); line(bT, bL, true); line(bL, bR, true);
      line(fT, fL); line(fL, fR); line(fR, fT); line(fT, bT); line(fR, bR); line(bT, bR);
      mark(fR, fT, fL); mark(fT, fL, fR); mark(fL, fR, fT);
      break;
    }
    case '3D Silindr': {
      const ry = Math.min(Math.max(8, d * 0.28), H / 3);
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, ry, W, H - 2 * ry); }
      ctx.beginPath(); ctx.ellipse(W / 2, ry, W / 2, ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      dashedEllipse(H - ry, ry);
      halfArc(H - ry, ry);
      line({ x: 0, y: ry }, { x: 0, y: H - ry }); line({ x: W, y: ry }, { x: W, y: H - ry });
      if (angles) {
        const top = { x: W / 2, y: ry }, bot = { x: W / 2, y: H - ry };
        thinDash(top, bot); thinDash(bot, { x: W, y: H - ry });
        rightMark(bot, { x: W / 2, y: H / 2 }, { x: W, y: H - ry });
        badge(W / 2 + 6, H / 2 - 10, 'h'); badge(W * 0.72, H - ry - 20, 'r');
      }
      break;
    }
    case '3D Konus': {
      const ry = Math.min(Math.max(8, d * 0.28), H / 3);
      const apex = { x: W / 2, y: 0 }, L = { x: 0, y: H - ry }, R = { x: W, y: H - ry }, bot = { x: W / 2, y: H - ry };
      fillPoly([apex, L, R]);
      dashedEllipse(H - ry, ry);
      halfArc(H - ry, ry);
      line(apex, L); line(apex, R);
      if (angles) {
        thinDash(apex, bot); thinDash(bot, R);
        rightMark(bot, apex, R);
        mark(L, apex, R); mark(apex, L, R);
      }
      break;
    }
    case '3D Sfera': {
      ctx.beginPath(); ctx.ellipse(cx, cy, W / 2, H / 2, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.stroke();
      const ry = Math.min(Math.max(8, d * 0.35), H / 2.5);
      dashedEllipse(cy, ry, true);
      halfArc(cy, ry, Math.max(1.2, lw * 0.65));
      if (angles) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
        thinDash({ x: cx, y: cy }, { x: W, y: cy });
        badge(W * 0.7, cy - 20, 'R');
      }
      break;
    }
    default:
      ctx.strokeRect(0, 0, W, H);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

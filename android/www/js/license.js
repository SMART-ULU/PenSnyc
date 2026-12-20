// PenSync — lisenziya və 90 günlük sınaq (veb / Android).
// Pulsuz səviyyə: Yazı, PDF/PowerPoint, Səhifələr. Qalan funksiyalar sınaq bitəndən sonra açar istəyir.
// Açar kriptoqrafik imza ilə qorunur (ECDSA P-256) və yalnız bu cihazda işləyir.
'use strict';
window.LICENSE = (function () {
  const TRIAL_DAYS = 90;
  // İctimai açar (gizli açar müəllifdədir; bununla yalnız yoxlama olur, açar yaradıla bilmir)
  const PUB = { kty: 'EC', crv: 'P-256', x: 'dcPmf7qg0gtM78EGBI4mjjRYCnbsz72-hN2hECQPbxE', y: 'kBXx8KWf7N0FIYaD4HpaoEMEgDbe34jx6viSzziu5Fk' };
  const DAY = 86400000;
  const T = window.T || (s => s);
  const get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } };
  const today = () => new Date().toISOString().slice(0, 10);
  const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  // ---- cihaz kodu: ilk açılışda yaradılır, bu cihaza bağlı qalır
  function device() {
    let d = get('pensync.device');
    if (!d || d.length < 16) {
      const a = new Uint8Array(15);
      (crypto.getRandomValues ? crypto : window.msCrypto).getRandomValues(a);
      const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      d = ''; let bits = 0, val = 0;
      for (const b of a) { val = (val << 8) | b; bits += 8; while (bits >= 5) { d += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
      set('pensync.device', d);
    }
    return d;
  }
  const devicePretty = () => device().match(/.{1,4}/g).join('-');

  // ---- sınaq sayğacı (saatın geri çevrilməsinə qarşı sadə qoruma)
  function trialStart() {
    let s = get('pensync.trial');
    if (!s) { s = today(); set('pensync.trial', s); }
    return s;
  }
  function daysLeft() {
    const start = new Date(trialStart() + 'T00:00:00Z').getTime();
    let now = Date.now();
    const seen = +get('pensync.seen') || now;
    if (now < seen) now = seen; else set('pensync.seen', String(now)); // saat geri çevrilsə sınaq uzanmır
    return Math.max(0, TRIAL_DAYS - Math.floor((now - start) / DAY));
  }

  // ---- açar yoxlaması
  function b64urlDec(s) {
    s = String(s).replace(/[^A-Za-z0-9_-]/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  async function verify(keyStr) {
    try {
      const e = b64urlDec(keyStr);
      if (e[0] !== 1) return null;
      const plen = e[1], payload = e.slice(2, 2 + plen), sig = e.slice(2 + plen);
      const pub = await crypto.subtle.importKey('jwk', PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, sig, payload);
      if (!ok) return null;
      const data = JSON.parse(new TextDecoder().decode(payload));
      if (norm(data.d) !== device()) return null;
      return data;
    } catch (_) { return null; }
  }

  let licensed = false;
  async function init() {
    const key = get('pensync.license');
    if (key) licensed = !!(await verify(key));
  }
  init();

  const allowed = () => licensed || daysLeft() > 0;
  function status() {
    if (licensed) return { state: 'licensed' };
    const d = daysLeft();
    return { state: d > 0 ? 'trial' : 'expired', daysLeft: d };
  }

  async function apply(keyStr) {
    const data = await verify(keyStr);
    if (!data) return false;
    set('pensync.license', String(keyStr).trim());
    licensed = true;
    return true;
  }

  // ---- UI
  function refreshPanel() {
    const box = document.getElementById('lic-status'); if (!box) return;
    const s = status();
    document.getElementById('lic-device').value = devicePretty();
    const area = document.getElementById('lic-locked-note');
    if (s.state === 'licensed') {
      box.innerHTML = '✅ <b>' + T('Lisenziya aktivdir') + '</b> — ' + T('bütün funksiyalar açıqdır.');
      if (area) area.hidden = true;
    } else if (s.state === 'trial') {
      box.innerHTML = '⏳ ' + T('Sınaq müddəti') + ': <b>' + s.daysLeft + '</b> ' + T('gün qalıb') + '.';
      if (area) area.hidden = false;
    } else {
      box.innerHTML = '🔒 <b>' + T('Sınaq müddəti bitib') + '.</b> ' + T('Pulsuz: yazı, PDF, səhifələr. Qalanları açmaq üçün açar daxil edin.');
      if (area) area.hidden = false;
    }
  }
  function showPanel() {
    if (window.closeSheets) window.closeSheets();
    const sh = document.getElementById('sheet-license'); if (sh) sh.hidden = false;
    refreshPanel();
  }
  function lock(label) {
    if (window.toast) window.toast('🔒 ' + (label ? label + ' — ' : '') + T('bu funksiya sınaqdan sonra kilidlidir'));
    showPanel();
  }

  function bind() {
    const paste = document.getElementById('lic-key'), ok = document.getElementById('lic-apply');
    if (ok) ok.addEventListener('click', async () => {
      const good = await apply(paste.value);
      if (window.toast) window.toast(good ? '✅ ' + T('Lisenziya aktivləşdi') : '❌ ' + T('Açar yanlışdır və ya bu cihaz üçün deyil'));
      if (good) { refreshPanel(); if (window.updateUI) window.updateUI(); }
    });
    const copy = document.getElementById('lic-copy');
    if (copy) copy.addEventListener('click', () => {
      const v = devicePretty();
      if (navigator.clipboard) navigator.clipboard.writeText(v);
      if (window.toast) window.toast(T('Cihaz kodu kopyalandı') + ': ' + v);
    });
    const open = document.getElementById('m-license');
    if (open) open.addEventListener('click', showPanel);
  }
  if (document.readyState !== 'loading') bind(); else document.addEventListener('DOMContentLoaded', bind);

  return { allowed, status, apply, showPanel, lock, device, devicePretty, daysLeft, refreshPanel };
})();

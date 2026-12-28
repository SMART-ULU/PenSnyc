/* Dərs lövhəsi: idarəetmə panelləri, toxunma, kitabxana, test bankı, taymer, idxal və ixrac */
(function () {
  const A = APP, ST = A.ST, SEL = A.SEL, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const cv = A.cv;
  let DL = null, DESK = null;

  /* ================= köməkçi pəncərələr ================= */
  const modalEl = $('#modal'), mbox = $('#modal .mbox');
  let modalClose = null;
  function modal(html, mount, opts) {
    mbox.innerHTML = html; modalEl.classList.remove('hidden');
    return new Promise(res => {
      modalClose = v => { modalEl.classList.add('hidden'); mbox.innerHTML = ''; modalClose = null; res(v); };
      mount && mount(mbox, modalClose);
      mbox.querySelectorAll('[data-close]').forEach(b => b.onclick = () => modalClose(b.dataset.close === '1' ? true : null));
    });
  }
  modalEl.addEventListener('pointerdown', e => { if (e.target === modalEl && modalClose) modalClose(null); });
  const confirmBox = (title, text, yes, danger) => modal(`<h3>${U.esc(title)}</h3><p>${U.esc(text)}</p><div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn ${danger ? 'dan' : 'pri'}" data-close="1">${U.esc(yes)}</button></div>`).then(v => v === true);
  let toastT = 0;
  function toast(s, ms) { const t = $('#toast'); t.textContent = s; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms || 2600); }
  A.toast = toast;
  window.addEventListener('error', e => { const el = $('#err'); el.textContent = 'Xəta: ' + (e.message || e.error); el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 8000); });
  window.addEventListener('unhandledrejection', e => { console.warn(e.reason); });

  function pickColor(init, title) {
    return modal(`<h3>${U.esc(title || 'Rəng seçin')}</h3><div class="pal">${U.PALETTE.map(c => `<button data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
      <div class="row" style="display:flex;gap:10px;align-items:center;margin-top:6px"><label class="rng">Öz rənginiz <input type="color" id="pcC" value="${init || '#000000'}"></label><input type="text" id="pcH" value="${init || ''}" placeholder="#rrggbb" style="width:120px"></div>
      <div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn pri" id="pcOk">Seç</button></div>`, (m, close) => {
      m.querySelectorAll('.pal button').forEach(b => b.onclick = () => close(b.dataset.c));
      const ci = m.querySelector('#pcC'), hi = m.querySelector('#pcH');
      ci.oninput = () => hi.value = ci.value;
      m.querySelector('#pcOk').onclick = () => { const v = hi.value.trim(); close(/^#[0-9a-f]{6}$/i.test(v) ? v : ci.value); };
    });
  }

  /* ================= alətlər paneli ================= */
  function paintIcons() {
    $$('#topbar .tb').forEach(b => { const k = b.dataset.tool || b.dataset.act; const i = b.querySelector('i'); if (!i) return; let svg = k === 'mini' ? `<img src="${LOGO_PNG}" alt="" style="width:24px;height:24px;border-radius:50%;display:block">` : k === 'pen' ? ICONS2.pen(ST.pen.type, A.color()) : k === 'edit' ? ICONS2.I[barEditing ? 'editOpen' : 'edit'] : k === 'fold' ? ICONS2.I[ST.ui.folded ? 'unfold' : 'fold'] : (ICONS2.I[k] || U.ICON[k] || ''); if (i._svg !== svg) { i.innerHTML = svg; i._svg = svg; } if (b.title) { b.dataset.tip = b.title; b.removeAttribute('title'); } b.setAttribute('aria-label', b.dataset.tip || ''); });
    const pb = $('#topbar [data-tool=pen]'); if (pb && !pb.querySelector('.pmark')) pb.appendChild(U.el('b', { class: 'pmark' }));
    const bb = $('#bBg'); if (bb) bb.style.setProperty('--bgc', A.page().bg.type === 'transparent' ? '#e5e7eb' : A.page().bg.color);
  }
  /* paneldəki rəng kvadratları: toxun → seç, iki dəfə toxun və ya basıb saxla → palitra */
  let sqKey = '';
  function renderBarSq() {
    const bg = A.page().bg, key = ST.pen.colors.join() + ST.pen.ci + bg.colors.join() + bg.color + bg.type + ST.pen.type;
    if (key === sqKey) return; sqKey = key;
    $('#penSq').innerHTML = ST.pen.colors.map((c, i) => `<button class="${i === ST.pen.ci ? 'on' : ''}" data-psq="${i}" style="background:${c}" aria-label="Qələm rəngi ${i + 1}" title="Toxunun: seçin. İki dəfə toxunun: dəyişin"></button>`).join('');
    $('#bgSq').innerHTML = bg.colors.map((c, i) => `<button class="${bg.type !== 'transparent' && bg.color === c ? 'on' : ''}" data-bsq="${i}" style="background:${c}" aria-label="Fon rəngi ${i + 1}" title="Toxunun: seçin. İki dəfə toxunun: dəyişin"></button>`).join('');
    paintIcons();
  }
  A.renderBarSq = () => { sqKey = ''; renderBarSq(); updateCursor(); };
  const DRAW_TOOLS = new Set(['pen', 'magic', 'shapes', 'text', 'paint', 'laser']);
  async function editPenColor(i) { ST.pen.ci = i; const c = await pickColor(ST.pen.colors[i], `Qələmin ${i + 1}-ci rəngini dəyiş`); if (c) ST.pen.colors[i] = c; A.renderBarSq(); applySelColor(); A.save(); }
  async function editBgColor(i) { const bg = A.page().bg; const c = await pickColor(bg.colors[i], `Fonun ${i + 1}-ci rəngini dəyiş`); if (c) { bg.colors[i] = c; bg.color = c; if (bg.type === 'transparent') bg.type = 'plain'; A.changed(); } A.renderBarSq(); }
  let sqTap = { k: '', t: 0 }, sqLp = false;
  ['penSq', 'bgSq'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; sqLp = false; const t = setTimeout(() => { sqLp = true; b.dataset.psq != null ? editPenColor(+b.dataset.psq) : editBgColor(+b.dataset.bsq); }, 550); const stop = () => { clearTimeout(t); b.removeEventListener('pointerup', stop); b.removeEventListener('pointerleave', stop); }; b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; if (sqLp) { sqLp = false; return; }
      const k = id + (b.dataset.psq || b.dataset.bsq), now = Date.now(), dbl = sqTap.k === k && now - sqTap.t < 420; sqTap = { k, t: now };
      if (b.dataset.psq != null) { const i = +b.dataset.psq; if (dbl) { editPenColor(i); return; } ST.pen.ci = i; if (!DRAW_TOOLS.has(ST.tool)) setTool('pen'); applySelColor(); A.renderBarSq(); A.save(); }
      else { const i = +b.dataset.bsq; if (dbl) { editBgColor(i); return; } const bg = A.page().bg; bg.color = bg.colors[i]; if (bg.type === 'transparent') bg.type = 'plain'; A.changed(); A.renderBarSq(); }
    });
  });
  function setTool(t, opts) {
    // şəffaf ekranda: ox (Seç) seçiləndə siçan arxadakı proqramlara keçir, başqa alət seçiləndə yenə lövhəyə yazılır
    if (A.transparentWindow && A.setThrough && !(opts && opts.noThrough)) { if (t === 'select') { if (!A.isThrough()) A.setThrough(true); } else if (A.isThrough()) A.setThrough(false); }
    if (LIC.locked(t)) { lockedDialog(t); return; }
    if (t === 'scissors' && !(opts && opts.board) && window.dlNative && window.dlNative.snip) { snipFlow(); return; }
    ST.tool = t; if (t !== 'select') { SEL.clear(); onSel(); }
    const bgb = document.getElementById('bBg'); if (bgb) bgb.classList.remove('on');
    if (through && t !== 'hand' && t !== 'select') setThrough(false);
    $$('#topbar [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    sub(t); if (!(opts && opts.showSub)) $('#subbar').classList.add('hidden'); A.setOverlay(null); A.render();
    updateCursor();
  }
  /* kursor: böyük artı işarəsi əvəzinə qələmin ucu kimi kiçik nöqtə (rəngi və ölçüsü qələmdən) */
  function dotCursor(color, d, ring) {
    d = Math.round(U.clamp(d, 4, 40)); const S = d + 6, c = S / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><circle cx="${c}" cy="${c}" r="${d / 2}" fill="${ring ? 'none' : color}" stroke="${ring ? '#1b1d22' : '#ffffff'}" stroke-width="${ring ? 1.5 : 1.5}"/>${ring ? `<circle cx="${c}" cy="${c}" r="${d / 2 + 1.5}" fill="none" stroke="#ffffff" stroke-width="1"/>` : `<circle cx="${c}" cy="${c}" r="${d / 2 + 1}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1"/>`}</svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${Math.round(c)} ${Math.round(c)}, crosshair`;
  }
  function updateCursor() {
    const t = ST.tool, z = A.page().cam.z;
    if (t === 'hand') cv.style.cursor = 'grab';
    else if (t === 'select') cv.style.cursor = 'default';
    else if (t === 'text') cv.style.cursor = 'text';
    else if (t === 'pen') cv.style.cursor = dotCursor(A.color(), ST.pen.size[ST.pen.type] * (ST.pen.type === 'hl' ? 1 : 1));
    else if (t === 'magic') cv.style.cursor = dotCursor(A.color(), ST.magic.size);
    else if (t === 'laser') cv.style.cursor = dotCursor(ST.laserColor, 10);
    else if (t === 'eraser') cv.style.cursor = dotCursor('#ffffff', 6, true);
    else cv.style.cursor = dotCursor(A.color(), 5);
  }
  A.updateCursor = updateCursor;
  A.setTool = setTool;
  // panel: bir basış aləti seçir, basıb saxlayanda (və ya sağ düymə ilə) onun seçimləri açılır
  let toolLp = false;
  document.getElementById('topbar').addEventListener('pointerdown', e => {
    const b = e.target.closest('.tb[data-tool]'); if (!b || barEditing) return; const t = b.dataset.tool;
    if (t === 'pen' || t === 'scissors') return; toolLp = false;
    longPress(b, () => { toolLp = true; if (LIC.locked(t)) return; setTool(t, { showSub: true }); });
  });
  document.getElementById('topbar').addEventListener('contextmenu', e => {
    const b = e.target.closest('.tb[data-tool]'); if (!b) return; e.preventDefault(); const t = b.dataset.tool;
    if (t === 'pen' || t === 'scissors' || LIC.locked(t)) return; toolLp = true; setTool(t, { showSub: true });
  });
  $('#topbar').addEventListener('click', e => {
    const b = e.target.closest('.tb'); if (!b) return;
    if (b.dataset.tool && toolLp) { toolLp = false; lpFired = false; return; }
    const lk = b.dataset.tool || b.dataset.act; if (LIC.locked(lk)) { lockedDialog(lk); return; }
    if (b.dataset.tool === 'select' && A.transparentWindow && A.setThrough) { if (ST.tool !== 'select') setTool('select'); else if (!A.isThrough()) A.setThrough(true); return; }
    if (b.dataset.tool === 'shapes') { const sb = $('#subbar'); if (ST.tool === 'shapes' && !sb.classList.contains('hidden')) { sb.classList.add('hidden'); return; } setTool('shapes', { showSub: true }); return; }
    if (b.dataset.tool) { if (b.dataset.tool === ST.tool) { $('#subbar').classList.add('hidden'); if (b.dataset.tool !== 'scissors') return; } setTool(b.dataset.tool); }
    else ACTS[b.dataset.act] && ACTS[b.dataset.act](b);
  });
  /* ---------- panelin düzəni: kilidi aç, sürüşdür, kilidlə ---------- */
  let barEditing = false; const barEl = document.getElementById('topbar');
  const itemKey = el => el.dataset.key || el.dataset.tool || el.dataset.act || el.id;
  const barItems = () => [...barEl.children].filter(el => el.id !== 'grip');
  const DEFAULT_ORDER = barItems().map(itemKey);
  // paneldə hansı düymələrin görünəcəyi (quş qoyulan görünür)
  const ALWAYS = new Set(['menu']);
  function applyHidden() { const hid = new Set(ST.ui.hidden || []); barItems().forEach(el => el.classList.toggle('ui-off', hid.has(itemKey(el)) && !ALWAYS.has(itemKey(el)))); }
  function applyPagesVis() { document.body.classList.toggle('no-pages', ST.ui.pages === false); }
  function barButtonsDialog() {
    const hid = new Set(ST.ui.hidden || []);
    const NAMES = { penSq: 'Qələm rəngləri', bgSq: 'Fon rəngləri' };
    const items = barItems().filter(el => !el.classList.contains('sep')).map(el => { const k = itemKey(el), sp = el.querySelector('span'), ic = el.querySelector('i'); return { k, name: NAMES[el.id] || (sp ? sp.textContent : k), icon: ic ? ic.innerHTML : '' }; });
    modal(`<h3>Paneldəki düymələr</h3><div class="bbl">${items.map(it => `<label class="bbi"><input type="checkbox" data-bk="${U.esc(it.k)}" ${hid.has(it.k) ? '' : 'checked'} ${ALWAYS.has(it.k) ? 'disabled' : ''}><span class="ic">${it.icon}</span><span>${U.esc(it.name)}</span></label>`).join('')}</div><div class="acts"><button class="btn" data-all>Hamısını göstər</button><button class="btn pri" data-close="0">Hazırdır</button></div>`, m => {
      const upd = () => { ST.ui.hidden = [...m.querySelectorAll('[data-bk]')].filter(x => !x.checked).map(x => x.dataset.bk); applyHidden(); layoutBar(); A.save(); };
      m.querySelectorAll('[data-bk]').forEach(x => x.onchange = upd);
      m.querySelector('[data-all]').onclick = () => { m.querySelectorAll('[data-bk]').forEach(x => { x.checked = true; }); upd(); };
    });
  }
  function applyOrder() {
    const want = Array.isArray(ST.ui.order) ? ST.ui.order : null; if (!want) return;
    const map = new Map(barItems().map(el => [itemKey(el), el]));
    const keys = want.filter(k => map.has(k));
    DEFAULT_ORDER.forEach((k, i) => { if (!keys.includes(k) && map.has(k)) keys.splice(Math.min(i, keys.length), 0, k); });
    keys.forEach(k => barEl.appendChild(map.get(k)));
  }
  function setEditing(on) {
    barEditing = on; barEl.classList.toggle('editing', on); paintIcons(); closeFly();
    if (on) { $('#subbar').classList.add('hidden'); if (ST.ui.folded) { ST.ui.folded = false; layoutBar(); } toast('Düymələri tutub istədiyiniz yerə sürüşdürün. Bitirəndə «Düzən» düyməsinə yenə basın.', 5000); }
    else { ST.ui.order = barItems().map(itemKey); A.save(); layoutBar(); toast('Panel kilidləndi, yeni düzülüş saxlandı'); }
  }
  let reo = null;
  barEl.addEventListener('pointerdown', e => {
    if (!barEditing) return; const it = e.target.closest('#topbar > *'); if (!it || it.id === 'grip' || it.id === 'bEdit') return;
    e.stopPropagation(); e.preventDefault(); barEl.setPointerCapture(e.pointerId); reo = { el: it, moved: false, sx: e.clientX, sy: e.clientY }; it.classList.add('dragging');
  }, true);
  barEl.addEventListener('pointermove', e => {
    if (!reo) return; if (!reo.moved && Math.hypot(e.clientX - reo.sx, e.clientY - reo.sy) < 4) return; reo.moved = true;
    const v = barEl.classList.contains('v');
    for (const el of barItems()) {
      if (el === reo.el) continue; const r = el.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        const after = v ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
        barEl.insertBefore(reo.el, after ? el.nextSibling : el); break;
      }
    }
  });
  const reoEnd = () => { if (!reo) return; reo.el.classList.remove('dragging'); reo = null; };
  barEl.addEventListener('pointerup', reoEnd); barEl.addEventListener('pointercancel', reoEnd);
  barEl.addEventListener('click', e => { if (barEditing && !e.target.closest('#bEdit')) { e.stopPropagation(); e.preventDefault(); } }, true);
  A.setEditing = setEditing; A.barOrder = () => barItems().map(itemKey);
  const DOCK_NEXT = { top: 'right', right: 'left', left: 'bottom', bottom: 'top', free: 'right' };
  const ACTS = {
    dock: () => { ST.ui.dock = DOCK_NEXT[ST.ui.dock] || 'right'; ST.ui.x = ST.ui.y = null; layoutBar(); A.save(); },
    mini: () => setMini(true),
    edit: () => setEditing(!barEditing),
    resetbar: () => { ST.ui.order = null; DEFAULT_ORDER.forEach(k => { const el = barItems().find(x => itemKey(x) === k); if (el) barEl.appendChild(el); }); A.save(); layoutBar(); },
    trash: () => { const pg = A.page(); A.magicClear(); if (editing) editing.finish(); if (!pg.objs.length) { toast('Səhifə onsuz da boşdur'); return; } pg.objs = []; SEL.clear(); onSel(); A.commit(); toast('Hamısı silindi. Geri qaytarmaq üçün «Geri» düyməsini basın', 4000); },
    auto: () => { ST.auto = !ST.auto; $('#bAuto').classList.toggle('on', ST.auto); toast(ST.auto ? 'Avto-fiqur açıqdır: əllə çəkdiyiniz dairə, xətt, üçbucaq və düzbucaqlı düzələcək' : 'Avto-fiqur bağlıdır. Qələmi xəttin sonunda bir an saxlasanız, yenə düzələcək'); A.save(); },
    undo: () => A.undo(), redo: () => A.redo(),
    lib: () => toggleDrawer('lib'), bank: () => toggleDrawer('bank'),
    fold: () => { ST.ui.folded = !ST.ui.folded; layoutBar(); A.save(); },
    transp: () => transparentDialog(),
    rec: () => REC.toggle(),
    archive: () => archiveDialog(),
    sheet: () => addSheet(),
    quit: async () => { try { await A.save(true); } catch (e) { } window.close(); },
    bg: () => { const sb = $('#subbar'); if (sb.dataset.mode === 'bg' && !sb.classList.contains('hidden')) { sb.classList.add('hidden'); sb.dataset.mode = ''; $('#bBg').classList.remove('on'); } else { sub('bg'); $('#bBg').classList.add('on'); } }, open: () => $('#fileIn').click(), timer: () => TIMER.show(), send: () => sendDialog(), menu: () => menuDialog()
  };

  /* ---------- panelin yeri, sürüşdürülməsi və rəngi ---------- */
  const bar = $('#topbar'), grip = $('#grip');
  function lum(hex) { const [r, g, b] = U.hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function applyBarColor() {
    const c = ST.ui.color; [bar, $('#subbar')].forEach(el => { if (c) { el.style.setProperty('--barbg', c); el.style.setProperty('--barink', lum(c) > 0.55 ? '#1b1d22' : '#ffffff'); } else { el.style.removeProperty('--barbg'); el.style.removeProperty('--barink'); } });
  }
  function layoutBar() {
    const u = ST.ui, W = innerWidth, H = innerHeight, v = u.dock === 'left' || u.dock === 'right';
    bar.classList.toggle('v', v); bar.classList.toggle('folded', !!u.folded);
    bar.classList.toggle('nolabels', u.labels === false); paintIcons();
    $('#bFold').style.transform = v ? 'rotate(90deg)' : '';
    bar.style.left = bar.style.top = '0px'; fitBar(v, W, H);
    const bw = bar.offsetWidth, bh = bar.offsetHeight, pagesH = 66;
    let x, y;
    if (u.dock === 'top') { y = 8; x = u.x == null ? (W - bw) / 2 : u.x; }
    else if (u.dock === 'bottom') { y = H - bh - pagesH; x = u.x == null ? (W - bw) / 2 : u.x; }
    else if (u.dock === 'left') { x = 8; y = u.y == null ? (H - bh) / 2 : u.y; }
    else if (u.dock === 'right') { x = W - bw - 8; y = u.y == null ? (H - bh) / 2 : u.y; }
    else { x = u.x == null ? (W - bw) / 2 : u.x; y = u.y == null ? 80 : u.y; }
    bar.style.left = U.clamp(x, 4, Math.max(4, W - bw - 4)) + 'px'; bar.style.top = U.clamp(y, 4, Math.max(4, H - bh - 4)) + 'px';
    document.body.classList.toggle('dock-right', u.dock === 'right');
    applyBarColor(); placeSub();
  }
  /* panel ekrana tam sığsın: üfüqidə lazım olsa sətirlərə bölünür, yanda ən azı iki sütun olur */
  function fitBar(v, W, H) {
    bar.style.width = ''; bar.style.gridTemplateColumns = '';
    const items = [...bar.children].filter(el => el.id !== 'grip' && !el.classList.contains('sep') && getComputedStyle(el).display !== 'none');
    if (!items.length || !items[0].offsetWidth) return;
    if (v) {
      const cell = Math.max(...items.map(el => el.offsetHeight)) + 3, gripH = 22, avail = H - 16 - gripH - 12;
      const rowsFit = Math.max(1, Math.floor(avail / cell)), cols = Math.max(2, Math.ceil(items.length / rowsFit));
      bar.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    } else {
      const gap = 2, pad = 16, avail = W - 16 - pad;
      const total = [...bar.children].filter(el => getComputedStyle(el).display !== 'none').reduce((a, el) => a + el.offsetWidth + gap, 0);
      if (total > avail) { const rows = Math.ceil(total / avail), widest = Math.max(...items.map(el => el.offsetWidth)); bar.style.width = Math.min(W - 16, Math.ceil(total / rows) + widest + pad) + 'px'; }
    }
  }
  function placeSub() {
    const s = $('#subbar'); if (!s || s.classList.contains('hidden')) return;
    const r = bar.getBoundingClientRect(), W = innerWidth, H = innerHeight, d = ST.ui.dock;
    s.style.left = s.style.top = '0px'; s.style.transform = 'none';
    const sw = s.offsetWidth, sh = s.offsetHeight; let x, y;
    if (d === 'left') { x = r.right + 6; y = r.top; }
    else if (d === 'right') { x = r.left - sw - 6; y = r.top; }
    else if (d === 'bottom' || (d === 'free' && r.bottom + sh + 6 > H - 70)) { x = r.left; y = r.top - sh - 6; }
    else { x = r.left; y = r.bottom + 6; }
    s.style.left = U.clamp(x, 4, Math.max(4, W - sw - 4)) + 'px'; s.style.top = U.clamp(y, 4, Math.max(4, H - sh - 4)) + 'px';
  }
  A.layoutBar = layoutBar;
  let gdrag = null, gTap = 0, hint = null;
  grip.addEventListener('pointerdown', e => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId); const r = bar.getBoundingClientRect();
    gdrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
  });
  function dockAt(x, y) { const W = innerWidth, H = innerHeight, m = 64; if (y < m) return 'top'; if (y > H - m - 50) return 'bottom'; if (x < m) return 'left'; if (x > W - m) return 'right'; return 'free'; }
  grip.addEventListener('pointermove', e => {
    if (!gdrag) return; if (!gdrag.moved && Math.hypot(e.clientX - gdrag.sx, e.clientY - gdrag.sy) < 5) return;
    gdrag.moved = true; bar.classList.add('drag'); $('#subbar').classList.add('hidden');
    bar.style.left = U.clamp(e.clientX - gdrag.dx, 0, innerWidth - bar.offsetWidth) + 'px'; bar.style.top = U.clamp(e.clientY - gdrag.dy, 0, innerHeight - bar.offsetHeight) + 'px';
    const d = dockAt(e.clientX, e.clientY);
    if (!hint) { hint = U.el('div', { class: 'dock-hint' }); document.body.appendChild(hint); }
    const W = innerWidth, H = innerHeight, st = { top: [0, 0, W, 60], bottom: [0, H - 120, W, 60], left: [0, 0, 60, H], right: [W - 60, 0, 60, H] }[d];
    if (st) { hint.style.display = 'block'; hint.style.left = st[0] + 4 + 'px'; hint.style.top = st[1] + 4 + 'px'; hint.style.width = st[2] - 8 + 'px'; hint.style.height = st[3] - 8 + 'px'; } else hint.style.display = 'none';
  });
  const gripUp = async e => {
    if (!gdrag) return; const g = gdrag; gdrag = null; bar.classList.remove('drag'); if (hint) { hint.remove(); hint = null; }
    if (!g.moved) { const now = Date.now(); if (now - gTap < 400) { gTap = 0; const c = await pickColor(ST.ui.color || '#ffffff', 'Panelin rəngi'); if (c) { ST.ui.color = c; applyBarColor(); A.save(); } } else gTap = now; if (!$('#subbar').innerHTML) return; $('#subbar').classList.remove('hidden'); placeSub(); return; }
    const d = dockAt(e.clientX, e.clientY), r = bar.getBoundingClientRect(); ST.ui.dock = d;
    if (d === 'top' || d === 'bottom') { ST.ui.x = r.left; ST.ui.y = null; } else if (d === 'left' || d === 'right') { ST.ui.y = r.top; ST.ui.x = null; } else { ST.ui.x = r.left; ST.ui.y = r.top; }
    layoutBar(); if ($('#subbar').innerHTML) $('#subbar').classList.remove('hidden'); placeSub(); A.save();
  };
  grip.addEventListener('pointerup', gripUp); grip.addEventListener('pointercancel', gripUp);
  window.addEventListener('resize', () => layoutBar());

  /* ---------- yumru loqo: panel yığılanda yalnız bu qalır ---------- */
  const LOGO = `<img src="${LOGO_PNG}" alt="PenSync" draggable="false">`;
  const bubble = U.el('button', { id: 'bubble', class: 'hidden', title: 'Paneli aç', 'aria-label': 'Paneli aç' }, LOGO);
  document.getElementById('app').appendChild(bubble);
  function placeBubble() { const u = ST.ui, x = u.bx == null ? innerWidth - 76 : u.bx, y = u.by == null ? 16 : u.by; bubble.style.left = U.clamp(x, 4, innerWidth - 64) + 'px'; bubble.style.top = U.clamp(y, 4, innerHeight - 64) + 'px'; }
  function setMini(on) {
    ST.ui.mini = on; bar.classList.toggle('hidden', on); bubble.classList.toggle('hidden', !on);
    if (on) { $('#subbar').classList.add('hidden'); closeFly(); placeBubble(); } else { layoutBar(); }
    A.save();
  }
  A.setMini = setMini;
  let bdrag = null;
  bubble.addEventListener('pointerdown', e => { bubble.setPointerCapture(e.pointerId); const r = bubble.getBoundingClientRect(); bdrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false }; });
  bubble.addEventListener('pointermove', e => { if (!bdrag) return; if (!bdrag.moved && Math.hypot(e.clientX - bdrag.sx, e.clientY - bdrag.sy) < 6) return; bdrag.moved = true; ST.ui.bx = e.clientX - bdrag.dx; ST.ui.by = e.clientY - bdrag.dy; placeBubble(); });
  bubble.addEventListener('pointerup', () => { if (!bdrag) return; const m = bdrag.moved; bdrag = null; if (m) A.save(); else setMini(false); });
  window.addEventListener('resize', () => { if (ST.ui.mini) placeBubble(); });

  /* ---------- sınaq müddəti ---------- */
  function lockedDialog(k) {
    const st = LIC.state();
    modal(`<h3>Bu funksiya tam versiyadadır</h3><p>«${U.esc(LIC.NAMES[k] || k)}» 3 aylıq pulsuz sınaq müddətində açıq idi. ${st.preview ? 'İndi sınaq bitmiş kimi yoxlama rejimi açıqdır.' : 'Sınaq müddəti bitib.'}</p><p>Qələm, rənglər, pozan, sehrli qələm, mətn, fon, səhifələr və taymer işləməyə davam edir.</p>
      <div class="acts">${st.preview ? '<button class="btn" data-lp>Yoxlama rejimini bağla</button>' : ''}<button class="btn" data-lic>Ətraflı</button><button class="btn pri" data-close="0">Bağla</button></div>`, (m, close) => {
      const lp = m.querySelector('[data-lp]'); if (lp) lp.onclick = () => { LIC.setPreview(false); paintLocks(); close(null); toast('Yoxlama rejimi bağlandı: bütün funksiyalar açıqdır'); };
      m.querySelector('[data-lic]').onclick = () => { close(null); licenseDialog(); };
    });
  }
  function licenseDialog() {
    const st = LIC.state(), end = LIC.endDate().toLocaleDateString('az');
    const status = st.phase === 'full' ? 'Tam versiya aktivdir.' : st.phase === 'trial' ? `Pulsuz sınaq: <b>${st.left} gün</b> qalıb (${U.esc(end)} tarixinədək). Bütün funksiyalar açıqdır.` : st.preview ? 'Yoxlama rejimi: proqram sınaq bitmiş kimi işləyir.' : 'Pulsuz sınaq müddəti bitib. Əsas funksiyalar işləyir.';
    modal(`<h3>Sınaq müddəti</h3><p>${status}</p>
      <p><b>Sınaqdan sonra pulsuz qalanlar:</b> qələmlər, rənglər, pozan, sehrli qələm, lazer, mətn, fon, səhifələr, taymer, şəffaf ekran.</p>
      <p><b>Tam versiyada olanlar:</b> ${[...LIC.PRO].map(k => U.esc(LIC.NAMES[k])).join(', ')}.</p>
      <p class="cap">Yoxlama üçün: aşağıdakı düymə proqramı sınaq bitmiş kimi göstərir. Satışa çıxmazdan əvvəl bu düymə silinəcək.</p>
      <div class="acts"><button class="btn" data-pv>${st.preview ? 'Yoxlama rejimini bağla' : 'Sınaq bitmiş kimi yoxla'}</button><button class="btn pri" data-close="0">Bağla</button></div>`, (m, close) => {
      m.querySelector('[data-pv]').onclick = () => { LIC.setPreview(!st.preview); paintLocks(); close(null); toast(st.preview ? 'Bütün funksiyalar açıqdır' : 'Sınaq bitmiş kimi: bəzi düymələr kilidləndi'); };
    });
  }
  A.licenseDialog = licenseDialog;
  function paintLocks() {
    $$('#topbar .tb').forEach(b => { const k = b.dataset.tool || b.dataset.act; const on = LIC.locked(k); b.classList.toggle('locked', on); let l = b.querySelector('.lock'); if (on && !l) { l = U.el('b', { class: 'lock' }, '<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'); b.appendChild(l); } else if (!on && l) l.remove(); });
    if (LIC.locked(ST.tool)) setTool('pen');
  }
  A.paintLocks = paintLocks;

  /* ---------- alt panel ---------- */
  const PEN_TYPES = [['pen', 'Qələm'], ['marker', 'Marker'], ['brush', 'Fırça'], ['pencil', 'Karandaş'], ['callig', 'Hüsnü-xət'], ['hl', 'Vurğulayıcı']];
  const SHAPES = [['line', 'Xətt', 'line'], ['arrow', 'Ox', 'arrow'], ['dim', 'Ölçü xətti', 'dim'], ['rect', 'Düzbucaqlı', 'rect'], ['ellipse', 'Dairə', 'circle'], ['tri', 'Üçbucaq', 'tri'], ['rtri', 'Düzbucaqlı üçbucaq', 'tri']];
  const ULK = [['subj', 'Mübtəda'], ['pred', 'Xəbər'], ['obj', 'Tamamlıq'], ['attr', 'Təyin'], ['adv', 'Zərflik']];
  const BG_TYPES = [['plain', 'Sadə'], ['grid', 'Damalı'], ['lines', 'Xətli'], ['dots', 'Nöqtəli'], ['callig', 'Hüsnü-xət'], ['coord', 'Koordinat'], ['iso', 'İzometrik'], ['mm', 'Millimetrik'], ['music', 'Not xətləri'], ['transparent', 'Şəffaf']];
  function swatches() { return `<div class="sq" title="Rəngi dəyişmək üçün basıb saxlayın">${ST.pen.colors.map((c, i) => `<button class="${i === ST.pen.ci ? 'on' : ''}" data-sw="${i}" style="background:${c}" aria-label="Rəng ${i + 1}"></button>`).join('')}</div>`; }
  const PEN_NAME = Object.fromEntries(PEN_TYPES);
  function penPicker() { return `<button class="chip ic on pcur" data-ptcur title="${PEN_NAME[ST.pen.type]}. Digər qələmlər üçün basıb saxlayın" aria-label="${PEN_NAME[ST.pen.type]}">${U.ICON[ST.pen.type] || ''}<i class="more"></i></button>`; }
  function sub(mode) {
    const s = $('#subbar'); let h = '';
    const sizeKey = ST.pen.type;
    if (mode === 'pen') h = '';
    else if (mode === 'magic') h = `<label class="rng" title="Qalınlıq"><input type="range" id="mSize" min="1" max="40" value="${ST.magic.size}"></label><label class="rng">Silinmə: <input type="range" id="mSec" min="1" max="20" value="${ST.magic.sec}"><b id="mSecV">${ST.magic.sec} san</b></label><button class="chip ${ST.magic.together ? 'on' : ''}" data-mt="1" title="Yazmağı bitirəndən sonra hamısı birlikdə silinir">Birlikdə silinsin</button><button class="chip ${ST.magic.together ? '' : 'on'}" data-mt="0" title="Hər xətt öz vaxtında silinir">Hər xətt ayrıca</button>`;
    else if (mode === 'eraser') h = [['part', 'Hissəvi pozan', 'erasePart'], ['obj', 'Obyekt pozan', 'eraseObj'], ['lasso', 'Dairəyə alıb sil', 'lasso']].map(([k, n, ic]) => `<button class="chip ${ST.eraser.mode === k ? 'on' : ''}" data-em="${k}">${U.ICON[ic]}${n}</button>`).join('') + `<label class="rng">Ölçü <input type="range" id="eSize" min="6" max="160" value="${ST.eraser.size}"></label><button class="chip" data-clearall>${U.ICON.clear}Hamısını sil</button>`;
    else if (mode === 'shapes') {
      const ul = ULK.some(u => u[0] === ST.shape);
      h = (ul ? ULK.map(([k, n]) => `<button class="chip ${ST.shape === k ? 'on' : ''}" data-sh="${k}">${n}</button>`).join('') + '<button class="chip" data-sh="rect">Fiqurlar</button>' : SHAPES.map(([k, n, ic]) => `<button class="chip ${ST.shape === k ? 'on' : ''}" data-sh="${k}">${U.ICON[ic]}${n}</button>`).join('') + '<button class="chip" data-sh="subj">Cümlə üzvləri</button>') + `<label class="rng">Qalınlıq <input type="range" id="pSize" min="1" max="30" value="${ST.pen.size.pen}"></label>`;
    }
    else if (mode === 'text') h = `<label class="rng">Yazı ölçüsü <input type="range" id="tSize" min="12" max="120" value="${ST.textSize}"><b id="tSizeV">${ST.textSize}</b></label><span class="cap">Yazmaq istədiyiniz yerə toxunun</span>`;
    else if (mode === 'paint') h = '<span class="cap">Fiqura, onun üzünə və ya xəttə toxunun: seçilmiş rənglə boyanacaq</span>';
    else if (mode === 'scissors') h = '<span class="cap">Kəsmək istədiyiniz hissəni çərçivəyə alın. Sonra lövhəyə çıxara və ya test bankına ata bilərsiniz.</span>';
    else if (mode === 'laser') h = ['#ff1744', '#00e676', '#2979ff', '#ffea00'].map(c => `<button class="sw ${ST.laserColor === c ? 'on' : ''}" data-lc="${c}" style="background:${c}"></button>`).join('') + '<span class="cap">Lazer izi bir saniyədən sonra itir</span>';
    else if (mode === 'select') h = '<span class="cap">Obyektə toxunub sürüşdürün. Küncündən dartıb böyüdün. Fiqurun təpəsindən tutub formasını dəyişin. 3D fiquru barmaqla fırladın.</span><button class="chip" data-selall>Hamısını seç</button>';
    else if (mode === 'hand') h = '<span class="cap">Lövhəni sürüşdürün. İki barmaqla böyüdüb kiçildin.</span>';
    else if (mode === 'bg') {
      const bg = A.page().bg;
      h = BG_TYPES.map(([k, n]) => `<button class="chip ${bg.type === k ? 'on' : ''}" data-bgt="${k}">${n}</button>`).join('') + '<span class="sep"></span><span class="cap">Fon rəngi</span>' +

        `<span class="cap">Xətlər</span><button class="sw" data-bgline style="background:${bg.line}" title="Xətlərin rəngi"></button>` +
        `<label class="rng">Aralıq <input type="range" id="bgSp" min="10" max="160" value="${bg.spacing}"></label>` +
        (bg.type === 'transparent' ? `<button class="chip" data-bgimg>Ekran şəklini fon et</button>${DESK && DESK.window ? '<button class="chip" data-transp>Pəncərəni şəffaf et</button>' : ''}` : '') +
        '<button class="chip" data-bgall>Bütün səhifələrə</button>';
    }
    s.innerHTML = h; s.classList.toggle('hidden', !h); s.dataset.mode = mode; placeSub();
  }
  A.sub = sub;
  let swTap = { i: -1, t: 0 }, lp = null, lpFired = false;
  /* basıb saxlama: rəng kvadratı → palitra, qələm → digər qələmlər */
  function longPress(el, fn) { lpFired = false; clearTimeout(lp); lp = setTimeout(() => { lpFired = true; fn(); }, 520); const stop = () => { clearTimeout(lp); el.removeEventListener('pointerup', stop); el.removeEventListener('pointerleave', stop); el.removeEventListener('pointercancel', stop); }; el.addEventListener('pointerup', stop); el.addEventListener('pointerleave', stop); el.addEventListener('pointercancel', stop); }
  function closeFly() { $$('.fly').forEach(f => f.remove()); }
  function penFlyout(anchor) {
    closeFly(); const r = anchor.getBoundingClientRect(), d = ST.ui.dock;
    const SZ = [2, 4, 8, 14, 24], cur = ST.pen.size[ST.pen.type];
    const f = U.el('div', { class: 'fly panel' }, PEN_TYPES.map(([k, n]) => `<button class="chip ${ST.pen.type === k ? 'on' : ''}" data-ptf="${k}"><span style="width:26px;height:26px;display:inline-block">${ICONS2.pen(k, A.color())}</span>${n}</button>`).join('') +
      `<div class="sizes">${SZ.map(z => `<button class="${cur === z ? 'on' : ''}" data-psz="${z}" title="Qalınlıq ${z}"><b style="width:${Math.min(22, z + 2)}px;height:${Math.min(22, z + 2)}px"></b></button>`).join('')}</div><label class="rng">Qalınlıq <input type="range" id="flySize" min="1" max="60" value="${cur}"><b id="flySizeV">${cur}</b></label>`);
    document.getElementById('app').appendChild(f);
    let x = r.left, y = r.bottom + 6;
    if (d === 'bottom' || y + f.offsetHeight > innerHeight - 8) y = r.top - f.offsetHeight - 6;
    if (d === 'right') { x = r.left - f.offsetWidth - 6; y = r.top; } else if (d === 'left') { x = r.right + 6; y = r.top; }
    f.style.left = U.clamp(x, 4, innerWidth - f.offsetWidth - 4) + 'px'; f.style.top = U.clamp(y, 4, innerHeight - f.offsetHeight - 4) + 'px';
    f.onclick = e => {
      const b = e.target.closest('[data-ptf]'); const z = e.target.closest('[data-psz]');
      if (z) { ST.pen.size[ST.pen.type] = +z.dataset.psz; updateCursor(); f.querySelectorAll('[data-psz]').forEach(x => x.classList.toggle('on', x === z)); f.querySelector('#flySize').value = z.dataset.psz; f.querySelector('#flySizeV').textContent = z.dataset.psz; A.save(); return; }
      if (!b) return; ST.pen.type = b.dataset.ptf; closeFly(); if (ST.tool !== 'pen') setTool('pen'); A.renderBarSq(); A.save();
    };
    f.oninput = e => { if (e.target.id === 'flySize') { ST.pen.size[ST.pen.type] = +e.target.value; f.querySelector('#flySizeV').textContent = e.target.value; updateCursor(); } };
    f.onchange = () => A.save();
  }
  A.penFlyout = penFlyout;
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.fly,[data-tool=pen]')) closeFly(); }, true);
  $('#subbar').addEventListener('pointerdown', e => {
    const sw = e.target.closest('[data-sw]'), bgc = e.target.closest('[data-bgc]'), pc = e.target.closest('[data-ptcur]');
    if (pc) longPress(pc, () => penFlyout(pc));
    else if (sw) longPress(sw, async () => { const i = +sw.dataset.sw; ST.pen.ci = i; const c = await pickColor(ST.pen.colors[i], 'Qələm rəngini dəyiş'); if (c) ST.pen.colors[i] = c; sub($('#subbar').dataset.mode); applySelColor(); A.save(); });
    else if (bgc) longPress(bgc, async () => { const bg = A.page().bg, i = +bgc.dataset.bgc; const c = await pickColor(bg.colors[i], 'Fon rəngini dəyiş'); if (c) { bg.colors[i] = c; bg.color = c; if (bg.type === 'transparent') bg.type = 'plain'; A.changed(); } sub('bg'); });
  });
  // əsas paneldə qələm düyməsini basıb saxlayanda da qələmlər açılır
  const penBtn = document.querySelector('#topbar [data-tool=pen]');
  penBtn.addEventListener('pointerdown', () => longPress(penBtn, () => { if (ST.tool !== 'pen') setTool('pen'); penFlyout(penBtn); }));
  penBtn.addEventListener('click', e => { if (lpFired) { e.stopImmediatePropagation(); lpFired = false; } }, true);
  penBtn.addEventListener('contextmenu', e => { e.preventDefault(); penFlyout(penBtn); });
  // siçanla: qələmin üzərində bir az saxlayanda seçimlər açılır
  document.addEventListener('pointermove', e => { const f = $('.fly'); if (!f || e.pointerType !== 'mouse') return; const r = f.getBoundingClientRect(), p = penBtn.getBoundingClientRect(), m = 40; const inside = (q) => e.clientX > q.left - m && e.clientX < q.right + m && e.clientY > q.top - m && e.clientY < q.bottom + m; if (!inside(r) && !inside(p)) closeFly(); });
  $('#subbar').addEventListener('contextmenu', e => e.preventDefault());
  $('#subbar').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, mode = $('#subbar').dataset.mode;
    if (lpFired) { lpFired = false; return; }
    if (d.ptcur != null) { $('.fly') ? closeFly() : penFlyout(b); return; }
    else if (d.sw != null) {
      const i = +d.sw, now = Date.now();
      if (swTap.i === i && now - swTap.t < 400) { const c = await pickColor(ST.pen.colors[i], 'Qələm rəngini dəyiş'); if (c) { ST.pen.colors[i] = c; } }
      swTap = { i, t: now }; ST.pen.ci = i; sub(mode); applySelColor(); A.save();
    }
    else if (d.swedit != null) { const c = await pickColor(A.color(), 'Qələm rəngini dəyiş'); if (c) { ST.pen.colors[ST.pen.ci] = c; sub(mode); applySelColor(); A.save(); } }
    else if (d.em) { ST.eraser.mode = d.em; sub('eraser'); }
    else if (d.mt != null) { ST.magic.together = d.mt === '1'; sub('magic'); A.save(); }
    else if (d.clearall != null) { if (await confirmBox('Hamısını silək?', 'Bu səhifədəki bütün yazılar, şəkillər və fiqurlar silinəcək. Geri al düyməsi ilə qaytara bilərsiniz.', 'Hamısını sil', true)) { A.page().objs = []; SEL.clear(); onSel(); A.commit(); } }
    else if (d.sh) { ST.shape = d.sh; sub('shapes'); }
    else if (d.lc) { ST.laserColor = d.lc; sub('laser'); updateCursor(); }
    else if (d.selall != null) { A.page().objs.forEach(o => !o.locked && SEL.add(o.id)); onSel(); A.render(); }
    else if (d.bgt) { const bg = A.page().bg; bg.type = d.bgt; if (d.bgt === 'callig' || d.bgt === 'music') bg.spacing = Math.max(bg.spacing, 24); A.changed(); sub('bg'); }
    else if (d.bgc != null) {
      const bg = A.page().bg, i = +d.bgc, now = Date.now();
      if (swTap.i === 100 + i && now - swTap.t < 400) { const c = await pickColor(bg.colors[i], 'Fon rəngini dəyiş'); if (c) bg.colors[i] = c; }
      swTap = { i: 100 + i, t: now }; bg.color = bg.colors[i]; if (bg.type === 'transparent') bg.type = 'plain'; A.changed(); sub('bg');
    }
    else if (d.bgedit != null) { const bg = A.page().bg; let i = bg.colors.indexOf(bg.color); if (i < 0) i = 0; const c = await pickColor(bg.color, 'Fon rəngini dəyiş'); if (c) { bg.colors[i] = c; bg.color = c; A.changed(); sub('bg'); } }
    else if (d.bgline != null) { const c = await pickColor(A.page().bg.line, 'Xətlərin rəngi'); if (c) { A.page().bg.line = c; A.changed(); sub('bg'); } }
    else if (d.bgall != null) { const bg = A.page().bg; ST.pages.forEach(p => p.bg = JSON.parse(JSON.stringify(bg))); A.changed(); toast('Fon bütün səhifələrə tətbiq olundu'); }
    else if (d.bgimg != null) { pickImage(async f => { const id = await A.storeImage(f); A.page().bg.image = id; A.changed(); }); }
    else if (d.transp != null) setTransparent(true);
  });
  $('#subbar').addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'pSize') { const k = $('#subbar').dataset.mode === 'shapes' ? 'pen' : ST.pen.type; ST.pen.size[k] = +t.value; const v = $('#pSizeV'); if (v) v.textContent = t.value; }
    if (t.id === 'eSize') ST.eraser.size = +t.value;
    if (t.id === 'mSize') { ST.magic.size = +t.value; updateCursor(); }
    if (t.id === 'mSec') { ST.magic.sec = +t.value; $('#mSecV').textContent = t.value + ' san'; }
    if (t.id === 'tSize') { ST.textSize = +t.value; $('#tSizeV').textContent = t.value; }
    if (t.id === 'bgSp') { A.page().bg.spacing = +t.value; A.changed(); }
  });
  function applySelColor() {
    if (ST.tool !== 'select' || !SEL.size) return; const c = A.color();
    for (const id of SEL) { const o = A.byId(id); if (!o) continue; if ('color' in o) o.color = c; if (o.type === 'poly' || o.type === 'ellipse') o.stroke = c; }
    A.commit();
  }
  function pickImage(cb, multiple) { const inp = $('#imgIn'); inp.multiple = !!multiple; inp.value = ''; inp.onchange = () => { const fs = [...inp.files]; if (fs.length) cb(multiple ? fs : fs[0]); }; inp.click(); }

  /* ================= toxunma və siçan ================= */
  const ptrs = new Map(); let act = null, pinch = null, space = false, sawPen = false;
  const W = e => { const r = cv.getBoundingClientRect(); return A.toWorld(e.clientX - r.left, e.clientY - r.top); };
  const S = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /* vərəq və kəsilən test: üstündəki tutacaqla yerini dəyiş, küncündən böyüt (istənilən alətlə işləyir) */
  const HS = 22;
  const handleObjs = () => A.transparentWindow ? [] : A.page().objs.filter(o => (o.sheet || o.cut) && !o._hidden);
  function handleRects(o) {
    const a = A.toScreen(o.x, o.y), b = A.toScreen(o.x + o.w, o.y + o.h);
    const ty = a[1] - 28 >= 0 ? a[1] - 28 : a[1] + 2, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const r = { move: { x: a[0], y: ty, w: 78, h: 26 }, tool: { x: a[0] + 84, y: ty, w: o.cut ? (o._cropping ? 82 : 66) : 56, h: 26 }, br: { x: b[0] - HS, y: b[1] - HS, w: HS, h: HS }, bl: { x: a[0], y: b[1] - HS, w: HS, h: HS }, a, b };
    if (o._cropping) Object.assign(r, { cl: { x: a[0] - 9, y: my - 26, w: 18, h: 52 }, cr: { x: b[0] - 9, y: my - 26, w: 18, h: 52 }, ct: { x: mx - 26, y: a[1] - 9, w: 52, h: 18 }, cb: { x: mx - 26, y: b[1] - 9, w: 52, h: 18 } });
    return r;
  }
  const inR = (p, r) => p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h;
  function hitGrab(sp) {
    const list = handleObjs();
    for (let i = list.length - 1; i >= 0; i--) { const o = list[i], r = handleRects(o); for (const k of ['move', 'tool', 'cl', 'cr', 'ct', 'cb', 'br', 'bl']) if (r[k] && inR(sp, r[k])) return { o, kind: k }; }
    return null;
  }
  const centerIn = (b, r) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h; };
  function grabAct(h, p0) {
    const o = h.o, b0 = { x: o.x, y: o.y, w: o.w, h: o.h }, z = A.page().cam.z, min = (h.kind[0] === 'c' ? 30 : 80) / z, ratio = b0.h / b0.w, src0 = Object.assign({ x: 0, y: 0, w: 1, h: 1 }, o.src || {});
    const attached = h.kind === 'move' ? A.page().objs.filter(x => x !== o && !x.sheet && !x.cut && !(x.type === 'image' && x.pdf) && centerIn(A.bounds(x), b0)) : [];
    return {
      move: (ev, q) => {
        const dx = q[0] - p0[0], dy = q[1] - p0[1];
        if (h.kind === 'move') { const mx = b0.x + dx - o.x, my = b0.y + dy - o.y; A.moveObj(o, mx, my); attached.forEach(a => A.moveObj(a, mx, my)); }
        else if (h.kind[0] === 'c') {
          // kırpma: kənarı içəri çəkəndə şəklin o hissəsi kəsilir, çölə çəkəndə geri gəlir
          const s0 = src0, kx = b0.w / s0.w, ky = b0.h / s0.h;
          if (h.kind === 'cl') { const d = U.clamp(dx, -s0.x * kx, b0.w - min); o.x = b0.x + d; o.w = b0.w - d; o.src = { x: s0.x + d / kx, y: s0.y, w: s0.w - d / kx, h: s0.h }; }
          if (h.kind === 'cr') { const d = U.clamp(dx, min - b0.w, (1 - s0.x - s0.w) * kx); o.w = b0.w + d; o.src = { x: s0.x, y: s0.y, w: s0.w + d / kx, h: s0.h }; }
          if (h.kind === 'ct') { const d = U.clamp(dy, -s0.y * ky, b0.h - min); o.y = b0.y + d; o.h = b0.h - d; o.src = { x: s0.x, y: s0.y + d / ky, w: s0.w, h: s0.h - d / ky }; }
          if (h.kind === 'cb') { const d = U.clamp(dy, min - b0.h, (1 - s0.y - s0.h) * ky); o.h = b0.h + d; o.src = { x: s0.x, y: s0.y, w: s0.w, h: s0.h + d / ky }; }
        }
        else {
          let nw = Math.max(min, h.kind === 'br' ? b0.w + dx : b0.w - dx);
          o.w = nw; o.h = o.cut ? nw * ratio : Math.max(min, b0.h + dy);
          o.x = h.kind === 'bl' ? b0.x + b0.w - nw : b0.x;
        }
        A.render();
      },
      up: () => { A.commit(); A.changed(); },
      cancel: () => { Object.assign(o, b0); o.src = o.src ? src0 : o.src; A.render(); },
    };
  }
  A.onFrameScreen = c => {
    if (window.REC && REC.active()) return;
    for (const o of handleObjs()) {
      const r = handleRects(o);
      c.save(); c.fillStyle = o.sheet ? 'rgba(37,99,235,.92)' : 'rgba(255,90,31,.92)';
      c.beginPath(); if (c.roundRect) c.roundRect(r.move.x, r.move.y, r.move.w, r.move.h, 7); else c.rect(r.move.x, r.move.y, r.move.w, r.move.h); c.fill();
      c.fillStyle = '#fff'; c.font = '600 12px Manrope, system-ui, sans-serif'; c.textBaseline = 'middle';
      c.fillText('✥ Daşı', r.move.x + 10, r.move.y + r.move.h / 2 + 1);
      c.fillStyle = o._cropping ? 'rgba(22,163,74,.95)' : (o.sheet ? 'rgba(37,99,235,.92)' : 'rgba(255,90,31,.92)');
      c.beginPath(); if (c.roundRect) c.roundRect(r.tool.x, r.tool.y, r.tool.w, r.tool.h, 7); else c.rect(r.tool.x, r.tool.y, r.tool.w, r.tool.h); c.fill();
      c.fillStyle = '#fff'; c.fillText(o.cut ? (o._cropping ? '✓ Hazırdır' : '⌗ Kırp') : '◧ Fon', r.tool.x + 9, r.tool.y + r.tool.h / 2 + 1);
      if (o._cropping) { c.strokeStyle = '#16a34a'; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(r.a[0], r.a[1], r.b[0] - r.a[0], r.b[1] - r.a[1]); c.setLineDash([]);
        for (const k of ['cl', 'cr', 'ct', 'cb']) { const q = r[k]; c.fillStyle = '#16a34a'; c.beginPath(); if (c.roundRect) c.roundRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 4); else c.rect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); c.fill(); } }
      for (const k of ['br', 'bl']) { const q = r[k]; c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = o.sheet ? '#2563eb' : '#ff5a1f'; c.lineWidth = 2; c.fillRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); c.strokeRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); }
      c.restore();
    }
  };
  let handleHover = false;
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') sawPen = true;
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { s: S(e), type: e.pointerType });
    if (ptrs.size === 2 && [...ptrs.values()].every(p => p.type === 'touch')) { if (act && act.cancel) act.cancel(); act = null; startPinch(); return; }
    if (ptrs.size > 1) return;
    closePops();
    const p = W(e), z = A.page().cam.z;
    const touchPan = ST.stylusOnly && sawPen && e.pointerType === 'touch' && !['select', 'hand'].includes(ST.tool) && ST.fingerErase === false;
    if (e.button === 1 || space || ST.tool === 'hand' || touchPan) { act = panAct(e); return; }
    if (e.button === 2) return;
    { const hh = hitGrab(S(e)); if (hh) {
      if (hh.kind === 'tool') { if (hh.o.cut) { const on = !hh.o._cropping; A.page().objs.forEach(x => { delete x._cropping; }); if (on) hh.o._cropping = true; A.render(); } else sheetBgPop(hh.o, S(e)); return; }
      act = grabAct(hh, p); return; } }
    // stilusla yazılan cihazda barmaq pozan kimi işləyir
    if (e.pointerType === 'touch' && sawPen && ST.fingerErase !== false && DRAW_TOOLS.has(ST.tool)) { act = TOOLS.eraser(e, p, z); return; }
    act = (TOOLS[ST.tool] || TOOLS.select)(e, p, z);
  });
  cv.addEventListener('pointermove', e => {
    const pt = ptrs.get(e.pointerId); if (pt) pt.s = S(e);
    if (pinch) { movePinch(); return; }
    if (ST.tool === 'laser' && e.pointerType !== 'touch' && !act) { const p = W(e); A.laser(p[0], p[1]); }
    if (ST.tool === 'eraser' && !act && e.pointerType !== 'touch') { const p = W(e), r = ST.eraser.size / 2 / A.page().cam.z; A.setOverlay((c, z) => { c.strokeStyle = '#ff5a1f'; c.lineWidth = 1.5 / z; c.beginPath(); c.arc(p[0], p[1], ST.eraser.mode === 'lasso' ? 4 / z : r, 0, Math.PI * 2); c.stroke(); }); }
    if (!act && e.pointerType !== 'touch') { const hh = hitGrab(S(e)); if (hh) { cv.style.cursor = hh.kind === 'move' ? 'move' : (hh.kind === 'br' ? 'nwse-resize' : 'nesw-resize'); handleHover = true; } else if (handleHover) { handleHover = false; updateCursor(); } }
    if (!act || !act.move) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (evs && evs.length > 1 && act.fine) for (const ce of evs) act.move(ce, W(ce)); else act.move(e, W(e));
    if (act && act.predict && e.getPredictedEvents) { try { act.predict(e.getPredictedEvents().map(pe => W(pe))); } catch (er) { } }
  });
  const endPtr = e => {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) { pinch = null; A.changed(); } return; }
    if (act && act.up) act.up(e, W(e)); act = null;
  };
  cv.addEventListener('pointerup', endPtr);
  A.busy = () => !!act || ptrs.size > 0; cv.addEventListener('pointercancel', e => { if (act && act.cancel) act.cancel(); act = null; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; });
  cv.addEventListener('pointerleave', () => { if (ST.tool === 'eraser' && !act) A.setOverlay(null); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('dblclick', e => { const p = W(e), o = A.topAt(p, 6 / A.page().cam.z); if (o && o.type === 'text') editText(o); });
  function startPinch() {
    const [a, b] = [...ptrs.values()].map(v => v.s), cam = A.page().cam;
    pinch = { d0: U.dist(a, b), z0: cam.z, w0: A.toWorld((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; A.setLive(null);
  }
  function movePinch() {
    const [a, b] = [...ptrs.values()].map(v => v.s), cam = A.page().cam, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    cam.z = U.clamp(pinch.z0 * U.dist(a, b) / pinch.d0, 0.08, 16); cam.x = pinch.w0[0] - m[0] / cam.z; cam.y = pinch.w0[1] - m[1] / cam.z; zoomLbl(); A.render();
  }
  function panAct(e) {
    const cam = A.page().cam, s0 = S(e), c0 = { x: cam.x, y: cam.y }; cv.style.cursor = 'grabbing';
    return { move: ev => { const s = S(ev); cam.x = c0.x - (s[0] - s0[0]) / cam.z; cam.y = c0.y - (s[1] - s0[1]) / cam.z; A.render(); }, up: () => { updateCursor(); A.changed(); } };
  }
  cv.addEventListener('wheel', e => {
    e.preventDefault(); const cam = A.page().cam, s = S(e);
    const zoom = e.ctrlKey || e.metaKey || (e.deltaMode === 1) || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY) && !e.shiftKey);
    if (zoom) { const w = A.toWorld(s[0], s[1]); cam.z = U.clamp(cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), 0.08, 16); cam.x = w[0] - s[0] / cam.z; cam.y = w[1] - s[1] / cam.z; zoomLbl(); }
    else { cam.x += (e.shiftKey ? e.deltaY : e.deltaX) / cam.z; cam.y += (e.shiftKey ? 0 : e.deltaY) / cam.z; }
    A.render(); clearTimeout(cv._wt); cv._wt = setTimeout(A.changed, 300);
  }, { passive: false });
  function zoomLbl() { $('#zoomLbl').textContent = Math.round(A.page().cam.z * 100) + '%'; }
  $('#zoomLbl').onclick = () => { const cam = A.page().cam, v = A.view(), c = A.toWorld(v.w / 2, v.h / 2); cam.z = 1; cam.x = c[0] - v.w / 2; cam.y = c[1] - v.h / 2; zoomLbl(); A.changed(); };

  /* ---------- alətlər ---------- */
  const TOOLS = {};
  TOOLS.pen = (e, p, z) => {
    const type = ST.pen.type, size = ST.pen.size[type];
    const o = { type: 'stroke', tool: type, color: A.color(), size: size / Math.max(0.25, z) * (type === 'hl' ? 1 : 1), pts: [] };
    o.size = size; // ölçü dünya vahidində: böyüdəndə də eyni qalınlıqda görünsün deyə miqyasa bölmürük
    if (z !== 1) o.size = size / z;
    let last = null, lastT = performance.now(), speed = 0, holdT = 0, snapped = false, sm = null, raw = null, lastPr = 0.5;
    const r2 = v => Math.round(v * 100) / 100;
    const add = (ev, q) => {
      if (snapped) return;
      raw = q;
      // yüngül hamarlama: əlin və sensorun titrəməsi itir, sürətli yazıda gecikmə olmur
      if (sm) { const d = U.dist(q, sm) * z, a = U.clamp(0.4 + d * 0.05, 0.4, 1); q = [sm[0] + (q[0] - sm[0]) * a, sm[1] + (q[1] - sm[1]) * a]; } sm = q;
      if (last && U.dist(q, last) < 0.7 / z) return;
      const now = performance.now(); if (last) { const v = U.dist(q, last) * z / Math.max(1, now - lastT); speed = speed * 0.7 + v * 0.3; } lastT = now;
      const pr = ev.pointerType === 'pen' && ev.pressure > 0 ? ev.pressure : U.clamp(1 - speed / 2.5, 0.25, 1);
      lastPr = Math.round(pr * 100) / 100; o.pts.push([r2(q[0]), r2(q[1]), lastPr]); last = q; o._pred = null; A.setLive(o);
      clearTimeout(holdT); if (type !== 'hl' && type !== 'callig') holdT = setTimeout(() => { if (o.pts.length > 8) { const r = shapeFrom(o); if (r) { snapped = true; A.setLive(r); o._shape = r; } } }, 650);
    };
    add(e, p);
    return {
      fine: true, move: (ev, q) => add(ev, q),
      // qələmin gedəcəyi yer əvvəlcədən göstərilir: xətt qələmin ucundan geri qalmır
      predict: qs => { if (snapped || !qs.length || !last) return; o._pred = qs.slice(-2).map(q => [q[0], q[1], lastPr]); A.setLive(o); },
      up: () => { clearTimeout(holdT); delete o._pred; if (raw && last && !snapped && U.dist(raw, last) > 0.4 / z) o.pts.push([r2(raw[0]), r2(raw[1]), lastPr]); A.setLive(null); if (!o.pts.length) return; let res = o._shape || ((ST.auto && type !== 'hl' && type !== 'callig') ? shapeFrom(o) : null); if (res) { delete o._shape; A.addObj(res); } else A.addObj(o); },
      cancel: () => { clearTimeout(holdT); A.setLive(null); }
    };
  };
  function shapeFrom(o) {
    const r = U.recognize(o.pts); if (!r) return null; const col = o.color, lw = Math.max(2, o.size);
    if (r.kind === 'line') return { id: U.uid(), type: 'line', kind: 'line', a: r.a, b: r.b, color: col, lw };
    if (r.kind === 'ellipse') return { id: U.uid(), type: 'ellipse', x: r.x, y: r.y, w: r.w, h: r.h, stroke: col, lw, fill: null };
    if (r.kind === 'poly') return { id: U.uid(), type: 'poly', pts: r.pts, stroke: col, lw, fill: null };
    if (r.kind === 'polyline') return { id: U.uid(), type: 'poly', pts: r.pts, stroke: col, lw, fill: null, open: true };
    return null;
  }
  function resample(o, step) { const out = []; const P = o.pts; for (let i = 0; i < P.length; i++) { if (i) { const a = P[i - 1], b = P[i], d = U.dist(a, b); if (d > step) { const n = Math.ceil(d / step); for (let k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, b[2]]); } } out.push(P[i]); } o.pts = out; }
  function splitStroke(o, test) {
    const segs = []; let cur = [];
    for (const q of o.pts) { if (test(q)) { if (cur.length) segs.push(cur); cur = []; } else cur.push(q); }
    if (cur.length) segs.push(cur);
    return segs.filter(s => s.length > 1 || o.pts.length === 1 && s.length).map((s, i) => Object.assign({}, o, { id: i ? U.uid() : o.id, pts: s }));
  }
  TOOLS.eraser = (e, p, z) => {
    const mode = ST.eraser.mode, r = ST.eraser.size / 2 / z; let changed = false;
    if (mode === 'lasso') {
      const path = [p];
      A.setOverlay((c, zz) => { c.save(); c.strokeStyle = '#e11d48'; c.fillStyle = '#e11d4818'; c.lineWidth = 2 / zz; c.setLineDash([6 / zz, 5 / zz]); c.beginPath(); path.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); c.stroke(); c.restore(); });
      return {
        move: (ev, q) => { path.push(q); A.render(); },
        up: () => {
          A.setOverlay(null); if (path.length < 4) return; const pg = A.page(); const out = [];
          for (const o of pg.objs) {
            if (o.locked) { out.push(o); continue; }
            if (o.type === 'stroke') { resample(o, 4 / z); const parts = splitStroke(o, q => U.inPoly(q, path)); if (parts.length !== 1 || parts[0].pts.length !== o.pts.length) changed = true; out.push(...parts); continue; }
            const b = A.bounds(o), c = [b.x + b.w / 2, b.y + b.h / 2];
            if (U.inPoly(c, path)) { changed = true; continue; } out.push(o);
          }
          pg.objs = out; SEL.clear(); onSel(); if (changed) A.commit(); else A.render();
        }, cancel: () => A.setOverlay(null)
      };
    }
    const erase = q => {
      const pg = A.page(); const out = [];
      for (const o of pg.objs) {
        if (o.locked) { out.push(o); continue; }
        if (mode === 'part') {
          if (o.type === 'stroke') {
            const b = A.bounds(o); if (q[0] < b.x - r || q[0] > b.x + b.w + r || q[1] < b.y - r || q[1] > b.y + b.h + r) { out.push(o); continue; }
            resample(o, Math.max(r / 3, 1 / z)); const rr = r + o.size / 2; const parts = splitStroke(o, s => U.dist(s, q) < rr);
            if (parts.length !== 1 || parts[0].pts.length !== o.pts.length) changed = true; out.push(...parts); continue;
          }
          if (['poly', 'line', 'ellipse', 'text'].includes(o.type) && A.hit(o, q, r)) { changed = true; continue; }
          out.push(o);
        } else { if (A.hit(o, q, r)) { changed = true; continue; } out.push(o); }
      }
      pg.objs = out;
      A.setOverlay((c, zz) => { c.strokeStyle = '#ff5a1f'; c.lineWidth = 1.5 / zz; c.beginPath(); c.arc(q[0], q[1], r, 0, Math.PI * 2); c.stroke(); });
    };
    erase(p); let lastQ = p;
    // aralıq nöqtələr: sürətli hərəkətdə boşluq qalmasın, amma hər kiçik hərəkətdə bütün lövhə yoxlanmasın
    const step = q => { const d = U.dist(q, lastQ), st = Math.max(r * 0.7, 1 / z); if (d < st * 0.35) return; const n = Math.min(12, Math.ceil(d / st)); for (let i = 1; i <= n; i++) erase([lastQ[0] + (q[0] - lastQ[0]) * i / n, lastQ[1] + (q[1] - lastQ[1]) * i / n]); lastQ = q; };
    const done = () => { A.setOverlay(null); if (changed) { SEL.clear(); onSel(); A.commit(); } else A.render(); };
    return { move: (ev, q) => step(q), up: done, cancel: () => A.setOverlay(null) };
  };
  TOOLS.shapes = (e, p, z) => {
    const k = ST.shape, col = A.color(), lw = Math.max(2, ST.pen.size.pen) / z; let o = null;
    const mk = q => {
      if (['line', 'arrow', 'dim', 'subj', 'pred', 'obj', 'attr', 'adv'].includes(k)) {
        let b = q.slice(); if (LIB.UL[k] || k === 'dim') { if (Math.abs(b[1] - p[1]) < Math.abs(b[0] - p[0]) * 0.18) b[1] = p[1]; }
        return { id: 'live', type: 'line', kind: k, a: p.slice(), b, color: col, lw: LIB.UL[k] ? Math.max(2.5 / z, lw * 0.8) : lw };
      }
      let x = Math.min(p[0], q[0]), y = Math.min(p[1], q[1]), w = Math.abs(q[0] - p[0]), h = Math.abs(q[1] - p[1]);
      if (k === 'ellipse') return { id: 'live', type: 'ellipse', x, y, w, h, stroke: col, lw, fill: null };
      const pts = k === 'rect' ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] : k === 'tri' ? [[x + w / 2, y], [x + w, y + h], [x, y + h]] : [[x, y], [x, y + h], [x + w, y + h]];
      return { id: 'live', type: 'poly', pts, stroke: col, lw, fill: null };
    };
    return {
      move: (ev, q) => { o = mk(q); A.setLive(o); },
      up: () => { A.setLive(null); if (!o) return; const b = A.bounds(o); if (Math.max(b.w, b.h) * z < 6) return; o.id = U.uid(); A.addObj(o); },
      cancel: () => A.setLive(null)
    };
  };
  TOOLS.magic = (e, p, z) => {
    const o = { type: 'stroke', tool: 'pen', color: A.color(), size: ST.magic.size / z, pts: [[p[0], p[1], 0.5]] };
    const ent = A.magicStart(o);
    return { fine: true, move: (ev, q) => { const l = o.pts[o.pts.length - 1]; if (U.dist(q, l) < 0.7 / z) return; o.pts.push([q[0], q[1], 0.5]); A.render(); }, up: () => A.magicEnd(ent), cancel: () => A.magicEnd(ent) };
  };
  TOOLS.laser = (e, p) => { A.laser(p[0], p[1]); return { fine: true, move: (ev, q) => A.laser(q[0], q[1]) }; };
  TOOLS.text = (e, p, z) => {
    const o = A.topAt(p, 6 / z); if (o && o.type === 'text') { editText(o); return null; }
    return { up: () => editText(null, p) };
  };
  TOOLS.paint = (e, p, z) => {
    const o = A.topAt(p, 6 / z); if (!o) return null; const c = A.color();
    if (o.type === 'solid') { const g = SOLIDS.faceAt(o, p[0], p[1]); if (g) { o.colors = Object.assign({}, o.colors, { [g]: c }); } }
    else if (o.type === 'poly' || o.type === 'ellipse') { if (!o.open) { o.fill = c; o.fillAlpha = 0.6; } else o.stroke = c; }
    else if ('color' in o) o.color = c;
    else if (o.type === 'sim' && o.kind === 'lab') o.p.liquid = c;
    else return null;
    A.commit(); return null;
  };
  TOOLS.scissors = (e, p, z) => {
    let q = p; const rect = () => ({ x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(q[0] - p[0]), h: Math.abs(q[1] - p[1]) });
    const ov = (c, zz) => { const r = rect(); c.save(); c.fillStyle = '#ff5a1f14'; c.fillRect(r.x, r.y, r.w, r.h); c.strokeStyle = '#ff5a1f'; c.lineWidth = 2 / zz; c.setLineDash([8 / zz, 6 / zz]); c.strokeRect(r.x, r.y, r.w, r.h); c.restore(); };
    A.setOverlay(ov);
    return { move: (ev, qq) => { q = qq; A.render(); }, up: () => { const r = rect(); if (r.w * z < 12 || r.h * z < 12) { A.setOverlay(null); return; } cutPopup(r); }, cancel: () => A.setOverlay(null) };
  };
  async function renderRegion(r, white) {
    const z = A.page().cam.z, dpr = window.devicePixelRatio || 1;
    let sc = Math.max(2, z * dpr * 1.6); sc = Math.min(sc, 3200 / Math.max(r.w, r.h)); sc = Math.max(sc, Math.min(2, 4000 / Math.max(r.w, r.h)));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(r.w * sc)); c.height = Math.max(1, Math.round(r.h * sc));
    A.drawScene(c.getContext('2d'), A.page(), r, sc, { bg: false, white });
    return c;
  }
  // ekranın panel və səhifə zolağı ilə örtülməyən hissəsi (ekran pikselləri)
  function freeArea() {
    const v = A.view(); let L = 12, T = 12, R = v.w - 12, B = v.h - 12;
    const bar = document.getElementById('topbar');
    if (bar && !bar.classList.contains('hidden') && !ST.ui.mini) {
      const r = bar.getBoundingClientRect(), d = ST.ui.dock;
      if (d === 'top') T = Math.max(T, r.bottom + 10); else if (d === 'bottom') B = Math.min(B, r.top - 10);
      else if (d === 'left') L = Math.max(L, r.right + 10); else if (d === 'right') R = Math.min(R, r.left - 10);
    }
    const pg = document.getElementById('pages');
    if (pg && getComputedStyle(pg).display !== 'none') { const r = pg.getBoundingClientRect(); if (r.height) B = Math.min(B, r.top - 8); }
    return { L, T, R, B, w: Math.max(100, R - L), h: Math.max(100, B - T) };
  }
  // qayçı: kəsilən hissə dərhal ekranın sol yuxarı küncünə qoyulur, sonra istədiyiniz yerə sürüşdürə bilərsiniz
  // şəffaf ekranda kəsiləndə: arxadakı ekranın həmin hissəsi + lövhədəki yazılar birlikdə götürülür
  async function captureCut(r) {
    const s0 = A.toScreen(r.x, r.y), s1 = A.toScreen(r.x + r.w, r.y + r.h);
    const box = { x: Math.round(s0[0]), y: Math.round(s0[1]), width: Math.round(s1[0] - s0[0]), height: Math.round(s1[1] - s0[1]) };
    const capFn = (window.dlNative && window.dlNative.captureRect) || (window.PSNative && window.PSNative.captureRect);
    const bytes = await capFn(box); if (!bytes || !bytes.length) return null;
    const shot = await U.loadImg(URL.createObjectURL(new Blob([bytes], { type: 'image/png' })));
    const c = document.createElement('canvas'); c.width = shot.width; c.height = shot.height; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, 0, 0);
    A.drawScene(g, A.page(), r, c.width / r.w, { bg: false });
    return c;
  }
  // qayçı: kəsilən hissə heç nə soruşmadan dərhal ekranın sol yuxarı küncünə qoyulur və seçilir
  async function cutPopup(r) {
    A.setOverlay(null); A.render();
    let c = null;
    if (A.transparentWindow && ((window.dlNative && window.dlNative.captureRect) || (window.PSNative && window.PSNative.captureRect))) { try { await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); c = await captureCut(r); } catch (e) { console.warn(e); toast(String(e && e.message || e).includes('denied') ? 'Ekranı çəkməyə icazə verilmədi, test lövhədən kəsildi' : 'Ekrandan kəsmək alınmadı, test lövhədən kəsildi', 5000); } }
    if (!c) c = await renderRegion(r, true);
    await placeCut(await U.canvasBlob(c), r.w, r.h);
  }
  // kəsilən test: əvvəlki test səhifəsi ilə saxlanır, yenisi təmiz halda sol yuxarı küncə qoyulur
  async function placeCut(blob, w, h) {
    const id = await A.storeImage(blob);
    if (A.layerTr) { SEL.clear(); A.setLayer(false); }
    keepPrevious();
    const z = A.page().cam.z, fa = freeArea();
    const maxW = fa.w * 0.6 / z, maxH = fa.h * 0.7 / z; const k = Math.min(1, maxW / w, maxH / h); w *= k; h *= k;
    const tl = A.toWorld(fa.L + 8, fa.T + 34);
    A.addObj({ type: 'image', x: tl[0], y: tl[1], w, h, img: id, border: true, cut: true });
    SEL.clear(); onSel(); setTool('pen'); A.changed();
    if (A.transparentWindow) setTransparent(false);
  }
  // Windows: qayçı basılan kimi kompüterin ekranı görünür, test oradan işarələnib kəsilir
  let snipping = false;
  async function snipFlow() {
    if (snipping) return; snipping = true;
    try {
      if (editing) editing.finish();
      await A.save();
      const r = await window.dlNative.snip();
      if (!r) return;
      if (r.board) { setTool('scissors', { board: true }); return; }
      const z = A.page().cam.z;
      await placeCut(new Blob([r.png], { type: 'image/png' }), r.cssW / z, r.cssH / z);
    } catch (e) { console.warn(e); toast('Ekrandan kəsmək alınmadı: ' + (e.message || e), 5000); }
    finally { snipping = false; }
  }
  // əvvəlki kəsilən test, onun vərəqi və üzərindəki qeydlər silinmir: ayrıca səhifəyə köçürülür
  function keepPrevious() {
    const pg = A.page(), olds = pg.objs.filter(o => o.cut || o.sheet); if (!olds.length) return false;
    const grp = new Set(olds.map(o => o.id)), boxes = olds.map(o => A.bounds(o));
    for (const o of pg.objs) if (!grp.has(o.id) && !(o.type === 'image' && o.pdf) && boxes.some(bx => centerIn(A.bounds(o), bx))) grp.add(o.id);
    const np = A.newPage(); np.bg = JSON.parse(JSON.stringify(pg.bg)); np.cam = Object.assign({}, pg.cam);
    np.objs = pg.objs.filter(o => grp.has(o.id)); pg.objs = pg.objs.filter(o => !grp.has(o.id)); np._last = JSON.stringify(np.objs);
    ST.pages.splice(ST.cur, 0, np); ST.cur += 1; SEL.clear(); onSel(); A.commit(); renderPages();
    setTimeout(() => A.onThumb(ST.cur - 1), 100);
    toast(`Əvvəlki test vərəqi və qeydləri ilə ${ST.cur}-ci səhifədə saxlandı`, 3500);
    return olds.some(o => o.sheet);
  }
  // vərəqin rəngi və fonu
  const SHEET_COLORS = ['#ffffff', '#fffbeb', '#fef9c3', '#ecfdf5', '#eff6ff', '#f3f4f6', '#1f2937', '#14532d'];
  function sheetBgPop(o, sp) {
    closePops();
    const pop = U.el('div', { class: 'cut-pop panel sheet-pop' }, `<div class="row">${SHEET_COLORS.map(c => `<button class="sw ${(o.fill || '#ffffff') === c ? 'on' : ''}" data-sf="${c}" style="background:${c}"></button>`).join('')}<label class="sw pick" title="Başqa rəng"><input type="color" data-sfc value="${o.fill || '#ffffff'}"></label></div>
      <div class="row">${[['plain', 'Sadə'], ['lines', 'Xətli'], ['grid', 'Damalı'], ['dots', 'Nöqtəli']].map(([k, n]) => `<button class="chip ${(o.pat || 'plain') === k ? 'on' : ''}" data-sp="${k}">${n}</button>`).join('')}</div>`);
    const v = A.view(); pop.style.left = U.clamp(sp[0] - 20, 8, v.w - 340) + 'px'; pop.style.top = U.clamp(sp[1] + 18, 8, v.h - 120) + 'px';
    document.getElementById('app').appendChild(pop);
    const set = (k, val) => { o[k] = val; A.commit(); A.changed(); };
    pop.addEventListener('pointerdown', e => e.stopPropagation());
    pop.onclick = e => { const b = e.target.closest('[data-sf],[data-sp]'); if (!b) return; if (b.dataset.sf) set('fill', b.dataset.sf); if (b.dataset.sp) set('pat', b.dataset.sp === 'plain' ? undefined : b.dataset.sp); pop.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
    pop.querySelector('[data-sfc]').addEventListener('input', e => set('fill', e.target.value));
  }

  // köməkçi ağ vərəq: açıq PDF səhifəsinin yanına qoyulur, ikisi birlikdə ekrana sığdırılır
  let sheetImg = null;
  async function sheetImgId() {
    if (!sheetImg) { const c = document.createElement('canvas'); c.width = 20; c.height = 28; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 20, 28); sheetImg = await A.storeImage(await U.canvasBlob(c)); }
    return sheetImg;
  }
  async function addSheet() {
    const pg = A.page(), vr = A.viewRect();
    const cuts = pg.objs.filter(o => o.cut);
    if (cuts.length) {
      // testin yanında, kameranı tərpətmədən
      const t = cuts[cuts.length - 1], z = pg.cam.z, fa = freeArea(), ts = A.toScreen(t.x, t.y), te = A.toScreen(t.x + t.w, t.y + t.h), gap = 16;
      let x, y, w, h;
      if (fa.R - te[0] - gap * 2 >= 320) { x = t.x + t.w + gap / z; y = t.y; w = (fa.R - te[0] - gap * 2) / z; h = Math.max(300, fa.B - ts[1] - gap) / z; }
      else { x = t.x; y = t.y + t.h + gap / z; w = Math.max(t.w, 400 / z); h = Math.max(300, fa.B - te[1] - gap * 2) / z; }
      const o = A.addObj({ type: 'image', x, y, w, h, img: await sheetImgId(), border: true, sheet: true });
      setTool('pen'); A.changed();
      toast('Testin yanında ağ vərəq açıldı. Yerini dəyişmək üçün «Daşı», böyütmək üçün küncdən tutun', 4000);
      return o;
    }
    const inter = b => Math.max(0, Math.min(b.x + b.w, vr.x + vr.w) - Math.max(b.x, vr.x)) * Math.max(0, Math.min(b.y + b.h, vr.y + vr.h) - Math.max(b.y, vr.y));
    let anchor = null, best = 0;
    for (const o of pg.objs) { if (o.type !== 'image' || o.sheet || o.cut) continue; const b = A.bounds(o), a = inter(b); if (a > best) { best = a; anchor = b; } }
    if (!anchor) { const fa = freeArea(), a0 = A.toWorld(fa.L, fa.T), a1 = A.toWorld(fa.R, fa.B); const w0 = (a1[0] - a0[0]) / 2 - 30; anchor = { x: a0[0] + 10, y: a0[1] + 10, w: w0, h: a1[1] - a0[1] - 20 }; }
    const gap = Math.max(30, anchor.w * 0.05), w = anchor.w, h = anchor.h;
    let x = anchor.x + anchor.w + gap; const y = anchor.y;
    const hits = xx => pg.objs.some(o => { if (!o.sheet) return false; const b = A.bounds(o); return xx < b.x + b.w && xx + w > b.x && y < b.y + b.h && y + h > b.y; });
    for (let n = 0; n < 20 && hits(x); n++) x += w + gap;
    const o = A.addObj({ type: 'image', x, y, w, h, img: await sheetImgId(), border: true, sheet: true });
    // PDF səhifəsi və vərəq yan-yana görünsün
    const fa = freeArea(), bx = Math.min(anchor.x, x), by = Math.min(anchor.y, y), bw = Math.max(anchor.x + anchor.w, x + w) - bx, bh = Math.max(anchor.y + anchor.h, y + h) - by;
    const zz = U.clamp(Math.min((fa.w - 20) / bw, (fa.h - 20) / bh), 0.05, 4);
    pg.cam.z = zz; pg.cam.x = bx + bw / 2 - (fa.L + fa.w / 2) / zz; pg.cam.y = by - (fa.T + 10) / zz;
    setTool('pen'); zoomLbl(); A.changed();
    toast('Ağ vərəq açıldı. Yerini dəyişmək üçün «Daşı», böyütmək üçün küncdən tutun', 4500);
    return o;
  }
  function closePops() { $$('.cut-pop,.ptable-pop').forEach(p => { p.remove(); }); if (ST.tool === 'scissors') A.setOverlay(null); }

  /* ---------- seçmə aləti ---------- */
  const KEEP = new Set(['image', 'icon', 'solid', 'sim', 'map', 'ptable', 'person', 'text']);
  TOOLS.select = TOOLS.hand2 = (e, p, z) => {
    const s0 = S(e);
    // tutacaqlar
    for (const h of A.handles()) if (U.dist(p, [h.x, h.y]) < h.r * 1.5) return handleAct(h, p, z, e);
    let o = A.topAt(p, 8 / z);
    if (!o) {
      // çərçivə ilə seçim
      if (!e.shiftKey) { SEL.clear(); onSel(); }
      let q = p; A.setOverlay((c, zz) => { const r = U.bbox([p, q]); c.save(); c.strokeStyle = '#ff5a1f'; c.fillStyle = '#ff5a1f10'; c.lineWidth = 1.5 / zz; c.fillRect(r.x, r.y, r.w, r.h); c.strokeRect(r.x, r.y, r.w, r.h); c.restore(); });
      return { move: (ev, qq) => { q = qq; A.render(); }, up: () => { A.setOverlay(null); const r = U.bbox([p, q]); if (r.w * z > 5 || r.h * z > 5) { for (const ob of A.page().objs) if (!ob.locked && U.rectsHit(A.bounds(ob), r)) SEL.add(ob.id); onSel(); } A.render(); } };
    }
    if (e.shiftKey) { SEL.has(o.id) ? SEL.delete(o.id) : SEL.add(o.id); onSel(); A.render(); return null; }
    const wasSel = SEL.has(o.id);
    if (!wasSel) { SEL.clear(); SEL.add(o.id); onSel(); }
    const rot3d = SEL.size === 1 && (o.type === 'solid' || (o.type === 'sim' && SIM.DEF[o.kind] && SIM.DEF[o.kind].drag));
    let last = p, ls = s0, moved = false;
    return {
      move: (ev, q) => {
        const s = S(ev); if (!moved && U.dist(s, s0) < 4) return; moved = true;
        if (rot3d) { const dx = s[0] - ls[0], dy = s[1] - ls[1]; if (o.type === 'solid') SOLIDS.rotate(o, dx, dy); else { o.p.lon += dx * 0.45; o.p.lat = U.clamp(o.p.lat - dy * 0.45, -90, 90); } ls = s; A.render(); return; }
        const dx = q[0] - last[0], dy = q[1] - last[1]; for (const id of SEL) { const ob = A.byId(id); if (ob) A.moveObj(ob, dx, dy); } last = q; A.render();
      },
      up: (ev, q) => {
        if (moved) { A.commit(); return; }
        if (o.type === 'ptable' && wasSel) ptPopup(o, q);
        if (o.type === 'text' && wasSel && ev.pointerType !== 'mouse') editText(o);
      }
    };
  };
  function handleAct(h, p, z, e) {
    const ids = [...SEL], objs = ids.map(A.byId).filter(Boolean), o = objs[0];
    const single = objs.length === 1;
    if (h.k === 'v' || h.k === 'a' || h.k === 'b') {
      // uc başqa xəttin ucuna, fiqurun təpəsinə və ya dairənin mərkəzinə yaxınlaşanda düz onun üstünə oturur
      const set = q => { if (h.k === 'v') o.pts[h.i] = q; else o[h.k] = q; };
      return {
        move: (ev, q) => {
          const zz = A.page().cam.z, tol = 12 / zz; let best = null, bd = tol;
          for (const ob of A.page().objs) {
            const P = ob.type === 'line' ? [ob.a, ob.b] : ob.type === 'poly' ? ob.pts : ob.type === 'ellipse' ? [[ob.x + ob.w / 2, ob.y + ob.h / 2]] : null; if (!P) continue;
            P.forEach((pt, i) => { if (ob === o && (h.k === 'v' ? i === h.i : (h.k === 'a' ? i === 0 : i === 1))) return; const d = U.dist(pt, q); if (d < bd) { bd = d; best = pt; } });
          }
          const s = best ? [best[0], best[1]] : q; set(s);
          A.setOverlay(best ? (c, z2) => { c.save(); c.strokeStyle = '#16a34a'; c.lineWidth = 1.6 / z2; c.beginPath(); c.arc(s[0], s[1], 8 / z2, 0, Math.PI * 2); c.stroke(); c.restore(); } : null);
        },
        up: () => { A.setOverlay(null); A.commit(); }, cancel: () => A.setOverlay(null)
      };
    }
    if (h.k === 'move') { let last = p; return { move: (ev, q) => { A.moveObj(o, q[0] - last[0], q[1] - last[1]); last = q; A.render(); }, up: () => A.commit() }; }
    if (h.k === 'rot') {
      const b = o.type === 'poly' ? U.bbox(o.pts) : A.bounds(o); const c = A.isBox(o) ? [o.x + o.w / 2, o.y + o.h / 2] : [b.x + b.w / 2, b.y + b.h / 2];
      let a0 = Math.atan2(p[1] - c[1], p[0] - c[0]);
      return { move: (ev, q) => { let a = Math.atan2(q[1] - c[1], q[0] - c[0]); let da = a - a0; if (A.isBox(o)) { let tot = (o.rot || 0) + da; const sn = Math.round(tot / (Math.PI / 12)) * (Math.PI / 12); if (Math.abs(tot - sn) < 0.04) da = sn - (o.rot || 0); } A.rotateObj(o, c[0], c[1], da); a0 += da; A.render(); }, up: () => A.commit() };
    }
    // künc: ölçünü dəyiş
    const opp = { nw: 'se', ne: 'sw', se: 'nw', sw: 'ne' }[h.k];
    if (single && A.isBox(o)) {
      const R = o.rot || 0, cc = [o.x + o.w / 2, o.y + o.h / 2];
      const loc = { nw: [o.x, o.y], ne: [o.x + o.w, o.y], se: [o.x + o.w, o.y + o.h], sw: [o.x, o.y + o.h] };
      const Aw = U.rot(loc[opp], cc, R), aspect = o.h / o.w, keep = KEEP.has(o.type) && !e.shiftKey;
      const sx = h.k.includes('e') ? 1 : -1, sy = h.k.includes('s') ? 1 : -1; const w0 = o.w;
      return {
        move: (ev, q) => {
          const d = U.rot([q[0] - Aw[0], q[1] - Aw[1]], [0, 0], -R); let w = Math.max(20 / z, d[0] * sx), hh = Math.max(20 / z, d[1] * sy);
          if (keep) { if (w * aspect > hh) hh = w * aspect; else w = hh / aspect; }
          const half = U.rot([sx * w / 2, sy * hh / 2], [0, 0], R); const cx = Aw[0] + half[0], cy = Aw[1] + half[1];
          if (o.type === 'text') o.size *= w / o.w;
          o.w = w; o.h = hh; o.x = cx - w / 2; o.y = cy - hh / 2; A.render();
        }, up: () => A.commit()
      };
    }
    const b = A.selBounds(), ax = opp.includes('e') ? b.x + b.w : b.x, ay = opp.includes('s') ? b.y + b.h : b.y;
    const snapObjs = JSON.stringify(objs); const W0 = b.w || 1, H0 = b.h || 1;
    return {
      move: (ev, q) => {
        const orig = JSON.parse(snapObjs); let sx = Math.abs(q[0] - ax) / W0, sy = Math.abs(q[1] - ay) / H0; if (!e.shiftKey) { const s = Math.max(sx, sy); sx = sy = s; } sx = Math.max(0.05, sx); sy = Math.max(0.05, sy);
        const pg = A.page(); orig.forEach(no => { A.scaleObj(no, ax, ay, sx, sy); const i = pg.objs.findIndex(x => x.id === no.id); if (i >= 0) pg.objs[i] = no; }); A.render();
      }, up: () => A.commit()
    };
  }
  /* mətn redaktoru */
  let editing = null;
  function editText(o, p) {
    if (editing) editing.finish();
    const z = A.page().cam.z, pos = o ? A.toScreen(o.x, o.y) : A.toScreen(p[0], p[1]);
    const size = o ? o.size : ST.textSize / z, color = o ? o.color : A.color();
    const ed = U.el('div', { class: 'txtedit', contenteditable: 'true', spellcheck: 'false' });
    ed.style.left = pos[0] + 'px'; ed.style.top = pos[1] + 'px'; ed.style.fontSize = size * z + 'px'; ed.style.color = color;
    ed.innerText = o ? o.text : ''; document.getElementById('app').appendChild(ed);
    if (o) o._hidden = true; A.render();
    setTimeout(() => { ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, 30);
    const finish = () => {
      if (!editing) return; editing = null; const txt = ed.innerText.replace(/\n$/, ''); ed.remove();
      const c = document.createElement('canvas').getContext('2d'); c.font = `600 ${size}px Manrope`; const lines = txt.split('\n'); const w = Math.max(...lines.map(l => c.measureText(l).width), 10), h = lines.length * size * 1.25;
      if (o) { delete o._hidden; if (!txt.trim()) { A.removeIds(new Set([o.id])); } else { o.text = txt; o.w = w; o.h = h; } A.commit(); }
      else if (txt.trim()) A.addObj({ type: 'text', x: p[0], y: p[1], text: txt, size, color, w, h });
      A.render();
    };
    ed.addEventListener('blur', finish);
    ed.addEventListener('keydown', ev => { if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); ed.blur(); } ev.stopPropagation(); });
    editing = { finish };
  }
  function ptPopup(o, q) {
    const el = PT.at(o, q[0], q[1]); if (!el) return; closePops();
    const s = A.toScreen(q[0], q[1]), v = A.view(); const cat = PT.CAT[el.cat];
    const pop = U.el('div', { class: 'ptable-pop panel' }, `<div class="big" style="color:#1b1d22;background:${cat.c};border-radius:10px;text-align:center">${U.esc(el.s)}</div><div style="font:800 18px Manrope;margin-top:6px">${U.esc(el.n)}</div><div class="cap">Sıra nömrəsi: <b>${el.z}</b></div><div class="cap">Nisbi atom kütləsi: <b>${U.esc(el.m)}</b></div><div class="cap">Dövr: <b>${el.p > 7 ? (el.z < 89 ? 6 : 7) : el.p}</b>, qrup: <b>${el.p > 7 ? 3 : el.g}</b></div><div class="cap">${U.esc(cat.n)}</div><div class="acts"><button class="btn" data-x>Bağla</button></div>`);
    pop.style.left = U.clamp(s[0] + 10, 8, v.w - 250) + 'px'; pop.style.top = U.clamp(s[1] - 60, 60, v.h - 280) + 'px';
    document.getElementById('app').appendChild(pop); pop.querySelector('[data-x]').onclick = () => pop.remove();
  }

  /* ================= xassələr paneli ================= */
  const props = $('#props');
  function onSel() { renderProps(); }
  A.onSel = onSel;
  const chip = (act, label, on) => `<button class="chip ${on ? 'on' : ''}" data-a="${act}">${label}</button>`;
  const rng = (k, label, min, max, step, val) => `<label class="rng">${label} <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  function renderProps() {
    document.body.classList.remove('has-props'); if (ST.tool !== 'select' || !SEL.size) { props.classList.add('hidden'); return; }
    const objs = [...SEL].map(A.byId).filter(Boolean); if (!objs.length) { props.classList.add('hidden'); return; }
    const o = objs[0], one = objs.length === 1; let h = '';
    const head = one ? ({ stroke: 'Yazı / çəkiliş', poly: 'Çoxbucaqlı', ellipse: 'Dairə / ellips', line: 'Xətt', text: 'Mətn', image: 'Şəkil', icon: 'Sxem', solid: SOLIDS.KINDS[o.kind] ? SOLIDS.KINDS[o.kind].name : '3D fiqur', graph: 'Qrafik', ptable: 'Mendeleyev cədvəli', sim: (SIM.DEF[o.kind] || {}).name || 'Model', map: 'Xəritə', person: 'Sənətkar kartı', sheet: 'Vərəq' }[o.type] || 'Obyekt') : `${objs.length} obyekt seçilib`;
    if (!ST.ui.propsOpen) {
      props.innerHTML = `<div class="ph"><b>${U.esc(head)}</b><button class="chip" data-pmin>${U.ICON.gear || ''}Ayarlar</button><button class="chip ic" data-a="del" title="Sil" aria-label="Sil">${U.ICON.trash}</button></div>`;
      props.classList.add('min'); props.classList.remove('hidden'); return;
    }
    props.classList.remove('min');
    h += `<div class="ph"><b>${U.esc(head)}</b><button class="chip ic" data-pmin title="Kiçilt" aria-label="Kiçilt">–</button></div>`;
    if (one) {
      if (o.type === 'stroke' || o.type === 'line' || o.type === 'text') h += `<div class="row">${colorRow('color', o.color)}</div>` + (o.type === 'text' ? rng('size', 'Ölçü', 10, 160, 1, o.size) : rng('lw', 'Qalınlıq', 1, 40, 0.5, o.type === 'line' ? o.lw : o.size));
      if (o.type === 'line') h += `<div class="row">${[['line', 'Xətt'], ['arrow', 'Ox'], ['dim', 'Ölçü'], ...ULK].map(([k, n]) => chip('lk:' + k, n, o.kind === k)).join('')}</div>` + (o.kind === 'dim' ? `<label class="rng">Yazı <input type="text" data-k="label" value="${U.esc(o.label || '')}" placeholder="avtomatik" style="width:110px"></label>` : '');
      if (o.type === 'poly' || o.type === 'ellipse') {
        h += `<div class="row"><span class="cap">Xətt</span>${colorRow('stroke', o.stroke)}<span class="cap">Daxili</span>${colorRow('fill', o.fill || '#ffffff', true)}${o.fill ? chip('nofill', 'Rəngsiz') : ''}</div>` + rng('lw', 'Qalınlıq', 1, 20, 0.5, o.lw);
      }
      if (o.type === 'poly') {
        h += `<div class="row">${chip('t:labels', 'Hərflər', o.labels)}${chip('t:showAngles', 'Bucaqlar', o.showAngles)}${chip('t:showSides', 'Tərəf uzunluqları', o.showSides)}</div>`;
        if (!o.open) {
          const n = o.pts.length, names = 'ABCDEFGHIJKLMNOP';
          h += `<div class="cap">Təpədən köməkçi xətt çəkin:</div><div class="row"><select data-k="auxv">${o.pts.map((_, i) => `<option value="${i}">${names[i]}</option>`).join('')}</select>${chip('aux:bisector', 'Tənbölən')}${n === 3 ? chip('aux:median', 'Median') + chip('aux:height', 'Hündürlük') : ''}${(o.aux && o.aux.length) ? chip('auxclear', 'Köməkçiləri sil') : ''}</div>`;
        }
        h += `<div class="cap">Fiqurun formasını dəyişmək üçün bənövşəyi təpələrdən tutub dartın.</div>`;
      }
      if (o.type === 'ellipse') h += `<div class="row">${chip('t:showCenter', 'Mərkəz')}${chip('t:showRadius', 'Radius', o.showRadius)}${chip('t:showDiam', 'Diametr', o.showDiam)}${chip('circle', 'Dairə et')}</div>`;
      if (o.type === 'solid') {
        const d = o.dims || [1, 1, 1];
        h += `<div class="row"><span class="cap">Rəng</span>${colorRow('color', o.color || '#7cb3ff')}${chip('t:solid', o.solid ? 'Dolğun' : 'Şəffaf', o.solid)}${chip('t:hidden', 'Gizli tillər', o.hidden !== false)}${chip('t:labels', 'Hərflər', o.labels)}${chip('t:aux', 'h, r, d xətləri', o.aux)}</div>`;
        h += `<div class="cap">Üzləri rəngləmək üçün yuxarıdakı Rəngləmə alətini seçib üzə toxunun.</div>${o.colors && Object.keys(o.colors).length ? chip('resetcol', 'Rəngləri sıfırla') : ''}`;
        h += rng('d0', 'En', 0.3, 2.5, 0.05, d[0]) + rng('d1', 'Hündürlük', 0.3, 2.5, 0.05, d[1]) + rng('d2', 'Dərinlik', 0.3, 2.5, 0.05, d[2]);
        h += `<div class="row">${chip('view:iso', 'Adi görünüş')}${chip('view:front', 'Öndən')}${chip('view:top', 'Yuxarıdan')}${chip('view:side', 'Yandan')}${chip('rz:-1', '↺ 15°')}${chip('rz:1', '↻ 15°')}</div><div class="cap">Fiquru barmaqla və ya qələmlə istənilən istiqamətdə 360° fırladın. Yerini dəyişmək üçün yuxarıdakı narıncı düymədən tutun.</div>`;
      }
      if (o.type === 'graph') {
        h += (o.exprs || []).map((ex, i) => `<div class="row"><button class="sw" data-gc="${i}" style="background:${ex.c};width:26px;height:26px"></button><input type="text" data-gf="${i}" value="${U.esc(ex.f)}" style="flex:1;width:120px"><button class="chip" data-a="gdel:${i}">×</button></div>`).join('');
        h += `<div class="row">${chip('gadd', '+ Funksiya')}</div><div class="cap">Məsələn: x^2 − 3x + 2, sin(x), 1/x, sqrt(x), 2^x, |x| üçün abs(x)</div>`;
        h += `<div class="row"><label class="rng">x: <input type="number" data-k="x0" value="${o.xr[0]}" style="width:70px"> – <input type="number" data-k="x1" value="${o.xr[1]}" style="width:70px"></label></div><div class="row">${chip('gfit', 'Ekrana tam sığdır', !o.yr)}</div>`;
        h += `<div class="row">${['x^2', 'x^3', 'sin(x)', 'cos(x)', 'tan(x)', '1/x', 'sqrt(x)', '2^x', 'log(x)', 'abs(x)'].map(f => `<button class="chip" data-a="gpre:${f}">${f}</button>`).join('')}</div>`;
      }
      if (o.type === 'sim') {
        const d = SIM.DEF[o.kind];
        h += `<div class="row">${chip('play', o.play === false ? '▶ Davam et' : '❚❚ Dayandır')}${chip('restart', 'Yenidən başla')}</div>`;
        h += (d.ui || []).map(([k, n, a, b, s]) => rng('p:' + k, n, a, b, s, o.p[k])).join('');
        if (o.kind === 'lab') {
          h += `<div class="row">${Object.entries(SIM.V).map(([k, v]) => chip('vessel:' + k, v.n, o.p.vessel === k)).join('')}</div>`;
          h += `<div class="row"><span class="cap">Maye</span>${colorRow('p:liquid', o.p.liquid)}<span class="cap">Reaksiyadan sonra</span>${colorRow('p:target', o.p.target || '#ef4444')}</div>`;
          h += `<div class="row">${chip('lab:heat', 'Qızdır', o.p.heat)}${chip('lab:gas', 'Qaz ayrılır', o.p.gas)}${chip('lab:vapor', 'Buxar', o.p.vapor)}${chip('lab:precip', 'Çöküntü', o.p.precip)}${chip('lab:react', 'Rəngi dəyiş (reaksiya)')}</div><div class="row"><span class="cap">Çöküntü rəngi</span>${colorRow('p:precipColor', o.p.precipColor || '#f8fafc')}</div>`;
          h += `<label class="rng">Ad <input type="text" data-k="p:label" value="${U.esc(o.p.label || '')}" placeholder="məs. HCl" style="width:120px"></label>`;
        }
        if (o.kind === 'globe') h += `<div class="row">${chip('gl:grid', 'Dərəcə toru', o.p.grid)}${chip('gl:lines', 'Ekvator, tropiklər', o.p.lines)}${chip('gl:spin', 'Özü fırlansın', o.p.spin)}</div><div class="cap">Qlobusu barmaqla istənilən tərəfə fırladın.</div>`;
      }
      if (o.type === 'person') h += `<div class="row">${chip('photo', o.photo ? 'Şəkli dəyiş' : 'Şəkil əlavə et')}</div><label class="rng">Ad <input type="text" data-k="name" value="${U.esc(o.name)}"></label><label class="rng">İllər <input type="text" data-k="years" value="${U.esc(o.years)}"></label><textarea data-k="works" rows="3">${U.esc(o.works)}</textarea>`;
      if (o.type === 'image') h += `<div class="row">${chip('split', 'Testlərə avtomatik böl')}${chip('tobank', 'Test bankına göndər')}${chip('t:border', 'Çərçivə', o.border)}</div>`;
      if (o.type === 'ptable') h += '<div class="cap">Elementə yenidən toxunun: haqqında məlumat açılacaq.</div>';
    }
    h += `<div class="row">${chip('dup', U.ICON.copy + 'Təkrarla')}${chip('front', U.ICON.front + 'Önə')}${chip('back', 'Arxaya')}${chip('lock', '🔒 Kilidlə'.replace('🔒 ', ''))}${chip('del', U.ICON.trash + 'Sil')}</div>`;
    props.innerHTML = h; props.classList.remove('hidden'); document.body.classList.add('has-props');
  }
  function colorRow(k, val) { return `<button class="sw" data-ck="${k}" style="background:${val}" title="Rəng seçin"></button>`; }
  props.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pmin != null) { ST.ui.propsOpen = !ST.ui.propsOpen; renderProps(); A.save(); return; }
    const objs = [...SEL].map(A.byId).filter(Boolean), o = objs[0]; if (!o) return;
    if (b.dataset.ck) {
      const k = b.dataset.ck; const cur = k.startsWith('p:') ? o.p[k.slice(2)] : o[k];
      const c = await pickColor(cur || '#000000'); if (!c) return;
      for (const ob of objs) { if (k.startsWith('p:')) ob.p && (ob.p[k.slice(2)] = c); else { ob[k] = c; if (k === 'fill') ob.fillAlpha = 0.6; } }
      A.commit(); renderProps(); return;
    }
    if (b.dataset.gc) { const i = +b.dataset.gc; const c = await pickColor(o.exprs[i].c); if (c) { o.exprs[i].c = c; A.commit(); renderProps(); } return; }
    const a = b.dataset.a; if (!a) return; const [cmd, arg] = a.split(/:(.*)/);
    switch (cmd) {
      case 't': o[arg] = !(o[arg] === undefined && arg === 'hidden' ? true : o[arg]); break;
      case 'lk': o.kind = arg; break;
      case 'nofill': o.fill = null; break;
      case 'circle': { const s = (o.w + o.h) / 2; o.x += (o.w - s) / 2; o.y += (o.h - s) / 2; o.w = o.h = s; break; }
      case 'aux': { const v = +(props.querySelector('[data-k=auxv]') || { value: 0 }).value; o.aux = (o.aux || []).filter(x => !(x.k === arg && x.v === v)).concat([{ k: arg, v }]); break; }
      case 'auxclear': o.aux = []; break;
      case 'resetcol': o.colors = {}; break;
      case 'view': SOLIDS.preset(o, arg); break;
      case 'rz': SOLIDS.rotateZ(o, +arg * Math.PI / 12); break;
      case 'gadd': o.exprs.push({ f: 'x', c: U.PALETTE[(o.exprs.length * 3 + 5) % 20] }); break;
      case 'gdel': o.exprs.splice(+arg, 1); break;
      case 'gpre': o.exprs.push({ f: arg, c: ['#2563eb', '#e11d48', '#16a34a', '#7c3aed', '#f59e0b'][o.exprs.length % 5] }); break;
      case 'gfit': o.yr = null; break;
      case 'play': if (o.play === false) { o.play = true; o._t0 = performance.now() - (o._tp || 0) * 1000; } else { o._tp = (performance.now() - (o._t0 || performance.now())) / 1000; o.play = false; } A.render(); renderProps(); return;
      case 'restart': o._t0 = performance.now(); o._tp = 0; if (o.p) { o.p.reactStart = null; o.p.precipStart = 0; } A.render(); return;
      case 'vessel': o.p.vessel = arg; break;
      case 'lab': { const t = (performance.now() - (o._t0 || performance.now())) / 1000; if (arg === 'react') { o.p.react = true; o.p.reactStart = t; } else { o.p[arg] = !o.p[arg]; if (arg === 'precip' && o.p.precip) o.p.precipStart = t; } break; }
      case 'gl': o.p[arg] = !o.p[arg]; break;
      case 'photo': pickImage(async f => { o.photo = await A.storeImage(f); A.commit(); renderProps(); }); return;
      case 'split': SPLIT.open(o); return;
      case 'tobank': { const e2 = A.getImg(o.img); if (e2) { const b = A.bounds(o), sc = Math.max(1, Math.min(4, e2.w * ((o.src && o.src.w) || 1) / b.w)); const c = document.createElement('canvas'); c.width = Math.round(b.w * sc); c.height = Math.round(b.h * sc); A.drawScene(c.getContext('2d'), A.page(), b, sc, { bg: false, white: true, only: new Set([o.id]) }); await BANK.add(c); toast('Test bankına əlavə olundu'); } return; }
      case 'dup': { const cp = objs.map(ob => { const n = JSON.parse(JSON.stringify(ob)); n.id = U.uid(); A.moveObj(n, 30, 30); return n; }); A.page().objs.push(...cp); SEL.clear(); cp.forEach(n => SEL.add(n.id)); break; }
      case 'front': { const pg = A.page(); pg.objs = pg.objs.filter(x => !SEL.has(x.id)).concat(objs); break; }
      case 'back': { const pg = A.page(); pg.objs = objs.concat(pg.objs.filter(x => !SEL.has(x.id))); break; }
      case 'lock': objs.forEach(ob => ob.locked = true); SEL.clear(); toast('Kilidləndi: artıq təsadüfən yerindən oynamayacaq. Açmaq üçün Menyu → Kilidləri aç.', 4000); break;
      case 'del': A.removeIds(new Set(SEL)); SEL.clear(); break;
    }
    A.commit(); renderProps();
  });
  props.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k, objs = [...SEL].map(A.byId).filter(Boolean), o = objs[0]; if (!o) return;
    if (t.dataset.gf != null) { o.exprs[+t.dataset.gf].f = t.value; A.render(); clearTimeout(t._t); t._t = setTimeout(A.commit, 600); return; }
    if (!k || k === 'auxv') return;
    const v = t.type === 'range' || t.type === 'number' ? +t.value : t.value;
    for (const ob of objs) {
      if (k === 'lw') { if (ob.type === 'stroke') ob.size = v; else ob.lw = v; }
      else if (k === 'size') ob.size = v;
      else if (k[0] === 'd' && k.length === 2) { ob.dims = (ob.dims || [1, 1, 1]).slice(); ob.dims[+k[1]] = v; }
      else if (k.startsWith('p:')) ob.p[k.slice(2)] = v;
      else if (k === 'x0' || k === 'x1') { ob.xr = ob.xr.slice(); ob.xr[k === 'x0' ? 0 : 1] = v; }
      else ob[k] = v;
    }
    A.render(); clearTimeout(props._t); props._t = setTimeout(A.commit, 500);
  });

  /* ================= kitabxana ================= */
  let libSec = 'math';
  function toggleDrawer(id) { const d = $('#' + id); const open = d.classList.contains('hidden'); $$('.drawer').forEach(x => x.classList.add('hidden')); if (open) { d.classList.remove('hidden'); id === 'lib' ? renderLib() : BANK.render(); } }
  $$('[data-close]').forEach(b => { if (b.closest('.drawer')) b.onclick = () => $('#' + b.dataset.close).classList.add('hidden'); });
  const thumbCache = new Map();
  function thumbFor(it) {
    if (thumbCache.has(it.id)) return thumbCache.get(it.id);
    const sp = it.spec; let html = '';
    if (sp.type === 'icon' && LIB.S[sp.key || it.id]) { const url = URL.createObjectURL(new Blob([LIB.S[sp.key || it.id]], { type: 'image/svg+xml' })); html = `<img src="${url}" alt="">`; }
    else if (sp.type === 'tool' || sp.type === 'bg') { html = `<span style="width:40px;height:40px;color:#ff5a1f">${U.ICON[sp.kind === 'dim' ? 'dim' : sp.type === 'bg' ? 'bg' : 'pen']}</span>`; if (LIB.UL[sp.kind]) { const tmp = { type: 'line', kind: sp.kind, a: [10, 30], b: [110, 30], color: '#1b1d22', lw: 3 }; html = canvasThumb(c => A.drawObj(c, tmp, 1)); } }
    else if (sp.type === 'map' || (sp.type === 'sim' && sp.kind === 'globe')) html = `<span style="font:800 13px Manrope;color:#1e3a8a">${sp.type === 'map' ? 'Xəritə' : 'Qlobus'}</span>`;
    else { const o = specToObj(sp, { x: 0, y: 0, w: 120, h: 80 }, true); if (o) html = canvasThumb(c => { const b = A.bounds(o); const s = Math.min(116 / b.w, 76 / b.h); c.translate(60 - (b.x + b.w / 2) * s, 40 - (b.y + b.h / 2) * s); c.scale(s, s); A.drawObj(c, o, s, 0); }); }
    thumbCache.set(it.id, html); return html;
  }
  function canvasThumb(fn) { const c = document.createElement('canvas'); c.width = 240; c.height = 160; const x = c.getContext('2d'); x.scale(2, 2); try { fn(x); } catch (e) { } return `<img src="${c.toDataURL()}" alt="">`; }
  async function renderLib() {
    $('#libTabs').innerHTML = LIB.SECTIONS.map(([k, n]) => `<button class="chip ${k === libSec ? 'on' : ''}" data-ls="${k}">${n}</button>`).join('');
    const body = $('#libBody');
    if (libSec === 'mine') {
      const all = await U.dbAll('mylib');
      body.innerHTML = `<p class="note">Öz şəkillərinizi, sxemlərinizi və portretləri bura əlavə edin. Onlar bu cihazda saxlanır və istənilən dərsdə lövhəyə qoyula bilər.</p><div class="row" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><select id="mySec">${LIB.SECTIONS.filter(s => s[0] !== 'mine').map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><button class="btn pri" id="myAdd">+ Şəkil əlavə et</button></div>` +
        (all.length ? LIB.SECTIONS.filter(s => s[0] !== 'mine').map(([k, n]) => { const its = all.filter(x => x.val.sec === k); return its.length ? `<div class="sec">${n}</div><div class="grid">${its.map(x => `<div class="item" data-my="${x.key}"><div class="th"><img src="${URL.createObjectURL(x.val.blob)}" alt=""></div>${U.esc(x.val.name || '')}<button class="chip" data-mydel="${x.key}" style="height:28px">Sil</button></div>`).join('')}</div>` : ''; }).join('') : '<p class="note">Hələ material yoxdur.</p>');
      $('#myAdd').onclick = () => { const sec = $('#mySec').value; pickImage(async fs => { for (const f of fs) await U.dbPut('mylib', U.uid(), { blob: f, sec, name: f.name.replace(/\.[^.]+$/, '') }); renderLib(); }, true); };
      return;
    }
    const items = LIB.ITEMS[libSec] || []; const groups = [...new Set(items.map(i => i.group))];
    body.innerHTML = groups.map(g => `<div class="sec">${U.esc(g)}</div><div class="grid">${items.filter(i => i.group === g).map(i => `<button class="item" data-li="${i.id}"><div class="th">${thumbFor(i)}</div>${U.esc(i.name)}</button>`).join('')}</div>`).join('') + '<p class="note">Bu bölməyə öz materiallarınızı «Mənim materiallarım» hissəsindən əlavə edə bilərsiniz.</p>';
  }
  $('#libTabs').addEventListener('click', e => { const b = e.target.closest('[data-ls]'); if (b) { libSec = b.dataset.ls; renderLib(); } });
  $('#libBody').addEventListener('click', async e => {
    const del = e.target.closest('[data-mydel]'); if (del) { e.stopPropagation(); await U.dbDel('mylib', del.dataset.mydel); renderLib(); return; }
    const my = e.target.closest('[data-my]'); if (my) { const v = await U.dbGet('mylib', my.dataset.my); if (v) insertImageBlob(v.blob); return; }
    const b = e.target.closest('[data-li]'); if (!b) return;
    const it = (LIB.ITEMS[libSec] || []).find(i => i.id === b.dataset.li); if (!it) return;
    insertSpec(it.spec, it.id);
    if (window.innerWidth < 800) $('#lib').classList.add('hidden');
  });
  function specToObj(sp, box, thumb) {
    const { x, y, w, h } = box; const s = Math.min(w, h);
    switch (sp.type) {
      case 'icon': { const asp = A.iconAspect(sp.key); let ww = w, hh = w * asp; if (hh > h) { hh = h; ww = h / asp; } return { type: 'icon', key: sp.key, x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh }; }
      case 'poly': { const b = U.bbox(sp.pts); const k = s / Math.max(b.w, b.h); const pts = sp.pts.map(([u, v]) => [x + w / 2 + (u - b.x - b.w / 2) * k, y + h / 2 + (v - b.y - b.h / 2) * k]); return { type: 'poly', pts, stroke: '#1b1d22', lw: thumb ? 2 : 3, fill: thumb ? '#bfdbfe' : '#bfdbfe', fillAlpha: 0.5, labels: !thumb, showAngles: !!sp.showAngles, open: !!sp.open }; }
      case 'ellipse': { const ww = s, hh = s * (sp.aspect || 1); return { type: 'ellipse', x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh, stroke: '#1b1d22', lw: 3, fill: '#bfdbfe', fillAlpha: 0.5, showRadius: !!sp.radius, showCenter: !!sp.radius }; }
      case 'solid': { const k = SOLIDS.KINDS[sp.kind]; return { type: 'solid', kind: sp.kind, x: x + (w - s) / 2, y: y + (h - s) / 2, w: s, h: s, R: SOLIDS.defaultR(), dims: (k.dims || [1, 1, 1]).slice(), color: '#7cb3ff', colors: {}, labels: !thumb && !SOLIDS.model(sp.kind).curved, hidden: true, lw: thumb ? 1.5 : 2.4 }; }
      case 'graph': { const ww = Math.min(w, h * 1.33), hh = ww * 0.75; return { type: 'graph', x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh, exprs: JSON.parse(JSON.stringify(sp.exprs)), xr: [-10, 10], yr: null }; }
      case 'ptable': { const asp = PT.H / PT.W; let ww = w, hh = w * asp; if (hh > h) { hh = h; ww = h / asp; } return { type: 'ptable', x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh }; }
      case 'sim': { const d = SIM.DEF[sp.kind]; const asp = d.h / d.w; let ww = Math.min(w, d.w * 1.4), hh = ww * asp; if (hh > h) { hh = h; ww = h / asp; } const p = Object.assign(JSON.parse(JSON.stringify(d.p)), sp); delete p.type; delete p.kind; return { type: 'sim', kind: sp.kind, x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh, p, play: true }; }
      case 'map': { const asp = { world: 1300 / 2400, east: 1700 / 1600, west: 1700 / 1600, az: 1700 / 2200 }[sp.kind]; let ww = w, hh = w * asp; if (hh > h) { hh = h; ww = h / asp; } return { type: 'map', kind: sp.kind, x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh }; }
      case 'person': { const ww = Math.min(w, 560), hh = ww * 0.42; return { type: 'person', x: x + (w - ww) / 2, y: y + (h - hh) / 2, w: ww, h: hh, name: sp.name, years: sp.years, works: sp.works, photo: null }; }
    }
    return null;
  }
  function insertSpec(sp, id) {
    if (sp.type === 'tool') { if (sp.tool === 'uline' || sp.tool === 'shape') { ST.shape = sp.kind; setTool('shapes'); toast(LIB.UL[sp.kind] ? `${LIB.UL[sp.kind]}: sözün altından xətt çəkin` : 'Ölçü xətti: başlanğıcdan sona çəkin'); } return; }
    if (sp.type === 'bg') { A.page().bg.type = sp.bg; A.changed(); sub('bg'); return; }
    const vr = A.viewRect(); const box = { x: vr.x + vr.w * 0.2, y: vr.y + vr.h * 0.18, w: vr.w * 0.6, h: vr.h * 0.62 };
    if (sp.type === 'icon' && !sp.key) sp = Object.assign({}, sp, { key: id });
    if (sp.type === 'ptable' || sp.type === 'map') { box.x = vr.x + vr.w * 0.06; box.w = vr.w * 0.88; box.y = vr.y + vr.h * 0.1; box.h = vr.h * 0.78; }
    const o = specToObj(sp, box); if (!o) return;
    A.addObj(o); setTool('select', { noThrough: true }); SEL.clear(); SEL.add(o.id); onSel();
  }
  async function insertImageBlob(blob, at) {
    const id = await A.storeImage(blob); const e = A.IMG.get(id); const vr = A.viewRect();
    let w = vr.w * 0.6, h = w * e.h / e.w; if (h > vr.h * 0.8) { h = vr.h * 0.8; w = h * e.w / e.h; }
    const o = A.addObj({ type: 'image', x: at ? at[0] : vr.x + (vr.w - w) / 2, y: at ? at[1] : vr.y + (vr.h - h) / 2, w, h, img: id });
    setTool('select', { noThrough: true }); SEL.clear(); SEL.add(o.id); onSel(); return o;
  }

  /* ================= test bankı ================= */
  const SUBJ = ['Hamısı', 'Azərbaycan dili', 'Ədəbiyyat', 'Riyaziyyat', 'Fizika', 'Kimya', 'Biologiya', 'Coğrafiya', 'Tarix', 'İngilis dili', 'Rus dili', 'İnformatika', 'Digər'];
  const BANK = {
    subj: 'Hamısı', chosen: [],
    async add(canvas) { const blob = await U.canvasBlob(canvas); const id = Date.now().toString(36) + U.uid().slice(0, 4); await U.dbPut('bank', id, { blob, w: canvas.width, h: canvas.height, subject: this.subj === 'Hamısı' ? 'Digər' : this.subj, t: Date.now() }); if (!$('#bank').classList.contains('hidden')) this.render(); },
    async render() {
      const all = (await U.dbAll('bank')).sort((a, b) => a.val.t - b.val.t); const list = all.filter(x => this.subj === 'Hamısı' || x.val.subject === this.subj);
      this.chosen = this.chosen.filter(k => all.some(x => x.key === k));
      $('#bankBody').innerHTML = `<div style="display:flex;flex-direction:column;gap:8px">
        <p class="note" style="margin:0">PDF, Word və ya şəkildəki testi lövhəyə açın, sonra qayçı ilə hər sualı ayrıca kəsib bura atın. Daha sonra istədiyiniz suallardan yeni sınaq yaradın.</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="bkCut">${U.ICON.scissors.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-4px"')} Sual kəs</button><button class="btn" id="bkOpen">Fayl aç</button></div>
        <label class="rng">Fənn <select id="bkSubj">${SUBJ.map(s => `<option ${s === this.subj ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="bkAll">Hamısını seç</button><button class="btn pri" id="bkMake" ${this.chosen.length ? '' : 'disabled'}>Sınaq yarat (${this.chosen.length})</button>${this.chosen.length ? '<button class="btn dan" id="bkDel">Seçilənləri sil</button>' : ''}</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${list.map(x => { const n = this.chosen.indexOf(x.key); return `<div class="bank-item ${n >= 0 ? 'on' : ''}" data-bk="${x.key}"><img src="${URL.createObjectURL(x.val.blob)}" alt="">${n >= 0 ? `<span class="n">${n + 1}</span>` : ''}<button class="del" data-bkdel="${x.key}" title="Sil">×</button></div>`; }).join('') || '<p class="note">Bu fəndə hələ sual yoxdur.</p>'}</div></div>`;
      $('#bkSubj').onchange = e => { this.subj = e.target.value; this.render(); };
      $('#bkCut').onclick = () => { setTool('scissors'); if (window.innerWidth < 900) $('#bank').classList.add('hidden'); toast('Sualı çərçivəyə alın, sonra «Test bankına at» düyməsini basın'); };
      $('#bkOpen').onclick = () => $('#fileIn').click();
      $('#bkAll').onclick = () => { this.chosen = list.map(x => x.key); this.render(); };
      const mk = $('#bkMake'); if (mk) mk.onclick = () => this.make();
      const dl = $('#bkDel'); if (dl) dl.onclick = async () => { if (await confirmBox('Seçilən sualları silək?', `${this.chosen.length} sual test bankından silinəcək.`, 'Sil', true)) { for (const k of this.chosen) await U.dbDel('bank', k); this.chosen = []; this.render(); } };
      $('#bankBody .grid').onclick = async e => {
        const d = e.target.closest('[data-bkdel]'); if (d) { e.stopPropagation(); await U.dbDel('bank', d.dataset.bkdel); this.render(); return; }
        const it = e.target.closest('[data-bk]'); if (!it) return; const k = it.dataset.bk, i = this.chosen.indexOf(k); i >= 0 ? this.chosen.splice(i, 1) : this.chosen.push(k); this.render();
      };
    },
    async make() {
      const items = []; for (const k of this.chosen) { const v = await U.dbGet('bank', k); if (v) items.push(v); }
      const res = await modal(`<h3>Yeni sınaq</h3><label class="rng" style="flex-direction:column;align-items:stretch">Sınağın adı <input type="text" id="tsT" value="${U.esc(this.subj === 'Hamısı' ? 'Sınaq' : this.subj + ' üzrə sınaq')}"></label>
        <label class="rng"><input type="checkbox" id="tsH" checked> Ad, soyad, sinif və tarix sətri</label><label class="rng"><input type="checkbox" id="tsS"> Sualları qarışdır</label>
        <p>${items.length} sual A4 vərəqlərə yerləşdiriləcək.</p>
        <div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn" id="tsB">Lövhədə aç</button><button class="btn pri" id="tsP">PDF kimi yüklə</button></div>`, (m, close) => {
        const go = k => close({ k, title: m.querySelector('#tsT').value, head: m.querySelector('#tsH').checked, shuffle: m.querySelector('#tsS').checked });
        m.querySelector('#tsB').onclick = () => go('board'); m.querySelector('#tsP').onclick = () => go('pdf');
      });
      if (!res) return;
      if (res.shuffle) items.sort(() => Math.random() - 0.5);
      toast('Sınaq hazırlanır…');
      const pages = await testPages(items, res.title, res.head);
      if (res.k === 'pdf') { const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' }); pages.forEach((c, i) => { if (i) doc.addPage(); doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297); }); await saveFile(safeName(res.title) + '.pdf', doc.output('blob')); }
      else { for (const c of pages) { const id = await A.storeImage(await U.canvasBlob(c)); const pg = A.newPage(); pg.bg.type = 'plain'; pg.bg.color = '#e5e7eb'; pg.objs.push({ id: U.uid(), type: 'image', x: 40, y: 40, w: 900, h: 900 * c.height / c.width, img: id, locked: false }); pg._last = JSON.stringify(pg.objs); ST.pages.push(pg); } goPage(ST.pages.length - pages.length); $('#bank').classList.add('hidden'); fitContent(); toast('Sınaq yeni səhifələrdə açıldı. Üzərində izah edə bilərsiniz.'); }
    }
  };
  async function testPages(items, title, head) {
    const PW = 1654, PH = 2339, M = 110, pages = []; let c, x, y;
    const np = () => { c = document.createElement('canvas'); c.width = PW; c.height = PH; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); pages.push(c); y = M; };
    np();
    x.fillStyle = '#111'; x.font = '800 54px Manrope, Arial'; x.textAlign = 'center'; x.fillText(title || 'Sınaq', PW / 2, y + 50); y += 90;
    if (head) { x.font = '600 32px Manrope, Arial'; x.textAlign = 'left'; x.fillText('Ad, soyad: ____________________________   Sinif: ______   Tarix: __________', M, y + 30); y += 80; }
    x.strokeStyle = '#999'; x.lineWidth = 2; x.beginPath(); x.moveTo(M, y); x.lineTo(PW - M, y); x.stroke(); y += 40;
    let n = 1;
    for (const it of items) {
      const img = await U.loadImg(URL.createObjectURL(it.blob)); const maxW = PW - 2 * M - 70; let w = Math.min(maxW, img.width), h = img.height * w / img.width;
      if (h > PH - 2 * M - 60) { h = PH - 2 * M - 60; w = img.width * h / img.height; }
      if (y + h > PH - M - 40) np();
      x.fillStyle = '#111'; x.font = '800 36px Manrope, Arial'; x.textAlign = 'left'; x.fillText(n + '.', M, y + 36);
      x.drawImage(img, M + 70, y, w, h); y += h + 46; n++;
    }
    pages.forEach((p, i) => { const q = p.getContext('2d'); q.fillStyle = '#777'; q.font = '600 26px Manrope, Arial'; q.textAlign = 'center'; q.fillText(`${i + 1} / ${pages.length}`, PW / 2, PH - 50); });
    return pages;
  }
  /* avtomatik bölmə */
  const SPLIT = {
    async open(o) {
      const e = A.getImg(o.img); if (!e) return;
      const c = document.createElement('canvas'); c.width = e.w; c.height = e.h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(e.img, 0, 0);
      let k = 2.2, parts = this.cut(c, k), keep = parts.map(() => true);
      const html = () => `<h3>Testləri avtomatik ayır</h3><p>Proqram sualların arasındakı boşluqlara görə şəkli hissələrə böldü. Lazım olmayan hissələrin işarəsini götürün.</p>
        ${'' }<label class="rng">Həssaslıq <input type="range" id="spK" min="1.2" max="5" step="0.1" value="${k}"></label>
        <div class="grid" style="grid-template-columns:1fr;max-height:50vh;overflow:auto">${parts.map((p, i) => `<label class="bank-item ${keep[i] ? 'on' : ''}" data-sp="${i}" style="display:block"><img src="${p.toDataURL('image/png')}" alt=""><span class="n">${i + 1}</span></label>`).join('')}</div>
        <div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn pri" id="spOk">${keep.filter(Boolean).length} hissəni test bankına at</button></div>`;
      const mount = (m, close) => {
        m.querySelector('#spK').onchange = ev => { k = +ev.target.value; parts = this.cut(c, k); keep = parts.map(() => true); m.innerHTML = html(); mount(m, close); };
        m.querySelectorAll('[data-sp]').forEach(l => l.onclick = ev => { ev.preventDefault(); const i = +l.dataset.sp; keep[i] = !keep[i]; l.classList.toggle('on', keep[i]); m.querySelector('#spOk').textContent = `${keep.filter(Boolean).length} hissəni test bankına at`; });
        m.querySelector('#spOk').onclick = async () => { for (let i = 0; i < parts.length; i++) if (keep[i]) await BANK.add(parts[i]); close(true); toast('Suallar test bankına əlavə olundu'); };
        m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => close(null));
      };
      modal(html(), mount);
    },
    cut(src, k) {
      const sc = Math.min(1, 1200 / src.width), w = Math.round(src.width * sc), h = Math.round(src.height * sc);
      const t = document.createElement('canvas'); t.width = w; t.height = h; const tx = t.getContext('2d'); tx.drawImage(src, 0, 0, w, h);
      const d = tx.getImageData(0, 0, w, h).data, ink = new Array(h).fill(0);
      for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 170) n++; } ink[y] = n > Math.max(1, w * 0.002) ? 1 : 0; }
      const segs = []; let s = -1; for (let y = 0; y < h; y++) { if (ink[y] && s < 0) s = y; if (!ink[y] && s >= 0) { segs.push([s, y]); s = -1; } } if (s >= 0) segs.push([s, h]);
      if (!segs.length) return [src];
      const gaps = []; for (let i = 1; i < segs.length; i++) gaps.push(segs[i][0] - segs[i - 1][1]);
      const sorted = gaps.slice().sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 10, th = Math.max(8, med * k);
      const blocks = []; let cur = segs[0].slice();
      for (let i = 1; i < segs.length; i++) { if (gaps[i - 1] >= th) { blocks.push(cur); cur = segs[i].slice(); } else cur[1] = segs[i][1]; }
      blocks.push(cur);
      return blocks.filter(b => b[1] - b[0] > 6).map(([y0, y1]) => {
        let x0 = w, x1 = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 170) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
        const pad = 8, X0 = Math.max(0, (x0 - pad) / sc), Y0 = Math.max(0, (y0 - pad) / sc), X1 = Math.min(src.width, (x1 + pad) / sc), Y1 = Math.min(src.height, (y1 + pad) / sc);
        const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(X1 - X0)); o.height = Math.max(1, Math.round(Y1 - Y0)); o.getContext('2d').drawImage(src, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, o.width, o.height); return o;
      });
    }
  };

  /* ================= taymer ================= */
  const TIMER = (() => {
    const el = $('#timer'), face = $('#tmFace'); let mode = 'down', total = 300, left = 300, run = false, t0 = 0, base = 0, iv = 0, beeped = false;
    const fmtT = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(ss).padStart(2, '0'); };
    const cur = () => run ? base + (performance.now() - t0) / 1000 : base;
    const draw = () => { const v = mode === 'down' ? total - cur() : cur(); face.textContent = fmtT(v); const end = mode === 'down' && v <= 0; face.classList.toggle('end', end); if (end && run) { stop(); if (!beeped) { beeped = true; beep(); } } };
    function beep() { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.4, 0.8].forEach(d => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.25, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d + 0.35); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.36); }); } catch (e) { } }
    function start() { if (mode === 'down' && total - base <= 0) base = 0; run = true; beeped = false; t0 = performance.now(); clearInterval(iv); iv = setInterval(draw, 200); $('#tmStart').textContent = 'Dayandır'; draw(); }
    function stop() { if (run) base = cur(); run = false; clearInterval(iv); $('#tmStart').textContent = 'Başla'; }
    function setRow() {
      $('#tmSet').innerHTML = mode === 'down' ? [5, 10, 20].map(v => `<button class="chip" data-tv="${v}">${v} dəq</button>`).join('') +
        `<span class="tm-man"><button class="chip" data-tstep="-1" aria-label="1 dəqiqə azalt">−</button><input type="number" id="tmMin" min="1" max="600" value="${Math.max(1, Math.round(total / 60))}" aria-label="Dəqiqə"><span>dəq</span><button class="chip" data-tstep="1" aria-label="1 dəqiqə artır">+</button></span>` : '';
    }
    const setMin = m => { m = U.clamp(Math.round(m) || 1, 1, 600); stop(); total = m * 60; base = 0; face.classList.remove('end'); const i = $('#tmMin'); if (i) i.value = m; draw(); };
    $('#tmSet').onclick = e => { const b = e.target.closest('[data-tv],[data-tstep]'); if (!b) return; if (b.dataset.tv) setMin(+b.dataset.tv); else setMin(Math.round(total / 60) + +b.dataset.tstep); };
    $('#tmSet').onchange = e => { if (e.target.id === 'tmMin') setMin(+e.target.value); };
    $('#tmSet').addEventListener('keydown', e => e.stopPropagation());
    $('#tmStart').onclick = () => run ? stop() : start();
    $('#tmReset').onclick = () => { stop(); base = 0; face.classList.remove('end'); draw(); };
    $('#tmMode').onclick = () => { stop(); base = 0; mode = mode === 'down' ? 'up' : 'down'; $('#tmMode').textContent = mode === 'down' ? 'Saniyəölçən' : 'Geri sayım'; setRow(); draw(); };
    $('#tmClose').onclick = () => { el.classList.add('hidden'); };
    // sürüşdürmə
    let drag = null;
    const dragStart = e => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; el.setPointerCapture(e.pointerId); };
    el.addEventListener('pointerdown', dragStart);
    el.addEventListener('pointermove', e => { if (!drag) return; el.style.left = U.clamp(e.clientX - drag.dx, 0, innerWidth - el.offsetWidth) + 'px'; el.style.top = U.clamp(e.clientY - drag.dy, 0, innerHeight - el.offsetHeight) + 'px'; el.style.right = 'auto'; });
    el.addEventListener('pointerup', () => drag = null);
    setRow(); draw();
    return { show: () => { el.classList.toggle('hidden'); } };
  })();

  /* ================= səhifələr ================= */
  function renderPages() {
    const pc = $('#pgCount'); if (pc) pc.textContent = `${ST.cur + 1} / ${ST.pages.length}`;
    $('#pgList').innerHTML = ST.pages.map((p, i) => `<button class="pg ${i === ST.cur ? 'on' : ''}" data-pg="${i}" style="${p._thumb ? `background-image:url(${p._thumb})` : ''}" aria-label="Səhifə ${i + 1}"><span>${i + 1}</span></button>`).join('');
    const on = $('#pgList .pg.on'); on && on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  A.onThumb = i => {
    const p = ST.pages[i]; if (!p) return; const c = document.createElement('canvas'); c.width = 128; c.height = 84;
    const vr = A.viewRect(); const r = i === ST.cur ? vr : (A.contentBounds(p) || vr); const sc = Math.min(128 / r.w, 84 / r.h);
    A.drawScene(c.getContext('2d'), p, { x: r.x + r.w / 2 - 64 / sc, y: r.y + r.h / 2 - 42 / sc, w: 128 / sc, h: 84 / sc }, sc, {});
    p._thumb = c.toDataURL('image/jpeg', 0.7); const b = $(`#pgList [data-pg="${i}"]`); if (b) b.style.backgroundImage = `url(${p._thumb})`;
  };
  function goPage(i) { if (editing) editing.finish(); sqKey = ''; ST.cur = U.clamp(i, 0, ST.pages.length - 1); SEL.clear(); onSel(); A.baseline(); renderPages(); zoomLbl(); if ($('#subbar').dataset.mode === 'bg') sub('bg'); A.render(); A.changed(); }
  A.goPage = goPage;
  // bütün səhifələri bir dəfəyə silmək
  function clearAllPages() {
    const n = ST.pages.length;
    modal(`<h3>Bütün səhifələr silinsin?</h3><p>${n} səhifə lövhədən silinəcək və təmiz yeni dərs başlayacaq. İndiki dərs yazıları ilə birlikdə <b>Arxivdə</b> qalır, istədiyiniz vaxt oradan aça bilərsiniz.</p>
      <div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn dan" data-clr>Hamısını sil</button></div>`, (m, close) => {
      m.querySelector('[data-clr]').onclick = async () => {
        close(null); if (editing) editing.finish();
        await A.newLesson(); afterLessonSwitch(); toast('Səhifələr təmizləndi. Əvvəlki dərs Arxivdədir');
      };
    });
  }
  $('#pgClear').onclick = clearAllPages;
  // kiçik səhifə göstəricisi: «3 / 10» və oxlar; rəqəmə basanda bütün səhifələr açılır
  const pagesEl = $('#pages'); let pgHide = 0;
  const pagesOpen = on => { clearTimeout(pgHide); pagesEl.classList.toggle('open', on); if (on) renderPages(); };
  $('#pgCount').onclick = () => pagesOpen(!pagesEl.classList.contains('open'));
  pagesEl.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pagesOpen(true); });
  pagesEl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { clearTimeout(pgHide); pgHide = setTimeout(() => pagesOpen(false), 500); } });
  document.addEventListener('pointerdown', e => { if (pagesEl.classList.contains('open') && !e.target.closest('#pages') && !e.target.closest('#modal')) pagesOpen(false); }, true);
  let pgPress = 0;
  $('#pgList').addEventListener('pointerdown', e => { const b = e.target.closest('[data-pg]'); if (!b) return; clearTimeout(pgPress); pgPress = setTimeout(() => { pgPress = -1; pageMenu(+b.dataset.pg); }, 600); });
  $('#pgList').addEventListener('pointerup', e => { const b = e.target.closest('[data-pg]'); if (pgPress === -1) { pgPress = 0; return; } clearTimeout(pgPress); if (b) { goPage(+b.dataset.pg); if (e.pointerType !== 'mouse') pagesOpen(false); } });
  $('#pgList').addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('[data-pg]'); if (b) { clearTimeout(pgPress); pgPress = -1; pageMenu(+b.dataset.pg); } });
  $('#pgAdd').onclick = () => { const pg = A.newPage(); pg.bg = JSON.parse(JSON.stringify(A.page().bg)); pg.bg.image = null; ST.pages.splice(ST.cur + 1, 0, pg); goPage(ST.cur + 1); };
  $('#pgPrev').onclick = () => goPage(ST.cur - 1); $('#pgNext').onclick = () => { if (ST.cur === ST.pages.length - 1) $('#pgAdd').click(); else goPage(ST.cur + 1); };
  function pageMenu(i) {
    modal(`<h3>Səhifə ${i + 1}</h3><div class="acts" style="justify-content:flex-start"><button class="btn" data-pm="dup">Təkrarla</button><button class="btn" data-pm="left">Sola köçür</button><button class="btn" data-pm="right">Sağa köçür</button><button class="btn dan" data-pm="del">Səhifəni sil</button><button class="btn" data-close="0">Bağla</button></div>`, (m, close) => {
      m.querySelectorAll('[data-pm]').forEach(b => b.onclick = async () => {
        const k = b.dataset.pm; close(null);
        if (k === 'dup') { const src = ST.pages[i]; const cp = Object.assign(A.newPage(), JSON.parse(JSON.stringify({ bg: src.bg, cam: src.cam, objs: src.objs }))); cp.objs.forEach(o => o.id = U.uid()); ST.pages.splice(i + 1, 0, cp); goPage(i + 1); }
        if (k === 'left' && i > 0) { const [p] = ST.pages.splice(i, 1); ST.pages.splice(i - 1, 0, p); goPage(i - 1); }
        if (k === 'right' && i < ST.pages.length - 1) { const [p] = ST.pages.splice(i, 1); ST.pages.splice(i + 1, 0, p); goPage(i + 1); }
        if (k === 'del') { if (ST.pages.length === 1) { A.page().objs = []; A.commit(); return; } if (await confirmBox(`Səhifə ${i + 1} silinsin?`, 'Bu səhifədəki hər şey silinəcək.', 'Sil', true)) { ST.pages.splice(i, 1); goPage(Math.min(i, ST.pages.length - 1)); } }
      });
    });
  }
  function fitContent() { const p = A.page(), b = A.contentBounds(p); if (!b) return; const v = A.view(); const z = Math.min((v.w - 80) / b.w, (v.h - 160) / b.h, 2); p.cam.z = z; p.cam.x = b.x + b.w / 2 - v.w / 2 / z; p.cam.y = b.y + b.h / 2 - v.h / 2 / z; zoomLbl(); A.changed(); }

  /* ================= fayl açma ================= */
  $('#fileIn').onchange = async () => { const fs = [...$('#fileIn').files]; $('#fileIn').value = ''; for (const f of fs) await importFile(f); };
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', async e => { e.preventDefault(); for (const f of [...(e.dataTransfer.files || [])]) await importFile(f); });
  window.addEventListener('paste', async e => { if (editing || /input|textarea/i.test((document.activeElement || {}).tagName || '')) return; const items = [...(e.clipboardData && e.clipboardData.items || [])]; for (const it of items) if (it.type.startsWith('image/')) { e.preventDefault(); await insertImageBlob(it.getAsFile()); } });
  async function importFile(f) {
    const n = f.name.toLowerCase();
    if (!n.endsWith('.json') && LIC.locked('open')) { lockedDialog('open'); return; }
    try {
      if (!n.endsWith('.json')) A.suggestTitle(f.name);
      if (n.endsWith('.pdf') || f.type === 'application/pdf') await importPdf(f);
      else if (n.endsWith('.docx')) await importDocx(f);
      else if (n.endsWith('.json')) await openLesson(f);
      else if (f.type.startsWith('image/')) await insertImageBlob(f);
      else if (n.endsWith('.doc')) toast('Köhnə .doc formatını aça bilmirəm. Faylı Word-də .docx və ya PDF kimi saxlayıb yenidən açın.', 5000);
      else toast('Bu fayl növü dəstəklənmir: ' + f.name, 4000);
    } catch (e) { console.error(e); toast('Fayl açılmadı: ' + (e.message || e), 5000); }
  }
  async function placeImages(canvases, mode, doc) {
    const vr = A.viewRect(); const W0 = Math.min(vr.w * 0.86, 1000); let y = vr.y + 30; const ids = [];
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i]; const id = await A.storeImage(await U.canvasBlob(c, 'image/png'));
      const h = W0 * c.height / c.width, o = { id: U.uid(), type: 'image', x: vr.x + (vr.w - W0) / 2, y, w: W0, h, img: id, border: true, pdf: doc ? { doc, page: i + 1 } : undefined };
      if (mode === 'pages') { const pg = i === 0 && !A.page().objs.length ? A.page() : (() => { const p = A.newPage(); p.bg = JSON.parse(JSON.stringify(A.page().bg)); ST.pages.splice(ST.cur + 1 + ids.length - (A.page().objs.length ? 0 : 1), 0, p); return p; })(); o.y = 30; o.x = 40; pg.objs.push(o); pg.cam = { x: 0, y: 0, z: Math.min((A.view().w - 40) / (W0 + 80), 1.4) }; pg._last = JSON.stringify(pg.objs); ids.push(pg); }
      else { A.page().objs.push(o); y += h + 30; ids.push(o); }
    }
    if (mode === 'pages') { renderPages(); goPage(ST.pages.indexOf(ids[0])); } else { A.commit(); }
    A.changed();
  }
  // PDF: soruşmadan açılır və adi sənəd kimi bu səhifədə alt-alta düzülür: yuxarı-aşağı sürüşdürəndə digər səhifələrə keçilir.
  // Birinci səhifə dərhal görünür, qalanları arxada bir-bir əlavə olunur, ona görə proqram donmur.
  const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 120 }) : setTimeout(r, 16)));
  let pdfBusy = false;
  async function importPdf(f) {
    if (!window.pdfjsLib) throw new Error('PDF oxuyucu yüklənmədi');
    if (pdfBusy) { toast('Əvvəlki PDF hələ açılır, bir az gözləyin', 3000); return; }
    pdfBusy = true;
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
      const buf = await f.arrayBuffer(); const docId = 'pdf' + U.uid();
      U.dbPut('blobs', docId, new Blob([buf], { type: 'application/pdf' })).catch(e => console.warn(e));
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise; A.registerPdf(docId, doc);
      const N = doc.numPages, target = A.page();
      const vr = A.viewRect(); const W0 = Math.min(vr.w * 0.86, 1000); const x0 = vr.x + (vr.w - W0) / 2;
      const px = Math.max(1200, Math.min(2400, W0 * target.cam.z * (window.devicePixelRatio || 1) * 1.1));
      let y = vr.y + 30;
      for (let i = 1; i <= N; i++) {
        const pg = await doc.getPage(i); const v1 = pg.getViewport({ scale: 1 });
        const vp = pg.getViewport({ scale: Math.min(px / v1.width, 4) });
        const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: x, viewport: vp }).promise;
        const id = await A.storeImage(await U.canvasBlob(c, 'image/jpeg', 0.92));
        const h = W0 * c.height / c.width; c.width = 0; c.height = 0; pg.cleanup && pg.cleanup();
        target.objs.push({ id: U.uid(), type: 'image', x: x0, y, w: W0, h, img: id, border: true, pdf: { doc: docId, page: i } });
        y += h + 24;
        A.render();
        if (i === 1 && N > 1) toast(`PDF açıldı. Qalan ${N - 1} səhifə aşağıda əlavə olunur…`, 2500);
        await idle();
      }
      if (A.page() === target) A.commit(); A.changed();
      toast(N > 1 ? `${N} səhifə alt-alta açıldı. Yuxarı-aşağı sürüşdürün.` : 'PDF açıldı. Böyütdükcə keyfiyyət itmir.', 3500);
    } finally { pdfBusy = false; }
  }
  async function importDocx(f) {
    toast('Word faylı açılır…', 8000);
    if (!window.mammoth) await U.loadScript('lib/mammoth.browser.min.js');
    if (!window.html2canvas) await U.loadScript('lib/html2canvas.min.js');
    const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
    const box = U.el('div'); box.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;padding:56px 64px;background:#fff;color:#000;font:16px/1.5 "Times New Roman",serif;box-sizing:border-box';
    const tpl = document.createElement('template'); tpl.innerHTML = r.value; tpl.content.querySelectorAll('script,iframe,object,embed,link,style').forEach(x => x.remove()); tpl.content.querySelectorAll('*').forEach(x => [...x.attributes].forEach(a => { if (/^on/i.test(a.name)) x.removeAttribute(a.name); }));
    box.appendChild(tpl.content); box.querySelectorAll('img').forEach(i => i.style.maxWidth = '100%'); box.querySelectorAll('table').forEach(t => { t.style.borderCollapse = 'collapse'; t.querySelectorAll('td,th').forEach(td => td.style.border = '1px solid #999'); });
    document.body.appendChild(box);
    try {
      const big = await html2canvas(box, { scale: 2.5, backgroundColor: '#ffffff', logging: false });
      const pageH = Math.round(1123 * 2.5), out = [];
      for (let y = 0; y < big.height; y += pageH) { const h = Math.min(pageH, big.height - y); const c = document.createElement('canvas'); c.width = big.width; c.height = h; c.getContext('2d').drawImage(big, 0, y, big.width, h, 0, 0, big.width, h); out.push(c); }
      const mode = 'stack';
      await placeImages(out, mode); toast('Word faylı açıldı');
    } finally { box.remove(); }
  }

  /* ================= saxlama və göndərmə ================= */
  const safeName = s => (s || 'ders').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'ders';
  async function saveFile(name, data) {
    if (DL) { try { await DL.save({ filename: name, data }); toast('Fayl saxlandı: ' + name); return true; } catch (e) { if (e && e.code === 'declined') { toast('Saxlama ləğv edildi'); return false; } if (e && e.code === 'host_unavailable') { toast('Bu tətbiq faylı saxlaya bilmir. Proqramı brauzerdə və ya kompüterdə açın.', 5000); return false; } console.warn(e); } }
    // ehtiyat yol: şəkli göstər
    if (data instanceof Blob && data.type.startsWith('image/')) { const url = URL.createObjectURL(data); modal(`<h3>Şəkil hazırdır</h3><p>Bu görünüşdə faylı birbaşa saxlaya bilmirəm. Şəklin üzərinə uzun basıb və ya sağ düymə ilə «Şəkli saxla» seçin.</p><img src="${url}" style="max-width:100%;border:1px solid #ddd;border-radius:8px" alt=""><div class="acts"><button class="btn pri" data-close="0">Bağla</button></div>`); return false; }
    toast('Bu görünüşdə faylı saxlaya bilmirəm. Proqramı Claude tətbiqində və ya brauzerdə açın.', 5000); return false;
  }
  async function pageCanvas(p, area, maxSide) {
    const r0 = area === 'view' && p === A.page() ? A.viewRect() : (A.contentBounds(p) || A.viewRect());
    const pad = area === 'view' ? 0 : 40, r = { x: r0.x - pad, y: r0.y - pad, w: r0.w + pad * 2, h: r0.h + pad * 2 };
    const sc = Math.min(maxSide / Math.max(r.w, r.h), 4); const c = document.createElement('canvas'); c.width = Math.round(r.w * sc); c.height = Math.round(r.h * sc);
    A.drawScene(c.getContext('2d'), p, r, sc, {}); return c;
  }
  function sendDialog() {
    modal(`<h3>Dərsi saxla və göndər</h3><p>Ekranda izah etdiyiniz hər şeyi fayl kimi yükləyin, sonra WhatsApp və ya e-poçtla şagirdlərə göndərin. Dərsdə olmayan şagirdə də sonradan göndərə bilərsiniz.</p>
      <label class="rng"><input type="radio" name="ar" value="all" checked> Səhifədəki bütün məzmun</label><label class="rng"><input type="radio" name="ar" value="view"> Yalnız ekranda görünən hissə</label>
      <div class="acts" style="justify-content:flex-start"><button class="btn pri" data-ex="pdf">Bütün səhifələr: PDF</button><button class="btn" data-ex="png">Bu səhifə: şəkil (PNG)</button><button class="btn" data-ex="pngall">Hər səhifə ayrıca şəkil</button><button class="btn" data-ex="json">Dərs faylı (sonra açmaq üçün)</button></div>
      <p class="cap">Faylı yüklədikdən sonra göndərmək üçün: <a href="https://web.whatsapp.com" target="_blank" rel="noopener">WhatsApp Web</a> və ya <a href="https://mail.google.com" target="_blank" rel="noopener">Gmail</a> açın və faylı əlavə edin. Telefonda WhatsApp-da faylı «Sənəd» kimi göndərin.</p>
      <div class="acts"><button class="btn" data-close="0">Bağla</button></div>`, (m, close) => {
      m.querySelectorAll('[data-ex]').forEach(b => b.onclick = async () => {
        const area = m.querySelector('input[name=ar]:checked').value, k = b.dataset.ex; b.disabled = true; const old = b.textContent; b.textContent = 'Hazırlanır…';
        try {
          if (k === 'png') { const c = await pageCanvas(A.page(), area, 3000); await saveFile(`ders-sehife-${ST.cur + 1}.png`, await U.canvasBlob(c)); }
          if (k === 'pngall') { for (let i = 0; i < ST.pages.length; i++) { const c = await pageCanvas(ST.pages[i], area, 2600); const ok = await saveFile(`ders-sehife-${i + 1}.png`, await U.canvasBlob(c)); if (!ok) break; await new Promise(r => setTimeout(r, 400)); } }
          if (k === 'pdf') { const { jsPDF } = window.jspdf; let doc = null; for (const p of ST.pages) { const c = await pageCanvas(p, area, 2400); const w = c.width, h = c.height, o = w > h ? 'l' : 'p'; if (!doc) doc = new jsPDF({ orientation: o, unit: 'px', format: [w, h], hotfixes: ['px_scaling'] }); else doc.addPage([w, h], o); doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h); } await saveFile('ders.pdf', doc.output('blob')); }
          if (k === 'json') await saveFile('ders-lovhesi.json', await lessonJson());
        } catch (e) { console.error(e); toast('Alınmadı: ' + (e.message || e), 5000); }
        b.disabled = false; b.textContent = old;
      });
    });
  }
  async function lessonJson() {
    await A.save(true); const d = await A.lessonData(A.lesson.id); const ids = new Set(); const scan = o => { if (o.img) ids.add(o.img); if (o.photo) ids.add(o.photo); if (o.pdf) ids.add(o.pdf.doc); };
    d.pages.forEach(p => { p.objs.forEach(scan); if (p.bg.image) ids.add(p.bg.image); });
    const blobs = {}; for (const id of ids) { const b = await U.dbGet('blobs', id); if (b) blobs[id] = await U.blobToDataURL(b); }
    return JSON.stringify({ app: 'ders-lovhesi', v: 1, lesson: d, blobs });
  }
  async function openLesson(f) {
    const j = JSON.parse(await f.text()); if (j.app !== 'ders-lovhesi') throw new Error('Bu dərs lövhəsi faylı deyil');
    for (const id in j.blobs) await U.dbPut('blobs', id, await U.dataURLToBlob(j.blobs[id]));
    const d = j.lesson; d.id = 'L' + U.uid(); if (!d.title || d.auto !== false) d.title = f.name.replace(/\.json$/i, ''); d.auto = false;
    await U.dbPut('kv', 'L:' + d.id, d); await A.openLesson(d.id); await A.save(true);
    afterLessonSwitch(); toast('Dərs açıldı və arxivə əlavə olundu');
  }
  function afterLessonSwitch() {
    SEL.clear(); onSel(); A.magicClear && A.magicClear(); A.baseline && A.baseline();
    renderPages(); goPage(ST.cur); zoomLbl();
    ST.pages.forEach((p, i) => setTimeout(() => A.onThumb(i), 200 + i * 60));
  }

  /* ================= arxiv: keçilən bütün dərslər ================= */
  const fmtDate = t => { const d = new Date(t || Date.now()), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  async function archiveDialog() {
    if (editing) editing.finish();
    await A.save(true);
    let q = '';
    const list = await A.archiveList();
    const card = m => `<div class="arc ${m.id === A.lesson.id ? 'cur' : ''}" data-open="${U.esc(m.id)}" tabindex="0">
        <div class="th">${m.thumb ? `<img src="${m.thumb}" alt="">` : '<span>Boş</span>'}${m.id === A.lesson.id ? '<b class="now">Açıqdır</b>' : ''}</div>
        <div class="ti" title="${U.esc(m.title || '')}">${U.esc(m.title || 'Adsız dərs')}</div>
        <div class="me">${fmtDate(m.updated)} · ${m.pages || 1} səh.</div>
        <div class="ops"><button class="btn" data-ren="${U.esc(m.id)}" title="Adını dəyiş">Ad</button><button class="btn dan" data-del="${U.esc(m.id)}" title="Sil">Sil</button></div>
      </div>`;
    const grid = () => { const k = q.toLowerCase(); const items = list.filter(m => !k || (m.title || '').toLowerCase().includes(k)); return items.length ? items.map(card).join('') : `<p class="empty">${list.length ? 'Belə adda dərs tapılmadı.' : 'Arxiv hələ boşdur. Lövhədə yazdığınız, açdığınız PDF, Word və şəkillər avtomatik burada saxlanacaq.'}</p>`; };
    modal(`<div class="arch"><div class="arch-h"><h3>Arxiv</h3><span class="cap">${list.length} dərs</span><input type="search" placeholder="Dərsi axtar" data-q><button class="btn pri" data-new>+ Yeni dərs</button><button class="btn" data-close="0">Bağla</button></div>
      <p class="cap">Hər dərs açdığınız fayllar və üzərindəki yazılarla birlikdə avtomatik saxlanır. Açmaq üçün dərsə toxunun.</p>
      <div class="arch-g">${grid()}</div></div>`, (m, close) => {
      const g = m.querySelector('.arch-g');
      m.querySelector('[data-q]').addEventListener('input', e => { q = e.target.value; g.innerHTML = grid(); });
      m.querySelector('[data-q]').addEventListener('keydown', e => e.stopPropagation());
      m.querySelector('[data-new]').onclick = async () => { close(null); await A.newLesson(); afterLessonSwitch(); toast('Yeni dərs başladı. Əvvəlki dərs arxivdədir'); };
      g.addEventListener('click', async e => {
        const ren = e.target.closest('[data-ren]'), del = e.target.closest('[data-del]'), op = e.target.closest('[data-open]');
        if (ren) {
          e.stopPropagation(); const id = ren.dataset.ren; const it = list.find(x => x.id === id);
          close(null);
          const name = await modal(`<h3>Dərsin adı</h3><input class="inp" data-nm value="${U.esc(it ? it.title : '')}" maxlength="80" style="height:40px;padding:0 10px;border:1px solid var(--line);border-radius:10px;font:inherit"><div class="acts"><button class="btn" data-close="0">Ləğv et</button><button class="btn pri" data-ok>Saxla</button></div>`, (mm, cl) => {
            const inp = mm.querySelector('[data-nm]'); inp.focus(); inp.select(); inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') cl(inp.value); });
            mm.querySelector('[data-ok]').onclick = () => cl(inp.value);
          });
          if (name) { await A.renameLesson(id, name); toast('Ad dəyişdi'); }
          archiveDialog(); return;
        }
        if (del) {
          e.stopPropagation(); const id = del.dataset.del; const it = list.find(x => x.id === id);
          close(null);
          if (await confirmBox('Dərs silinsin?', `«${it ? it.title : ''}» dərsi və üzərindəki bütün yazılar arxivdən silinəcək. Bunu geri qaytarmaq olmur.`, 'Sil', true)) {
            const wasCur = id === A.lesson.id; await A.deleteLesson(id);
            if (wasCur) { await A.newLesson(true); afterLessonSwitch(); }
            toast('Dərs silindi');
          }
          archiveDialog(); return;
        }
        if (op) {
          const id = op.dataset.open; close(null);
          if (id === A.lesson.id) return;
          toast('Dərs açılır…', 1500);
          if (await A.openLesson(id)) { afterLessonSwitch(); toast('«' + A.lesson.title + '» açıldı'); } else toast('Dərs tapılmadı', 3000);
        }
      });
    });
  }

  /* ================= menyu ================= */
  async function menuDialog() {
    let inst = ''; try { const st = DESK && DESK.install ? await DESK.install.state() : 'unavailable'; if (st === 'available') inst = '<button class="btn pri" data-mn="install">Windows proqramı kimi quraşdır</button>'; else if (st === 'installed' && DESK.install.open && !DESK.window) inst = '<button class="btn" data-mn="openapp">Quraşdırılmış proqramı aç</button>'; } catch (e) { }
    const desk = DESK && DESK.window ? `<button class="btn" data-mn="transp">${A.transparentWindow ? 'Adi pəncərəyə qayıt' : 'Şəffaf rejim: ekranın üstündə yaz'}</button>` : '';
    modal(`<h3>Menyu</h3><p class="cap" style="margin-top:-6px">PenSync v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'}${typeof APP_DATE !== 'undefined' ? ' · ' + APP_DATE : ''}</p><div class="acts" style="justify-content:flex-start;flex-wrap:wrap">${inst}${desk}
      <button class="btn" data-mn="license">Sınaq müddəti</button><button class="btn" data-mn="barcolor">Panelin rəngi</button><button class="btn" data-mn="barorder">Düymələrin ilkin düzülüşü</button><button class="btn" data-mn="labels">${ST.ui.labels === false ? 'Düymə adlarını göstər' : 'Düymə adlarını gizlət'}</button><button class="btn" data-mn="barpos">Paneli yuxarı qaytar</button><button class="btn" data-mn="full">Tam ekran</button><button class="btn" data-mn="stylus">${ST.stylusOnly ? '✓ ' : ''}Yalnız stilusla yaz</button><button class="btn" data-mn="finger">${ST.fingerErase !== false ? '✓ ' : ''}Stilusla yaz, barmaqla poz</button><button class="btn" data-mn="pages">${ST.ui.pages === false ? 'Səhifə göstəricisini göstər' : 'Səhifə göstəricisini gizlət'}</button><button class="btn" data-mn="barbtns">Paneldəki düymələr</button><button class="btn" data-mn="fit">Məzmunu ekrana sığdır</button><button class="btn" data-mn="unlock">Kilidləri aç</button><button class="btn" data-mn="openlesson">Dərs faylını aç</button><button class="btn dan" data-mn="new">Yeni dərs</button><button class="btn" data-mn="keys">Qısayollar</button></div>
      <p class="cap">Hər dərs bu cihazda avtomatik saxlanır və Arxivdə görünür.</p><div class="acts"><button class="btn" data-close="0">Bağla</button></div>`, (m, close) => {
      m.querySelectorAll('[data-mn]').forEach(b => b.onclick = async () => {
        const k = b.dataset.mn;
        if (k === 'install') { try { const r = await DESK.install.request(); if (r === 'installed') toast('Quraşdırılır. Proqram ayrıca pəncərədə açılacaq.'); } catch (e) { toast('Quraşdırma alınmadı'); } close(null); }
        if (k === 'openapp') { try { await DESK.install.open(); } catch (e) { } close(null); }
        if (k === 'transp') { close(null); setTransparent(!A.transparentWindow); }
        if (k === 'license') { close(null); licenseDialog(); }
        if (k === 'barorder') { close(null); ACTS.resetbar(); toast('Düymələr ilkin yerinə qaytarıldı'); }
        if (k === 'labels') { close(null); ST.ui.labels = ST.ui.labels === false; layoutBar(); A.save(); }
        if (k === 'barcolor') { close(null); const c = await pickColor(ST.ui.color || '#ffffff', 'Panelin rəngi'); if (c) { ST.ui.color = c; layoutBar(); A.save(); } }
        if (k === 'barpos') { close(null); Object.assign(ST.ui, { dock: 'top', x: null, y: null, folded: false, mini: false }); setMini(false); }
        if (k === 'full') { close(null); try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch (e) { toast('Tam ekran bu görünüşdə açılmır'); } }
        if (k === 'finger') { ST.fingerErase = ST.fingerErase === false; A.save(); close(null); toast(ST.fingerErase ? 'Stilus yazır, barmaq pozur' : 'Barmaq da yazır'); }
        if (k === 'pages') { ST.ui.pages = ST.ui.pages === false; applyPagesVis(); A.save(); close(null); }
        if (k === 'barbtns') { close(null); barButtonsDialog(); }
        if (k === 'stylus') { ST.stylusOnly = !ST.stylusOnly; A.save(); close(null); toast(ST.stylusOnly ? 'Barmaq lövhəni sürüşdürəcək, stilus yazacaq' : 'Barmaqla da yazmaq olar'); }
        if (k === 'fit') { close(null); fitContent(); }
        if (k === 'unlock') { A.page().objs.forEach(o => delete o.locked); A.commit(); close(null); toast('Bu səhifədəki kilidlər açıldı'); }
        if (k === 'openlesson') { close(null); $('#fileIn').click(); }
        if (k === 'new') { close(null); if (await confirmBox('Yeni dərs başlayaq?', 'Bütün səhifələr silinəcək. Əvvəlcə «Saxla və göndər» ilə dərsi saxlaya bilərsiniz.', 'Yeni dərs', true)) { ST.pages = [A.newPage()]; ST.cur = 0; goPage(0); } }
        if (k === 'keys') modal(`<h3>Qısayollar</h3><p>V seç, H əl, P qələm, E pozan, S fiqurlar, T mətn, X qayçı, L lazer. Ctrl+Z geri, Ctrl+Y irəli, Delete sil, Ctrl+D təkrarla, Ctrl+V şəkli yapışdır. Boşluq düyməsini basıb saxlayaraq lövhəni sürüşdürün. Ctrl + təkər: böyüt və kiçilt.</p><div class="acts"><button class="btn pri" data-close="0">Bağla</button></div>`);
      });
    });
  }
  // Android: pəncərə şəffaf olur, arxadakı proqram görünür; qayçı arxadakı ekrandan kəsir
  const ANDROID_TR = () => !!(window.PSNative && window.PSNative.setTranslucent);
  async function androidTransparent(on) {
    try { await window.PSNative.setTranslucent(on); } catch (e) { toast('Şəffaf ekran açılmadı: ' + (e.message || e), 5000); return; }
    A.transparentWindow = on; SEL.clear(); A.setLayer(on); document.body.classList.toggle('transparent', on); document.documentElement.classList.toggle('transparent', on);
    $('#bTransp').classList.toggle('on', on); SEL.clear(); onSel(); A.render();
    if (on && !ST.ui.andTip) { ST.ui.andTip = 1; A.save(); modal(`<h3>Şəffaf ekran</h3><p>Arxada başqa proqramın (məsələn, PDF və ya şəkil) görünməsi üçün həmin proqramı açın, sonra «Son proqramlar» düyməsi ilə PenSync-ə qayıdın. Onun üstündə yazacaqsınız.</p><p>Bu ekranda qayçı arxadakı proqramdan kəsir. Android ilk dəfə ekranı çəkməyə icazə soruşacaq.</p><div class="acts"><button class="btn pri" data-close="0">Aydındır</button></div>`); }
    if (!on && window.PSNative.stopCapture) window.PSNative.stopCapture().catch(() => { });
  }
  async function setTransparent(on) {
    if ((!DESK || !DESK.window) && ANDROID_TR()) return androidTransparent(!!on);
    if (!DESK || !DESK.window) return;
    try {
      if (on) { await A.save(); toast('Şəffaf ekran açılır…'); await DESK.window.setOptions({ frame: false, transparent: true, alwaysOnTop: true, dragHeight: 0 }); }
      else { await setThrough(false); await A.save(); await DESK.window.setOptions({}); }
    } catch (e) { toast('Şəffaf ekran açılmadı: ' + (e.message || e), 6000); }
  }
  /* siçan arxadakı proqramlara keçsin (yalnız Windows proqramında) */
  let through = false, barHot = false;
  async function setThrough(on) {
    if (!DESK || !DESK.window || !A.transparentWindow) return; through = on; barHot = false;
    try { await DESK.window.setIgnoreMouseEvents(on, on ? { forward: true } : undefined); } catch (e) { through = false; toast('Bu kompüterdə alınmadı: ' + (e.message || e)); }
    $('#bTransp').classList.toggle('on', A.transparentWindow && !through); if (on) toast('Ox seçildi: siçan ekrandakı proqramlarla işləyir. Yazmaq üçün paneldə qələmi seçin', 4000);
  }
  A.setThrough = setThrough; A.isThrough = () => through;
  document.addEventListener('mousemove', e => {
    if (!through) return; const over = e.target && e.target.closest && e.target.closest('#topbar,#subbar,#pages,#timer,#modal,.drawer,#bubble,.rec-pill,.fly,#toast,#props,.cut-pop');
    if (over && !barHot) { barHot = true; DESK.window.setIgnoreMouseEvents(false).catch(() => { }); }
    else if (!over && barHot) { barHot = false; DESK.window.setIgnoreMouseEvents(true, { forward: true }).catch(() => { }); }
  });
  async function transparentDialog() {
    if ((!DESK || !DESK.window) && ANDROID_TR()) { setTransparent(!A.transparentWindow); return; }
    if (DESK && DESK.window) {
      setTransparent(!A.transparentWindow); return;
      modal(`<h3>Şəffaf ekran açıqdır</h3><p>Ekranda görünən hər şeyin üstündə yaza bilərsiniz. Arxadakı proqramla (məsələn, PDF və ya brauzerlə) işləmək üçün siçanı ora keçirin, sonra yenidən qələmi seçin.</p>
        <div class="acts" style="justify-content:flex-start"><button class="btn ${through ? '' : 'pri'}" data-tw="draw">Ekranın üstündə yaz</button><button class="btn ${through ? 'pri' : ''}" data-tw="through">Siçan arxadakı proqrama keçsin</button><button class="btn" data-tw="clear">Yazıları təmizlə</button><button class="btn dan" data-tw="off">Şəffaf ekrandan çıx</button></div><div class="acts"><button class="btn" data-close="0">Bağla</button></div>`, (m, close) => {
        m.querySelectorAll('[data-tw]').forEach(b => b.onclick = async () => { const k = b.dataset.tw; close(null); if (k === 'draw') { await setThrough(false); setTool('pen'); } if (k === 'through') setThrough(true); if (k === 'clear') { A.page().objs = []; A.commit(); } if (k === 'off') setTransparent(false); });
      });
      return;
    }
    let canInstall = false; try { canInstall = DESK && DESK.install && (await DESK.install.state()) === 'available'; } catch (e) { }
    const android = /android/i.test(navigator.userAgent);
    const nativeAndroid = document.documentElement.classList.contains('native-android');
    modal(`<h3>Şəffaf ekran</h3>${nativeAndroid ? '<p>Telefonda və planşetdə proqram başqa proqramların üstündə görünə bilmir. Ekran şəklini çəkib fon kimi qoyun, sonra üstündə yazın.</p><p>Masaüstünün üstündə birbaşa yazmaq PenSync-in Windows proqramında işləyir.</p>' : `<p>Brauzer səhifəsi arxadakı proqramları göstərə bilmir, ona görə burada şəffaf fon damalı görünür. Masaüstünün üstündə yazmaq üçün PenSync-in Windows proqramını quraşdırın və orada «Şəffaf» düyməsinə basın: masaüstü görünəcək, yalnız panel qalacaq.</p>${android ? '<p><b>Planşet və telefonda:</b> proqram başqa proqramların üstündə görünə bilmir. Ekran şəklini fon kimi qoyub üstündə yaza bilərsiniz.</p>' : '<p>Hələlik ekran şəklini fon kimi qoyub üstündə yaza bilərsiniz.</p>'}`}
      <div class="acts" style="justify-content:flex-start">${canInstall ? '<button class="btn pri" data-tq="install">Windows proqramı kimi quraşdır</button>' : ''}<button class="btn ${canInstall ? '' : 'pri'}" data-tq="shot">Ekran şəklini fon et</button><button class="btn" data-tq="chk">Şəffaf (damalı) fon</button></div><div class="acts"><button class="btn" data-close="0">Bağla</button></div>`, (m, close) => {
      m.querySelectorAll('[data-tq]').forEach(b => b.onclick = async () => {
        const k = b.dataset.tq; close(null);
        if (k === 'install') { try { const r = await DESK.install.request(); if (r === 'installed') toast('Quraşdırılır. Sonra proqramı açıb şəffaf ekran düyməsini basın.', 5000); } catch (e) { toast('Quraşdırma alınmadı'); } }
        if (k === 'shot') pickImage(async f => { const id = await A.storeImage(f); const bg = A.page().bg; bg.type = 'transparent'; bg.image = id; A.changed(); toast('Ekran şəkli fon oldu. Üstündə yaza bilərsiniz.'); });
        if (k === 'chk') { const bg = A.page().bg; bg.type = 'transparent'; bg.image = null; A.changed(); }
      });
    });
  }

  /* ================= klaviatura ================= */
  window.addEventListener('keydown', e => {
    if (editing || /input|textarea|select/i.test((document.activeElement || {}).tagName || '')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === ' ') { space = true; cv.style.cursor = 'grab'; e.preventDefault(); return; }
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); A.redo(); return; }
    if (mod && k === 'd') { e.preventDefault(); props.querySelector('[data-a=dup]') && props.querySelector('[data-a=dup]').click(); return; }
    if ((k === 'delete' || k === 'backspace') && SEL.size) { A.removeIds(new Set(SEL)); SEL.clear(); onSel(); A.commit(); return; }
    if (mod) return;
    const map = { v: 'select', h: 'hand', p: 'pen', e: 'eraser', s: 'shapes', t: 'text', x: 'scissors', l: 'laser' };
    if (map[k]) setTool(map[k]);
    if (k === 'escape') { SEL.clear(); onSel(); closePops(); A.render(); }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') { space = false; updateCursor(); } });

  /* ================= işə salma ================= */
  async function capabilities() {
    if (!window.claude || !window.claude.use) return;
    window.claude.use('downloads').then(d => { DL = d; }).catch(() => { });
    window.claude.use('desktop').then(async d => {
      DESK = d; if (!d || !d.window) return;
      try { d.app.dock.setIcon(LOGO_ICON).catch(() => { }); } catch (e) { }
      try { const o = await d.window.getOptions(); if (o.applied && o.applied.transparent) { A.transparentWindow = true; A.setLayer(true); SEL.clear(); onSel(); document.body.classList.add('transparent'); try { const ds = await d.screen.getAllDisplays(), wb = await d.window.getBounds(), cx = wb.x + wb.width / 2, cy = wb.y + wb.height / 2; const dp = ds.find(x => cx >= x.bounds.x && cx < x.bounds.x + x.bounds.width && cy >= x.bounds.y && cy < x.bounds.y + x.bounds.height) || ds[0]; if (dp) await d.window.setBounds(dp.bounds); } catch (e) { } const st = document.createElement('style'); st.textContent = '#topbar{-webkit-app-region:drag;app-region:drag}#topbar button,#subbar,#props,#pages,#timer,.drawer{-webkit-app-region:no-drag;app-region:no-drag}'; document.head.appendChild(st); A.render();
        $('#bTransp').classList.add('on'); d.globalShortcut && d.globalShortcut.register('Control+Shift+L', () => setThrough(!through)).then(okk => okk && toast('Ctrl+Shift+L: siçanı arxadakı proqramlara keçirib geri qaytarır', 5000)).catch(() => { }); } } catch (e) { }
    }).catch(() => { });
  }
  async function boot() {
    try { await A.load(); } catch (e) { console.warn(e); }
    try { await LIC.init(); } catch (e) { console.warn(e); }
    try { if (innerWidth < 600 && !localStorage.getItem('dl-ui')) { ST.ui.folded = true; localStorage.setItem('dl-ui', '1'); } } catch (e) { }
    applyOrder(); applyHidden(); applyPagesVis(); A.init(); layoutBar(); paintLocks(); setTool('pen'); A.renderBarSq(); if (ST.ui.mini) setMini(true);
    { const st = LIC.state(); if (st.phase === 'trial' && st.left <= 7) setTimeout(() => toast(`Pulsuz sınaq müddətinin bitməsinə ${st.left} gün qalıb`, 5000), 1500); } $('#bAuto').classList.toggle('on', ST.auto); renderPages(); zoomLbl(); A.render();
    ST.pages.forEach((p, i) => { if (i !== ST.cur) setTimeout(() => A.onThumb(i), 300 + i * 60); });
    setTimeout(() => A.onThumb(ST.cur), 200);
    capabilities();
    // versiya: pəncərənin adında görünür; yeniləmədən sonra ilk açılışda xəbər verir
    if (typeof APP_VERSION !== 'undefined') {
      document.title = 'PenSync ' + APP_VERSION;
      let was = null; try { was = localStorage.getItem('ps-version'); localStorage.setItem('ps-version', APP_VERSION); } catch (e) { }
      if (was && was !== APP_VERSION) setTimeout(() => toast('PenSync yeniləndi: v' + was + ' → v' + APP_VERSION, 5000), 1200);
    }
    REC.setup({ toast, modal, save: saveFile, board: () => cv, desktop: () => DESK, isTransparent: () => !!A.transparentWindow,
      onState: on => { const b = $('#bRec'); if (b) { b.classList.toggle('on', on); b.classList.toggle('recording', on); const sp = b.querySelector('span'); if (sp) sp.textContent = on ? 'Dayan' : 'Video'; } } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { PT.reset(); A.render(); });
    if (!localStorage.getItem('dl-welcome')) { try { localStorage.setItem('dl-welcome', '1'); } catch (e) { } setTimeout(() => toast('Xoş gəldiniz! Yuxarıdakı alətlərlə yazın, kitabxanadan fiqur və sxemlər əlavə edin.', 5000), 600); }
  }
  const origChanged = A.changed; A.changed = () => { origChanged(); renderBarSq(); };
  window.addEventListener('beforeunload', () => { A.save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.save(); });
  boot();
})();

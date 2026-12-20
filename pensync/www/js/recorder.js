/* PenSync: dərsi video kimi yazmaq (lövhə və ya bütün ekran + mikrofon səsi).
   Video hissə-hissə yazılır, ona görə uzun dərsdə də yaddaş dolmur və proqram donmur. */
var REC = (function () {
  const R = {};
  let H = null;            // ui.js-dən gələn köməkçilər
  let rec = null, chunks = [], sink = null, mime = '', ext = 'webm';
  let comp = null, cctx = null, raf = 0, streams = [], startAt = 0, pausedAt = 0, pausedTotal = 0, tick = 0;
  let pill = null, busy = false, finishing = false;

  const MIMES = [
    ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1,opus', 'mp4'],
    ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'],
    ['video/webm;codecs=vp8,opus', 'webm'],
    ['video/webm', 'webm'],
  ];
  function pickMime() {
    if (!window.MediaRecorder) return null;
    for (const [m, e] of MIMES) { try { if (MediaRecorder.isTypeSupported(m)) return [m, e]; } catch (err) { } }
    return ['', 'webm'];
  }
  R.supported = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  R.active = () => !!rec;
  R.setup = h => { H = h; };

  const pad = n => String(n).padStart(2, '0');
  const elapsed = () => { if (!rec) return 0; const now = pausedAt || performance.now(); return Math.max(0, now - startAt - pausedTotal); };
  const fmt = ms => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); };
  function fileName() { const d = new Date(); return `PenSync_ders_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}.${ext}`; }

  /* ---------- lövhəni (və taymeri) video kətanına köçürmək ---------- */
  function startComposite(board) {
    const r = board.getBoundingClientRect();
    let w = board.width || Math.round(r.width), h = board.height || Math.round(r.height);
    const k = Math.min(1, 1920 / Math.max(w, h));
    w = Math.max(2, Math.round(w * k / 2) * 2); h = Math.max(2, Math.round(h * k / 2) * 2);
    comp = document.createElement('canvas'); comp.width = w; comp.height = h;
    cctx = comp.getContext('2d', { alpha: false });
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const br = board.getBoundingClientRect(); const sx = w / (br.width || 1), sy = h / (br.height || 1);
      cctx.fillStyle = '#ffffff'; cctx.fillRect(0, 0, w, h);
      try { cctx.drawImage(board, 0, 0, w, h); } catch (e) { }
      const tm = document.getElementById('timer'), face = document.getElementById('tmFace');
      if (tm && face && !tm.classList.contains('hidden')) {
        const tr = tm.getBoundingClientRect(); const x = (tr.left - br.left) * sx, y = (tr.top - br.top) * sy, bw = tr.width * sx, bh = tr.height * sy;
        cctx.save(); cctx.globalAlpha = 0.92; cctx.fillStyle = '#ffffff'; cctx.strokeStyle = 'rgba(0,0,0,.15)'; cctx.lineWidth = 2;
        cctx.beginPath(); if (cctx.roundRect) cctx.roundRect(x, y, bw, bh, 12 * sx); else cctx.rect(x, y, bw, bh); cctx.fill(); cctx.stroke();
        cctx.globalAlpha = 1; cctx.fillStyle = '#111827'; cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
        cctx.font = `800 ${Math.round(Math.min(bh * 0.42, bw * 0.22))}px Manrope, system-ui, sans-serif`;
        cctx.fillText(face.textContent || '', x + bw / 2, y + bh / 2); cctx.restore();
      }
    };
    draw();
    return comp.captureStream(30);
  }

  async function getMic() {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { H.toast('Mikrofona icazə verilmədi: video səssiz yazılır', 4000); return null; }
  }

  /* ---------- düymə: başla / dayandır ---------- */
  R.toggle = () => { if (rec) R.stop(); else R.ask(); };

  R.ask = () => {
    if (!R.supported()) { H.toast('Bu cihaz video yazmağı dəstəkləmir', 4000); return; }
    const canScreen = !!(H.desktop() && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    const tr = H.isTransparent();
    H.modal(`<h3>Dərsi video kimi yaz</h3><p>Lövhədə yazdığınız, çəkdiyiniz və izah etdiyiniz hər şey səslə birgə yazılır. Bitəndə video avtomatik saxlanır, sonra şagirdlərə və ya sosial şəbəkələrə göndərə bilərsiniz.</p>
      ${canScreen ? `<label class="rng"><input type="radio" name="rsrc" value="board" ${tr ? '' : 'checked'}> Yalnız lövhə (panel görünmür)</label><label class="rng"><input type="radio" name="rsrc" value="screen" ${tr ? 'checked' : ''}> Bütün ekran (arxadakı proqramlarla birgə)</label>` : ''}
      <label class="rng"><input type="checkbox" data-mic checked> Mikrofon səsini yaz</label>
      <div class="acts"><button class="btn" data-close="0">Bağla</button><button class="btn pri" data-go>● Yazmağa başla</button></div>`, (m, close) => {
      m.querySelector('[data-go]').onclick = () => {
        const src = (m.querySelector('[name=rsrc]:checked') || {}).value || 'board';
        const mic = m.querySelector('[data-mic]').checked;
        close(null); R.start({ src, mic });
      };
    });
  };

  R.start = async ({ src, mic }) => {
    if (rec || busy) return;
    if (finishing) { H.toast('Əvvəlki video hələ saxlanır, bir az gözləyin', 3000); return; }
    busy = true;
    try {
      let video;
      if (src === 'screen') {
        try { video = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false }); }
        catch (e) { H.toast('Ekranı yazmaq alınmadı, yalnız lövhə yazılır', 4000); }
      }
      if (!video) video = startComposite(H.board());
      streams = [video];
      const tracks = [...video.getVideoTracks()];
      if (mic) { const a = await getMic(); if (a) { streams.push(a); tracks.push(...a.getAudioTracks()); } }
      const [m, e] = pickMime(); mime = m; ext = e;
      const opts = { videoBitsPerSecond: 5000000, audioBitsPerSecond: 128000 }; if (m) opts.mimeType = m;
      let r;
      try { r = new MediaRecorder(new MediaStream(tracks), opts); }
      catch (err) { r = new MediaRecorder(new MediaStream(tracks)); mime = r.mimeType || ''; ext = /mp4/.test(mime) ? 'mp4' : 'webm'; }
      sink = window.PSNative && window.PSNative.recSink ? await window.PSNative.recSink(ext) : null;
      chunks = [];
      let chain = Promise.resolve();
      r.ondataavailable = ev => {
        if (!ev.data || !ev.data.size) return;
        if (sink) { const b = ev.data; chain = chain.then(() => sink.append(b)).catch(err => console.warn(err)); }
        else chunks.push(ev.data);
      };
      r.onstop = async () => {
        await chain;
        const name = fileName();
        cleanup();
        try {
          if (sink) { const res = await sink.finish(name); if (res && res.ok) H.toast(res.where ? 'Video saxlandı: ' + res.where : 'Video saxlandı', 6000); else H.toast('Video saxlanmadı', 4000); }
          else await H.save(name, new Blob(chunks, { type: mime || 'video/webm' }));
        } catch (err) { console.warn(err); H.toast('Videonu saxlamaq alınmadı', 4000); }
        chunks = []; sink = null; finishing = false;
      };
      video.getVideoTracks().forEach(t => t.addEventListener('ended', () => { if (rec) R.stop(); }));
      await countdown();
      r.start(1000);
      rec = r; startAt = performance.now(); pausedAt = 0; pausedTotal = 0;
      showPill(); H.onState(true);
    } catch (err) {
      console.warn(err); cleanup(); H.toast('Video yazmağa başlamaq alınmadı: ' + (err.message || err), 5000);
    } finally { busy = false; }
  };

  R.pause = () => {
    if (!rec) return;
    if (rec.state === 'recording') { rec.pause(); pausedAt = performance.now(); }
    else if (rec.state === 'paused') { rec.resume(); pausedTotal += performance.now() - pausedAt; pausedAt = 0; }
    updatePill();
  };

  R.stop = () => {
    if (!rec) return;
    const r = rec; rec = null; finishing = true;
    H.onState(false); hidePill();
    H.toast('Video hazırlanır…', 3000);
    try { if (r.state !== 'inactive') r.stop(); else finishing = false; } catch (e) { finishing = false; cleanup(); }
  };

  function cleanup() {
    cancelAnimationFrame(raf); raf = 0; comp = null; cctx = null;
    streams.forEach(s => s.getTracks().forEach(t => { try { t.stop(); } catch (e) { } }));
    streams = []; rec = null; hidePill(); H && H.onState(false);
  }

  /* ---------- 3-2-1 və yazı göstəricisi ---------- */
  function countdown() {
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'rec-count'; document.body.appendChild(el);
      let n = 3; const step = () => { if (n === 0) { el.remove(); res(); return; } el.textContent = n; n--; setTimeout(step, 700); };
      step();
    });
  }
  function showPill() {
    pill = document.createElement('div'); pill.className = 'rec-pill panel';
    pill.innerHTML = '<span class="dot"></span><b class="t">00:00</b><button class="btn" data-p>Fasilə</button><button class="btn dan" data-s>Dayandır</button>';
    pill.querySelector('[data-p]').onclick = () => R.pause();
    pill.querySelector('[data-s]').onclick = () => R.stop();
    document.body.appendChild(pill);
    tick = setInterval(updatePill, 500); updatePill();
  }
  function updatePill() {
    if (!pill || !rec) return;
    pill.querySelector('.t').textContent = fmt(elapsed());
    const paused = rec.state === 'paused';
    pill.classList.toggle('paused', paused);
    pill.querySelector('[data-p]').textContent = paused ? 'Davam et' : 'Fasilə';
  }
  function hidePill() { clearInterval(tick); tick = 0; if (pill) { pill.remove(); pill = null; } }

  return R;
})();

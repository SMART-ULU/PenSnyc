// Qələm – platforma qatı: yaddaş, fayl saxlama, göndərmə (Windows / Android / iPhone / brauzer)
(() => {
  const cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), plug = native ? cap.Plugins : null;
  const desktop = window.qelemDesktop || null;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mobile = native || ios || /Android/.test(ua);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ---- Yaddaş: IndexedDB (localStorage 5 MB ilə məhduddur, PDF dərslər sığmır). Oxumaq üçün hamısı yaddaşda saxlanır.
  const mem = new Map(); let db = null;
  const ready = (async () => {
    try {
      db = await new Promise((ok, no) => { const r = indexedDB.open('qelem', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      await new Promise((ok, no) => { const c = db.transaction('kv').objectStore('kv').openCursor(); c.onsuccess = () => { const q = c.result; if (!q) return ok(); mem.set(q.key, q.value); q.continue(); }; c.onerror = () => no(c.error); });
    } catch (e) { db = null; }
    // Əvvəlki versiyanın localStorage-dəki dərsləri
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('qelem-') && !mem.has(k)) set(k, localStorage.getItem(k)); } } catch (e) {}
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
  })();
  function write(fn) { if (!db) return false; try { const t = db.transaction('kv', 'readwrite'); fn(t.objectStore('kv')); t.onabort = () => api.onStoreError && api.onStoreError(); return true; } catch (e) { return false; } }
  function set(k, v) { mem.set(k, v); if (write(s => s.put(v, k))) return true; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function del(k) { mem.delete(k); write(s => s.delete(k)); try { localStorage.removeItem(k); } catch (e) {} }

  // ---- Fayl saxlama. Böyük videolar üçün hissə-hissə yazılır.
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(blob); });
  async function writeNative(name, blob, directory) {
    const path = directory === 'DOCUMENTS' ? 'Qelem/' + name : name, step = 3 * 1024 * 1024;
    const first = await plug.Filesystem.writeFile({ path, directory, data: await b64(blob.slice(0, step)), recursive: true });
    for (let i = step; i < blob.size; i += step) await plug.Filesystem.appendFile({ path, directory, data: await b64(blob.slice(i, i + step)) });
    return first.uri;
  }
  const saved = new Map(); // Windows: ad → diskdəki yol
  // Qaytarır: harada saxlandığını izah edən mətn
  async function save(name, blob) {
    if (desktop) { const p = await desktop.save(name, await blob.arrayBuffer()); saved.set(name, p); return 'Endirilənlər qovluğunda saxlandı: ' + p.split('\\').pop(); }
    if (native) { await writeNative(name, blob, 'DOCUMENTS'); return 'Sənədlər (Documents) → Qelem qovluğunda saxlandı: ' + name; }
    if (ios) { if (await webShare(new File([blob], name, { type: blob.type }), name)) return ''; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return 'Endirilənlər qovluğunda saxlandı: ' + name;
  }
  async function webShare(file, title) {
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return true; } } catch (e) { if (e && e.name === 'AbortError') return true; }
    return false;
  }
  // Qaytarır: '' – göndərmə pəncərəsi açıldı; mətn – istifadəçiyə göstəriləcək izah
  async function share(file, title) {
    if (desktop) {
      let p = saved.get(file.name); if (!p) { await save(file.name, file); p = saved.get(file.name); }
      return await desktop.copyFile(p) ? 'Fayl kopyalandı. WhatsApp, Telegram və ya e-poçtda söhbəti açıb Ctrl+V basın.' : 'Fayl Endirilənlər qovluğundadır – onu söhbətə sürüşdürün.';
    }
    if (native) {
      const uri = await writeNative(file.name, file, 'CACHE');
      try { await plug.Share.share({ title, files: [uri] }); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
      return '';
    }
    if (await webShare(file, title)) return '';
    return await save(file.name, file) + '. Onu WhatsApp və ya e-poçtda “Fayl əlavə et” ilə göndərin.';
  }

  // ---- Proqram kimi quraşdırma (brauzerdə açılanda) və internetsiz işləmə
  let prompt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; api.onInstallable && api.onInstallable(); });
  if (!native && !desktop && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  const api = window.QP = {
    native, desktop: !!desktop, ios, mobile, standalone, ready, get: k => mem.has(k) ? mem.get(k) : null, set, del, save, share,
    canInstall: () => !native && !desktop && !standalone && (ios || !!prompt),
    async install() { if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return ''; } return 'iPhone: Safari-də aşağıdakı Paylaş (□↑) düyməsi → “Ana ekrana əlavə et” → Əlavə et.'; }
  };
})();

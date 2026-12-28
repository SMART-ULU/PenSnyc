// Dərs lövhəsi: Windows (Electron) və Android (Capacitor) proqramlarında
// faylı saxlamaq və şəffaf ekran üçün körpü. Brauzerdə heç nə etmir.
'use strict';
(() => {
  const toBytes = async data => {
    if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    return new TextEncoder().encode(String(data));
  };
  const toBase64 = bytes => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const declined = () => Object.assign(new Error('declined'), { code: 'declined' });

  // ---------------- Windows ----------------
  const N = window.dlNative;
  if (N) {
    document.documentElement.classList.add('native-desktop');
    // Şəffaf pəncərədə səhifənin fonu da şəffaf olsun ki, masaüstü görünsün
    N.getOptions().then(o => { if (o && o.applied && o.applied.transparent) document.documentElement.classList.add('transparent'); }).catch(() => { });
    // Şəffaf rejimdə panel bütün pəncərəni sürüşdürməsin, panel öz yerində hərəkət edir
    const st = document.createElement('style');
    st.textContent = '#topbar,#topbar *{-webkit-app-region:no-drag!important;app-region:no-drag!important}';
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
    // proqram bağlananda dərs saxlanır
    if (N.onFlush) N.onFlush(async () => { if (window.APP && window.APP.save) await window.APP.save(true); });
    const shortcuts = new Map();
    N.onShortcut(acc => { const f = shortcuts.get(acc); if (f) f(); });
    const desktop = {
      window: {
        getOptions: () => N.getOptions(),
        setOptions: o => N.setOptions(o || {}),
        setIgnoreMouseEvents: (on, o) => N.setIgnoreMouseEvents(!!on, o && o.forward ? { forward: true } : undefined),
        getBounds: () => N.getBounds(),
        setBounds: b => N.setBounds(b),
      },
      screen: { getAllDisplays: () => N.getAllDisplays() },
      globalShortcut: { register: async (acc, fn) => { const ok = await N.registerShortcut(acc); if (ok) shortcuts.set(acc, fn); return ok; } },
    };
    const downloads = {
      save: async ({ filename, data }) => {
        const r = await N.saveFile(filename, await toBytes(data));
        if (!r || !r.ok) throw declined();
        return r;
      },
    };
    window.claude = { use: async name => { if (name === 'desktop') return desktop; if (name === 'downloads') return downloads; throw new Error('unavailable'); } };
    // Video hissə-hissə müvəqqəti fayla yazılır, sonda «Videolar\PenSync» qovluğuna qoyulur
    window.PSNative = {
      recSink: async ext => {
        const id = await N.recBegin(ext);
        return {
          append: async blob => { await N.recAppend(id, await toBytes(blob)); },
          finish: async name => N.recFinish(id, name),
        };
      },
    };
    return;
  }

  // ---------------- Android ----------------
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    document.documentElement.classList.add('native-android');
    const P = cap.Plugins || {};
    const downloads = {
      save: async ({ filename, data }) => {
        if (!P.Filesystem) throw new Error('no filesystem');
        const name = String(filename || 'ders').replace(/[\\/:*?"<>|]+/g, '_');
        const w = await P.Filesystem.writeFile({ path: name, data: toBase64(await toBytes(data)), directory: 'CACHE' });
        if (P.Share) {
          try { await P.Share.share({ title: name, files: [w.uri], dialogTitle: 'Faylı saxla və ya göndər' }); }
          catch (e) { throw declined(); }
        }
        return { ok: true };
      },
    };
    window.claude = { use: async name => { if (name === 'downloads') return downloads; throw new Error('unavailable'); } };
    // Video hissə-hissə yazılır: əvvəlcə «Documents/PenSync» qovluğuna, alınmasa proqramın öz yaddaşına
    window.PSNative = {
      recSink: async ext => {
        if (!P.Filesystem) return null;
        const tmp = 'PenSync_video.' + ext;
        let dir = 'DOCUMENTS', path = 'PenSync/' + tmp, first = true;
        try { await P.Filesystem.writeFile({ path, data: '', directory: dir, recursive: true }); }
        catch (e) { dir = 'CACHE'; path = tmp; await P.Filesystem.writeFile({ path, data: '', directory: dir }); }
        return {
          append: async blob => {
            const data = toBase64(await toBytes(blob));
            if (first) { first = false; await P.Filesystem.writeFile({ path, data, directory: dir, recursive: true }); }
            else await P.Filesystem.appendFile({ path, data, directory: dir });
          },
          finish: async name => {
            const safe = String(name).replace(/[\\/:*?"<>|]+/g, '_');
            const to = dir === 'DOCUMENTS' ? 'PenSync/' + safe : safe;
            try { await P.Filesystem.rename({ from: path, to, directory: dir, toDirectory: dir }); } catch (e) { }
            let uri = null; try { uri = (await P.Filesystem.getUri({ path: to, directory: dir })).uri; } catch (e) { }
            if (uri && P.Share) { try { await P.Share.share({ title: safe, files: [uri], dialogTitle: 'Videonu göndər' }); } catch (e) { } }
            return { ok: true, where: dir === 'DOCUMENTS' ? 'Documents/PenSync' : '' };
          },
        };
      },
    };
    // şəffaf ekran və ekrandan kəsmə (PenSync-in öz Android kodu)
    const PS = P.PenScreen;
    if (PS && (!cap.isPluginAvailable || cap.isPluginAvailable('PenScreen'))) {
      window.PSNative.setTranslucent = on => PS.setTranslucent({ on: !!on });
      window.PSNative.captureRect = async box => {
        const r = await PS.captureRect(box || {}); const bin = atob(r.png || ''); const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return u;
      };
      window.PSNative.stopCapture = () => PS.stop();
    }
  }
})();

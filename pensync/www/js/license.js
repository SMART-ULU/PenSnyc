/* Sınaq müddəti və tam versiya. 90 gün bütün funksiyalar açıqdır, sonra yalnız əsas funksiyalar işləyir.
   Qeyd: bu yoxlama cihazın özündədir. Mağazada satış başlayanda ödəniş və lisenziya yoxlaması
   Google Play və Microsoft Store vasitəsilə (server tərəfdə) qoşulmalıdır. */
var LIC = (function () {
  const TRIAL_DAYS = 90, DAY = 86400000;
  const L = { TRIAL_DAYS };
  // sınaqdan sonra bağlanan funksiyalar (alət və düymə adları)
  L.PRO = new Set(['shapes', 'paint', 'scissors', 'auto', 'lib', 'bank', 'open', 'send', 'rec']);
  L.NAMES = { shapes: 'Fiqurlar və 3D', paint: 'Boya', scissors: 'Qayçı', auto: 'Avto-fiqur', lib: 'Fənn kitabxanası', bank: 'Test bankı və sınaq hazırlama', open: 'PDF, Word, şəkil açma', send: 'PDF və şəkil kimi saxlama', rec: 'Dərsi video kimi yazma' };
  let start = null, last = null, licensed = false, preview = false;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  L.init = async () => {
    const now = Date.now();
    const a = +ls('dl-trial') || 0, rec = (await U.dbGet('kv', 'trial')) || {};
    const b = +rec.start || 0;
    start = Math.min(...[a, b].filter(Boolean), now);
    last = Math.max(+ls('dl-seen') || 0, +rec.last || 0);
    licensed = !!rec.licensed;
    preview = ls('dl-preview') === '1';
    ls('dl-trial', String(start)); ls('dl-seen', String(Math.max(now, last)));
    await U.dbPut('kv', 'trial', { start, last: Math.max(now, last), licensed });
  };
  L.state = () => {
    if (licensed) return { phase: 'full', left: Infinity };
    if (preview) return { phase: 'expired', left: 0, preview: true };
    const now = Date.now();
    // saat geri çəkilibsə, sınaq bitmiş sayılır
    if (last && now < last - DAY) return { phase: 'expired', left: 0, clock: true };
    const left = Math.ceil((start + TRIAL_DAYS * DAY - now) / DAY);
    return left > 0 ? { phase: 'trial', left } : { phase: 'expired', left: 0 };
  };
  L.locked = k => L.PRO.has(k) && L.state().phase === 'expired';
  L.setPreview = on => { preview = on; ls('dl-preview', on ? '1' : '0'); };
  L.endDate = () => new Date((start || Date.now()) + TRIAL_DAYS * DAY);
  return L;
})();

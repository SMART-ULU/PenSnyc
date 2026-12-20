// İkonu assets/icon.svg-dən bütün platformalar üçün düzəldir
const sharp = require('sharp'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), R = (...p) => path.join(root, ...p);

const defs = `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b7bff"/><stop offset="1" stop-color="#5b21d6"/></linearGradient></defs>`;
// Qələm və çəkdiyi dalğalı xətt (512×512)
const art = `<path d="M112 392 C160 340 196 432 244 388 S330 356 396 396" fill="none" stroke="#ffd23f" stroke-width="26" stroke-linecap="round"/>
<g transform="translate(262 214) rotate(45)">
 <rect x="-38" y="-168" width="76" height="46" rx="16" fill="#ff5a7a"/>
 <rect x="-38" y="-130" width="76" height="22" fill="#d5dcec"/>
 <rect x="-38" y="-108" width="76" height="176" fill="#ffffff"/>
 <rect x="10" y="-108" width="28" height="176" fill="#e3e9f7"/>
 <path d="M-38 68 L38 68 L0 148 Z" fill="#ffe0b0"/>
 <path d="M-13 120.600 L13 120.600 L0 148 Z" fill="#17202e"/>
</g>`;
const svg = (bg, scale = 1) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${bg}<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${art}</g></svg>`);
const round = svg('<rect width="512" height="512" rx="112" fill="url(#b)"/>');
const full = svg('<rect width="512" height="512" fill="url(#b)"/>', .86);
const circle = svg('<circle cx="256" cy="256" r="256" fill="url(#b)"/>', .82);
const fore = svg('', .6);
const png = (src, n, out) => { fs.mkdirSync(path.dirname(out), { recursive: true }); return sharp(src, { density: 300 }).resize(n, n).png().toFile(out); };

(async () => {
  fs.mkdirSync(R('assets'), { recursive: true });
  fs.writeFileSync(R('assets/icon.svg'), round);
  await png(round, 512, R('assets/icon-512.png'));
  await png(round, 192, R('www/icon-192.png'));
  await png(round, 512, R('www/icon-512.png'));
  await png(full, 512, R('www/icon-maskable.png'));
  await png(full, 180, R('www/apple-touch-icon.png'));
  const res = R('android/app/src/main/res');
  if (fs.existsSync(res)) for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await png(round, 48 * k, path.join(res, 'mipmap-' + d, 'ic_launcher.png'));
    await png(circle, 48 * k, path.join(res, 'mipmap-' + d, 'ic_launcher_round.png'));
    await png(fore, 108 * k, path.join(res, 'mipmap-' + d, 'ic_launcher_foreground.png'));
  }
  console.log('İkonlar hazırdır');
})();

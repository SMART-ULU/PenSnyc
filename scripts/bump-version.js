// PenSync versiyası: tək mənbə — repo kökündəki VERSION faylı.
//
//   node scripts/bump-version.js 9.4.1   → hər yerdə versiyanı 9.4.1 edir
//   node scripts/bump-version.js patch   → 9.4.0 → 9.4.1 (düzəliş)
//   node scripts/bump-version.js minor   → 9.4.0 → 9.5.0 (yeni funksiya)
//   node scripts/bump-version.js --check → hamısı VERSION ilə eynidirmi? (CI istifadə edir)
//
// Qayda: hər təkmilləşdirmədən sonra versiya artırılır və docs/DEYISIKLIKLER.txt-ə yazılır.
// main-ə düşən hər yeni versiya üçün GitHub Actions avtomatik Release yaradır.
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const versionFile = path.join(root, 'VERSION');
const current = fs.readFileSync(versionFile, 'utf8').trim();

// [fayl, axtarış, əvəz] — əvəz funksiyası yeni versiyanı alır
const targets = [
  ['android/package.json', /("version":\s*")[^"]+(")/, v => `$1${v}$2`],
  ['android/www/js/app.js', /(const VERSION = ')[^']+(')/, v => `$1${v}$2`],
  ['android/www/sw.js', /(const CACHE_NAME = 'pensync-v)[^']+(')/, v => `$1${v.replace(/\./g, '-')}$2`],
  ['windows/PenSync/src/Settings.cs', /(public const string Version = ")[^"]+(")/, v => `$1${v}$2`],
  ['windows/PenSync/PenSync.csproj', /(<Version>)[^<]+(<\/Version>)/, v => `$1${v}$2`],
  ['windows/installer/install.ps1', /("DisplayVersion" -Value ")[^"]+(")/, v => `$1${v}$2`],
  ['README.md', /^(# PenSync v)\S+/m, v => `$1${v}`],
  ['docs/OXU_MENI.txt', /(PENSYNC v)\S+( — İSTİFADƏ TƏLİMATI)/, v => `$1${v}$2`],
];

function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function found(rel, re) { const m = read(rel).match(re); return m ? m[0] : null; }

function check(v) {
  let ok = true;
  for (const [rel, re, rep] of targets) {
    const now = found(rel, re);
    const want = now && now.replace(re, rep(v));
    if (!now) { console.error(`✗ ${rel}: versiya sətri tapılmadı`); ok = false; }
    else if (now !== want) { console.error(`✗ ${rel}: "${now}" — gözlənilən versiya ${v}`); ok = false; }
  }
  return ok;
}

const arg = process.argv[2];
if (!arg) { console.log(current); process.exit(0); }
if (arg === '--check') {
  if (!check(current)) { console.error(`Versiyalar uyğun deyil. Düzəltmək üçün: node scripts/bump-version.js ${current}`); process.exit(1); }
  console.log(`✓ Hər yerdə versiya ${current}`);
  process.exit(0);
}

let next = arg;
const [a, b, c] = current.split('.').map(Number);
if (arg === 'patch') next = `${a}.${b}.${c + 1}`;
else if (arg === 'minor') next = `${a}.${b + 1}.0`;
else if (arg === 'major') next = `${a + 1}.0.0`;
if (!/^\d+\.\d+\.\d+$/.test(next)) { console.error('Versiya X.Y.Z formatında olmalıdır, məsələn 9.4.1'); process.exit(1); }

fs.writeFileSync(versionFile, next + '\n');
for (const [rel, re, rep] of targets) {
  const s = read(rel);
  if (!re.test(s)) { console.error(`✗ ${rel}: versiya sətri tapılmadı`); process.exit(1); }
  fs.writeFileSync(path.join(root, rel), s.replace(re, rep(next)));
  console.log(`  ${rel}`);
}
console.log(`Versiya: ${current} → ${next}. docs/DEYISIKLIKLER.txt-ə yeni bölmə yazmağı unutmayın.`);

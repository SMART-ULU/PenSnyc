// "npx cap add android"-dan sonra: mikrofon icazəsi və versiya nömrəsini əlavə edir.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const manifest = path.join(root, 'android/app/src/main/AndroidManifest.xml');
let m = fs.readFileSync(manifest, 'utf8');
for (const perm of ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS']) {
  if (!m.includes(perm)) m = m.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
fs.writeFileSync(manifest, m);

const gradle = path.join(root, 'android/app/build.gradle');
let g = fs.readFileSync(gradle, 'utf8');
const version = require(path.join(root, 'package.json')).version;
const [maj, min, pat] = version.split('.').map(Number);
g = g.replace(/versionCode \d+/, `versionCode ${maj * 10000 + min * 100 + pat}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
fs.writeFileSync(gradle, g);
console.log('Android layihəsi hazırlandı: icazələr və versiya', version);

// "npx cap add android"-dan sonra: mikrofon icazəsi, versiya nömrəsi və (varsa) Play imzasını əlavə edir.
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

// Play Store üçün imza: açar faylı və parollar yalnız mühit dəyişənlərindən (GitHub Secrets) gəlir, repoda saxlanmır.
// Dəyişənlər yoxdursa (adi APK yığımı) heç nə dəyişmir.
if (!g.includes('PENSYNC_KEYSTORE')) {
  g += `
// PenSync: Play Store imzası (prepare-android.js əlavə edib)
if (System.getenv('PENSYNC_KEYSTORE')) {
    android.signingConfigs {
        release {
            storeFile file(System.getenv('PENSYNC_KEYSTORE'))
            storePassword System.getenv('PENSYNC_KEYSTORE_PASSWORD')
            keyAlias System.getenv('PENSYNC_KEY_ALIAS')
            keyPassword System.getenv('PENSYNC_KEY_PASSWORD')
        }
    }
    android.buildTypes.release.signingConfig = android.signingConfigs.release
}
`;
}
fs.writeFileSync(gradle, g);
console.log('Android layihəsi hazırlandı: icazələr və versiya', version);

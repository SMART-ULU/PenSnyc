// "npx cap add android"-dan sonra: versiya nömrəsi və ekranın dönməsi
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const gradle = path.join(root, 'android/app/build.gradle');
let g = fs.readFileSync(gradle, 'utf8');
const version = require(path.join(root, 'package.json')).version;
const [maj, min, pat] = version.split('.').map(Number);
g = g.replace(/versionCode \d+/, `versionCode ${maj * 10000 + min * 100 + pat}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
fs.writeFileSync(gradle, g);

const manifest = path.join(root, 'android/app/src/main/AndroidManifest.xml');
let m = fs.readFileSync(manifest, 'utf8');
// Video üçün mikrofon; köhnə Android-lərdə Documents qovluğuna yazmaq üçün icazə
for (const perm of ['android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS']) {
  if (!m.includes(perm)) m = m.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
if (!m.includes('WRITE_EXTERNAL_STORAGE')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />\n</manifest>');
if (!m.includes('requestLegacyExternalStorage')) m = m.replace('<application', '<application android:requestLegacyExternalStorage="true"');
// Klaviatura açılanda lövhə sıxılmasın
m = m.replace(/android:windowSoftInputMode="[^"]*"/, 'android:windowSoftInputMode="adjustPan"');
if (!m.includes('windowSoftInputMode')) m = m.replace('<activity', '<activity android:windowSoftInputMode="adjustPan"');
fs.writeFileSync(manifest, m);
console.log('Android layihəsi hazırlandı, versiya', version);

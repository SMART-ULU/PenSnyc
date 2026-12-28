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
// Şəffaf ekran və ekrandan kəsmə: ekranı çəkmək üçün ön plan xidməti
for (const perm of ['android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION']) {
  if (!m.includes(`"${perm}"`)) m = m.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
if (!m.includes('PenScreenService')) m = m.replace('</application>', '        <service android:name=".PenScreenService" android:exported="false" android:foregroundServiceType="mediaProjection" />\n    </application>');
// pəncərə şəffaf yaradılır (adi işdə proqram özü onu qeyri-şəffaf edir)
m = m.replace('android:theme="@style/AppTheme.NoActionBarLaunch"', 'android:theme="@style/PenSyncTranslucent"');
fs.writeFileSync(manifest, m);

const styles = path.join(root, 'android/app/src/main/res/values/styles.xml');
let st = fs.readFileSync(styles, 'utf8');
const TR = '        <item name="android:windowIsTranslucent">true</item>\n        <item name="android:windowBackground">@android:color/transparent</item>\n';
st = st.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>\n)/, (a) => st.includes('windowIsTranslucent') ? a : a + TR);
if (!st.includes('PenSyncTranslucent')) st = st.replace('</resources>', '    <style name="PenSyncTranslucent" parent="AppTheme.NoActionBar">\n' + TR + '    </style>\n</resources>');
fs.writeFileSync(styles, st);

const jdir = path.join(root, 'android/app/src/main/java/az/pensync/app');
fs.mkdirSync(jdir, { recursive: true });
for (const f of ['MainActivity.java', 'PenScreenPlugin.java', 'PenScreenService.java']) fs.copyFileSync(path.join(root, 'native', f), path.join(jdir, f));
console.log('Android layihəsi hazırlandı, versiya', version);

// Android quraşdırma faylı: node scripts/android.js  (Android SDK lazımdır: ANDROID_HOME)
// --prepare: yalnız layihəni hazırlayır, yığmır
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync, execFileSync } = require('child_process');
const sharp = require('sharp');
const root = path.join(__dirname, '..'), R = (...p) => path.join(root, ...p), sh = (c, cwd = root, env) => execSync(c, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
const edit = (f, fn) => fs.writeFileSync(f, fn(fs.readFileSync(f, 'utf8')));
const { version } = require(R('package.json')), [a, b, c] = version.split('.').map(Number);

(async () => {
  if (!fs.existsSync(R('android'))) sh('npx cap add android');
  sh('npx cap sync android');
  edit(R('android/app/src/main/AndroidManifest.xml'), m => {
    for (const p of ['RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS']) if (!m.includes('permission.' + p)) m = m.replace('</manifest>', `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
    if (!m.includes('WRITE_EXTERNAL')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n</manifest>').replace('<application', '<application android:requestLegacyExternalStorage="true"');
    if (!m.includes('hardware.microphone')) m = m.replace('</manifest>', '    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n</manifest>');
    return m;
  });
  sh('node scripts/icons.js');
  const res = R('android/app/src/main/res');
  edit(path.join(res, 'values/ic_launcher_background.xml'), x => x.replace(/#[0-9A-Fa-f]{6}/, '#4450EC'));
  // Açılış ekranı: öz ikonumuz
  for (const d of fs.readdirSync(res).filter(d => d.startsWith('drawable'))) {
    const f = path.join(res, d, 'splash.png'); if (!fs.existsSync(f)) continue;
    const { width, height } = await sharp(fs.readFileSync(f)).metadata(), n = Math.round(Math.min(width, height) * .3);
    const icon = await sharp(R('assets/icon-512.png')).resize(n, n).toBuffer();
    await sharp({ create: { width, height, channels: 3, background: '#dfe4ec' } }).composite([{ input: icon }]).png().toFile(f);
  }
  // İmza açarı: bu kompüterdə bir dəfə yaranır. İtərsə, telefonda köhnənin üstünə yeniləmə qurulmur.
  const ks = R('qelem.jks'), kj = R('keystore.json');
  edit(R('android/app/build.gradle'), g => {
    g = g.replace(/versionCode \d+/, `versionCode ${a * 10000 + b * 100 + c}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
    if (!g.includes('QELEM_PW')) g += `
if (System.getenv('QELEM_PW')) {
    android.signingConfigs { release { storeFile file('../../qelem.jks'); storePassword System.getenv('QELEM_PW'); keyAlias 'qelem'; keyPassword System.getenv('QELEM_PW') } }
    android.buildTypes.release.signingConfig = android.signingConfigs.release
}
`;
    return g;
  });
  console.log('Android layihəsi hazırdır', version);
  if (process.argv.includes('--prepare')) return;
  if (!process.env.ANDROID_HOME) throw new Error('ANDROID_HOME təyin olunmayıb');
  if (!fs.existsSync(ks)) {
    const pw = crypto.randomBytes(18).toString('hex'); fs.writeFileSync(kj, JSON.stringify({ password: pw }));
    execFileSync('keytool', ['-genkeypair', '-keystore', ks, '-alias', 'qelem', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Qelem', '-storepass:env', 'QPW', '-keypass:env', 'QPW'], { env: { ...process.env, QPW: pw }, stdio: 'inherit' });
  }
  const win = process.platform === 'win32';
  sh((win ? '.\\gradlew.bat' : './gradlew') + ' assembleRelease --no-daemon', R('android'), { QELEM_PW: JSON.parse(fs.readFileSync(kj)).password });
  fs.mkdirSync(R('dist'), { recursive: true });
  fs.copyFileSync(R('android/app/build/outputs/apk/release/app-release.apk'), R(`dist/Qelem-${version}.apk`));
  console.log('Hazırdır: dist/Qelem-' + version + '.apk');
})().catch(e => { console.error(e.message); process.exit(1); });

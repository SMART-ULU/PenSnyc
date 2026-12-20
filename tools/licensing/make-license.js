// PenSync — lisenziya açarı yaradan alət (yalnız müəllifin kompüterində işləyir).
//
// İstifadəçi sizə cihaz kodunu göndərir, siz bu alətlə açar yaradıb ona verirsiniz.
// Açar yalnız həmin cihazda işləyir və gizli açarsız saxtalaşdırıla bilməz.
//
//   node make-license.js <CIHAZ-KODU>
//   node make-license.js K7Q2-M9X4-P1W8-R3N6-T5V0
//
// Gizli açar faylının yeri (repodan kənarda saxlayın, heç kimə verməyin):
//   Documents/PenSync_Acar/pensync-license-private.json
// Başqa yer üçün: PENSYNC_LICENSE_KEY mühit dəyişəni ilə yol göstərin.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Açar sətri: bir base64url bloku (payload + imza). Ayırıcı yoxdur, boşluqlar nəzərə alınmır.
const b64url = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const norm = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

const raw = process.argv.slice(2).join(' ').trim();
if (!raw) {
  console.error('İstifadə: node make-license.js <CIHAZ-KODU>');
  process.exit(1);
}
const device = norm(raw);
if (device.length < 16) {
  console.error('Cihaz kodu çox qısadır — düzgün kopyalandığından əmin olun.');
  process.exit(1);
}

const keyPath = process.env.PENSYNC_LICENSE_KEY ||
  path.join(os.homedir(), 'Documents', 'PenSync_Acar', 'pensync-license-private.json');
if (!fs.existsSync(keyPath)) {
  console.error('Gizli açar tapılmadı: ' + keyPath);
  console.error('Açar başqa yerdədirsə: PENSYNC_LICENSE_KEY=<yol> node make-license.js ...');
  process.exit(1);
}
const jwk = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const privateKey = crypto.createPrivateKey({ key: jwk, format: 'jwk' });

// İmzalanan məlumat: tam olaraq bu payload baytları (proqram da eynisini yoxlayır)
const payload = Buffer.from(JSON.stringify({ d: device, t: new Date().toISOString().slice(0, 10) }), 'utf8');
const sig = crypto.sign('sha256', payload, { key: privateKey, dsaEncoding: 'ieee-p1363' }); // 64 bayt, raw r||s

// Zərf: [versiya=1][payload uzunluğu][payload][imza]
const envelope = Buffer.concat([Buffer.from([1, payload.length]), payload, sig]);
const license = b64url(envelope);

// Oxunaqlı olsun deyə 44 simvolluq sətirlərə bölünür (proqram boşluqları atır)
const lines = license.match(/.{1,44}/g).join('\n');

console.log('\nCihaz:   ' + device.match(/.{1,4}/g).join('-'));
console.log('Tarix:   ' + JSON.parse(payload.toString('utf8')).t);
console.log('\nLİSENZİYA AÇARI (istifadəçiyə göndərin):\n');
console.log(lines);
console.log('');

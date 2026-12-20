// PenSync — yeni lisenziya açar cütü yaradır (YALNIZ gizli açar itəndə lazımdır).
// Gizli açarı repodan kənarda saxlayır, ictimai açarı mənbəyə qoymaq üçün göstərir.
//
//   node gen-keys.js
//
// DİQQƏT: yeni cüt yaradılsa, əvvəl verilmiş bütün lisenziya açarları işləməz olur.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');

const keyPath = process.env.PENSYNC_LICENSE_KEY ||
  path.join(os.homedir(), 'Documents', 'PenSync_Acar', 'pensync-license-private.json');

if (fs.existsSync(keyPath) && process.argv[2] !== '--force') {
  console.error('Gizli açar artıq var: ' + keyPath);
  console.error('Həqiqətən yenisini yaratmaq istəyirsinizsə: node gen-keys.js --force');
  console.error('(Xəbərdarlıq: əvvəlki bütün lisenziya açarları işləməz olacaq.)');
  process.exit(1);
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
fs.mkdirSync(path.dirname(keyPath), { recursive: true });
fs.writeFileSync(keyPath, JSON.stringify(privateKey.export({ format: 'jwk' }), null, 2));
const pub = publicKey.export({ format: 'jwk' });

console.log('\nGizli açar yazıldı: ' + keyPath);
console.log('Bu faylı heç kimə verməyin və repoya qoymayın.\n');
console.log('İctimai açarı AŞAĞIDAKI 2 fayla köçürün:\n');
console.log('  android/www/js/license.js  →  const PUB = { kty: \'EC\', crv: \'P-256\', x: \'' + pub.x + '\', y: \'' + pub.y + '\' };');
console.log('  windows/PenSync/src/License.cs  →  PubX = "' + pub.x + '";  PubY = "' + pub.y + '";\n');

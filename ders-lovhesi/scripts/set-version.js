// VERSION faylındakı nömrəni Windows, Android və proqramın özünə yazır.
// Yeni versiya üçün yalnız VERSION faylını dəyişin.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const v = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('VERSION düzgün deyil: ' + v);
for (const f of ['desktop/package.json', 'android/package.json']) {
  const p = path.join(root, f); const j = JSON.parse(fs.readFileSync(p, 'utf8')); j.version = v;
  fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
}
const date = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(root, 'www/js/version.js'), `/* Avtomatik yazılır: scripts/set-version.js */\nvar APP_VERSION = '${v}';\nvar APP_DATE = '${date}';\n`);
console.log('Versiya', v, date);

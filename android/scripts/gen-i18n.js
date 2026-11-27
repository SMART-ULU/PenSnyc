// i18n/i18n.json → www/js/i18n-data.js (Android / veb üçün)
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', '..', 'i18n', 'i18n.json');
const out = path.join(__dirname, '..', 'www', 'js', 'i18n-data.js');
const data = JSON.parse(fs.readFileSync(src, 'utf8'));
fs.writeFileSync(out, '// Avtomatik yaradılıb: i18n/i18n.json — əl ilə dəyişməyin\nwindow.I18N_DATA = ' + JSON.stringify(data) + ';\n');
console.log('i18n-data.js:', Object.keys(data).map(k => `${k}=${Object.keys(data[k]).length}`).join(', '));

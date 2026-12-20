// ../www qovluğunu (Windows ilə ortaq veb proqram) Android layihəsinə köçürür
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'www');
const dst = path.join(__dirname, '..', 'www');
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log('www köçürüldü');

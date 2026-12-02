// Copies src/ into www/ (the folder Capacitor packages into the Android app).
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, 'src'), to = path.join(__dirname, 'www');
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log('src/ copied to www/');

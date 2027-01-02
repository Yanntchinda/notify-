'use strict';
/* Version statique séparée : ne modifie ni la configuration APK ni les données. */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts', 'pwa');
fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), output, {
  recursive: true,
  filter: (p) => !p.startsWith(path.join(root, 'public', 'uploads')),
});
fs.writeFileSync(path.join(output, 'js', 'config.js'), "'use strict';\nwindow.APP_CONFIG = { formSubmitPwa: true };\n");
const sw = path.join(output, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('travex-shell-v261', 'travex-pwa-formsubmit-v261'));
console.log(`PWA statique créée : ${output}`);

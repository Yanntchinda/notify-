'use strict';

/* Vérifie que tous les scripts et styles du document initial sont préchargés
   avec la même version, même avant la première visite de chaque écran. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
let shell;
const cache = { addAll: async (urls) => { shell = urls; } };
const listeners = {};
const context = {
  self: { addEventListener: (name, fn) => { listeners[name] = fn; }, skipWaiting: async () => {} },
  caches: { open: async () => cache },
};
vm.runInNewContext(worker, context);
(async () => {
  let install;
  listeners.install({ waitUntil: (promise) => { install = promise; } });
  await install;
  const resources = [...html.matchAll(/(?:src|href)="(\/(?:js|css|vendor)\/[^" ]+)"/g)].map((match) => match[1]);
  resources.push('/js/tvx-login.js?' + new URLSearchParams(html.match(/\/js\/app\.js\?([^" ]+)/)[1]));
  for (const url of resources) {
    assert(shell.includes(url), `Ressource absente du cache initial : ${url}`);
    assert(fs.existsSync(path.join(root, url.split('?')[0])), `Fichier manquant : ${url}`);
  }
  assert(shell.some((url) => url.startsWith('/data/demo-content.json')), 'Données de démonstration absentes');
  console.log(`Cache hors ligne : ${resources.length} scripts et styles préchargés.`);
})().catch((error) => { console.error(error); process.exitCode = 1; });

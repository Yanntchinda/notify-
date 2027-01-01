'use strict';
const assert = require('node:assert/strict');
const { calculate } = require('../public/js/roro-pricing');
/* Valeurs attendues transcrites depuis les 42 lignes et 4 colonnes du PDF. */
const rows = {
  port_hamburg: {
    port_abidjan: [735, 785, 810, 835],
    port_banjul: [1145, 1195, 1220, 1245],
    port_bata: [1140, 1190, 1215, 1240],
    port_casablanca: [890, 940, 965, 990],
    port_conakry: [1015, 1065, 1090, 1115],
    port_conakry_transit: [965, 1015, 1040, 1065],
    port_cotonou: [785, 835, 860, 885],
    port_dakar: [875, 925, 950, 975],
    port_dakar_transit: [750, 800, 825, 850],
    port_douala: [750, 800, 825, 850],
    port_freetown: [1130, 1180, 1205, 1230],
    port_lagos: [850, 900, 925, 950],
    port_libreville: [1280, 1330, 1355, 1380],
    port_lome: [750, 800, 825, 850],
    port_luanda: [1230, 1280, 1305, 1330],
    port_malabo: [1140, 1190, 1215, 1240],
    port_monrovia: [1300, 1350, 1375, 1400],
    port_nouakchott: [1020, 1070, 1095, 1120],
    port_pointe_noire: [1085, 1135, 1160, 1185],
    port_takoradi: [840, 890, 915, 940],
    port_tema: [840, 890, 915, 940],
  },
  port_antwerp: {
    port_abidjan: [715, 765, 790, 815],
    port_banjul: [1145, 1195, 1220, 1245],
    port_bata: [1290, 1340, 1365, 1390],
    port_casablanca: [900, 950, 975, 1000],
    port_conakry: [995, 1045, 1070, 1095],
    port_conakry_transit: [945, 995, 1020, 1045],
    port_cotonou: [785, 835, 860, 885],
    port_dakar: [860, 910, 935, 960],
    port_dakar_transit: [735, 785, 810, 835],
    port_douala: [725, 775, 800, 825],
    port_freetown: [1130, 1180, 1205, 1230],
    port_lagos: [830, 880, 905, 930],
    port_libreville: [1275, 1325, 1350, 1375],
    port_lome: [740, 790, 815, 840],
    port_luanda: [1255, 1305, 1330, 1355],
    port_malabo: [1290, 1340, 1365, 1390],
    port_monrovia: [1265, 1315, 1340, 1365],
    port_nouakchott: [1030, 1080, 1105, 1130],
    port_pointe_noire: [1065, 1115, 1140, 1165],
    port_takoradi: [865, 915, 940, 965],
    port_tema: [855, 905, 930, 955],
  },
};
let checks = 0;
for (const [departure, destinations] of Object.entries(rows)) {
  assert.equal(Object.keys(destinations).length, 21);
  for (const [destination, expected] of Object.entries(destinations)) {
    ['smallcar', 'largecar', 'smallvan', 'bigvan'].forEach((category, i) => {
      assert.equal(calculate(departure, destination, category), expected[i], `${departure} / ${destination} / ${category}`);
      checks++;
    });
  }
}
for (const invalid of [['x', 'port_douala', 'smallcar'], ['port_hamburg', 'x', 'smallcar'], ['port_hamburg', 'port_douala', 'car'], ['__proto__', 'x', 'smallcar']]) assert.equal(calculate(...invalid), null);
assert.equal(checks, 168);
console.log('Grille maritime : 168 tarifs vérifiés pour les deux départs, 21 destinations et quatre catégories.');

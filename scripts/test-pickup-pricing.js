'use strict';
const assert = require('node:assert/strict');
const { calculate } = require('../public/js/pickup-pricing');
for (const [km, expected] of [
  [0, 200], [1, 200], [70, 200], [99.9, 200], [100, 200],
  [100.01, 200.01], [100.05, 200.04], [100.1, 200.07], [101, 200.7],
  [102.5, 201.75], [200, 270], [400, 410], [500, 480], [1000, 830],
]) assert.equal(calculate(km), expected, `${km} km`);
for (const invalid of [-1, NaN, Infinity, '70', null, undefined]) assert.equal(calculate(invalid), null);
console.log('Tarif d’enlèvement : forfait 200 €, 100 km inclus et 0,70 €/km vérifiés.');

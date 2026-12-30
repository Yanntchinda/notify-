'use strict';
const assert = require('node:assert/strict');
const { calculate } = require('../public/js/pickup-pricing');
for (const [km, expected] of [
  [0, 242], [1, 242], [70, 242], [70.5, 242.25], [71, 242.5],
  [102.5, 258.25], [200, 307], [201, 308.3], [400, 567],
  [401, 567.5], [500, 617], [1000, 867],
]) assert.equal(calculate(km), expected, `${km} km`);
for (const invalid of [-1, NaN, Infinity, '70', null, undefined]) {
  assert.equal(calculate(invalid), null);
}
console.log('Tarif d’enlèvement : limites, distances fractionnaires et exemple 500 km OK.');

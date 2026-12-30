'use strict';

/* Tarif cumulé, au kilomètre exact ; seul le total est arrondi au centime. */
(function (root, factory) {
  const pricing = factory();
  if (typeof module === 'object' && module.exports) module.exports = pricing;
  if (root) {
    root.T = root.T || {};
    root.T.pickupPricing = pricing;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  function calculate(km) {
    if (typeof km !== 'number' || !Number.isFinite(km) || km < 0) return null;
    const amount = 242
      + Math.min(Math.max(km - 70, 0), 130) * 0.5
      + Math.min(Math.max(km - 200, 0), 200) * 1.3
      + Math.max(km - 400, 0) * 0.5;
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }
  return { calculate };
});

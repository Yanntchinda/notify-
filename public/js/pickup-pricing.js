'use strict';

/* Forfait 200 € incluant 100 km, puis 0,70 €/km ; arrondi final au centime. */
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
    const amount = 200 + Math.max(km - 100, 0) * 0.70;
    return Math.round((amount + 1e-9) * 100) / 100;
  }
  return { calculate };
});

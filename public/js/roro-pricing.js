'use strict';

/* Grille Travex du 15/06/2026 : tarifs de base, en euros par véhicule.
   Les frais annexes ne sont pas inclus. Les majorations s'appliquent à chaque port. */
(function (root, factory) {
  const pricing = factory();
  if (typeof module === 'object' && module.exports) module.exports = pricing;
  if (root) { root.T = root.T || {}; root.T.roroPricing = pricing; }
})(typeof window !== 'undefined' ? window : null, function () {
  const bases = {
    port_hamburg: {
      port_abidjan: 735, port_banjul: 1145, port_bata: 1140, port_casablanca: 890,
      port_conakry: 1015, port_conakry_transit: 965, port_cotonou: 785, port_dakar: 875,
      port_dakar_transit: 750, port_douala: 750, port_freetown: 1130, port_lagos: 850,
      port_libreville: 1280, port_lome: 750, port_luanda: 1230, port_malabo: 1140,
      port_monrovia: 1300, port_nouakchott: 1020, port_pointe_noire: 1085,
      port_takoradi: 840, port_tema: 840,
    },
    port_antwerp: {
      port_abidjan: 715, port_banjul: 1145, port_bata: 1290, port_casablanca: 900,
      port_conakry: 995, port_conakry_transit: 945, port_cotonou: 785, port_dakar: 860,
      port_dakar_transit: 735, port_douala: 725, port_freetown: 1130, port_lagos: 830,
      port_libreville: 1275, port_lome: 740, port_luanda: 1255, port_malabo: 1290,
      port_monrovia: 1265, port_nouakchott: 1030, port_pointe_noire: 1065,
      port_takoradi: 865, port_tema: 855,
    },
  };
  const surcharges = { smallcar: 0, largecar: 50, smallvan: 75, bigvan: 100 };
  function calculate(departure, destination, category) {
    const grid = Object.prototype.hasOwnProperty.call(bases, departure) ? bases[departure] : null;
    if (!grid || !Object.prototype.hasOwnProperty.call(grid, destination) ||
        !Object.prototype.hasOwnProperty.call(surcharges, category)) return null;
    return grid[destination] + surcharges[category];
  }
  return { calculate };
});

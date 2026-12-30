'use strict';

/* Écarte les offres retirées sans supprimer les données ou cotations existantes. */
(function (root) {
  function isAvailableContent(item) {
    return !/groupage|sammelgut|sammelladung|\blcl\b/i.test(
      [item.id, item.src, item.caption, item.sub, item.name, item.description].join(' ')
    );
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = isAvailableContent;
  else { root.T = root.T || {}; root.T.isAvailableContent = isAvailableContent; }
})(typeof window !== 'undefined' ? window : globalThis);

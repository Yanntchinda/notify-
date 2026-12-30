'use strict';

/* Écarte les offres retirées sans supprimer les données ou cotations existantes. */
(function (root) {
  function isAvailableContent(item) {
    return !/groupage|sammelgut|sammelladung|\blcl\b/i.test(
      [item.id, item.src, item.caption, item.sub, item.name, item.description].join(' ')
    );
  }
  function isAvailableSlider(item) {
    const text = [item.src, item.caption, item.sub].join(' ');
    return isAvailableContent(item) && !/conteneur|container|fret[\s_-]*a[eé]rien|air[\s_-]*(freight|cargo)|luftfracht/i.test(text);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = isAvailableContent;
    module.exports.isAvailableSlider = isAvailableSlider;
  } else {
    root.T = root.T || {};
    root.T.isAvailableContent = isAvailableContent;
    root.T.isAvailableSlider = isAvailableSlider;
  }
})(typeof window !== 'undefined' ? window : globalThis);

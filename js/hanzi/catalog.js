/*
 * Catálogo de hanzi: búsqueda y localización de caracteres en LEVELS.
 *
 * Módulo PURO (sin DOM). Lo usan la sección "Hanzi" (js/hanzi/list.js) y la
 * ventana de detalle (hanzi.html). Navegador: window.HanziCatalog; Node: require.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HanziCatalog = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** Quita tonos y espacios: "Nǐ hǎo" → "nihao"; "lǜ" → "lu". */
  function plainPinyin(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ü/g, "u")
      .replace(/[\s'·-]/g, "")
      .toLowerCase();
  }

  function plainText(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  /**
   * ¿Coincide el carácter con la búsqueda? Acepta el propio hanzi, pinyin con
   * o sin tonos (prefijo: "zh" encuentra "zhōng") o una palabra del significado.
   */
  function matches(c, query) {
    var q = String(query || "").trim();
    if (!q) return true;
    if (q.indexOf(c.char) >= 0) return true;
    var hasTone = /[̀-ͯ]/.test(q.normalize("NFD").replace(/ü/g, "ü"));
    if (hasTone) {
      // Con tono escrito, exige el tono exacto ("mǎ" no encuentra "mā").
      var nfc = function (s) { return s.normalize("NFC").toLowerCase().replace(/\s+/g, ""); };
      if (nfc(c.pinyin).indexOf(nfc(q)) === 0) return true;
    } else {
      var qp = plainPinyin(q);
      if (qp && plainPinyin(c.pinyin).indexOf(qp) === 0) return true;
    }
    // Macrón, carón o grave (ā ǎ à) solo existen en pinyin: no se busca en el
    // significado. El acento agudo sí, porque también es español ("mamá").
    if (/[̀̄̌]/.test(q.normalize("NFD"))) return false;
    var qt = plainText(q);
    return qt.length >= 2 && plainText(c.meaning).indexOf(qt) >= 0;
  }

  /** Niveles con sus caracteres filtrados; omite los niveles sin resultados. */
  function filterLevels(levels, query) {
    return levels
      .map(function (l) {
        return { id: l.id, name: l.name, chars: l.chars.filter(function (c) { return matches(c, query); }) };
      })
      .filter(function (l) { return l.chars.length > 0; });
  }

  /** Localiza un carácter: { entry, level, index } o null. */
  function findChar(levels, ch) {
    for (var i = 0; i < levels.length; i++) {
      var chars = levels[i].chars;
      for (var j = 0; j < chars.length; j++) {
        if (chars[j].char === ch) return { entry: chars[j], level: levels[i], index: j };
      }
    }
    return null;
  }

  /** URL de la ventana de detalle de un carácter. */
  function detailUrl(ch) {
    return "hanzi.html?c=" + encodeURIComponent(ch);
  }

  return {
    plainPinyin: plainPinyin,
    matches: matches,
    filterLevels: filterLevels,
    findChar: findChar,
    detailUrl: detailUrl,
  };
});

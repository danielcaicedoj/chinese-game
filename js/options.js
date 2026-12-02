/*
 * Opciones de respuesta del modo Jugar.
 *
 * Módulo PURO (sin DOM): elige 3 distractores para un carácter objetivo de modo
 * que ninguna opción repita significado NI pinyin (con tono) de otra. Así las
 * opciones se distinguen también cuando la traducción en español está oculta y
 * el jugador solo ve el pinyin. Navegador: window.GameOptions; Node: require.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GameOptions = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function pinyinKey(p) {
    return String(p || "").trim().toLowerCase();
  }

  /**
   * @param target   carácter correcto { char, pinyin, meaning }
   * @param pool     caracteres del nivel/subnivel en juego
   * @param allChars todos los caracteres (respaldo si el nivel no alcanza)
   * @param rng      opcional, para pruebas
   * @returns las 4 opciones (objetivo + 3 distractores) en orden aleatorio
   */
  function buildOptions(target, pool, allChars, rng) {
    var distractors = [];
    var usedChars = new Set([target.char]);
    var usedMeanings = new Set([target.meaning]);
    var usedPinyin = new Set([pinyinKey(target.pinyin)]);

    function fill(candidates, strictPinyin) {
      var list = shuffle(candidates, rng);
      for (var i = 0; i < list.length && distractors.length < 3; i++) {
        var c = list[i];
        var py = pinyinKey(c.pinyin);
        if (usedChars.has(c.char) || usedMeanings.has(c.meaning)) continue;
        if (strictPinyin && usedPinyin.has(py)) continue;
        distractors.push(c);
        usedChars.add(c.char);
        usedMeanings.add(c.meaning);
        usedPinyin.add(py);
      }
    }

    fill(pool, true);
    if (distractors.length < 3) fill(allChars || [], true);
    // Último recurso (solo con datos mínimos): se permite repetir pinyin.
    if (distractors.length < 3) fill(allChars || [], false);

    return shuffle([target].concat(distractors), rng);
  }

  return { buildOptions: buildOptions, shuffle: shuffle, pinyinKey: pinyinKey };
});

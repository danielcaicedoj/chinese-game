"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const { LEVELS } = require("./helpers/load-levels.js");
const { numericToMarked, alignSyllables } = require("../scripts/build_hsk3_levels.js");

test("estructura HSK 3.0: 7 niveles HSK + Clásico + Experto, ids 1..9 únicos", () => {
  assert.equal(LEVELS.length, 9);
  assert.deepEqual(LEVELS.map((l) => l.id), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.match(LEVELS[0].name, /HSK 1\b/);
  assert.match(LEVELS[6].name, /HSK 7–9/);
  assert.match(LEVELS[7].name, /Clásico/);
  assert.match(LEVELS[8].name, /Experto/);
  for (const l of LEVELS) assert.ok(l.chars.length > 0, `${l.name} vacío`);
});

test("ningún carácter se repite entre niveles ni dentro de un nivel", () => {
  const seen = new Map();
  for (const l of LEVELS) {
    for (const c of l.chars) {
      assert.ok(!seen.has(c.char), `${c.char} en ${seen.get(c.char)} y ${l.name}`);
      seen.set(c.char, l.name);
    }
  }
});

test("cada carácter tiene char, pinyin y meaning no vacíos", () => {
  for (const l of LEVELS) {
    for (const c of l.chars) {
      assert.equal([...c.char].length, 1, `char inválido: ${JSON.stringify(c)}`);
      assert.ok(/\p{Script=Han}/u.test(c.char), `no es un carácter chino: ${c.char}`);
      assert.ok(c.pinyin && c.pinyin.trim(), `${c.char} sin pinyin`);
      assert.ok(c.meaning && c.meaning.trim(), `${c.char} sin significado`);
      assert.equal(c.pinyin, c.pinyin.toLowerCase(), `${c.char}: pinyin con mayúsculas`);
    }
  }
});

test("conversión de pinyin numérico a marcas de tono", () => {
  assert.equal(numericToMarked("hao3"), "hǎo");
  assert.equal(numericToMarked("lu:4"), "lǜ");
  assert.equal(numericToMarked("gou3"), "gǒu");
  assert.equal(numericToMarked("liu2"), "liú");
  assert.equal(numericToMarked("de5"), "de");
  assert.deepEqual(alignSyllables("一点儿", "yi1 dianr3"), [["一", "yi1"], ["点", "dian3"]]);
});

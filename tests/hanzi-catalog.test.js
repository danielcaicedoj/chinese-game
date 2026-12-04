"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const C = require("../js/hanzi/catalog.js");
const { LEVELS } = require("./helpers/load-levels.js");

const sample = [
  { id: 1, name: "HSK 1", chars: [
    { char: "中", pinyin: "zhōng", meaning: "centro / medio" },
    { char: "妈", pinyin: "mā", meaning: "mamá" },
    { char: "马", pinyin: "mǎ", meaning: "caballo" },
  ] },
  { id: 2, name: "HSK 2", chars: [{ char: "绿", pinyin: "lǜ", meaning: "verde" }] },
];

test("plainPinyin quita tonos, espacios y ü", () => {
  assert.equal(C.plainPinyin("Nǐ hǎo"), "nihao");
  assert.equal(C.plainPinyin("lǜ"), "lu");
});

test("búsqueda por hanzi, pinyin con/sin tono y significado", () => {
  const ids = (q) => C.filterLevels(sample, q).flatMap((l) => l.chars.map((c) => c.char)).join("");
  assert.equal(ids(""), "中妈马绿");
  assert.equal(ids("中"), "中");
  assert.equal(ids("zh"), "中");
  assert.equal(ids("ma"), "妈马");
  assert.equal(ids("mǎ"), "马");
  assert.equal(ids("lu"), "绿");
  assert.equal(ids("caballo"), "马");
  assert.equal(ids("MAMÁ"), "妈");
  assert.equal(ids("xyz"), "");
});

test("filterLevels omite niveles sin resultados", () => {
  const r = C.filterLevels(sample, "verde");
  assert.deepEqual(r.map((l) => l.id), [2]);
});

test("findChar localiza el nivel y la posición; detailUrl codifica el carácter", () => {
  const f = C.findChar(sample, "马");
  assert.equal(f.level.id, 1);
  assert.equal(f.index, 2);
  assert.equal(C.findChar(sample, "龙"), null);
  assert.equal(C.detailUrl("字"), "hanzi.html?c=%E5%AD%97");
});

test("todos los caracteres reales se encuentran en su nivel", () => {
  for (const l of LEVELS) for (const c of l.chars) assert.equal(C.findChar(LEVELS, c.char).level.id, l.id);
});

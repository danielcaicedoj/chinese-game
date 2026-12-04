"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const { buildOptions } = require("../js/options.js");

const c = (char, pinyin, meaning) => ({ char, pinyin, meaning });

/** Generador pseudoaleatorio determinista para repetir los casos. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test("buildOptions no repite pinyin (con tono) ni significado entre opciones", () => {
  // Pool lleno de homófonos: varios "shì" y "yī" que deben descartarse.
  const pool = [
    c("是", "shì", "ser / estar"),
    c("事", "shì", "asunto"),
    c("市", "shì", "ciudad / mercado"),
    c("室", "shì", "habitación"),
    c("十", "shí", "diez"),
    c("一", "yī", "uno"),
    c("衣", "yī", "ropa"),
    c("医", "yī", "medicina"),
    c("书", "shū", "libro"),
    c("水", "shuǐ", "agua"),
  ];
  for (let seed = 1; seed <= 200; seed++) {
    const rng = seeded(seed);
    const target = pool[Math.floor(rng() * pool.length)];
    const opts = buildOptions(target, pool, pool, rng);
    assert.equal(opts.length, 4);
    assert.ok(opts.includes(target));
    assert.equal(new Set(opts.map((o) => o.pinyin)).size, 4, "pinyin repetido");
    assert.equal(new Set(opts.map((o) => o.meaning)).size, 4, "significado repetido");
    assert.equal(new Set(opts.map((o) => o.char)).size, 4, "carácter repetido");
  }
});

test("buildOptions usa ALL_CHARS como respaldo si el nivel no alcanza", () => {
  const pool = [c("是", "shì", "ser"), c("事", "shì", "asunto"), c("市", "shì", "ciudad")];
  const all = pool.concat([c("书", "shū", "libro"), c("水", "shuǐ", "agua"), c("大", "dà", "grande")]);
  const opts = buildOptions(pool[0], pool, all, seeded(7));
  assert.equal(opts.length, 4);
  assert.equal(new Set(opts.map((o) => o.pinyin)).size, 4);
});

test("buildOptions con los niveles reales no repite pinyin", () => {
  const { LEVELS } = require("./helpers/load-levels.js");
  const all = LEVELS.flatMap((l) => l.chars);
  const rng = seeded(42);
  for (const lvl of LEVELS) {
    for (let i = 0; i < 50; i++) {
      const pool = lvl.chars.slice(0, 30);
      const target = pool[Math.floor(rng() * pool.length)];
      const opts = buildOptions(target, pool, all, rng);
      assert.equal(opts.length, 4);
      assert.equal(new Set(opts.map((o) => o.pinyin)).size, 4, `${lvl.name}: pinyin repetido`);
    }
  }
});

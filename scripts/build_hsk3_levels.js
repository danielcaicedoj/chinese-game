#!/usr/bin/env node
/*
 * Genera data.js con los niveles HSK 3.0 (programa de examen 2025/2026).
 *
 * Fuente: https://github.com/drkameleon/complete-hsk-vocabulary
 *   wordlists/exclusive/newest/{1..7}.json  (7 = HSK 7–9)
 *   Fijado al commit SOURCE_COMMIT para que el resultado sea reproducible.
 *   (Las listas "new/" son el estándar GF0025-2021 y NO se usan.)
 *
 * Método (el mismo que para HSK 2.0): cada palabra se descompone en sus
 * caracteres y cada carácter va al PRIMER nivel donde aparece, sin duplicados.
 * Dentro de cada nivel se ordenan por frecuencia (la de la palabra de un solo
 * carácter si existe; si no, la mejor de las palabras del nivel que lo usan).
 *
 * pinyin/meaning:
 *   1. Si el carácter ya existía en data.js, se reutilizan (revisados a mano).
 *   2. Si no, se toman de scripts/hsk3_nuevos_es.json (definiciones en español
 *      escritas para esta migración). El pinyin calculado aquí es la lectura
 *      del carácter solo, o la más común en las palabras de su nivel.
 *   Si falta alguno, el script falla y lo lista (usar --missing para verlos
 *   con pistas en inglés de CC-CEDICT y palabras de ejemplo).
 *
 * Uso:
 *   node scripts/build_hsk3_levels.js                 # descarga y escribe data.js
 *   node scripts/build_hsk3_levels.js --src <dir>     # usa un clon local del repo
 *   node scripts/build_hsk3_levels.js --missing       # lista lo que falta definir
 *   node scripts/build_hsk3_levels.js --dry-run       # no escribe data.js
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE_REPO = "drkameleon/complete-hsk-vocabulary";
const SOURCE_COMMIT = "7ac65bf1a6387d35f1ade478906172a19311c7f9"; // "Add new HSK3.0 levels, matching 2026 syllabus" + regeneración
const SOURCE_COMMIT_FULL_URL = `https://raw.githubusercontent.com/${SOURCE_REPO}`;

const ROOT = path.join(__dirname, "..");
const DATA_JS = path.join(ROOT, "data.js");
const NUEVOS_JSON = path.join(__dirname, "hsk3_nuevos_es.json");

const HSK_LEVELS = [
  { file: 1, name: "Nivel 1 · HSK 1 (Elemental)" },
  { file: 2, name: "Nivel 2 · HSK 2 (Elemental)" },
  { file: 3, name: "Nivel 3 · HSK 3 (Elemental)" },
  { file: 4, name: "Nivel 4 · HSK 4 (Intermedio)" },
  { file: 5, name: "Nivel 5 · HSK 5 (Intermedio)" },
  { file: 6, name: "Nivel 6 · HSK 6 (Intermedio)" },
  { file: 7, name: "Nivel 7 · HSK 7–9 (Avanzado)" },
];
// Niveles extra que ya existían; se conservan al final sin los caracteres de HSK 1–9.
const EXTRA_LEVELS = [
  { oldName: "Clásico", name: "Clásico" },
  { oldName: "Experto / Nicho", name: "Experto / Nicho" },
];

const HAN_RE = /\p{Script=Han}/u;

// ---------------------------------------------------------------- argumentos
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const srcIdx = args.indexOf("--src");
const SRC_DIR = srcIdx >= 0 ? args[srcIdx + 1] : null;

// ---------------------------------------------------------------- pinyin
const TONE_MARKS = {
  a: "āáǎàa", e: "ēéěèe", i: "īíǐìi", o: "ōóǒòo", u: "ūúǔùu", ü: "ǖǘǚǜü",
};

/** "lu:4" / "lv4" / "hao3" → "lǜ" / "hǎo" (tono 5 = neutro, sin marca). */
function numericToMarked(syl) {
  const m = /^([a-zü:v]+?)([1-5])?$/i.exec(syl.trim());
  if (!m) return syl;
  let base = m[1].toLowerCase().replace(/u:|v/g, "ü");
  const tone = m[2] ? Number(m[2]) : 5;
  if (tone === 5) return base;
  let idx = base.search(/[ae]/);
  if (idx < 0) idx = base.indexOf("ou");
  if (idx < 0) {
    // última vocal
    for (let i = base.length - 1; i >= 0; i--) if ("iouü".includes(base[i])) { idx = i; break; }
  }
  if (idx < 0) return base;
  const v = base[idx];
  return base.slice(0, idx) + TONE_MARKS[v][tone - 1] + base.slice(idx + 1);
}

const isNeutral = (numeric) => /5$/.test(numeric) || !/[1-4]$/.test(numeric);

/** Alinea caracteres ↔ sílabas numéricas de una palabra (maneja el 儿 erhua). */
function alignSyllables(word, numeric) {
  const chars = [...word].filter((c) => HAN_RE.test(c));
  let syls = numeric.split(/\s+/).filter(Boolean);
  if (syls.length === chars.length) return chars.map((c, i) => [c, syls[i]]);
  // erhua: "yi1 dian3 r5" o "dianr3"
  if (chars[chars.length - 1] === "儿") {
    syls = syls.filter((s) => !/^r5?$/.test(s)).map((s) => s.replace(/r([1-5])$/, "$1"));
    if (syls.length === chars.length - 1) return chars.slice(0, -1).map((c, i) => [c, syls[i]]);
  }
  return null;
}

// ---------------------------------------------------------------- datos fuente
async function loadList(n) {
  const rel = `wordlists/exclusive/newest/${n}.json`;
  if (SRC_DIR) return JSON.parse(fs.readFileSync(path.join(SRC_DIR, rel), "utf8"));
  const url = `${SOURCE_COMMIT_FULL_URL}/${SOURCE_COMMIT}/${rel}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo descargar ${url}: ${res.status}`);
  return res.json();
}

function loadExistingLevels() {
  const src = fs.readFileSync(DATA_JS, "utf8");
  return vm.runInNewContext(src + "\n;LEVELS");
}

function loadNuevos() {
  if (!fs.existsSync(NUEVOS_JSON)) return {};
  return JSON.parse(fs.readFileSync(NUEVOS_JSON, "utf8"));
}

// ---------------------------------------------------------------- principal
async function main() {
  const lists = [];
  for (const lvl of HSK_LEVELS) lists.push(await loadList(lvl.file));

  const existingLevels = loadExistingLevels();
  const existing = new Map(); // char → { pinyin, meaning }
  for (const l of existingLevels) for (const c of l.chars) if (!existing.has(c.char)) existing.set(c.char, c);
  const nuevos = loadNuevos();

  // Palabras de un solo carácter (en cualquier nivel) → lectura y frecuencia propias.
  const single = new Map();
  lists.forEach((list) =>
    list.forEach((w) => {
      if ([...w.simplified].length === 1 && !single.has(w.simplified)) single.set(w.simplified, w);
    })
  );

  const assigned = new Map(); // char → índice de nivel
  const perLevel = HSK_LEVELS.map(() => new Map()); // char → { freq, readings: Map, words: [] }

  lists.forEach((list, li) => {
    for (const w of list) {
      const form = w.forms[0];
      const aligned = alignSyllables(w.simplified, form.transcriptions.numeric) || [];
      const readingOf = new Map(aligned);
      for (const ch of new Set([...w.simplified].filter((c) => HAN_RE.test(c)))) {
        if (!assigned.has(ch)) {
          assigned.set(ch, li);
          perLevel[li].set(ch, { freq: Infinity, readings: new Map(), words: [] });
        }
        if (assigned.get(ch) !== li) continue;
        const info = perLevel[li].get(ch);
        info.freq = Math.min(info.freq, w.frequency || Infinity);
        info.words.push(w);
        const r = readingOf.get(ch);
        if (r) info.readings.set(r, (info.readings.get(r) || 0) + 1);
      }
    }
  });

  function computedPinyin(ch, info) {
    const s = single.get(ch);
    if (s) {
      // Evita la lectura de apellido (con mayúscula) si hay otra forma.
      const form = s.forms.find((f) => !/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(f.transcriptions.pinyin)) || s.forms[0];
      return form.transcriptions.pinyin.toLowerCase();
    }
    const sorted = [...info.readings.entries()].sort(
      (a, b) => isNeutral(a[0]) - isNeutral(b[0]) || b[1] - a[1]
    );
    if (sorted.length) return numericToMarked(sorted[0][0]);
    return "";
  }

  function freqOf(ch, info) {
    const s = single.get(ch);
    return s && s.frequency ? s.frequency : info.freq;
  }

  const missing = [];
  let reused = 0;
  let fromNuevos = 0;
  const hskChars = new Set(assigned.keys());

  const levelsOut = HSK_LEVELS.map((lvl, li) => {
    const entries = [...perLevel[li].entries()].sort((a, b) => freqOf(a[0], a[1]) - freqOf(b[0], b[1]));
    const chars = entries.map(([ch, info]) => {
      const old = existing.get(ch);
      if (old) {
        reused++;
        return { char: ch, pinyin: old.pinyin, meaning: old.meaning };
      }
      const n = nuevos[ch];
      if (n && n.meaning) {
        fromNuevos++;
        return { char: ch, pinyin: n.pinyin || computedPinyin(ch, info), meaning: n.meaning };
      }
      missing.push({ ch, level: li + 1, pinyin: computedPinyin(ch, info), info });
      return { char: ch, pinyin: computedPinyin(ch, info), meaning: "" };
    });
    return { id: li + 1, name: lvl.name, chars };
  });

  EXTRA_LEVELS.forEach((extra, i) => {
    const old = existingLevels.find((l) => l.name.endsWith(extra.oldName));
    const chars = (old ? old.chars : []).filter((c) => !hskChars.has(c.char));
    const id = HSK_LEVELS.length + i + 1;
    levelsOut.push({ id, name: `Nivel ${id} · ${extra.name}`, chars });
  });

  // Caracteres que estaban en data.js (HSK 2.0) y ya no están en HSK 3.0 ni en los extras.
  const outChars = new Set(levelsOut.flatMap((l) => l.chars.map((c) => c.char)));
  const dropped = [...existing.keys()].filter((c) => !outChars.has(c));

  if (flag("--missing")) {
    for (const m of missing) {
      const s = single.get(m.ch);
      const hint = s ? s.forms[0].meanings.slice(0, 2).join(" | ") : "";
      const words = m.info.words.slice(0, 3).map((w) => `${w.simplified}(${w.forms[0].meanings[0]})`).join("; ");
      console.log(`${m.level}\t${m.ch}\t${m.pinyin}\t${hint}\t${words}`);
    }
    console.error(`${missing.length} caracteres sin definición`);
    return;
  }

  // Resumen
  console.log("Caracteres por nivel:");
  for (const l of levelsOut) console.log(`  ${l.name}: ${l.chars.length}`);
  console.log(`Reutilizados de data.js: ${reused} · definiciones nuevas (hsk3_nuevos_es.json): ${fromNuevos}`);
  console.log(`Caracteres de data.js que salen (no están en HSK 3.0): ${dropped.length}${dropped.length ? " → " + dropped.join("") : ""}`);

  if (missing.length) {
    console.error(`\nFaltan ${missing.length} definiciones; corre con --missing para listarlas.`);
    process.exit(1);
  }

  if (flag("--dry-run")) return;
  fs.writeFileSync(DATA_JS, renderDataJs(levelsOut), "utf8");
  console.log(`\nEscrito ${path.relative(ROOT, DATA_JS)}`);
}

function q(s) {
  return JSON.stringify(s);
}

function renderDataJs(levels) {
  const header = `// Datos de caracteres chinos (Hanzi) organizados por nivel.
// ARCHIVO GENERADO por scripts/build_hsk3_levels.js — no editar a mano los
// niveles HSK; para cambiar un significado edítalo aquí (el script reutiliza
// el pinyin y el significado existentes) o en scripts/hsk3_nuevos_es.json.
//
// Los niveles 1 a 7 siguen el nuevo HSK 3.0 (programa de examen publicado en
// 2025, vigente desde 2026): HSK 1–6 y HSK 7–9 como un solo nivel avanzado,
// igual que su examen combinado. Los caracteres se derivan de las palabras
// oficiales de cada nivel (cada palabra se descompone en sus caracteres y cada
// carácter va al primer nivel donde aparece, sin duplicados); dentro de cada
// nivel se ordenan por frecuencia. Los dos últimos niveles son contenido extra
// (clásico y de nicho) fuera del temario HSK.
// Fuente: https://github.com/${SOURCE_REPO}
//   (wordlists/exclusive/newest/1–7.json, commit ${SOURCE_COMMIT.slice(0, 7)})

const LEVELS = [
`;
  const body = levels
    .map((l) => {
      const rows = l.chars
        .map((c) => `      { char: ${q(c.char)}, pinyin: ${q(c.pinyin)}, meaning: ${q(c.meaning)} },`)
        .join("\n");
      return `  {\n    id: ${l.id},\n    name: ${q(l.name)},\n    chars: [\n${rows}\n    ]\n  },`;
    })
    .join("\n");
  return header + body + "\n];\n";
}

module.exports = { numericToMarked, alignSyllables };

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

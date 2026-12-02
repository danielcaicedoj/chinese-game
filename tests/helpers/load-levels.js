"use strict";
// Carga data.js (script de navegador con `const LEVELS`) dentro de Node.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const src = fs.readFileSync(path.join(__dirname, "..", "..", "data.js"), "utf8");
const LEVELS = vm.runInNewContext(src + "\n;LEVELS");
module.exports = { LEVELS };

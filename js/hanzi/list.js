/*
 * Sección "Hanzi": todos los caracteres agrupados por nivel HSK, con búsqueda.
 * Cada carácter es un enlace que abre su ficha (hanzi.html) en una ventana
 * nueva, con significado y orden de trazos. Navegador: window.HanziList.
 */
(function () {
  "use strict";

  var Catalog = window.HanziCatalog;
  var rendered = false;
  var searchTimer = null;

  function tile(c) {
    var a = document.createElement("a");
    a.className = "hanzi-tile";
    a.href = Catalog.detailUrl(c.char);
    a.target = "_blank";
    a.rel = "noopener";
    a.title = c.pinyin + " — " + c.meaning;
    var ch = document.createElement("span");
    ch.className = "hanzi-tile-char";
    ch.textContent = c.char;
    var py = document.createElement("span");
    py.className = "hanzi-tile-py";
    py.textContent = c.pinyin;
    a.append(ch, py);
    return a;
  }

  function renderGroups(query) {
    var container = document.getElementById("hanzi-groups");
    var empty = document.getElementById("hanzi-empty");
    var count = document.getElementById("hanzi-count");
    var searching = !!String(query || "").trim();
    var levels = Catalog.filterLevels(LEVELS, query);
    var total = levels.reduce(function (n, l) { return n + l.chars.length; }, 0);

    container.innerHTML = "";
    empty.hidden = total > 0;
    count.textContent = searching
      ? total + (total === 1 ? " resultado" : " resultados")
      : total + " caracteres";

    levels.forEach(function (l, i) {
      var details = document.createElement("details");
      details.className = "hanzi-group";
      // Sin búsqueda, solo el primer nivel abierto; con búsqueda, todos.
      details.open = searching || i === 0;
      var summary = document.createElement("summary");
      summary.innerHTML = "<strong></strong><small></small>";
      summary.firstChild.textContent = l.name;
      summary.lastChild.textContent = l.chars.length + " caracteres";
      details.appendChild(summary);

      var grid = document.createElement("div");
      grid.className = "hanzi-grid";
      // Se llena al abrir el grupo para no crear ~3.000 nodos de golpe.
      function fill() {
        if (grid.childElementCount) return;
        var frag = document.createDocumentFragment();
        l.chars.forEach(function (c) { frag.appendChild(tile(c)); });
        grid.appendChild(frag);
      }
      if (details.open) fill();
      details.addEventListener("toggle", function () { if (details.open) fill(); });
      details.appendChild(grid);
      container.appendChild(details);
    });
  }

  function render() {
    if (rendered) return;
    rendered = true;
    var input = document.getElementById("hanzi-search");
    input.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { renderGroups(input.value); }, 150);
    });
    renderGroups("");
  }

  window.HanziList = { render: render };
})();

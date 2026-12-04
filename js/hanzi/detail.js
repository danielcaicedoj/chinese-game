/*
 * Ficha de un carácter (hanzi.html?c=字): pinyin, significado, nivel HSK y
 * orden de los trazos con Hanzi Writer (animación, trazo a trazo y práctica).
 * Los datos de trazos se descargan de jsDelivr (hanzi-writer-data) la primera
 * vez; el service worker los guarda para poder verlos sin conexión después.
 */
(function () {
  "use strict";

  var Catalog = window.HanziCatalog;
  var $ = function (id) { return document.getElementById(id); };

  var ch = new URLSearchParams(location.search).get("c") || "";
  ch = Array.from(ch)[0] || "";
  var found = ch ? Catalog.findChar(LEVELS, ch) : null;

  // "Volver": si la ficha se abrió desde el juego, cierra la ventana.
  $("hd-back").addEventListener("click", function (e) {
    if (window.opener && !window.opener.closed) {
      e.preventDefault();
      window.close();
    }
  });

  if (!found) {
    $("hd-missing").hidden = false;
    if (ch) $("hd-missing").textContent = "«" + ch + "» no está en los niveles del juego.";
    else $("hd-missing").textContent = "No se indicó ningún carácter.";
    $("hd-strokeorder").hidden = true;
    return;
  }

  var c = found.entry;
  var level = found.level;
  document.title = c.char + " · " + c.pinyin + " · Hanzi";
  $("hd-card").hidden = false;
  $("hd-level").textContent = level.name;
  $("hd-pinyin").textContent = c.pinyin;
  $("hd-meaning").textContent = c.meaning;
  $("hd-strokeorder").href = "https://www.strokeorder.com/chinese/" + encodeURIComponent(c.char);

  // --- vecinos dentro del nivel ---
  var prev = level.chars[found.index - 1];
  var next = level.chars[found.index + 1];
  $("hd-pos").textContent = found.index + 1 + " / " + level.chars.length;
  if (prev) {
    $("hd-prev").hidden = false;
    $("hd-prev").href = Catalog.detailUrl(prev.char);
    $("hd-prev").textContent = "← " + prev.char;
  }
  if (next) {
    $("hd-next").hidden = false;
    $("hd-next").href = Catalog.detailUrl(next.char);
    $("hd-next").textContent = next.char + " →";
  }

  // --- pronunciación ---
  if ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window) {
    $("hd-speak").hidden = false;
    $("hd-speak").addEventListener("click", function () {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(c.char);
      u.lang = "zh-CN";
      u.rate = 0.8;
      var voice = (window.speechSynthesis.getVoices() || []).find(function (v) {
        return /^zh(-|_)?(CN|Hans)?/i.test(v.lang);
      });
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
    });
  }

  // --- orden de trazos ---
  var css = getComputedStyle(document.documentElement);
  var color = function (name, fallback) { return (css.getPropertyValue(name) || fallback).trim(); };
  var size = Math.min(280, Math.max(200, Math.floor(window.innerWidth * 0.62)));
  var strokeCount = 0;
  var stepIndex = 0;
  var busy = false;

  function status(text) { $("hd-status").textContent = text || ""; }

  function setButtons(enabled) {
    ["hd-animate", "hd-step", "hd-quiz"].forEach(function (id) { $(id).disabled = !enabled; });
  }

  var writer = HanziWriter.create("hd-writer", c.char, {
    width: size,
    height: size,
    padding: 12,
    showOutline: true,
    showCharacter: true,
    strokeAnimationSpeed: 1.2,
    delayBetweenStrokes: 250,
    strokeColor: color("--text", "#eef2f6"),
    outlineColor: "#2a3542",
    radicalColor: color("--accent", "#4da3ff"),
    drawingColor: color("--accent", "#4da3ff"),
    highlightColor: color("--correct", "#2ecc71"),
    drawingWidth: 6,
    onLoadCharDataSuccess: function (data) {
      strokeCount = data.strokes.length;
      $("hd-strokes").textContent = strokeCount + (strokeCount === 1 ? " trazo" : " trazos");
      setButtons(true);
      renderSteps(data);
    },
    onLoadCharDataError: function () {
      $("hd-strokes").textContent = "No se pudo cargar el orden de los trazos.";
      status("Revisa tu conexión: los trazos se descargan la primera vez que abres cada carácter.");
      $("hd-writer").closest(".hanzi-writer-box").classList.add("no-data");
      $("hd-writer").textContent = c.char;
    },
  });

  /** Mini diagramas: cada paso muestra los trazos hechos y resalta el nuevo. */
  function renderSteps(data) {
    var NS = "http://www.w3.org/2000/svg";
    var box = $("hd-steps");
    box.innerHTML = "";
    data.strokes.forEach(function (_, i) {
      var fig = document.createElement("figure");
      fig.className = "hanzi-step";
      var svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 1024 1024");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Trazo " + (i + 1));
      var g = document.createElementNS(NS, "g");
      g.setAttribute("transform", "translate(0, 900) scale(1, -1)");
      data.strokes.forEach(function (d, j) {
        var p = document.createElementNS(NS, "path");
        p.setAttribute("d", d);
        p.setAttribute("class", j < i ? "done" : j === i ? "current" : "todo");
        g.appendChild(p);
      });
      svg.appendChild(g);
      var cap = document.createElement("figcaption");
      cap.textContent = String(i + 1);
      fig.append(svg, cap);
      box.appendChild(fig);
    });
    $("hd-steps-block").hidden = false;
  }

  function markStep(i) {
    document.querySelectorAll(".hanzi-step").forEach(function (f, j) {
      f.classList.toggle("active", j === i);
    });
  }

  $("hd-animate").addEventListener("click", function () {
    if (busy) return;
    writer.cancelQuiz();
    stepIndex = 0;
    markStep(-1);
    status("");
    busy = true;
    writer.animateCharacter({
      onComplete: function () { busy = false; },
    });
  });

  $("hd-step").addEventListener("click", function () {
    if (busy) return;
    writer.cancelQuiz();
    if (stepIndex === 0) writer.hideCharacter();
    var i = stepIndex;
    busy = true;
    markStep(i);
    status("Trazo " + (i + 1) + " de " + strokeCount);
    writer.animateStroke(i, {
      onComplete: function () {
        busy = false;
        stepIndex = (i + 1) % strokeCount;
        if (stepIndex === 0) status("¡Listo! Pulsa de nuevo para empezar otra vez.");
      },
    });
  });

  $("hd-quiz").addEventListener("click", function () {
    stepIndex = 0;
    markStep(-1);
    status("Dibuja el carácter trazo a trazo sobre la cuadrícula.");
    writer.quiz({
      showHintAfterMisses: 2,
      onMistake: function (s) {
        status("Ese no es el trazo " + (s.strokeNum + 1) + ". Inténtalo otra vez.");
      },
      onCorrectStroke: function (s) {
        status("Bien: " + (s.strokeNum + 1) + " de " + strokeCount + ".");
        markStep(s.strokeNum);
      },
      onComplete: function (s) {
        markStep(-1);
        status(
          s.totalMistakes === 0
            ? "¡Perfecto, sin errores!"
            : "¡Completado! Errores: " + s.totalMistakes + "."
        );
      },
    });
  });
})();

// Cuaderno de casos: índice, tablero 2D y, si los datos la traen, una página final.
// Usa window.Motor (motor/motor.js) para comprobar soluciones; si hay window.Casa3D y el caso la pide, añade una vista 3D.
(function () {
  "use strict";
  var D = window.CUADERNO;
  var M = window.Motor;
  var app = document.getElementById("app");
  var dlgRoot = document.getElementById("dialog");

  var COLORES = ["#3757d6", "#d5432f", "#23875a", "#8b4fd0", "#c97a12", "#1a8fa6", "#c23b7a", "#5f7019", "#7a5136", "#46506b"];
  var TINTES = ["var(--t0)", "var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)", "var(--t5)"];
  var EMOJI = {
    cama: "🛏️", sofa: "🛋️", silla: "🪑", planta: "🪴", tele: "📺", estanteria: "📚", buzones: "📬", cajas: "📦",
    bici: "🚲", lavadora: "🧺", tendedero: "👕", colgante: "🪺", banera: "🛁", arbol: "🎄", guitarra: "🎸",
    nevera: "🧊", fogones: "🍳", lavabo: "🚰", vater: "🚽", zapatero: "👟", escritorio: "💻", armario: "🚪", mesilla: "💡", aparador: "🗄️", fregadero: "🧽"
  };
  var TEXTO_OBJ = { banco: "banco" };
  var TEXTILES = { alfombra: true, felpudo: true };
  var DIF = { facil: ["fácil", "●○○"], medio: ["medio", "●●○"], dificil: ["difícil", "●●●"] };
  var SVGNS = "http://www.w3.org/2000/svg";

  /* ---------- utilidades ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function leer(k) { try { var v = window.localStorage.getItem("cuaderno:" + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function guardar(k, v) { try { window.localStorage.setItem("cuaderno:" + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  function nombreVictima(caso) {
    for (var i = 0; i < caso.personas.length; i++) if (caso.personas[i].id === caso.victima) return caso.personas[i].nombre;
    return "";
  }
  function resuelto(id) { var g = leer("caso:" + id); return !!(g && g.resuelto); }

  var entradas = [];
  D.grupos.forEach(function (g) { g.casos.forEach(function (c) { entradas.push(c); }); });
  var porId = {};
  entradas.forEach(function (c) { if (c.caso) porId[c.caso.id] = c; });

  /* ---------- diálogos ---------- */
  var antesDelDialogo = null;
  function abrirDialogo(contenido, clase) {
    antesDelDialogo = document.activeElement;
    dlgRoot.innerHTML = "";
    var sheet = h("div", { class: "sheet " + (clase || ""), role: "dialog", "aria-modal": "true", tabindex: "-1" }, contenido);
    var back = h("div", { class: "sheet-back", onclick: function (ev) { if (ev.target === back) cerrarDialogo(); } }, [sheet]);
    dlgRoot.appendChild(back);
    dlgRoot.hidden = false;
    sheet.focus();
  }
  function cerrarDialogo() {
    dlgRoot.hidden = true;
    dlgRoot.innerHTML = "";
    if (antesDelDialogo && antesDelDialogo.focus) antesDelDialogo.focus();
  }
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !dlgRoot.hidden) cerrarDialogo(); });

  function reglas(caso) {
    var plantas = caso && caso.tablero.grupos;
    abrirDialogo([
      h("h2", { text: "Cómo se juega" }),
      h("ol", null, [
        h("li", { text: "Coloca a cada persona en una casilla. En cada fila y en cada columna hay exactamente una persona." }),
        h("li", { text: "En las casillas con un mueble gris no puede haber nadie. En los de borde discontinuo (camas, sofás, sillas…) sí." }),
        h("li", { text: "«Junto a» un mueble es en la casilla de al lado (arriba, abajo, a la izquierda o a la derecha) y dentro de la misma estancia. Estar encima de un mueble no cuenta como estar junto a él." }),
        h("li", { text: "«Con alguien» es en la misma estancia, y «no estaba con nadie» es solo en su estancia. Una esquina es una casilla en la esquina de su estancia." }),
        plantas ? h("li", { text: "En el edificio, cada planta son dos filas: «una planta por encima» es la planta de arriba." }) : null,
        h("li", { text: "La víctima estaba a solas con su asesino: en su estancia solo hay dos personas, la víctima y quien la mató." })
      ]),
      h("p", { text: "Toca una ficha y después una casilla para colocarla. Si tocas una ficha ya colocada, la eliges otra vez para moverla; tócala de nuevo y la quitas. Sin ninguna ficha elegida, una casilla vacía se tacha con ✕ para apuntar tus descartes." }),
      h("div", { class: "actions" }, [h("button", { class: "primary", type: "button", onclick: cerrarDialogo, text: "Entendido" })])
    ]);
  }

  /* ---------- índice ---------- */
  function pintarIndice() {
    pararCaso();
    document.title = D.titulo;
    app.innerHTML = "";
    var portada = h("header", { class: "cover" }, [
      D.dedicatoria ? h("div", { class: "dedic", text: D.dedicatoria }) : null,
      h("h1", { text: D.titulo }),
      h("p", { text: D.entradilla }),
    ]);
    var toc = h("div", { class: "toc" });
    D.grupos.forEach(function (g) {
      var ul = h("ul", { class: "case-list" });
      g.casos.forEach(function (c) {
        var li = h("li");
        if (c.caso) {
          var dif = DIF[c.caso.dificultad] || ["", ""];
          var hecho = resuelto(c.caso.id);
          li.appendChild(h("a", { class: "case-link", href: "#" + c.caso.id }, [
            h("span", { class: "case-num", text: String(c.numero) }),
            h("span", null, [h("div", { class: "case-title", text: c.caso.titulo }), h("div", { class: "case-sub", text: "Víctima: " + nombreVictima(c.caso) })]),
            h("span", { class: "case-side" }, [
              hecho ? h("span", { class: "solved-mark", text: "✓ resuelto" }) : h("span", { class: "dots", "aria-hidden": "true", text: dif[1] }),
              h("span", { text: dif[0] })
            ])
          ]));
        } else {
          li.appendChild(h("div", { class: "case-link", "aria-disabled": "true" }, [
            h("span", { class: "case-num", text: String(c.numero) }),
            h("span", null, [h("div", { class: "case-title", text: c.titulo }), h("div", { class: "case-sub", text: "En preparación" })]),
            h("span", { class: "case-side" })
          ]));
        }
        ul.appendChild(li);
      });
      toc.appendChild(h("section", null, [h("h2", { text: g.titulo }), ul]));
    });
    if (D.final) {
    var abierta = resuelto(D.final.requiere);
    var fin = h("section", null, [
      h("h2", { text: "La última página" }),
      abierta
        ? h("a", { class: "case-link", href: "#final" }, [h("span", { class: "case-num", text: "♥" }), h("span", null, [h("div", { class: "case-title", text: "Para ti" })]), h("span", { class: "case-side" })])
        : h("div", { class: "case-link", "aria-disabled": "true" }, [h("span", { class: "case-num", text: "♥" }), h("span", null, [h("div", { class: "case-title", text: "Para ti" }), h("div", { class: "case-sub", text: D.final.bloqueada })]), h("span", { class: "case-side" })])
    ]);
    toc.appendChild(fin);
    }
    app.appendChild(portada);
    app.appendChild(h("button", { class: "howto-btn", type: "button", onclick: function () { reglas(null); }, text: "Cómo se juega" }));
    app.appendChild(h("div", { style: "height: 14px" }));
    app.appendChild(toc);
    window.scrollTo(0, 0);
  }

  /* ---------- página final ---------- */
  function pintarFinal() {
    pararCaso();
    app.innerHTML = "";
    var card = h("div", { class: "final-card" }, D.final.lineas.map(function (l) { return h("p", { text: l }); }).concat(D.final.firma ? [h("p", { class: "sign", text: D.final.firma })] : []));
    app.appendChild(h("div", { class: "bar" }, [h("button", { class: "back", type: "button", onclick: function () { location.hash = ""; }, text: "← Índice" })]));
    app.appendChild(h("div", { class: "final" }, [card]));
    window.scrollTo(0, 0);
  }

  /* ---------- caso ---------- */
  var actual = null; // { destruir }
  function pararCaso() { if (actual) { actual.destruir(); actual = null; } }

  function colorearEstancias(B) {
    var vec = {};
    B.estancias.forEach(function (e) { vec[e] = {}; });
    for (var x = 0; x < B.total; x++) {
      var e = B.estanciaDe[x];
      if (e === null) continue;
      var r = B.fila(x), c = B.col(x);
      [[r + 1, c], [r, c + 1]].forEach(function (rc) {
        if (rc[0] >= B.N || rc[1] >= B.N) return;
        var f = B.estanciaDe[rc[0] * B.N + rc[1]];
        if (f !== null && f !== e) { vec[e][f] = true; vec[f][e] = true; }
      });
    }
    var tinte = {};
    B.estancias.forEach(function (e) {
      var usados = {};
      Object.keys(vec[e]).forEach(function (f) { if (tinte[f] !== undefined) usados[tinte[f]] = true; });
      var t = 0;
      while (usados[t] && t < TINTES.length - 1) t++;
      tinte[e] = t;
    });
    return tinte;
  }

  function abrirCaso(id) {
    pararCaso();
    var entrada = porId[id], C = entrada.caso;
    var imp = M.importarCaso(C), B = imp.B, K = imp.K;
    var n = K.ids.length, N = B.N;
    var personas = C.personas;
    var pistaDe = {};
    C.pistas.forEach(function (p) { pistaDe[p.persona] = p; });
    var g = leer("caso:" + id) || {};
    var st = {
      pos: (g.pos && g.pos.length === n) ? g.pos.slice() : personas.map(function () { return -1; }),
      marcas: new Set(g.marcas || []),
      sel: null,
      resuelto: !!g.resuelto,
      ayudas: g.ayudas || 0,
      vista: "2d",
      malas: {}
    };
    var tinte = colorearEstancias(B);
    var objetos = C.tablero.objetos || [];
    var objetoDe = {}; // celda -> índice de objeto
    objetos.forEach(function (o, oi) { o.celdas.forEach(function (rc) { objetoDe[rc[0] * N + rc[1]] = oi; }); });

    document.title = C.titulo + " · " + D.titulo;
    app.innerHTML = "";

    // Cabecera
    var dif = DIF[C.dificultad] || ["", ""];
    app.appendChild(h("div", { class: "bar" }, [
      h("button", { class: "back", type: "button", onclick: function () { location.hash = ""; }, text: "← Índice" }),
      h("span", { class: "spacer" }),
      h("button", { class: "link-btn", type: "button", onclick: function () { reglas(C); }, text: "Cómo se juega" })
    ]));
    app.appendChild(h("header", { class: "case-head" }, [
      h("div", { class: "eyebrow", text: "Caso " + entrada.numero + " · " + dif[0] }),
      h("h1", { text: C.titulo }),
      h("p", { text: C.historia })
    ]));

    var boardCol = h("div", { class: "board-col" });
    var sideCol = h("div", { class: "side-col" });
    app.appendChild(h("div", { class: "spread" }, [boardCol, sideCol]));

    // Selector 2D / 3D
    var toggle = null, btn2d, btn3d;
    if (C.tresD && window.Casa3D) {
      btn2d = h("button", { type: "button", "aria-pressed": "true", onclick: function () { cambiarVista("2d"); }, text: "Plano 2D" });
      btn3d = h("button", { type: "button", "aria-pressed": "false", onclick: function () { cambiarVista("3d"); }, text: "Casa 3D" });
      toggle = h("div", { class: "viewtoggle", role: "group", "aria-label": "Vista" }, [btn2d, btn3d]);
      boardCol.appendChild(toggle);
    }
    var boardWrap = h("div", { class: "board-wrap" });
    var stage = h("div", { class: "stage", hidden: true });
    var status = h("div", { class: "status", role: "status" });
    var legend = h("div", { class: "legend" }, [
      h("span", null, [h("i", { class: "sw ok" }), "se puede ocupar"]),
      h("span", null, [h("i", { class: "sw block" }), "no puede haber nadie"]),
      h("span", null, [h("i", { class: "sw void" }), "fuera del tablero"])
    ]);
    boardCol.appendChild(boardWrap);
    boardCol.appendChild(stage);
    boardCol.appendChild(status);
    boardCol.appendChild(legend);

    // Fichas y pistas
    var chipsBox = h("div", { class: "chips" });
    var cluesBox = h("ol", { class: "clues" });
    var tools = h("div", { class: "tools" }, [
      h("button", { class: "tool", type: "button", onclick: ayuda, text: "Ayuda: coloca a una persona" }),
      h("button", { class: "tool", type: "button", onclick: confirmarBorrar, text: "Empezar de nuevo" })
    ]);
    var tituloFichas = h("div", { class: "panel-title", text: "Fichas" });
    sideCol.appendChild(tituloFichas);
    sideCol.appendChild(chipsBox);
    sideCol.appendChild(h("div", { class: "panel-title", text: "Pistas" }));
    sideCol.appendChild(cluesBox);
    sideCol.appendChild(h("div", { class: "rule-note", text: C.reglaVictima }));
    sideCol.appendChild(tools);

    /* ----- tablero SVG ----- */
    var CS = 40;
    var L = C.tablero.grupos ? 48 : 4, T = 4;
    var W = L + N * CS + 4, H = T + N * CS + 4;
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Tablero del caso" });
    boardWrap.appendChild(svg);
    var defs = s("defs", {});
    var pat = s("pattern", { id: "rayas", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    pat.appendChild(s("rect", { width: 7, height: 7, style: "fill: var(--sheet)" }));
    pat.appendChild(s("line", { x1: 0, y1: 0, x2: 0, y2: 7, style: "stroke: var(--void); stroke-width: 2.4" }));
    defs.appendChild(pat);
    var tej = s("pattern", { id: "tejido", width: 6, height: 6, patternUnits: "userSpaceOnUse" });
    tej.appendChild(s("rect", { width: 6, height: 6, style: "fill: var(--rug)" }));
    tej.appendChild(s("path", { d: "M0 3 H6 M3 0 V6", style: "stroke: var(--rug-2); stroke-width: 1.2" }));
    defs.appendChild(tej);
    svg.appendChild(defs);
    var capaFija = s("g", {}), capaViva = s("g", {}), capaToque = s("g", {});
    svg.appendChild(capaFija); svg.appendChild(capaViva); svg.appendChild(capaToque);

    function cx(x) { return L + B.col(x) * CS; }
    function cy(x) { return T + B.fila(x) * CS; }

    (function pintarFijo() {
      var x, r, c;
      for (x = 0; x < B.total; x++) {
        var e = B.estanciaDe[x];
        capaFija.appendChild(s("rect", { x: cx(x), y: cy(x), width: CS, height: CS, style: "fill: " + (e === null ? "url(#rayas)" : TINTES[tinte[e]]) }));
      }
      // cuadrícula fina
      for (r = 0; r <= N; r++) capaFija.appendChild(s("line", { x1: L, y1: T + r * CS, x2: L + N * CS, y2: T + r * CS, style: "stroke: var(--pencil); stroke-opacity: 0.22; stroke-width: 0.6" }));
      for (c = 0; c <= N; c++) capaFija.appendChild(s("line", { x1: L + c * CS, y1: T, x2: L + c * CS, y2: T + N * CS, style: "stroke: var(--pencil); stroke-opacity: 0.22; stroke-width: 0.6" }));
      // muebles
      objetos.forEach(function (o) {
        var tipo = C.tablero.tipos[o.tipo], ocupable = !tipo.bloquea;
        var has = {};
        o.celdas.forEach(function (rc) { has[rc[0] + "," + rc[1]] = true; });
        var r0 = 99, r1 = -1, c0 = 99, c1 = -1, ins = 3.5;
        o.celdas.forEach(function (rc) {
          var rr = rc[0], cc = rc[1];
          r0 = Math.min(r0, rr); r1 = Math.max(r1, rr); c0 = Math.min(c0, cc); c1 = Math.max(c1, cc);
          var nn = has[(rr - 1) + "," + cc], ss = has[(rr + 1) + "," + cc], ww = has[rr + "," + (cc - 1)], ee = has[rr + "," + (cc + 1)];
          var x0 = L + cc * CS + (ww ? 0 : ins), x1 = L + (cc + 1) * CS - (ee ? 0 : ins);
          var y0 = T + rr * CS + (nn ? 0 : ins), y1 = T + (rr + 1) * CS - (ss ? 0 : ins);
          var relleno = TEXTILES[o.tipo] ? "url(#tejido)" : ocupable ? "var(--sheet)" : "var(--block)";
          capaFija.appendChild(s("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, style: "fill: " + relleno + "; fill-opacity: " + (ocupable && !TEXTILES[o.tipo] ? 0.55 : 1) }));
          var est = "stroke: " + (ocupable ? "var(--ink)" : "var(--pencil)") + "; stroke-width: 1.2" + (ocupable ? "; stroke-dasharray: 3 2.5" : "");
          if (!nn) capaFija.appendChild(s("line", { x1: x0, y1: y0, x2: x1, y2: y0, style: est }));
          if (!ss) capaFija.appendChild(s("line", { x1: x0, y1: y1, x2: x1, y2: y1, style: est }));
          if (!ww) capaFija.appendChild(s("line", { x1: x0, y1: y0, x2: x0, y2: y1, style: est }));
          if (!ee) capaFija.appendChild(s("line", { x1: x1, y1: y0, x2: x1, y2: y1, style: est }));
        });
        var lleno = o.celdas.length === (r1 - r0 + 1) * (c1 - c0 + 1);
        var em = EMOJI[o.tipo];
        if (o.tipo === "mesa") em = o.celdas.length > 1 ? "🍽️" : "☕";
        var sitios = lleno ? [[(r0 + r1 + 1) / 2, (c0 + c1 + 1) / 2, Math.min(r1 - r0 + 1, c1 - c0 + 1)]] : o.celdas.map(function (rc) { return [rc[0] + 0.5, rc[1] + 0.5, 1]; });
        if (TEXTILES[o.tipo]) return;
        sitios.forEach(function (p) {
          var px = L + p[1] * CS, py = T + p[0] * CS;
          if (em) capaFija.appendChild(s("text", { x: px, y: py + 1, "text-anchor": "middle", "dominant-baseline": "central", style: "font-size: " + (CS * 0.52 * Math.min(p[2], 1.8)) + "px" }, em));
          else capaFija.appendChild(s("text", { x: px, y: py + 1, "text-anchor": "middle", "dominant-baseline": "central", style: "fill: var(--ink); font: 600 9px var(--sans)" }, TEXTO_OBJ[o.tipo] || o.tipo));
        });
      });
      // paredes entre estancias
      for (x = 0; x < B.total; x++) {
        var e0 = B.estanciaDe[x];
        if (e0 === null) continue;
        r = B.fila(x); c = B.col(x);
        var X0 = cx(x), Y0 = cy(x);
        [[r - 1, c, X0, Y0, X0 + CS, Y0], [r + 1, c, X0, Y0 + CS, X0 + CS, Y0 + CS], [r, c - 1, X0, Y0, X0, Y0 + CS], [r, c + 1, X0 + CS, Y0, X0 + CS, Y0 + CS]].forEach(function (q) {
          var fuera = q[0] < 0 || q[0] >= N || q[1] < 0 || q[1] >= N;
          if (fuera || B.estanciaDe[q[0] * N + q[1]] !== e0) capaFija.appendChild(s("line", { x1: q[2], y1: q[3], x2: q[4], y2: q[5], style: "stroke: var(--ink); stroke-width: 2.6; stroke-linecap: square" }));
        });
      }
      // nombres de las estancias, en la casilla libre más cercana al centro
      B.estancias.forEach(function (e) {
        var celdas = [];
        for (var y = 0; y < B.total; y++) if (B.estanciaDe[y] === e) celdas.push(y);
        if (!celdas.length) return;
        var mr = 0, mc = 0;
        celdas.forEach(function (y) { mr += B.fila(y); mc += B.col(y); });
        mr /= celdas.length; mc /= celdas.length;
        var libres = celdas.filter(function (y) { return objetoDe[y] === undefined; });
        var cand = (libres.length ? libres : celdas).sort(function (a, b) {
          return (Math.pow(B.fila(a) - mr, 2) + Math.pow(B.col(a) - mc, 2)) - (Math.pow(B.fila(b) - mr, 2) + Math.pow(B.col(b) - mc, 2));
        })[0];
        var nombre = C.tablero.estancias[e].nombre;
        var lineas = nombre.length > 10 && nombre.indexOf(" ") > 0 ? [nombre.slice(0, nombre.lastIndexOf(" ")), nombre.slice(nombre.lastIndexOf(" ") + 1)] : [nombre];
        var yTxt = objetoDe[cand] !== undefined ? cy(cand) + 8 : cy(cand) + CS / 2 - (lineas.length - 1) * 5;
        var t = s("text", { x: cx(cand) + CS / 2, y: yTxt, "text-anchor": "middle", "dominant-baseline": "central", style: "fill: var(--ink); fill-opacity: 0.8; font: 700 9px var(--sans); letter-spacing: 0.02em; paint-order: stroke; stroke: var(--sheet); stroke-width: 2.4px; stroke-opacity: 0.7" });
        lineas.forEach(function (ln, i) { t.appendChild(s("tspan", { x: cx(cand) + CS / 2, dy: i ? 10 : 0 }, ln)); });
        capaFija.appendChild(t);
      });
      // plantas del edificio a la izquierda
      if (C.tablero.grupos) {
        var gr = C.tablero.grupos;
        gr.nombres.forEach(function (nm, gi) {
          var filas = []; gr.filas.forEach(function (gf, fi) { if (gf === gi) filas.push(fi); });
          var yc = T + (filas[0] + filas[filas.length - 1] + 1) / 2 * CS;
          capaFija.appendChild(s("text", { x: L - 8, y: yc, "text-anchor": "end", "dominant-baseline": "central", style: "fill: var(--pencil); font: 700 11px var(--mono)" }, nm));
        });
      }
      // zonas de toque
      for (x = 0; x < B.total; x++) {
        if (B.estanciaDe[x] === null) continue;
        capaToque.appendChild(s("rect", { x: cx(x), y: cy(x), width: CS, height: CS, class: "cell-hit", "data-x": x, style: "fill: transparent" }));
      }
    })();

    svg.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var xs = t.getAttribute("data-x");
      if (xs === null) return;
      tocar(Number(xs));
    });

    function quienEn(x) { for (var i = 0; i < n; i++) if (st.pos[i] === x) return i; return -1; }
    function nombreDe(i) { return personas[i].nombre; }
    function describe(x) {
      var e = B.estanciaDe[x];
      var txt = C.tablero.estancias[e].nombre;
      var oi = objetoDe[x];
      if (oi !== undefined) {
        var tp = C.tablero.tipos[objetos[oi].tipo];
        txt += " · " + tp.un.replace(/^(el|la|los|las|un|una|unos|unas) /, "") + (tp.bloquea ? " (aquí no puede haber nadie)" : " (se puede ocupar)");
      }
      return txt;
    }
    function info(html, warn) { status.innerHTML = html; status.className = "status" + (warn ? " warn" : ""); }
    function esc(t) { return String(t).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }

    function tocar(x) {
      if (B.estanciaDe[x] === null) return;
      var p = quienEn(x);
      if (p >= 0) {
        if (st.sel === p) {
          st.pos[p] = -1; st.sel = null;
          info("Has quitado a <b>" + esc(nombreDe(p)) + "</b> del tablero.");
        } else {
          st.sel = p;
          info("<b>" + esc(nombreDe(p)) + "</b> elegida para moverla: toca otra casilla, o tócala otra vez para quitarla.");
        }
      } else if (st.sel !== null) {
        if (!B.libre[x]) { info(esc(describe(x)) + ". Elige otra casilla para <b>" + esc(nombreDe(st.sel)) + "</b>.", true); return; }
        var q = st.sel;
        st.pos[q] = x; st.marcas.delete(x); st.sel = null;
        info("<b>" + esc(nombreDe(q)) + "</b>: " + esc(describe(x)) + ".");
      } else {
        if (!B.libre[x]) { info(esc(describe(x)) + "."); return; }
        if (st.marcas.has(x)) { st.marcas.delete(x); info("Has borrado el ✕ de " + esc(describe(x)) + "."); }
        else { st.marcas.add(x); info("Tachada: " + esc(describe(x)) + ". Elige una ficha para colocar a alguien."); }
      }
      despues();
    }
    function elegir(i) {
      st.sel = st.sel === i ? null : i;
      if (st.sel === null) info("Ninguna ficha elegida. Si tocas una casilla vacía, la tachas.");
      else info("<b>" + esc(nombreDe(i)) + "</b>: toca la casilla donde estaba.");
      repintar();
    }

    function despues() {
      st.malas = {};
      var todos = st.pos.every(function (x) { return x >= 0; });
      var eraResuelto = st.resuelto;
      if (todos) {
        if (M.solucionValida(B, K, st.pos)) {
          st.resuelto = true;
        } else {
          var mal = 0;
          for (var i = 0; i < n; i++) {
            var ok = K.atomos[i].every(function (a) { return M.atomoCierto(B, K, a, i, st.pos); });
            if (!ok) { st.malas[i] = true; mal++; }
          }
          var filas = {}, cols = {}, choque = false;
          st.pos.forEach(function (x) { if (filas[B.fila(x)] || cols[B.col(x)]) choque = true; filas[B.fila(x)] = cols[B.col(x)] = true; });
          var ev = B.estanciaDe[st.pos[K.victima]], enV = st.pos.filter(function (x) { return B.estanciaDe[x] === ev; }).length;
          var msg = "Están todos colocados, pero algo no cuadra: ";
          var partes = [];
          if (choque) partes.push("hay dos personas en la misma fila o columna");
          if (enV !== 2) partes.push("en la estancia de la víctima tiene que haber exactamente dos personas");
          if (mal) partes.push(mal === 1 ? "hay una pista que no se cumple (subrayada)" : "hay " + mal + " pistas que no se cumplen (subrayadas)");
          info(esc(msg + partes.join("; ") + "."), true);
        }
      }
      guardar("caso:" + id, { pos: st.pos, marcas: Array.from(st.marcas), resuelto: st.resuelto, ayudas: st.ayudas });
      repintar();
      if (st.resuelto && !eraResuelto) setTimeout(enhorabuena, 250);
    }

    function repintar() {
      // capa viva: sombras de filas y columnas ocupadas, marcas y fichas
      capaViva.innerHTML = "";
      var filas = {}, cols = {}, cuenta = {};
      st.pos.forEach(function (x) { if (x >= 0) { filas[B.fila(x)] = (filas[B.fila(x)] || 0) + 1; cols[B.col(x)] = (cols[B.col(x)] || 0) + 1; } });
      for (var x = 0; x < B.total; x++) {
        if (!B.libre[x] || quienEn(x) >= 0) continue;
        if (filas[B.fila(x)] || cols[B.col(x)]) capaViva.appendChild(s("rect", { x: cx(x) + 1, y: cy(x) + 1, width: CS - 2, height: CS - 2, style: "fill: var(--pencil); fill-opacity: 0.13" }));
        if (st.marcas.has(x)) {
          var m = 11, X = cx(x) + CS / 2, Y = cy(x) + CS / 2, est = "stroke: var(--pencil); stroke-width: 2.2; stroke-linecap: round";
          capaViva.appendChild(s("line", { x1: X - m, y1: Y - m, x2: X + m, y2: Y + m, style: est }));
          capaViva.appendChild(s("line", { x1: X + m, y1: Y - m, x2: X - m, y2: Y + m, style: est }));
        }
      }
      st.pos.forEach(function (x, i) {
        if (x < 0) return;
        var X = cx(x) + CS / 2, Y = cy(x) + CS / 2;
        var choque = filas[B.fila(x)] > 1 || cols[B.col(x)] > 1;
        if (st.sel === i) capaViva.appendChild(s("circle", { cx: X, cy: Y, r: CS * 0.47, style: "fill: var(--hl); stroke: var(--ink); stroke-width: 1.5" }));
        if (i === K.victima) capaViva.appendChild(s("circle", { cx: X, cy: Y, r: CS * 0.43, style: "fill: none; stroke: var(--bad); stroke-width: 2.4" }));
        if (choque) capaViva.appendChild(s("circle", { cx: X, cy: Y, r: CS * 0.45, style: "fill: none; stroke: var(--bad); stroke-width: 2; stroke-dasharray: 4 3" }));
        capaViva.appendChild(s("circle", { cx: X, cy: Y, r: CS * 0.36, style: "fill: " + COLORES[i % COLORES.length] + "; stroke: var(--sheet); stroke-width: 1.5" }));
        capaViva.appendChild(s("text", { x: X, y: Y + 0.5, "text-anchor": "middle", "dominant-baseline": "central", style: "fill: #fff; font: 700 12px var(--mono); pointer-events: none" }, personas[i].inicial));
      });
      // fichas
      chipsBox.innerHTML = "";
      personas.forEach(function (p, i) {
        var chip = h("button", { type: "button", class: "chip" + (st.pos[i] >= 0 ? " placed" : ""), "aria-pressed": String(st.sel === i), onclick: function () { elegir(i); } }, [
          h("span", { class: "disc" + (i === K.victima ? " victim" : ""), style: "background: " + COLORES[i % COLORES.length], text: p.inicial }),
          h("span", { class: "chip-name", text: p.nombre })
        ]);
        chipsBox.appendChild(chip);
      });
      // pistas
      cluesBox.innerHTML = "";
      personas.forEach(function (p, i) {
        var pista = pistaDe[p.id];
        var texto = pista ? pista.texto : (i === K.victima ? p.nombre + " es la víctima." : p.nombre + " no tiene pista.");
        var li = h("li", { class: "clue" + (st.sel === i ? " sel" : "") + (st.malas[i] ? " bad" : ""), onclick: function () { elegir(i); } }, [
          h("span", { class: "disc" + (i === K.victima ? " victim" : ""), style: "background: " + COLORES[i % COLORES.length], text: p.inicial }),
          h("span", { class: "clue-text" }, [texto, i === K.victima ? h("span", { class: "tag", text: "víctima" }) : null])
        ]);
        cluesBox.appendChild(li);
      });
      (C.generales || []).forEach(function (gg) {
        cluesBox.appendChild(h("li", { class: "clue" }, [h("span", { class: "disc", style: "background: var(--pencil)", text: "★" }), h("span", { class: "clue-text", text: gg.texto })]));
      });
      if (vista3d) vista3d.actualizar({ pos: st.pos, marcas: Array.from(st.marcas), sel: st.sel });
    }

    function ayuda() {
      var orden = (C.resolucion && C.resolucion.orden) || K.ids;
      for (var k = 0; k < orden.length; k++) {
        var i = K.idx[orden[k]];
        if (i === undefined) continue;
        var bien = imp.pos[i];
        if (st.pos[i] === bien) continue;
        var otro = quienEn(bien);
        if (otro >= 0) st.pos[otro] = -1;
        st.pos[i] = bien; st.marcas.delete(bien); st.sel = null; st.ayudas++;
        info("Te he colocado a <b>" + esc(nombreDe(i)) + "</b> en su sitio" + (otro >= 0 ? " (y he quitado a " + esc(nombreDe(otro)) + ", que estaba ahí)" : "") + ".");
        despues();
        return;
      }
      info("Todo el mundo está ya en su sitio.");
    }
    function confirmarBorrar() {
      abrirDialogo([
        h("h2", { text: "¿Empezar de nuevo?" }),
        h("p", { text: "Se quitan todas las fichas y los ✕ de este caso." }),
        h("div", { class: "actions" }, [
          h("button", { class: "tool", type: "button", onclick: cerrarDialogo, text: "Cancelar" }),
          h("button", { class: "primary", type: "button", onclick: function () {
            st.pos = personas.map(function () { return -1; }); st.marcas = new Set(); st.sel = null; st.resuelto = false; st.ayudas = 0;
            cerrarDialogo(); info("Tablero vacío. Elige una ficha para empezar."); despues();
          }, text: "Empezar de nuevo" })
        ])
      ]);
    }
    function siguiente() {
      var idx = entradas.indexOf(entrada);
      for (var k = idx + 1; k < entradas.length; k++) if (entradas[k].caso) return entradas[k];
      return null;
    }
    function enhorabuena() {
      var a = M.asesinoDe(B, K, st.pos);
      var est = C.tablero.estancias[B.estanciaDe[st.pos[K.victima]]];
      var vict = personas[K.victima], ases = personas[a];
      var sig = siguiente();
      var abreFinal = !!D.final && D.final.requiere === id;
      abrirDialogo([
        h("h2", { text: "¡Resuelto!" }),
        h("p", { class: "reveal", text: "Fue " + (ases.medio || ases.nombre) + ". Estaba a solas con " + (vict.medio || vict.nombre) + " " + est.en + "." }),
        C.remate ? h("p", { text: C.remate }) : null,
        st.ayudas ? h("p", { class: "case-sub", text: "Ayudas usadas: " + st.ayudas + "." }) : null,
        h("div", { class: "actions" }, [
          h("button", { class: "tool", type: "button", onclick: cerrarDialogo, text: "Ver el tablero" }),
          abreFinal ? h("button", { class: "primary", type: "button", onclick: function () { cerrarDialogo(); location.hash = "final"; }, text: "Abrir la última página" })
            : sig ? h("button", { class: "primary", type: "button", onclick: function () { cerrarDialogo(); location.hash = sig.caso.id; }, text: "Siguiente caso" })
            : h("button", { class: "primary", type: "button", onclick: function () { cerrarDialogo(); location.hash = ""; }, text: "Volver al índice" })
        ])
      ], "solved");
    }

    /* ----- vista 3D ----- */
    var vista3d = null;
    function cambiarVista(v) {
      if (v === st.vista) return;
      st.vista = v;
      btn2d.setAttribute("aria-pressed", String(v === "2d"));
      btn3d.setAttribute("aria-pressed", String(v === "3d"));
      boardWrap.hidden = v === "3d";
      legend.hidden = v === "3d";
      stage.hidden = v !== "3d";
      // En 3D las fichas van justo debajo de la casa, para no tener que bajar a buscarlas
      if (v === "3d") { boardCol.insertBefore(chipsBox, status); tituloFichas.hidden = true; }
      else { sideCol.insertBefore(chipsBox, tituloFichas.nextSibling); tituloFichas.hidden = false; }
      if (v === "3d") {
        if (!vista3d) {
          vista3d = window.Casa3D.montar(stage, {
            caso: C, B: B, colores: COLORES, victima: K.victima,
            onCelda: function (x) { tocar(x); },
            nombreEstancia: function (e) { return C.tablero.estancias[e].nombre; }
          });
        }
        vista3d.activar(true);
        vista3d.actualizar({ pos: st.pos, marcas: Array.from(st.marcas), sel: st.sel });
        info("Usa el círculo (o las flechas y WASD) para andar por la casa y arrastra para mirar. Con los botones de arriba saltas a cada habitación. Elige una ficha y toca una casilla para colocarla.");
      } else if (vista3d) {
        vista3d.activar(false);
        info("");
      }
    }

    actual = { destruir: function () { if (vista3d) { vista3d.destruir(); vista3d = null; } } };
    if (st.resuelto) info("Caso resuelto. Puedes repasarlo o empezar de nuevo.");
    else if (st.pos.every(function (x) { return x < 0; })) info("Elige una ficha y después toca la casilla donde estaba esa persona.");
    repintar();
    window.scrollTo(0, 0);
  }

  /* ---------- rutas ---------- */
  function ruta() {
    cerrarDialogo();
    var hsh = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (hsh && porId[hsh]) abrirCaso(hsh);
    else if (hsh === "final" && D.final) pintarFinal();
    else pintarIndice();
  }
  window.addEventListener("hashchange", ruta);
  ruta();
})();

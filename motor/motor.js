/*
 * Motor de casos de asesinato lógicos (estilo cuadrícula de sospechosos).
 * Código propio. Funciona con require() en Node y como <script> (window.Motor).
 *
 * Reglas del juego:
 *  - Tablero N × N. Cada casilla pertenece a una estancia o está fuera (vacía).
 *  - Los objetos ocupables (cama, sofá, silla, felpudo…) admiten a una persona;
 *    los que bloquean (mesa, planta, lavadora…) no.
 *  - Hay N personas: una por fila y una por columna.
 *  - En la estancia de la víctima hay exactamente dos personas: la víctima y su asesino.
 *  - «Junto a» = casilla vecina en horizontal o vertical, dentro de la misma estancia.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Motor = factory();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Azar con semilla (mulberry32, algoritmo de dominio público)         */
  /* ------------------------------------------------------------------ */
  function azar(semilla) {
    var a = semilla >>> 0;
    var f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.entero = function (n) { return Math.floor(f() * n); };
    f.uno = function (lista) { return lista[f.entero(lista.length)]; };
    f.barajar = function (lista) {
      for (var i = lista.length - 1; i > 0; i--) { var j = f.entero(i + 1); var t = lista[i]; lista[i] = lista[j]; lista[j] = t; }
      return lista;
    };
    f.ponderado = function (opciones) { // [{peso, ...}]
      var total = 0, i;
      for (i = 0; i < opciones.length; i++) total += opciones[i].peso;
      if (total <= 0) return null;
      var x = f() * total;
      for (i = 0; i < opciones.length; i++) { x -= opciones[i].peso; if (x < 0) return opciones[i]; }
      return opciones[opciones.length - 1];
    };
    return f;
  }

  /* ------------------------------------------------------------------ */
  /* Tablero                                                             */
  /* ------------------------------------------------------------------ */
  // def = { N, mapa: ["a a X …"], estancias: {clave: {nombre, en}}, tipos: {tipo: {...}},
  //         objetos: [{tipo, celdas: [[f, c], …]}], grupos?: {filas: [g por fila], en: [...], unidad: [sing, plur]},
  //         columnas?: {indice: "texto"}, pesos?: {clave: peso} }
  function crearTablero(def) {
    var N = def.N, total = N * N, i, r, c;
    var filas = def.mapa.map(function (s) { return s.trim().split(/\s+/); });
    if (filas.length !== N) throw new Error("El mapa no tiene " + N + " filas");
    var estanciaDe = new Array(total).fill(null);
    for (r = 0; r < N; r++) {
      if (filas[r].length !== N) throw new Error("La fila " + r + " no tiene " + N + " columnas");
      for (c = 0; c < N; c++) {
        var k = filas[r][c];
        if (k !== "X") {
          if (!def.estancias[k]) throw new Error("Estancia desconocida: " + k);
          estanciaDe[r * N + c] = k;
        }
      }
    }
    var objetoEn = new Array(total).fill(-1);
    var tipoEn = new Array(total).fill(null);
    (def.objetos || []).forEach(function (o, oi) {
      if (!def.tipos[o.tipo]) throw new Error("Tipo de objeto desconocido: " + o.tipo);
      o.celdas.forEach(function (rc) {
        var cel = rc[0] * N + rc[1];
        if (estanciaDe[cel] === null) throw new Error("Objeto fuera del tablero en " + rc);
        if (objetoEn[cel] >= 0) throw new Error("Dos objetos en " + rc);
        objetoEn[cel] = oi; tipoEn[cel] = o.tipo;
      });
    });
    var libre = new Array(total).fill(false);
    var libres = [];
    for (i = 0; i < total; i++) {
      libre[i] = estanciaDe[i] !== null && !(tipoEn[i] && def.tipos[tipoEn[i]].bloquea);
      if (libre[i]) libres.push(i);
    }
    var vecinas = [];
    for (i = 0; i < total; i++) {
      r = Math.floor(i / N); c = i % N;
      var v = [];
      if (r > 0) v.push(i - N);
      if (r < N - 1) v.push(i + N);
      if (c > 0) v.push(i - 1);
      if (c < N - 1) v.push(i + 1);
      vecinas.push(v);
    }
    // junto[i]: tipos de objeto en casillas vecinas de la misma estancia (sin contar el objeto sobre el que se está)
    var junto = [];
    var esquina = new Array(total).fill(false);
    for (i = 0; i < total; i++) {
      var s = new Set();
      if (estanciaDe[i] !== null) {
        vecinas[i].forEach(function (j) {
          if (estanciaDe[j] !== estanciaDe[i] || objetoEn[j] < 0) return;
          if (objetoEn[j] === objetoEn[i]) return;
          if (def.tipos[tipoEn[j]].junto === false) return;
          s.add(tipoEn[j]);
        });
        r = Math.floor(i / N); c = i % N;
        var arriba = r > 0 && estanciaDe[i - N] === estanciaDe[i];
        var abajo = r < N - 1 && estanciaDe[i + N] === estanciaDe[i];
        var izq = c > 0 && estanciaDe[i - 1] === estanciaDe[i];
        var der = c < N - 1 && estanciaDe[i + 1] === estanciaDe[i];
        esquina[i] = (!arriba || !abajo) && (!izq || !der);
      }
      junto.push(s);
    }
    var grupo = [];
    for (r = 0; r < N; r++) grupo.push(def.grupos ? def.grupos.filas[r] : r);
    var estancias = Object.keys(def.estancias);
    var celdasDe = {}, tiposDe = {};
    estancias.forEach(function (e) { celdasDe[e] = []; tiposDe[e] = new Set(); });
    for (i = 0; i < total; i++) {
      if (estanciaDe[i] === null) continue;
      if (libre[i]) celdasDe[estanciaDe[i]].push(i);
      if (tipoEn[i] && def.tipos[tipoEn[i]].junto !== false) tiposDe[estanciaDe[i]].add(tipoEn[i]);
    }
    return {
      def: def, N: N, total: total, estanciaDe: estanciaDe, objetoEn: objetoEn, tipoEn: tipoEn,
      libre: libre, libres: libres, junto: junto, esquina: esquina, grupo: grupo,
      estancias: estancias, celdasDe: celdasDe, tiposDe: tiposDe,
      fila: function (x) { return Math.floor(x / N); },
      col: function (x) { return x % N; }
    };
  }

  // ¿Caben k personas en la estancia (en filas y columnas distintas)?
  function caben(B, estancia, k) {
    var cs = B.celdasDe[estancia];
    if (k <= 1) return cs.length >= k;
    for (var a = 0; a < cs.length; a++)
      for (var b = a + 1; b < cs.length; b++)
        if (B.fila(cs[a]) !== B.fila(cs[b]) && B.col(cs[a]) !== B.col(cs[b])) return true;
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Átomos de pista                                                     */
  /* ------------------------------------------------------------------ */
  var RELACIONALES = { with: 1, alonewith: 1, rowOffset: 1, colOffset: 1 };

  function unarioOk(B, a, x) {
    switch (a.t) {
      case "room": return B.estanciaDe[x] === a.room;
      case "orroom": return a.rooms.indexOf(B.estanciaDe[x]) >= 0;
      case "notRoom": return B.estanciaDe[x] !== a.room;
      case "on": case "onlyon": return B.tipoEn[x] === a.obj;
      case "beside": case "onlyBeside": return B.junto[x].has(a.obj);
      case "notbeside": return !B.junto[x].has(a.obj);
      case "inCorner": case "cornerRoom": return B.esquina[x];
      case "notCorner": return !B.esquina[x];
      case "absRow": return B.grupo[B.fila(x)] === a.g;
      case "absCol": return B.col(x) === a.col;
      default: return true;
    }
  }
  // Restricción que la pista de otra persona impone a esta (p. ej. «era la única en una cama»)
  function ajenoOk(B, a, x) {
    if (a.t === "onlyon") return B.tipoEn[x] !== a.obj;
    if (a.t === "onlyBeside") return !B.junto[x].has(a.obj);
    return true;
  }
  function relacionOk(B, a, xPropia, xOtra) {
    switch (a.t) {
      case "with": case "alonewith": return B.estanciaDe[xPropia] === B.estanciaDe[xOtra];
      case "rowOffset": return B.grupo[B.fila(xPropia)] - B.grupo[B.fila(xOtra)] === a.d;
      case "colOffset": return B.col(xPropia) - B.col(xOtra) === a.d;
      default: return true;
    }
  }

  // Caso interno: { ids: [...], idx: {id: i}, victima: i, atomos: [[...] por persona], generales: [...] }
  function cuantosEn(B, pos, estancia) {
    var n = 0;
    for (var j = 0; j < pos.length; j++) if (B.estanciaDe[pos[j]] === estancia) n++;
    return n;
  }
  function atomoCierto(B, K, a, i, pos) {
    var x = pos[i];
    if (!unarioOk(B, a, x)) return false;
    var j, e = B.estanciaDe[x];
    switch (a.t) {
      case "onlyon":
        for (j = 0; j < pos.length; j++) if (j !== i && B.tipoEn[pos[j]] === a.obj) return false;
        return true;
      case "onlyBeside":
        for (j = 0; j < pos.length; j++) if (j !== i && B.junto[pos[j]].has(a.obj)) return false;
        return true;
      case "with": return relacionOk(B, a, x, pos[K.idx[a.other]]);
      case "alonewith": return relacionOk(B, a, x, pos[K.idx[a.other]]) && cuantosEn(B, pos, e) === 2;
      case "alone": case "cornerRoom": return cuantosEn(B, pos, e) === 1;
      case "rowOffset": case "colOffset": return relacionOk(B, a, x, pos[K.idx[a.other]]);
      default: return true;
    }
  }
  function generalCierta(B, K, g, pos) {
    if (g.t === "oneOnType") {
      var n = 0;
      for (var j = 0; j < pos.length; j++) if (B.tipoEn[pos[j]] === g.obj) n++;
      return n === 1;
    }
    if (g.t === "noEmptyRoom") {
      return B.estancias.every(function (e) { return B.celdasDe[e].length === 0 || cuantosEn(B, pos, e) > 0; });
    }
    return true;
  }
  function solucionValida(B, K, pos) {
    var n = pos.length, fs = {}, cs = {}, i;
    for (i = 0; i < n; i++) {
      if (!B.libre[pos[i]]) return false;
      var f = B.fila(pos[i]), c = B.col(pos[i]);
      if (fs[f] || cs[c]) return false;
      fs[f] = cs[c] = true;
    }
    if (cuantosEn(B, pos, B.estanciaDe[pos[K.victima]]) !== 2) return false;
    for (i = 0; i < n; i++)
      for (var k = 0; k < K.atomos[i].length; k++)
        if (!atomoCierto(B, K, K.atomos[i][k], i, pos)) return false;
    for (i = 0; i < K.generales.length; i++) if (!generalCierta(B, K, K.generales[i], pos)) return false;
    return true;
  }
  function asesinoDe(B, K, pos) {
    var e = B.estanciaDe[pos[K.victima]];
    for (var j = 0; j < pos.length; j++) if (j !== K.victima && B.estanciaDe[pos[j]] === e) return j;
    return -1;
  }

  function candidatosIniciales(B, K) {
    var n = K.ids.length;
    var out = [];
    for (var i = 0; i < n; i++) {
      var lista = [];
      for (var t = 0; t < B.libres.length; t++) {
        var x = B.libres[t], ok = true, k, j;
        for (k = 0; ok && k < K.atomos[i].length; k++) ok = unarioOk(B, K.atomos[i][k], x);
        for (j = 0; ok && j < n; j++) {
          if (j === i) continue;
          for (k = 0; ok && k < K.atomos[j].length; k++) ok = ajenoOk(B, K.atomos[j][k], x);
        }
        if (ok) lista.push(x);
      }
      out.push(lista);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Contador de soluciones (vuelta atrás, la persona más restringida primero) */
  /* ------------------------------------------------------------------ */
  function contarSoluciones(B, K, opciones) {
    opciones = opciones || {};
    var tope = opciones.tope || 2;
    var presupuesto = opciones.presupuesto || 60000;
    var n = K.ids.length, N = B.N;
    var cand = candidatosIniciales(B, K);
    var pos = new Array(n).fill(-1);
    var filaUsada = new Uint8Array(N), colUsada = new Uint8Array(N);
    var enEstancia = {};
    B.estancias.forEach(function (e) { enEstancia[e] = []; });
    var solo = new Array(n).fill(false), pareja = new Array(n).fill(-1);
    var rel = []; for (var q = 0; q < n; q++) rel.push([]);
    K.atomos.forEach(function (as, i) {
      as.forEach(function (a) {
        if (a.t === "alone" || a.t === "cornerRoom") solo[i] = true;
        if (RELACIONALES[a.t]) {
          var j = K.idx[a.other];
          rel[i].push({ a: a, propia: i, otra: j });
          rel[j].push({ a: a, propia: i, otra: j });
          if (a.t === "alonewith") { pareja[i] = j; pareja[j] = i; }
        }
      });
    });
    var V = K.victima;
    var nodos = 0, abortado = false, soluciones = [];

    function vale(i, x) {
      var e = B.estanciaDe[x], dentro = enEstancia[e], k;
      if (solo[i] && dentro.length > 0) return false;
      for (k = 0; k < dentro.length; k++) {
        var j = dentro[k];
        if (solo[j]) return false;
        if (pareja[j] >= 0 && pareja[j] !== i) return false;
        if (pareja[i] >= 0 && j !== pareja[i]) return false;
      }
      if (i === V && dentro.length >= 2) return false;
      if (dentro.length >= 2 && dentro.indexOf(V) >= 0) return false;
      for (k = 0; k < rel[i].length; k++) {
        var R = rel[i][k], otra = R.propia === i ? R.otra : R.propia;
        if (pos[otra] < 0) continue;
        var xp = R.propia === i ? x : pos[R.propia];
        var xo = R.propia === i ? pos[R.otra] : x;
        if (!relacionOk(B, R.a, xp, xo)) return false;
      }
      return true;
    }
    function buscar(colocadas) {
      if (abortado || soluciones.length >= tope) return;
      if (++nodos > presupuesto) { abortado = true; return; }
      if (colocadas === n) {
        if (solucionValida(B, K, pos)) soluciones.push(pos.slice());
        return;
      }
      var mejor = -1, mejorOps = null;
      var filaCubierta = new Uint8Array(N), colCubierta = new Uint8Array(N);
      for (var i = 0; i < n; i++) {
        if (pos[i] >= 0) continue;
        var ops = [];
        var ci = cand[i];
        for (var t = 0; t < ci.length; t++) {
          var x = ci[t];
          if (filaUsada[B.fila(x)] || colUsada[B.col(x)]) continue;
          if (!vale(i, x)) continue;
          ops.push(x);
          filaCubierta[B.fila(x)] = 1; colCubierta[B.col(x)] = 1;
        }
        if (ops.length === 0) return;
        if (!mejorOps || ops.length < mejorOps.length) { mejor = i; mejorOps = ops; }
      }
      for (var f = 0; f < N; f++) if (!filaUsada[f] && !filaCubierta[f]) return;
      for (var c = 0; c < N; c++) if (!colUsada[c] && !colCubierta[c]) return;
      for (var k = 0; k < mejorOps.length; k++) {
        var y = mejorOps[k], fy = B.fila(y), cy = B.col(y), ey = B.estanciaDe[y];
        pos[mejor] = y; filaUsada[fy] = 1; colUsada[cy] = 1; enEstancia[ey].push(mejor);
        buscar(colocadas + 1);
        enEstancia[ey].pop(); filaUsada[fy] = 0; colUsada[cy] = 0; pos[mejor] = -1;
        if (abortado || soluciones.length >= tope) return;
      }
    }
    buscar(0);
    return { cuantas: soluciones.length, soluciones: soluciones, abortado: abortado, nodos: nodos };
  }

  /* ------------------------------------------------------------------ */
  /* Resolutor lógico (pasos que haría una persona)                      */
  /* ------------------------------------------------------------------ */
  var BASICAS = ["single", "line", "alone", "with", "alonewith", "victim", "offset", "general", "must"];
  var AVANZADAS = ["pair", "xblock", "last"];
  var PERMITIDAS = {
    facil: BASICAS,
    medio: BASICAS.concat(["pair"]),
    dificil: BASICAS.concat(AVANZADAS)
  };

  function Estado(B, K) {
    this.B = B; this.K = K;
    var n = K.ids.length;
    this.c = []; this.n = [];
    for (var i = 0; i < n; i++) { this.c.push(new Uint8Array(B.total)); this.n.push(0); }
    this.colocada = new Array(n).fill(false);
    this.orden = [];
  }
  Estado.prototype.copia = function () {
    var e = Object.create(Estado.prototype);
    e.B = this.B; e.K = this.K;
    e.c = this.c.map(function (a) { return a.slice(); });
    e.n = this.n.slice(); e.colocada = this.colocada.slice(); e.orden = this.orden.slice();
    return e;
  };
  Estado.prototype.quita = function (i, x) {
    if (this.c[i][x]) { this.c[i][x] = 0; this.n[i]--; return 1; }
    return 0;
  };
  Estado.prototype.celdas = function (i) {
    var out = [], a = this.c[i];
    for (var x = 0; x < a.length; x++) if (a[x]) out.push(x);
    return out;
  };
  Estado.prototype.estancias = function (i) {
    var s = new Set(), a = this.c[i], B = this.B;
    for (var x = 0; x < a.length; x++) if (a[x]) s.add(B.estanciaDe[x]);
    return s;
  };
  Estado.prototype.estanciaSegura = function (i) {
    var s = this.estancias(i);
    return s.size === 1 ? s.values().next().value : null;
  };
  Estado.prototype.quitaEstancia = function (i, e) {
    var B = this.B, k = 0;
    B.celdasDe[e].forEach(function (x) { k += this.quita(i, x); }, this);
    return k;
  };
  Estado.prototype.dejaSolo = function (i, filtro) {
    var k = 0, a = this.c[i];
    for (var x = 0; x < a.length; x++) if (a[x] && !filtro(x)) k += this.quita(i, x);
    return k;
  };
  Estado.prototype.contradiccion = function () {
    var n = this.n.length, N = this.B.N, B = this.B;
    for (var i = 0; i < n; i++) if (this.n[i] === 0) return true;
    var fc = new Uint8Array(N), cc = new Uint8Array(N);
    for (i = 0; i < n; i++) {
      var a = this.c[i];
      for (var x = 0; x < a.length; x++) if (a[x]) { fc[B.fila(x)] = 1; cc[B.col(x)] = 1; }
    }
    for (var f = 0; f < N; f++) if (!fc[f] || !cc[f]) return true;
    return false;
  };
  Estado.prototype.resuelto = function () {
    for (var i = 0; i < this.n.length; i++) if (this.n[i] !== 1) return false;
    return true;
  };

  function preparar(B, K) {
    var E = new Estado(B, K);
    var ini = candidatosIniciales(B, K);
    for (var i = 0; i < ini.length; i++) ini[i].forEach(function (x) { E.c[i][x] = 1; E.n[i]++; });
    return E;
  }

  // Cada técnica intenta UNA deducción; devuelve el paso o null.
  var TECNICAS = {
    single: function (E) {
      var B = E.B, n = E.n.length;
      for (var i = 0; i < n; i++) {
        if (E.colocada[i] || E.n[i] !== 1) continue;
        var x = E.celdas(i)[0], k = 0;
        for (var j = 0; j < n; j++) {
          if (j === i) continue;
          for (var t = 0; t < B.N; t++) { k += E.quita(j, B.fila(x) * B.N + t); k += E.quita(j, t * B.N + B.col(x)); }
        }
        E.colocada[i] = true; E.orden.push(i);
        return { tec: "single", persona: i, celda: x, quitadas: k };
      }
      return null;
    },
    line: function (E) {
      var B = E.B, n = E.n.length, N = B.N, i, j, t, k;
      // Una persona cuyas casillas están todas en una fila (o columna): nadie más puede estar ahí
      for (i = 0; i < n; i++) {
        if (E.colocada[i]) continue;
        var cs = E.celdas(i);
        var f0 = B.fila(cs[0]), c0 = B.col(cs[0]);
        var mismaF = cs.every(function (x) { return B.fila(x) === f0; });
        var mismaC = cs.every(function (x) { return B.col(x) === c0; });
        if (mismaF) {
          k = 0;
          for (j = 0; j < n; j++) if (j !== i) for (t = 0; t < N; t++) k += E.quita(j, f0 * N + t);
          if (k) return { tec: "line", persona: i, fila: f0, quitadas: k };
        }
        if (mismaC) {
          k = 0;
          for (j = 0; j < n; j++) if (j !== i) for (t = 0; t < N; t++) k += E.quita(j, t * N + c0);
          if (k) return { tec: "line", persona: i, columna: c0, quitadas: k };
        }
      }
      // Una fila (o columna) a la que solo puede ir una persona
      for (var eje = 0; eje < 2; eje++) {
        for (var L = 0; L < N; L++) {
          var quien = [];
          for (i = 0; i < n; i++) {
            for (t = 0; t < N; t++) {
              var x = eje === 0 ? L * N + t : t * N + L;
              if (E.c[i][x]) { quien.push(i); break; }
            }
          }
          if (quien.length === 1) {
            i = quien[0];
            k = E.dejaSolo(i, function (x) { return (eje === 0 ? B.fila(x) : B.col(x)) === L; });
            if (k) return { tec: "line", persona: i, unica: true, eje: eje === 0 ? "fila" : "columna", linea: L, quitadas: k };
          }
        }
      }
      return null;
    },
    alone: function (E) {
      var K = E.K, n = E.n.length;
      for (var i = 0; i < n; i++) {
        var esSolo = K.atomos[i].some(function (a) { return a.t === "alone" || a.t === "cornerRoom"; });
        if (!esSolo) continue;
        var e = E.estanciaSegura(i), k = 0, j;
        if (e !== null) {
          for (j = 0; j < n; j++) if (j !== i) k += E.quitaEstancia(j, e);
          if (k) return { tec: "alone", persona: i, estancia: e, quitadas: k };
        }
        for (j = 0; j < n; j++) {
          if (j === i) continue;
          var ej = E.estanciaSegura(j);
          if (ej !== null) { k = E.quitaEstancia(i, ej); if (k) return { tec: "alone", persona: i, por: j, estancia: ej, quitadas: k }; }
        }
      }
      return null;
    },
    with: function (E) {
      var K = E.K, n = E.n.length;
      for (var i = 0; i < n; i++) {
        for (var q = 0; q < K.atomos[i].length; q++) {
          var a = K.atomos[i][q];
          if (a.t !== "with" && a.t !== "alonewith") continue;
          var j = K.idx[a.other];
          var ei = E.estancias(i), ej = E.estancias(j), B = E.B;
          var k = E.dejaSolo(i, function (x) { return ej.has(B.estanciaDe[x]); });
          k += E.dejaSolo(j, function (x) { return ei.has(B.estanciaDe[x]); });
          if (k) return { tec: "with", persona: i, con: j, quitadas: k };
        }
      }
      return null;
    },
    alonewith: function (E) {
      var K = E.K, n = E.n.length;
      for (var i = 0; i < n; i++) {
        for (var q = 0; q < K.atomos[i].length; q++) {
          var a = K.atomos[i][q];
          if (a.t !== "alonewith") continue;
          var j = K.idx[a.other], k = 0, r;
          var e = E.estanciaSegura(i);
          if (e === null) e = E.estanciaSegura(j);
          if (e !== null) {
            for (r = 0; r < n; r++) if (r !== i && r !== j) k += E.quitaEstancia(r, e);
            if (k) return { tec: "alonewith", persona: i, con: j, estancia: e, quitadas: k };
          }
          for (r = 0; r < n; r++) {
            if (r === i || r === j) continue;
            var er = E.estanciaSegura(r);
            if (er !== null) {
              k = E.quitaEstancia(i, er) + E.quitaEstancia(j, er);
              if (k) return { tec: "alonewith", persona: i, con: j, por: r, estancia: er, quitadas: k };
            }
          }
        }
      }
      return null;
    },
    victim: function (E) {
      var K = E.K, B = E.B, n = E.n.length, V = K.victima, j, k;
      var posibles = Array.from(E.estancias(V));
      for (var t = 0; t < posibles.length; t++) {
        var e = posibles[t], pueden = [], seguros = [];
        for (j = 0; j < n; j++) {
          if (j === V) continue;
          var ej = E.estancias(j);
          if (ej.has(e)) { pueden.push(j); if (ej.size === 1) seguros.push(j); }
        }
        if (pueden.length === 0 || seguros.length >= 2) {
          k = E.quitaEstancia(V, e);
          if (k) return { tec: "victim", estancia: e, descartada: true, quitadas: k };
        }
      }
      var ev = E.estanciaSegura(V);
      if (ev !== null) {
        var pu = [], se = [];
        for (j = 0; j < n; j++) {
          if (j === V) continue;
          var es = E.estancias(j);
          if (es.has(ev)) { pu.push(j); if (es.size === 1) se.push(j); }
        }
        if (se.length === 1) {
          k = 0;
          for (j = 0; j < n; j++) if (j !== V && j !== se[0]) k += E.quitaEstancia(j, ev);
          if (k) return { tec: "victim", estancia: ev, asesino: se[0], quitadas: k };
        }
        if (pu.length === 1) {
          k = E.dejaSolo(pu[0], function (x) { return B.estanciaDe[x] === ev; });
          if (k) return { tec: "victim", estancia: ev, asesino: pu[0], quitadas: k };
        }
      }
      return null;
    },
    offset: function (E) {
      var K = E.K, B = E.B, n = E.n.length;
      for (var i = 0; i < n; i++) {
        for (var q = 0; q < K.atomos[i].length; q++) {
          var a = K.atomos[i][q];
          if (a.t !== "rowOffset" && a.t !== "colOffset") continue;
          var j = K.idx[a.other];
          var ci = E.celdas(i), cj = E.celdas(j);
          var k = E.dejaSolo(i, function (x) { return cj.some(function (y) { return relacionOk(B, a, x, y); }); });
          k += E.dejaSolo(j, function (y) { return ci.some(function (x) { return relacionOk(B, a, x, y); }); });
          if (k) return { tec: "offset", persona: i, con: j, quitadas: k };
        }
      }
      return null;
    },
    general: function (E) {
      var K = E.K, B = E.B, n = E.n.length, j, k;
      for (var g = 0; g < K.generales.length; g++) {
        var G = K.generales[g];
        if (G.t === "oneOnType") {
          var pueden = [], seguro = -1;
          for (j = 0; j < n; j++) {
            var cs = E.celdas(j);
            var algun = cs.some(function (x) { return B.tipoEn[x] === G.obj; });
            if (algun) pueden.push(j);
            if (cs.every(function (x) { return B.tipoEn[x] === G.obj; })) seguro = j;
          }
          if (seguro >= 0) {
            k = 0;
            for (j = 0; j < n; j++) if (j !== seguro) k += E.dejaSolo(j, function (x) { return B.tipoEn[x] !== G.obj; });
            if (k) return { tec: "general", persona: seguro, quitadas: k };
          }
          if (pueden.length === 1) {
            k = E.dejaSolo(pueden[0], function (x) { return B.tipoEn[x] === G.obj; });
            if (k) return { tec: "general", persona: pueden[0], quitadas: k };
          }
        }
        if (G.t === "noEmptyRoom") {
          for (var t = 0; t < B.estancias.length; t++) {
            var e = B.estancias[t];
            if (!B.celdasDe[e].length) continue;
            var pu = [];
            for (j = 0; j < n; j++) if (E.estancias(j).has(e)) pu.push(j);
            if (pu.length === 1) {
              k = E.dejaSolo(pu[0], function (x) { return B.estanciaDe[x] === e; });
              if (k) return { tec: "general", persona: pu[0], estancia: e, quitadas: k };
            }
          }
        }
      }
      return null;
    },
    must: function (E) {
      var B = E.B, n = E.n.length;
      for (var i = 0; i < n; i++) {
        if (E.colocada[i]) continue;
        var cs = E.celdas(i);
        for (var t = 0; t < cs.length; t++) {
          var x = cs[t], fx = B.fila(x), cx = B.col(x);
          for (var j = 0; j < n; j++) {
            if (j === i) continue;
            var cj = E.celdas(j);
            if (cj.every(function (y) { return B.fila(y) === fx || B.col(y) === cx; })) {
              E.quita(i, x);
              return { tec: "must", persona: i, celda: x, porque: j, quitadas: 1 };
            }
          }
        }
      }
      return null;
    },
    pair: function (E) {
      var B = E.B, n = E.n.length, N = B.N;
      var libres = [];
      for (var i = 0; i < n; i++) if (!E.colocada[i]) libres.push(i);
      for (var eje = 0; eje < 2; eje++) {
        var lineasDe = libres.map(function (i) {
          var s = new Set();
          E.celdas(i).forEach(function (x) { s.add(eje === 0 ? B.fila(x) : B.col(x)); });
          return s;
        });
        for (var tam = 2; tam <= 3; tam++) {
          var res = subconjuntos(libres.length, tam, function (sub) {
            var u = new Set();
            sub.forEach(function (a) { lineasDe[a].forEach(function (l) { u.add(l); }); });
            if (u.size !== tam) return null;
            var quienes = sub.map(function (a) { return libres[a]; }), k = 0;
            for (var j = 0; j < n; j++) {
              if (quienes.indexOf(j) >= 0) continue;
              k += E.dejaSolo(j, function (x) { return !u.has(eje === 0 ? B.fila(x) : B.col(x)); });
            }
            return k ? { tec: "pair", personas: quienes, eje: eje === 0 ? "fila" : "columna", lineas: Array.from(u), quitadas: k } : null;
          });
          if (res) return res;
        }
      }
      return null;
    },
    xblock: function (E) {
      var B = E.B, n = E.n.length, N = B.N;
      for (var eje = 0; eje < 2; eje++) {
        var lineas = [];
        for (var L = 0; L < N; L++) lineas.push(L);
        var quienEn = lineas.map(function (L) {
          var s = new Set();
          for (var i = 0; i < n; i++) {
            for (var t = 0; t < N; t++) {
              var x = eje === 0 ? L * N + t : t * N + L;
              if (E.c[i][x]) { s.add(i); break; }
            }
          }
          return s;
        });
        for (var tam = 2; tam <= 3; tam++) {
          var res = subconjuntos(N, tam, function (sub) {
            var u = new Set();
            sub.forEach(function (L) { quienEn[L].forEach(function (i) { u.add(i); }); });
            if (u.size !== tam) return null;
            var k = 0;
            u.forEach(function (i) {
              k += E.dejaSolo(i, function (x) { return sub.indexOf(eje === 0 ? B.fila(x) : B.col(x)) >= 0; });
            });
            return k ? { tec: "xblock", personas: Array.from(u), eje: eje === 0 ? "fila" : "columna", lineas: sub.slice(), quitadas: k } : null;
          });
          if (res) return res;
        }
      }
      return null;
    },
    last: function (E) {
      var n = E.n.length;
      for (var i = 0; i < n; i++) {
        if (E.colocada[i]) continue;
        var cs = E.celdas(i);
        for (var t = 0; t < cs.length; t++) {
          var prueba = E.copia();
          prueba.dejaSolo(i, function (x) { return x === cs[t]; });
          if (propagar(prueba, BASICAS, 200)) {
            E.quita(i, cs[t]);
            return { tec: "last", persona: i, celda: cs[t], quitadas: 1 };
          }
        }
      }
      return null;
    }
  };

  function subconjuntos(total, tam, fn) {
    var sub = [];
    function rec(desde) {
      if (sub.length === tam) return fn(sub.slice());
      for (var a = desde; a < total; a++) {
        sub.push(a);
        var r = rec(a + 1);
        sub.pop();
        if (r) return r;
      }
      return null;
    }
    return rec(0);
  }

  // Aplica técnicas hasta que no avance; devuelve true si llega a contradicción.
  function propagar(E, permitidas, limite) {
    for (var paso = 0; paso < limite; paso++) {
      if (E.contradiccion()) return true;
      var avance = false;
      for (var t = 0; t < permitidas.length; t++) {
        if (TECNICAS[permitidas[t]](E)) { avance = true; break; }
      }
      if (!avance) return E.contradiccion();
    }
    return E.contradiccion();
  }

  function resolver(B, K, dificultad) {
    var permitidas = PERMITIDAS[dificultad] || PERMITIDAS.dificil;
    var E = preparar(B, K);
    var pasos = [{ tec: "setup" }];
    var fijasAlEmpezar = 0;
    for (var i = 0; i < E.n.length; i++) if (E.n[i] === 1) fijasAlEmpezar++;
    var usadas = {};
    var contradiccion = false;
    for (var vuelta = 0; vuelta < 2000; vuelta++) {
      if (E.contradiccion()) { contradiccion = true; break; }
      var paso = null;
      for (var t = 0; t < permitidas.length && !paso; t++) paso = TECNICAS[permitidas[t]](E);
      if (!paso) break;
      pasos.push(paso);
      usadas[paso.tec] = (usadas[paso.tec] || 0) + 1;
    }
    // Las colocaciones que queden por anotar (personas ya fijadas)
    for (i = 0; i < E.n.length; i++) if (!E.colocada[i] && E.n[i] === 1) { E.colocada[i] = true; E.orden.push(i); }
    var resuelto = !contradiccion && E.resuelto();
    var pos = resuelto ? E.c.map(function (a) { return a.indexOf(1); }) : null;
    var asesino = resuelto ? asesinoDe(B, K, pos) : -1;
    if (resuelto) pasos.push({ tec: "verdict", asesino: asesino });
    var avanzadas = AVANZADAS.filter(function (a) { return usadas[a]; });
    return {
      resuelto: resuelto, contradiccion: contradiccion, pasos: pasos, usadas: usadas, avanzadas: avanzadas,
      orden: E.orden.slice(), fijasAlEmpezar: fijasAlEmpezar, pos: pos, asesino: asesino,
      atascadas: resuelto ? [] : E.n.map(function (c, i) { return c > 1 ? i : -1; }).filter(function (i) { return i >= 0; })
    };
  }

  /* ------------------------------------------------------------------ */
  /* Generador                                                           */
  /* ------------------------------------------------------------------ */
  var PESOS = {
    facil:   { room: 4, on: 3, onlyon: 3, beside: 3.5, onlyBeside: 1.5, with: 2.5, alonewith: 2.5, alone: 3, cornerRoom: 1,
               inCorner: 1, notCorner: 0.6, absRow: 1, absCol: 0.3, rowOffset: 0.6, colOffset: 0, notbeside: 0.4, notRoom: 0.8, orroom: 0.3 },
    medio:   { room: 2, on: 2.5, onlyon: 3, beside: 4, onlyBeside: 2, with: 2, alonewith: 2.2, alone: 2, cornerRoom: 1.2,
               inCorner: 1.5, notCorner: 1.2, absRow: 1, absCol: 0.4, rowOffset: 0.8, colOffset: 0, notbeside: 1, notRoom: 1.2, orroom: 0.5 },
    dificil: { room: 1.2, on: 1.8, onlyon: 3, beside: 4, onlyBeside: 2, with: 1, alonewith: 2, alone: 1.8, cornerRoom: 1.2,
               inCorner: 1.5, notCorner: 1.8, absRow: 0.8, absCol: 0.4, rowOffset: 1, colOffset: 0, notbeside: 2.2, notRoom: 1.4, orroom: 0.6 }
  };
  var POSICIONALES = { absCol: 1, rowOffset: 1, colOffset: 1 };

  function esPosicional(B, a) {
    return !!POSICIONALES[a.t] || (a.t === "absRow" && !B.def.grupos);
  }

  // Todas las pistas ciertas para la persona i en la solución pos, con su peso.
  function pistasCiertas(B, K, pos, i, pesos) {
    if (i === K.victima) return [];
    var x = pos[i], e = B.estanciaDe[x], n = pos.length, V = K.victima, j;
    var tipos = B.def.tipos;
    var enE = []; for (j = 0; j < n; j++) if (B.estanciaDe[pos[j]] === e) enE.push(j);
    var out = [];
    function mete(clave, atomo, peso) { if (peso > 0) out.push({ clave: clave, atomo: atomo, peso: peso }); }
    mete("room", { t: "room", room: e }, pesos.room);
    var otras = B.estancias.filter(function (o) { return o !== e && B.celdasDe[o].length; });
    otras.forEach(function (o) {
      mete("notRoom", { t: "notRoom", room: o }, pesos.notRoom / otras.length);
      mete("orroom", { t: "orroom", rooms: [e, o] }, pesos.orroom / otras.length);
    });
    var tipo = B.tipoEn[x];
    if (tipo && !tipos[tipo].bloquea) {
      mete("on", { t: "on", obj: tipo }, pesos.on);
      var nadieMas = true;
      for (j = 0; j < n; j++) if (j !== i && B.tipoEn[pos[j]] === tipo) nadieMas = false;
      if (nadieMas) mete("onlyon", { t: "onlyon", obj: tipo }, pesos.onlyon);
    }
    var junto = Array.from(B.junto[x]);
    junto.forEach(function (t) {
      mete("beside", { t: "beside", obj: t }, pesos.beside / junto.length);
      var solo = true;
      for (j = 0; j < n; j++) if (j !== i && B.junto[pos[j]].has(t)) solo = false;
      if (solo) mete("onlyBeside", { t: "onlyBeside", obj: t }, pesos.onlyBeside / junto.length);
    });
    var noJunto = Array.from(B.tiposDe[e]).filter(function (t) { return !B.junto[x].has(t); });
    noJunto.forEach(function (t) { mete("notbeside", { t: "notbeside", obj: t }, pesos.notbeside / noJunto.length); });
    var acompanantes = enE.filter(function (j) { return j !== i && j !== V; });
    if (acompanantes.length) mete("with", { t: "with", other: K.ids[acompanantes[0]] }, pesos.with);
    if (enE.length === 2 && acompanantes.length === 1 && caben(B, e, 3))
      mete("alonewith", { t: "alonewith", other: K.ids[acompanantes[0]] }, pesos.alonewith);
    if (enE.length === 1 && caben(B, e, 2)) {
      mete("alone", { t: "alone" }, pesos.alone);
      if (B.esquina[x]) mete("cornerRoom", { t: "cornerRoom" }, pesos.cornerRoom);
    }
    if (B.esquina[x]) mete("inCorner", { t: "inCorner" }, pesos.inCorner);
    else mete("notCorner", { t: "notCorner" }, pesos.notCorner);
    var f = B.fila(x), c = B.col(x), N = B.N;
    if (B.def.grupos || f === 0 || f === N - 1) mete("absRow", { t: "absRow", g: B.grupo[f] }, pesos.absRow / (B.def.grupos ? 3 : 6));
    if (c === 0 || c === N - 1) mete("absCol", { t: "absCol", col: c }, pesos.absCol / 6);
    var otrosNoV = []; for (j = 0; j < n; j++) if (j !== i && j !== V) otrosNoV.push(j);
    otrosNoV.forEach(function (j) {
      var dg = B.grupo[f] - B.grupo[B.fila(pos[j])], dc = c - B.col(pos[j]);
      if (dg) mete("rowOffset", { t: "rowOffset", other: K.ids[j], d: dg }, pesos.rowOffset * 0.15 / otrosNoV.length);
      if (dc) mete("colOffset", { t: "colOffset", other: K.ids[j], d: dc }, pesos.colOffset * 0.15 / otrosNoV.length);
    });
    return out;
  }

  var INCOMPATIBLES = [["on", "onlyon"], ["with", "alonewith"], ["alone", "cornerRoom"], ["alone", "alonewith"], ["alone", "with"],
    ["room", "orroom"], ["room", "notRoom"], ["inCorner", "cornerRoom"], ["inCorner", "notCorner"], ["beside", "onlyBeside"],
    ["room", "absRow"]];
  function compatible(lista, a) {
    for (var k = 0; k < lista.length; k++) {
      var b = lista[k];
      if (b.t === a.t) return false;
      for (var q = 0; q < INCOMPATIBLES.length; q++) {
        var par = INCOMPATIBLES[q];
        if ((par[0] === a.t && par[1] === b.t) || (par[1] === a.t && par[0] === b.t)) return false;
      }
    }
    return true;
  }

  function colocarSolucion(B, n, V, A, lugar, R) {
    var celdasL = B.celdasDe[lugar].slice();
    var pares = [];
    for (var a = 0; a < celdasL.length; a++)
      for (var b = 0; b < celdasL.length; b++)
        if (a !== b && B.fila(celdasL[a]) !== B.fila(celdasL[b]) && B.col(celdasL[a]) !== B.col(celdasL[b])) pares.push([celdasL[a], celdasL[b]]);
    R.barajar(pares);
    var fuera = B.libres.filter(function (x) { return B.estanciaDe[x] !== lugar; });
    for (var p = 0; p < Math.min(pares.length, 40); p++) {
      var pos = new Array(n).fill(-1);
      pos[V] = pares[p][0]; pos[A] = pares[p][1];
      var fu = {}, cu = {};
      fu[B.fila(pos[V])] = cu[B.col(pos[V])] = 1;
      fu[B.fila(pos[A])] = 1; cu[B.col(pos[A])] = 1;
      var resto = [];
      for (var i = 0; i < n; i++) if (i !== V && i !== A) resto.push(i);
      R.barajar(resto);
      var intentos = 0;
      var ok = (function rec(k) {
        if (++intentos > 20000) return false;
        if (k === resto.length) return true;
        var ops = R.barajar(fuera.filter(function (x) { return !fu[B.fila(x)] && !cu[B.col(x)]; }));
        for (var t = 0; t < ops.length; t++) {
          var x = ops[t];
          pos[resto[k]] = x; fu[B.fila(x)] = 1; cu[B.col(x)] = 1;
          if (rec(k + 1)) return true;
          fu[B.fila(x)] = 0; cu[B.col(x)] = 0; pos[resto[k]] = -1;
        }
        return false;
      })(0);
      if (ok) return pos;
    }
    return null;
  }

  // Orden de lectura dentro de cada pista: primero dónde estaba, luego con quién y qué tenía cerca, y al final lo negativo
  var ORDEN_LECTURA = ["room", "orroom", "absRow", "absCol", "on", "onlyon", "with", "alonewith", "alone", "cornerRoom",
    "beside", "onlyBeside", "inCorner", "rowOffset", "colOffset", "notRoom", "notbeside", "notCorner"];
  function ordenarAtomos(K) {
    K.atomos.forEach(function (l) {
      l.sort(function (a, b) { return ORDEN_LECTURA.indexOf(a.t) - ORDEN_LECTURA.indexOf(b.t); });
    });
  }

  function copiaAtomos(at) { return at.map(function (l) { return l.map(function (a) { return JSON.parse(JSON.stringify(a)); }); }); }

  function evaluar(B, K, dificultad, opciones) {
    var c = contarSoluciones(B, K, { tope: 2, presupuesto: opciones.presupuesto });
    if (c.cuantas !== 1 || c.abortado) return { unica: false, conteo: c };
    var r = resolver(B, K, dificultad);
    return { unica: true, conteo: c, res: r, ok: r.resuelto };
  }

  // parametros: { tablero (def), personas: [{id, ...}], victima, asesino, lugar, dificultad, semilla, intentos, generales }
  function generar(parametros) {
    var B = parametros.B || crearTablero(parametros.tablero);
    var ids = parametros.personas.map(function (p) { return p.id; });
    var idx = {}; ids.forEach(function (id, i) { idx[id] = i; });
    var n = ids.length;
    if (n !== B.N) throw new Error("Hace falta una persona por fila: " + B.N + " personas, no " + n);
    var V = idx[parametros.victima], A = idx[parametros.asesino];
    var dif = parametros.dificultad;
    var pesos = Object.assign({}, PESOS[dif], (B.def.pesos || {}));
    var presupuesto = parametros.presupuesto || 60000;
    var semilla0 = parametros.semilla || 1;
    var maxIntentos = parametros.intentos || 400;
    var registro = { probadas: 0, motivos: {} };
    function motivo(m) { registro.motivos[m] = (registro.motivos[m] || 0) + 1; }

    for (var s = semilla0; s < semilla0 + maxIntentos; s++) {
      registro.probadas++;
      var R = azar(s * 7919 + 17);
      var pos = colocarSolucion(B, n, V, A, parametros.lugar, R);
      if (!pos) { motivo("sin colocación"); continue; }
      var K = { ids: ids, idx: idx, victima: V, atomos: [], generales: [] };
      var cierto = function (i) { return pistasCiertas(B, K, pos, i, pesos); };
      // Pista inicial de cada sospechoso
      for (var i = 0; i < n; i++) {
        if (i === V) { K.atomos.push([]); continue; }
        var el = R.ponderado(cierto(i));
        var lista = el ? [el.atomo] : [];
        if (el && (el.clave === "with" && R() < 0.5 || el.clave === "alone" && R() < 0.4)) lista.push({ t: "room", room: B.estanciaDe[pos[i]] });
        K.atomos.push(lista);
      }
      // Refinado: añadir pistas hasta que haya una sola solución y se pueda deducir
      var listo = false;
      for (var vuelta = 0; vuelta < 30 && !listo; vuelta++) {
        var c = contarSoluciones(B, K, { tope: 2, presupuesto: presupuesto });
        var alt = null;
        if (c.cuantas >= 2) alt = c.soluciones[0].join() === pos.join() ? c.soluciones[1] : c.soluciones[0];
        if (c.cuantas >= 2 || c.abortado) {
          var distintas = [];
          for (i = 0; i < n; i++) if (i !== V && (!alt || alt[i] !== pos[i])) distintas.push(i);
          R.barajar(distintas);
          var puesta = false;
          for (var t = 0; t < distintas.length && !puesta; t++) {
            var p = distintas[t];
            var ops = cierto(p).filter(function (o) {
              if (alt && atomoCierto(B, K, o.atomo, p, alt)) return false;
              return compatible(K.atomos[p], o.atomo);
            });
            if (!ops.length) continue;
            if (K.atomos[p].length >= 2) {
              // cambia una de sus pistas por otra que distinga
              var opsCambio = cierto(p).filter(function (o) { return !alt || !atomoCierto(B, K, o.atomo, p, alt); });
              if (!opsCambio.length) continue;
              K.atomos[p].splice(R.entero(K.atomos[p].length), 1);
              var nueva = R.ponderado(opsCambio.filter(function (o) { return compatible(K.atomos[p], o.atomo); }));
              if (nueva) K.atomos[p].push(nueva.atomo);
              puesta = !!nueva;
            } else {
              K.atomos[p].push(R.ponderado(ops).atomo);
              puesta = true;
            }
          }
          if (!puesta) break;
          continue;
        }
        var r = resolver(B, K, dif);
        if (r.resuelto) { listo = true; break; }
        var atascadas = R.barajar(r.atascadas.filter(function (i) { return i !== V; }));
        var anadida = false;
        for (var q = 0; q < atascadas.length && !anadida; q++) {
          var pp = atascadas[q];
          if (K.atomos[pp].length >= 2) continue;
          var o2 = R.ponderado(cierto(pp).filter(function (o) { return compatible(K.atomos[pp], o.atomo); }));
          if (o2) { K.atomos[pp].push(o2.atomo); anadida = true; }
        }
        if (!anadida) {
          // todas las atascadas tienen dos pistas: cambia una
          var pq = atascadas.length ? atascadas[0] : -1;
          if (pq < 0) break;
          K.atomos[pq].splice(R.entero(K.atomos[pq].length), 1);
          var o3 = R.ponderado(cierto(pq).filter(function (o) { return compatible(K.atomos[pq], o.atomo); }));
          if (o3) K.atomos[pq].push(o3.atomo);
        }
      }
      if (!listo) { motivo("no se cerró en 30 vueltas"); continue; }

      // Poda: quitar pistas que sobran (cada sospechoso conserva al menos una)
      var evalua = function () { var e = evaluar(B, K, dif, { presupuesto: presupuesto }); return e.unica && e.ok; };
      var lugares = [];
      for (i = 0; i < n; i++) for (var k = 0; k < K.atomos[i].length; k++) lugares.push([i, k]);
      R.barajar(lugares);
      lugares.forEach(function (lk) {
        var pi = lk[0];
        if (K.atomos[pi].length <= 1) return;
        var guardado = K.atomos[pi].slice();
        var a = guardado[Math.min(lk[1], guardado.length - 1)];
        K.atomos[pi] = guardado.filter(function (b) { return b !== a; });
        if (!evalua()) K.atomos[pi] = guardado;
      });
      // Debilitar pistas fuertes si sigue funcionando
      var debiles = { onlyon: "on", onlyBeside: "beside", alonewith: "with", cornerRoom: "inCorner" };
      for (i = 0; i < n; i++) {
        for (k = 0; k < K.atomos[i].length; k++) {
          var a0 = K.atomos[i][k];
          if (!debiles[a0.t]) continue;
          var copia = JSON.parse(JSON.stringify(a0)); copia.t = debiles[a0.t];
          K.atomos[i][k] = copia;
          if (!evalua()) K.atomos[i][k] = a0;
        }
      }
      // Pista general opcional: solo si hace falta
      if (parametros.generales !== false && R() < 0.5) {
        var tiposOcup = Object.keys(B.def.tipos).filter(function (t) { return !B.def.tipos[t].bloquea && B.def.tipos[t].general !== false; });
        var candG = tiposOcup.map(function (t) { return { t: "oneOnType", obj: t }; });
        candG.push({ t: "noEmptyRoom" });
        candG = candG.filter(function (g) { return generalCierta(B, K, g, pos); });
        if (candG.length) {
          var G = R.uno(candG);
          var antes = copiaAtomos(K.atomos);
          K.generales = [G];
          var quitadas = 0;
          R.barajar(lugares.slice()).forEach(function (lk) {
            var pi = lk[0];
            if (K.atomos[pi].length <= 1) return;
            var guardado = K.atomos[pi].slice();
            K.atomos[pi] = guardado.slice(0, guardado.length - 1);
            if (evalua()) quitadas++; else K.atomos[pi] = guardado;
          });
          K.generales = [];
          var sinG = evalua();
          K.generales = [G];
          if (!quitadas || sinG) { K.generales = []; K.atomos = antes; }
        }
      }

      // Filtros de calidad
      var fin = evaluar(B, K, dif, { presupuesto: presupuesto * 4 });
      if (!fin.unica || !fin.ok) { motivo("final no válido"); continue; }
      var res = fin.res;
      if (res.fijasAlEmpezar > (dif === "facil" ? 2 : 1)) { motivo("demasiadas fijas al empezar"); continue; }
      var nPos = 0;
      K.atomos.forEach(function (l) { l.forEach(function (a) { if (esPosicional(B, a)) nPos++; }); });
      if (nPos > (dif === "dificil" ? 2 : 1)) { motivo("demasiadas pistas de posición"); continue; }
      if (res.orden.indexOf(V) < n - 2) { motivo("víctima colocada pronto"); continue; }
      if (dif === "facil" && res.avanzadas.length) { motivo("fácil con técnica avanzada"); continue; }
      if (dif === "medio" && !(res.usadas.must || res.usadas.pair)) { motivo("medio demasiado directo"); continue; }
      if (dif === "dificil" && !res.avanzadas.length) { motivo("difícil sin técnica avanzada"); continue; }
      if (dif === "dificil" && ((res.usadas.last || 0) > 3 || (res.usadas.pair || 0) + (res.usadas.xblock || 0) + (res.usadas.last || 0) > 6)) {
        motivo("difícil con demasiado tanteo"); continue;
      }
      if (dif === "medio" && (res.usadas.pair || 0) > 3) { motivo("medio con demasiadas parejas"); continue; }
      ordenarAtomos(K);
      if (res.asesino !== A) { motivo("asesino distinto"); continue; }
      return { ok: true, semilla: s, B: B, K: K, pos: pos, resolucion: res, registro: registro };
    }
    return { ok: false, registro: registro };
  }

  /* ------------------------------------------------------------------ */
  /* Textos en español                                                   */
  /* ------------------------------------------------------------------ */
  var NUM = ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
  var NUM_M = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];

  function nombreMedio(p) { return p.medio || p.nombre; }
  function deNombre(p) {
    var m = nombreMedio(p);
    return m.indexOf("el ") === 0 ? "del " + m.slice(3) : "de " + m;
  }
  function aObjeto(un) { return un.indexOf("el ") === 0 ? "al " + un.slice(3) : "a " + un; }
  function predicado(B, personas, idx, persona, a) {
    var tipos = B.def.tipos, est = B.def.estancias, g = persona.genero === "m" ? 0 : 1;
    var otro = a.other ? personas[idx[a.other]] : null;
    var T = a.obj ? tipos[a.obj] : null;
    switch (a.t) {
      case "room": return "estaba " + est[a.room].en;
      case "orroom": return "estaba " + est[a.rooms[0]].en + " o " + est[a.rooms[1]].en;
      case "notRoom": return "no estaba " + est[a.room].en;
      case "on": return "estaba " + T.sobre[g];
      case "onlyon": return "era la única persona " + T.sobre[1];
      case "beside": return "estaba junto " + aObjeto(T.un);
      case "notbeside": return "no estaba junto " + aObjeto(T.un);
      case "onlyBeside": return "era la única persona junto " + aObjeto(T.un);
      case "with": return "estaba con " + nombreMedio(otro);
      case "alonewith": return "estaba a solas con " + nombreMedio(otro);
      case "alone": return "no estaba con nadie";
      case "cornerRoom": return "estaba " + (g ? "sola" : "solo") + " en una esquina";
      case "inCorner": return "estaba en una esquina";
      case "notCorner": return "no estaba en una esquina";
      case "absRow":
        if (B.def.grupos) return "estaba " + B.def.grupos.en[a.g];
        return "estaba en la fila " + (a.g + 1);
      case "absCol":
        if (B.def.columnas && B.def.columnas[a.col]) return "estaba " + B.def.columnas[a.col];
        return "estaba en la columna " + "ABCDEFGHIJ"[a.col];
      case "rowOffset": {
        var u = B.def.grupos ? B.def.grupos.unidad : ["fila", "filas"];
        var d = Math.abs(a.d);
        return "estaba " + NUM[d] + " " + (d === 1 ? u[0] : u[1]) + (a.d < 0 ? " por encima " : " por debajo ") + deNombre(otro);
      }
      case "colOffset": {
        var dc = Math.abs(a.d);
        return "estaba " + NUM[dc] + " " + (dc === 1 ? "casilla" : "casillas") + (a.d < 0 ? " a la izquierda " : " a la derecha ") + deNombre(otro);
      }
    }
    return "";
  }
  function textoPista(B, personas, idx, i, atomos) {
    var p = personas[i];
    var partes = atomos.map(function (a) { return predicado(B, personas, idx, p, a); });
    if (!partes.length) return "";
    var frase = partes[0];
    for (var k = 1; k < partes.length; k++) {
      var sig = partes[k];
      if (frase.indexOf("estaba ") === 0 && sig.indexOf("estaba ") === 0 && frase.indexOf(" y ") < 0) sig = sig.slice(7);
      frase += " y " + sig;
    }
    return p.nombre + " " + frase + ".";
  }
  function textoGeneral(B, g) {
    if (g.t === "oneOnType") return "Solo una persona estaba " + B.def.tipos[g.obj].sobre[1].replace(/^sentada /, "").replace(/^tumbada /, "") + ".";
    if (g.t === "noEmptyRoom") return "No había ninguna estancia vacía.";
    return "";
  }

  /* ------------------------------------------------------------------ */
  /* Exportar e importar casos                                           */
  /* ------------------------------------------------------------------ */
  function exportarCaso(gen, extra) {
    var B = gen.B, K = gen.K, personas = extra.personas;
    var aRC = function (x) { return [B.fila(x), B.col(x)]; };
    var sol = {};
    K.ids.forEach(function (id, i) { sol[id] = aRC(gen.pos[i]); });
    var nombre = function (i) { return K.ids[i]; };
    var pasos = gen.resolucion.pasos.map(function (p) {
      var o = { tec: p.tec };
      if (p.persona !== undefined) o.persona = nombre(p.persona);
      if (p.personas) o.personas = p.personas.map(nombre);
      if (p.con !== undefined) o.con = nombre(p.con);
      if (p.porque !== undefined) o.porque = nombre(p.porque);
      if (p.por !== undefined) o.por = nombre(p.por);
      if (p.asesino !== undefined && p.asesino >= 0) o.asesino = nombre(p.asesino);
      if (p.celda !== undefined) o.celda = aRC(p.celda);
      if (p.estancia !== undefined) o.estancia = p.estancia;
      if (p.eje) { o.eje = p.eje; }
      if (p.lineas) o.lineas = p.lineas;
      if (p.fila !== undefined) o.fila = p.fila;
      if (p.columna !== undefined) o.columna = p.columna;
      if (p.quitadas !== undefined) o.quitadas = p.quitadas;
      return o;
    });
    return Object.assign({}, extra.meta || {}, {
      dificultad: extra.dificultad,
      semilla: gen.semilla,
      tablero: B.def,
      personas: personas,
      victima: K.ids[K.victima],
      asesino: K.ids[gen.resolucion.asesino],
      lugar: B.estanciaDe[gen.pos[K.victima]],
      reglaVictima: "La víctima estaba a solas con su asesino.",
      pistas: K.ids.map(function (id, i) {
        return { persona: id, atomos: K.atomos[i], texto: textoPista(B, personas, K.idx, i, K.atomos[i]) };
      }).filter(function (p) { return p.atomos.length; }),
      generales: K.generales.map(function (g) { return { atomo: g, texto: textoGeneral(B, g) }; }),
      solucion: sol,
      resolucion: {
        pasos: pasos,
        tecnicas: gen.resolucion.usadas,
        avanzadas: gen.resolucion.avanzadas,
        orden: gen.resolucion.orden.map(nombre),
        fijasAlEmpezar: gen.resolucion.fijasAlEmpezar
      }
    });
  }
  function importarCaso(caso) {
    var B = crearTablero(caso.tablero);
    var ids = caso.personas.map(function (p) { return p.id; });
    var idx = {}; ids.forEach(function (id, i) { idx[id] = i; });
    var atomos = ids.map(function () { return []; });
    caso.pistas.forEach(function (p) { atomos[idx[p.persona]] = p.atomos; });
    var K = { ids: ids, idx: idx, victima: idx[caso.victima], atomos: atomos, generales: (caso.generales || []).map(function (g) { return g.atomo; }) };
    var pos = ids.map(function (id) { var rc = caso.solucion[id]; return rc[0] * B.N + rc[1]; });
    return { B: B, K: K, pos: pos };
  }

  return {
    azar: azar, crearTablero: crearTablero, caben: caben,
    unarioOk: unarioOk, atomoCierto: atomoCierto, solucionValida: solucionValida, asesinoDe: asesinoDe,
    contarSoluciones: contarSoluciones, resolver: resolver, generar: generar,
    textoPista: textoPista, textoGeneral: textoGeneral, predicado: predicado,
    exportarCaso: exportarCaso, importarCaso: importarCaso,
    BASICAS: BASICAS, AVANZADAS: AVANZADAS, PERMITIDAS: PERMITIDAS, PESOS: PESOS
  };
}));

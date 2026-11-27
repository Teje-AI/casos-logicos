// Verifica los casos guardados en casos/*.json.
// Para cada uno comprueba:
//  1. que la solución guardada cumple todas las pistas, la regla de la víctima y una persona por fila y columna;
//  2. que es la única solución, con dos métodos: el contador del motor y una fuerza bruta independiente
//     (solo filtra por pistas de una persona y por filas y columnas; el resto lo comprueba al final);
//  3. que el resolutor lógico lo resuelve con las técnicas de su dificultad y llega a la misma solución;
//  4. que la víctima está a solas con el asesino declarado, en el lugar declarado;
//  5. que los textos de las pistas coinciden con lo que genera el motor.
// Uso: node tools/verificar.js [archivo.json …]
"use strict";
const fs = require("fs");
const path = require("path");
const Motor = require("../motor/motor.js");

const dir = path.join(__dirname, "..", "casos");
const archivos = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => path.join(dir, f));

function fuerzaBruta(B, K, tope) {
  const n = K.ids.length;
  const cand = K.ids.map((_, i) => B.libres.filter((x) =>
    K.atomos[i].every((a) => Motor.unarioOk(B, a, x)) &&
    K.atomos.every((as, j) => j === i || as.every((a) =>
      !(a.t === "onlyon" && B.tipoEn[x] === a.obj) && !(a.t === "onlyBeside" && B.junto[x].has(a.obj))))));
  const orden = cand.map((c, i) => i).sort((a, b) => cand[a].length - cand[b].length);
  const pos = new Array(n).fill(-1), fu = new Uint8Array(B.N), cu = new Uint8Array(B.N);
  const sols = [];
  let hojas = 0;
  (function rec(k) {
    if (sols.length >= tope) return;
    if (k === n) {
      hojas++;
      if (Motor.solucionValida(B, K, pos)) sols.push(pos.slice());
      return;
    }
    const i = orden[k];
    for (const x of cand[i]) {
      const f = B.fila(x), c = B.col(x);
      if (fu[f] || cu[c]) continue;
      pos[i] = x; fu[f] = 1; cu[c] = 1;
      rec(k + 1);
      fu[f] = 0; cu[c] = 0; pos[i] = -1;
    }
  })(0);
  return { cuantas: sols.length, sols, hojas };
}

let fallos = 0;
for (const archivo of archivos) {
  const caso = JSON.parse(fs.readFileSync(archivo, "utf8"));
  const { B, K, pos } = Motor.importarCaso(caso);
  const errores = [];
  const nombre = path.basename(archivo);

  // 1. La solución guardada es válida
  if (!Motor.solucionValida(B, K, pos)) errores.push("la solución guardada no cumple las reglas o las pistas");
  K.atomos.forEach((as, i) => as.forEach((a) => {
    if (!Motor.atomoCierto(B, K, a, i, pos)) errores.push(`pista falsa: ${K.ids[i]} ${JSON.stringify(a)}`);
  }));

  // 2. Unicidad, por dos caminos
  const c = Motor.contarSoluciones(B, K, { tope: 2, presupuesto: 5e6 });
  if (c.abortado) errores.push("el contador se quedó sin presupuesto");
  if (c.cuantas !== 1) errores.push(`el contador encuentra ${c.cuantas} soluciones`);
  else if (c.soluciones[0].join() !== pos.join()) errores.push("el contador encuentra otra solución distinta de la guardada");
  const t0 = Date.now();
  const fb = fuerzaBruta(B, K, 2);
  const msFb = Date.now() - t0;
  if (fb.cuantas !== 1) errores.push(`la fuerza bruta encuentra ${fb.cuantas} soluciones`);
  else if (fb.sols[0].join() !== pos.join()) errores.push("la fuerza bruta encuentra otra solución");

  // 3. Resolutor lógico a la dificultad declarada
  const r = Motor.resolver(B, K, caso.dificultad);
  if (!r.resuelto) errores.push("el resolutor lógico se atasca");
  else if (r.pos.join() !== pos.join()) errores.push("el resolutor llega a otra solución");
  const av = r.avanzadas;
  if (caso.dificultad === "facil" && av.length) errores.push("el fácil necesita técnicas avanzadas: " + av);
  if (caso.dificultad === "dificil" && !av.length) errores.push("el difícil no necesita ninguna técnica avanzada");
  if (caso.dificultad === "medio" && !(r.usadas.must || r.usadas.pair)) errores.push("el medio es demasiado directo");
  const facilR = Motor.resolver(B, K, "facil");
  if (caso.dificultad === "dificil" && facilR.resuelto) errores.push("el difícil sale solo con técnicas básicas");

  // 4. Víctima y asesino
  const V = K.idx[caso.victima];
  const lugar = B.estanciaDe[pos[V]];
  const enLugar = K.ids.filter((id, i) => B.estanciaDe[pos[i]] === lugar);
  if (enLugar.length !== 2) errores.push(`en el lugar del crimen hay ${enLugar.length} personas`);
  if (lugar !== caso.lugar) errores.push(`lugar ${lugar} distinto del declarado ${caso.lugar}`);
  if (!enLugar.includes(caso.asesino)) errores.push("el asesino declarado no está con la víctima");
  if (r.resuelto && K.ids[r.asesino] !== caso.asesino) errores.push("el resolutor señala a otra persona");

  // 5. Textos
  caso.pistas.forEach((p) => {
    const t = Motor.textoPista(B, caso.personas, K.idx, K.idx[p.persona], p.atomos);
    if (!t || t !== p.texto) errores.push(`texto distinto para ${p.persona}: «${p.texto}» / «${t}»`);
  });

  const tec = Object.entries(r.usadas).map(([k, v]) => `${k}×${v}`).join(", ");
  console.log(`${errores.length ? "FALLA" : "OK   "} ${nombre}  [${caso.dificultad}]`);
  console.log(`      soluciones: contador ${c.cuantas} (${c.nodos} nodos), fuerza bruta ${fb.cuantas} (${fb.hojas} hojas, ${msFb} ms)`);
  console.log(`      técnicas: ${tec}; avanzadas: ${av.join(", ") || "ninguna"}; fijas al empezar: ${r.fijasAlEmpezar}`);
  console.log(`      orden de colocación: ${r.orden.map((i) => K.ids[i]).join(" → ")}`);
  console.log(`      víctima ${caso.victima}, asesino ${caso.asesino}, lugar ${caso.lugar}; ${caso.pistas.length} pistas + ${caso.generales.length} general(es)`);
  errores.forEach((e) => console.log("      ✗ " + e));
  if (errores.length) fallos++;
}
process.exit(fallos ? 1 : 0);

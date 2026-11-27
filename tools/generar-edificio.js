// Genera los tres casos del edificio y los guarda en casos/.
// Uso: node tools/generar-edificio.js [facil|medio|dificil ...] [--semilla N]
"use strict";
const fs = require("fs");
const path = require("path");
const Motor = require("../motor/motor.js");
const { tablero, reparto, casos } = require("./edificio.js");

const args = process.argv.slice(2);
const iS = args.indexOf("--semilla");
const semillaForzada = iS >= 0 ? Number(args[iS + 1]) : null;
const filtro = args.filter((a, i) => !a.startsWith("--") && (iS < 0 || i !== iS + 1));

const salida = path.join(__dirname, "..", "casos");
fs.mkdirSync(salida, { recursive: true });

for (const c of casos) {
  if (filtro.length && !filtro.includes(c.dificultad)) continue;
  const personas = reparto(c.pareja[0], c.pareja[1], c.iniciales[0], c.iniciales[1]);
  const t0 = Date.now();
  const gen = Motor.generar({
    tablero, personas, victima: c.victima, asesino: c.asesino, lugar: c.lugar,
    dificultad: c.dificultad, semilla: semillaForzada || c.semilla, intentos: 600
  });
  const ms = Date.now() - t0;
  if (!gen.ok) {
    console.log(`${c.dificultad}: SIN CASO tras ${gen.registro.probadas} semillas (${ms} ms)`, gen.registro.motivos);
    continue;
  }
  const caso = Motor.exportarCaso(gen, { personas, dificultad: c.dificultad, meta: c.meta });
  fs.writeFileSync(path.join(salida, c.archivo), JSON.stringify(caso, null, 2) + "\n");
  console.log(`${c.dificultad}: semilla ${gen.semilla}, ${gen.registro.probadas} probadas, ${ms} ms, ` +
    `${caso.pistas.length} pistas, técnicas ${JSON.stringify(caso.resolucion.tecnicas)}`);
  console.log("  descartes:", JSON.stringify(gen.registro.motivos));
  for (const p of caso.pistas) console.log("  · " + p.texto);
  for (const g of caso.generales) console.log("  · " + g.texto);
}

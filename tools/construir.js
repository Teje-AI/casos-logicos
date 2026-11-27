// Junta motor, casos y juego en un solo HTML: dist/cuaderno.html
// Uso: node tools/construir.js
"use strict";
const fs = require("fs");
const path = require("path");
const raiz = path.join(__dirname, "..");
const leer = (p) => fs.readFileSync(path.join(raiz, p), "utf8");
const caso = (archivo) => JSON.parse(leer("casos/" + archivo));

const datos = {
  titulo: "Cuaderno de casos",
  dedicatoria: "",
  entradilla: "Tres crímenes en un edificio de vecinos. En cada uno hay una víctima y alguien que estaba a solas con ella. Descubre quién.",
  grupos: [
    { titulo: "El edificio", casos: [
      { numero: 1, caso: caso("edificio-facil.json") },
      { numero: 2, caso: caso("edificio-medio.json") },
      { numero: 3, caso: caso("edificio-dificil.json") }
    ] }
  ]
};

const json = JSON.stringify(datos).replace(/</g, "\\u003c");
let html = leer("juego/plantilla.html");
const poner = (marca, contenido) => {
  if (html.indexOf(marca) < 0) throw new Error("Falta la marca " + marca);
  html = html.split(marca).join(contenido);
};
poner("/*MOTOR*/", leer("motor/motor.js"));
poner("/*DATOS*/", json);
poner("/*APP*/", leer("juego/app.js"));
if (/<\/script>/i.test(json)) throw new Error("Los datos contienen </script>");
fs.mkdirSync(path.join(raiz, "dist"), { recursive: true });
fs.writeFileSync(path.join(raiz, "dist", "cuaderno.html"), html);
console.log("dist/cuaderno.html", (html.length / 1024).toFixed(0) + " KB");

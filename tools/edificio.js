// Tablero del edificio (opción A): corte vertical de 10 × 10, dos filas por planta.
// Filas de arriba abajo: ático, 2º, 1º, bajo y sótano. Columnas: 4 izquierda | 2 escalera | 4 derecha.
"use strict";

const tablero = {
  N: 10,
  mapa: [
    "X  ai ai ai es es ad ad ad X",
    "ai ai ai ai es es ad ad ad ad",
    "2i 2i 2i 2i es es 2d 2d 2d 2d",
    "2i 2i 2i 2i es es 2d 2d 2d 2d",
    "1i 1i 1i 1i es es 1d 1d 1d 1d",
    "1i 1i 1i 1i es es 1d 1d 1d 1d",
    "bi bi bi bi es es bd bd bd bd",
    "bi bi bi bi es es bd bd bd bd",
    "tr tr tr tr es es la la la la",
    "tr tr tr tr es es la la la la"
  ],
  estancias: {
    ai: { nombre: "Ático izq.", en: "en el ático izquierda" },
    ad: { nombre: "Ático der.", en: "en el ático derecha" },
    "2i": { nombre: "2º izq.", en: "en el 2º izquierda" },
    "2d": { nombre: "2º der.", en: "en el 2º derecha" },
    "1i": { nombre: "1º izq.", en: "en el 1º izquierda" },
    "1d": { nombre: "1º der.", en: "en el 1º derecha" },
    bi: { nombre: "Bajo izq.", en: "en el bajo izquierda" },
    bd: { nombre: "Bajo der.", en: "en el bajo derecha" },
    es: { nombre: "Escalera", en: "en la escalera" },
    tr: { nombre: "Trasteros", en: "en los trasteros" },
    la: { nombre: "Sala de lavadoras", en: "en la sala de lavadoras" }
  },
  tipos: {
    cama: { bloquea: false, un: "una cama", sobre: ["en una cama", "en una cama"] },
    sofa: { bloquea: false, un: "un sofá", sobre: ["sentado en un sofá", "sentada en un sofá"] },
    silla: { bloquea: false, junto: false, un: "una silla", sobre: ["sentado en una silla", "sentada en una silla"] },
    banco: { bloquea: false, un: "el banco", sobre: ["sentado en el banco", "sentada en el banco"], general: false },
    felpudo: { bloquea: false, junto: false, un: "el felpudo", sobre: ["sobre el felpudo", "sobre el felpudo"], general: false },
    planta: { bloquea: true, un: "una planta" },
    mesa: { bloquea: true, un: "una mesa" },
    tele: { bloquea: true, un: "una tele" },
    estanteria: { bloquea: true, un: "una estantería" },
    buzones: { bloquea: true, un: "los buzones" },
    cajas: { bloquea: true, un: "unas cajas" },
    bici: { bloquea: true, un: "una bici" },
    lavadora: { bloquea: true, un: "una lavadora" },
    tendedero: { bloquea: true, un: "un tendedero" }
  },
  objetos: [
    // Ático
    { tipo: "cama", celdas: [[1, 1], [1, 2]] },
    { tipo: "planta", celdas: [[0, 3]] },
    { tipo: "sofa", celdas: [[1, 7], [1, 8]] },
    { tipo: "tele", celdas: [[0, 6]] },
    // 2º
    { tipo: "cama", celdas: [[3, 0], [3, 1]] },
    { tipo: "planta", celdas: [[2, 3]] },
    { tipo: "sofa", celdas: [[3, 7], [3, 8]] },
    { tipo: "estanteria", celdas: [[2, 9]] },
    // 1º
    { tipo: "sofa", celdas: [[5, 1], [5, 2]] },
    { tipo: "mesa", celdas: [[4, 0]] },
    { tipo: "silla", celdas: [[5, 8]] },
    { tipo: "mesa", celdas: [[5, 9]] },
    { tipo: "planta", celdas: [[4, 6]] },
    // Bajo
    { tipo: "sofa", celdas: [[7, 2], [7, 3]] },
    { tipo: "tele", celdas: [[6, 0]] },
    { tipo: "cama", celdas: [[7, 7], [7, 8]] },
    { tipo: "planta", celdas: [[6, 9]] },
    // Escalera: el portal, a la altura del bajo
    { tipo: "felpudo", celdas: [[7, 4]] },
    { tipo: "buzones", celdas: [[7, 5]] },
    // Sótano
    { tipo: "cajas", celdas: [[8, 0], [9, 0]] },
    { tipo: "bici", celdas: [[8, 3]] },
    { tipo: "lavadora", celdas: [[8, 9]] },
    { tipo: "lavadora", celdas: [[9, 9]] },
    { tipo: "tendedero", celdas: [[9, 6]] },
    { tipo: "banco", celdas: [[8, 7]] }
  ],
  grupos: {
    filas: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4],
    nombres: ["Ático", "2º", "1º", "Bajo", "Sótano"],
    en: ["en el ático", "en el 2º", "en el 1º", "en el bajo", "en el sótano"],
    unidad: ["planta", "plantas"]
  },
  columnas: { 0: "junto a la fachada izquierda", 9: "junto a la fachada derecha" },
  pesos: { colOffset: 0 }
};

function reparto(ella, el, iniElla, iniEl) {
  return [
    { id: "ruiz", nombre: "El señor Ruiz", medio: "el señor Ruiz", inicial: "R", genero: "m", casa: "bi" },
    { id: "tomas", nombre: "Tomás", inicial: "T", genero: "m", casa: "bd" },
    { id: "pilar", nombre: "Doña Pilar", inicial: "P", genero: "f", casa: "1i" },
    { id: "carmen", nombre: "Doña Carmen", inicial: "C", genero: "f", casa: "1d" },
    { id: "ella", nombre: ella, inicial: iniElla, genero: "f", casa: "2i" },
    { id: "el", nombre: el, inicial: iniEl, genero: "m", casa: "2i" },
    { id: "marisa", nombre: "Marisa", inicial: "M", genero: "f", casa: "2d" },
    { id: "hugo", nombre: "Hugo", inicial: "H", genero: "m", casa: "ai" },
    { id: "dani", nombre: "El Dani", medio: "el Dani", inicial: "D", genero: "m", casa: "ad" },
    { id: "olga", nombre: "Doña Olga", inicial: "O", genero: "f", casa: null, nota: "la dueña del edificio" }
  ];
}

const casos = [
  {
    archivo: "edificio-facil.json",
    meta: {
      id: "edificio-facil", titulo: "Ronda de inspección",
      historia: "Doña Olga, la dueña del edificio, ha venido a hacer su ronda de inspección y no ha vuelto a salir. ¿Quién estaba a solas con ella?",
      remate: "Doña Pilar llevaba años quejándose de la escalera. Ya no se quejará más."
    },
    dificultad: "facil", victima: "olga", asesino: "pilar", lugar: "es",
    pareja: ["Ana", "Luis"], iniciales: ["A", "L"], semilla: 2
  },
  {
    archivo: "edificio-medio.json",
    meta: {
      id: "edificio-medio", titulo: "Una queja de más",
      historia: "Doña Carmen ha subido a quejarse del ruido y nadie la ha vuelto a ver. ¿Quién estaba a solas con ella?",
      remate: "Menos mal que Ana y Luis no estaban en casa esa noche."
    },
    dificultad: "medio", victima: "carmen", asesino: "dani", lugar: "2i",
    pareja: ["Ana", "Luis"], iniciales: ["A", "L"], semilla: 133
  },
  {
    archivo: "edificio-dificil.json",
    meta: {
      id: "edificio-dificil", titulo: "Centrifugado",
      historia: "Al señor Ruiz siempre se le ve poniendo lavadoras. Esta noche, alguien ha dejado de girar: Luis. ¿Quién estaba a solas con él?",
      remate: "Ana, lo sentimos mucho. El señor Ruiz tenía otro programa de centrifugado."
    },
    dificultad: "dificil", victima: "el", asesino: "ruiz", lugar: "la",
    pareja: ["Ana", "Luis"], iniciales: ["A", "L"], semilla: 94
  }
];

module.exports = { tablero, reparto, casos };

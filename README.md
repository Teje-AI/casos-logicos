# Casos lógicos

Motor propio de casos lógicos de asesinato y un juego en una sola página para resolverlos.

**Reglas.** El tablero es una cuadrícula de N × N dividida en estancias. Hay N personas: una en cada fila y una en cada
columna. Cada pista dice algo de una persona: dónde estaba, junto a qué, en qué planta… En la estancia de la víctima solo
hay dos personas, la víctima y quien la mató. Hay que colocar a todos y descubrir quién fue.

**Para jugar,** abre `dist/cuaderno.html` en el navegador. No necesita servidor ni conexión. Trae tres casos en un
edificio de vecinos, uno fácil, uno medio y uno difícil. Los personajes son inventados.

## Cómo está hecho

- `motor/motor.js`: el motor. Genera casos con una única solución, los resuelve paso a paso con técnicas de deducción
  y les asigna una dificultad según las técnicas que hacen falta. Funciona en Node (`require`) y en el navegador
  (`window.Motor`).
- `tools/edificio.js`: el tablero del edificio (10 × 10, cinco plantas de dos filas), los vecinos y los parámetros de
  cada caso: víctima, asesino, lugar, dificultad y semilla.
- `tools/generar-edificio.js`: genera `casos/edificio-*.json`.
  Uso: `node tools/generar-edificio.js [facil|medio|dificil] [--semilla N]`.
- `tools/verificar.js`: comprueba cada caso. Mira que la solución sea única con dos métodos distintos, que se pueda
  resolver por lógica con las técnicas de su dificultad, que la víctima esté a solas con su asesino y que los textos
  de las pistas cuadren.
- `juego/`: `plantilla.html` (estilos y estructura) y `app.js` (índice, tablero, fichas, pistas y comprobación con el
  motor). Guarda el progreso en el navegador.
- `tools/construir.js`: junta motor, casos y juego en un solo archivo, `dist/cuaderno.html`.

Para cambiar un caso, edita `casos` en `tools/edificio.js` y ejecuta:

```
node tools/generar-edificio.js
node tools/verificar.js
node tools/construir.js
```

Solo necesita Node; no tiene dependencias.

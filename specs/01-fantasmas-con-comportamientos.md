# SPEC 01 — Cuatro fantasmas con comportamientos propios

> **Estado:** Aprovado
> **Depende de:** —
> **Fecha:** 2026-12-15
> **Objetivo:** Dotar al juego de cuatro fantasmas con una heurística de movimiento propia cada uno y salida escalonada de la pen, incluido un cazador que persigue a Pac-Man por el camino más corto .

## Por qué existe este spec

Hoy hay dos fantasmas y uno solo sabe hacer dos cosas: `hunter` persigue con distancia Manhattan al vecino y `random` se mueve al azar. Eso da un juego con un patrón único de persecución. Este spec convierte la IA en una tabla de comportamientos identificables por color, y añade las dos piezas que hoy faltan para que funcione con cuatro fantasmas: una salida ordenada de la pen y la prohibición de volver a entrar en ella.

## Scope

**Dentro:**

- Cuatro fantasmas con `kind` propio: `hunter`, `patroller`, `mimic`, `random`.
- Perseguidor agresivo con BFS real al camino más corto hacia Pac-Man.
- Patrullero con recorrido fijo en bucle dentro del cuadrante superior izquierdo.
- Copión que persigue la celda por la que pasó Pac-Man hace 24 celdas.
- Aleatorio puro entre las direcciones legales.
- Salida escalonada de la pen: esperas de 0 / 60 / 120 / 180 frames.
- Ruta de salida fija por fantasma (`exitPath`) que termina donde empieza su comportamiento.
- La puerta de la pen (tile 3) bloquea también a los fantasmas.
- Cazador a `0.125` celda/frame; los otros tres a `0.1`.
- Nuevo archivo `src/js/ghosts.js` con las heurísticas, el BFS y el recorrido de rails.
- Actualización de los invariantes afectados en `AGENTS.md`.

**Fuera de alcance (para specs futuras):**

- Power pellets y fantasmas comestibles/asustados.
- Modos globales alternos tipo scatter/chase con temporizador.
- Sprites o siluetas distintas por fantasma (la identidad visual es solo el color).
- Niveles, puntuación por comer fantasmas, récords.
- Reentrada de fantasmas en la pen y túneles nuevos.

## Modelo de datos

`GHOST_STARTS` en `src/js/maze.js` pasa a tener cuatro entradas. El índice manda: `GHOST_COLORS` en `render.js` ya tiene cuatro colores y el orden debe coincidir.

```js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'hunter',    releaseDelay: 0,   exitPath: [ /* 3 celdas */ ] },
  { x: 14, y: 14, kind: 'patroller', releaseDelay: 60,  exitPath: [ /* 13 celdas */ ] },
  { x: 13, y: 15, kind: 'mimic',     releaseDelay: 120, exitPath: [ /* 4 celdas */ ] },
  { x: 14, y: 15, kind: 'random',    releaseDelay: 180, exitPath: [ /* 5 celdas */ ] },
];
```

`exitPath` son celdas contiguas y transitables que llevan del spawn a la puerta y, en el caso del patrullero, hasta `(9,5)`. Todos los `exitPath` terminan en `(13,11)`, salvo el del patrullero, que acaba en `(9,5)` porque esa celda ya pertenece a su bucle de patrulla.

Estado del fantasma dentro de `createGame()`:

```js
ghosts: GHOST_STARTS.map( ( g ) => ( {
  x: g.x,
  y: g.y,
  dir: 'up',
  speed: g.kind === 'hunter' ? 0.125 : 0.1, // 1/8 y 1/10: alinean exacto
  kind: g.kind,
  mode: 'pen',        // 'pen' | 'exit' | 'patrol' | 'free'
  releaseTimer: g.releaseDelay,
  rail: g.exitPath,
  railIndex: 0,
} ) ),
```

Estado nuevo a nivel de partida, para el copión:

```js
trail: [], // últimas celdas enteras por las que pasó Pac-Man
```

Constantes en `src/js/ghosts.js`:

```js
const TRAIL_LENGTH = 48;                              // celdas guardadas
const MIMIC_LAG = 24;                                 // retraso del copión, en celdas
const PATROL_RECT = { x0: 1, y0: 1, x1: 12, y1: 5 };
const PATROL_START = { x: 9, y: 5 };                  // celda del bucle donde acaba el exitPath
const TIE_ORDER = [ 'up', 'left', 'down', 'right' ];  // desempate determinista
```

Tabla de comportamientos:

| kind         | color   | modo tras salir | decisión en cada cruce                                              |
| ------------ | ------- | --------------- | ------------------------------------------------------------------- |
| `hunter`     | rojo    | `free`          | BFS a la celda actual de Pac-Man; primer paso del camino más corto  |
| `patroller`  | cian    | `patrol`        | sigue el rail del perímetro `x 1-12 / y 1-5` en bucle, sin desviarse |
| `mimic`      | rosa    | `free`          | distancia Manhattan hacia `trail[ length - 1 - MIMIC_LAG ]`          |
| `random`     | naranja | `free`          | elige al azar entre las direcciones legales                          |

Convenciones:

- Coordenadas en celdas, origen arriba-izquierda, `28 x 31`.
- Velocidades `1/n` celda/frame para que el actor caiga siempre en celdas enteras.
- `mode` sustituye al booleano "está saliendo": `pen` quieto, `exit` siguiendo `exitPath`, `patrol` siguiendo el bucle, `free` con su heurística.
- `rail` es una lista de celdas contiguas; `railIndex` apunta a la siguiente celda a alcanzar.

## Plan de implementación

1. Crear `src/js/ghosts.js` con `GHOST_BEHAVIOURS` y un `decideGhost( game, g )` que reproduzca el comportamiento actual (`hunter` greedy, `random` puro). Añadir `<script src="js/ghosts.js"></script>` en `src/index.html` entre `maze.js` y `game.js`. `game.js` deja de definir `decideGhost` y llama al global.
   *Prueba:* la partida arranca igual que antes, con dos fantasmas y sin errores en consola.

2. Simplificar `isWall( grid, x, y )` y `canMove( grid, x, y, dir )` en `game.js`: el tile 3 bloquea a todos y desaparece el parámetro `actor`. Actualizar las llamadas de `movePacman` y `moveGhost`.
   *Prueba:* Pac-Man sigue sin cruzar la puerta y el fantasma aleatorio ya no entra en la pen.

3. Ampliar `GHOST_STARTS` a cuatro entradas con `kind`, `releaseDelay` y `exitPath`. En `createGame()` y `resetPositions()` inicializar `mode`, `releaseTimer`, `rail` y `railIndex`. En `update()`/`moveGhost()`: si `mode === 'pen'`, decrementar `releaseTimer` y no mover; si `mode === 'exit'`, avanzar por el rail.
   *Prueba:* aparecen cuatro fantasmas y salen en orden con un segundo de diferencia.

4. Implementar `bfsFirstStep( grid, from, to )` en `ghosts.js` (cola, celdas visitadas, envoltura del túnel en `TUNNEL_ROW`, vecinos en `TIE_ORDER`) y usarlo en `hunter` con la celda redondeada de Pac-Man como destino. Si no hay camino, caer a la heurística Manhattan.
   *Prueba:* con Pac-Man quieto en una zona donde la línea recta está tapada, el rojo rodea el obstáculo en vez de quedarse pegado a la pared.

5. Implementar `patrolLoop()` en `ghosts.js`: genera el perímetro de `PATROL_RECT` empezando en `PATROL_START`. Al terminar `exitPath`, el patrullero pasa a `mode: 'patrol'` con ese rail y lo recorre en bucle.
   *Prueba:* el cian nunca abandona el rectángulo y repite el mismo circuito.

6. Añadir `game.trail` en `createGame()` y `recordTrail( game )` en `game.js`, que apila la celda cada vez que Pac-Man cae en una celda entera distinta de la última y recorta a `TRAIL_LENGTH`. Implementar `mimic` en `ghosts.js` con el objetivo retrasado y limpiar `trail` en `resetPositions()`.
   *Prueba:* recorrer un bucle corto con Pac-Man y ver que el rosa lo repite unos tres segundos después.

7. Ajuste final: velocidades por `kind`, esperas 0/60/120/180, `TIE_ORDER` en las heurísticas greedy. Actualizar `AGENTS.md`: la puerta bloquea a todos, el cazador va a `0.125`, `ghosts.js` entra en el orden de scripts.
   *Prueba:* partida completa de principio a fin: comer todos los dots gana, quedarse sin vidas pierde.

## Criterios de aceptación

- [ ] La partida carga desde `file://` sin errores en la consola.
- [ ] Se ven cuatro fantasmas, con colores rojo, cian, rosa y naranja.
- [ ] Al empezar, solo el rojo se mueve; el cian, el rosa y el naranja siguen quietos en la pen hasta ~1 s, ~2 s y ~3 s respectivamente.
- [ ] Ningún fantasma atraviesa la puerta de la pen después de salir, en 60 s de partida.
- [ ] El rojo llega a la celda de Pac-Man y le quita una vida en menos de 20 s sin tocar el teclado.
- [ ] El rojo rodea la pen en lugar de intentar atravesarla.
- [ ] El cian se mantiene siempre dentro de `x 1-12 / y 1-5` y repite el mismo circuito.
- [ ] El rosa pasa por las mismas celdas que Pac-Man con un retraso de unos 3 s.
- [ ] El naranja no sigue un patrón fijo: dos partidas idénticas dan recorridos distintos.
- [ ] Al perder una vida, los cuatro vuelven a la pen y se repite la salida escalonada.
- [ ] Comer un dot sigue sumando 10 puntos y el contador de vidas sigue restando una por choque.
- [ ] Comer el último dot muestra "GANASTE" y quedarse sin vidas muestra "PERDISTE".

## Decisiones

- **Sí:** cuatro heurísticas propias y simples (persecución, patrulla, copia, azar) en vez de los arquetipos clásicos. Elegido por el usuario: más fácil de leer y de ajustar.
- **Sí:** BFS solo para el cazador. El resto usa distancia Manhattan entre vecinos. El BFS cuesta como mucho 868 celdas por decisión y solo se ejecuta cuando el fantasma cae en una celda entera.
- **Sí:** cazador apuntando a la celda actual de Pac-Man, sin predicción. Es la persecución más agresiva sin errores visibles cuando el jugador se gira.
- **Sí:** el patrullero se mueve por un rail fijo y no con heurística. Con distancia Manhattan la columna 12 está cortada en `y6-7`, así que el fantasma se saldría del cuadrante y acabaría rodeando el mapa entero.
- **Sí:** el `exitPath` del patrullero se alarga hasta `(9,5)`, celda que ya pertenece a su bucle. Así la ruta de salida y la de patrulla son la misma estructura y no hace falta un segundo array.
- **Sí:** la puerta bloquea a todos los actores. Los fantasmas salen siguiendo `exitPath`, que ignora las colisiones, así que la regla no rompe la salida.
- **Sí:** copión contra un historial de celdas de Pac-Man con retraso de 24 celdas (~3 s). Es la única forma de que "copie" de verdad el recorrido.
- **Sí:** salida escalonada 0/60/120/180 frames y reinicio de la espera al perder una vida. Da al jugador el mismo respiro que al empezar.
- **Sí:** cazador a `0.125` para igualar a Pac-Man. Nunca gana terreno en recta; la presión viene de que el BFS le hace cortar por el camino corto.
- **Sí:** `src/js/ghosts.js` nuevo, cargado entre `maze.js` y `game.js`. `game.js` ya tiene 200 líneas y esto le añadiría más de 100.
- **No:** tocar `render.js`. `GHOST_COLORS` ya tiene cuatro colores y el orden por índice coincide con `GHOST_STARTS`.
- **No:** BFS para todos. Elegido explícitamente: el resto de fantasmas deben comportarse distinto, no mejor.
- **No:** power pellets ni modos scatter/chase. Merecen su propio spec.

## Riesgos

| Riesgo                                                                    | Mitigación                                                                                              |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Cuatro fantasmas hacen el juego injugable con tres vidas.                 | Las esperas y velocidades son un número por fantasma en `GHOST_STARTS`; se ajustan sin tocar la lógica.  |
| El cazador a `0.125` iguala a Pac-Man y puede sentirse inofensivo.        | Se compensa con el BFS, que le permite cortar esquinas. Si aun así no presiona, subirlo a `0.166` (1/6).  |
| Heurísticas greedy oscilando entre dos celdas.                            | `TIE_ORDER` fijo y prohibición de giro de 180 salvo en callejón sin salida.                              |
| `trail` vacío al reiniciar la vida: el copión se comporta como un cazador. | Dura 24 celdas, unos 3 s. Se acepta y se documenta; no merece código extra.                             |
| El BFS ignorando la puerta busca caminos que Pac-Man no puede usar.       | Irrelevante: Pac-Man nunca está dentro de la pen, así que su celda siempre es alcanzable.                |

## Lo que **no** está en este spec

- Power pellets, fantasmas asustados y puntuación por comerlos.
- Modos alternos globales de persecución y dispersión.
- Formas o sprites distintos por fantasma.
- Niveles, dificultad progresiva y récords.
- Cambios en el laberinto, el túnel o el tamaño del canvas.

Cada uno de esos, si llega, va en su propio spec.

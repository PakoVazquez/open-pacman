// maze.js
// Laberinto 28x31 fiel a la geometria del nivel 1 de Pac-Man.
// Se escribe como 31 strings de 28 chars (legible) y se parsea a numeros.
//   '#' pared(1) · '.' dot(2) · ' ' vacio transitable(0) · '-' puerta pen(3)
// Coordenadas: celda (x,y), origen arriba-izquierda. x in [0,27], y in [0,30].
// Simetrico respecto al eje vertical central (entre cols 13 y 14).

const MAZE_STR = [
  '############################', // 0  borde
  '#............##............#', // 1
  '#.####.#####.##.#####.####.#', // 2
  '#.####.#####.##.#####.####.#', // 3
  '#.####.#####.##.#####.####.#', // 4
  '#..........................#', // 5
  '#.####.##.########.##.####.#', // 6
  '#.####.##.########.##.####.#', // 7
  '#......##....##....##......#', // 8
  '######.#####.##.#####.######', // 9
  '######.#####.##.#####.######', // 10
  '######.##..........##.######', // 11
  '######.##.###--###.##.######', // 12  puerta pen cols 13-14
  '######.##.#      #.##.######', // 13  interior pen
  '          #      #          ', // 14  tunel (extremos abiertos) + pen
  '######.##.#      #.##.######', // 15  interior pen
  '######.##.########.##.######', // 16  fondo pen
  '######.##..........##.######', // 17
  '######.#####.##.#####.######', // 18
  '######.#####.##.#####.######', // 19
  '#............##............#', // 20
  '#.####.#####.##.#####.####.#', // 21
  '#.####.#####.##.#####.####.#', // 22
  '#...##................##...#', // 23  fila inicio Pacman (13,23)
  '###.##.##.########.##.##.###', // 24
  '###.##.##.########.##.##.###', // 25
  '#......##....##....##......#', // 26
  '#.##########.##.##########.#', // 27
  '#.##########.##.##########.#', // 28
  '#..........................#', // 29
  '############################', // 30  borde
];

function parseTile( ch ) {
  if ( ch === '#' ) return 1;
  if ( ch === '.' ) return 2;
  if ( ch === '-' ) return 3;
  return 0; // espacio = vacio transitable
}

// Matriz numerica pristina (no se muta; cada partida copia esto).
const MAZE = MAZE_STR.map( ( row ) => row.split( '' ).map( parseTile ) );

const TUNNEL_ROW = 14;
const PACMAN_START = { x: 13, y: 23 };
// Cuatro fantasmas con comportamiento propio. El indice debe coincidir con
// GHOST_COLORS en render.js. exitPath son celdas contiguas desde el spawn
// hasta la salida (la puerta se ignora siguiendo el rail).
const GHOST_STARTS = [
  {
    x: 13,
    y: 14,
    kind: 'hunter',
    releaseDelay: 0,
    exitPath: [
      { x: 13, y: 13 },
      { x: 13, y: 12 },
      { x: 13, y: 11 },
    ],
  },
  {
    x: 14,
    y: 14,
    kind: 'patroller',
    releaseDelay: 60,
    exitPath: [
      { x: 14, y: 13 },
      { x: 14, y: 12 },
      { x: 14, y: 11 },
      { x: 13, y: 11 },
      { x: 12, y: 11 },
      { x: 12, y: 10 },
      { x: 12, y: 9 },
      { x: 12, y: 8 },
      { x: 11, y: 8 },
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 9, y: 7 },
      { x: 9, y: 6 },
      { x: 9, y: 5 },
    ],
  },
  {
    x: 13,
    y: 15,
    kind: 'mimic',
    releaseDelay: 120,
    exitPath: [
      { x: 13, y: 14 },
      { x: 13, y: 13 },
      { x: 13, y: 12 },
      { x: 13, y: 11 },
    ],
  },
  {
    x: 14,
    y: 15,
    kind: 'random',
    releaseDelay: 180,
    exitPath: [
      { x: 14, y: 14 },
      { x: 14, y: 13 },
      { x: 14, y: 12 },
      { x: 14, y: 11 },
      { x: 13, y: 11 },
    ],
  },
];

window.MAZE = MAZE;
window.TUNNEL_ROW = TUNNEL_ROW;
window.PACMAN_START = PACMAN_START;
window.GHOST_STARTS = GHOST_STARTS;

// ghosts.js
// Heuristicas de movimiento de los fantasmas (una por kind).
// Depende de game.js: DIRS, OPPOSITE, canMove, isWall; de maze.js: TUNNEL_ROW.

const TRAIL_LENGTH = 48;   // celdas guardadas del recorrido de Pac-Man
const MIMIC_LAG = 24;      // retraso del copion, en celdas
const PATROL_RECT = { x0: 1, y0: 1, x1: 12, y1: 5 };
const PATROL_START = { x: 9, y: 5 }; // celda del bucle donde acaba el exitPath
const TIE_ORDER = [ 'up', 'left', 'down', 'right' ]; // desempate determinista

// Genera el perimetro de PATROL_RECT en bucle, empezando en PATROL_START.
function patrolLoop() {
  const { x0, y0, x1, y1 } = PATROL_RECT;
  const loop = [];
  for ( let x = PATROL_START.x; x >= x0; x-- ) loop.push( { x, y: y1 } );
  for ( let y = y1 - 1; y >= y0; y-- ) loop.push( { x: x0, y } );
  for ( let x = x0 + 1; x <= x1; x++ ) loop.push( { x, y: y0 } );
  for ( let y = y0 + 1; y <= y1; y++ ) loop.push( { x: x1, y } );
  for ( let x = x1 - 1; x > PATROL_START.x; x-- ) loop.push( { x, y: y1 } );
  return loop;
}

// Direcciones legales para un fantasma en su celda actual, sin giro de 180
// salvo en callejon sin salida.
function ghostChoices( game, g ) {
  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( game.grid, g.x, g.y, dir )
  );
  return options.length ? options : [ OPPOSITE[ g.dir ] ];
}

// Celda vecina en direccion dir (con envoltura del tunel), o null si es muro.
function neighborCell( grid, x, y, dir ) {
  const d = DIRS[ dir ];
  let nx = x + d.x;
  let ny = y + d.y;
  if ( ny === TUNNEL_ROW ) {
    const width = grid[ 0 ].length;
    if ( nx < 0 ) nx += width;
    else if ( nx >= width ) nx -= width;
  }
  if ( isWall( grid, nx, ny ) ) return null;
  return { x: nx, y: ny };
}

// BFS en anchura: devuelve la primera direccion del camino mas corto de
// `from` a `to`, o null si no hay camino. Vecinos en TIE_ORDER.
function bfsFirstStep( grid, from, to ) {
  if ( from.x === to.x && from.y === to.y ) return null;
  if ( isWall( grid, to.x, to.y ) ) return null;

  const width = grid[ 0 ].length;
  const visited = new Set();
  const queue = [];
  const keyOf = ( x, y ) => y * width + x;
  visited.add( keyOf( from.x, from.y ) );

  for ( const dir of TIE_ORDER ) {
    const cell = neighborCell( grid, from.x, from.y, dir );
    if ( !cell ) continue;
    if ( cell.x === to.x && cell.y === to.y ) return dir;
    const key = keyOf( cell.x, cell.y );
    if ( visited.has( key ) ) continue;
    visited.add( key );
    queue.push( { x: cell.x, y: cell.y, first: dir } );
  }

  while ( queue.length ) {
    const cur = queue.shift();
    for ( const dir of TIE_ORDER ) {
      const cell = neighborCell( grid, cur.x, cur.y, dir );
      if ( !cell ) continue;
      const key = keyOf( cell.x, cell.y );
      if ( visited.has( key ) ) continue;
      visited.add( key );
      if ( cell.x === to.x && cell.y === to.y ) return cur.first;
      queue.push( { x: cell.x, y: cell.y, first: cur.first } );
    }
  }
  return null;
}

// Eleccion greedy por distancia Manhattan al objetivo, con desempate TIE_ORDER.
function manhattanChoice( g, choices, tx, ty ) {
  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of TIE_ORDER ) {
    if ( !choices.includes( dir ) ) continue;
    const d = DIRS[ dir ];
    const dist = Math.abs( g.x + d.x - tx ) + Math.abs( g.y + d.y - ty );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

const GHOST_BEHAVIOURS = {
  // Persigue por el camino mas corto (BFS) a la celda de Pac-Man.
  hunter( game, g, choices ) {
    const p = game.pacman;
    const tx = Math.round( p.x );
    const ty = Math.round( p.y );
    const step = bfsFirstStep( game.grid, { x: g.x, y: g.y }, { x: tx, y: ty } );
    if ( step && choices.includes( step ) ) return step;
    return manhattanChoice( g, choices, tx, ty );
  },
  // Persigue la celda por la que paso Pac-Man hace MIMIC_LAG celdas.
  mimic( game, g, choices ) {
    const trail = game.trail;
    const idx = trail.length - 1 - MIMIC_LAG;
    let target;
    if ( idx >= 0 ) {
      target = trail[ idx ];
    } else {
      // Sin historial suficiente: se comporta como cazador de la celda actual.
      const p = game.pacman;
      target = { x: Math.round( p.x ), y: Math.round( p.y ) };
    }
    return manhattanChoice( g, choices, target.x, target.y );
  },
  // Elige al azar entre las direcciones legales.
  random( game, g, choices ) {
    return choices[ Math.floor( Math.random() * choices.length ) ];
  },
};

function decideGhost( game, g ) {
  const choices = ghostChoices( game, g );
  const behaviour = GHOST_BEHAVIOURS[ g.kind ];
  g.dir = behaviour ? behaviour( game, g, choices ) : choices[ 0 ];
}

window.GHOST_BEHAVIOURS = GHOST_BEHAVIOURS;
window.decideGhost = decideGhost;
window.bfsFirstStep = bfsFirstStep;
window.patrolLoop = patrolLoop;

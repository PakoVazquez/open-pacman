// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS; de ghosts.js: decideGhost, TRAIL_LENGTH,
// patrolLoop.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125;  // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.090;     // 1/10 celda/frame
const HUNTER_SPEED = 0.100;  // 1/8 celda/frame: el cazador iguala a Pac-Man

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    trail: [], // ultimas celdas enteras por las que paso Pacman
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: g.kind === 'hunter' ? HUNTER_SPEED : GHOST_SPEED,
      kind: g.kind,
      mode: 'pen',
      releaseTimer: g.releaseDelay,
      rail: g.exitPath,
      railIndex: 0,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro? Pared (1) y puerta de la pen (3) bloquean a todos.
function isWall( grid, x, y ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  return v === 1 || v === 3;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

// Apila la celda entera de Pac-Man si es distinta de la ultima y recorta.
function recordTrail( game ) {
  const p = game.pacman;
  const last = game.trail[ game.trail.length - 1 ];
  if ( last && last.x === p.x && last.y === p.y ) return;
  game.trail.push( { x: p.x, y: p.y } );
  if ( game.trail.length > TRAIL_LENGTH ) game.trail.shift();
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );
    recordTrail( game );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  // En la pen: espera su turno sin moverse.
  if ( g.mode === 'pen' ) {
    if ( g.releaseTimer > 0 ) {
      g.releaseTimer--;
      return;
    }
    g.mode = 'exit';
  }

  // Salida y patrulla: siguen un rail fijo ignorando colisiones (incluida
  // la puerta). La salida termina al agotar el rail; la patrulla da vueltas.
  if ( g.mode === 'exit' || g.mode === 'patrol' ) {
    if ( aligned( g.x ) && aligned( g.y ) ) {
      g.x = Math.round( g.x );
      g.y = Math.round( g.y );
      const target = g.rail[ g.railIndex ];
      if ( target && g.x === target.x && g.y === target.y ) {
        g.railIndex++;
        if ( g.mode === 'patrol' && g.railIndex >= g.rail.length ) g.railIndex = 0;
      }
      if ( g.mode === 'exit' && g.railIndex >= g.rail.length ) {
        if ( g.kind === 'patroller' ) {
          g.mode = 'patrol';
          g.rail = patrolLoop();
          g.railIndex = 0;
        } else {
          g.mode = 'free';
        }
      }
      if ( g.mode === 'exit' || g.mode === 'patrol' ) {
        let next = g.rail[ g.railIndex ];
        if ( next && g.x === next.x && g.y === next.y ) {
          g.railIndex = ( g.railIndex + 1 ) % g.rail.length;
          next = g.rail[ g.railIndex ];
        }
        const dx = next.x - g.x;
        const dy = next.y - g.y;
        g.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
      }
    }
    if ( g.mode === 'exit' || g.mode === 'patrol' ) {
      const d = DIRS[ g.dir ];
      g.x += d.x * g.speed;
      g.y += d.y * g.speed;
      return;
    }
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.trail = [];
  game.ghosts.forEach( ( g, i ) => {
    const start = GHOST_STARTS[ i ];
    g.x = start.x;
    g.y = start.y;
    g.dir = 'up';
    g.mode = 'pen';
    g.releaseTimer = start.releaseDelay;
    g.rail = start.exitPath;
    g.railIndex = 0;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( collides( game.pacman, g ) ) {
      game.lives--;
      if ( game.lives <= 0 ) {
        game.state = 'lost';
        return;
      }
      resetPositions( game );
      break;
    }
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;

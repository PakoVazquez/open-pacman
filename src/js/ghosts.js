// ghosts.js
// Heuristicas de movimiento de los fantasmas (una por kind).
// Depende de game.js: DIRS, OPPOSITE, canMove.

// Direcciones legales para un fantasma en su celda actual, sin giro de 180
// salvo en callejon sin salida.
function ghostChoices( game, g ) {
  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( game.grid, g.x, g.y, dir, 'ghost' )
  );
  return options.length ? options : [ OPPOSITE[ g.dir ] ];
}

const GHOST_BEHAVIOURS = {
  // Persigue con distancia Manhattan al vecino.
  hunter( game, g, choices ) {
    const p = game.pacman;
    const px = Math.round( p.x );
    const py = Math.round( p.y );
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const d = DIRS[ dir ];
      const nx = g.x + d.x;
      const ny = g.y + d.y;
      const dist = Math.abs( nx - px ) + Math.abs( ny - py );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    return best;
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

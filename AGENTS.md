# AGENTS.md

## Project

Vanilla-JS Pac-Man (no framework, no deps) built to practise **spec-driven development** (see `README.md`). There is no `package.json`, build step, linter, or test suite — do not add tooling unless the user asks.

## Run & verify

- Open `src/index.html` directly in a browser; `file://` works. No server, no bundle.
- There is no automated check. Verify changes by playing the game with the devtools console open.
- `src/index.html` hardcodes the canvas at 560×620 (`#game-wrap` in `style.css` repeats it). Any maze-size change must update the canvas attributes, the CSS box, and `TILE` in `render.js` together.

## Script wiring (easy to break)

- All JS are **classic scripts**, not ES modules; they share state through `window` globals. Load order in `src/index.html` is significant: `maze.js → ghosts.js → game.js → render.js → main.js`.
- `ghosts.js` consumes `DIRS`, `OPPOSITE`, `canMove` and `isWall` from `game.js` (at call time) and `TUNNEL_ROW` from `maze.js`; `game.js` consumes globals from `maze.js` (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`) and `decideGhost`/`TRAIL_LENGTH`/`patrolLoop` from `ghosts.js`; `render.js` consumes `DIRS` from `game.js`; `main.js` calls `createGame/update/draw`.
- Never convert to `import`/`export` or reorder scripts. New files must be added to `index.html` after their dependencies.

## Game-model gotchas

- Coordinates are **grid cells**, not pixels (origin top-left, 28×31). Actors' `x`/`y` are fractional while moving; actions (turns, eating, ghost decisions) only fire when the actor lands on an integer cell — `aligned()` with 1e-3 tolerance in `game.js`.
- Speeds are cell/frame fractions chosen so they land exactly on integers: Pac-Man `0.125` (aligns every 8 frames), the `hunter` ghost `0.125` (every 8), and the other three ghosts `0.1` (every 10). A speed that does not divide 1 evenly makes actors drift past cells and never turn. Keep the 1/n pattern.
- Tile codes: `0` walkable, `1` wall, `2` dot, `3` pen door. Walls **and** the pen door block every actor (Pac-Man and ghosts); ghosts leave the pen by following their fixed `exitPath` rail, which ignores collisions.
- `MAZE` is pristine and must never be mutated. `createGame()` copies it into `game.grid`; all reads/writes of dots go through `game.grid` (render too).
- Maze rows are hand-drawn as 31 strings of exactly 28 chars, symmetric about the col 13/14 axis. Tunnel wrap only happens on `TUNNEL_ROW` (14).
- Pac-Man's start cell `(13,23)` is cleared in `createGame()` so the dot counter stays consistent with the visible dots — don't count dots from the raw strings.
- `main.js` rebuilds `#overlay`'s `innerHTML` when a game ends, so anything added inside `#overlay` markup is transient.

## Style

- Code comments and in-game UI text are **Spanish**. Match that.
- Spacing follows the existing prettier-ish style: `foo( bar )`, `grid[ y ][ x ]`, `'#fff'` with single quotes. Do not reformat files wholesale.

## Spec workflow (why this repo exists)

- Skills live in `.agents/skills/` (`spec`, `spec-impl`) and are pinned in `skills-lock.json` (source `Klerith/fernando-skills`). Both set `disable-model-invocation: true`: run them only when the user explicitly types `/spec` or `/spec-impl`.
- `/spec` produces `specs/NN-slug.md` (creating `specs/` and seeding `specs/.spec-config.yml` on first use) and must not write code. `specs/` does not exist yet, so the first spec is `01-`.
- `/spec-impl` refuses anything whose state is not Approved, creates branch `spec-NN-slug`, and by default never commits (`AutoCommitSteps: false`).
- Write specs in the same language as the existing ones / the user's prompt; keep the template in `.agents/skills/spec/template.md` as the section source of truth.

## Git

- Single `main` branch, no remote configured. Don't push or create remotes.

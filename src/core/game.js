/** Puzzle state machine. Pure data — the UI only reads and calls these. */
import { xform, key, bbox } from './geometry.js';

export function createGame(stage) {
  return {
    stage,
    targetSet: new Set(stage.cells.map(([x, y]) => key(x, y))),
    pieces: stage.pieces.map((p, i) => ({
      id: p.id,
      cells: p.cells,
      color: p.color == null ? i : p.color,
      rot: 0,
      flip: false,
      at: null,
      placedCells: null,
      sol: p.sol,
      species: p.species || stage.species,
    })),
    occupied: new Set(),
    history: [],
    selectedId: null,
    moves: 0,
    hints: stage.kind === 'kitten' ? 3 : 3,
    started: false,
    elapsed: 0,
    done: false,
  };
}

export function pieceById(game, id) {
  return game.pieces.find((p) => p.id === id) || null;
}

export function shapeOf(piece, rot = piece.rot, flip = piece.flip) {
  return xform(piece.cells, rot, flip);
}

export function shapeAt(piece, x, y) {
  return shapeOf(piece).map(([cx, cy]) => [cx + x, cy + y]);
}

export function fits(game, piece, x, y, rot = piece.rot, flip = piece.flip) {
  return xform(piece.cells, rot, flip).every(([cx, cy]) => {
    const k = key(cx + x, cy + y);
    return game.targetSet.has(k) && !game.occupied.has(k);
  });
}

export function select(game, id) {
  const piece = pieceById(game, id);
  if (!piece || piece.at) return false;
  game.selectedId = game.selectedId === id ? null : id;
  return true;
}

export function rotate(game, dir = 1) {
  const piece = pieceById(game, game.selectedId);
  if (!piece || piece.at) return false;
  piece.rot = ((piece.rot + dir) % 4 + 4) % 4;
  return true;
}

export function flip(game) {
  const piece = pieceById(game, game.selectedId);
  if (!piece || piece.at) return false;
  piece.flip = !piece.flip;
  return true;
}

export function place(game, id, x, y) {
  const piece = pieceById(game, id);
  if (!piece || piece.at) return false;
  const cells = shapeAt(piece, x, y);
  if (!fits(game, piece, x, y)) return false;
  piece.at = { x, y };
  piece.placedCells = cells;
  for (const [cx, cy] of cells) game.occupied.add(key(cx, cy));
  game.history.push({ id, x, y, rot: piece.rot, flip: piece.flip });
  game.moves += 1;
  game.selectedId = null;
  game.started = true;
  game.done = game.occupied.size === game.stage.cells.length;
  return true;
}

export function lift(game, id) {
  const piece = pieceById(game, id);
  if (!piece || !piece.at) return false;
  for (const [cx, cy] of piece.placedCells) game.occupied.delete(key(cx, cy));
  piece.at = null;
  piece.placedCells = null;
  // an explicit lift cancels the matching history entry
  const idx = game.history.map((h) => h.id).lastIndexOf(id);
  if (idx >= 0) game.history.splice(idx, 1);
  game.moves = Math.max(0, game.moves - 1);
  game.done = false;
  return true;
}

export function undo(game) {
  const last = game.history.pop();
  if (!last) return false;
  const piece = pieceById(game, last.id);
  if (!piece || !piece.at) return false;
  for (const [cx, cy] of piece.placedCells) game.occupied.delete(key(cx, cy));
  piece.at = null;
  piece.placedCells = null;
  piece.rot = last.rot;
  piece.flip = last.flip;
  game.selectedId = last.id;
  game.moves = Math.max(0, game.moves - 1);
  game.done = false;
  return true;
}

export function hintCells(game) {
  if (game.hints <= 0) return null;
  const piece = game.pieces.find((p) => !p.at);
  if (!piece) return null;
  const sol = piece.sol;
  const cells = xform(piece.cells, sol.rot, sol.flip).map(([cx, cy]) => [cx + sol.x, cy + sol.y]);
  game.hints -= 1;
  return { id: piece.id, cells };
}

export function resetPieceOrientation(game, id) {
  const piece = pieceById(game, id);
  if (!piece || piece.at) return false;
  piece.rot = 0;
  piece.flip = false;
  return true;
}

export function progressRatio(game) {
  return game.stage.cells.length ? game.occupied.size / game.stage.cells.length : 0;
}

export function stars(game) {
  const par = game.stage.par;
  const timeOk = game.elapsed <= par.seconds;
  const timeClose = game.elapsed <= par.seconds * 1.6;
  if (game.moves <= par.moves + 1 && timeOk) return 3;
  if (game.moves <= par.moves + 4 && timeClose) return 2;
  return 1;
}

export function remainingPieces(game) {
  return game.pieces.filter((p) => !p.at).length;
}

export function solutionCells(piece) {
  const s = piece.sol;
  return xform(piece.cells, s.rot, s.flip).map(([x, y]) => [x + s.x, y + s.y]);
}

export function solutionBounds(stage) {
  return bbox(stage.cells);
}

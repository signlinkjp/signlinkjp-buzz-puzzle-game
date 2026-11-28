import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, KITTEN_STAGES, FUSION_STAGES } from '../data/stages.js';
import * as Game from '../src/core/game.js';
import { stageState, recordClear, dailyStage, missingCats } from '../src/core/progress.js';

const kitten = KITTEN_STAGES[0];
const fusion = FUSION_STAGES[0];

test('a fresh game has every piece in the tray and nothing placed', () => {
  const game = Game.createGame(kitten);
  assert.equal(game.pieces.length, kitten.pieces.length);
  assert.ok(game.pieces.every((p) => p.at === null));
  assert.equal(game.occupied.size, 0);
  assert.equal(game.done, false);
  assert.equal(game.moves, 0);
  assert.equal(game.hints, 3);
});

test('placing every piece on its solution completes the stage', () => {
  const game = Game.createGame(kitten);
  for (const piece of game.pieces) {
    piece.rot = piece.sol.rot;
    piece.flip = Boolean(piece.sol.flip);
    assert.ok(Game.place(game, piece.id, piece.sol.x, piece.sol.y), piece.id);
  }
  assert.equal(game.occupied.size, kitten.cells.length);
  assert.equal(game.done, true);
  assert.equal(Game.remainingPieces(game), 0);
  assert.equal(game.moves, kitten.pieces.length);
});

test('a piece cannot be placed outside the silhouette or on top of another', () => {
  const game = Game.createGame(kitten);
  const piece = game.pieces[0];
  assert.equal(Game.place(game, piece.id, -5, -5), false);
  piece.rot = piece.sol.rot;
  piece.flip = Boolean(piece.sol.flip);
  assert.ok(Game.place(game, piece.id, piece.sol.x, piece.sol.y));
  const second = game.pieces[1];
  second.rot = second.sol.rot;
  second.flip = Boolean(second.sol.flip);
  assert.equal(Game.place(game, second.id, piece.sol.x, piece.sol.y), false);
});

test('undo returns the last piece and its move', () => {
  const game = Game.createGame(kitten);
  const piece = game.pieces[0];
  piece.rot = piece.sol.rot;
  piece.flip = Boolean(piece.sol.flip);
  Game.place(game, piece.id, piece.sol.x, piece.sol.y);
  assert.equal(game.moves, 1);
  assert.equal(Game.undo(game), true);
  assert.equal(game.moves, 0);
  assert.equal(game.pieces[0].at, null);
  assert.equal(game.occupied.size, 0);
});

test('rotate and flip work only on a selected, unplaced piece', () => {
  const game = Game.createGame(kitten);
  Game.select(game, game.pieces[0].id);
  Game.rotate(game, 1);
  assert.equal(game.pieces[0].rot, 1);
  Game.flip(game);
  assert.equal(game.pieces[0].flip, true);
  const piece = game.pieces[0];
  piece.rot = piece.sol.rot;
  piece.flip = Boolean(piece.sol.flip);
  Game.place(game, piece.id, piece.sol.x, piece.sol.y);
  Game.select(game, piece.id);
  assert.equal(Game.rotate(game, 1), false);
});

test('hints show a real solution and run out after three', () => {
  const game = Game.createGame(kitten);
  const target = new Set(kitten.cells.map(([x, y]) => x + ',' + y));
  for (let i = 0; i < 3; i++) {
    const hint = Game.hintCells(game);
    assert.ok(hint);
    for (const [x, y] of hint.cells) assert.ok(target.has(x + ',' + y));
  }
  assert.equal(game.hints, 0);
  assert.equal(Game.hintCells(game), null);
});

test('stars reward few moves and a quick solve', () => {
  const game = Game.createGame(kitten);
  game.moves = kitten.pieces.length;
  game.elapsed = 20;
  assert.equal(Game.stars(game), 3);
  game.moves = kitten.pieces.length + 3;
  game.elapsed = kitten.par.seconds * 1.5;
  assert.equal(Game.stars(game), 2);
  game.moves = kitten.pieces.length + 20;
  assert.equal(Game.stars(game), 1);
});

test('unlock flow: first cat open, fusion needs its three cats', () => {
  const state = { progress: {}, collected: [], pro: false };
  assert.equal(stageState(kitten, state), 'open');
  assert.equal(stageState(KITTEN_STAGES[1], state), 'locked');
  assert.equal(stageState(fusion, state), 'needs');
  assert.deepEqual(missingCats(fusion, state), ['mike', 'chatora', 'kuro']);
  recordClear(state, kitten, { moves: 4, time: 30, stars: 3 });
  assert.ok(state.collected.includes('mike'));
  assert.equal(stageState(KITTEN_STAGES[1], state), 'open');
});

test('Premium opens the world chapter but never invents a cat', () => {
  const state = { progress: {}, collected: [], pro: true };
  assert.equal(stageState(KITTEN_STAGES[10], state), 'locked'); // still needs the previous cat
  assert.equal(stageState(fusion, state), 'needs');
});

test('daily challenge is stable within a day and avoids locked stages', () => {
  const state = { progress: {}, collected: [], pro: false };
  const date = new Date('2026-11-28T09:00:00+09:00');
  const a = dailyStage(state, date);
  const b = dailyStage(state, date);
  assert.equal(a.stage.id, b.stage.id);
  assert.equal(a.key, '2026-11-28');
  assert.ok(!a.stage.pro);
});

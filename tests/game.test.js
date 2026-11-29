import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../data/stages.js';
import * as Game from '../src/core/game.js';
import { rotate, flip, occupancy, solved, key, normalize } from '../src/core/engine.js';
import * as Progress from '../src/core/progress.js';

const STAGE = STAGES.find((s) => s.id === 'mike-0');
const PENT = STAGES.find((s) => s.id === 'pent-10x6');

function freshSave() {
  return {
    clears: {}, boards: {}, solutions: {}, park: {}, pro: false,
    settings: { lang: 0, size: 0, motion: false, sound: false, music: false, vibration: false },
    stats: { plays: 0, clears: 0 },
    quiz: { answered: 0, correct: 0 },
  };
}

function solve(game, save) {
  game.pieces.forEach((piece, index) => {
    const points = game.stage.solution[index][1];
    const at = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
    Game.applySolution(piece, game.stage, index);
    Game.place(game, index, at, save);
  });
}

test('a fresh game starts with every piece in the tray', () => {
  const game = Game.createGame(STAGE);
  assert.equal(game.pieces.length, STAGE.solution.length);
  assert.ok(game.pieces.every((p) => p.at === null));
  assert.equal(game.occupied, undefined);
  assert.equal(game.done, false);
  assert.equal(game.hintsLeft, 3);
  assert.equal(game.zoom, 1);
});

test('pieces carry their own 4x4 artwork in the same order as their cells', () => {
  const game = Game.createGame(STAGE);
  for (const piece of game.pieces) {
    assert.equal(piece.ink.length, piece.cells.length);
    for (const ink of piece.ink) assert.equal(typeof ink, 'string');
  }
});

test('rotating and flipping keep the piece artwork aligned', () => {
  const game = Game.createGame(STAGE);
  const piece = game.pieces[0];
  const mapping = () => piece.cells.map(([x, y], i) => `${x},${y}:${piece.ink[i]}`).sort().join('|');
  const start = mapping();
  Game.select(game, 0);
  Game.transform(game, 'rotate');
  assert.equal(piece.cells.length, piece.ink.length);
  for (let i = 0; i < 3; i++) Game.transform(game, 'rotate');
  Game.transform(game, 'flip', false);
  Game.transform(game, 'flip', false);
  for (let i = 0; i < 4; i++) Game.transform(game, 'rotate');
  assert.equal(mapping(), start);
  for (let i = 0; i < 2; i++) Game.transform(game, 'flip', false);
  assert.equal(piece.cells.length, piece.ink.length);
  assert.equal(piece.ink.some((v) => !v), false);
});

test('solving a stage marks it cleared and records stats', () => {
  const save = freshSave();
  const game = Game.createGame(STAGE);
  solve(game, save);
  assert.equal(game.done, true);
  assert.ok(save.clears[STAGE.id]);
  assert.equal(game.pieces.filter((p) => p.at).length, game.pieces.length);
});

test('a piece cannot leave the silhouette or overlap another', () => {
  const save = freshSave();
  const game = Game.createGame(STAGE);
  const piece = game.pieces[0];
  assert.equal(Game.place(game, 0, [-5, -5], save).ok, false);
  const points = STAGE.solution[0][1];
  const at = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
  Game.applySolution(piece, STAGE, 0);
  assert.equal(Game.place(game, 0, at, save).ok, true);
  const second = game.pieces[1];
  Game.applySolution(second, STAGE, 1);
  assert.equal(Game.place(game, 1, at, save).ok, false);
});

test('an alternative tiling of the same board also counts as solved', () => {
  const mask = new Map([['0,0', ''], ['1,0', ''], ['2,0', ''], ['3,0', '']]);
  const a = { cells: [[0, 0], [1, 0]], at: [0, 0] };
  const b = { cells: [[0, 0], [1, 0]], at: [2, 0] };
  assert.equal(solved([a, b], mask), true);
  assert.equal(solved([{ ...a, at: [2, 0] }, { ...b, at: [0, 0] }], mask), true);
  assert.equal(solved([a, { ...b, at: [1, 0] }], mask), false);
  assert.equal(solved([a, { ...b, at: null }], mask), false);
});

test('undo and remove restore the tray state', () => {
  const save = freshSave();
  const game = Game.createGame(STAGE);
  const points = STAGE.solution[0][1];
  const at = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
  Game.applySolution(game.pieces[0], STAGE, 0);
  Game.place(game, 0, at, save);
  assert.ok(game.pieces[0].at);
  assert.equal(Game.undo(game), true);
  assert.equal(game.pieces[0].at, null);
  Game.select(game, 0);
  const at2 = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
  Game.applySolution(game.pieces[0], STAGE, 0);
  Game.place(game, 0, at2, save);
  assert.equal(Game.removeSelected(game), true);
  assert.equal(game.pieces[0].at, null);
});

test('hints point at a real solution spot and run out', () => {
  const game = Game.createGame(STAGE);
  const mask = new Set(STAGE.pixels.map(([x, y]) => key(x, y)));
  for (let i = 0; i < 3; i++) {
    const result = Game.hint(game);
    assert.equal(result.ok, true);
    for (const [x, y] of game.hint) assert.ok(mask.has(key(x, y)));
  }
  assert.equal(Game.hint(game).ok, false);
  assert.equal(game.hintsLeft, 0);
});

test('a restored board comes back in the same orientation', () => {
  const save = freshSave();
  const game = Game.createGame(STAGE);
  const points = STAGE.solution[0][1];
  const at = [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
  Game.applySolution(game.pieces[0], STAGE, 0);
  Game.place(game, 0, at, save);
  Game.persistBoard(game, save);
  const restored = Game.restorePieces(STAGE, Game.buildMask(STAGE), save.boards[STAGE.id]);
  assert.deepEqual(restored[0].at, at);
  assert.equal(JSON.stringify(normalize(restored[0].cells)), JSON.stringify(normalize(game.pieces[0].cells)));
  assert.equal(restored[0].ink.length, restored[0].cells.length);
});

test('pentomino: one valid solution is recorded once, mirrors count as one', () => {
  const save = freshSave();
  const game = Game.createGame(PENT);
  solve(game, save);
  assert.equal(game.done, true);
  assert.equal(save.solutions[PENT.id].length, 1);
  const again = Game.createGame(PENT);
  solve(again, save);
  assert.equal(save.solutions[PENT.id].length, 1);
});

test('progress gate: the first 20 cats free, PRO for the other 110 and every board', () => {
  const save = freshSave();
  const freeStage = STAGES.find((s) => s.id === 'mike-0');
  const lastFree = STAGES.find((s) => s.id === 'american_shorthair-0');
  const proStage = STAGES.find((s) => s.id === 'american_wirehair-0');
  assert.equal(Progress.stageOpen(freeStage, save), true);
  assert.equal(Progress.stageOpen(lastFree, save), true);
  assert.equal(Progress.stageOpen(proStage, save), false);
  assert.equal(Progress.stageOpen(proStage, { ...save, pro: true }), true);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.id === 'tiger-big'), save), false);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.id === 'pent-10x6'), save), false);
});

test('collection credit requires the exact cat; shared coat previews remain available', () => {
  const save = freshSave();
  save.clears['mike-0'] = { moves: 5, time: 30 };
  const found = Progress.discoveredSpecies(save);
  assert.ok(found.includes('mike'));
  assert.ok(!found.includes('shiromike'));
  assert.equal(Progress.bookProgress(save).found, 1);
  assert.ok(Progress.bookEntryVisible(Progress.speciesOf.get('shiromike'), save));
  assert.deepEqual(Progress.discoveredSpecies({...freshSave(), pro:true}), []);
  save.clears['pent-10x6'] = {moves:12};
  assert.deepEqual(Progress.discoveredSpecies(save), ['mike']);
  assert.equal(Progress.bookProgress(save).total, 130);
});

test('quiz offers four options and one right answer', () => {
  const save = freshSave();
  save.clears['mike-0'] = { moves: 5, time: 30 };
  for (let i = 0; i < 6; i++) {
    const q = Progress.quizQuestion(save, i, 0);
    assert.equal(q.options.length, 4);
    assert.ok(q.options.includes(q.correct));
    assert.ok(q.fact);
  }
});

test('daily puzzle is stable within a day', () => {
  const save = freshSave();
  const date = new Date('2026-11-28T09:00:00+09:00');
  assert.equal(Progress.dailyStage(save, date).stage.id, Progress.dailyStage(save, date).stage.id);
  assert.equal(Progress.dailyStage(save, date).key, '2026-11-28');
  assert.equal(Progress.dailyStage(save, date).stage.pro, false);
});

test('all 665 shipped boards complete through the actual game engine and record exact stage ids', () => {
  const save = freshSave(); save.pro = true;
  for (const st of STAGES) {
    const game = Game.createGame(st);
    solve(game, save);
    assert.equal(game.done, true, st.id);
    assert.ok(save.clears[st.id], st.id);
    assert.equal(game.pieces.filter(p => p.at).length, st.solution.length, st.id);
  }
  assert.equal(Object.keys(save.clears).length, 665);
  assert.equal(Progress.bookProgress(save).found,130);
  assert.equal(Progress.collectionStats(save).poses,650);
  assert.equal(Progress.collectionStats(save).cats,130);
});

test('a save made before v1.1 keeps its cats, park and cleared count without errors', () => {
  const save = freshSave();
  // poses that are no longer shipped, plus one that still is
  save.clears['mike-4'] = { moves: 15 };
  save.clears['persian-8'] = { moves: 6 };
  save.clears['mike-0'] = { moves: 4 };
  save.last = 'mike-4';
  assert.deepEqual(Progress.discoveredSpecies(save).sort(), ['mike', 'persian']);
  assert.ok(Progress.parkCats(save).some((b) => b.species === 'mike'));
  assert.equal(Progress.clearedCount(save), 1);
  assert.equal(Progress.lastStage(save).id, 'mike-0');
  save.last = 'persian-8';
  assert.equal(Progress.lastStage(save).id, 'persian-0');
  assert.ok(Progress.collectionStats(save).cleared >= 1);
  assert.equal(Progress.achievements(save).find((a) => a.id === 'first').done, true);
});

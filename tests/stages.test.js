import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, POSES } from '../data/stages.js';
import { BREEDS } from '../data/breeds.js';
import { SPECIES, LOOKS, REGIONS } from '../data/species.js';
import * as Progress from '../src/core/progress.js';

const CAT = STAGES.filter((s) => s.species && !s.challenge && !s.catBoard);
const HOUSE = CAT.filter((s) => !s.big);
const BIG = STAGES.filter((s) => s.big);
const PENT = STAGES.filter((s) => s.challenge && /×/.test(s.challenge));
const BOARDS = STAGES.filter((s) => s.catBoard);

function key(x, y) {
  return x + ',' + y;
}
function connected(cells) {
  const set = new Set(cells.map(([x, y]) => key(x, y)));
  const start = cells[0];
  const seen = new Set([key(start[0], start[1])]);
  const stack = [start];
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const k = key(n[0], n[1]);
      if (set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push(n);
      }
    }
  }
  return seen.size === set.size;
}
function holes(cells) {
  const set = new Set(cells.map(([x, y]) => key(x, y)));
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs) - 1;
  const x1 = Math.max(...xs) + 1;
  const y0 = Math.min(...ys) - 1;
  const y1 = Math.max(...ys) + 1;
  const seen = new Set([key(x0, y0)]);
  const stack = [[x0, y0]];
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const k = key(n[0], n[1]);
      if (n[0] >= x0 && n[0] <= x1 && n[1] >= y0 && n[1] <= y1 && !set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push(n);
      }
    }
  }
  return (x1 - x0 + 1) * (y1 - y0 + 1) - set.size - seen.size;
}

test('735 boards: 595 house + 125 wild + 15 pure puzzles', () => {
  assert.equal(STAGES.length, 735);
  assert.equal(CAT.length, 720);
  assert.equal(HOUSE.length, 595);
  assert.equal(BIG.length, 125);
  assert.equal(PENT.length, 3);
  assert.equal(BOARDS.length, 12);
  assert.equal(POSES.length, 10);
  for (const pose of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    assert.equal(HOUSE.filter((s) => s.pose === pose).length, [0,1,2,3,5].includes(pose) ? 105 : 14, `pose ${pose}`);
  }
  assert.equal(new Set(STAGES.map((s) => s.id)).size, STAGES.length);
});

test('every stage is covered exactly by its shipped solution', () => {
  for (const stage of STAGES) {
    const mask = new Set(stage.pixels.map(([x, y]) => key(x, y)));
    assert.equal(mask.size, stage.pixels.length, `${stage.id} duplicate cells`);
    const got = new Set();
    for (const [label, points] of stage.solution) {
      assert.ok(label && points.length >= 2, `${stage.id}/${label} too small`);
      assert.ok(points.length <= 10, `${stage.id}/${label} too big`);
      assert.ok(connected(points), `${stage.id}/${label} not connected`);
      for (const [x, y] of points) {
        const k = key(x, y);
        assert.ok(mask.has(k), `${stage.id}/${label} outside the cat`);
        assert.ok(!got.has(k), `${stage.id}/${label} overlaps`);
        got.add(k);
      }
    }
    assert.equal(got.size, mask.size, `${stage.id} not fully covered`);
    const tiny = stage.solution.filter(([, points]) => points.length <= 2).length;
    assert.ok(tiny <= 2, `${stage.id} has ${tiny} tiny pieces`);
    const total = stage.solution.reduce((n, [, points]) => n + points.length, 0);
    assert.ok(total / stage.solution.length >= 4.4, `${stage.id} pieces too small on average`);
  }
});

test('the difficulty curve starts at four pieces and climbs pose by pose', () => {
  const legacy = HOUSE.filter(s=>!s.expansion);
  const sit = legacy.filter((s) => s.pose === 0);
  assert.ok(sit.every((s) => s.solution.length >= 4 && s.solution.length <= 6), 'sit 4-6 pieces');
  assert.ok(sit.some((s) => s.solution.length === 4), 'a four-piece first win');
  const mean = (pose) => legacy.filter((s) => s.pose === pose)
    .reduce((n, s) => n + s.solution.length, 0) / 14;
  const order = [0, 8, 1, 9, 2, 3, 4, 5, 6, 7];
  for (let i = 1; i < order.length; i++) {
    assert.ok(mean(order[i]) > mean(order[i - 1]) + 0.4,
      `pose ${order[i]} must be harder than pose ${order[i - 1]}`);
  }
  assert.ok(mean(7) >= 24, 'the last pose is a master board');
  assert.ok(BIG.filter(s=>!s.expansion).every((s) => s.solution.length >= 25), 'big cats are master boards');
  for (const stage of CAT) {
    const expected = stage.solution.length <= 6 ? 0 : stage.solution.length <= 12 ? 1
      : stage.solution.length <= 18 ? 2 : stage.solution.length <= 25 ? 3 : 4;
    assert.equal(stage.difficulty, expected, `${stage.id} difficulty`);
  }
});

test('every cat silhouette is one connected, hole-free mass', () => {
  for (const stage of CAT) {
    const cells = stage.pixels.map(([x, y]) => [x, y]);
    assert.ok(connected(cells), `${stage.id} disconnected`);
    assert.equal(holes(cells), 0, `${stage.id} has a hole`);
    assert.ok(stage.w >= 6 && stage.w <= 22 && stage.h >= 6 && stage.h <= 20, `${stage.id} ${stage.w}x${stage.h}`);
    assert.ok(cells.length >= 18 && cells.length <= 160, `${stage.id} ${cells.length} cells`);
    assert.ok(stage.solution.length >= 4 && stage.solution.length <= 32, `${stage.id} pieces ${stage.solution.length}`);
  }
});

test('every cell carries 4x4 dots of its own artwork', () => {
  for (const stage of STAGES) {
    assert.ok(stage.palette.length <= 36, `${stage.id} palette`);
    for (const [x, y, ink] of stage.pixels) {
      assert.equal(ink.length, 16, `${stage.id}/${x},${y} ink`);
      for (const ch of ink) assert.ok(parseInt(ch, 36) < stage.palette.length, `${stage.id} bad colour`);
    }
  }
});

test('display sprites cover the board exactly and the book shares one sprite per coat', () => {
  for (const stage of CAT) {
    assert.ok(stage.image.length >= 20 && stage.image[0].length >= 20, `${stage.id} image`);
    for (const line of stage.image) assert.equal(line.length, stage.image[0].length);
    assert.ok(stage.image.length >= stage.h * 4, `${stage.id} image too short`);
  }
  for (const board of BOARDS) {
    assert.equal(board.pixels.length, 60, `${board.id} cells`);
    assert.equal(board.solution.length, 12, `${board.id} pieces`);
    for (const [, pts] of board.solution) assert.equal(pts.length, 5, `${board.id} piece size`);
    const cells = board.pixels.map(([x, y]) => [x, y]);
    assert.ok(connected(cells), `${board.id} disconnected`);
    assert.equal(holes(cells), 0, `${board.id} has a hole`);
    assert.ok(board.image && board.image.length > 20, `${board.id} image`);
  }
  for (const sp of SPECIES) {
    assert.ok(sp.sprite.length > 10 && sp.sprite[0].length > 10, `${sp.id} sprite`);
    assert.ok(sp.fact[0] && sp.fact[1] && sp.origin[0] && sp.origin[1], `${sp.id} metadata`);
    assert.ok(LOOKS[sp.look], `${sp.id} look`);
    assert.ok(REGIONS[sp.region], `${sp.id} region`);
    assert.ok(sp.flag && sp.flag.length >= 2, `${sp.id} flag`);
  }
});

test('catalogue: 130 unique entries, 105 house + 25 big cats', () => {
  assert.equal(SPECIES.length, 130);
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, 130);
  assert.equal(SPECIES.filter((s) => s.family === 'house').length, 105);
  assert.equal(SPECIES.filter((s) => s.family === 'big').length, 25);
  assert.ok(Object.keys(LOOKS).length >= 40);
});

test('130 playable catalogue entries, five basic poses and preserved bonuses', () => {
  assert.equal(BREEDS.length, 130);
  const house = BREEDS.filter((b) => !b.big);
  assert.equal(house.length, 105);
  assert.equal(BREEDS.filter((b) => b.free).length, 8);
  for (const breed of house) {
    const list = Progress.breedStages(breed.species);
    assert.ok([5,10].includes(list.length), breed.species);
    assert.deepEqual([...list].map((s) => s.pose).sort((a, b) => a - b), list.length===10?[0,1,2,3,4,5,6,7,8,9]:[0,1,2,3,5]);
    assert.deepEqual(list.map((s) => s.solution.length),
      [...list].map((s) => s.solution.length).sort((a, b) => a - b),
      `${breed.species} stages listed easiest first`);
  }
  for (const breed of BREEDS.filter((b) => b.big)) {
    const stage = STAGES.find((s) => s.species === breed.species && s.big);
    assert.ok(stage, breed.species);
    assert.deepEqual(Progress.breedStages(breed.species).map(s=>s.pose).sort((a,b)=>a-b),[0,1,2,3,5]);
    assert.equal(stage.pro, true);
  }
});

test('free tier: 8 cats open, Premium opens the other six and the big cats', () => {
  const save = { clears: {}, boards: {}, solutions: {}, park: {}, pro: false };
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.id === 'mike-0'), save), true);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.species === 'sabi'), save), false);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.species === 'sabi'), { ...save, pro: true }), true);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.id === 'tiger-big'), save), false);
  assert.equal(Progress.stageOpen(STAGES.find((s) => s.id === 'pent-10x6'), save), true);
});

test('world map regions cover every catalogue entry', () => {
  const save = { clears: {}, boards: {}, solutions: {}, park: {}, pro: false };
  const regions = Progress.worldRegions(save);
  assert.ok(regions.length >= 8);
  const total = regions.reduce((n, r) => n + r.total, 0);
  assert.equal(total, SPECIES.length);
  assert.equal(Progress.mapProgress(save).visited, 0);
  const visited = { ...save, clears: { 'mike-0': {} } };
  assert.ok(Progress.mapProgress(visited).visited >= 1);
});

test('achievements start locked and unlock from real progress', () => {
  const save = { clears: {}, boards: {}, solutions: {}, park: {}, pro: false, quiz: { answered: 0, correct: 0 } };
  const before = Progress.achievements(save);
  assert.equal(before.length, Progress.ACHIEVEMENTS.length);
  assert.equal(before.find((a) => a.id === 'first').done, false);
  const after = Progress.achievements({ ...save, clears: { 'mike-0': {} } });
  assert.equal(after.find((a) => a.id === 'first').done, true);
  assert.equal(after.find((a) => a.id === 'hundred').done, false);
});

test('pentomino boards use all twelve pieces once', () => {
  for (const board of [...PENT, ...BOARDS]) {
    assert.equal(board.solution.length, 12, board.id);
    assert.equal(new Set(board.solution.map(([label]) => label)).size, 12, board.id);
    assert.equal(board.solution.reduce((n, [, pts]) => n + pts.length, 0), board.pixels.length, board.id);
  }
});

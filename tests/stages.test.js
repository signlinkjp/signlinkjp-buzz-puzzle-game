import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, POSES } from '../data/stages.js';
import { BREEDS } from '../data/breeds.js';
import { SPECIES, LOOKS, REGIONS } from '../data/species.js';

const CAT = STAGES.filter((s) => !s.challenge);
const BIG = STAGES.filter((s) => s.big);
const PENT = STAGES.filter((s) => s.challenge && /×/.test(s.challenge));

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

test('70 house stages + 12 big-cat stages + 3 pentomino boards', () => {
  assert.equal(STAGES.length, 85);
  assert.equal(CAT.length, 70);
  assert.equal(BIG.length, 12);
  assert.equal(PENT.length, 3);
  assert.equal(POSES.length, 5);
  for (const pose of [0, 1, 2, 3, 4]) {
    assert.equal(CAT.filter((s) => s.pose === pose).length, 14);
  }
  assert.equal(new Set(STAGES.map((s) => s.id)).size, STAGES.length);
});

test('every stage is covered exactly by its shipped solution', () => {
  for (const stage of STAGES) {
    const mask = new Set(stage.pixels.map(([x, y]) => key(x, y)));
    assert.equal(mask.size, stage.pixels.length, `${stage.id} duplicate cells`);
    const got = new Set();
    for (const [label, points] of stage.solution) {
      assert.ok(label && points.length >= 4, `${stage.id}/${label} too small`);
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
  }
});

test('every cat silhouette is one connected, hole-free mass', () => {
  for (const stage of CAT) {
    const cells = stage.pixels.map(([x, y]) => [x, y]);
    assert.ok(connected(cells), `${stage.id} disconnected`);
    assert.equal(holes(cells), 0, `${stage.id} has a hole`);
    assert.ok(stage.w >= 8 && stage.w <= 16 && stage.h >= 5 && stage.h <= 16, `${stage.id} ${stage.w}x${stage.h}`);
    assert.ok(cells.length >= 40 && cells.length <= 110, `${stage.id} ${cells.length} cells`);
    assert.ok(stage.solution.length >= 6 && stage.solution.length <= 22, `${stage.id} pieces ${stage.solution.length}`);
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

test('display sprites and book sprites are complete', () => {
  for (const stage of CAT) {
    assert.ok(stage.image.length >= 20 && stage.image[0].length >= 20, `${stage.id} image`);
    for (const line of stage.image) assert.equal(line.length, stage.image[0].length);
  }
  for (const sp of SPECIES) {
    assert.ok(sp.sprite.length > 10 && sp.sprite[0].length > 10, `${sp.id} sprite`);
    assert.ok(sp.fact[0] && sp.fact[1] && sp.origin[0] && sp.origin[1], `${sp.id} metadata`);
    assert.ok(LOOKS[sp.look], `${sp.id} look`);
    assert.ok(REGIONS[sp.region], `${sp.id} region`);
  }
});

test('catalogue: 130 unique entries, 105 house + 25 big cats', () => {
  assert.equal(SPECIES.length, 130);
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, 130);
  assert.equal(SPECIES.filter((s) => s.family === 'house').length, 105);
  assert.equal(SPECIES.filter((s) => s.family === 'big').length, 25);
  for (const sp of SPECIES) {
    assert.ok(sp.rarity >= 1 && sp.rarity <= 5, `${sp.id} rarity`);
    assert.ok(sp.ja && sp.en && sp.trait, `${sp.id} names`);
  }
});

test('26 playable breeds: 14 house cats with 5 poses and 12 big cats', () => {
  assert.equal(BREEDS.length, 26);
  const house = BREEDS.filter((b) => !b.big);
  const big = BREEDS.filter((b) => b.big);
  assert.equal(house.length, 14);
  assert.equal(big.length, 12);
  for (const breed of house) {
    const stages = STAGES.filter((s) => s.species === breed.species && !s.challenge);
    assert.equal(stages.length, 5, `${breed.species} has ${stages.length}`);
  }
  for (const breed of big) {
    assert.ok(STAGES.some((s) => s.species === breed.species && s.big), breed.species);
  }
  for (const breed of BREEDS) {
    assert.ok(breed.nameJa && breed.nameEn && breed.country[0] && breed.history[0], `${breed.species} info`);
  }
});

test('free tier: 8 cats, daily, easy pentomino; Premium opens the rest', () => {
  const freeBreeds = BREEDS.filter((b) => b.free);
  assert.equal(freeBreeds.length, 8);
  const freeStages = STAGES.filter((s) => !s.pro && !s.challenge);
  assert.equal(freeStages.length, 40);
  const proStages = STAGES.filter((s) => s.pro);
  assert.ok(proStages.length >= 34, `pro stages ${proStages.length}`);
  assert.ok(PENT.filter((p) => !p.pro).length === 1);
  assert.equal(BIG.every((s) => s.pro), true);
});

test('pentomino boards use all twelve pieces once', () => {
  const labels = 'FILNPTUVWXYZ';
  for (const board of PENT) {
    assert.equal(board.solution.length, 12, board.id);
    assert.equal([...new Set(board.solution.map(([l]) => l))].sort().join(''), [...labels].sort().join(''), board.id);
    const cells = new Set();
    for (const [, points] of board.solution) {
      assert.equal(points.length, 5, board.id);
      for (const [x, y] of points) {
        assert.ok(x >= 0 && x < board.w && y >= 0 && y < board.h, `${board.id} out of board`);
        assert.ok(!cells.has(key(x, y)), `${board.id} overlap`);
        cells.add(key(x, y));
      }
    }
    assert.equal(cells.size, board.w * board.h, board.id);
  }
});

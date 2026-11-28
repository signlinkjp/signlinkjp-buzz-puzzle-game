import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, KITTEN_STAGES, FUSION_STAGES } from '../data/stages.js';
import { SPECIES, LOOKS } from '../data/species.js';

function norm(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
function xform(cells, rot = 0, flip = false) {
  let out = cells.map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x]);
  return norm(out);
}
function neighbors(c) {
  return [[c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]];
}
function connected(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const start = cells[0];
  const seen = new Set([start[0] + ',' + start[1]]);
  const stack = [start];
  while (stack.length) {
    const c = stack.pop();
    for (const n of neighbors(c)) {
      const k = n[0] + ',' + n[1];
      if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(n); }
    }
  }
  return seen.size === set.size;
}
function holes(cells) {
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1;
  const y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const seen = new Set([x0 + ',' + y0]);
  const stack = [[x0, y0]];
  while (stack.length) {
    const c = stack.pop();
    for (const n of neighbors(c)) {
      const k = n[0] + ',' + n[1];
      if (n[0] >= x0 && n[0] <= x1 && n[1] >= y0 && n[1] <= y1 && !set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push(n);
      }
    }
  }
  return (x1 - x0 + 1) * (y1 - y0 + 1) - set.size - seen.size;
}

test('32 stages: 26 kitten puzzles and 6 big-cat fusions', () => {
  assert.equal(STAGES.length, 32);
  assert.equal(KITTEN_STAGES.length, 26);
  assert.equal(FUSION_STAGES.length, 6);
});

test('every stage is solved exactly by its shipped solution', () => {
  for (const stage of STAGES) {
    const target = new Set(stage.cells.map(([x, y]) => x + ',' + y));
    const got = new Set();
    for (const piece of stage.pieces) {
      assert.ok(piece.cells.length >= 4, `${stage.id}/${piece.id} piece too small`);
      for (const [x, y] of xform(piece.cells, piece.sol.rot, piece.sol.flip)) {
        const k = (x + piece.sol.x) + ',' + (y + piece.sol.y);
        assert.ok(target.has(k), `${stage.id}/${piece.id} leaves the target`);
        assert.ok(!got.has(k), `${stage.id}/${piece.id} overlaps`);
        got.add(k);
      }
    }
    assert.deepEqual([...got].sort(), [...target].sort(), `${stage.id} not fully covered`);
    assert.ok(connected(stage.cells), `${stage.id} silhouette disconnected`);
    assert.equal(holes(stage.cells), 0, `${stage.id} silhouette has holes`);
  }
});

test('every kitten has a harder custom variant that also tiles', () => {
  for (const stage of KITTEN_STAGES) {
    assert.ok(stage.altPieces.length > stage.pieces.length, `${stage.id} missing altPieces`);
    const target = new Set(stage.cells.map(([x, y]) => x + ',' + y));
    const got = new Set();
    for (const piece of stage.altPieces) {
      for (const [x, y] of xform(piece.cells, piece.sol.rot, piece.sol.flip)) {
        const k = (x + piece.sol.x) + ',' + (y + piece.sol.y);
        assert.ok(target.has(k), `${stage.id}/alt leaves the target`);
        assert.ok(!got.has(k), `${stage.id}/alt overlaps`);
        got.add(k);
      }
    }
    assert.equal(got.size, target.size, `${stage.id}/alt not covered`);
  }
});

test('fusion boards are built from cats that exist and fit the board', () => {
  const ids = new Set(SPECIES.map((s) => s.id));
  for (const stage of FUSION_STAGES) {
    assert.ok(stage.pieces.length >= 3 && stage.pieces.length <= 5);
    for (const piece of stage.pieces) {
      assert.ok(ids.has(piece.species), `${stage.id} unknown species ${piece.species}`);
    }
    assert.ok(stage.cells.length >= 60, `${stage.id} board too small`);
  }
});

test('catalogue: 130 unique species, 105 house + 25 big, all looks exist', () => {
  assert.equal(SPECIES.length, 130);
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, 130);
  assert.equal(SPECIES.filter((s) => s.family === 'house').length, 105);
  assert.equal(SPECIES.filter((s) => s.family === 'big').length, 25);
  for (const sp of SPECIES) {
    assert.ok(LOOKS[sp.look], `${sp.id} look ${sp.look} missing`);
    assert.ok(sp.rarity >= 1 && sp.rarity <= 5, `${sp.id} rarity`);
    assert.ok(sp.trait && sp.region && sp.ja && sp.en, `${sp.id} metadata`);
  }
});

test('free tier is playable from the start; the rest is Premium', () => {
  const free = STAGES.filter((s) => !s.pro);
  assert.ok(free.length >= 9, 'at least the 10 basic cats + first fusion are free');
  assert.ok(free.some((s) => s.kind === 'fusion'));
  assert.ok(STAGES.filter((s) => s.pro).length >= 15);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../data/stages.js';

/* A stage ships one exact cover.  Two cats may look alike but their cut must
   not: this mirrors scripts/puzzle-diversity.py, the audit the dog edition
   ships with.  Pentomino cat boards use all twelve pieces by definition, so
   they stay out of the comparison. */
const CATS = STAGES.filter((s) => s.species && !s.challenge && !s.catBoard);

const TRANSFORMS = [];
for (const swap of [false, true]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) TRANSFORMS.push([swap, sx, sy]);
const point = ([x, y], [swap, sx, sy]) => (swap ? [y * sx, x * sy] : [x * sx, y * sy]);

function normal(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
const key = (cells) => cells.map((c) => c.join(',')).join(';');
const parts = (stage) => stage.solution.map(([, cells]) => cells);

function layout(stage) {
  const moved = TRANSFORMS.map((t) => parts(stage).map((piece) => piece.map((cell) => point(cell, t))));
  const keys = moved.map((set) => {
    const dx = Math.min(...set.flat().map((c) => c[0]));
    const dy = Math.min(...set.flat().map((c) => c[1]));
    return set.map((piece) => key(normal(piece.map(([x, y]) => [x - dx, y - dy])))).sort().join('|');
  });
  return keys.sort()[0];
}

function shapeOf(piece) {
  const forms = TRANSFORMS.map((t) => key(normal(piece.map((cell) => point(cell, t)))));
  return forms.sort()[0];
}

function contacts(stage) {
  const owner = new Map();
  parts(stage).forEach((piece, i) => piece.forEach(([x, y]) => owner.set(x + ',' + y, i)));
  const edges = new Map();
  for (const [cell, i] of owner) {
    const [x, y] = cell.split(',').map(Number);
    for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
      const j = owner.get(nx + ',' + ny);
      if (j !== undefined && j !== i) {
        const k = Math.min(i, j) + '-' + Math.max(i, j);
        edges.set(k, (edges.get(k) || 0) + 1);
      }
    }
  }
  return edges;
}

function features(stage) {
  const shapes = new Map();
  for (const piece of parts(stage)) shapes.set(shapeOf(piece), (shapes.get(shapeOf(piece)) || 0) + 1);
  const areas = new Map();
  for (const piece of parts(stage)) areas.set(piece.length, (areas.get(piece.length) || 0) + 1);
  const edge = contacts(stage);
  const degree = new Map();
  for (const k of edge.keys()) for (const i of k.split('-').map(Number)) degree.set(i, (degree.get(i) || 0) + 1);
  const contact = new Map();
  for (const [k, count] of edge) {
    const [i, j] = k.split('-').map(Number);
    const a = parts(stage)[i].length;
    const b = parts(stage)[j].length;
    const sig = [a, degree.get(i) || 0, b, degree.get(j) || 0].sort().join(':') + '|' + count;
    contact.set(sig, (contact.get(sig) || 0) + 1);
  }
  return [shapes, areas, contact];
}

function jaccard(a, b) {
  let inter = 0;
  let union = 0;
  for (const [k, n] of a) {
    inter += Math.min(n, b.get(k) || 0);
    union += Math.max(n, b.get(k) || 0);
  }
  for (const [k, n] of b) if (!a.has(k)) union += n;
  return union ? inter / union : 1;
}

function similarity(a, b) {
  return 0.55 * jaccard(a[0], b[0]) + 0.15 * jaccard(a[1], b[1]) + 0.3 * jaccard(a[2], b[2]);
}

test('no two cat stages share the same cut, piece inventory or a near-duplicate cut', () => {
  const layouts = new Map();
  const inventories = new Map();
  const rows = CATS.map((stage) => [stage, parts(stage), features(stage)]);
  for (const [stage, pieceList, feature] of rows) {
    const l = layout(stage);
    assert.ok(!layouts.has(l), `${stage.id} repeats the cut of ${layouts.get(l)}`);
    layouts.set(l, stage.id);
    const inv = [...feature[0]].sort().join('|');
    assert.ok(!inventories.has(inv), `${stage.id} repeats the pieces of ${inventories.get(inv)}`);
    inventories.set(inv, stage.id);
    assert.ok(pieceList.filter((p) => p.length <= 2).length <= 1, `${stage.id} has too many tiny pieces`);
  }
  let worst = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      if (Math.abs(rows[i][1].length - rows[j][1].length) > 1) continue;
      const value = similarity(rows[i][2], rows[j][2]);
      worst = Math.max(worst, value);
      assert.ok(value < 0.6, `${rows[i][0].id} and ${rows[j][0].id} are cut too similarly (${value.toFixed(3)})`);
    }
  }
  assert.ok(worst < 0.6);
});

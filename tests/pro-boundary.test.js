import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES } from '../data/stages.js';
import { SPECIES } from '../data/species.js';
import { BREEDS } from '../data/breeds.js';
import { FREE_SPECIES } from '../data/catalog-rules.js';
import { stageOpen } from '../src/core/progress.js';

const free = new Set(FREE_SPECIES);
const catStages = STAGES.filter((s) => s.species && !s.challenge && !s.catBoard);
const boardStages = STAGES.filter((s) => s.challenge || s.catBoard);

test('the free / PRO line is exactly the first 20 cats and 100 stages', () => {
  assert.equal(FREE_SPECIES.length, 20);
  assert.deepEqual(SPECIES.slice(0, 20).map((s) => s.id), [...FREE_SPECIES]);
  assert.equal(SPECIES.length, 130);
  assert.equal(catStages.length, 650);
  assert.equal(boardStages.length, 15);
  assert.equal(STAGES.length, 665);

  const freeStages = STAGES.filter((s) => !s.pro);
  const proStages = STAGES.filter((s) => s.pro);
  assert.equal(freeStages.length, 100);
  assert.equal(proStages.length, 565);
  assert.ok(freeStages.every((s) => free.has(s.species) && !s.challenge && !s.catBoard));
  assert.ok(proStages.every((s) => !free.has(s.species) || s.challenge || s.catBoard));
});

test('every cat carries five stages and every stage carries the matching PRO flag', () => {
  const counts = new Map();
  for (const stage of catStages) {
    assert.equal(Boolean(stage.pro), !free.has(stage.species), stage.id);
    counts.set(stage.species, (counts.get(stage.species) || 0) + 1);
  }
  assert.equal(counts.size, 130);
  for (const [species, count] of counts) assert.equal(count, 5, species);
  assert.ok(boardStages.every((s) => s.pro === true));
});

test('the breed book, the PRO page and the gate all read the same boundary', () => {
  for (const breed of BREEDS) {
    assert.equal(Boolean(breed.free), free.has(breed.species), breed.species);
  }
  const locked = { pro: false };
  const unlocked = { pro: true };
  for (const stage of STAGES) {
    assert.equal(stageOpen(stage, unlocked), true, stage.id);
    assert.equal(stageOpen(stage, locked), !stage.pro, stage.id);
  }
  assert.equal(stageOpen(undefined, unlocked), false);
});

test('the daily puzzle only draws from free stages for a free player', () => {
  const source = readFileSync(new URL('../src/core/progress.js', import.meta.url), 'utf8');
  assert.match(source, /const pool = HOUSE_STAGES\.filter\(\(s\) => !s\.pro\)/);
});

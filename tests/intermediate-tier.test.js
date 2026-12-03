import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES } from '../data/stages.js';
import { SPECIES } from '../data/species.js';
import { FREE_SPECIES, INTERMEDIATE_SPECIES } from '../data/catalog-rules.js';
import {
  BEGINNER_STAGES, INTERMEDIATE_STAGES, beginnerCleared, beginnerProgress,
  intermediateOpen, stageOpen, stageTier,
} from '../src/core/progress.js';

const free = new Set(FREE_SPECIES);
const intermediate = new Set(INTERMEDIATE_SPECIES);
const catStages = STAGES.filter((s) => s.species && !s.challenge && !s.catBoard);

test('Intermediate is the next 20 cats, 100 stages, still listed as PRO', () => {
  assert.equal(INTERMEDIATE_SPECIES.length, 20);
  assert.deepEqual(SPECIES.slice(20, 40).map((s) => s.id), [...INTERMEDIATE_SPECIES]);
  assert.equal(INTERMEDIATE_SPECIES.filter((id) => free.has(id)).length, 0);
  assert.equal(INTERMEDIATE_STAGES.length, 100);
  assert.ok(INTERMEDIATE_STAGES.every((s) => intermediate.has(s.species) && s.pro === true));
  assert.ok(catStages.filter((s) => !s.pro).every((s) => free.has(s.species)));
});

test('Beginner is the 20 free cats and nothing moves out of it', () => {
  assert.equal(BEGINNER_STAGES.length, 100);
  assert.ok(BEGINNER_STAGES.every((s) => free.has(s.species) && !s.pro));
  assert.equal(stageTier(BEGINNER_STAGES[0]), 'beginner');
  assert.equal(stageTier(INTERMEDIATE_STAGES[0]), 'intermediate');
  assert.equal(stageTier(STAGES.find((s) => s.challenge)), 'pro');
  assert.equal(stageTier(STAGES.find((s) => s.catBoard)), 'pro');
  assert.equal(stageTier(STAGES.find((s) => s.species === 'lion')), 'pro');
});

test('clearing every Beginner stage opens Intermediate for a free player', () => {
  const fresh = { pro: false, clears: {} };
  assert.equal(beginnerCleared(fresh), false);
  assert.equal(intermediateOpen(fresh), false);
  assert.equal(stageOpen(INTERMEDIATE_STAGES[0], fresh), false);
  assert.equal(stageOpen(BEGINNER_STAGES[0], fresh), true, 'Beginner is always free');

  // One stage short of the whole Beginner set changes nothing.
  const almost = { pro: false, clears: {} };
  for (const st of BEGINNER_STAGES.slice(1)) almost.clears[st.id] = true;
  assert.equal(beginnerProgress(almost), BEGINNER_STAGES.length - 1);
  assert.equal(intermediateOpen(almost), false);
  assert.equal(stageOpen(INTERMEDIATE_STAGES[0], almost), false);

  const earned = { pro: false, clears: {} };
  for (const st of BEGINNER_STAGES) earned.clears[st.id] = true;
  assert.equal(beginnerCleared(earned), true);
  assert.equal(intermediateOpen(earned), true);
  assert.ok(INTERMEDIATE_STAGES.every((st) => stageOpen(st, earned)));
  // Advanced stays paid: the rest of the book, big cats and the pure boards.
  assert.ok(STAGES.filter((s) => s.pro && !intermediate.has(s.species)).every((st) => !stageOpen(st, earned)));
  assert.ok(STAGES.filter((s) => s.challenge || s.catBoard).every((st) => !stageOpen(st, earned)));
});

test('a PRO purchase opens everything and saves without clears stay safe', () => {
  const pro = { pro: true, clears: {} };
  assert.ok(STAGES.every((st) => stageOpen(st, pro)));
  assert.equal(stageOpen(INTERMEDIATE_STAGES[0], {}), false);
  assert.equal(stageOpen(undefined, pro), false);
});

test('the UI reads the tier from progress, not from a second copy', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const lockedLabel = \(st\) => \(stageTier\(st\) === 'intermediate'/);
  assert.match(main, /intermediate: renderIntermediate/);
  assert.match(main, /intermediateHint/);
  const i18n = readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8');
  for (const key of ['beginner', 'intermediate', 'intermediateHint', 'intermediateOpen', 'tierBeginnerLine', 'tierIntermediateLine', 'tierProLine']) {
    const row = i18n.split('\n').find((line) => line.startsWith(`${key}|`));
    assert.ok(row, key);
    assert.equal(row.split('|').length, 13, `${key} needs 12 translations`);
  }
});

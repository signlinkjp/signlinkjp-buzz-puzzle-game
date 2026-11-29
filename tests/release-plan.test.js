import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAT_STAGES, BOARD_STAGES, SPECIES, STAGES } from '../src/core/progress.js';
import { PORTRAITS } from '../data/portraits.js';
import { FREE_SPECIES, posesFor } from '../data/catalog-rules.js';
const plan = JSON.parse(readFileSync(new URL('../docs/stage-release-plan.json',import.meta.url)));
test('the release plan matches the shipped catalogue: 130 cats x 5 poses, 20 free, 110 PRO, 15 boards', () => {
  assert.deepEqual(plan.standardPoses, [0, 1, 2, 3, 5]);
  assert.deepEqual(plan.poseOverrides, { mike: [0, 1, 2, 3, 8] });
  assert.deepEqual(plan.freeSpecies, SPECIES.slice(0, 20).map((sp) => sp.id));
  assert.equal(plan.freeSpecies.length, 20);
  assert.equal(plan.proSpecies.length, 110);
  assert.deepEqual([...plan.freeSpecies, ...plan.proSpecies].sort(), SPECIES.map((sp) => sp.id).sort());
  assert.equal(plan.summary.totalStages, 665);
  assert.equal(plan.summary.catStages, 650);
  assert.equal(plan.summary.freeCatStages, 100);
  assert.equal(plan.summary.proCatStages, 550);
  assert.equal(plan.summary.portraits, 130);
  assert.equal(plan.stages.length, plan.summary.totalStages);
  // every shipped stage is documented once, with the shipped access and pose
  const byId = new Map(plan.stages.map((s) => [s.id, s]));
  assert.equal(byId.size, plan.stages.length);
  for (const stage of STAGES) {
    const row = byId.get(stage.id);
    assert.ok(row, stage.id);
    assert.equal(row.species, stage.species || null, stage.id);
    assert.equal(row.pose, Number.isInteger(stage.pose) ? stage.pose : null, stage.id);
    assert.equal(row.access, stage.pro ? 'pro' : 'free', stage.id);
  }
  for (const sp of SPECIES) {
    const rows = plan.stages.filter((s) => s.species === sp.id && !s.pure);
    assert.equal(rows.length, 5, sp.id);
    assert.deepEqual(rows.map((r) => r.pose).sort((a, b) => a - b), [...posesFor(sp.id)].sort((a, b) => a - b), sp.id);
    const free = plan.freeSpecies.includes(sp.id);
    assert.ok(rows.every((r) => r.access === (free ? 'free' : 'pro')), sp.id);
  }
  assert.deepEqual(plan.pureStageIds.slice().sort(), BOARD_STAGES.map((s) => s.id).sort());
  assert.ok(plan.stages.filter((s) => s.pure).every((s) => s.access === 'pro'));
  assert.equal(plan.summary.proPureStages, BOARD_STAGES.length);
  // the retired poses stay documented so old saves can be read
  assert.equal(plan.retiredStageIds.length, 70);
  assert.ok(plan.retiredStageIds.includes('mike-4'));
  assert.ok(!plan.retiredStageIds.some((id) => byId.has(id)));
  assert.equal(CAT_STAGES.length, 650);
  assert.equal(Object.keys(PORTRAITS).length, plan.summary.portraits);
  assert.ok(FREE_SPECIES.every((id) => plan.freeSpecies.includes(id)));
});

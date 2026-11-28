import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAT_STAGES, BOARD_STAGES, SPECIES } from '../src/core/progress.js';
const plan = JSON.parse(readFileSync(new URL('../docs/stage-release-plan.json',import.meta.url)));
test('five standard poses per catalogue entry and future PRO reserve preserve all existing stages', () => {
 assert.deepEqual(plan.standardPoses,[0,1,2,3,5]);
 assert.deepEqual(plan.reservedPoses,[4,6,7,8,9]);
 assert.equal(plan.standard.length,650);
 assert.equal(plan.legacyBonus.length,70);
 assert.equal(plan.futurePro.length,580);
 const initial = [...plan.standard,...plan.legacyBonus];
 const all = [...initial,...plan.futurePro];
 assert.equal(new Set(all.map(s=>s.id)).size,1300);
 for (const sp of SPECIES) {
  assert.deepEqual(plan.standard.filter(s=>s.species===sp.id).map(s=>s.pose).sort((a,b)=>a-b),plan.standardPoses);
  assert.equal(all.filter(s=>s.species===sp.id).length,10);
 }
 const lookup = new Map(initial.map(s=>[s.id,s]));
 for (const s of CAT_STAGES) {
  const planned = lookup.get(s.id);
  assert.ok(planned?.implemented,s.id);
  assert.equal(planned.pose,s.pose);
  assert.equal(planned.species,s.species);
  if (planned.existingStage) { assert.equal(planned.existingPro,Boolean(s.pro)); assert.equal(planned.access,s.pro?'existing-pro':'existing-free'); }
  else { assert.equal(planned.access,'provisional-pro'); assert.equal(s.pro,true); } 
 }
 assert.equal(CAT_STAGES.length,720);
 assert.ok(initial.every(s=>s.implemented));
 assert.ok(plan.futurePro.every(s=>!s.existingStage && s.access==='future-pro'));
 assert.deepEqual(plan.pureStageIds.slice().sort(),BOARD_STAGES.map(s=>s.id).sort());
 assert.equal(plan.summary.initialTotalStages,735);
});

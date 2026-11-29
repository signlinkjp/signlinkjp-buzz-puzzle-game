/**
 * Regenerate the catalogue documents from the shipped data (v1.1).
 *
 *   node tools/make-catalog-docs.mjs
 *
 * docs/stage-release-plan.json  what ships: every stage, its cat, pose, access
 * docs/portrait-inventory.json  which stage of each cat carries the one photo
 *
 * Both are manifests outside the runtime www; the tests read them back.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAGES, ALL_STAGES, POSES } from '../data/stages.js';
import { SPECIES } from '../data/species.js';
import { PORTRAITS } from '../data/portraits.js';
import { FREE_SPECIES, STANDARD_POSES, POSES_BY_SPECIES } from '../data/catalog-rules.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const speciesOf = new Map(SPECIES.map((sp) => [sp.id, sp]));
const poseLabel = (pose) => POSES[pose] || ['—', '—'];

const cat = STAGES.filter((s) => s.species && !s.challenge && !s.catBoard);
const boards = STAGES.filter((s) => s.challenge || s.catBoard);
const shipped = new Set(STAGES.map((s) => s.id));

const stages = STAGES.map((s) => {
  const sp = speciesOf.get(s.species);
  const [poseJa, poseEn] = poseLabel(s.pose);
  return {
    id: s.id,
    species: s.species || null,
    family: sp ? sp.family : null,
    ja: sp ? sp.ja : null,
    en: sp ? sp.en : null,
    pose: Number.isInteger(s.pose) ? s.pose : null,
    poseJa: s.species ? poseJa : null,
    poseEn: s.species ? poseEn : null,
    big: Boolean(s.big),
    pure: Boolean(s.challenge || s.catBoard),
    access: s.pro ? 'pro' : 'free',
    pieces: s.solution.length,
    difficulty: s.difficulty,
  };
});

const freeSpecies = SPECIES.filter((sp) => FREE_SPECIES.includes(sp.id)).map((sp) => sp.id);
const proSpecies = SPECIES.filter((sp) => !FREE_SPECIES.includes(sp.id)).map((sp) => sp.id);

const plan = {
  status: 'v1.1 — 130種×5ポーズ・無料20種・1種1写真',
  catalog: { species: SPECIES.length, house: SPECIES.filter((s) => s.family === 'house').length, big: SPECIES.filter((s) => s.family === 'big').length },
  standardPoses: [...STANDARD_POSES],
  poseOverrides: Object.fromEntries(Object.entries(POSES_BY_SPECIES).map(([k, v]) => [k, [...v]])),
  freeSpecies,
  proSpecies,
  pureStageIds: boards.map((s) => s.id),
  retiredStageIds: ALL_STAGES.filter((s) => !shipped.has(s.id)).map((s) => s.id),
  summary: {
    species: SPECIES.length,
    catStages: cat.length,
    freeCatStages: cat.filter((s) => !s.pro).length,
    proCatStages: cat.filter((s) => s.pro).length,
    pureStages: boards.length,
    proPureStages: boards.filter((s) => s.pro).length,
    totalStages: STAGES.length,
    freeSpecies: freeSpecies.length,
    proSpecies: proSpecies.length,
    portraits: Object.keys(PORTRAITS).length,
    generatedBoards: ALL_STAGES.length,
  },
  policy: {
    free: '最初の20種（species.js 順）× 5ポーズ = 100面、日替わり、クイズ、図鑑の毛色プレビュー',
    pro: '残り110種 × 5ポーズ = 550面、全ペントミノ／猫型ボード15面、図鑑の全カード',
    portraits: '1種1枚（おすわり）。ほかのポーズはベクターアートのみ',
  },
  stages,
};

const inventory = cat.map((s) => {
  const sp = speciesOf.get(s.species);
  const [poseJa, poseEn] = poseLabel(s.pose);
  return {
    stage: s.id,
    species: s.species,
    ja: sp ? sp.ja : null,
    en: sp ? sp.en : null,
    pose: s.pose,
    poseName: [poseJa, poseEn],
    status: Object.hasOwn(PORTRAITS, s.id) ? 'implemented' : 'vector-only',
  };
});

writeFileSync(resolve(ROOT, 'docs/stage-release-plan.json'), JSON.stringify(plan, null, 2) + '\n');
writeFileSync(resolve(ROOT, 'docs/portrait-inventory.json'), JSON.stringify(inventory, null, 2) + '\n');
console.log(`stage-release-plan: ${stages.length} stages (${cat.length} cats + ${boards.length} boards)`);
console.log(`portrait-inventory: ${inventory.length} cat stages, ${inventory.filter((x) => x.status === 'implemented').length} with a photo`);

/** Unlock rules, the 130-entry book, daily puzzle and quiz. */
import { STAGES, POSES } from '../../data/stages.js';
import { BREEDS } from '../../data/breeds.js';
import { SPECIES, LOOKS, REGIONS } from '../../data/species.js';
import { CONFIG } from '../config.js';

export { STAGES, POSES, BREEDS, SPECIES, LOOKS, REGIONS };

export const CAT_STAGES = STAGES.filter((s) => !s.challenge);
export const PENT_STAGES = STAGES.filter((s) => s.challenge && /×/.test(s.challenge));
export const BIG_STAGES = STAGES.filter((s) => s.big);
export const byId = new Map(STAGES.map((s) => [s.id, s]));
export const breedOf = new Map(BREEDS.map((b) => [b.species, b]));
export const speciesOf = new Map(SPECIES.map((s) => [s.id, s]));

export const POSE_KEYS = ['poseSit', 'poseStand', 'poseLoaf', 'poseWalk', 'poseStretch'];

export function poseName(pose) {
  return POSE_KEYS[pose] || POSE_KEYS[0];
}

export function stagesFor(species) {
  return STAGES.filter((s) => s.species === species && s.challenge !== undefined && !s.big);
}

export function bigStage(species) {
  return STAGES.find((s) => s.species === species &&s.big);
}

export function breedStages(species) {
  return STAGES.filter((s) => s.species === species && !s.challenge);
}

export function isPro(stage) {
  return Boolean(stage.pro);
}

export function stageOpen(stage, save) {
  if (!stage) return false;
  if (stage.challenge && /×/.test(stage.challenge)) return stage.pro ? save.pro : true;
  return stage.pro ? save.pro : true;
}

export function isCleared(save, id) {
  return Boolean(save.clears[id]);
}

export function clearedCount(save) {
  return Object.keys(save.clears).filter((id) => CAT_STAGES.some((s) => s.id === id)).length;
}

/** Species become known when a stage of the same coat look is cleared. */
export function discoveredLooks(save) {
  const looks = new Set();
  for (const id of Object.keys(save.clears)) {
    const stage = byId.get(id);
    if (!stage || !stage.species) continue;
    const sp = speciesOf.get(stage.species);
    if (sp) looks.add(sp.look);
  }
  return looks;
}

export function discoveredSpecies(save) {
  const looks = discoveredLooks(save);
  return SPECIES.filter((sp) => looks.has(sp.look)).map((sp) => sp.id);
}

export function bookEntryVisible(sp, save) {
  return save.pro || discoveredLooks(save).has(sp.look);
}

export function bookProgress(save) {
  const total = SPECIES.length;
  const found = discoveredSpecies(save).length;
  return { found, total, percent: total ? Math.round((found * 100) / total) : 0 };
}

export function collectionStats(save) {
  const cleared = CAT_STAGES.filter((s) => save.clears[s.id]);
  const poses = new Set(cleared.map((s) => `${s.species}-${s.pose}`));
  const cats = new Set(cleared.map((s) => s.species));
  return {
    poses: poses.size,
    posesTotal: STAGES.filter((s) => s.species && !/×/.test(s.challenge || '')).length,
    cats: cats.size,
    catsTotal: BREEDS.length,
    cleared: cleared.length,
    total: CAT_STAGES.length,
    percent: Math.round((cleared.length * 100) / CAT_STAGES.length),
  };
}

export function poseProgress(save) {
  return POSES.map(([ja, en], pose) => {
    const list = CAT_STAGES.filter((s) => s.pose === pose);
    return { pose, ja, en, done: list.filter((s) => save.clears[s.id]).length, total: list.length };
  });
}

export function parkCats(save) {
  return BREEDS.filter((b) => breedStages(b.species).some((s) => save.clears[s.id]));
}

export function dailyStage(save, date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const pool = CAT_STAGES.filter((s) => !s.pro);
  const stage = pool[Math.abs(day) % pool.length];
  return { stage, key: date.toISOString().slice(0, 10), done: Boolean(save.clears[stage.id]) };
}

const QUIZ_VARIANTS = ['quizName', 'quizOrigin', 'quizTrait', 'quizSilhouette'];

export function quizQuestion(save, index, langIndex) {
  const found = discoveredSpecies(save).map((id) => speciesOf.get(id));
  const pool = found.length ? found : SPECIES.filter((s) => breedOf.has(s.id));
  const target = pool[Math.abs(index) % pool.length];
  const variant = QUIZ_VARIANTS[index % QUIZ_VARIANTS.length];
  const lang = langIndex === 0 ? 0 : 1;
  const value = (sp) => {
    if (variant === 'quizName') return sp[lang === 0 ? 'ja' : 'en'];
    if (variant === 'quizOrigin') return sp.origin[lang];
    if (variant === 'quizTrait') return sp.fact[lang];
    return sp[lang === 0 ? 'ja' : 'en'];
  };
  const correct = value(target);
  const options = [correct];
  for (const sp of SPECIES) {
    if (options.length >= 4) break;
    const v = value(sp);
    if (v && v !== correct && !options.includes(v)) options.push(v);
  }
  for (let i = 0; i < (index + target.id.length) % 4; i++) options.push(options.shift());
  return {
    index,
    variant,
    species: target,
    question: variant,
    options,
    correct,
    silhouette: variant === 'quizSilhouette',
    fact: target.fact[lang],
  };
}

export function proBenefits() {
  return ['proC1', 'proC2', 'proC3', 'proC4', 'proC5'];
}

export function totalStages() {
  return STAGES.length;
}

export function stageTitle(stage, langIndex) {
  if (stage.challenge && /×/.test(stage.challenge)) return stage.challenge;
  const breed = breedOf.get(stage.species);
  const name = breed ? (langIndex === 0 ? breed.nameJa : breed.nameEn) : stage.species;
  return `${name} · ${stage.challenge || ''}`.trim();
}

export { CONFIG };

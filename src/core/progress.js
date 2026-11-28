/** Stage unlocking, collection and the daily challenge. */
import { STAGES, STAGE_BY_ID } from '../../data/stages.js';
import { SPECIES } from '../../data/species.js';

const BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export { STAGES, STAGE_BY_ID };

export function speciesById(id) {
  return BY_ID[id] || null;
}

export function stageNumber(stage) {
  return stage.kind === 'kitten' ? stage.index : 26 + stage.index;
}

export function totalStages() {
  return STAGES.length;
}

export function clearedCount(state) {
  return Object.values(state.progress || {}).filter((p) => p && p.done).length;
}

export function collectedCount(state) {
  return (state.collected || []).length;
}

export function isCollected(state, speciesId) {
  return (state.collected || []).includes(speciesId);
}

/** A fusion stage needs every cat it is built from to be in the catalogue. */
export function fusionNeeds(stage) {
  if (Array.isArray(stage.needs)) return stage.needs;
  return (stage.pieces || []).map((p) => p.species).filter(Boolean);
}

export function missingCats(stage, state) {
  return fusionNeeds(stage).filter((id) => !isCollected(state, id));
}

export function stageState(stage, state) {
  if (state.progress && state.progress[stage.id] && state.progress[stage.id].done) return 'done';
  if (stage.pro && !state.pro) return 'pro';
  if (stage.kind === 'fusion') {
    if (missingCats(stage, state).length) return 'needs';
    return 'open';
  }
  if (stage.kind === 'kitten' && stage.chapter === 'world') {
    const prev = STAGES.find((s) => s.kind === 'kitten' && s.index === stage.index - 1);
    if (prev && !(state.progress || {})[prev.id]) return 'locked';
  }
  if (stage.kind === 'kitten' && stage.chapter === 'basic' && stage.index > 1) {
    const prev = STAGES.find((s) => s.kind === 'kitten' && s.index === stage.index - 1);
    if (prev && !(state.progress || {})[prev.id]) return 'locked';
  }
  return 'open';
}

export function canPlay(stage, state) {
  return stageState(stage, state) === 'open' || stageState(stage, state) === 'done';
}

export function nextStage(state) {
  if (state.lastStage && STAGE_BY_ID[state.lastStage]) return STAGE_BY_ID[state.lastStage];
  for (const s of STAGES) {
    if (stageState(s, state) === 'open') return s;
  }
  return STAGES[0];
}

export function recordClear(state, stage, result) {
  state.progress = state.progress || {};
  const prev = state.progress[stage.id] || {};
  const betterMoves = prev.bestMoves == null || result.moves < prev.bestMoves;
  const betterTime = prev.bestTime == null || result.time < prev.bestTime;
  state.progress[stage.id] = {
    done: true,
    bestMoves: betterMoves ? result.moves : prev.bestMoves,
    bestTime: betterTime ? result.time : prev.bestTime,
    stars: Math.max(prev.stars || 0, result.stars),
    plays: (prev.plays || 0) + 1,
  };
  const add = (id) => {
    if (id && !state.collected.includes(id)) state.collected.push(id);
  };
  add(stage.species);
  if (stage.kind === 'fusion') {
    for (const p of stage.pieces) add(p.species);
  }
  state.stats = state.stats || { plays: 0, clears: 0 };
  state.stats.clears += 1;
  state.lastStage = stage.id;
  return { betterMoves, betterTime };
}

/** deterministic date key in the player's own timezone */
export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dailyStage(state, date = new Date()) {
  const key = todayKey(date);
  const pool = STAGES.filter((s) => s.kind === 'kitten' && canPlay(s, state));
  const list = pool.length ? pool : STAGES.filter((s) => s.kind === 'kitten' && !s.pro);
  const stage = list[hashString('buzz-' + key) % list.length];
  return { key, stage, done: Boolean(state.daily && state.daily[key]) };
}

export function markDaily(state, key) {
  state.daily = state.daily || {};
  state.daily[key] = true;
}

export function isFree(stage) {
  return !stage.pro;
}

export function chapterOf(stage) {
  return stage.chapter;
}

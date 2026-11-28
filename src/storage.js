/** Local, private storage. Nothing leaves the device. */
import { CONFIG } from './config.js';

const DEFAULTS = Object.freeze({
  version: 1,
  language: 'ja',
  textSize: 'standard',
  bgm: true,
  sfx: true,
  vibration: true,
  pro: false,
  lastStage: null,
  seenOpening: false,
  progress: {},
  collected: [],
  daily: {},
  stats: { plays: 0, clears: 0 },
});

function rawStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function load() {
  const store = rawStorage();
  if (!store) return structuredClone(DEFAULTS);
  try {
    const raw = store.getItem(CONFIG.storageKey);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULTS),
      ...parsed,
      progress: { ...(parsed.progress || {}) },
      collected: Array.isArray(parsed.collected) ? parsed.collected : [],
      daily: parsed.daily || {},
      stats: { ...DEFAULTS.stats, ...(parsed.stats || {}) },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function save(state) {
  const store = rawStorage();
  if (!store) return false;
  try {
    store.setItem(CONFIG.storageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clear() {
  const store = rawStorage();
  try {
    store && store.removeItem(CONFIG.storageKey);
  } catch {
    /* ignore */
  }
}

export { DEFAULTS };

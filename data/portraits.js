// Only independently produced, stage-matched images are registered here.
export const PORTRAITS = Object.freeze({
  'mike-0': Object.freeze({ species: 'mike', pose: 0, image: 'mike-0.webp', thumb: 'mike-0-thumb.webp', source: 'AI-generated' }),
  'mike-1': Object.freeze({ species: 'mike', pose: 1, image: 'mike-1.webp', thumb: 'mike-1-thumb.webp', source: 'AI-generated' }),
});
export function portraitFor(stage) {
  if (!stage || stage.challenge || stage.catBoard) return null;
  const p = Object.hasOwn(PORTRAITS, stage.id) ? PORTRAITS[stage.id] : null;
  return p && p.species === stage.species && p.pose === stage.pose ? p : null;
}
export function earnedPortraits(stages, save) {
  return stages.filter(s => Boolean(save.clears?.[s.id]) && portraitFor(s));
}

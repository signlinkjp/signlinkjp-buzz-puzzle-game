/**
 * バズるパズル / Nekomino: Cat Puzzle — app shell, screens and input.
 */
import { CONFIG } from './config.js';
import { tr, detectLanguage, isLanguage, LANGUAGES, LANGUAGE_NAMES, formatNumber } from './i18n.js';
import { load, save, clear } from './storage.js';
import * as IAP from './platform/iap.js';
import * as Audio from './audio.js';
import { STAGES, STAGE_BY_ID, KITTEN_STAGES, FUSION_STAGES } from '../data/stages.js';
import { SPECIES, LOOKS } from '../data/species.js';
import {
  speciesById, stageState, canPlay, missingCats, fusionNeeds, recordClear, nextStage,
  dailyStage, markDaily, clearedCount, collectedCount, isCollected,
} from './core/progress.js';
import * as Game from './core/game.js';
import { drawStage, drawPieceThumb, drawCatThumb, stageLayout, screenToCell } from './render/board.js';
import { drawPixelCat } from './render/pixelcat.js';

const $ = (id) => document.getElementById(id);

/** How far above the thumb a dragged piece floats (CSS px). */
const LIFT_PX = 84;
/** How far the magnetic snap reaches, in board cells (small high-res cells). */
const SNAP_CELLS = 1.8;
const DRAG_START_PX = 7;
const speciesMap = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

let state = load();
let language = isLanguage(state.language) ? state.language : 'ja';
let screen = 'title';
let game = null;
let lastFrame = 0;
let rafId = 0;
let sheetEl = null;
let toastTimer = 0;

/* --------------------------------------------------------------- helpers */
function t(key, vars) {
  return tr(language, key, vars);
}

function lookOf(speciesId) {
  const sp = speciesMap[speciesId];
  return (sp && LOOKS[sp.look]) || LOOKS.calico;
}

function speciesName(sp) {
  if (!sp) return '';
  if (language === 'ja') return sp.ja;
  const key = 'cat.' + sp.id;
  const value = tr(language, key);
  if (value !== key) return value;
  return sp.en;
}

function stageName(stage) {
  return speciesName(speciesMap[stage.species]) || (language === 'ja' ? stage.name_ja : stage.name_en);
}

function rarityLabel(n) {
  return t('rarity.' + Math.max(1, Math.min(5, n || 1)));
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function vibrate(pattern) {
  if (!state.vibration) return;
  try {
    navigator.vibrate && navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}

function persist() {
  save(state);
}

function toast(text, ms = 1900) {
  const box = $('toast');
  if (!box) return;
  box.textContent = text;
  box.hidden = false;
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, ms);
}

function dpr() {
  return Math.min(3, Math.max(1, window.devicePixelRatio || 1));
}

function hashInt(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ------------------------------------------------------------- i18n/size */
function applyTextSize() {
  document.documentElement.dataset.size = state.textSize || 'standard';
}

function applyI18n() {
  document.documentElement.lang = language;
  document.title = t('appTitle') + ' - Nekomino: Cat Puzzle';
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  const langBtn = $('btn-title-lang');
  if (langBtn) langBtn.textContent = LANGUAGE_NAMES[LANGUAGES.indexOf(language)] || language;
  const versionEl = $('settings-version');
  if (versionEl) versionEl.textContent = 'v' + CONFIG.version;
  const sv = $('set-version-text');
  if (sv) sv.textContent = CONFIG.version + ' (' + CONFIG.build + ')';
  const modeEl = $('set-mode');
  if (modeEl) {
    const m = IAP.mode();
    modeEl.textContent = m === 'store' ? 'App Store' : m === 'preview' ? 'Web' : 'iOS';
  }
  updateStats();
}

/* --------------------------------------------------------------- screens */
function show(name) {
  screen = name;
  document.querySelectorAll('.screen').forEach((node) => {
    node.hidden = node.id !== 'screen-' + name;
  });
  if (name === 'home') renderHome();
  if (name === 'catalog') renderCatalog();
  if (name === 'settings') renderSettings();
  if (name === 'rules') renderRules();
  if (name === 'pro') renderPro();
  if (name !== 'game') stopLoop();
}

function goHome() {
  closeSheet();
  show('home');
}

/* ---------------------------------------------------------------- opening */
function drawTitleArt() {
  const tuxedo = LOOKS.tuxedo;
  drawCatThumb($('title-cat'), tuxedo, false, dpr(), 'hachiware');
  const proCat = $('pro-cat');
  if (proCat) drawCatThumb(proCat, LOOKS.lion, true, dpr(), 'lion');
}

function startOpening() {
  const node = $('opening');
  node.classList.remove('gone');
  const hide = () => {
    node.classList.add('gone');
    clearTimeout(openingTimer);
  };
  $('opening-skip').onclick = () => { Audio.ui(); hide(); };
  openingTimer = setTimeout(hide, 3000);
}
let openingTimer = 0;

/* ------------------------------------------------------------------ home */
function stageChip(stage) {
  const status = stageState(stage, state);
  const progress = (state.progress || {})[stage.id];
  const chip = document.createElement('button');
  chip.className = 'stage-chip';
  chip.type = 'button';
  chip.dataset.stage = stage.id;
  const label = stage.kind === 'fusion' ? ['🦁', '🐆', '🐆', '🐯', '🦁', '❄️'][stage.index - 1] || '★' : stage.index;
  let inner = `<span class="no">${label}</span>`;
  if (status === 'done') {
    chip.classList.add('done');
    inner += `<span class="stars">${'★'.repeat(progress.stars || 1)}</span>`;
  } else if (status === 'pro') {
    chip.classList.add('pro');
    inner += '<span class="badge">PRO</span>';
  } else if (status === 'needs') {
    chip.classList.add('needs');
    inner += `<span class="mini">${missingCats(stage, state).length}</span>`;
  } else if (status === 'locked') {
    chip.classList.add('locked');
    inner += '<span class="lock-ico">🔒</span>';
  } else if (stage.kind === 'fusion') {
    chip.classList.add('pro');
  }
  chip.innerHTML = inner;
  chip.addEventListener('click', () => onStageChip(stage, status));
  return chip;
}

function renderHome() {
  const heroStage = nextStage(state);
  const heroSpecies = speciesMap[heroStage.species];
  drawCatThumb($('hero-cat'), lookOf(heroStage.species), heroStage.kind === 'fusion', dpr(), heroStage.id);
  $('hero-name').textContent = stageName(heroStage);
  $('hero-chapter').textContent = t(heroStage.chapter === 'basic' ? 'chapterBasic' : heroStage.chapter === 'world' ? 'chapterWorld' : 'chapterBig') + ' · ' + t('stageWord') + ' ' + (heroStage.kind === 'kitten' ? heroStage.index : heroStage.index);
  const progress = (state.progress || {})[heroStage.id];
  $('hero-bar').firstElementChild.style.width = (progress ? 100 : 0) + '%';
  $('home-progress').textContent = t('collected') + ' ' + collectedCount(state) + ' / ' + SPECIES.length;
  $('home-count').textContent = clearedCount(state) + ' / ' + STAGES.length;
  $('home-pro').textContent = state.pro ? 'PRO' : 'PRO';

  const list = $('chapter-list');
  list.innerHTML = '';
  const chapters = [
    { id: 'basic', icon: '🐱', title: t('chapterBasic'), stages: KITTEN_STAGES.filter((s) => s.chapter === 'basic') },
    { id: 'world', icon: '🌍', title: t('chapterWorld'), stages: KITTEN_STAGES.filter((s) => s.chapter === 'world') },
    { id: 'big', icon: '🦁', title: t('chapterBig'), stages: FUSION_STAGES },
  ];
  for (const chapter of chapters) {
    const card = document.createElement('div');
    card.className = 'chapter-card' + (chapter.id === 'big' ? ' big' : '');
    const done = chapter.stages.filter((s) => (state.progress || {})[s.id]).length;
    card.innerHTML = `
      <div class="chapter-head">
        <span class="chapter-ico">${chapter.icon}</span>
        <h4>${chapter.title}</h4>
        <span class="sub">${done} / ${chapter.stages.length}</span>
      </div>
      <div class="stage-grid"></div>`;
    const grid = card.querySelector('.stage-grid');
    for (const stage of chapter.stages) grid.appendChild(stageChip(stage));
    list.appendChild(card);
  }

  const daily = dailyStage(state);
  $('daily-dot').hidden = daily.done;
  const hasProgress = clearedCount(state) > 0;
  const continueBtn = $('btn-continue');
  const startBtn = $('btn-start');
  if (continueBtn) {
    continueBtn.hidden = !hasProgress;
    continueBtn.classList.add('primary');
    continueBtn.classList.remove('soft');
  }
  if (startBtn) {
    startBtn.classList.toggle('primary', !hasProgress);
    startBtn.classList.toggle('soft', hasProgress);
  }
}

function onStageChip(stage, status) {
  Audio.ui();
  if (status === 'done' || status === 'open') {
    startStage(stage);
    return;
  }
  if (status === 'pro') {
    show('pro');
    return;
  }
  if (status === 'needs') {
    const names = missingCats(stage, state).map((id) => speciesName(speciesMap[id])).join('・');
    toast(t('comingSoon') + '? ' + names, 2400);
    return;
  }
  toast(t('locked'));
}

/* ------------------------------------------------------------------ game */
function startStage(stage, opts = {}) {
  const stageForPlay = opts.custom
    ? { ...stage, id: stage.id + '-custom', pieces: stage.altPieces && stage.altPieces.length ? stage.altPieces : stage.pieces }
    : stage;
  const model = Game.createGame(stageForPlay);
  const big = stageForPlay.kind === 'fusion';
  const look = lookOf(stageForPlay.species);
  game = {
    model,
    stage: stageForPlay,
    baseStage: stage,
    big,
    look,
    layout: null,
    hint: null,
    hover: null,
    hand: null,
    grab: null,
    drag: null,
    reveal: 0,
    revealing: false,
    sparkles: [],
    paused: false,
    finished: false,
    custom: Boolean(opts.custom),
    dailyKey: opts.dailyKey || null,
    shake: 0,
  };
  show('game');
  $('game-chapter').textContent = t(stageForPlay.chapter === 'basic' ? 'chapterBasic' : stageForPlay.chapter === 'world' ? 'chapterWorld' : 'chapterBig');
  $('game-name').textContent = stageName(stageForPlay) + (opts.custom ? ' · ' + t('customTitle') : '');
  $('hint-n').textContent = model.hints;
  buildTray();
  resizeStage();
  updateStats();
  lastFrame = performance.now();
  startLoop();
}

function buildTray() {
  const tray = $('tray');
  tray.innerHTML = '';
  if (!game) return;
  game.model.pieces.forEach((piece) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'piece-card';
    card.dataset.piece = piece.id;
    const canvas = document.createElement('canvas');
    canvas.width = 60 * dpr();
    canvas.height = 54 * dpr();
    card.appendChild(canvas);
    const badge = document.createElement('span');
    badge.className = 'rot-badge';
    badge.textContent = '';
    card.appendChild(badge);
    drawPieceThumb(canvas, piece, piece.color, dpr());
    card.addEventListener('pointerdown', (event) => onTrayPointer(event, piece.id, card));
    tray.appendChild(card);
  });
  refreshTray();
}

function refreshTray() {
  if (!game) return;
  let keep = null;
  for (const card of $('tray').children) {
    const piece = Game.pieceById(game.model, card.dataset.piece);
    if (!piece) continue;
    card.classList.toggle('selected', game.model.selectedId === piece.id);
    if (game.model.selectedId === piece.id) keep = card;
    card.classList.toggle('used', Boolean(piece.at));
    const badge = card.querySelector('.rot-badge');
    if (badge) badge.textContent = piece.at ? '✓' : piece.flip ? '⇄' : '';
    const canvas = card.querySelector('canvas');
    if (canvas) drawPieceThumb(canvas, piece, piece.color, dpr());
  }
  if (keep) keep.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const hint = $('hint-n');
  if (hint) hint.textContent = game.model.hints;
}

function resizeStage() {
  const wrap = $('stage-wrap');
  const canvas = $('stage');
  const rect = wrap.getBoundingClientRect();
  const ratio = dpr();
  canvas.width = Math.max(2, Math.floor(rect.width * ratio));
  canvas.height = Math.max(2, Math.floor(rect.height * ratio));
}

function startLoop() {
  stopLoop();
  const tick = (now) => {
    if (screen !== 'game' || !game) return;
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    step(dt, now);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function step(dt, now) {
  const model = game.model;
  if (model.started && !model.done && !game.paused) {
    model.elapsed += dt;
  }
  if (game.revealing) {
    game.reveal = Math.min(1, game.reveal + dt * 1.5);
  }
  for (const s of game.sparkles) {
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 0.6 * dt;
  }
  game.sparkles = game.sparkles.filter((s) => s.life < s.max);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 4);
  updateStats();
  draw();
}

let lastStatText = '';
function updateStats() {
  if (!game) return;
  const model = game.model;
  const moves = String(model.moves);
  const time = formatTime(model.elapsed);
  const pieces = String(model.pieces.filter((p) => !p.at).length);
  if (moves !== $('stat-moves').textContent) $('stat-moves').textContent = moves;
  if (time !== $('stat-time').textContent) $('stat-time').textContent = time;
  if (pieces !== $('stat-pieces').textContent) $('stat-pieces').textContent = pieces;
  const key = moves + time + pieces + model.hints;
  if (key !== lastStatText) {
    lastStatText = key;
    const hint = $('hint-n');
    if (hint) hint.textContent = model.hints;
  }
}

function draw() {
  const canvas = $('stage');
  const ctx = canvas.getContext('2d');
  const ratio = dpr();
  const W = canvas.width / ratio;
  const H = canvas.height / ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const layout = stageLayout(game.stage, W, H, game.big, ratio);
  game.layout = layout;
  if (game.shake > 0) {
    const s = game.shake * 6;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawStage(ctx, W, H, game.stage, game.look, {
    pieces: game.model.pieces,
    big: game.big,
    dpr: ratio,
    reveal: game.reveal,
    hint: game.hint,
    hover: game.hover,
    hand: game.hand,
    sparkles: game.sparkles,
  }, performance.now());
}

function placedPieceAt(cell) {
  const k = cell.x + ',' + cell.y;
  return game.model.pieces.find((p) => p.at && p.placedCells && p.placedCells.some(([x, y]) => x + ',' + y === k));
}

function cellAtEvent(event) {
  const canvas = $('stage');
  const rect = canvas.getBoundingClientRect();
  return screenToCell(game.layout, event.clientX - rect.left, event.clientY - rect.top);
}

/** Grab a real cell of the piece (nearest its centre) so the finger anchor
 *  never lands on a cell that belongs to another placed piece. */
function grabCenter(piece) {
  const shape = Game.shapeOf(piece);
  const xs = shape.map((c) => c[0]);
  const ys = shape.map((c) => c[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let best = shape[0];
  let bestD = Infinity;
  for (const [x, y] of shape) {
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return { x: best[0], y: best[1] };
}

/* ---- magnet snap ------------------------------------------------------ */
/** The closest placement that actually fits, within ~1 cell of where the
 *  finger is pointing. This is what kills the "1mm off" frustration. */
function bestPlacement(piece, ix, iy) {
  if (Game.fits(game.model, piece, ix, iy)) return { x: ix, y: iy, dist: 0, magnet: false };
  let best = null;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const d = Math.hypot(dx, dy);
      if (d > SNAP_CELLS) continue;
      const x = ix + dx, y = iy + dy;
      if (!Game.fits(game.model, piece, x, y)) continue;
      if (!best || d < best.dist) best = { x, y, dist: d, magnet: true };
    }
  }
  return best;
}

function shapeNearBoard(shape, ax, ay) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [cx, cy] of shape) {
    x0 = Math.min(x0, cx + ax); x1 = Math.max(x1, cx + ax);
    y0 = Math.min(y0, cy + ay); y1 = Math.max(y1, cy + ay);
  }
  const s = game.stage;
  return x1 >= -0.8 && x0 <= s.w + 0.8 && y1 >= -0.8 && y0 <= s.h + 0.8;
}

function pointerBoard(event, lifted) {
  const rect = $('stage').getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top - lifted };
}

/** Recompute the hand + landing ghost from the pointer. */
function updateHoverFromPointer(event, opts = {}) {
  if (!game || !game.layout) return;
  const piece = Game.pieceById(game.model, game.model.selectedId);
  if (!piece) { game.hover = null; game.hand = null; return; }
  const dragging = Boolean(game.drag && game.drag.moved);
  const lifted = opts.lifted == null ? (dragging ? LIFT_PX : 0) : opts.lifted;
  const pt = pointerBoard(event, lifted);
  const cell = screenToCell(game.layout, pt.x, pt.y);
  const grab = game.grab || grabCenter(piece);
  const ix = cell.x - grab.x;
  const iy = cell.y - grab.y;
  const shape = Game.shapeOf(piece);

  let hover = null;
  const found = bestPlacement(piece, ix, iy);
  if (found) {
    hover = { cells: shape.map(([cx, cy]) => [cx + found.x, cy + found.y]), ok: true, x: found.x, y: found.y, magnet: found.magnet };
  } else if (shapeNearBoard(shape, ix, iy)) {
    hover = { cells: shape.map(([cx, cy]) => [cx + ix, cy + iy]), ok: false, x: ix, y: iy, magnet: false };
  }

  let hand = null;
  if (dragging) {
    // floating above the thumb so the finger never hides the piece
    hand = { cells: shape, x: ix, y: iy, color: piece.color, held: false };
  } else if (game.drag && game.drag.kind === 'board' && game.drag.from) {
    // just picked up a placed piece: it floats where it was, waiting for a tap
    hand = { cells: shape, x: game.drag.from.x, y: game.drag.from.y, color: piece.color, held: true };
    hover = null;
  }
  game.hover = hover;
  game.hand = hand;
}

function afterPlace() {
  Audio.snap();
  vibrate(8);
  game.hover = null;
  game.hand = null;
  game.hint = null;
  game.grab = null;
  refreshTray();
  updateStats();
  if (game.model.done) finishStage();
}

/** Tap (not drag) on the board: place the held piece at the nearest fitting spot. */
function tryPlaceAtCell(cell) {
  const piece = Game.pieceById(game.model, game.model.selectedId);
  if (!piece) {
    toast(t('tapTray'));
    return false;
  }
  const grab = grabCenter(piece);
  const found = bestPlacement(piece, cell.x - grab.x, cell.y - grab.y);
  if (!found) {
    Audio.error();
    game.shake = 1;
    vibrate(4);
    return false;
  }
  if (!Game.place(game.model, piece.id, found.x, found.y)) {
    Audio.error();
    game.shake = 1;
    return false;
  }
  afterPlace();
  return true;
}

function onStagePointerDown(event) {
  if (!game || game.paused || game.finished) return;
  if (event.button != null && event.button > 0) return;
  Audio.unlock();
  const cell = cellAtEvent(event);
  const selected = Game.pieceById(game.model, game.model.selectedId);
  if (selected && !selected.at) {
    // a held piece takes priority: tap where it should go
    tryPlaceAtCell(cell);
    return;
  }
  const placed = placedPieceAt(cell);
  if (placed) {
    const from = { x: placed.at.x, y: placed.at.y, rot: placed.rot, flip: placed.flip };
    let grab = { x: cell.x - from.x, y: cell.y - from.y };
    const shape = Game.shapeOf(placed);
    if (!shape.some(([sx, sy]) => sx === grab.x && sy === grab.y)) grab = grabCenter(placed);
    Game.lift(game.model, placed.id);
    game.model.selectedId = placed.id;
    game.grab = grab;
    game.drag = { kind: 'board', pieceId: placed.id, pointerId: event.pointerId, sx: event.clientX, sy: event.clientY, moved: false, from };
    Audio.pop();
    refreshTray();
    updateStats();
    updateHoverFromPointer(event);
    $('stage').setPointerCapture?.(event.pointerId);
    return;
  }
  toast(t('tapTray'));
}

function onTrayPointer(event, pieceId) {
  if (!game || game.paused || game.finished) return;
  event.preventDefault();
  Audio.unlock();
  const piece = Game.pieceById(game.model, pieceId);
  if (!piece || piece.at) return;
  const wasSelected = game.model.selectedId === pieceId;
  game.model.selectedId = pieceId;
  game.grab = grabCenter(piece);
  game.drag = { kind: 'tray', pieceId, pointerId: event.pointerId, sx: event.clientX, sy: event.clientY, moved: false, wasSelected };
  game.hover = null;
  game.hand = null;
  refreshTray();
  Audio.ui();
}

function onDocumentPointerMove(event) {
  if (!game || game.paused || game.finished) return;
  if (!game.drag) {
    // desktop hover preview while a piece is held
    if (game.model.selectedId && event.pointerType === 'mouse') updateHoverFromPointer(event, { lifted: 0 });
    return;
  }
  const drag = game.drag;
  if (!drag.moved) {
    const dist = Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy);
    if (dist < DRAG_START_PX) return;
    drag.moved = true;
  }
  updateHoverFromPointer(event);
}

function onDocumentPointerUp(event) {
  if (!game || !game.drag) return;
  const drag = game.drag;
  const piece = Game.pieceById(game.model, drag.pieceId);

  if (!drag.moved) {
    // a tap, not a drag
    if (drag.kind === 'tray' && piece && !piece.at) {
      if (drag.wasSelected) {
        Game.rotate(game.model, 1);
        game.grab = grabCenter(piece);
        Audio.pop();
        vibrate(6);
      } else {
        Audio.ui();
      }
    } else if (drag.kind === 'board' && piece) {
      // the piece stays in hand, ready to be tapped into a new spot
      game.drag = null;
      updateStats();
      refreshTray();
      return;
    }
    game.drag = null;
    game.hand = null;
    game.hover = null;
    game.grab = null;
    refreshTray();
    updateStats();
    return;
  }

  // a real drag: drop it on the snapped landing zone
  updateHoverFromPointer(event, { lifted: LIFT_PX });
  const hover = game.hover;
  game.drag = null;
  if (piece && !piece.at && hover && hover.ok && Game.place(game.model, piece.id, hover.x, hover.y)) {
    afterPlace();
    return;
  }
  // failed drop: a board piece goes home, a tray piece stays in hand
  if (drag.kind === 'board' && drag.from && piece) {
    piece.rot = drag.from.rot;
    piece.flip = drag.from.flip;
    Game.place(game.model, piece.id, drag.from.x, drag.from.y);
    game.hand = null;
    game.hover = null;
    game.grab = null;
  } else {
    const shape = piece ? Game.shapeOf(piece) : [];
    game.hand = piece ? { cells: shape, x: hover ? hover.x : 0, y: hover ? hover.y : 0, color: piece.color, held: true } : null;
    game.hover = null;
  }
  Audio.error();
  game.shake = 1;
  vibrate(4);
  refreshTray();
  updateStats();
}

/* --------------------------------------------------------------- finish */
function finishStage() {
  if (game.finished) return;
  game.finished = true;
  game.paused = true;
  const model = game.model;
  const stageForRecord = game.baseStage;
  const wasCollected = isCollected(state, stageForRecord.species);
  const stars = Game.stars(model);
  let record = { betterMoves: false, betterTime: false };
  if (!game.custom) {
    record = recordClear(state, stageForRecord, { moves: model.moves, time: model.elapsed, stars });
    if (game.dailyKey) markDaily(state, game.dailyKey);
    state.stats = state.stats || { plays: 0, clears: 0 };
    state.stats.plays += 1;
    persist();
  }
  Audio.fanfare();
  vibrate([18, 40, 18]);
  game.revealing = true;
  spawnSparkles();
  const newly = !wasCollected && isCollected(state, stageForRecord.species);
  setTimeout(() => showWin(stars, record, newly), 950);
}

function spawnSparkles() {
  const colors = ['#FFD75E', '#FF9DBC', '#8FD9FF', '#B9A7FF', '#FFFFFF'];
  const box = game.stage;
  for (let i = 0; i < 42; i++) {
    game.sparkles.push({
      x: Math.random() * box.w,
      y: Math.random() * box.h * 0.7,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -Math.random() * 1.6,
      life: 0,
      max: 1.2 + Math.random() * 1.2,
      r: 0.25 + Math.random() * 0.35,
      rot: Math.random() * 6,
      color: colors[i % colors.length],
    });
  }
}

function showWin(stars, record, newly) {
  const stage = game.baseStage;
  const sp = speciesMap[stage.species];
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet win-sheet">
      <div class="sheet-grip"></div>
      <canvas class="win-art" id="win-art"></canvas>
      <div class="win-title">${t('complete')}</div>
      <div class="win-name">${stageName(stage)}</div>
      <div class="win-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="win-stats">
        <div>${t('moves')}<b>${game.model.moves}</b></div>
        <div>${t('time')}<b>${formatTime(game.model.elapsed)}</b></div>
        <div>${t('rarity')}<b>${sp ? '★'.repeat(sp.rarity) : ''}</b></div>
      </div>
      ${record.betterMoves || record.betterTime ? `<div class="win-record">${t('newRecord')}</div>` : ''}
      ${newly ? `<div class="win-register">🐾 ${t('registered')}</div>` : ''}
      <div class="actions">
        <button class="btn soft" id="win-home">${t('home')}</button>
        <button class="btn primary" id="win-next">${t('next')}</button>
      </div>
    </div>`;
  $('modal-root').appendChild(backdrop);
  const canvas = backdrop.querySelector('#win-art');
  const ratio = dpr();
  canvas.width = 560;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  const box = stage.cells;
  const xs = box.map((c) => c[0]);
  const ys = box.map((c) => c[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const fit = Math.min((560 - 40) / (bw + 0.7), (440 - 40) / (bh + 0.7));
  const cell = Math.max(4, Math.floor(fit / 4) * 4);
  ctx.clearRect(0, 0, 560, 440);
  ctx.save();
  ctx.translate((560 - bw * cell) / 2 - x0 * cell, (440 - bh * cell) / 2 - y0 * cell);
  ctx.scale(cell, cell);
  drawPixelCat(ctx, { cells: stage.cells, deco: stage.deco, look: lookOf(stage.species), big: stage.kind === 'fusion', seed: stage.id, progress: 1 });
  ctx.restore();
  backdrop.querySelector('#win-home').onclick = () => { closeSheet(); goHome(); };
  backdrop.querySelector('#win-next').onclick = () => {
    closeSheet();
    const idx = STAGES.findIndex((s) => s.id === stage.id);
    const next = STAGES.slice(idx + 1).find((s) => canPlay(s, state)) || STAGES[idx + 1];
    if (next && canPlay(next, state)) startStage(next);
    else goHome();
  };
  backdrop.addEventListener('pointerdown', (event) => {
    if (event.target === backdrop) { closeSheet(); goHome(); }
  });
  sheetEl = backdrop;
}

/* ----------------------------------------------------------------- pause */
function showPause() {
  if (!game) return;
  game.paused = true;
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('pause')}</h3>
      <div class="actions">
        <button class="btn soft" id="pause-home">${t('home')}</button>
        <button class="btn primary" id="pause-resume">${t('resume')}</button>
      </div>
    </div>`, (root) => {
    root.querySelector('#pause-resume').onclick = () => { game.paused = false; closeSheet(); };
    root.querySelector('#pause-home').onclick = () => { closeSheet(); goHome(); };
  });
}

/* ------------------------------------------------------------------ sheet */
function openSheet(html, setup) {
  closeSheet();
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = html;
  $('modal-root').appendChild(backdrop);
  sheetEl = backdrop;
  backdrop.addEventListener('pointerdown', (event) => {
    if (event.target === backdrop) closeSheet();
  });
  if (setup) setup(backdrop);
  return backdrop;
}

function closeSheet() {
  if (sheetEl) {
    sheetEl.remove();
    sheetEl = null;
  }
  const extra = $('modal-root').querySelectorAll('.sheet-backdrop');
  extra.forEach((n) => n.remove());
}

/* ------------------------------------------------------------- catalogue */
let catalogFilter = 'all';

function renderCatalog() {
  const grid = $('catalog-grid');
  if (!grid) return;
  const collected = collectedCount(state);
  $('catalog-completion').textContent = t('completion') + ' ' + Math.round((collected / SPECIES.length) * 100) + '% · ' + collected + ' / ' + SPECIES.length;
  const filters = $('catalog-filters');
  const defs = [
    ['all', t('filterAll')], ['house', t('filterHouse')], ['big', t('filterBig')],
    ['collected', t('filterCollected')], ['locked', t('filterLocked')],
  ];
  filters.innerHTML = '';
  for (const [id, label] of defs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filter' + (catalogFilter === id ? ' active' : '');
    b.textContent = label;
    b.onclick = () => { catalogFilter = id; Audio.ui(); renderCatalog(); };
    filters.appendChild(b);
  }
  const list = SPECIES.filter((sp) => {
    const got = isCollected(state, sp.id);
    if (catalogFilter === 'house') return sp.family === 'house';
    if (catalogFilter === 'big') return sp.family === 'big';
    if (catalogFilter === 'collected') return got;
    if (catalogFilter === 'locked') return !got;
    return true;
  });
  grid.innerHTML = '';
  for (const sp of list) {
    const got = isCollected(state, sp.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'cat-card' + (got ? '' : ' locked') + (sp.family === 'big' ? ' big' : '');
    const canvas = document.createElement('canvas');
    const size = 96;
    canvas.width = size * dpr();
    canvas.height = size * dpr();
    drawCatThumb(canvas, LOOKS[sp.look] || LOOKS.calico, sp.family === 'big', dpr(), 'sp-' + sp.id, got ? 1 : 0.5);
    card.appendChild(canvas);
    const name = document.createElement('span');
    name.className = 'cc-name';
    name.textContent = got ? speciesName(sp) : '？？？';
    card.appendChild(name);
    const dots = document.createElement('span');
    dots.className = 'cc-rarity';
    dots.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < sp.rarity ? 'on' : ''}"></i>`).join('');
    card.appendChild(dots);
    card.onclick = () => { Audio.meow(0.9 + sp.rarity * 0.05); openCatDetail(sp); };
    grid.appendChild(card);
  }
}

function openCatDetail(sp) {
  const got = isCollected(state, sp.id);
  const stage = STAGES.find((s) => s.species === sp.id);
  const playable = stage && canPlay(stage, state);
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <div class="detail-top">
        <canvas class="detail-art" id="detail-art"></canvas>
        <div class="detail-info">
          <div class="latin">${sp.en}</div>
          <h3>${got ? speciesName(sp) : '？？？'}</h3>
          <div class="detail-tags">
            <span class="tag ${sp.family === 'big' ? 'big' : ''}">${sp.family === 'big' ? t('filterBig') : t('filterHouse')}</span>
            <span class="tag">${t('trait.' + sp.trait + '.name')}</span>
          </div>
          <div class="detail-tags">${Array.from({ length: 5 }, (_, i) => `<span class="tag" style="background:${i < sp.rarity ? '#ffe6b0' : '#f6ecdf'};color:${i < sp.rarity ? '#a06a12' : '#c9b8a8'}">★</span>`).join('')}</div>
        </div>
      </div>
      <div class="detail-rows">
        <div class="row"><span>${t('habitat')}</span><b>${t('region.' + sp.region)}</b></div>
        <div class="row"><span>${t('traits')}</span><b>${t('trait.' + sp.trait + '.desc')}</b></div>
        <div class="row"><span>${t('rarity')}</span><b>${rarityLabel(sp.rarity)}</b></div>
      </div>
      <button class="voice-btn" id="detail-voice">🔊 ${t('voice')}</button>
      ${playable ? `<div class="actions"><button class="btn primary" id="detail-play">${t('playStage')}</button></div>` : ''}
      ${!playable ? `<p class="fineprint">${stage ? t('comingSoon') : t('filterBig')}</p>` : ''}
      <button class="btn ghost sheet-close" id="detail-close">${t('close')}</button>
    </div>`, (root) => {
    const art = root.querySelector('#detail-art');
    art.width = 240 * dpr();
    art.height = 240 * dpr();
    drawCatThumb(art, LOOKS[sp.look] || LOOKS.calico, sp.family === 'big', dpr(), 'detail-' + sp.id, got ? 1 : 0.55);
    root.querySelector('#detail-voice').onclick = () => Audio.meow(0.8 + sp.rarity * 0.09);
    const play = root.querySelector('#detail-play');
    if (play) play.onclick = () => { closeSheet(); startStage(stage); };
    root.querySelector('#detail-close').onclick = closeSheet;
  });
}

/* --------------------------------------------------------------- settings */
function renderSettings() {
  const sel = $('set-language');
  sel.innerHTML = LANGUAGES.map((code, i) => `<option value="${code}" ${code === language ? 'selected' : ''}>${LANGUAGE_NAMES[i]}</option>`).join('');
  sel.onchange = () => {
    language = sel.value;
    state.language = language;
    persist();
    applyI18n();
    renderSettings();
    renderHome();
  };
  const seg = $('set-text');
  seg.innerHTML = '';
  for (const size of ['standard', 'large', 'xlarge']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = state.textSize === size ? 'active' : '';
    b.textContent = t(size);
    b.onclick = () => {
      state.textSize = size;
      persist();
      applyTextSize();
      renderSettings();
      Audio.ui();
    };
    seg.appendChild(b);
  }
  $('set-bgm').checked = Boolean(state.bgm);
  $('set-sfx').checked = Boolean(state.sfx);
  $('set-vibration').checked = Boolean(state.vibration);
  $('set-bgm').onchange = (e) => { state.bgm = e.target.checked; persist(); Audio.setBgm(state.bgm); };
  $('set-sfx').onchange = (e) => { state.sfx = e.target.checked; persist(); Audio.setSfx(state.sfx); if (state.sfx) Audio.pop(); };
  $('set-vibration').onchange = (e) => { state.vibration = e.target.checked; persist(); vibrate(12); };
  $('set-mode').textContent = IAP.mode() === 'store' ? 'App Store' : IAP.mode() === 'preview' ? 'Web' : 'iOS';
}

function renderRules() {
  const body = $('rules-body');
  const icons = ['🧩', '↺', '📖', '🐾', '💡', '🦁'];
  body.innerHTML = '';
  for (let i = 1; i <= 6; i++) {
    const card = document.createElement('div');
    card.className = 'rule-card';
    card.innerHTML = `<span class="rule-ico">${icons[i - 1]}</span><p>${t('rules' + i)}</p>`;
    body.appendChild(card);
  }
}

/* -------------------------------------------------------------------- PRO */
async function renderPro() {
  const list = $('pro-benefits');
  list.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const li = document.createElement('li');
    li.textContent = t('proB' + i);
    list.appendChild(li);
  }
  const price = await IAP.loadPrice(language);
  const buy = $('pro-buy');
  if (state.pro) {
    buy.textContent = t('owned') + ' ✓';
    buy.disabled = true;
  } else {
    buy.textContent = t('buy');
    buy.disabled = IAP.mode() === 'unavailable';
  }
  buy.dataset.price = price;
}

async function buyPro() {
  Audio.unlock();
  Audio.ui();
  const buy = $('pro-buy');
  buy.disabled = true;
  const result = await IAP.purchase();
  if (result.status === 'success') {
    state.pro = true;
    persist();
    Audio.register();
    toast(t('thanks'), 2600);
    renderPro();
    renderHome();
  } else if (result.status === 'cancelled') {
    toast(t('cancelled'));
    renderPro();
  } else if (result.status === 'pending') {
    toast(t('pending'));
    renderPro();
  } else {
    toast(t('purchaseFailed'));
    renderPro();
  }
}

async function restorePro() {
  const result = await IAP.restore();
  if (result.entitled) {
    state.pro = true;
    persist();
    toast(t('restored'));
    renderPro();
    renderHome();
  } else {
    toast(t('purchaseFailed'));
  }
}

/* --------------------------------------------------------------- free play */
function openFreePlay() {
  const stages = KITTEN_STAGES.filter((s) => (state.progress || {})[s.id] || canPlay(s, state));
  const list = stages.map((s) => `<button class="row link" data-free="${s.id}"><span>${stageName(s)}</span><span>›</span></button>`).join('');
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('freeTitle')}</h3>
      <p class="sub">${t('freeDesc')}</p>
      <div style="margin-top:0.6em">${list || `<p class="muted">${t('locked')}</p>`}</div>
      <button class="btn soft sheet-close" id="free-custom">${t('customTitle')} ${state.pro ? '' : '· PRO'}</button>
      <button class="btn ghost sheet-close" id="free-close">${t('close')}</button>
    </div>`, (root) => {
    root.querySelectorAll('[data-free]').forEach((b) => {
      b.onclick = () => {
        const stage = STAGE_BY_ID[b.dataset.free];
        if (stage && canPlay(stage, state)) { closeSheet(); startStage(stage); }
      };
    });
    root.querySelector('#free-close').onclick = closeSheet;
    root.querySelector('#free-custom').onclick = () => {
      if (!state.pro) { closeSheet(); show('pro'); return; }
      openCustom();
    };
  });
}

function openCustom() {
  const stages = KITTEN_STAGES.filter((s) => (state.progress || {})[s.id]);
  const list = stages.length
    ? stages.map((s) => `<button class="row link" data-custom="${s.id}"><span>${stageName(s)}</span><span>+1 🧩</span></button>`).join('')
    : `<p class="muted">${t('locked')}</p>`;
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('customTitle')}</h3>
      <p class="sub">${t('customDesc')}</p>
      <div style="margin-top:0.6em">${list}</div>
      <button class="btn ghost sheet-close" id="custom-close">${t('close')}</button>
    </div>`, (root) => {
    root.querySelectorAll('[data-custom]').forEach((b) => {
      b.onclick = () => {
        const stage = STAGE_BY_ID[b.dataset.custom];
        closeSheet();
        startStage(stage, { custom: true });
      };
    });
    root.querySelector('#custom-close').onclick = closeSheet;
  });
}

/* ------------------------------------------------------------------ daily */
function playDaily() {
  const daily = dailyStage(state);
  if (daily.done) {
    toast(t('dailyDone'));
    return;
  }
  if (!canPlay(daily.stage, state)) {
    show('pro');
    return;
  }
  startStage(daily.stage, { dailyKey: daily.key });
}

/* ------------------------------------------------------------------ boot */
function bind() {
  $('opening-skip').addEventListener('click', () => {});
  $('btn-start').onclick = () => { Audio.unlock(); Audio.ui(); show('home'); };
  $('btn-continue').onclick = () => {
    Audio.unlock();
    Audio.ui();
    if (state.lastStage && STAGE_BY_ID[state.lastStage] && canPlay(STAGE_BY_ID[state.lastStage], state)) {
      startStage(STAGE_BY_ID[state.lastStage]);
    } else {
      show('home');
    }
  };
  $('btn-title-lang').onclick = () => openLanguageSheet();
  $('btn-title-settings').onclick = () => { Audio.ui(); show('settings'); };
  $('home-back').onclick = () => show('title');
  $('home-pro').onclick = () => { Audio.ui(); show('pro'); };
  $('home-catalog').onclick = () => { Audio.ui(); show('catalog'); };
  $('home-free').onclick = () => { Audio.ui(); openFreePlay(); };
  $('home-daily').onclick = () => { Audio.ui(); playDaily(); };
  $('home-continue').onclick = () => { Audio.ui(); startStage(nextStage(state)); };
  document.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => { Audio.ui(); show(b.dataset.go); };
  });
  $('game-back').onclick = () => { Audio.ui(); showPause(); };
  $('game-pause').onclick = () => { Audio.ui(); showPause(); };
  $('catalog-back').onclick = () => show('home');
  $('catalog-pro').onclick = () => show('pro');
  $('settings-back').onclick = () => show('home');
  $('rules-back').onclick = () => show('settings');
  $('pro-back').onclick = () => show('home');
  $('pro-buy').onclick = buyPro;
  $('pro-restore').onclick = restorePro;
  $('set-pro').onclick = () => show('pro');
  $('set-rules').onclick = () => show('rules');
  $('set-privacy').onclick = () => openPrivacy();
  $('set-restore').onclick = restorePro;
  $('set-reset').onclick = () => openReset();
  document.querySelectorAll('.tool[data-act]').forEach((btn) => {
    btn.onclick = () => onTool(btn.dataset.act);
  });
  const stage = $('stage');
  stage.addEventListener('pointerdown', onStagePointerDown);
  document.addEventListener('pointermove', onDocumentPointerMove);
  document.addEventListener('pointerup', onDocumentPointerUp);
  document.addEventListener('pointercancel', onDocumentPointerUp);
  window.addEventListener('resize', () => {
    if (screen === 'game') { resizeStage(); lastFrame = performance.now(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Audio.pauseAll();
    else if (state.bgm) Audio.resumeAll();
  });
  document.addEventListener('pointerdown', () => Audio.unlock(), { once: true });
}

function onTool(act) {
  if (!game || game.paused) return;
  Audio.unlock();
  const model = game.model;
  const selected = Game.pieceById(model, model.selectedId);
  if ((act === 'rot-l' || act === 'rot-r' || act === 'flip') && !selected) {
    toast(t('tapTray'));
    return;
  }
  if (act === 'rot-l') { Game.rotate(model, -1); if (selected) game.grab = grabCenter(selected); Audio.pop(); }
  if (act === 'rot-r') { Game.rotate(model, 1); if (selected) game.grab = grabCenter(selected); Audio.pop(); }
  if (act === 'flip') { Game.flip(model); if (selected) game.grab = grabCenter(selected); Audio.pop(); }
  if (act === 'hint') {
    const hint = Game.hintCells(model);
    if (hint) {
      game.hint = { cells: hint.cells, until: performance.now() + 3000 };
      Audio.pop();
      if (model.hints === 0) setTimeout(() => toast(t('hintEmpty')), 400);
    } else {
      toast(t('hintEmpty'));
    }
  }
  if (act === 'undo') {
    if (Game.undo(model)) { Audio.pop(); game.hint = null; }
    else Audio.error();
  }
  game.hover = null;
  refreshTray();
  updateStats();
}

function openLanguageSheet() {
  const items = LANGUAGES.map((code, i) => `<button class="row link" data-lang="${code}"><span>${LANGUAGE_NAMES[i]}</span><span>${code === language ? '✓' : ''}</span></button>`).join('');
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('language')}</h3>
      ${items}
    </div>`, (root) => {
    root.querySelectorAll('[data-lang]').forEach((b) => {
      b.onclick = () => {
        language = b.dataset.lang;
        state.language = language;
        persist();
        applyI18n();
        closeSheet();
        drawTitleArt();
        renderHome();
      };
    });
  });
}

function openPrivacy() {
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('privacyTitle')}</h3>
      <p class="detail-desc">${t('privacyBody')}</p>
      <button class="btn ghost sheet-close" id="priv-close">${t('close')}</button>
    </div>`, (root) => { root.querySelector('#priv-close').onclick = closeSheet; });
}

function openReset() {
  openSheet(`
    <div class="sheet">
      <div class="sheet-grip"></div>
      <h3>${t('resetAsk')}</h3>
      <div class="actions">
        <button class="btn soft" id="reset-no">${t('no')}</button>
        <button class="btn primary" id="reset-yes">${t('yes')}</button>
      </div>
    </div>`, (root) => {
    root.querySelector('#reset-no').onclick = closeSheet;
    root.querySelector('#reset-yes').onclick = () => {
      clear();
      state = load();
      language = isLanguage(state.language) ? state.language : detectLanguage(navigator.languages || [navigator.language]);
      state.language = language;
      applyI18n();
      applyTextSize();
      closeSheet();
      show('home');
    };
  });
}

async function boot() {
  if (!state.language) {
    language = detectLanguage(navigator.languages || [navigator.language]);
    state.language = language;
  }
  if (state.bgm == null) state.bgm = true;
  if (state.sfx == null) state.sfx = true;
  if (state.vibration == null) state.vibration = true;
  applyI18n();
  applyTextSize();
  bind();
  drawTitleArt();
  renderHome();
  startOpening();
  Audio.setBgm(state.bgm);
  Audio.setSfx(state.sfx);
  if (IAP.mode() === 'store') {
    const answer = await IAP.entitlement();
    if (answer.entitled && !state.pro) {
      state.pro = true;
      persist();
      renderHome();
    }
  }
  // expose a tiny surface for the end-to-end test
  window.__buzz = {
    version: 1,
    state: () => state,
    stage: () => (game ? game.stage : null),
    model: () => (game ? game.model : null),
    layout: () => (game ? game.layout : null),
    go: (name) => show(name),
    start: (id, opts) => startStage(STAGE_BY_ID[id], opts || {}),
    skipOpening: () => $('opening').classList.add('gone'),
    screen: () => screen,
    solveOne: () => {
      if (!game) return null;
      const piece = game.model.pieces.find((p) => !p.at);
      if (!piece) return null;
      game.model.selectedId = piece.id;
      piece.rot = piece.sol.rot;
      piece.flip = Boolean(piece.sol.flip);
      Game.place(game.model, piece.id, piece.sol.x, piece.sol.y);
      refreshTray();
      if (game.model.done) finishStage();
      return { placed: piece.id, remaining: Game.remainingPieces(game.model) };
    },
    tapCell: (x, y) => {
      if (!game) return false;
      const layout = game.layout;
      const cell = { x, y };
      const selected = Game.pieceById(game.model, game.model.selectedId);
      if (!selected) return false;
      return tryPlaceAtCell(cell);
    },
    pieceScreenRect: (id) => {
      const card = $('tray').querySelector(`[data-piece="${id}"]`);
      if (!card) return null;
      const r = card.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    },
    cellScreenRect: (x, y) => {
      if (!game || !game.layout) return null;
      const l = game.layout;
      const r = $('stage').getBoundingClientRect();
      return { x: r.left + l.originX + x * l.cell, y: r.top + l.originY + y * l.cell, w: l.cell, h: l.cell };
    },
    select: (id) => { if (game) { game.model.selectedId = id; refreshTray(); } },
    fitsAt: (id, x, y) => {
      if (!game) return false;
      const piece = Game.pieceById(game.model, id);
      return piece ? Game.fits(game.model, piece, x, y) : false;
    },
    drag: () => (game ? game.drag : null),
    hover: () => (game ? game.hover : null),
    hand: () => (game ? game.hand : null),
    reveal: () => (game ? { reveal: game.reveal, revealing: game.revealing, screen } : null),
    rotate: (dir) => { if (game) { Game.rotate(game.model, dir); refreshTray(); } },
    flip: () => { if (game) { Game.flip(game.model); refreshTray(); } },
    finishSheet: () => document.querySelector('.win-sheet') != null,
  };
}

boot();

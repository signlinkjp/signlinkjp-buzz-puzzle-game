/** バズるパズル — screens, input and progress. */
import { CONFIG } from './config.js';
import * as Store from './storage.js';
import { translate, LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS } from './i18n.js';
import * as Audio from './audio.js';
import * as IAP from './platform/iap.js';
import * as Game from './core/game.js';
import { rotate, flip, valid, occupancy, solved, canonicalSolution, normalize } from './core/engine.js';
import * as Progress from './core/progress.js';
import { drawSprite, drawBoardSprite, drawBoard, drawTrayPiece, drawPiece, cellInk } from './render/art.js';

const { STAGES, BREEDS, SPECIES, POSES, CAT_STAGES, HOUSE_STAGES, BIG_STAGES, PENT_STAGES,
  CAT_BOARDS, BOARD_STAGES, breedOf, speciesOf, stageOpen } = Progress;

const $ = (sel) => document.querySelector(sel);
const app = $('#app');
const nav = $('#nav');
const dialog = $('#celebrate');

let save = Store.load();
let page = 'home';
let pageArg = null;
let pageOptions = null;
let game = null;
let stage = null;
let observer = null;
let quizIndex = 0;
let bookFilter = 'all';
let trayNote = '';
let audioStarted = false;

const lang = () => save.settings.lang;
const t = (key) => translate(lang(), key);
const L = (ja, en) => (lang() === 0 ? ja : en);
const breedName = (b) => (!b ? '' : lang() === 0 ? b.nameJa : b.nameEn);
const speciesName = (sp) => (!sp ? '' : lang() === 0 ? sp.ja : sp.en);
const poseName = (pose) => t(Progress.poseName(pose));
const TRAITS = {
  stripes: ['縞模様', 'Stripes'], spots: ['斑点', 'Spots'], patches: ['まだら', 'Patches'],
  solid: ['単色', 'Solid'], point: ['ポイント', 'Points'], fluffy: ['長毛', 'Fluffy'],
  curly: ['縮れ毛', 'Curly'], hairless: ['無毛', 'Hairless'], mane: ['たてがみ', 'Mane'],
  wild: ['野生', 'Wild'],
};
function flagBadge(breed) {
  const chars = [...(breed?.flag || '')];
  if (chars.length === 2 && chars.every((c) => c.codePointAt(0) >= 0x1f1e6 && c.codePointAt(0) <= 0x1f1ff)) {
    return String.fromCharCode(...chars.map((c) => c.codePointAt(0) - 127397));
  }
  return '';
}
function flagChip(flag) {
  const code = flagBadge({ flag });
  return code ? el('span', { class: 'flag-chip', 'aria-hidden': 'true' }, code)
    : el('span', { class: 'flag-emoji', 'aria-hidden': 'true' }, flag || '🌐');
}
const traitLabel = (trait) => (TRAITS[trait] ? (lang() === 0 ? TRAITS[trait][0] : TRAITS[trait][1]) : trait);

/* ------------------------------------------------------------- helpers */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== null && value !== undefined) node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function button(label, onClick, parent, cls = '') {
  const node = el('button', { type: 'button', class: cls }, label);
  node.addEventListener('click', onClick);
  parent?.append(node);
  return node;
}

let toastTimer = null;
function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
  }, 2200);
}

function persist() {
  if (!Store.save(save)) toast(t('saveFailed'));
}

function settingsStyle() {
  document.documentElement.lang = LANGUAGE_TAGS[lang()] || 'ja';
  document.documentElement.style.fontSize = [16, 18, 21][save.settings.size] + 'px';
  document.body.classList.toggle('reduced', Boolean(save.settings.motion));
  Audio.setBgm(save.settings.bgm);
  Audio.setSfx(save.settings.sfx);
  $('#top-settings').setAttribute('aria-label', t('settingsTitle'));
  $('#brand-name').textContent = t('appTitle');
  $('#top-pro').textContent = save.pro ? 'PRO ✓' : 'PRO';
}

function startAudio() {
  if (audioStarted) return;
  audioStarted = true;
  Audio.unlock();
}

/* ---------------------------------------------------------------- nav */
const NAV = [
  ['play', '◆', 'playTitle'],
  ['book', '▤', 'catBook'],
  ['collection', '★', 'collection'],
  ['park', '❀', 'catPark'],
];

function renderNav() {
  nav.replaceChildren();
  for (const [id, icon, key] of NAV) {
    const item = el('button', { type: 'button' }, el('span', { 'aria-hidden': 'true' }, icon), t(key));
    item.addEventListener('click', () => {
      Audio.ui();
      show(id);
    });
    if (page === id || (page === 'play-cat' && id === 'play') || (page === 'book-cat' && id === 'book') || (page === 'game' && id === 'play')) {
      item.setAttribute('aria-current', 'page');
    }
    nav.append(item);
  }
}

/* -------------------------------------------------------------- router */
function show(next, arg = null, options = null) {
  closeGame();
  page = next;
  pageArg = arg;
  pageOptions = options;
  document.body.classList.toggle('playing', next === 'game');
  app.replaceChildren();
  renderNav();
  settingsStyle();
  window.scrollTo(0, 0);
  const screens = {
    home: renderHome,
    play: renderPlay,
    'play-cat': renderPlayCat,
    game: renderGame,
    book: renderBook,
    'book-cat': renderBookCat,
    collection: renderCollection,
    park: renderPark,
    map: renderMap,
    'map-region': renderMapRegion,
    challenge: renderChallenge,
    achievements: renderAchievements,
    pent: renderPent,
    daily: renderDaily,
    quiz: renderQuiz,
    settings: renderSettings,
    pro: renderPro,
    rules: renderRules,
    privacy: renderPrivacy,
  };
  (screens[next] || renderHome)(arg);
}

function closeGame() {
  if (observer) observer.disconnect();
  observer = null;
  game?.drag?.ghost?.remove();
  game = null;
  stage = null;
}

function header(title, back = 'home', backLabel = null) {
  const row = el('div', { class: 'header-row' });
  const backBtn = el('button', { type: 'button', class: 'back' }, backLabel || t('back'));
  backBtn.addEventListener('click', () => {
    Audio.ui();
    show(back);
  });
  row.append(backBtn, el('h1', {}, title));
  app.append(row);
  return row;
}

/* ---------------------------------------------------------------- home */
function renderHome() {
  const last = Progress.lastStage(save);
  const lastBreed = last ? breedOf.get(last.species) : null;
  const stats = Progress.collectionStats(save);
  const book = Progress.bookProgress(save);
  const hero = el('section', { class: 'hero' });
  const text = el('div', {});
  text.append(el('h1', {}, t('welcomeTagline')));
  text.append(el('p', {}, t('catsAndPoses')));
  const resume = el('button', { type: 'button', class: 'btn primary big' }, t('continueStage'));
  const caption = el('p', { class: 'hero-last' },
    `${lastBreed ? breedName(lastBreed) : ''}${last ? ' · ' + (last.catBoard ? t('catBoardLabel') : poseName(last.pose)) : ''}`);
  resume.addEventListener('click', () => {
    Audio.ui();
    startStage(last);
  });
  const practice = el('button', { type: 'button', class: 'btn soft' }, t('practiceTitle'));
  practice.addEventListener('click', () => {
    Audio.ui();
    startStage(STAGES.find((s) => s.id === 'mike-0'), { practice: true });
  });
  const row = el('div', { class: 'hero-actions' });
  row.append(resume, practice);
  text.append(caption, row);
  const art = el('div', { class: 'hero-art' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  art.append(canvas);
  hero.append(text, art);
  app.append(hero);
  requestAnimationFrame(() => drawSprite(canvas, last, { padding: 6 }));

  const mini = el('div', { class: 'mini-progress' });
  const chip1 = el('div', { class: 'chip' });
  chip1.append(el('span', {}, `${t('bookProgress')} ${book.found} / ${book.total}`));
  chip1.append(el('progress', { max: book.total, value: book.found }));
  const chip2 = el('div', { class: 'chip' });
  chip2.append(el('span', {}, `${t('stagesCleared')} ${stats.cleared} / ${stats.total}`));
  chip2.append(el('progress', { max: stats.total, value: stats.cleared }));
  mini.append(chip1, chip2);
  app.append(mini);

  const head = el('div', { class: 'section-head' }, el('h2', {}, t('menuTitle')), el('span', {}, t('catalogHint')));
  app.append(head);
  const tiles = el('div', { class: 'tiles' });
  const entries = [
    ['play', '◆', 'playTitle', 'chooseCat', null],
    ['map', '◎', 'worldMap', 'mapSub', null],
    ['book', '▤', 'catBook', 'bookSub', null],
    ['collection', '★', 'collection', 'posesCollected', null],
    ['park', '❀', 'catPark', 'catParkDesc', null],
    ['pent', '⬡', 'pentomino', 'pentDesc', null],
    ['challenge', '⚑', 'challengeTitle', 'challengeSub', null],
    ['achievements', '✧', 'achievementsTitle', 'achievementsSub', Progress.achievementCount(save).done + '' ],
    ['daily', '☀', 'dailyPuzzle', 'dailyDesc', null],
    ['quiz', '?', 'quiz', 'quizTitle', null],
    ['settings', '⚙', 'settingsTitle', 'settingsSub', null],
  ];
  for (const [id, icon, title, sub, badge] of entries) {
    const tile = el('button', { type: 'button', class: 'tile' });
    tile.append(el('span', { class: 'symbol', 'aria-hidden': 'true' }, icon));
    tile.append(el('strong', {}, t(title)), el('small', {}, t(sub)));
    if (badge) tile.append(el('span', { class: 'badge' }, badge));
    tile.addEventListener('click', () => {
      Audio.ui();
      show(id);
    });
    tiles.append(tile);
  }
  app.append(tiles);
}

/* ---------------------------------------------------------------- play */
function breedProgress(species) {
  const stages = Progress.breedStages(species);
  const done = stages.filter((s) => save.clears[s.id]).length;
  return { done, total: stages.length };
}

function renderPlay() {
  header(t('playTitle'), 'home');
  const intro = el('p', { class: 'muted', style: 'font-size:.86rem;font-weight:700' }, t('chooseCat'));
  app.append(intro);

  const house = BREEDS.filter((b) => !b.big);
  const bigs = BREEDS.filter((b) => b.big);

  const grid = el('div', { class: 'grid two' });
  app.append(grid);
  const canvases = [];
  for (const breed of house) {
    const prog = breedProgress(breed.species);
    const locked = !breed.free && !save.pro;
    const card = el('button', { type: 'button', class: `card${locked ? ' locked' : ''}` });
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    card.append(canvas);
    card.append(el('strong', {}, breedName(breed)));
    card.append(el('small', {}, `${flagBadge(breed)} ${lang() === 0 ? breed.country[0] : breed.country[1]} · ${prog.done}/${prog.total}`));
    if (locked) card.append(el('span', { class: 'badge' }, 'PRO'));
    if (prog.done === prog.total && prog.total) card.append(el('span', { class: 'check' }, '✓'));
    card.addEventListener('click', () => {
      Audio.ui();
      if (locked) return show('pro', { from: 'play', species: breed.species });
      show('play-cat', breed.species);
    });
    grid.append(card);
    canvases.push([canvas, STAGES.find((s) => s.species === breed.species && s.pose === 0), locked]);
  }

  if (bigs.length) {
    app.append(el('div', { class: 'section-head' }, el('h2', {}, L('大型ネコ科チャレンジ', 'Big cat challenge')), el('span', {}, 'PRO')));
    const bigGrid = el('div', { class: 'grid two' });
    app.append(bigGrid);
    for (const breed of bigs) {
      const stageBig = STAGES.find((s) => s.species === breed.species && s.big);
      if (!stageBig) continue;
      const locked = !save.pro;
      const done = Boolean(save.clears[stageBig.id]);
      const card = el('button', { type: 'button', class: `card${locked ? ' locked' : ''}` });
      const canvas = el('canvas', { 'aria-hidden': 'true' });
      card.append(canvas, el('strong', {}, breedName(breed)));
      card.append(el('small', {}, `${stageBig.w}×${stageBig.h} · ${stageBig.solution.length} ${t('piecesCount')}`));
      if (locked) card.append(el('span', { class: 'badge' }, 'PRO'));
      if (done) card.append(el('span', { class: 'check' }, '✓'));
      card.addEventListener('click', () => {
        Audio.ui();
        if (locked) return show('pro', { from: 'big', species: breed.species });
        startStage(stageBig);
      });
      bigGrid.append(card);
      canvases.push([canvas, stageBig, locked]);
    }
  }
  requestAnimationFrame(() => {
    for (const [canvas, st, locked] of canvases) if (st) drawSprite(canvas, st, { locked, padding: 3 });
  });
}

function renderPlayCat(species) {
  const breed = breedOf.get(species);
  if (!breed) return show('play');
  header(breedName(breed), 'play', t('playTitle'));
  const info = el('div', { class: 'detail' });
  const art = el('div', { class: 'art' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  art.append(canvas);
  info.append(art);
  info.append(el('h2', {}, breedName(breed)));
  info.append(el('p', { class: 'sub' }, `${flagBadge(breed)} ${lang() === 0 ? breed.country[0] : breed.country[1]} · ${lang() === 0 ? breed.size[0] : breed.size[1]}`));
  info.append(el('p', {}, lang() === 0 ? breed.history[0] : breed.history[1]));
  app.append(info);

  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('choosePose')), el('span', {}, `${breedProgress(species).done} / ${breedProgress(species).total}`)));
  const list = el('div', { class: 'list' });
  app.append(list);
  const cards = [[canvas, STAGES.find((s) => s.species === species && s.pose === 0)]];
  for (const st of Progress.breedStages(species)) {
    const cleared = Boolean(save.clears[st.id]);
    const locked = !breed.free && !save.pro;
    const btn = el('button', { type: 'button' });
    const left = el('span', {});
    left.append(el('strong', {}, poseName(st.pose)));
    left.append(el('small', {}, ` · ${st.solution.length} ${t('piecesCount')} · ${st.w}×${st.h}`));
    btn.append(left);
    btn.append(el('span', { class: 'muted' }, cleared ? `✓ ${t('clearedMark')}` : locked ? 'PRO' : '›'));
    btn.addEventListener('click', () => {
      Audio.ui();
      if (locked) return show('pro', { from: 'pose', species, pose: st.pose });
      startStage(st);
    });
    list.append(btn);
  }
  requestAnimationFrame(() => {
    for (const [cv, st] of cards) if (st) drawSprite(cv, st, { padding: 4 });
  });
}

/* ---------------------------------------------------------------- game */
function startStage(st, options = {}) {
  if (!st) return;
  if (!stageOpen(st, save)) return show('pro', { from: 'stage', stage: st.id });
  save.stats.plays += 1;
  save.last = st.id;
  persist();
  show('game', st, options);
}

function renderGame(st) {
  stage = st || pageArg;
  if (!stage) return show('play');
  game = Game.createGame(stage, { hints: CONFIG.hintsPerStage });
  game.pieces = Game.restorePieces(stage, game.mask, save.boards[stage.id]);
  game.board = stage.id;

  const wrapper = el('div', { class: 'game' });
  app.append(wrapper);

  const head = el('div', { class: 'stage-head' });
  const back = el('button', { type: 'button', class: 'back' }, t('back'));
  back.addEventListener('click', () => {
    Audio.ui();
    show(stage.big ? 'play' : stage.catBoard || stage.challenge ? 'pent' : 'play-cat', stage.species);
  });
  const title = el('h1', {}, stageTitle(stage));
  const badge = el('span', { class: 'badge' }, `${stage.solution.length} ${t('piecesCount')}`);
  head.append(back, title, badge);
  wrapper.append(head);

  const wrap = el('div', { class: 'board-wrap' });
  const canvas = el('canvas', { id: 'board', tabindex: '0' });
  canvas.setAttribute('aria-label', t('boardLabel'));
  const zoom = el('div', { class: 'zoom' });
  const zoomOut = button('−', () => setZoom(game.zoom / 1.35), zoom);
  zoomOut.setAttribute('aria-label', t('zoomHint'));
  const zoomIn = button('+', () => setZoom(game.zoom * 1.35), zoom);
  const resetView = button('⤢', () => {
    game.pan = [0, 0];
    setZoom(1);
  }, zoom);
  resetView.setAttribute('aria-label', t('resetView'));
  wrap.append(canvas, zoom);
  wrapper.append(wrap);

  const guide = el('p', { class: 'guide', id: 'guide', role: 'status' });
  guide.textContent = pageOptions?.practice ? t('practiceGuide') : t('guidePlace');
  if (pageOptions?.practice) wrapper.classList.add('practice');
  wrapper.append(guide);

  const traybar = el('div', { class: 'traybar' });
  const preview = el('canvas', { width: 104, height: 78, 'aria-hidden': 'true' });
  const left = el('strong', {});
  const expand = el('button', { type: 'button', class: 'secondary' }, t('expandTray'));
  traybar.append(preview, left, expand);
  wrapper.append(traybar);

  const filters = el('details', { class: 'filters' });
  filters.append(el('summary', {}, t('unusedOnly')));
  const filterRow = el('div', {});
  const unusedLabel = el('label', {});
  const unused = el('input', { type: 'checkbox' });
  unused.checked = game.tray.unused;
  unused.addEventListener('change', () => {
    game.tray.unused = unused.checked;
    renderTray();
  });
  unusedLabel.append(unused, t('unusedOnly'));
  const sortLabel = el('label', {}, t('sortBySize'));
  const sort = el('select', {});
  sort.append(el('option', { value: 'original' }, L('初期順', 'Original')));
  sort.append(el('option', { value: 'size' }, t('sortBySize')));
  sort.selectedIndex = game.tray.sort === 'size' ? 1 : 0;
  sort.addEventListener('change', () => {
    game.tray.sort = sort.value;
    renderTray();
  });
  sortLabel.append(sort);
  filterRow.append(unusedLabel, sortLabel);
  filters.append(filterRow);
  wrapper.append(filters);

  const tray = el('div', { class: 'tray', id: 'tray' });
  tray.setAttribute('aria-label', t('trayLabel'));
  wrapper.append(tray);
  expand.addEventListener('click', () => {
    game.tray.expanded = !game.tray.expanded;
    tray.classList.toggle('expanded', game.tray.expanded);
    expand.textContent = game.tray.expanded ? t('collapseTray') : t('expandTray');
    expand.setAttribute('aria-expanded', String(game.tray.expanded));
  });
  expand.setAttribute('aria-expanded', 'false');
  expand.setAttribute('aria-controls', 'tray');

  const controls = el('div', { class: 'controls' });
  const actions = [
    ['rotate', '⟳', t('rotateLeft'), () => transform('rotate')],
    ['flip-x', '⇆', t('flipLR'), () => transform('flip', false)],
    ['flip-y', '⇅', t('flipUD'), () => transform('flip', true)],
    ['undo', '↶', t('undo'), undo],
    ['remove', '⊖', t('removePiece'), remove],
    ['hint', '✦', t('hint'), hint],
    ['restart', '⟲', t('restart'), restart],
  ];
  for (const [id, icon, label, fn] of actions) {
    const control = el('button', { type: 'button', id });
    control.append(el('strong', { 'aria-hidden': 'true' }, icon), label);
    control.addEventListener('click', () => {
      Audio.ui();
      fn();
    });
    controls.append(control);
  }
  wrapper.append(controls);
  wrapper.append(el('p', { class: 'muted', style: 'font-size:.76rem;font-weight:700;margin:6px 2px' }, t('zoomHint')));

  bindBoard(canvas);
  observer = new ResizeObserver(() => drawBoard(canvas, game));
  observer.observe(canvas);
  renderTray();
  drawBoard(canvas, game);
  status();
  window.__game = game;
}

function stageTitle(st) {
  if (st.challenge && /×/.test(st.challenge)) return st.challenge;
  const breed = breedOf.get(st.species);
  const name = breedName(breed) || st.species;
  if (st.catBoard) return `${name} · ${t('catBoardLabel')}`;
  return `${name} · ${poseName(st.pose)}`;
}

function status(message = '') {
  if (!game) return;
  const placed = game.pieces.filter((p) => p.at).length;
  const guide = $('#guide');
  if (guide) {
    guide.textContent = `${placed}/${game.pieces.length} · ${message || t('guidePlace')}`;
  }
  const selected = game.selected >= 0 ? game.pieces[game.selected] : null;
  for (const id of ['rotate', 'flip-x', 'flip-y']) {
    const node = document.getElementById(id);
    if (node) node.disabled = !selected || Boolean(selected.at);
  }
  const removeBtn = document.getElementById('remove');
  if (removeBtn) removeBtn.disabled = !selected?.at;
  const undoBtn = document.getElementById('undo');
  if (undoBtn) undoBtn.disabled = !game.history.length;
  const hintBtn = document.getElementById('hint');
  if (hintBtn) hintBtn.disabled = game.hintsLeft <= 0;
}

function selectPiece(index) {
  Game.select(game, index);
  for (const tile of $('#tray').children) {
    tile.setAttribute('aria-pressed', String(index === Number(tile.dataset.piece)));
  }
  previewPiece();
  refresh();
}

function refresh(message = '') {
  if (!game) return;
  renderTray();
  drawBoard($('#board'), game);
  status(message);
}

function renderTray() {
  if (!game) return;
  const tray = $('#tray');
  if (!tray) return;
  const scroll = tray.scrollLeft;
  tray.replaceChildren();
  for (const [i, piece] of Game.trayEntries(game)) {
    const tile = el('button', {
      type: 'button',
      class: `piece${piece.at ? ' used' : ''}`,
      'aria-pressed': String(i === game.selected),
      'aria-label': `${t('piecesCount')} ${i + 1}${piece.at ? ', ' + t('puzzleDone') : ''} ${piece.label}`,
    });
    tile.dataset.piece = i;
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    tile.append(canvas, el('small', {}, piece.at ? '✓' : piece.label));
    drawTrayPiece(canvas, stage, piece);
    tile.addEventListener('pointerdown', (event) => {
      if (!game || !event.isPrimary || event.button !== 0) return;
      selectPiece(i);
      try { tile.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
      game.drag = { id: event.pointerId, index: i, start: [event.clientX, event.clientY], fromTray: true };
    });
    tile.addEventListener('pointermove', dragMove);
    tile.addEventListener('pointerup', dragEnd);
    tile.addEventListener('pointercancel', cancelDrag);
    tray.append(tile);
  }
  tray.scrollLeft = scroll;
  previewPiece();
}

function previewPiece() {
  const preview = $('.traybar canvas');
  const label = $('.traybar strong');
  if (!preview || !label || !game) return;
  label.textContent = `${t('remainingPieces')} ${Game.remaining(game)}`;
  const ctx = preview.getContext('2d');
  ctx.clearRect(0, 0, preview.width, preview.height);
  const piece = game.pieces[game.selected];
  if (!piece) {
    drawTrayPiece(preview, stage, game.pieces[0]);
    return;
  }
  drawTrayPiece(preview, stage, piece);
}

function transform(kind, vertical) {
  if (!game) return;
  if (!Game.transform(game, kind, vertical)) return;
  Audio.snap();
  saveBoard();
  refresh();
  const tile = $('#tray')?.querySelector(`[data-piece="${game.selected}"]`);
  tile?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function undo() {
  if (!game) return;
  if (!Game.undo(game)) return;
  Audio.pop();
  saveBoard();
  refresh();
}

function remove() {
  if (!game) return;
  if (!Game.removeSelected(game)) return;
  Audio.pop();
  saveBoard();
  refresh();
}

function hint() {
  if (!game) return;
  const result = Game.hint(game);
  if (!result.ok) {
    toast(result.reason === 'empty' ? t('noHintLeft') : t('hintOccupied'));
    return;
  }
  Audio.meow(1.1);
  saveBoard();
  refresh(t('placeHint'));
  $('#tray')?.querySelector(`[data-piece="${result.index}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function restart() {
  if (!game) return;
  if (!window.confirm(t('restartAsk'))) return;
  Game.restart(game);
  saveBoard();
  refresh();
}

function saveBoard() {
  if (!game) return;
  Game.persistBoard(game, save);
  persist();
}

function setZoom(value, anchor) {
  if (!game) return;
  const geom = game.geom;
  const next = Math.max(1, Math.min(4.5, value));
  const factor = next / game.zoom;
  if (anchor && geom) {
    const origin = [geom.width / 2, geom.height / 2 + 9];
    game.pan = game.pan.map((p, i) => (p + origin[i] - anchor[i]) * factor + anchor[i] - origin[i]);
  }
  game.zoom = next;
  limitPan();
  drawBoard($('#board'), game);
}

function limitPan() {
  if (!game?.geom) return;
  const { width, height } = game.geom;
  game.pan = game.zoom === 1 ? [0, 0] : game.pan.map((p, i) => {
    const max = (i ? height : width) * game.zoom * 0.55;
    return Math.min(max, Math.max(-max, p));
  });
}

function local(clientX, clientY) {
  const rect = $('#board').getBoundingClientRect();
  return [clientX - rect.x, clientY - rect.y];
}

function coord(clientX, clientY) {
  const [x, y] = local(clientX, clientY);
  const { x0, y0, cell } = game.geom;
  return [Math.floor((x - x0) / cell), Math.floor((y - y0) / cell)];
}

function dragMove(event) {
  const drag = game?.drag;
  if (!drag || event.pointerId !== drag.id || !game.geom) return;
  if (!drag.active && Math.hypot(event.clientX - drag.start[0], event.clientY - drag.start[1]) < 6) return;
  drag.active = true;
  const piece = game.pieces[drag.index];
  const { x0, y0, cell } = game.geom;
  const w = Math.max(...piece.cells.map((c) => c[0])) + 1;
  const h = Math.max(...piece.cells.map((c) => c[1])) + 1;
  const ox = drag.fromTray ? (w * cell) / 2 : (drag.grab?.[0] + 0.5) * cell;
  const oy = drag.fromTray ? h * cell + (event.pointerType === 'touch' ? 24 : 12) : (drag.grab?.[1] + 0.5) * cell + (event.pointerType === 'touch' ? 26 : 0);
  const [x, y] = local(event.clientX, event.clientY);
  if (drag.fromTray) {
    const ghost = drag.ghost || document.createElement('canvas');
    if (!drag.ghost) {
      ghost.className = 'drag-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      document.body.append(ghost);
      drag.ghost = ghost;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    ghost.width = Math.ceil(w * cell * dpr);
    ghost.height = Math.ceil(h * cell * dpr);
    ghost.style.width = `${w * cell}px`;
    ghost.style.height = `${h * cell}px`;
    const ctx = ghost.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w * cell, h * cell);
    drawPiece(ctx, stage, { ...piece, ink: piece.ink }, 0, 0, cell);
    ghost.style.left = `${event.clientX - ox}px`;
    ghost.style.top = `${event.clientY - oy}px`;
    ghost.hidden = x >= 0 && y >= 0 && x <= game.geom.width && y <= game.geom.height + 14;
  }
  game.hover = Game.snap(game, drag.index, (x - ox - x0) / cell, (y - oy - y0) / cell);
  drawBoard($('#board'), game);
}

function cancelDrag() {
  if (!game) return;
  game.drag?.ghost?.remove();
  game.drag = null;
  game.hover = null;
  drawBoard($('#board'), game);
}

function dragEnd(event) {
  const drag = game?.drag;
  if (!drag || event.pointerId !== drag.id) return;
  if (drag.active) dragMove(event);
  const target = game.hover;
  const placed = drag.active && target;
  cancelDrag();
  if (!placed) return;
  const [x, y] = local(event.clientX, event.clientY);
  const { width, height, cell } = game.geom;
  if (x >= 0 && x <= width && y >= 0 && y <= height + cell * 5 + 14) {
    attemptPlace(drag.index, target);
  }
}

function attemptPlace(index, target) {
  const result = Game.place(game, index, target, save);
  if (!result.ok) {
    Audio.error();
    toast(t('cannotPlace'));
    const wrap = $('.board-wrap');
    wrap?.classList.add('invalid-drop');
    setTimeout(() => wrap?.classList.remove('invalid-drop'), 520);
    if (save.settings.vibration && navigator.vibrate) navigator.vibrate(18);
    return;
  }
  if (result.complete) {
    finishStage(result.first);
    return;
  }
  Audio.snap();
  saveBoard();
  refresh();
}

function pinchInfo() {
  const [[ax, ay], [bx, by]] = [...game.pointers.values()];
  return { center: [(ax + bx) / 2, (ay + by) / 2], distance: Math.max(1, Math.hypot(ax - bx, ay - by)) };
}

function bindBoard(canvas) {
  canvas.onpointerdown = (event) => {
    if (event.button !== 0) return;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
    game.pointers ||= new Map();
    game.pointers.set(event.pointerId, local(event.clientX, event.clientY));
    if (game.pointers.size === 2) {
      cancelDrag();
      game.panDrag = null;
      game.pinch = pinchInfo();
      return;
    }
    if (game.pointers.size !== 1) return;
    const [x, y] = coord(event.clientX, event.clientY);
    const index = Game.pieceAt(game, x, y);
    if (index >= 0) {
      selectPiece(index);
      const at = game.pieces[index].at;
      game.drag = {
        id: event.pointerId,
        index,
        start: [event.clientX, event.clientY],
        grab: [x - at[0], y - at[1]],
      };
    } else {
      game.panDrag = { start: local(event.clientX, event.clientY), pan: [...game.pan] };
    }
  };
  canvas.onpointermove = (event) => {
    if (!game?.pointers?.has(event.pointerId)) return;
    game.pointers.set(event.pointerId, local(event.clientX, event.clientY));
    if (game.pointers.size === 2 && game.pinch) {
      const next = pinchInfo();
      const previous = game.pinch;
      game.pinch = next;
      setZoom(game.zoom * (next.distance / previous.distance), previous.center);
      game.pan = game.pan.map((p, i) => p + next.center[i] - previous.center[i]);
      limitPan();
      drawBoard(canvas, game);
    } else if (game.drag) {
      dragMove(event);
    } else if (game.panDrag) {
      const delta = local(event.clientX, event.clientY).map((p, i) => p - game.panDrag.start[i]);
      if (Math.hypot(...delta) > 5) game.panDrag.moved = true;
      if (game.zoom > 1 && game.panDrag.moved) {
        game.pan = game.panDrag.pan.map((p, i) => p + delta[i]);
        limitPan();
        drawBoard(canvas, game);
      }
    }
  };
  canvas.onpointerup = (event) => {
    game?.pointers?.delete(event.pointerId);
    if (game?.pinch) {
      if (!game.pointers.size) game.pinch = null;
      return;
    }
    if (game?.drag) {
      dragEnd(event);
      return;
    }
    if (game?.panDrag && !game.panDrag.moved && game.selected >= 0) {
      const [x, y] = coord(event.clientX, event.clientY);
      attemptPlace(game.selected, Game.snap(game, game.selected, x, y));
    }
    if (game) game.panDrag = null;
  };
  canvas.onpointercancel = (event) => {
    game?.pointers?.delete(event.pointerId);
    if (game && !game.pointers.size) game.pinch = null;
    if (game) game.panDrag = null;
    cancelDrag();
  };
  canvas.onkeydown = (event) => {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!game || game.selected < 0 || (!moves[event.key] && event.key !== 'Enter')) return;
    event.preventDefault();
    const pos = game.hover || game.pieces[game.selected].at || [0, 0];
    if (event.key === 'Enter') {
      attemptPlace(game.selected, pos);
      return;
    }
    game.hover = pos.map((p, i) => p + moves[event.key][i]);
    drawBoard(canvas, game);
  };
}

function finishStage(isNew = false) {
  save.stats.clears += 1;
  persist();
  const board = $('.board-wrap');
  board?.classList.add('glow');
  Audio.fanfare();
  if (save.settings.vibration && navigator.vibrate) navigator.vibrate([30, 40, 50]);
  const current = game;
  current.completing = 0.001;
  const reduce = save.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skip = el('button', { type: 'button', class: 'skip' }, t('skipAnimation'));
  skip.addEventListener('click', () => end());
  board?.append(skip);
  const started = performance.now();
  let frame = 0;
  function end() {
    if (!current.completing) return;
    cancelAnimationFrame(frame);
    current.completing = 0;
    skip.remove();
    drawBoard($('#board'), current);
    celebrate(isNew);
  }
  function animate(now) {
    if (game !== current) return;
    const progress = (now - started) / 700;
    if (progress >= 1) {
      end();
      return;
    }
    current.completing = Math.max(0.001, progress);
    drawBoard($('#board'), current);
    frame = requestAnimationFrame(animate);
  }
  if (reduce) {
    current.completing = 0;
    end();
  } else {
    frame = requestAnimationFrame(animate);
  }
}

function celebrate(isNew = false) {
  $('#toast').hidden = true;
  dialog.replaceChildren();
  dialog.className = stage.challenge ? '' : 'first-find';
  const breed = breedOf.get(stage.species);
  const sp = speciesOf.get(stage.species);
  const title = stage.catBoard || (stage.challenge && /×/.test(stage.challenge))
    ? t('boardComplete')
    : isNew
      ? t('newCatFound')
      : t('puzzleComplete');
  dialog.append(el('h2', {}, title));
  if (!(/×/.test(stage.challenge || ''))) {
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    dialog.append(canvas);
    requestAnimationFrame(() => drawSprite(canvas, stage, { padding: 4 }));
    const extra = sp && sp[lang() === 0 ? 'ja' : 'en'] !== breedName(breed) ? ` · ${sp[lang() === 0 ? 'ja' : 'en']}` : '';
    const info = el('p', {}, `${breedName(breed)} · ${poseName(stage.pose)}${extra}`);
    dialog.append(info);
  } else {
    const count = save.solutions[stage.id]?.length || 0;
    dialog.append(el('p', {}, `${stage.challenge} · ${t('solutionsFound')} ${count}`));
  }
  const row = el('div', { class: 'row' });
  if (!stage.catBoard && !(/×/.test(stage.challenge || ''))) {
    const book = el('button', { type: 'button', class: 'btn primary' }, t('openBook'));
    book.addEventListener('click', () => {
      dialog.close();
      show('book-cat', stage.species);
    });
    row.append(book);
  }
  const next = el('button', { type: 'button', class: 'btn soft' }, t('chooseStage'));
  next.addEventListener('click', () => {
    dialog.close();
    show(stage.big ? 'play' : stage.catBoard || stage.challenge ? 'pent' : 'play-cat', stage.species);
  });
  row.append(next);
  dialog.append(row);
  dialog.showModal();
}

/* ---------------------------------------------------------------- book */
function renderBook() {
  header(t('catBook'), 'home');
  const progress = Progress.bookProgress(save);
  const stat = el('div', { class: 'stat' });
  stat.append(el('strong', {}, `${t('bookProgress')} ${progress.found} / ${progress.total} · ${progress.percent}%`));
  stat.append(el('progress', { max: progress.total, value: progress.found }));
  app.append(stat);

  const row = el('div', { class: 'filters-row' });
  const filters = [
    ['all', L('すべて', 'All')],
    ['house', L('家猫', 'House')],
    ['big', L('大型ネコ科', 'Big cats')],
    ['found', L('発見済み', 'Found')],
  ];
  for (const [id, label] of filters) {
    const chip = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(bookFilter === id) }, label);
    chip.addEventListener('click', () => {
      bookFilter = id;
      renderBook();
    });
    row.append(chip);
  }
  app.append(row);

  const found = new Set(Progress.discoveredSpecies(save));
  const list = SPECIES.filter((sp) => {
    if (bookFilter === 'house') return sp.family === 'house';
    if (bookFilter === 'big') return sp.family === 'big';
    if (bookFilter === 'found') return found.has(sp.id);
    return true;
  });
  const grid = el('div', { class: 'book-grid' });
  app.append(grid);
  const pending = [];
  for (const sp of list) {
    const known = save.pro || found.has(sp.id);
    const item = el('button', { type: 'button', class: `book-item${known ? '' : ' locked'}` });
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    item.append(canvas, el('strong', {}, known ? speciesName(sp) : '？？？'));
    item.append(el('small', {}, known ? (lang() === 0 ? sp.origin[0] : sp.origin[1]) : `${'★'.repeat(sp.rarity)}`));
    item.addEventListener('click', () => {
      Audio.ui();
      show('book-cat', sp.id);
    });
    grid.append(item);
    pending.push([canvas, sp, !known]);
  }
  requestAnimationFrame(() => {
    for (const [canvas, sp, locked] of pending) {
      drawSprite(canvas, { image: sp.sprite, imagePalette: sp.spritePalette }, { locked, padding: 4 });
    }
  });
}

function renderBookCat(species) {
  const sp = speciesOf.get(species);
  if (!sp) return show('book');
  header(speciesName(sp), 'book', t('catBook'));
  const known = save.pro || Progress.discoveredSpecies(save).includes(sp.id) || Progress.discoveredLooks(save).has(sp.look);
  const sheet = el('section', { class: 'detail' });
  const art = el('div', { class: 'art' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  art.append(canvas);
  sheet.append(art);
  sheet.append(el('h2', {}, known ? speciesName(sp) : '？？？'));
  sheet.append(el('p', { class: 'sub' }, `${sp.family === 'big' ? L('大型ネコ科', 'Big cat') : L('家猫', 'House cat')} · ${'★'.repeat(sp.rarity)}`));
  requestAnimationFrame(() => drawSprite(canvas, { image: sp.sprite, imagePalette: sp.spritePalette }, { locked: !known, padding: 4 }));
  if (known) {
    const rows = [
      [t('origin'), lang() === 0 ? sp.origin[0] : sp.origin[1]],
      [t('traits'), traitLabel(sp.trait)],
      [t('fact'), lang() === 0 ? sp.fact[0] : sp.fact[1]],
      [t('source'), L('猫種標準・各種資料', 'Breed standards and reference works')],
    ];
    const rowsWrap = el('div', { class: 'rows' });
    for (const [label, value] of rows) {
      const row = el('div', { class: 'row' });
      row.append(el('b', {}, label), el('span', {}, value));
      rowsWrap.append(row);
    }
    sheet.append(rowsWrap);
    const breed = breedOf.get(sp.id);
    if (breed) {
      const poses = Progress.breedStages(sp.id).filter((s) => save.clears[s.id]).map((s) => poseName(s.pose));
      const row = el('div', { class: 'row' });
      row.append(el('b', {}, t('posesOwned')), el('span', {}, poses.length ? poses.join(L('、', ', ')) : t('notYet')));
      sheet.append(row);
      const go = el('button', { type: 'button', class: 'btn coral', style: 'width:100%;margin-top:12px' }, t('playThisCat'));
      go.addEventListener('click', () => {
        Audio.ui();
        if (!breed.free && !save.pro) return show('pro', { from: 'book', species: sp.id });
        show('play-cat', sp.id);
      });
      sheet.append(go);
    }
  } else {
    sheet.append(el('p', {}, t('proUnlockNote')));
    const go = el('button', { type: 'button', class: 'btn primary', style: 'width:100%;margin-top:10px' }, t('seePro'));
    go.addEventListener('click', () => show('pro', { from: 'book', species: sp.id }));
    sheet.append(go);
  }
  app.append(sheet);
}

/* ---------------------------------------------------------- collection */
function renderCollection() {
  header(t('collectionTitle'), 'home');
  const stats = Progress.collectionStats(save);
  const box = el('div', {});
  for (const [label, value, total] of [
    [t('catsCollected'), stats.cats, stats.catsTotal],
    [t('posesCollected'), stats.poses, stats.posesTotal],
    [t('stagesCleared'), stats.cleared, stats.total],
  ]) {
    const stat = el('div', { class: 'stat' });
    stat.append(el('strong', {}, `${label}　${value} / ${total}`));
    stat.append(el('progress', { max: total, value }));
    box.append(stat);
  }
  app.append(box);

  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('byPose'))));
  const sheet = el('div', { class: 'sheet' });
  for (const row of Progress.poseProgress(save)) {
    const line = el('div', { class: 'row' });
    line.append(el('span', {}, row.ja ? t(Progress.poseName(row.pose)) : row.en));
    line.append(el('span', { class: 'muted' }, `${row.done} / ${row.total}`));
    sheet.append(line);
  }
  app.append(sheet);

  const cleared = BREEDS.filter((b) => breedProgress(b.species).done > 0);
  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('catsCollected')), el('span', {}, `${cleared.length} / ${BREEDS.length}`)));
  const grid = el('div', { class: 'grid' });
  app.append(grid);
  const pending = [];
  for (const breed of cleared) {
    const prog = breedProgress(breed.species);
    const card = el('button', { type: 'button', class: 'card' });
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    card.append(canvas, el('strong', {}, breedName(breed)));
    card.append(el('small', {}, `${prog.done} / ${prog.total}`));
    card.addEventListener('click', () => show('book-cat', breed.species));
    grid.append(card);
    pending.push([canvas, STAGES.find((s) => s.species === breed.species && s.pose === 0), false]);
  }
  if (!cleared.length) {
    const empty = el('div', { class: 'park-empty' });
    empty.append(el('p', {}, t('parkEmpty')));
    const go = el('button', { type: 'button', class: 'btn primary' }, t('playHero'));
    go.addEventListener('click', () => startStage(STAGES.find((s) => s.id === 'mike-0')));
    empty.append(go);
    app.append(empty);
  }
  requestAnimationFrame(() => {
    for (const [canvas, st] of pending) if (st) drawSprite(canvas, st, { padding: 3 });
  });
}

/* ---------------------------------------------------------------- park */
function renderPark() {
  header(t('catPark'), 'home');
  const cats = Progress.parkCats(save);
  if (!cats.length) {
    const empty = el('div', { class: 'park-empty' });
    empty.append(el('p', {}, t('parkEmpty')));
    const go = el('button', { type: 'button', class: 'btn primary' }, t('playHero'));
    go.addEventListener('click', () => startStage(STAGES.find((s) => s.id === 'mike-0')));
    empty.append(go);
    app.append(empty);
    return;
  }
  const shown = cats.filter((b) => save.park[b.species] !== false);
  const lawn = el('div', { class: 'lawn' });
  app.append(lawn);
  const interaction = el('div', { class: 'interaction' }, t('tapCatHint'));
  app.append(interaction);
  const picks = el('details', { class: 'sheet' });
  picks.append(el('summary', {}, t('chooseParkCats')));
  for (const breed of cats) {
    const label = el('label', {});
    const box = el('input', { type: 'checkbox' });
    box.checked = save.park[breed.species] !== false;
    box.addEventListener('change', () => {
      save.park[breed.species] = box.checked;
      persist();
      renderPark();
    });
    label.append(breedName(breed), box);
    picks.append(label);
  }
  app.append(picks);

  const canvasList = [];
  shown.forEach((breed, order) => {
    const pose = [3, 0, 2, 1, 4][order % 5];
    const st = STAGES.find((s) => s.species === breed.species && s.pose === pose);
    const motion = pose === 3 ? 'walking' : pose === 2 ? 'napping' : '';
    const btn = el('button', { type: 'button', class: `park-cat ${motion}` });
    btn.style.setProperty('--delay', `${(order * 0.37) % 2}s`);
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    btn.append(canvas, el('span', {}, breedName(breed)));
    btn.addEventListener('click', () => {
      const heart = el('span', { class: 'heart' }, '♥');
      Audio.meow(0.9 + Math.random() * 0.4);
      btn.classList.remove('walking');
      btn.classList.add('jumping');
      setTimeout(() => btn.classList.remove('jumping'), 600);
      heart.style.left = `${35 + Math.random() * 40}%`;
      heart.style.top = '12px';
      btn.append(heart);
      setTimeout(() => heart.remove(), 1000);
      interaction.replaceChildren(document.createTextNode(`${breedName(breed)} · ${t('meow')} `));
      const view = el('button', { type: 'button', class: 'chip' }, t('openBook'));
      view.addEventListener('click', () => show('book-cat', breed.species));
      interaction.append(view);
    });
    lawn.append(btn);
    canvasList.push([canvas, st]);
  });
  if (!shown.length) {
    lawn.append(el('p', { class: 'muted' }, t('chooseParkCats')));
  }
  requestAnimationFrame(() => {
    for (const [canvas, st] of canvasList) if (st) drawSprite(canvas, st, { padding: 4 });
  });
}

/* -------------------------------------------------------------- world map */
function renderMap() {
  header(t('worldMap'), 'home');
  const map = Progress.mapProgress(save);
  const stat = el('div', { class: 'stat' });
  stat.append(el('strong', {}, `${t('mapVisited')} ${map.visited} / ${map.total}`));
  stat.append(el('progress', { max: map.total, value: map.visited }));
  app.append(stat);
  const stat2 = el('div', { class: 'stat' });
  stat2.append(el('strong', {}, `${t('mapSpecies')} ${map.species} / ${map.speciesTotal}`));
  stat2.append(el('progress', { max: map.speciesTotal, value: map.species }));
  app.append(stat2);

  const list = el('div', { class: 'map-list' });
  app.append(list);
  for (const region of map.regions) {
    const card = el('button', { type: 'button', class: `map-card${region.found ? ' visited' : ''}` });
    const flags = el('span', { class: 'map-icon', 'aria-hidden': 'true' }, region.icon);
    const text = el('span', { class: 'map-text' });
    text.append(el('strong', {}, lang() === 0 ? region.label[0] : region.label[1]));
    text.append(el('small', {}, `${t('mapRegionFound')} ${region.found} / ${region.total}`));
    text.append(el('progress', { max: region.total, value: region.found }));
    card.append(flags, text);
    card.addEventListener('click', () => {
      Audio.ui();
      show('map-region', region.id);
    });
    list.append(card);
  }
}

function renderMapRegion(id) {
  const regions = Progress.worldRegions(save);
  const region = regions.find((r) => r.id === id);
  if (!region) return show('map');
  header(lang() === 0 ? region.label[0] : region.label[1], 'map', t('worldMap'));
  app.append(el('p', { class: 'muted note' },
    `${t('mapRegionFound')} ${region.found} / ${region.total}`));
  const found = new Set(Progress.discoveredSpecies(save));
  const grid = el('div', { class: 'book-grid' });
  app.append(grid);
  const pending = [];
  for (const sp of region.species) {
    const known = save.pro || found.has(sp.id);
    const item = el('button', { type: 'button', class: `book-item${known ? '' : ' locked'}` });
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    item.append(canvas, el('strong', {}, known ? speciesName(sp) : '？？？'));
    const meta = el('small', {});
    meta.append(flagChip(sp.flag), ' ', known ? (lang() === 0 ? sp.origin[0] : sp.origin[1]) : '');
    item.append(meta);
    item.addEventListener('click', () => {
      Audio.ui();
      show('book-cat', sp.id);
    });
    grid.append(item);
    pending.push([canvas, sp, !known]);
  }
  requestAnimationFrame(() => {
    for (const [canvas, sp, locked] of pending) {
      drawSprite(canvas, { image: sp.sprite, imagePalette: sp.spritePalette }, { locked, padding: 4 });
    }
  });
}

/* ------------------------------------------------------------- challenge */
function renderChallenge() {
  header(t('challengeTitle'), 'home');
  const groups = Progress.challengeGroups(save);
  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('challengeBig')),
    el('span', {}, `${groups.big.filter((b) => b.done).length} / ${groups.big.length}`)));
  const grid = el('div', { class: 'grid two' });
  app.append(grid);
  const pending = [];
  for (const { stage: st, done, breed } of groups.big) {
    const locked = st.pro && !save.pro;
    const card = el('button', { type: 'button', class: `card${locked ? ' locked' : ''}` });
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    card.append(canvas, el('strong', {}, breedName(breed)));
    card.append(el('small', {}, `${st.w}×${st.h} · ${st.solution.length} ${t('piecesCount')}`));
    if (locked) card.append(el('span', { class: 'badge' }, 'PRO'));
    if (done) card.append(el('span', { class: 'check' }, '✓'));
    card.addEventListener('click', () => {
      Audio.ui();
      if (locked) return show('pro', { from: 'challenge', species: st.species });
      startStage(st);
    });
    grid.append(card);
    pending.push([canvas, st, locked]);
  }
  requestAnimationFrame(() => {
    for (const [canvas, st, locked] of pending) drawSprite(canvas, st, { locked, padding: 4 });
  });

  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('challengeBoards')),
    el('span', {}, `${groups.boards.filter((b) => b.done).length} / ${groups.boards.length}`)));
  const boards = el('div', { class: 'list' });
  app.append(boards);
  for (const { stage: st, done, solutions } of groups.boards) {
    const breed = st.species ? breedOf.get(st.species) : null;
    const btn = el('button', { type: 'button' });
    btn.append(el('span', {}, el('strong', {}, st.catBoard ? `${breedName(breed)} · ${t('catBoardLabel')}` : st.challenge)));
    btn.append(el('small', { class: 'muted' }, `${t('solutionsFound')} ${solutions}${done ? ' ✓' : ''}`));
    btn.addEventListener('click', () => {
      Audio.ui();
      if (st.pro && !save.pro) return show('pro', { from: 'pent', stage: st.id });
      startStage(st);
    });
    boards.append(btn);
  }

  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('challengeAll'))));
  const sheet = el('div', { class: 'sheet' });
  for (const row of groups.breeds) {
    const line = el('div', { class: 'row' });
    line.append(el('span', {}, breedName(row.breed)));
    line.append(el('span', { class: 'muted' }, `${row.done} / ${row.total}${row.done === row.total ? ' ✓' : ''}`));
    sheet.append(line);
  }
  app.append(sheet);
}

/* ---------------------------------------------------------- achievements */
function renderAchievements() {
  header(t('achievementsTitle'), 'home');
  const list = Progress.achievements(save);
  const count = list.filter((a) => a.done).length;
  const stat = el('div', { class: 'stat' });
  stat.append(el('strong', {}, `${t('achievementsEarned')} ${count} / ${list.length}`));
  stat.append(el('progress', { max: list.length, value: count }));
  app.append(stat);
  const grid = el('div', { class: 'badge-grid' });
  app.append(grid);
  for (const badge of list) {
    const card = el('div', { class: `badge-card${badge.done ? ' done' : ''}` });
    card.append(el('span', { class: 'badge-icon', 'aria-hidden': 'true' }, badge.icon));
    card.append(el('strong', {}, t(badge.key)));
    card.append(el('small', {}, t(`${badge.key}Desc`)));
    grid.append(card);
  }
}

/* ----------------------------------------------------------- pentomino */
function boardCard(st, list) {
  const locked = st.pro && !save.pro;
  const count = save.solutions[st.id]?.length || 0;
  const btn = el('button', { type: 'button', class: `card board-card${locked ? ' locked' : ''}` });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  btn.append(canvas);
  const breed = st.species ? breedOf.get(st.species) : null;
  btn.append(el('strong', {}, st.catBoard
    ? `${breedName(breed)} · ${t('catBoardLabel')}`
    : st.challenge));
  const extra = count > 0 ? ` · ✓ ${count}` : '';
  btn.append(el('small', {}, `${st.w}×${st.h} · 12 ${t('piecesCount')}${extra}`));
  if (locked) btn.append(el('span', { class: 'badge' }, 'PRO'));
  if (save.clears[st.id]) btn.append(el('span', { class: 'check' }, '✓'));
  btn.addEventListener('click', () => {
    Audio.ui();
    if (locked) return show('pro', { from: 'pent', stage: st.id });
    startStage(st);
  });
  list.append(btn);
  requestAnimationFrame(() => {
    if (st.image) drawSprite(canvas, st, { padding: 4, locked });
    else drawBoardSprite(canvas, st, { locked, padding: 6 });
  });
  return btn;
}

function renderPent() {
  header(t('pentTitle'), 'home');
  app.append(el('p', { class: 'muted note' }, t('pentDesc')));
  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('pentRect')),
    el('span', {}, `${PENT_STAGES.filter((b) => save.clears[b.id]).length} / ${PENT_STAGES.length}`)));
  const rects = el('div', { class: 'grid two' });
  app.append(rects);
  for (const st of PENT_STAGES) boardCard(st, rects);

  app.append(el('div', { class: 'section-head' }, el('h2', {}, t('pentCat')),
    el('span', {}, `${CAT_BOARDS.filter((b) => save.clears[b.id]).length} / ${CAT_BOARDS.length}`)));
  app.append(el('p', { class: 'muted note' }, t('pentCatHint')));
  const cats = el('div', { class: 'grid two' });
  app.append(cats);
  for (const st of CAT_BOARDS) boardCard(st, cats);

  const comeback = el('button', { type: 'button', class: 'btn soft wide' }, t('playTitle'));
  comeback.addEventListener('click', () => show('play'));
  app.append(comeback);
}

/* --------------------------------------------------------------- daily */
function renderDaily() {
  header(t('dailyPuzzle'), 'home');
  const daily = Progress.dailyStage(save);
  const st = daily.stage;
  const sheet = el('div', { class: 'detail' });
  const art = el('div', { class: 'art' });
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  art.append(canvas);
  sheet.append(art);
  const breed = breedOf.get(st.species);
  sheet.append(el('h2', {}, `${breedName(breed)} · ${poseName(st.pose)}`));
  sheet.append(el('p', { class: 'sub' }, `${daily.key} · ${st.solution.length} ${t('piecesCount')}`));
  requestAnimationFrame(() => drawSprite(canvas, st, { padding: 4 }));
  const go = el('button', { type: 'button', class: 'btn coral', style: 'width:100%;margin-top:8px' }, daily.done ? t('replay') : t('dailyPlay'));
  go.addEventListener('click', () => startStage(st));
  sheet.append(go);
  app.append(sheet);
}

/* ---------------------------------------------------------------- quiz */
function renderQuiz() {
  header(t('quizTitle'), 'home');
  const q = Progress.quizQuestion(save, quizIndex, lang());
  const card = el('div', { class: 'quiz-card' });
  const prompt = el('h2', {}, t(q.question));
  card.append(prompt);
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  card.append(canvas);
  const sp = q.species;
  requestAnimationFrame(() => drawSprite(canvas, { image: sp.sprite, imagePalette: sp.spritePalette }, { locked: q.silhouette, padding: 4 }));
  if (q.variant !== 'quizName' && q.variant !== 'quizSilhouette') card.append(el('p', { class: 'muted' }, speciesName(sp)));
  const options = el('div', { class: 'quiz-options' });
  card.append(options);
  for (const option of q.options) {
    const btn = el('button', { type: 'button' }, option);
    btn.addEventListener('click', () => {
      for (const child of options.children) {
        child.disabled = true;
        if (child.textContent === q.correct) child.classList.add('correct');
        else if (child === btn) child.classList.add('wrong');
      }
      save.quiz.answered += 1;
      if (option === q.correct) {
        save.quiz.correct += 1;
        Audio.register(1.2);
      } else Audio.error();
      persist();
      const answer = el('div', { class: 'answer' });
      answer.append(el('strong', {}, option === q.correct ? t('correctAnswer') : `${t('answerIs')}${q.correct}」`));
      answer.append(el('span', {}, q.fact));
      const next = el('button', { type: 'button', class: 'btn soft' }, t('next') || 'Next');
      next.addEventListener('click', () => {
        quizIndex += 1;
        renderQuiz();
      });
      answer.append(next);
      card.append(answer);
      next.focus();
    });
    options.append(btn);
  }
  app.append(card);
  const score = el('p', { class: 'muted', style: 'margin-top:10px;font-size:.8rem;font-weight:700' },
    `${L('こたえた', 'Answered')} ${save.quiz.answered} · ${L('せいかい', 'correct')} ${save.quiz.correct}`);
  app.append(score);
}

/* ------------------------------------------------------------ settings */
function renderSettings() {
  header(t('settingsTitle'), 'home');
  const sheet = el('div', { class: 'sheet' });
  const langRow = el('label', {}, t('language'));
  const select = el('select', {});
  LANGUAGE_NAMES.forEach((name, i) => select.append(el('option', { value: String(i) }, name)));
  select.value = String(save.settings.lang);
  select.addEventListener('change', () => {
    save.settings.lang = Number(select.value);
    persist();
    settingsStyle();
    show('settings');
  });
  langRow.append(select);
  sheet.append(langRow);

  const sizeRow = el('div', { class: 'row' }, t('textSize'));
  const seg = el('div', { class: 'seg' });
  [[0, 'standard'], [1, 'large'], [2, 'xlarge']].forEach(([i, key]) => {
    const btn = el('button', { type: 'button', 'aria-pressed': String(save.settings.size === i) }, t(key));
    btn.addEventListener('click', () => {
      save.settings.size = i;
      persist();
      settingsStyle();
      show('settings');
    });
    seg.append(btn);
  });
  sizeRow.append(seg);
  sheet.append(sizeRow);

  for (const [key, label] of [['bgm', 'BGM'], ['sfx', t('sfx')], ['vibration', t('vibration')], ['motion', t('reduceMotion')]]) {
    const row = el('label', {});
    const box = el('input', { type: 'checkbox' });
    box.checked = Boolean(save.settings[key]);
    box.addEventListener('change', () => {
      save.settings[key] = box.checked;
      persist();
      settingsStyle();
    });
    row.append(label, box);
    sheet.append(row);
  }
  app.append(sheet);

  const links = el('div', { class: 'sheet' });
  const items = [
    ['rules', t('rules')],
    ['privacy', t('privacy')],
    ['pro', t('pro')],
  ];
  for (const [id, label] of items) {
    const row = el('button', { type: 'button', class: 'row' }, el('span', {}, label), el('span', {}, '›'));
    row.style.cssText = 'width:100%;background:none;border-bottom:1px solid #f2e7d5;border-radius:0';
    row.addEventListener('click', () => show(id));
    links.append(row);
  }
  const restore = el('button', { type: 'button', class: 'row' }, el('span', {}, t('restore')), el('span', {}, '›'));
  restore.style.cssText = 'width:100%;background:none;border-bottom:1px solid #f2e7d5;border-radius:0';
  restore.addEventListener('click', async () => {
    const result = await IAP.restore(lang());
    if (result.entitled) {
      save.pro = true;
      persist();
      toast(t('proBought'));
      show('settings');
    } else toast(t('purchaseFailed') || t('restore'));
  });
  links.append(restore);
  app.append(links);

  const danger = el('div', { class: 'sheet' });
  const reset = el('button', { type: 'button', class: 'row danger' }, el('span', {}, t('resetProgress')), el('span', {}, '›'));
  reset.style.cssText = 'width:100%;background:none;border-radius:0';
  reset.addEventListener('click', () => {
    if (!window.confirm(t('confirmReset'))) return;
    save = JSON.parse(JSON.stringify(Store.DEFAULTS));
    Store.clear();
    persist();
    settingsStyle();
    toast(t('resetDone'));
    show('home');
  });
  danger.append(reset);
  app.append(danger);

  renderTransfer(app);
  app.append(el('p', { class: 'fineprint' }, `${t('version') || 'Version'} ${CONFIG.version} (${CONFIG.build}) · ${CONFIG.bundleId}`));
}

function renderTransfer(parent) {
  const panel = el('details', { class: 'sheet' });
  panel.append(el('summary', {}, t('transferTitle')));
  const area = el('textarea', { rows: '4', 'aria-label': t('transferTitle') });
  area.style.cssText = 'width:100%;margin:10px 0;font:inherit;border-radius:10px;border:1px solid var(--line);padding:8px';
  panel.append(area);
  panel.append(button(t('exportData'), () => {
    area.value = JSON.stringify(save);
    area.select();
  }, panel, 'btn soft'));
  panel.append(button(t('importData'), () => {
    try {
      const data = JSON.parse(area.value);
      if (!data || typeof data !== 'object') throw new Error('bad');
      save = { ...save, ...data, settings: { ...save.settings, ...(data.settings || {}) } };
      persist();
      settingsStyle();
      toast(t('imported'));
      show('settings');
    } catch {
      toast(t('importFailed'));
    }
  }, panel, 'btn soft'));
  parent.append(panel);
}

/* ----------------------------------------------------------------- pro */
function renderPro(arg) {
  header(t('pro'), arg?.from || 'home');
  const card = el('div', { class: 'pro-card' });
  card.append(el('div', { class: 'pro-crown' }, '👑'));
  card.append(el('h2', {}, t('proTitle')));
  card.append(el('p', {}, t('proTaglineCats')));
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  card.append(canvas);
  const list = el('ul', { class: 'benefits' });
  for (const key of Progress.proBenefits()) list.append(el('li', {}, t(key)));
  card.append(list);
  if (save.pro) {
    card.append(el('p', { style: 'font-weight:900' }, t('proBought')));
  } else {
    const price = IAP.priceFor(LANGUAGES[lang()]);
    const buy = el('button', { type: 'button', class: 'btn primary big' }, `${t('buy') || 'Buy'}${lang() === 0 ? '' : ' · ' + price}`);
    buy.addEventListener('click', async () => {
      Audio.ui();
      const result = await IAP.purchase();
      if (result.status === 'success') {
        save.pro = true;
        persist();
        Audio.fanfare();
        toast(t('proBought'));
        show('pro', arg);
      } else if (result.status === 'cancelled') toast(t('cancelled') || 'Cancelled');
      else toast(t('purchaseFailed') || 'Purchase failed');
    });
    card.append(buy);
    const restore = el('button', { type: 'button', class: 'btn ghost' }, t('restorePurchase'));
    restore.addEventListener('click', async () => {
      const result = await IAP.restore(lang());
      if (result.entitled) {
        save.pro = true;
        persist();
        toast(t('proBought'));
        show('pro', arg);
      } else toast(t('restorePurchase'));
    });
    card.append(restore);
  }
  const note = el('p', { class: 'fineprint', style: 'margin-top:10px' }, t('freeTierCats'));
  card.append(note);
  app.append(card);
  requestAnimationFrame(() => drawSprite(canvas, STAGES.find((s) => s.id === 'maine_coon-0') || STAGES[0], { padding: 4 }));
}

function renderRules() {
  header(t('rulesTitle') || t('rules'), 'settings', t('settingsTitle'));
  const sheet = el('div', { class: 'sheet' });
  for (const key of ['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6']) {
    const row = el('div', { class: 'row' }, el('span', {}, t(key)));
    row.style.cssText = 'display:block;padding:10px 0;font-weight:700;font-size:.88rem;line-height:1.5';
    sheet.append(row);
  }
  app.append(sheet);
}

function renderPrivacy() {
  header(t('privacy'), 'settings', t('settingsTitle'));
  const sheet = el('div', { class: 'detail' });
  sheet.append(el('p', { style: 'font-size:.9rem;line-height:1.65' }, t('privacyBody')));
  sheet.append(el('p', { style: 'margin-top:10px;font-weight:800' }, CONFIG.contact));
  sheet.append(el('p', { class: 'fineprint' }, CONFIG.repo));
  app.append(sheet);
}

/* ---------------------------------------------------------------- boot */
function boot() {
  settingsStyle();
  renderNav();
  show('home');
  const opening = $('#opening');
  const close = () => opening.classList.add('gone');
  $('#opening-skip').addEventListener('click', close);
  setTimeout(close, CONFIG.openingMs);
  $('#brand').addEventListener('click', () => show('home'));
  $('#top-settings').addEventListener('click', () => show('settings'));
  $('#top-pro').addEventListener('click', () => show('pro'));
  document.addEventListener('pointerdown', startAudio, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Audio.pauseAll();
    else Audio.resumeAll();
  });
  window.addEventListener('error', (event) => {
    console.error('buzz-puzzle error', event.message);
  });
}

/* A tiny hook for the Playwright run (?e2e): it uses the same code paths as
   a tap, so the review screens are produced by the real game. */
if (new URLSearchParams(location.search).has('e2e')) {
  window.__e2e = {
    state: () => ({
      page,
      stage: stage?.id || null,
      placed: game ? game.pieces.filter((p) => p.at).length : 0,
      total: game ? game.pieces.length : 0,
      done: Boolean(game?.done),
      pieces: game ? game.pieces.map((p) => ({ label: p.label, cells: p.cells, at: p.at })) : [],
      solution: stage ? stage.solution : null,
      clears: Object.keys(save.clears).length,
      pro: save.pro,
    }),
    solve: () => {
      if (!game || game.done) return false;
      let first = false;
      game.pieces.forEach((piece, index) => {
        if (piece.at) return;
        const pts = stage.solution[index][1];
        const at = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))];
        Game.applySolution(piece, stage, index);
        const result = Game.place(game, index, at, save);
        if (result.first) first = true;
      });
      if (game.done) finishStage(first);
      return game.done;
    },
    solveStage: (id) => {
      const target = STAGES.find((s) => s.id === id);
      if (!target) return false;
      startStage(target);
      return true;
    },
    clearStage: (id) => {
      const target = STAGES.find((s) => s.id === id);
      if (!target) return false;
      save.clears[id] = { moves: target.solution.length, time: 60, at: '2026-11-28' };
      save.boards[id] && delete save.boards[id];
      persist();
      return true;
    },
    open: (pageName, arg) => { show(pageName, arg); return true; },
    select: (i) => { selectPiece(i); return true; },
    target: (i) => {
      if (!stage) return null;
      const points = stage.solution[i][1];
      return [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))];
    },
    placeSelected: (at) => { attemptPlace(game.selected, at); return true; },
    placeSome: (count) => {
      if (!game) return false;
      let placed = 0;
      game.pieces.forEach((piece, index) => {
        if (placed >= count || piece.at) return;
        const pts = stage.solution[index][1];
        const at = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))];
        Game.applySolution(piece, stage, index);
        if (Game.place(game, index, at, save).ok) placed += 1;
      });
      saveBoard();
      refresh();
      return placed;
    },
  };
}

boot();

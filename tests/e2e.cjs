/**
 * Playwright walkthrough of the real game.
 *
 *   node tools/serve.mjs 8080 &
 *   node tests/e2e.cjs
 *
 * Writes the review screenshots to downloads/buzz-puzzle-final-*.png and fails
 * on any console error.
 */
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const OUT = path.resolve(__dirname, '..', '..', '..', 'downloads');
const shots = (name) => path.join(OUT, `buzz-puzzle-final-${name}.png`);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
  const assert = (condition, message) => {
    if (!condition) throw new Error('ASSERT: ' + message);
  };
  const geomOf = () => page.evaluate(() => {
    const game = window.__game;
    const rect = document.getElementById('board').getBoundingClientRect();
    return { cell: game.geom.cell, x0: game.geom.x0, y0: game.geom.y0, rx: rect.x, ry: rect.y };
  });

  await page.goto(BASE + '/?e2e', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#opening-skip');
  await page.waitForTimeout(400);

  // ---------------------------------------------------------------- home
  assert(await page.locator('.hero h1').isVisible(), 'home hero');
  assert((await page.locator('.hero-actions .btn').count()) === 3, 'hero has continue, practice and share');
  assert((await page.locator('.tile').count()) === 11, 'eleven tiles');
  assert((await page.locator('nav button').count()) === 4, 'four tabs');
  await page.screenshot({ path: shots('home') });

  // ------------------------------------------------------------ practice
  await page.locator('.hero-actions .btn').nth(1).click();
  await page.waitForTimeout(500);
  assert((await page.evaluate(() => window.__e2e.state().page)) === 'game', 'practice opens a board');
  const practiceGuide = await page.locator('#guide').innerText();
  assert(/ピース|Hold a piece|拼块|조각|pièce|Teil/i.test(practiceGuide), 'practice guide: ' + practiceGuide);
  const practicePieces = await page.evaluate(() => window.__game.pieces.length);
  assert(practicePieces === 4, 'the practice board is four pieces: ' + practicePieces);
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1200);
  const practiceTitle = await page.locator('#celebrate h2').innerText();
  assert(/練習完了|Practice complete/.test(practiceTitle), 'practice dialog: ' + practiceTitle);
  await page.screenshot({ path: shots('practice') });
  await page.locator('#celebrate .btn').first().click();
  await page.waitForTimeout(400);
  assert((await page.evaluate(() => window.__e2e.state().page)) === 'play', 'practice leads to the cat list');
  await page.evaluate(() => window.__e2e.open('home'));
  await page.waitForTimeout(300);

  // ---------------------------------------------------------------- play
  await page.locator('.tile').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.card').count()) >= 14, 'breed cards');
  await page.locator('.card').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.list button').count()) === 5, 'five poses');
  await page.screenshot({ path: shots('poses') });
  await page.locator('.list button').nth(3).click();
  await page.waitForTimeout(600);
  assert((await page.locator('.piece').count()) >= 10, 'tray pieces');
  const curve = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('buzzpuzzle.v2') || '{}');
    return { stage: window.__game.stage.id, pieces: window.__game.pieces.length, save: Boolean(save) };
  });
  assert(curve.pieces >= 8, 'a mid-curve board has a real tray: ' + curve.pieces);

  // zoom buttons and a pan while zoomed
  await page.locator('.zoom button').nth(1).click();
  await page.locator('.zoom button').nth(1).click();
  await page.waitForTimeout(200);
  let zoom = await page.evaluate(() => window.__game.zoom);
  assert(zoom > 1.5, 'zoom in works: ' + zoom);
  const boardBox = await page.locator('#board').boundingBox();
  // pan from the empty paper at the left edge of the board
  await page.mouse.move(boardBox.x + 6, boardBox.y + boardBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(boardBox.x + 56, boardBox.y + boardBox.height / 2 + 18, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(120);
  const pan = await page.evaluate(() => window.__game.pan);
  assert(Math.abs(pan[0]) + Math.abs(pan[1]) > 2, 'pan while zoomed');
  await page.locator('.zoom button').nth(2).click();
  await page.waitForTimeout(150);
  zoom = await page.evaluate(() => window.__game.zoom);
  assert(zoom === 1, 'reset view');

  // a real tap placement, guided by the hint
  await page.click('#hint');
  await page.waitForTimeout(300);
  let target = await page.evaluate(() => {
    const s = window.__e2e.state();
    const index = s.pieces.findIndex((p) => !p.at);
    return { index, at: window.__e2e.target(index) };
  });
  let geom = await geomOf();
  await page.mouse.click(
    geom.rx + geom.x0 + (target.at[0] + 0.5) * geom.cell,
    geom.ry + geom.y0 + (target.at[1] + 0.5) * geom.cell,
  );
  await page.waitForTimeout(350);
  let state = await page.evaluate(() => window.__e2e.state());
  assert(state.placed >= 1, 'tap placement placed a piece');

  // a real tray drag with the ghost
  const tileBox = await page.locator('.piece').first().boundingBox();
  await page.mouse.move(tileBox.x + tileBox.width / 2, tileBox.y + tileBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(tileBox.x + 40, tileBox.y - 120, { steps: 8 });
  await page.mouse.move(geom.rx + geom.x0 + geom.cell * 6, geom.ry + geom.y0 + geom.cell * 5, { steps: 12 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__e2e.placeSome(7));
  await page.waitForTimeout(300);
  await page.locator('.piece').nth(2).click();
  await page.waitForTimeout(2400);
  await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; });
  await page.screenshot({ path: shots('play') });

  // rotate / flip / undo still respond
  await page.locator('.piece').nth(1).click();
  await page.click('#rotate');
  await page.click('#flip-x');
  await page.click('#undo');
  await page.waitForTimeout(200);

  assert(errors.length === 0, 'no errors while dragging: ' + errors.join(' | '));

  // ------------------------------------------------------------- finish
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1300);
  assert(await page.locator('#celebrate').isVisible(), 'celebrate dialog');
  await page.screenshot({ path: shots('finish') });
  await page.locator('#celebrate .row .btn').first().click();
  await page.waitForTimeout(300);

  // --------------------------------------------------------------- park
  await page.evaluate(() => {
    ['mike-0', 'mike-1', 'mike-2', 'mike-3', 'mike-8', 'chatora-0', 'kuro-0', 'shiro-0', 'hachiware-0'].forEach((id) => window.__e2e.clearStage(id));
    window.__e2e.open('park');
  });
  await page.waitForTimeout(700);
  assert((await page.locator('.park-cat').count()) >= 4, 'park cats');
  await page.locator('.park-cat').first().click();
  await page.waitForTimeout(300);
  const interaction = await page.locator('.interaction').innerText();
  assert(interaction.includes('ミケ'), 'park tap response: ' + interaction);
  // name a cat and mark it as a favorite through the park controls
  await page.evaluate(() => document.querySelectorAll('details.sheet').forEach((d) => { d.open = true; }));
  await page.waitForTimeout(200);
  const nameInput = page.locator('.pet-controls input[type="text"]').first();
  await nameInput.click();
  await nameInput.fill('モチ');
  await nameInput.press('Tab');
  await page.waitForTimeout(250);
  await page.locator('.pet-controls .secondary').first().click();
  await page.waitForTimeout(250);
  assert((await page.locator('.park-cat').first().innerText()).includes('モチ'), 'park name saved');
  assert((await page.locator('.park-cat').first().innerText()).includes('★'), 'favorite star saved');
  await page.locator('.park-bar .secondary').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.park-cat').count()) === 1, 'favorites filter');
  await page.locator('.park-bar .secondary').first().click();
  await page.waitForTimeout(300);
  const decorSelect = page.locator('details.sheet').last().locator('select').first();
  assert(await decorSelect.isEnabled(), 'the first decoration is unlocked');
  await decorSelect.selectOption('left');
  await page.waitForTimeout(300);
  assert((await page.locator('.park-scenery span').count()) >= 1, 'decoration placed');
  await page.screenshot({ path: shots('park') });
  await page.evaluate(() => window.__e2e.open('collection'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots('collection') });

  // --------------------------------------------------------------- book
  await page.evaluate(() => window.__e2e.open('book'));
  await page.waitForTimeout(700);
  assert((await page.locator('.book-item').count()) === 24, 'the book opens with 24 of the 130 entries');
  assert((await page.locator('.portrait-pages span').last().innerText()) === '1 / 6', 'the book is paged 1 / 6');
  await page.screenshot({ path: shots('book') });
  await page.evaluate(() => window.__e2e.open('book-cat', 'tiger'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots('book-cat') });

  // ---------------------------------------------------------- world map
  await page.evaluate(() => window.__e2e.open('map'));
  await page.waitForTimeout(400);
  const regions = await page.locator('.map-card').count();
  assert(regions >= 8, 'map regions: ' + regions);
  const painted = await page.evaluate(() => {
    const canvas = document.querySelector('canvas.map-art');
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] !== 217 || data[i + 1] !== 238) ink += 1;
    return ink;
  });
  assert(painted > 20000, 'the world map is painted: ' + painted);
  await page.screenshot({ path: shots('map') });
  await page.locator('.map-card').first().click();
  await page.waitForTimeout(400);
  assert((await page.locator('.book-item').count()) > 3, 'region species');

  // ------------------------------------------------- challenge/achievements
  await page.evaluate(() => window.__e2e.open('challenge'));
  await page.waitForTimeout(500);
  assert((await page.locator('.card').count()) >= 12, 'big cat challenge cards');
  assert((await page.locator('.list button').count()) >= 14, 'no-hint stages');
  await page.screenshot({ path: shots('challenge') });
  await page.evaluate(() => window.__e2e.open('achievements'));
  await page.waitForTimeout(300);
  assert((await page.locator('.badge-card').count()) >= 10, 'badges');
  await page.screenshot({ path: shots('achievements') });

  // ---------------------------------------------------------- pentomino
  // every pure board is PRO now: unlock it the same way the STORE does
  await page.evaluate(() => window.__e2e.setPro(true));
  await page.evaluate(() => window.__e2e.open('pent'));
  await page.waitForTimeout(600);
  assert((await page.locator('.board-card').count()) === 15, 'three rectangles + twelve cats');
  await page.screenshot({ path: shots('pent') });
  await page.locator('.card').first().click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1200);
  const solvedPent = await page.evaluate(() => JSON.parse(localStorage.getItem('buzzpuzzle.v2')).solutions['pent-10x6'].length);
  assert(solvedPent === 1, 'pentomino solution recorded');
  await page.locator('#celebrate .row .btn').first().click();
  await page.waitForTimeout(300);

  // a cat-shaped board
  await page.evaluate(() => window.__e2e.open('pent'));
  await page.waitForTimeout(500);
  await page.locator('.board-card').nth(4).click();
  await page.waitForTimeout(500);
  const catBoardTitle = await page.locator('.stage-head h1').innerText();
  assert(/猫型|Cat shape|Silueta|Silhouette|Katzenform|Sagoma|รูปแมว|Bentuk/.test(catBoardTitle), 'cat board title: ' + catBoardTitle);
  await page.screenshot({ path: shots('pent-cat') });
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1200);
  assert(await page.locator('#celebrate').isVisible(), 'cat board celebrate');
  await page.screenshot({ path: shots('pent-cat-finish') });
  await page.locator('#celebrate .row .btn').first().click();

  // --------------------------------------------------------------- quiz
  await page.evaluate(() => window.__e2e.open('quiz'));
  await page.waitForTimeout(400);
  assert((await page.locator('.quiz-tiers button').count()) === 2, 'two quiz tiers');
  await page.locator('.quiz-tiers button').nth(1).click();
  await page.waitForTimeout(300);
  await page.locator('.quiz-options button').first().click();
  await page.waitForTimeout(300);
  assert(await page.locator('.answer').isVisible(), 'quiz answer shown');
  await page.screenshot({ path: shots('quiz') });

  // ----------------------------------------------------------- settings
  await page.evaluate(() => window.__e2e.open('settings'));
  await page.waitForTimeout(200);
  await page.selectOption('.sheet select', { index: 1 });
  await page.waitForTimeout(300);
  const englishNav = await page.locator('nav button').first().innerText();
  assert(/Play/i.test(englishNav), 'language switches to English: ' + englishNav);
  await page.selectOption('.sheet select', { index: 0 });
  await page.waitForTimeout(300);

  assert(errors.length === 0, 'console errors: ' + errors.join(' | '));
  console.log('E2E PASS — home, practice, play (tap+drag+zoom), finish, park, book, map, challenge, achievements, pentomino, quiz, settings');
  console.log('screenshots:', ['home', 'play', 'finish', 'park', 'book', 'map', 'challenge', 'achievements', 'pent'].map((n) => shots(n)).join(' '));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

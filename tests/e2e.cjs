/**
 * Playwright walkthrough of the real game.
 *
 *   node tools/serve.mjs 8080 &
 *   node tests/e2e.cjs
 *
 * Writes the review screenshots to downloads/buzz-puzzle-v3-*.png and fails
 * on any console error.
 */
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const OUT = path.resolve(__dirname, '..', '..', '..', 'downloads');
const shots = (name) => path.join(OUT, `buzz-puzzle-v3-${name}.png`);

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
  assert((await page.locator('.hero-actions .btn').count()) === 2, 'hero has continue and practice');
  assert((await page.locator('.tile').count()) === 11, 'eleven tiles');
  assert((await page.locator('nav button').count()) === 4, 'four tabs');
  await page.screenshot({ path: shots('home') });

  // ------------------------------------------------------------ practice
  await page.locator('.hero-actions .btn').nth(1).click();
  await page.waitForTimeout(500);
  assert((await page.evaluate(() => window.__e2e.state().page)) === 'game', 'practice opens a board');
  const practiceGuide = await page.locator('#guide').innerText();
  assert(/ドラッグ|Drag|또는|glisse|Ziehe/i.test(practiceGuide), 'practice guide: ' + practiceGuide);
  await page.evaluate(() => window.__e2e.open('home'));
  await page.waitForTimeout(200);

  // ---------------------------------------------------------------- play
  await page.locator('.tile').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.card').count()) >= 14, 'breed cards');
  await page.locator('.card').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.list button').count()) === 8, 'eight poses');
  await page.screenshot({ path: shots('poses') });
  await page.locator('.list button').nth(1).click();
  await page.waitForTimeout(600);
  assert((await page.locator('.piece').count()) >= 10, 'tray pieces');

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
  await page.waitForTimeout(200);
  await page.screenshot({ path: shots('play') });

  // rotate / flip / undo still respond
  await page.locator('.piece').nth(1).click();
  await page.click('#rotate');
  await page.click('#flip-x');
  await page.click('#undo');
  await page.waitForTimeout(200);

  // zoom buttons and a pan while zoomed
  await page.locator('.zoom button').nth(1).click();
  await page.locator('.zoom button').nth(1).click();
  await page.waitForTimeout(200);
  let zoom = await page.evaluate(() => window.__game.zoom);
  assert(zoom > 1.5, 'zoom in works: ' + zoom);
  const boardBox = await page.locator('#board').boundingBox();
  await page.mouse.move(boardBox.x + boardBox.width - 24, boardBox.y + boardBox.height - 24);
  await page.mouse.down();
  await page.mouse.move(boardBox.x + boardBox.width - 74, boardBox.y + boardBox.height - 64, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(120);
  const pan = await page.evaluate(() => window.__game.pan);
  assert(Math.abs(pan[0]) + Math.abs(pan[1]) > 2, 'pan while zoomed');
  await page.locator('.zoom button').nth(2).click();
  await page.waitForTimeout(150);
  zoom = await page.evaluate(() => window.__game.zoom);
  assert(zoom === 1, 'reset view');
  assert(errors.length === 0, 'no errors while dragging: ' + errors.join(' | '));

  // ------------------------------------------------------------- finish
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1300);
  assert(await page.locator('#celebrate').isVisible(), 'celebrate dialog');
  await page.screenshot({ path: shots('finish') });
  await page.locator('#celebrate .btn').last().click();
  await page.waitForTimeout(300);

  // --------------------------------------------------------------- park
  await page.evaluate(() => {
    ['mike-1', 'mike-2', 'mike-3', 'chatora-0', 'kuro-0', 'shiro-0'].forEach((id) => window.__e2e.clearStage(id));
    window.__e2e.open('park');
  });
  await page.waitForTimeout(600);
  assert((await page.locator('.park-cat').count()) >= 3, 'park cats');
  await page.locator('.park-cat').first().click();
  await page.waitForTimeout(250);
  const interaction = await page.locator('.interaction').innerText();
  assert(interaction.includes('ミケ'), 'park tap response');
  await page.screenshot({ path: shots('park') });

  // --------------------------------------------------------------- book
  await page.evaluate(() => window.__e2e.open('book'));
  await page.waitForTimeout(700);
  assert((await page.locator('.book-item').count()) === 130, '130 book entries');
  await page.screenshot({ path: shots('book') });
  await page.evaluate(() => window.__e2e.open('book-cat', 'tiger'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: shots('book-cat') });

  // ---------------------------------------------------------- world map
  await page.evaluate(() => window.__e2e.open('map'));
  await page.waitForTimeout(400);
  const regions = await page.locator('.map-card').count();
  assert(regions >= 8, 'map regions: ' + regions);
  await page.screenshot({ path: shots('map') });
  await page.locator('.map-card').first().click();
  await page.waitForTimeout(400);
  assert((await page.locator('.book-item').count()) > 3, 'region species');

  // ------------------------------------------------- challenge/achievements
  await page.evaluate(() => window.__e2e.open('challenge'));
  await page.waitForTimeout(500);
  assert((await page.locator('.card').count()) >= 12, 'big cat challenge cards');
  await page.screenshot({ path: shots('challenge') });
  await page.evaluate(() => window.__e2e.open('achievements'));
  await page.waitForTimeout(300);
  assert((await page.locator('.badge-card').count()) >= 10, 'badges');
  await page.screenshot({ path: shots('achievements') });

  // ---------------------------------------------------------- pentomino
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
  await page.locator('#celebrate .btn').last().click();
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
  await page.locator('#celebrate .btn').last().click();

  // --------------------------------------------------------------- quiz
  await page.evaluate(() => window.__e2e.open('quiz'));
  await page.waitForTimeout(400);
  await page.locator('.quiz-options button').first().click();
  await page.waitForTimeout(300);
  assert(await page.locator('.answer').isVisible(), 'quiz answer shown');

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

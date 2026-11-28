/**
 * Playwright walkthrough of the real game.
 *
 *   python3 -m http.server 8080 &   (from the project root)
 *   node tests/e2e.cjs
 *
 * Writes the review screenshots to downloads/buzz-puzzle-v2-*.png and fails
 * on any console error.
 */
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const OUT = path.resolve(__dirname, '..', '..', '..', 'downloads');
const shots = (name) => path.join(OUT, `buzz-puzzle-v2-${name}.png`);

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

  await page.goto(BASE + '/?e2e', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#opening-skip');
  await page.waitForTimeout(400);

  // ---------------------------------------------------------------- home
  assert(await page.locator('.hero h1').isVisible(), 'home hero');
  assert((await page.locator('.tile').count()) === 8, 'eight tiles');
  assert((await page.locator('nav button').count()) === 4, 'four tabs');
  await page.screenshot({ path: shots('home') });

  // ---------------------------------------------------------------- play
  await page.locator('.tile').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.card').count()) >= 14, 'breed cards');
  await page.locator('.card').first().click();
  await page.waitForTimeout(300);
  assert((await page.locator('.list button').count()) === 5, 'five poses');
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
  let geom = await page.evaluate(() => {
    const game = window.__game;
    const rect = document.getElementById('board').getBoundingClientRect();
    return { cell: game.geom.cell, x0: game.geom.x0, y0: game.geom.y0, rx: rect.x, ry: rect.y };
  });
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
  // second piece by tap, so the review shot shows placed pieces and the tray
  await page.click('#hint');
  await page.waitForTimeout(250);
  target = await page.evaluate(() => {
    const s = window.__e2e.state();
    const index = s.pieces.findIndex((p) => !p.at);
    return { index, at: window.__e2e.target(index) };
  });
  await page.mouse.click(
    geom.rx + geom.x0 + (target.at[0] + 0.5) * geom.cell,
    geom.ry + geom.y0 + (target.at[1] + 0.5) * geom.cell,
  );
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__e2e.placeSome(6));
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
  await page.mouse.move(boardBox.x + 20, boardBox.y + 20);
  await page.mouse.down();
  await page.mouse.move(boardBox.x + 70, boardBox.y + 60, { steps: 6 });
  await page.mouse.up();
  const pan = await page.evaluate(() => window.__game.pan);
  assert(Math.abs(pan[0]) + Math.abs(pan[1]) > 2, 'pan while zoomed');
  await page.locator('.zoom button').nth(2).click();
  await page.waitForTimeout(150);
  zoom = await page.evaluate(() => window.__game.zoom);
  assert(zoom === 1, 'reset view');

  // tap a placed piece and take it back
  const before = await page.evaluate(() => window.__e2e.state().placed);
  const placedCell = await page.evaluate(() => {
    const s = window.__e2e.state();
    const p = s.pieces.find((q) => q.at);
    return p ? p.at : null;
  });
  if (placedCell) {
    const g = await page.evaluate(() => {
      const game = window.__game;
      const rect = document.getElementById('board').getBoundingClientRect();
      return { cell: game.geom.cell, x0: game.geom.x0, y0: game.geom.y0, rx: rect.x, ry: rect.y };
    });
    await page.mouse.click(g.rx + g.x0 + (placedCell[0] + 0.5) * g.cell, g.ry + g.y0 + (placedCell[1] + 0.5) * g.cell);
    await page.waitForTimeout(200);
    await page.click('#remove');
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => window.__e2e.state().placed);
    assert(after === before - 1, 'removing a placed piece');
  }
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
    ['mike-1','mike-2','mike-3','chatora-0','kuro-0','shiro-0'].forEach((id) => window.__e2e.clearStage(id));
    window.__e2e.open('park');
  });
  await page.waitForTimeout(500);
  assert((await page.locator('.park-cat').count()) >= 3, 'park cats');
  await page.locator('.park-cat').first().click();
  await page.waitForTimeout(250);
  const interaction = await page.locator('.interaction').innerText();
  assert(interaction.includes('ミケ'), 'park tap response');
  await page.screenshot({ path: shots('park') });

  // --------------------------------------------------------------- book
  await page.evaluate(() => window.__e2e.open('book'));
  await page.waitForTimeout(600);
  assert((await page.locator('.book-item').count()) === 130, '130 book entries');
  await page.screenshot({ path: shots('book') });

  // ---------------------------------------------------------- pentomino
  await page.evaluate(() => window.__e2e.open('pent'));
  await page.waitForTimeout(200);
  await page.locator('.list button').first().click();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__e2e.solve());
  await page.waitForTimeout(1200);
  const solvedPent = await page.evaluate(() => JSON.parse(localStorage.getItem('buzzpuzzle.v2')).solutions['pent-10x6'].length);
  assert(solvedPent === 1, 'pentomino solution recorded');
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
  console.log('E2E PASS — home, play (tap+drag), finish, park, book, pentomino, quiz, settings');
  console.log('screenshots:', ['home', 'play', 'finish', 'park', 'book'].map((n) => shots(n)).join(' '));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

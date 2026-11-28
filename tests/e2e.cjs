// End-to-end play test with real pointer input on an iPhone-sized screen.
// Title -> home -> kitten puzzle (drag + taps) -> big-cat fusion -> catalogue.
// Screenshots land in downloads/buzz-puzzle-preview-*.png
const { boot, close, OUT } = require('./harness.cjs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function norm(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
function xform(cells, rot, flip) {
  let out = cells.map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [-y, x]);
  return norm(out);
}
function grabOf(piece) {
  const shape = xform(piece.cells, piece.rot, piece.flip);
  const xs = shape.map((c) => c[0]);
  const ys = shape.map((c) => c[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let best = shape[0], bestD = Infinity;
  for (const [x, y] of shape) {
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return { x: best[0], y: best[1] };
}

async function state(page) {
  return page.evaluate(() => {
    const m = window.__buzz.model();
    return m ? { pieces: m.pieces.map((p) => ({ id: p.id, at: p.at, rot: p.rot, flip: p.flip, sol: p.sol, cells: p.cells })), done: m.done, moves: m.moves } : null;
  });
}

async function orientToSolution(page, id) {
  const info = await page.evaluate((pid) => {
    const p = window.__buzz.model().pieces.find((q) => q.id === pid);
    return { rot: p.rot, flip: p.flip, sol: p.sol };
  }, id);
  if (!!info.flip !== !!info.sol.flip) {
    await page.click('.tools [data-act="flip"]');
    await sleep(60);
  }
  let rot = info.rot;
  let guard = 0;
  while (rot !== info.sol.rot && guard++ < 4) {
    await page.click('.tools [data-act="rot-r"]');
    rot = (rot + 1) % 4;
    await sleep(60);
  }
}

async function placeByTap(page, id) {
  const card = await page.evaluate((pid) => window.__buzz.pieceScreenRect(pid), id);
  if (!card) throw new Error('no tray card ' + id);
  await page.mouse.click(card.x + card.w / 2, card.y + card.h / 2);
  await sleep(120);
  await orientToSolution(page, id);
  const p = (await state(page)).pieces.find((q) => q.id === id);
  if (p.at) return p;
  const grab = grabOf(p);
  const cell = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y), [p.sol.x + grab.x, p.sol.y + grab.y]);
  if (!cell) throw new Error('no cell rect');
  await page.mouse.click(cell.x + cell.w / 2, cell.y + cell.h / 2);
  await sleep(160);
  const after = (await state(page)).pieces.find((q) => q.id === id);
  if (!after.at) throw new Error('piece did not land by tap: ' + id);
  return after;
}

async function placeByDrag(page, id) {
  const card = await page.evaluate((pid) => window.__buzz.pieceScreenRect(pid), id);
  await page.mouse.move(card.x + card.w / 2, card.y + card.h / 2);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.move(card.x + card.w / 2, card.y - 60, { steps: 6 });
  const p = (await state(page)).pieces.find((q) => q.id === id);
  const grab = grabOf(p);
  const cell = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y), [p.sol.x + grab.x, p.sol.y + grab.y]);
  await page.mouse.move(cell.x + cell.w / 2, cell.y + cell.h / 2, { steps: 12 });
  await sleep(120);
  await page.mouse.up();
  await sleep(180);
  const after = (await state(page)).pieces.find((q) => q.id === id);
  if (!after.at) throw new Error('piece did not land by drag: ' + id);
  return after;
}

async function solveStage(page, { dragFirst = false, shotAfterFirst = false } = {}) {
  const initial = await state(page);
  const ids = initial.pieces.map((p) => p.id);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (dragFirst && i === 0) {
      const card = await page.evaluate((pid) => window.__buzz.pieceScreenRect(pid), id);
      await page.mouse.click(card.x + card.w / 2, card.y + card.h / 2);
      await sleep(100);
      await orientToSolution(page, id);
      await placeByDrag(page, id);
    } else {
      await placeByTap(page, id);
    }
    if (shotAfterFirst && i === 0) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/buzz-puzzle-preview-4.png` });
    }
  }
  await page.waitForFunction('window.__buzz.model().done === true', { timeout: 8000 });
  await page.waitForFunction("document.querySelector('.win-sheet') !== null", { timeout: 8000 });
  await sleep(400);
}

(async () => {
  const c = await boot();
  const { page, errors } = c;
  const report = [];
  try {
    // ---- 1. title ----
    await page.evaluate(() => window.__buzz.skipOpening());
    await sleep(500);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-preview-1.png` });
    await page.click('#btn-start');
    await page.waitForTimeout(450);
    const homeOk = await page.locator('#chapter-list .stage-chip').count();
    report.push(`home stage chips: ${homeOk}`);

    // ---- 2. first kitten puzzle, with a real drag and real taps ----
    await page.click('[data-stage="k01"]');
    await page.waitForFunction('window.__buzz.screen() === "game"', { timeout: 6000 });
    await sleep(500);
    await solveStage(page, { dragFirst: true, shotAfterFirst: true });
    await page.screenshot({ path: `${OUT}/buzz-puzzle-preview-2.png` });
    const cleared = await page.evaluate(() => window.__buzz.state().progress.k01);
    if (!cleared || !cleared.done) throw new Error('k01 not recorded');
    report.push(`kitten cleared: moves=${cleared.bestMoves} stars=${cleared.stars}`);
    const collected = await page.evaluate(() => window.__buzz.state().collected);
    report.push(`collected after k01: ${collected.join(',')}`);

    // ---- 3. big-cat fusion (the first board the free tier can reach) ----
    await page.click('#win-home');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__buzz.start('f01'));
    await page.waitForFunction('window.__buzz.screen() === "game"', { timeout: 6000 });
    await sleep(500);
    await solveStage(page);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-preview-3.png` });
    const f01 = await page.evaluate(() => window.__buzz.state().progress.f01);
    if (!f01 || !f01.done) throw new Error('f01 not recorded');
    report.push(`fusion cleared: moves=${f01.bestMoves} stars=${f01.stars}`);

    // ---- 4. catalogue: 130 cats, filters, detail sheet ----
    await page.click('#win-home');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__buzz.go('catalog'));
    await page.waitForTimeout(1200);
    const cards = await page.locator('#catalog-grid .cat-card').count();
    if (cards !== 130) throw new Error('catalogue cards ' + cards);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-catalog.png` });
    await page.locator('#catalog-grid .cat-card').first().click();
    await page.waitForTimeout(400);
    const detail = await page.locator('.detail-info h3').count();
    if (!detail) throw new Error('catalogue detail did not open');
    await page.click('#detail-close');
    report.push(`catalogue cards: ${cards}`);

    // ---- 5. settings: language + text size ----
    await page.evaluate(() => window.__buzz.go('settings'));
    await page.waitForTimeout(300);
    await page.selectOption('#set-language', 'en');
    await page.waitForTimeout(300);
    const enTitle = await page.locator('[data-i18n="appTitle"]').first().textContent();
    if (enTitle.trim() !== 'Nekomino') throw new Error('language switch failed: ' + enTitle);
    await page.selectOption('#set-language', 'ja');
    await page.waitForTimeout(200);
    await page.click('#set-text button:nth-child(3)');
    const size = await page.evaluate(() => document.documentElement.dataset.size);
    if (size !== 'xlarge') throw new Error('text size failed');
    await page.click('#set-text button:nth-child(1)');
    report.push('language + text size OK');

    // ---- 6. Premium purchase through the bridge (web preview) ----
    await page.evaluate(() => window.__buzz.go('pro'));
    await page.waitForTimeout(400);
    await page.click('#pro-buy');
    await page.waitForTimeout(600);
    const pro = await page.evaluate(() => window.__buzz.state().pro);
    if (!pro) throw new Error('premium purchase did not unlock');
    report.push('premium unlock OK');

    // ---- 7. no console errors ----
    if (errors.length) throw new Error('console errors: ' + errors.join(' | '));

    console.log('E2E PASS');
    console.log(report.join('\n'));
  } catch (error) {
    await page.screenshot({ path: `${OUT}/buzz-e2e-fail.png` }).catch(() => {});
    console.error('E2E FAIL:', error.message);
    console.error('errors:', errors);
    process.exitCode = 1;
  } finally {
    await close(c);
  }
})();

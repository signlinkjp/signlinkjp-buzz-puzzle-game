// End-to-end play test with real pointer input on an iPhone-sized screen.
// Title -> home -> kitten puzzle (finger-lift drag, magnet snap, tap-rotate,
// re-moving a placed piece, tap placement) -> completion -> fusion -> catalogue.
// Screenshots land in downloads/buzz-puzzle-b2-*.png
const { boot, close, OUT } = require('./harness.cjs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LIFT = 84; // keep in sync with src/main.js LIFT_PX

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


/** Bring a tray card into view (the tray scrolls once a stage has 12+ pieces). */
async function cardRect(page, id) {
  await page.evaluate((pid) => {
    const card = document.querySelector(`#tray [data-piece="${pid}"]`);
    if (card) card.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, id);
  await sleep(90);
  return page.evaluate((pid) => window.__buzz.pieceScreenRect(pid), id);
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
  const card = await cardRect(page, id);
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

/** drag a tray piece and drop it `off` cells away from the exact spot:
 *  the magnet must still land it on a valid slot. */
async function placeByDrag(page, id, off = { x: 0, y: 0 }) {
  const card = await cardRect(page, id);
  await page.mouse.click(card.x + card.w / 2, card.y + card.h / 2);
  await sleep(120);
  await orientToSolution(page, id);
  await page.mouse.move(card.x + card.w / 2, card.y + card.h / 2);
  await page.mouse.down();
  await sleep(60);
  await page.mouse.move(card.x + card.w / 2, card.y - 40, { steps: 5 });
  const p = (await state(page)).pieces.find((q) => q.id === id);
  const grab = grabOf(p);
  const cell = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y), [p.sol.x + grab.x, p.sol.y + grab.y]);
  // the piece floats LIFT px above the finger, so the finger goes below the target
  await page.mouse.move(cell.x + cell.w / 2 + off.x * cell.w, cell.y + cell.h / 2 + LIFT + off.y * cell.h, { steps: 12 });
  await sleep(140);
  const hover = await page.evaluate(() => window.__buzz.hover());
  await page.mouse.up();
  await sleep(200);
  const after = (await state(page)).pieces.find((q) => q.id === id);
  return { after, hover };
}

async function solveStage(page, { firstDrag = null } = {}) {
  const initial = await state(page);
  const ids = initial.pieces.map((p) => p.id);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (i === 0 && firstDrag) await placeByDrag(page, id, firstDrag);
    else await placeByTap(page, id);
  }
  await page.waitForFunction('window.__buzz.model().done === true', null, { timeout: 8000 });
}

(async () => {
  const c = await boot();
  const { page, errors } = c;
  const report = [];
  try {
    // ---- 1. title -> home ----
    await page.evaluate(() => window.__buzz.skipOpening());
    await sleep(400);
    await page.click('#btn-start');
    await page.waitForTimeout(400);
    const homeOk = await page.locator('#chapter-list .stage-chip').count();
    report.push(`home stage chips: ${homeOk}`);

    // ---- 2. kitten puzzle: the play grid ----
    await page.click('[data-stage="k01"]');
    await page.waitForFunction('window.__buzz.screen() === "game"', null, { timeout: 6000 });
    await sleep(600);
    const layout = await page.evaluate(() => window.__buzz.layout());
    report.push(`board cell=${Math.round(layout.cell)}px`);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-b2-play.png` });

    // ---- 3. finger-lift drag + magnet snap ----
    // put the first piece down, then drag a second one so that the finger is
    // exactly one cell away from its real slot: only a magnet snap can land it.
    const ids = (await state(page)).pieces.map((p) => p.id);
    await placeByTap(page, ids[0]);

    const demoId = ids[1];
    const card = await cardRect(page, demoId);
    await page.mouse.click(card.x + card.w / 2, card.y + card.h / 2);
    await sleep(120);
    await orientToSolution(page, demoId);
    const demoPiece = (await state(page)).pieces.find((p) => p.id === demoId);
    const g = grabOf(demoPiece);
    // pick a finger position that misses (does not fit) but sits one cell away
    // from a slot that does fit: only a magnet snap can recover it
    const anchor = await page.evaluate(([pid, sx, sy]) => {
      const around = [[1, 0], [0, 1], [2, 0], [0, 2], [-1, 0], [0, -1]];
      for (const [dx, dy] of around) {
        if (!window.__buzz.fitsAt(pid, sx + dx, sy + dy)) return { x: sx + dx, y: sy + dy };
      }
      return null;
    }, [demoId, demoPiece.sol.x, demoPiece.sol.y]);
    if (!anchor) throw new Error('could not find a near-miss anchor');
    const target = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y),
      [anchor.x + g.x, anchor.y + g.y]);
    const cardStart = await cardRect(page, demoId);
    await page.mouse.move(cardStart.x + cardStart.w / 2, cardStart.y + cardStart.h / 2);
    await page.mouse.down();
    await sleep(60);
    await page.mouse.move(cardStart.x + cardStart.w / 2, cardStart.y - 40, { steps: 5 });
    await page.mouse.move(target.x + target.w * 0.5, target.y + target.h * 0.5 + LIFT, { steps: 12 });
    await sleep(220);
    const mid = await page.evaluate(() => ({ hand: window.__buzz.hand(), hover: window.__buzz.hover() }));
    if (!mid.hand) throw new Error('finger-lift hand missing while dragging');
    if (!mid.hover || !mid.hover.ok) throw new Error('magnet snapshot did not find a landing zone: ' + JSON.stringify(mid));
    if (mid.hover.x !== demoPiece.sol.x || mid.hover.y !== demoPiece.sol.y) {
      throw new Error(`magnet snapped to (${mid.hover.x},${mid.hover.y}) instead of (${demoPiece.sol.x},${demoPiece.sol.y})`);
    }
    report.push(`drag: hand at (${mid.hand.x},${mid.hand.y}) floats above the finger / magnet snap to (${mid.hover.x},${mid.hover.y})`);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-b2-drag.png` });
    await page.mouse.up();
    await sleep(250);
    const dropped = (await state(page)).pieces.find((p) => p.id === demoId);
    if (!dropped.at) throw new Error('magnet drop failed to place the piece');
    report.push(`magnet drop landed at (${dropped.at.x},${dropped.at.y})`);

    // ---- 4. fresh board: tap a placed piece, it comes back to the hand ----
    await page.evaluate(() => window.__buzz.start('k01'));
    await sleep(500);
    const ids2 = (await state(page)).pieces.map((p) => p.id);
    const placeId = ids2[0];
    await placeByTap(page, placeId);
    const placedAt = (await state(page)).pieces.find((p) => p.id === placeId).at;
    const placedCell = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y), [placedAt.x, placedAt.y]);
    await page.mouse.click(placedCell.x + placedCell.w / 2, placedCell.y + placedCell.h / 2);
    await sleep(250);
    const lifted = (await state(page)).pieces.find((p) => p.id === placeId);
    const handNow = await page.evaluate(() => window.__buzz.hand());
    if (lifted.at) throw new Error('tapping a placed piece did not lift it');
    if (!handNow || !handNow.held) throw new Error('lifted piece is not held in hand');
    report.push('tap placed piece -> lifted into hand OK');
    await page.screenshot({ path: `${OUT}/buzz-puzzle-b2-held.png` });
    // put it back by tapping its slot
    const back = (await state(page)).pieces.find((p) => p.id === placeId);
    const g2 = grabOf(back);
    const slot = await page.evaluate(([x, y]) => window.__buzz.cellScreenRect(x, y), [back.sol.x + g2.x, back.sol.y + g2.y]);
    await page.mouse.click(slot.x + slot.w / 2, slot.y + slot.h / 2, { force: true });
    await sleep(250);
    if (!(await state(page)).pieces.find((p) => p.id === placeId).at) throw new Error('tap placement back failed');
    report.push('tap placement back OK');

    // ---- 5. tap the selected tray piece again -> 90° rotation ----
    const secondId = ids2[1];
    const card2 = await cardRect(page, secondId);
    await page.mouse.click(card2.x + card2.w / 2, card2.y + card2.h / 2);
    await sleep(120);
    const rot0 = (await state(page)).pieces.find((p) => p.id === secondId).rot;
    await page.mouse.click(card2.x + card2.w / 2, card2.y + card2.h / 2);
    await sleep(150);
    const rot1 = (await state(page)).pieces.find((p) => p.id === secondId).rot;
    if (rot1 !== (rot0 + 1) % 4) throw new Error(`second tap did not rotate (${rot0} -> ${rot1})`);
    report.push(`second tap rotates piece ${rot0} -> ${rot1} OK`);

    // ---- 6. finish the stage; catch the block->cat transformation ----
    await page.evaluate(() => {
      const st = window.setTimeout;
      window.setTimeout = (fn, ms, ...a) => st(fn, ms >= 900 && ms <= 1000 ? 4000 : ms, ...a);
    });
    await solveStage(page);
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-b2-morph.png` });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-b2-done.png` });
    const cleared = await page.evaluate(() => window.__buzz.state().progress.k01);
    if (!cleared || !cleared.done) throw new Error('k01 not recorded');
    report.push(`kitten cleared: moves=${cleared.bestMoves} stars=${cleared.stars}`);
    await page.waitForFunction("document.querySelector('.win-sheet') !== null", null, { timeout: 8000 });
    await sleep(300);

    // ---- 7. fusion stage ----
    await page.click('#win-home');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__buzz.start('f01'));
    await page.waitForFunction('window.__buzz.screen() === "game"', null, { timeout: 6000 });
    await sleep(500);
    await solveStage(page);
    await page.waitForFunction("document.querySelector('.win-sheet') !== null", null, { timeout: 8000 });
    const f01 = await page.evaluate(() => window.__buzz.state().progress.f01);
    if (!f01 || !f01.done) throw new Error('f01 not recorded');
    report.push(`fusion cleared: moves=${f01.bestMoves} stars=${f01.stars}`);

    // ---- 8. catalogue ----
    await page.click('#win-home');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__buzz.go('catalog'));
    await page.waitForTimeout(900);
    const cards = await page.locator('#catalog-grid .cat-card').count();
    if (cards !== 130) throw new Error('catalogue cards ' + cards);
    await page.screenshot({ path: `${OUT}/buzz-puzzle-catalog.png` });
    await page.locator('#catalog-grid .cat-card').first().click();
    await page.waitForTimeout(400);
    if (!(await page.locator('.detail-info h3').count())) throw new Error('catalogue detail did not open');
    await page.click('#detail-close');
    report.push(`catalogue cards: ${cards}`);

    // ---- 9. settings ----
    await page.evaluate(() => window.__buzz.go('settings'));
    await page.waitForTimeout(300);
    await page.selectOption('#set-language', 'en');
    await page.waitForTimeout(300);
    const enTitle = await page.locator('[data-i18n="appTitle"]').first().textContent();
    if (enTitle.trim() !== 'Nekomino') throw new Error('language switch failed: ' + enTitle);
    await page.selectOption('#set-language', 'ja');
    await page.waitForTimeout(200);
    await page.click('#set-text button:nth-child(3)');
    if ((await page.evaluate(() => document.documentElement.dataset.size)) !== 'xlarge') throw new Error('text size failed');
    await page.click('#set-text button:nth-child(1)');
    const version = await page.locator('#set-version-text').textContent();
    if (!version.includes('(2)')) throw new Error('build number not 2: ' + version);
    report.push('language + text size OK, ' + version.trim());

    // ---- 10. premium ----
    await page.evaluate(() => window.__buzz.go('pro'));
    await page.waitForTimeout(400);
    await page.click('#pro-buy');
    await page.waitForTimeout(600);
    if (!(await page.evaluate(() => window.__buzz.state().pro))) throw new Error('premium purchase did not unlock');
    report.push('premium unlock OK');

    if (errors.length) throw new Error('console errors: ' + errors.join(' | '));

    console.log('E2E PASS');
    console.log(report.join('\n'));
  } catch (error) {
    await page.screenshot({ path: `${OUT}/buzz-e2e-fail.png` }).catch(() => {});
    console.error('E2E FAIL:', error.message);
    console.error(error.stack.split('\n').slice(0,4).join('\n'));
    console.error('report so far:\n' + report.join('\n'));
    console.error('errors:', errors);
    process.exitCode = 1;
  } finally {
    await close(c);
  }
})();

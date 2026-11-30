/* Run after node tools/serve.mjs 8080, with Playwright installed. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch();
 try {
  const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.BASE_URL||'http://localhost:8080')+'/?e2e');
  await page.waitForFunction(()=>!!window.__e2e);
  await page.locator('#opening-skip').click();
  await page.evaluate(()=>window.__e2e.open('collection'));
  assert.equal(await page.locator('.portrait-grid').count(),0);
  assert.ok(await page.evaluate(()=>window.__e2e.solveStage('mike-0')));
  assert.ok(await page.evaluate(()=>window.__e2e.solve()));
  await page.locator('#celebrate[open] .portrait-frame.ready').waitFor();
  await page.locator('#celebrate .portrait-open').click();
  await page.locator('.portrait-viewer[open] .portrait-frame.ready').waitFor();
  await page.locator('.portrait-viewer button').first().click();
  assert.equal(await page.locator('.portrait-viewer .zoomed').count(),1);
  await page.locator('.portrait-viewer button').last().click();
  await page.locator('.portrait-viewer').waitFor({state:'detached'});
  await page.locator('#celebrate .btn.primary').click();
  await page.locator('.detail .portrait-frame.ready').waitFor();
  // Build 8: the book detail shows the real photo itself (no duplicate gallery)
  // and can enlarge it, while the collection keeps the earned photo grid.
  assert.equal(await page.locator('.detail .portrait-open').count(),1);
  assert.equal(await page.locator('.detail .portrait-grid').count(),0);
  await page.evaluate(()=>window.__e2e.open('collection'));
  await page.locator('.portrait-grid .portrait-frame.ready').waitFor();
  await page.locator('.portrait-grid button').click();
  await page.locator('.portrait-viewer .portrait-frame.ready').waitFor();
  await page.locator('.portrait-viewer button').last().click();
  assert.ok(await page.evaluate(()=>window.__e2e.solveStage('mike-2')));
  assert.ok(await page.evaluate(()=>window.__e2e.solve()));
  await page.locator('#celebrate[open]').waitFor();
  assert.equal(await page.locator('#celebrate .portrait-image').count(),0);
  assert.equal(await page.locator('#celebrate canvas').count(),1);
  assert.deepEqual(errors,[]);
  console.log('Portrait UI smoke PASS');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

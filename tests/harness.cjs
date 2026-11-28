// Playwright driver: serves work/buzz-puzzle over HTTP (ES modules need it),
// opens an iPhone-sized viewport, captures screenshots and console errors.
const { chromium } = require('/workspace/work/dcd-b17/node_modules/playwright-core/index.js');
const path = require('path');
const fs = require('fs');
const http = require('http');

const CHROME = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const ROOT = path.resolve(__dirname, '..');
const OUT = '/workspace/downloads';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml',
};

function serve(root) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      let p = path.join(root, u === '/' ? '/index.html' : u);
      if (!p.startsWith(root)) { res.writeHead(403); return res.end('no'); }
      fs.readFile(p, (err, buf) => {
        if (err) { res.writeHead(404); return res.end('nope'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

async function boot(opts = {}) {
  const srv = await serve(opts.root || ROOT);
  const port = srv.address().port;
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--font-render-hinting=none', '--force-color-profile=srgb',
      '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({
    viewport: { width: opts.width || 390, height: opts.height || 844 },
    deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/${opts.file || 'index.html'}`);
  await page.waitForFunction('window.__buzz && window.__buzz.version === 1', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return { browser, page, errors, srv, port };
}

async function close(ctx) {
  await ctx.browser.close();
  ctx.srv.close();
}

module.exports = { boot, close, CHROME, ROOT, OUT };

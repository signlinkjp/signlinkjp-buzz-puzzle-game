/**
 * Build the distributable www/ folder (Capacitor's webDir).
 * The app lives at the repository root; only www/ is handed to iOS.
 *
 *   node tools/make-www.mjs
 */
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WWW = resolve(ROOT, 'www');
const COPY = ['index.html', 'styles.css', 'manifest.webmanifest', 'src', 'data', 'assets/brand', 'assets/fonts', 'assets/portraits', 'assets/icon-1024.png'];

async function listFiles(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolute = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(absolute, relative));
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}

function serviceWorkerSource(assets, cacheKey) {
  return `const CACHE_PREFIX = 'buzz-puzzle-';\n` +
    `const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(cacheKey)};\n` +
    `const ASSETS = ${JSON.stringify(['./', ...assets.map((file) => `./${file}`)])};\n` +
    `self.addEventListener('install', (event) => {\n` +
    `  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));\n` +
    `});\n` +
    `self.addEventListener('activate', (event) => {\n` +
    `  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));\n` +
    `});\n` +
    `self.addEventListener('fetch', (event) => {\n` +
    `  const request = event.request;\n` +
    `  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;\n` +
    `  if (request.mode === 'navigate') {\n` +
    `    event.respondWith(caches.open(CACHE_NAME).then((cache) => cache.match(new URL('./index.html', self.registration.scope).href)).then((response) => response || fetch(request)));\n` +
    `    return;\n` +
    `  }\n` +
    `  event.respondWith(caches.open(CACHE_NAME).then((cache) => cache.match(request)).then((response) => response || fetch(request)));\n` +
    `});\n`;
}

export async function makeWww() {
  await rm(WWW, { recursive: true, force: true });
  await mkdir(WWW, { recursive: true });
  for (const entry of COPY) {
    const from = resolve(ROOT, entry);
    const to = resolve(WWW, entry);
    const info = await stat(from);
    if (info.isDirectory()) await cp(from, to, { recursive: true });
    else await cp(from, to);
  }
  const assets = (await listFiles(WWW)).sort();
  const digest = createHash('sha256');
  for (const file of assets) {
    digest.update(file);
    digest.update(await readFile(resolve(WWW, file)));
  }
  const pkg = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8'));
  const cacheKey = `${pkg.version}-${digest.digest('hex').slice(0, 12)}`;
  await writeFile(resolve(WWW, 'sw.js'), serviceWorkerSource(assets, cacheKey));
  const files = await readdir(WWW);
  return { dir: WWW, entries: files };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const { entries } = await makeWww();
  console.log(`www/ → ${entries.join(' ')}`);
}

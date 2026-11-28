/**
 * Build the distributable www/ folder (Capacitor's webDir).
 * The app lives at the repository root; only www/ is handed to iOS.
 *
 *   node tools/make-www.mjs
 */
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WWW = resolve(ROOT, 'www');
const COPY = ['index.html', 'styles.css', 'src', 'data', 'assets/brand', 'assets/fonts'];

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
  const files = await readdir(WWW);
  return { dir: WWW, entries: files };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const { entries } = await makeWww();
  console.log(`www/ → ${entries.join(' ')}`);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGES, translate } from '../src/i18n.js';
import { CONFIG } from '../src/config.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('home and the clear result both carry a share button', () => {
  const home = main.slice(main.indexOf('function renderHome('), main.indexOf('/* ---------------------------------------------------------------- play */'));
  assert.match(home, /shareButton\(shareHomeText\(stats, book\), row\)/);
  const result = main.slice(main.indexOf('function celebrate('), main.indexOf('// Portraits are rewards'));
  assert.match(result, /shareButton\(shareResultText\(stage\), dialog, 'btn soft share'\)/);
});

test('share uses Web Share, then copies the text when the device cannot share', () => {
  assert.match(main, /if \(navigator\.share\) \{/);
  assert.match(main, /await navigator\.share\(\{ title: t\('appTitle'\), text \}\)/);
  assert.match(main, /navigator\.clipboard\.writeText\(text\)/);
  assert.match(main, /document\.execCommand\('copy'\)/);
  assert.match(main, /t\('shareCopied'\)/);
  assert.match(main, /t\('shareFailed'\)/);
  // An aborted share sheet is not an error and must not show a toast.
  assert.match(main, /error\.name === 'AbortError'/);
});

test('the shared text names the app and the result, in every language', () => {
  assert.match(main, /t\('appTitle'\),\s*t\('catsAndPoses'\)/);
  assert.match(main, /`\$\{t\('bookProgress'\)\} \$\{book\.found\} \/ \$\{book\.total\}/);
  assert.match(main, /t\('puzzleComplete'\)/);
  assert.match(main, /st\.catBoard \? `\$\{name\} · \$\{t\('catBoardLabel'\)\}`/);
  for (let language = 0; language < 12; language++) {
    for (const key of ['share', 'shareCopied', 'shareFailed']) {
      const value = translate(language, key);
      assert.ok(value && value !== key, `${LANGUAGES[language]}:${key}`);
    }
    assert.equal(translate(language, 'appTitle'), 'PENTO CATS', LANGUAGES[language]);
  }
  assert.equal(CONFIG.appName, 'PENTO CATS');
});

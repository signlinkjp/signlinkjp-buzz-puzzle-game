import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { translate } from '../src/i18n.js';
import { SPECIES } from '../data/species.js';
import { portraitFor } from '../data/portraits.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const quiz = main.slice(main.indexOf('function renderQuiz('), main.indexOf('/* ---------------------------------------------------------- settings */'));

test('the quiz asks every picture question with the real species photo', () => {
  assert.match(quiz, /const photo = portraitFor\(\{ id: `\$\{sp\.id\}-0`, species: sp\.id, pose: 0 \}\)/);
  assert.match(quiz, /img\.src = portraitURL\(photo\)/);
  assert.match(quiz, /class: 'quiz-photo'/);
  // No vector or silhouette artwork stays in the picture slot.
  assert.doesNotMatch(quiz, /drawBreedIcon\(canvas, sp\.id, \{ locked: q\.silhouette/);
});

test('every one of the 130 quiz photos exists and is a WebP', () => {
  for (const sp of SPECIES) {
    const photo = portraitFor({ id: `${sp.id}-0`, species: sp.id, pose: 0 });
    assert.ok(photo, sp.id);
    for (const file of [photo.image, photo.thumb]) {
      const path = new URL(`../assets/portraits/${file}`, import.meta.url);
      assert.ok(statSync(path).size > 0, file);
      const head = readFileSync(path).subarray(0, 12);
      assert.equal(head.subarray(0, 4).toString(), 'RIFF');
      assert.equal(head.subarray(8, 12).toString(), 'WEBP');
    }
  }
});

test('no language still calls the photo question a silhouette', () => {
  for (let language = 0; language < 12; language++) {
    const label = translate(language, 'quizSilhouette');
    assert.doesNotMatch(label, /silhouette|剪影|실루엣|sagoma|silueta|เงา/i, String(language));
    assert.match(label, /写真|照片|사진|photo|foto|ภาพ/i, String(language));
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS, translate } from '../src/i18n.js';
import { LOCALES } from '../src/locales.js';
import { STAGES } from '../data/stages.js';

test('twelve languages, each with the same key set', () => {
  assert.equal(LANGUAGES.length, 12);
  assert.equal(LANGUAGE_NAMES.length, 12);
  assert.equal(LANGUAGE_TAGS.length, 12);
  const base = Object.keys(LOCALES.ja).sort();
  for (const language of LANGUAGES) {
    assert.ok(LOCALES[language], language);
    assert.deepEqual(Object.keys(LOCALES[language]).sort(), base, language);
    for (const key of base) assert.ok(LOCALES[language][key].trim().length > 0, `${language}:${key}`);
  }
});

test('translate covers Japanese, English and the other ten languages', () => {
  assert.equal(translate(0, 'appTitle'), LOCALES.ja.appTitle);
  assert.equal(translate(1, 'appTitle'), LOCALES.en.appTitle);
  assert.equal(translate(0, 'poseSit'), 'おすわり');
  assert.equal(translate(1, 'poseSit'), 'Sit');
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const value = translate(i, 'welcomeTagline');
    assert.ok(value && value.length > 2, String(i));
    seen.add(value);
  }
  assert.ok(seen.size >= 9);
});

test('every extra key carries all twelve translations', () => {
  for (const [key, values] of [
    ['rule1', translate(3, 'rule1')],
    ['proC1', translate(5, 'proC1')],
    ['poseStretch', translate(8, 'poseStretch')],
    ['catPark', translate(10, 'catPark')],
    ['freeTierCats', translate(11, 'freeTierCats')],
  ]) {
    assert.ok(values && values !== key, key);
  }
  for (let i = 0; i < 12; i++) {
    for (const key of ['playTitle', 'catBook', 'quizTitle', 'pentTitle', 'rule6', 'proC3']) {
      const value = translate(i, key);
      assert.ok(value && value !== key, `${i}:${key}`);
    }
  }
});

test('stage ids are unique and stable', () => {
  const ids = STAGES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('mike-0'));
  assert.ok(ids.includes('tiger-big'));
  assert.ok(ids.includes('pent-10x6'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES, LANGUAGES } from '../src/locales.js';
import { detectLanguage, missingKeys, extraKeys, tr } from '../src/i18n.js';

test('12 languages are offered', () => {
  assert.deepEqual([...LANGUAGES], ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'th', 'id']);
  assert.equal(Object.keys(LOCALES).length, 12);
});

test('every language carries every key with real text', () => {
  for (const lang of LANGUAGES) {
    assert.deepEqual(missingKeys(lang), [], `${lang} missing keys`);
    assert.deepEqual(extraKeys(lang), [], `${lang} extra keys`);
    for (const [key, value] of Object.entries(LOCALES[lang])) {
      assert.equal(typeof value, 'string', `${lang}/${key}`);
      assert.ok(value.trim().length > 0, `${lang}/${key} empty`);
    }
  }
});

test('Japanese is chosen for Japanese devices, and zh variants are split', () => {
  assert.equal(detectLanguage(['ja-JP', 'en-US']), 'ja');
  assert.equal(detectLanguage(['en-US', 'ja-JP']), 'en');
  assert.equal(detectLanguage(['zh-TW']), 'zh-Hant');
  assert.equal(detectLanguage(['zh-HK']), 'zh-Hant');
  assert.equal(detectLanguage(['zh-CN']), 'zh-Hans');
  assert.equal(detectLanguage(['ko-KR']), 'ko');
  assert.equal(detectLanguage(['fr-FR']), 'fr');
  assert.equal(detectLanguage(['xx-YY']), 'en');
  assert.equal(detectLanguage(['in-ID']), 'id');
});

test('translation falls back and interpolates', () => {
  assert.equal(tr('ja', 'appTitle'), 'バズるパズル');
  assert.equal(tr('en', 'appTitle'), 'Nekomino');
  assert.equal(tr('xx', 'appTitle'), 'Nekomino');
  assert.equal(tr('ja', 'stageWord', { n: 3 }), 'ステージ');
});

test('settings, catalogue, rules and Premium are translated in all 12', () => {
  const keys = ['settings', 'catalogTitle', 'rulesTitle', 'proTitle', 'buy', 'privacyTitle', 'completion', 'trait.stripes.desc', 'region.africa', 'rarity.5'];
  for (const key of keys) {
    for (const lang of LANGUAGES) {
      assert.ok(LOCALES[lang][key] && LOCALES[lang][key].length > 0, `${lang}/${key}`);
    }
  }
});

test('the public contact address is the requested one', () => {
  assert.ok(LOCALES.ja.privacyBody.includes('t.maks.ts@gmail.com'));
  assert.ok(!LOCALES.ja.privacyBody.includes('signlink.jp@gmail.com'));
});

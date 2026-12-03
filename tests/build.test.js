import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONFIG } from '../src/config.js';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const exists = (p) => existsSync(resolve(root, p));

test('app identity stays the shipped one', () => {
  assert.equal(CONFIG.bundleId, 'jp.signlink.BuzzPuzzle');
  assert.equal(CONFIG.appName, 'PENTO CATS');
  assert.equal(CONFIG.iap.pro, 'jp.signlink.BuzzPuzzle.pro');
  assert.equal(CONFIG.iap.price, '¥200');
  assert.equal(CONFIG.build, 10);
  assert.equal(CONFIG.version, '1.0.1');
  assert.equal(CONFIG.contact, 't.maks.ts@gmail.com');
  assert.equal(CONFIG.repo, 'signlinkjp/signlinkjp-buzz-puzzle-game');
});

test('iOS project keeps bundle id, display name and build 10', () => {
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
  assert.equal((pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = jp\.signlink\.BuzzPuzzle;/g) || []).length, 2);
  const builds = [...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => m[1]);
  assert.deepEqual(builds, ['10', '10']);
  const plist = read('ios/App/App/Info.plist');
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>PENTO CATS<\/string>/);
  for (const lang of ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'th', 'id']) {
    assert.ok(plist.includes(`<string>${lang}</string>`), lang);
  }
});

test('StoreKit 2 plugin and audio bridge are registered', () => {
  const swift = read('ios/App/App/AppDelegate.swift');
  assert.match(swift, /import StoreKit/);
  assert.match(swift, /jsName = "StoreKit"/);
  assert.ok(swift.includes('jp.signlink.BuzzPuzzle.pro'));
  assert.match(swift, /jsName = "BuzzAudio"/);
  assert.match(swift, /registerPluginInstance\(BuzzAudioPlugin\(\)\)/);
});

test('icons are 1024x1024 RGB without alpha', () => {
  for (const path of ['assets/icon-1024.png', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 'assets/brand/icon-256.png']) {
    assert.ok(exists(path), path);
    const bytes = readFileSync(resolve(root, path));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const colorType = bytes[25];
    assert.equal(width, height, path);
    assert.ok(width >= 256, path);
    if (path.includes('icon-1024')) {
      assert.equal(width, 1024);
      assert.equal(colorType, 2, 'RGB without alpha');
    }
  }
});

test('no test-purchase note or old contact address ships', () => {
  const source = read('src/main.js') + read('src/platform/iap.js') + read('src/config.js') + read('src/i18n.js');
  assert.ok(!/test purchase|テスト購入|proMockNote/i.test(source));
  assert.ok(!source.includes('signlink.jp@gmail.com'));
  assert.ok(read('docs/privacy.md').includes('t.maks.ts@gmail.com'));
});

test('the web app payload stays lean', () => {
  assert.ok(exists('index.html') && exists('styles.css') && exists('src/main.js'));
  const data = statSync(resolve(root, 'data/stages.js')).size + statSync(resolve(root, 'data/species.js')).size + statSync(resolve(root, 'data/breeds.js')).size + statSync(resolve(root, 'data/expanded-stages.js')).size;
  assert.ok(data < 10 * 1024 * 1024, `${data} bytes`);
});

test('cap detail is portrait and full screen', () => {
  const plist = read('ios/App/App/Info.plist');
  assert.match(plist, /UIInterfaceOrientationPortrait<\/string>/);
  assert.ok(!/UIInterfaceOrientationLandscape/.test(plist));
  assert.match(plist, /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
});

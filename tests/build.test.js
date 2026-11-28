import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

test('bundle id, product id and version agree everywhere', () => {
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
  const cap = JSON.parse(read('ios/App/App/capacitor.config.json'));
  const config = read('src/config.js');
  assert.equal((pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = jp\.signlink\.BuzzPuzzle;/g) || []).length, 2);
  assert.equal(cap.appId, 'jp.signlink.BuzzPuzzle');
  assert.match(config, /bundleId: 'jp\.signlink\.BuzzPuzzle'/);
  assert.match(config, /pro: 'jp\.signlink\.BuzzPuzzle\.pro'/);
  assert.match(read('ios/App/App/AppDelegate.swift'), /jp\.signlink\.BuzzPuzzle\.pro/);
  assert.equal((pbx.match(/CURRENT_PROJECT_VERSION = 1;/g) || []).length, 2);
  assert.equal((pbx.match(/MARKETING_VERSION = 1\.0\.0;/g) || []).length, 2);
  assert.match(config, /version: '1\.0\.0'/);
  assert.match(config, /build: 1/);
});

test('the iOS display name is Japanese and the app is portrait', () => {
  const plist = read('ios/App/App/Info.plist');
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>バズるパズル<\/string>/);
  assert.match(plist, /UIInterfaceOrientationPortrait<\/string>/);
  assert.doesNotMatch(plist, /UIInterfaceOrientationLandscape/);
  assert.match(plist, /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
});

test('the StoreKit 2 plugin and audio bridge are registered', () => {
  const swift = read('ios/App/App/AppDelegate.swift');
  assert.match(swift, /registerPluginInstance\(StoreKitPlugin\(\)\)/);
  assert.match(swift, /registerPluginInstance\(BuzzAudioPlugin\(\)\)/);
  assert.match(swift, /jsName = "StoreKit"/);
  assert.match(swift, /jsName = "BuzzAudio"/);
});

test('the icon is a 1024 RGB PNG with no alpha', () => {
  for (const path of ['assets/icon-1024.png', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png']) {
    const bytes = readFileSync(resolve(ROOT, path));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), 1024);
    assert.equal(bytes.readUInt32BE(20), 1024);
    assert.equal(bytes[24], 8);
    assert.equal(bytes[25], 2);
  }
});

test('index.html is a self-contained, safe mobile shell', () => {
  const html = read('index.html');
  assert.match(html, /<title>バズるパズル/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /maximum-scale=1/);
  assert.match(html, /data-i18n="appTitle"/);
  assert.match(html, /id="stage"/);
  assert.match(html, /id="tray"/);
  assert.match(html, /id="catalog-grid"/);
  assert.match(html, /id="set-language"/);
  assert.doesNotMatch(html, /<textarea/i);
  assert.doesNotMatch(html, /https?:\/\/[^"']+\.(js|css)/);
});

test('no test-purchase note and no old contact address ship', () => {
  const files = ['src/main.js', 'src/platform/iap.js', 'src/config.js', 'src/locales.js'];
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /proMockNote|テスト購入|test purchase/i, file);
    assert.ok(!text.includes('signlink.jp@gmail.com'), file);
  }
  assert.match(read('src/locales.js'), /t\.maks\.ts@gmail\.com/);
});

test('fonts and all app assets exist locally', () => {
  assert.ok(existsSync(resolve(ROOT, 'assets/fonts/m-plus-rounded-1c-japanese-800-normal.woff2')));
  assert.ok(existsSync(resolve(ROOT, 'assets/fonts/m-plus-rounded-1c-japanese-700-normal.woff2')));
  assert.ok(statSync(resolve(ROOT, 'assets/icon-1024.png')).size > 50000);
});

test('the distributable payload stays small enough for TestFlight', () => {
  const files = ['data/stages.js', 'data/species.js', 'src/locales.js', 'styles.css', 'index.html', 'assets/icon-1024.png'];
  const total = files.reduce((n, f) => n + statSync(resolve(ROOT, f)).size, 0);
  assert.ok(total < 6 * 1024 * 1024, `payload ${total}`);
});

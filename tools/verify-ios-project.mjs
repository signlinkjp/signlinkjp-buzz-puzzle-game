#!/usr/bin/env node
/**
 * PENTO CATS — iOS project contract check (no Xcode needed).
 *
 *   node tools/verify-ios-project.mjs
 *
 * bundle id / display name / build / version / orientation, StoreKit 2 plugin,
 * audio bridge, Capacitor 8.6.2, the 1024 RGB icon, 12 localisations, every
 * stage solvable, the 130-entry catalogue, and a distributable www/.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const exists = (path) => existsSync(resolve(ROOT, path));
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
  process.stdout.write(`${ok ? 'ok  ' : 'NG  '}${name}${ok ? '' : ` ${JSON.stringify(detail)}`}\n`);
};

/* ---------- structure ---------- */
const required = [
  'ios/App/App.xcodeproj/project.pbxproj',
  'ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme',
  'ios/App/App/Info.plist',
  'ios/App/App/AppDelegate.swift',
  'ios/App/App/SceneDelegate.swift',
  'ios/App/App/Base.lproj/Main.storyboard',
  'ios/App/App/Base.lproj/LaunchScreen.storyboard',
  'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
  'ios/App/CapApp-SPM/Package.swift',
  'ios/App/App/capacitor.config.json',
  'capacitor.config.json',
  'package.json',
  'index.html',
  'styles.css',
  'assets/brand/icon-256.png',
  'src/main.js',
  'src/i18n.js',
  'src/locales.js',
  'src/render/art.js',
  'src/core/game.js',
  'src/core/engine.js',
  'data/stages.js',
  'data/species.js',
  'data/breeds.js',
];
for (const path of required) check(`structure: ${path}`, exists(path));
check('structure: no stale ios/App/App/public', !exists('ios/App/App/public'));

/* ---------- bundle id / versions ---------- */
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
const buildNumbers = [...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => Number(m[1]));
const marketing = [...pbx.matchAll(/MARKETING_VERSION = ([0-9.]+);/g)].map((m) => m[1]);
check('pbxproj: bundle id is jp.signlink.BuzzPuzzle (2 places)', (pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = jp\.signlink\.BuzzPuzzle;/g) || []).length === 2,
  pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g));
const configBuild = Number((read('src/config.js').match(/^\s*build:\s*(\d+),/m) || [])[1]);
check(`pbxproj: build number ${configBuild} in both configurations (src/config.js)`,
  Number.isInteger(configBuild) && buildNumbers.length === 2 && new Set(buildNumbers).size === 1 && buildNumbers[0] === configBuild,
  { configBuild, buildNumbers });
check('pbxproj: marketing version 1.0.0', marketing.length === 2 && marketing.every((v) => v === '1.0.0'), marketing);
check('pbxproj: AppIcon is compiled', /ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/.test(pbx));

/* ---------- Info.plist ---------- */
const plist = read('ios/App/App/Info.plist');
const plistValue = (key) => {
  const m = plist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`));
  return m ? m[1] : null;
};
check('Info.plist: development region ja', plistValue('CFBundleDevelopmentRegion') === 'ja', plistValue('CFBundleDevelopmentRegion'));
check('Info.plist: display name PENTO CATS', plistValue('CFBundleDisplayName') === 'PENTO CATS', plistValue('CFBundleDisplayName'));
check('Info.plist: portrait only', /UIInterfaceOrientationPortrait<\/string>/.test(plist) && !/UIInterfaceOrientationLandscape/.test(plist));
check('Info.plist: encryption exempt declared', /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist));
check('Info.plist: full screen', /UIStatusBarHidden<\/key>\s*<true\/>/.test(plist));
const langs = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'th', 'id'];
check('Info.plist: 12 localisations declared', langs.every((l) => plist.includes(`<string>${l}</string>`)));

/* ---------- AppDelegate ---------- */
const delegate = read('ios/App/App/AppDelegate.swift');
check('AppDelegate: imports StoreKit', /import StoreKit/.test(delegate));
check('AppDelegate: StoreKit plugin (jsName StoreKit)', /jsName = "StoreKit"/.test(delegate));
check('AppDelegate: product id jp.signlink.BuzzPuzzle.pro', delegate.includes('jp.signlink.BuzzPuzzle.pro'));
check('AppDelegate: audio bridge BuzzAudio', /jsName = "BuzzAudio"/.test(delegate) && /registerPluginInstance\(BuzzAudioPlugin\(\)\)/.test(delegate));
check('AppDelegate: explicit StoreKit registration', /registerPluginInstance\(StoreKitPlugin\(\)\)/.test(delegate));
check('SceneDelegate: BuzzBridgeViewController root', /BuzzBridgeViewController\(\)/.test(read('ios/App/App/SceneDelegate.swift')));

/* ---------- capacitor ---------- */
let cap = {};
try { cap = JSON.parse(read('ios/App/App/capacitor.config.json')); } catch { cap = {}; }
check('Capacitor: appId matches', cap.appId === 'jp.signlink.BuzzPuzzle', cap.appId);
check('Capacitor: appName PENTO CATS', cap.appName === 'PENTO CATS', cap.appName);
check('Capacitor: webDir www', cap.webDir === 'www', cap.webDir);
check('Capacitor: SPM version 8.6.2', /exact: "8\.6\.2"/.test(read('ios/App/CapApp-SPM/Package.swift')));

/* ---------- icon ---------- */
function pngHeader(path) {
  const bytes = readFileSync(resolve(ROOT, path));
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), bitDepth: bytes[24], colorType: bytes[25] };
}
for (const path of ['assets/icon-1024.png', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png']) {
  const h = pngHeader(path);
  check(`icon: ${path} is 1024x1024 RGB (no alpha)`, h && h.width === 1024 && h.height === 1024 && h.bitDepth === 8 && h.colorType === 2, h);
}
const iconSizes = readdirSync(resolve(ROOT, 'assets/icons')).filter((n) => n.endsWith('.png'));
check('icon: all iOS sizes generated', iconSizes.length >= 11, iconSizes);

/* ---------- product / config ---------- */
const config = read('src/config.js');
check('config: bundle id', /bundleId: 'jp\.signlink\.BuzzPuzzle'/.test(config));
check('config: PRO product id', /pro: 'jp\.signlink\.BuzzPuzzle\.pro'/.test(config));
check('config: price ¥300', /price: '¥300'/.test(config));
check('config: repo reference', config.includes('signlinkjp/signlinkjp-buzz-puzzle-game'));
check('brand: home and opening use the app icon', read('index.html').includes('assets/brand/icon-256.png'));
check('config: no test-purchase note in production source', !/proMockNote|テスト購入|test purchase/i.test(read('src/main.js') + read('src/platform/iap.js') + read('src/config.js')));
check('locales: no old contact address', !read('src/locales.js').includes('signlink.jp@gmail.com'));

/* ---------- data ---------- */
function norm(c) {
  const mx = Math.min(...c.map((q) => q[0]));
  const my = Math.min(...c.map((q) => q[1]));
  return c.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const stagesMod = await import(resolve(ROOT, 'data/stages.js'));
const STAGES = stagesMod.STAGES;
let allSolvable = true;
const details = [];
for (const stage of STAGES) {
  const target = new Set(stage.pixels.map(([x, y]) => x + ',' + y));
  const got = new Set();
  for (const [label, points] of stage.solution) {
    if (norm(points).length !== points.length) allSolvable = false;
    for (const [x, y] of points) {
      const k = x + ',' + y;
      if (got.has(k) || !target.has(k)) { allSolvable = false; details.push(`${stage.id}:${label}`); }
      got.add(k);
    }
  }
  if (got.size !== target.size) { allSolvable = false; details.push(`${stage.id}:cover`); }
}
check(`stages: all ${STAGES.length} stages tile exactly`, allSolvable, details.slice(0, 6));
const house = STAGES.filter((s) => s.species && !s.big && !s.catBoard);
const big = STAGES.filter((s) => s.big);
const pent = STAGES.filter((s) => s.challenge && /×/.test(s.challenge));
const catBoards = STAGES.filter((s) => s.catBoard);
check('stages: 525 house + 125 wild + 15 pure boards',
  STAGES.length === 665 && house.length === 525 && big.length === 125
  && pent.length === 3 && catBoards.length === 12, STAGES.length);
const rules = await import(resolve(ROOT, 'data/catalog-rules.js'));
const speciesModForStages = await import(resolve(ROOT, 'data/species.js'));
const perCat = speciesModForStages.SPECIES.map((sp) => {
  const poses = STAGES.filter((s) => s.species === sp.id && !s.challenge && !s.catBoard).map((s) => s.pose).sort((a, b) => a - b);
  const want = [...rules.posesFor(sp.id)].sort((a, b) => a - b);
  return poses.length === want.length && poses.every((p, i) => p === want[i]);
});
check('stages: 130 cats x 5 poses (3-5 allowed), 100 free + 550 Pro',
  perCat.every(Boolean)
  && house.filter((s) => !s.pro).length === 100
  && house.filter((s) => s.pro).length === 425
  && big.every((s) => s.pro)
  && [...pent, ...catBoards].every((s) => s.pro === true),
  perCat.filter((ok) => !ok).length);
check('stages: the difficulty curve starts at four pieces',
  house.filter((s) => s.pose === 0 && !s.expansion).every((s) => s.solution.length >= 4 && s.solution.length <= 6)
  && house.some((s) => s.solution.length === 4));
check('boards: every cat board is sixty cells of twelve pentominoes',
  catBoards.every((b) => b.pixels.length === 60 && b.solution.length === 12
    && b.solution.every(([, pts]) => pts.length === 5)));

const speciesMod = await import(resolve(ROOT, 'data/species.js'));
check('catalogue: 130 species (105 house + 25 big)', speciesMod.SPECIES.length === 130 && speciesMod.SPECIES.filter((s) => s.family === 'house').length === 105 && speciesMod.SPECIES.filter((s) => s.family === 'big').length === 25);
check('catalogue: every entry has origin, fact and sprite', speciesMod.SPECIES.every((s) => s.origin?.[0] && s.fact?.[1] && s.sprite?.length > 10));

const breedsMod = await import(resolve(ROOT, 'data/breeds.js'));
check('breeds: 105 house + 25 wild cats', breedsMod.BREEDS.length === 130 && breedsMod.BREEDS.filter((b) => b.big).length === 25 && breedsMod.BREEDS.filter((b) => !b.big).length === 105);
check('breeds: 20 free cats, the other 110 Premium',
  breedsMod.BREEDS.filter((b) => b.free).length === 20
  && rules.FREE_SPECIES.every((id) => breedsMod.BREEDS.find((b) => b.species === id)?.free)
  && breedsMod.BREEDS.filter((b) => b.free).every((b) => rules.FREE_SPECIES.includes(b.species)));

const portraitsMod = await import(resolve(ROOT, 'data/portraits.js'));
const portraitKeys = Object.keys(portraitsMod.PORTRAITS);
check('portraits: one photo per species, 260 files',
  portraitKeys.length === 130
  && speciesModForStages.SPECIES.every((sp) => {
    const stage = STAGES.find((s) => s.id === `${sp.id}-0`);
    return stage && portraitsMod.portraitFor(stage)?.image === `${sp.id}-0.webp`;
  })
  && readdirSync(resolve(ROOT, 'assets/portraits')).filter((f) => f.endsWith('.webp')).length === 260);

const locales = await import(resolve(ROOT, 'src/locales.js'));
const baseKeys = Object.keys(locales.LOCALES.ja);
const missing = [];
for (const [lang, table] of Object.entries(locales.LOCALES)) {
  if (Object.keys(table).length !== baseKeys.length) missing.push(lang);
  for (const key of baseKeys) if (typeof table[key] !== 'string' || !table[key].trim()) missing.push(`${lang}:${key}`);
}
check('i18n: 12 languages, zero missing keys', missing.length === 0 && Object.keys(locales.LOCALES).length === 12, missing.slice(0, 6));

/* ---------- www ---------- */
try {
  execFileSync(process.execPath, [resolve(ROOT, 'tools/make-www.mjs')], { cwd: ROOT, stdio: 'pipe' });
  const www = ['www/index.html', 'www/styles.css', 'www/src/main.js', 'www/src/locales.js', 'www/data/stages.js', 'www/data/expanded-stages.js', 'www/data/species.js', 'www/data/breeds.js', 'www/assets/brand/icon-256.png', 'www/assets/fonts/m-plus-rounded-1c-japanese-800-normal.woff2'];
  check('www: distributable files build', www.every((p) => exists(p)), www.filter((p) => !exists(p)));
  const index = read('www/index.html');
  check('www: viewport-fit=cover', /viewport-fit=cover/.test(index));
  check('www: title PENTO CATS', /<title>PENTO CATS/.test(index));
  const total = www.reduce((n, p) => n + (exists(p) ? statSync(resolve(ROOT, p)).size : 0), 0);
  check('www: checked core payload under 14 MiB', total < 14 * 1024 * 1024, total);
} catch (error) {
  check('www: distributable files build', false, String(error && error.message));
}

const failed = checks.filter((c) => !c.ok);
process.stdout.write(`\n${checks.length - failed.length}/${checks.length} iOS project checks passed\n`);
if (failed.length) {
  process.stdout.write(`failed: ${failed.map((c) => c.name).join(' / ')}\n`);
  process.exitCode = 1;
}

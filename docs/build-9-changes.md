# Build 8 — 猫図鑑の全130種を実写カードへ

対象: `signlinkjp/signlinkjp-buzz-puzzle-game`（v1.0.0 / Build 8）
本番契約は不変: Bundle ID `jp.signlink.BuzzPuzzle` / Team `TGBNH8WJV6` / IAP `jp.signlink.BuzzPuzzle.pro`（¥300・非消耗型）

## 1. 何を変えたか

猫図鑑・猫リストの猫の絵（`src/render/breed-icons.js` のベクターアイコン）を、
すでに `assets/portraits/` にある **130種すべての実写**（`{id}-0-thumb.webp` / `{id}-0.webp`）へ差し替えた。
新しい画像は1枚も生成していない（チャッピーが画像生成に逸れた作業のやり直し）。

- **猫図鑑の一覧**: 未発見でも全130種の実写サムネイル（240px）を表示。カードの暗さ・「？？？」・
  ★レア度・「獲得ポーズ 0 / 5」はそのまま残し、絵だけを写真にした。
- **猫図鑑の詳細**: 640px の実写を大きく表示し、「全画面で鑑賞」から ×2 拡大できる。
  未発見の猫でも代表写真は公開（犬版 `PENTO DOGS` の図鑑と同じ扱い）。見出しは上部バーも含めて「？？？」のまま。
  1種1枚なので、詳細に重複していた「獲得した写真」グリッドは外した（写真はすぐ上に大きく出る）。
- **猫リスト**: ステージ選択（あそぶ）・ホームのヒーロー・コレクション（お気に入り／仲間の猫）・
  世界地図の地域・チャレンジの大型ネコ科・日替わりを、すべて実写へ統一。
- ロック・PRO バッジ・✓・獲得分などのラベルと遷移は不変。

## 2. 絵のまま残した場所（意図的）

- **ねこパーク**: 猫ごとに選んだポーズ（立ち・伏せ・歩き・寝る）で歩き回る遊び場。1種1枚の
  おすわり写真ではポーズ表現が壊れるため、ポーズ絵のまま。
- **起動画面のマスコット**（ミケのアニメーション）と **PRO カードの装飾イラスト**。
  いずれも図鑑・猫リストではなく、ブランド／演出の絵。
- **ゲーム盤・トレイのピース**（パズルの絵そのもの）と、クイズで写真が読めなかったときのフォールバック。

## 3. 実装

- `src/render/portraits.js`
  - `speciesPortrait(id)` / `speciesPhotoURL(id, thumbnail)`: 種IDだけで代表写真を引く。
  - `attachSpeciesPhoto(canvas, species, { thumbnail, label, onError })`: 写真を
    `.portrait-frame` に載せる。読み込み失敗時だけ `onError`（＝ベクター絵）へ落ちる。
  - `attachPortrait()` の共通化（挙動・DOM 構造は不変）。
- `src/main.js`
  - `catPhoto(canvas, species, …)` を追加し、図鑑・一覧の各所を `drawBreedIcon` から置き換え。
  - `portraitButton(stage, label)` は未発見時の見出し「？？？」を渡せるようにした。
- `styles.css`: 写真スロットを正方形（`aspect-ratio: 1`）にし、写真が枠いっぱいに出るように。
  ロック中は写真を淡くグレーに（カードは `.card.locked`、図鑑は `.book-item.locked`）。
- 画像は 130種 × 1枚 = 260ファイル / 5.5MB のまま。`www/` を再生成。

## 4. Build 番号

- `CURRENT_PROJECT_VERSION = 8`（Debug / Release とも、`ios/App/App.xcodeproj/project.pbxproj`）
- `src/config.js` の `build: 8`、設定画面の表示、`tests/build.test.js` の期待値も 8 へ。

## 5. 検証

- `npm test`: 89/89 pass（`tests/portraits.test.js` に「未クリアでも種写真が引ける」を追加、
  `tests/breed-icons.test.js` / `tests/phase11-ui.test.js` を実写前提へ更新）
- `node tests/drag-runtime.cjs buzz`: PASS
- `node tools/verify-ios-project.mjs`: 70/70
- `bash tools/preflight-local.sh`: preflight OK
- CI データガード: `665 stages / 130 cats / 12 languages` OK
- Playwright 実ブラウザ（`python3 tools/photos-browser.py`、390×844）: **22/22 pass**
  - 図鑑6ページを巡回し、130種すべてが 240px の実写サムネイルで表示・デコード成功（重複0・欠損0）
  - 未発見カードは「？？？」＋ロック表示のまま写真が出る
  - 未発見／発見済みの詳細で 640px 実写＋全画面 ×2 拡大、写真が正方形枠を埋める
  - あそぶ（24枚）・世界地図（16枚）・チャレンジ（125枚）も実写
  - WebP の 404 / デコード失敗 0、コンソールエラー 0
  - 証跡: `docs/build-9-home.png` `build-9-book.png` `build-9-cat-locked.png` `build-9-cat-found.png`
    `build-9-viewer.png` `build-9-play.png` `build-9-play-cat.png`
- 既存の Playwright 2本も通過: `tests/portraits-browser.cjs`（PASS）、`tests/e2e.cjs`（E2E PASS）。
  `e2e.cjs` は Build 7 以降のシェアボタン・図鑑の24件ページ送りに追随できていなかった期待値を修正した。
- `www/` を再生成（15MB / 写真260ファイル）。`665 stages / 130 cats / 12 languages` ガード OK。

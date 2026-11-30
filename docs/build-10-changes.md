# Build 9 — 図鑑は名前を最初から表示、「あそぶ」はイラストアイコンへ

対象: `signlinkjp/signlinkjp-buzz-puzzle-game`（v1.0.0 / Build 9）
本番契約は不変: Bundle ID `jp.signlink.BuzzPuzzle` / Team `TGBNH8WJV6` / IAP `jp.signlink.BuzzPuzzle.pro`（¥300・非消耗型）

## 1. 何を変えたか（トモアキさんの実機確認後の指示）

### 1-1. 猫図鑑の「？？？」を廃止し、正式名称を最初から表示
- 図鑑一覧カード（全130種・未発見含む）の見出しを、その猫種の正式名称（選択中言語）にした。
- 図鑑詳細の上部ヘッダーバー・本文見出し・全画面鑑賞の見出しも同じ正式名称にした。
- 写真は Build 8 のまま全130種の実写（240px サムネ／640px 詳細）。未発見カードの暗さ・★レア度・
  「獲得ポーズ 0 / 5」・✓ はそのまま残した。
- 世界地図の地域一覧（図鑑と同じカード）も同じく正式名称にした。名前を伏せる場所を図鑑側に残さないため。

### 1-2. 「あそぶ」の「猫を選ぼう」をベクターアイコンへ戻した
- Build 8 で実写へ変えた「あそぶ」タブの家猫・大型ネコ科の猫カードを、Build 7 までと同じ
  `src/render/breed-icons.js` のイラスト（`drawBreedIcon`）へ戻した。
- ホームのヒーロー、コレクション、世界地図、チャレンジ、日替わり、図鑑、そして猫の紹介ページ
  （ポーズ選択の上）は Build 8 の実写のまま。

### 1-3. 無料猫が「プレミアム（¥300）で解放」と誤表示されるバグの修正
- 図鑑詳細の未発見時の案内を、その猫の販売区分で分けた。
  - 無料猫（`breed.free`）: 新しい文言「パズルをクリアすると、この猫の詳しい解説が開きます。」＋
    「この猫であそぶ」ボタン（そのまま `play-cat` へ）。
  - PRO 限定猫: 従来どおり「プレミアム（¥300・買い切り）で解放されます。」＋「プレミアムを見る」。
- 新キー `freeUnlockNote` を12言語で追加（未定義キー0）。

### 1-4. バージョン
- `CURRENT_PROJECT_VERSION = 9`（Debug/Release）、`CONFIG.build = 9`、`package.json` の説明を Build 9 に。

## 2. 変更したファイル

- `src/main.js` … `renderBook` / `renderBookCat` / `renderMapRegion` の名前表示、`renderPlay` のアイコン復帰、
  図鑑詳細の区分別案内
- `src/i18n.js` … `freeUnlockNote`（12言語）
- `src/config.js` / `ios/App/App.xcodeproj/project.pbxproj` / `package.json` … Build 9
- `tests/build.test.js` … Build 9 の契約
- `tests/breed-icons.test.js` … 「あそぶ」はアイコン／図鑑・紹介ページは写真、という新しい契約
- `tests/book-tiers.test.js`（新規）… 「？？？」0件・名前表示・無料/PRO の案内分岐・無料20種の一致
- `tests/i18n.test.js` … アプリが使う全 `t('…')` キーが12言語で解決すること（未定義キー0）
- `tools/build9-browser.py`（新規）… 実ブラウザE2E
- `README.md` … Build 9、図鑑の説明
- `docs/build-10-*.png` … E2E のスクリーンショット

## 3. 検証

- `npm test` … 94/94
- `node tests/drag-runtime.cjs buzz` … PASS
- `node tools/verify-ios-project.mjs` … 70/70
- `bash tools/preflight-local.sh` … 12言語・未定義キー0・20無料/110PRO・www 生成まで OK
- `python3 tools/build9-browser.py` … 27/27
  - 図鑑6ページ・130枚すべて実写サムネ（240px）が読み込まれ、**カード名130件すべて正式名称、「？？？」0件**
    （画面内テキストにも0件）
  - 未発見の無料猫（ミケ）: 上部バーも見出しも「ミケ」、¥300 の文言なし、無料案内＋「この猫であそぶ」、
    写真は640px
  - 未発見の PRO 猫（アメリカンワイヤーヘア）: 名前表示＋従来のプレミアム案内＋「プレミアムを見る」
  - 発見済みの猫: 従来どおりプロフィール表示
  - 「あそぶ」家猫24枚・大型ネコ科24枚: すべてキャンバス描画のイラスト、写真要素0
  - 猫の紹介ページ: 640px 実写のまま
  - 404 0件・コンソールエラー0件

## 4. 補足

- `docs/build-9-changes.md` は Build 8 の記録（当時のファイル名が1つ先）。本ファイルが Build 9 の記録。
- `docs/app-store.md` の「シルエットだけの未発見カード」というストア文面は Build 8 以降の実装と合っていない。
  ストア掲載文の更新は別判断なので、このビルドでは触っていない。

# Build 6 — 全画面スクロール・10ポーズのベクターアート・招き猫ステージの作り直し

トモアキさんから届いた `buzz-puzzle-posescroll/buzz-puzzle`（ZIP 同梱レポートは
`docs/pose-scroll-report.md`）を、Build 5（`0142222`）の本番リポジトリの上へマージし、
ビルド番号を **1.0.0 (6)** に上げた記録です。

届いた側のメタ表記は作成時点の「Build 2」に戻っていたため（`src/config.js`・`package.json`・
`project.pbxproj`・`README.md`・`tests/build.test.js`・`tools/verify-ios-project.mjs`）、
それらは採用せず Build 5 の「`src/config.js` の build と pbxproj を突き合わせる」検査を
そのまま残して番号だけ 6 に統一しました。Bundle ID・表示名・StoreKit 商品 ID・署名設定・
アイコン・ステージ数（735面・130種・12言語）・セーブ形式（`buzzpuzzle.v2`）は変えていません。

## 1. 全画面のスクロール（`capacitor.config.json` / `styles.css` / `src/main.js`）

- `ios.scrollEnabled` を両方の Capacitor 設定で `true` にし、WKWebView 側のネイティブ
  スクロールを許可。`contentInset: never` はそのまま。
- 画面共通のスクロール領域を追加：`body` を `100dvh` の縦フレックスにし、`.top` と `nav` を
  固定、`body > main` だけを `overflow-y: auto` + `touch-action: pan-y` +
  `-webkit-overflow-scrolling: touch` + `overscroll-behavior-y: contain` でスクロールさせます。
  固定ナビとセーフエリア分の `padding-bottom` は Build 5 の設定ページと同じ考え方で確保。
- 盤面・ドラッグ中のピースは `touch-action: none` のままなので、盤面のタッチ操作・
  ドラッグ・配置済みピースの返却（Build 5）は従来どおりです。
- 完了ダイアログ `#celebrate` は `max-height: calc(100dvh - 28px - safe-area)` と
  自身のスクロールを持ち、縦の短い端末でも画面外へはみ出しません。
- Build 5 の「設定を再描画してもスクロール位置を保つ」処理を全画面へ一般化しました。
  同じ画面を同じ引数で開き直したとき（パークのお気に入り絞り込み・図鑑の行など）は
  スクロール位置を維持し、別の画面へ移ったときは先頭から表示します。
  届いた版にあった `app.scrollTop = settingsScroll;` と `app.scrollTop = scrollTop;` の
  二重代入は1本に整理しています。

## 2. 10ポーズのベクターアート共有（`src/render/breed-icons.js` / `src/main.js`）

- `iconSVG(id, locked, pose)` に `pose`（0〜9）を追加し、品種の顔・毛色・毛柄・耳・尾は
  そのままに、体だけをポーズごとに組み直します（おすわり／立ち／伏せ／歩き／伸び／寝る／
  ジャンプ／ねらい／招き／毛づくろい）。毛柄は体の形にクリップして乗せるため、
  三毛・トラ・タビーなども体の模様が崩れません。写真アセットは追加していません。
- ねこパークと日替わりプレビューは、盤面スプライト（`drawSprite`）ではなく
  品種別ベクター（`drawBreedIcon`）で描くように統一。パークは
  おすわり→歩き→伏せ→寝る をタップで切り替え、日替わりはそのステージのポーズで表示します。
- 130種 × 10ポーズ = 1300バリアント。1種あたり10枚が互いに異なるSVGであることを
  テストとブラウザの両方で確認（`docs/build-6-ten-poses.png` はミケの10ポーズ）。

## 3. 招き猫ステージ `mike-8` の作り直し（`data/stages.js` / `data/legacy-beckon.js`）

- 招きポーズのベクターアートから 7×7 のプレイ可能マスクを起こし、6ピースで再構築
  （`revision: 1`）。生成スクリプトは `gen/revise_beckon.py`。
- 旧盤面は `data/legacy-beckon.js` に退避し、`stageForSavedBoard()` が進行中セーブの
  旧ジオメトリをそのまま再開できるようにしました（`legacy-intro` / `legacy-sitting` と同じ方式）。
- 変更したステージは `mike-8` の1面だけで、残り734面のID・形・正解・難易度は不変
  （`tests/breed-art.test.js` のジオメトリ基準ハッシュで確認）。

## 4. Build 4・5 の機能はそのまま

- Phase 10：ドラッグ中ゴーストの1回ラスタライズ＋`translate3d` 追従、置いたブロックで
  完成絵が見える表示 — 変更なし。
- Build 5：130種の品種別アイコン、設定スクロール、盤面外周線、配置済みピースの
  下トレイ返却操作 — 変更なし（`tests/return-drag.test.js` / `phase11-ui.test.js` 合格）。
- Build 5 で直した `tests/breed-icons.test.js` の「`www/sw.js` が無ければ
  `tools/make-www.mjs` を実行してから検査する」処理は、届いた版で元に戻っていたため
  **Build 5 版を維持**しています（`www/` を消したクリーン状態から `npm test` が通る条件）。
- `docs/build-3-changes.md`〜`build-5-changes.md` は保持。`.github/` は一切変更していません。

## 5. テスト（`tests/`）

- `tests/pose-scroll.test.js`（新規・3件）：全種10ポーズの相異なるオフラインSVG、
  共通スクロール領域と iOS スクロール有効化・ダイアログのオーバーフロー、
  `mike-8` の6ピース／旧セーブ再開／全消し。
- `tests/breed-art.test.js`：ジオメトリ基準を `mike-8` だけ `legacy-beckon` と差し替えて比較。
- `tests/phase11-ui.test.js`：設定のスクロール維持の検査を、全画面共通の
  スクロール位置保持（`scrollTop`）を見る形に更新。
- `tests/build.test.js`：期待ビルド番号を 6 に更新。

## 6. iOS・ストア契約（Build 5 から番号だけ 6 へ）

- Bundle ID `jp.signlink.BuzzPuzzle` / 表示名 `バズるパズル` / `DEVELOPMENT_TEAM = TGBNH8WJV6`
- `CURRENT_PROJECT_VERSION = 6`（Debug / Release とも）/ `MARKETING_VERSION 1.0.0`
- `ITSAppUsesNonExemptEncryption = false`・12言語・縦固定は維持
- `src/config.js` の `build: 6`、`package.json`・`README.md`・`tests/build.test.js` も 6 に統一

## 7. 反映時の検証（このリポジトリで実行）

```
rm -rf www && npm test              73/73 pass
node tools/verify-ios-project.mjs   69/69 pass
bash tools/preflight-local.sh       preflight OK
```

ブラウザ検証（Chromium・390×844 / 390×700・タッチ有効・`?e2e`、コンソールエラー0件）：

- パーク：8品種がポーズ別ベクターで描画され、タップで おすわり→歩き→伏せ→寝る に切替
- ミケの10ポーズが10種の異なるSVG（`undefined`/`NaN` なし）／別品種も同様
- `play`・`book`・`collection` が `main` 内でスクロールし、最終行が固定ナビに隠れない。
  同一画面の再描画で位置維持、別画面では先頭から
- `settings` は共通スクロール領域でスクロール
- `mike-8`：7×7盤面・6ピースが描画され、3ピース配置→残りも配置で全消し
- 日替わり：ポーズ別ベクターが表示。完了ダイアログは高さ700pxの画面でも内側で収まる

実機（iPhone）のタッチスクロール・ドラッグ感・描画速度は TestFlight で確認してください。

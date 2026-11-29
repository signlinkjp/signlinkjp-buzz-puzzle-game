# Build 5 — 品種別アイコン・Phase 11 UI修正・配置済みピースの返却操作

トモアキさんから届いた `BuzzPuzzle-Return.zip` を、Build 4（`5d15695`）の本番リポジトリへ
反映し、ビルド番号を **1.0.0 (5)** に上げた記録です。

ZIP の基点は `BuzzPuzzle-Icons.zip` で、ZIP 内のドキュメント（`breed-icons-update.md` /
`phase11-ui-fixes.md` / `return-drag-fix.md`）は ZIP 作成時点の表記「Build 2」のままです。
本リポジトリでは同じ内容を Build 4 の上に重ね、番号だけ 5 に統一しています
（ZIP 側で 2 に戻っていた `src/config.js`・`package.json`・`project.pbxproj`・
`tests/build.test.js`・`tools/verify-ios-project.mjs` のハードコードは採用せず、
Build 4 の「`src/config.js` の build と pbxproj を突き合わせる」検査をそのまま維持）。

Bundle ID・表示名・StoreKit 商品 ID・署名設定・アイコン・ステージデータ・セーブ形式は
Build 4 から変えていません。

## 1. 猫の品種別アイコン（`src/render/breed-icons.js` 新規）

- 130種の識別用イラストをコード生成のベクター描画に変更。既存の LOOKS / SPECIES を基に、
  毛色・毛柄・顔・耳・目・毛の長さ・尾・体格を品種ごとに補正します。
- 適用画面: ホームのヒーロー、オープニング、猫選択一覧と紹介、図鑑（未獲得はシルエット）、
  コレクションの種類・お気に入り、地域一覧、クイズ、大型猫チャレンジ、PRO 案内。
- 獲得済みの写真（WebP ポートレート）は従来どおり写真ギャラリー・完成画面・図鑑の鑑賞ボタンで
  使い、アイコンとは分離しています。新しい画像ファイルは追加していません。
- 表示したものだけデコードし、キャッシュ上限 48。画面遷移後の古い描画は破棄。
  新規モジュールは `tools/make-www.mjs` が `src/` ごとコピーするため、サービスワーカーの
  `ASSETS` にも自動で登録されます。
- 比較用シート: `docs/breed-icons-001-035.png` 〜 `docs/breed-icons-106-130.png`
  （アプリには同梱しません）。

## 2. Phase 11 — 設定・猫紹介・盤面境界線（`src/main.js` / `styles.css` / `src/render/art.js`）

- **設定**: `body.settings-page` を専用の縦スクロール領域にし、固定ナビと下部セーフエリア分の
  余白を確保。設定内で再描画してもスクロール位置を維持します。WKWebView 側の
  `scrollEnabled: false` は変更していません。
- **猫紹介**: おすわりを代表画像にし、アート枠を角丸の全面背景へ変更（`.play-cat-art`）。
- **盤面**: 配置済みピースの外周を「明るい太い下線＋濃い細い上線」の2パスで描き、
  暗い絵の上でも隣り合うピースの境目が読めるようにしました。選択時は紫、完成時はフェード。
  配置前後の色変化・ドラッグの rAF・ピースデータは変えていません。

## 3. 配置済みピースの返却操作（`src/main.js` / `styles.css`）

- 盤面下端から選択中プレビュー・ガイド・ピース一覧下端 +8 CSS px までを返却範囲にし、
  左右にも 12 CSS px の余裕を追加。ドラッグ画像の位置ではなく**指（ポインタ）の座標**で判定します。
- 対象は盤面から持ち上げた配置済みピースのみ（トレイからのドラッグは従来どおり）。
- 返却範囲では盤面吸着より返却を優先し、配置候補表示を消してトレイを
  `.return-target` で強調。範囲外へ戻る・キャンセル時は強調を解除します。
- 指を離した座標で再判定し、既存の取り外し処理（`remove()`）を使うため、
  選択・保存・取消・音・トレイ更新はそのまま。返却後は対象ピースが一覧で見える位置へスクロールします。
- レイアウトは変えず、outline と背景色だけで返却先を示します。

## 4. テスト（`tests/`）

- `tests/return-drag.test.js`（新規・4件）: 返却範囲の座標判定、吸着より返却が優先されること、
  強調の付け外し、トレイからのドラッグには適用されないこと。
- `tests/phase11-ui.test.js`（新規・3件）: 設定ページの専用スクロールと位置維持、
  猫紹介が識別アイコン＋既存写真の分離になっていること、盤面外周の2パス線と完成時フェード。
- `tests/breed-icons.test.js`（新規・4件）: 130種すべてのオフライン描画とシルエット、
  品種ごとの特徴、写真・盤面との描画系の分離、非同期デコード1回・キャッシュ・古い描画の破棄。
- `tests/build.test.js`: 期待ビルド番号を 5 に更新。

## 5. iOS・ストア契約（Build 4 から番号だけ 5 へ）

- Bundle ID `jp.signlink.BuzzPuzzle` / 表示名 `バズるパズル`
- `DEVELOPMENT_TEAM = TGBNH8WJV6` / `CODE_SIGN_STYLE = Automatic`
- `CURRENT_PROJECT_VERSION = 5`（Debug / Release とも）/ `MARKETING_VERSION 1.0.0`
- `src/config.js` の `build: 5`、`package.json`・`README.md`・`tests/build.test.js` の表記も 5 に統一
- `Info.plist` の `ITSAppUsesNonExemptEncryption = false`・12言語・縦固定は維持
- `assets/icon-1024.png` と `AppIcon.appiconset`（三毛ブロック猫）は ZIP 側でも変更なし
- `.github/` は変更なし。ライブの `.github/workflows/ios-testflight.yml` と
  `docs/ios-testflight.yml`、ZIP 同梱版は3者完全一致で、ワークフロー差し替えは不要

## 6. 反映時の検証（このリポジトリで実行）

```
npm test                              70/70 pass
node tests/drag-runtime.cjs buzz      PASS
node tools/verify-ios-project.mjs     69/69 pass（ios/App/App/public を消した状態）
bash tools/preflight-local.sh         preflight OK
npm run ios:sync                      www 生成 → cap sync ios 成功（public は確認後に削除）
ライブの TestFlight ワークフロー preflight を手元再現:
  syntax OK / data OK: 735 stages, 130 cats, 12 languages / product・i18n OK /
  icons OK / 69 iOS contract checks / web assets OK
```

ステージ数・ID・正解・図鑑・PRO 設定・セーブ形式（`buzzpuzzle.v2`）は変えていません。

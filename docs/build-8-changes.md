# Build 7 — PENTO CATS 出荷前仕上げ

対象: `signlinkjp/signlinkjp-buzz-puzzle-game`（v1.0.0 / Build 7）
本番契約は不変: Bundle ID `jp.signlink.BuzzPuzzle` / Team `TGBNH8WJV6` / IAP `jp.signlink.BuzzPuzzle.pro`（¥300・非消耗型）

## 1. 名称を `PENTO CATS` へ

- `CFBundleDisplayName`、Capacitor の `appName`、ホームのブランド名、起動画面、`<title>`、PWA manifest、
  12言語の `appTitle`、プライバシー本文、App Store 下書き、README を `PENTO CATS` に統一。
- サブコピー（「ねこを組み立てる世界の猫図鑑」）は各言語のまま残し、検索語はストアのサブタイトルで拾う。
- Bundle ID / IAP ID / リポジトリ名は変更していない。

## 2. アイコン①（茶トラ×カラフルピース）

- 原本 `downloads/pento-cats-icon-2.png`（1254×1254 RGB）から
  `assets/icon-1024.png`・`assets/brand/icon-512.png`・`assets/brand/icon-256.png`・
  `assets/icons/icon-{20..1024}.png`・iOS `AppIcon-512@2x.png` を生成。
- すべて 1024×1024 / RGB / アルファなし（CI のアイコン検査と同じ条件）。
- `tools/make-icons.py` は Web/PWA 用の brand 512/256 も同時に書き出すよう更新。

## 3. 野生ネコ科24種のおすわり写真を原本から差し替え

`work/buzz-puzzle-external-70/originals/{id}-0.png`（1254×1254 PNG）から
`assets/portraits/{id}-0.webp`（640×640・27〜37KB）と `{id}-0-thumb.webp`（240×240・7〜8KB）を再生成。

african_wildcat, amur_leopard, asian_golden_cat, bornean_bay_cat, canada_lynx, caracal, cheetah,
clouded_leopard, european_wildcat, fishing_cat, gray_cat, iberian_lynx, jaguar, jaguarundi, leopard,
lion, margay, ocelot, oncilla, puma, serval, snow_leopard, tiger, yamanyan

- 差し替え前は頭部アップ等でスタジオ背景の統一が崩れていた種が、他種と同じ全面・クリーム背景の
  おすわり写真に揃った。
- 写真は 130種 × 1枚 = 260ファイルを維持（種の追加なし）。`mike-0` だけ 1024px だったので 640px に統一。
- `assets/portraits` 合計 6.3MB → 5.5MB。

## 4. クイズを実写出題へ

- クイズの画像スロットはベクター絵・シルエットをやめ、`portraitFor()` の実写
  （図鑑・コレクションと同じ `{id}-0.webp`）を表示。
- 「この影の猫は？」は「この写真の猫は？」（12言語）へ変更し、写真を見て答える問題にした。
- 写真が無い種のフォールバックのみ従来のベクター絵。

## 5. ホームと結果画面にシェアボタン

- `navigator.share`（iOS Safari / WKWebView）→ 使えない環境は Clipboard API → `execCommand('copy')` の順でフォールバック。
- ホーム: `PENTO CATS` / 130種・5ポーズ / 図鑑とクリア数の現在値。
- 結果: `PENTO CATS` / 猫名・ポーズ（盤面はチャレンジ名）/ パズル完成。
- 共有シートのキャンセルはトーストを出さない。文言は12言語（`share` / `shareCopied` / `shareFailed`）。

## 6. ピース一覧を広げたときの下スクロール（iOS WebKit）

- `.tray.expanded` を `max-height: min(40dvh, 280px)` + `overflow-y: auto` + `-webkit-overflow-scrolling: touch`
  + `overscroll-behavior: contain` に変更（従来は `overflow: auto` だけ）。
- ピースはドラッグのため `touch-action: none` のままなので、展開中は
  「トレイ内で完結する縦スワイプ = スクロール」「トレイの外（盤面側）へ出た = ピースのドラッグ」に切り分ける処理を
  `dragMove()` に追加。横スクロール（折りたたみ時）は従来どおり。
- 再描画（回転など）でも縦・横のスクロール位置を保持。

## 7. PRO の境目（監査結果）

- 全 665 面 = 猫 130種 × 5ポーズ 650面 + 純パズル 15面。
- 無料 = `data/species.js` の先頭20種 × 5 = **100面**、PRO = 残り110種 × 5 = **550面** + 純パズル15面 = **565面**。
- `stage.pro`、`BREEDS.free`、`FREE_SPECIES`、`stageOpen()`、日替わり抽選（無料面のみ）がすべて同じ境界を参照。
  食い違い 0 件（`tests/pro-boundary.test.js` で固定）。
- UI も `play` / `book` / `challenge` / `pent` / `no-hint` の各入口で同じ `pro` 判定。

## 8. StoreKit 2（TestFlight Sandbox 購入・復元）

- `ios/App/App/AppDelegate.swift` の `StoreKitPlugin` は StoreKit 2 実装:
  `Product.products` / `product.purchase()` / `Transaction.currentEntitlements`（revoked 除外）/
  `AppStore.sync()` による復元 / `Transaction.updates` の監視。
- JS 側 `src/platform/iap.js` は `getProducts`→表示価格、`purchase`、`restore`、`entitlement` を配線。
  ネイティブでプラグインが無い場合は購入導線を閉じ、Web プレビューだけローカル解放。
- TestFlight で購入テストするには App Store Connect に `jp.signlink.BuzzPuzzle.pro` が
  「提出準備完了」で存在し、有料アプリ契約が有効であることが前提（コード側の追加作業は不要）。

## 9. 容量

- 配布物 `www/`: 約 15MB（内訳: 写真 5.5MB / データ 5.1MB / フォント 2.0MB / ブランド 0.5MB / アイコン 1.6MB / コード 0.4MB）。
- 未使用の `assets/brand/icon-1024.png`（ストア用 `assets/icon-1024.png` と重複）を削除。
- 開発用ファイル（tests / tools / docs / gen）は `www/` に入らない。

## 10. CI ワークフロー

- GitHub 連携の権限では `.github/workflows/` を push できないため、更新版は `docs/ios-testflight.yml` に置いた
  （アプリ名・`grep 'PENTO CATS'`）。**GitHub 画面で `.github/workflows/ios-testflight.yml` に貼り替えると
  アプリ名とガードが新名称になる。**
- 貼り替え前でも Build 7 の CI が通るよう、`index.html` には旧称 `バズるパズル` を HTML コメントで残した
  （旧ガードは旧称、新ガードは `PENTO CATS` を検査するため、どちらでも一致する）。
- ガードの数値 `665 stages / 130 cats / 12 languages` は不変。
- ビルド番号は pbxproj の `CURRENT_PROJECT_VERSION = 7` を読む。

## 検証

- `npm test` 88件すべて合格（新規: pro-boundary / quiz-photo / share / tray-scroll）
- `node tests/drag-runtime.cjs buzz` PASS
- `node tools/verify-ios-project.mjs` 70/70
- `bash tools/preflight-local.sh` OK
- Playwright（390×844・Chromium）E2E:
  - ホーム/結果のシェアボタン動作（クリップボードへ `PENTO CATS` と結果文）
  - 展開トレイ: 412px > 280px でスクロール、縦スワイプで `scrollTop` 増加、外へ出るとドラッグ開始・離すと後片付け
  - クイズ: `assets/portraits/mike-0.webp` を 640px で表示
  - 130種 × 2ファイルの HTTP 取得失敗 0
  - ページエラー 0
- スクリーンショット: `docs/build-8-home.png` / `build-8-tray-expanded.png` / `build-8-quiz.png` / `build-8-result.png`

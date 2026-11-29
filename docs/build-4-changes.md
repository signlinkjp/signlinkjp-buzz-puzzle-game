# Build 4 — Phase 10（ドラッグ刷新・置いたブロックの絵の見せ方）反映

`BuzzPuzzle-DogParity-Phase9.zip` を基準に作られた Phase 10 のパッケージを、
Build 3（`68dd812`）の本番リポジトリへ反映し、Build 番号を **1.0.0 (4)** に上げた記録です。
Bundle ID・表示名・StoreKit 商品 ID・署名設定・アイコン・ステージデータは Build 3 のまま変えていません。

## 1. ドラッグ操作（`src/main.js` / `styles.css`）

- トレイから持ち上げたピースと、盤面に置いてあるピースの両方で、ドラッグ中のゴーストを
  **現在のスケールで1回だけラスタライズ**し、以降は `translate3d` で `requestAnimationFrame`
  ごとに最新のポインタ位置へ追従させるようにしました（毎フレームの `drawPiece` をやめた）。
  ゴーストには 2px の余白を付け、拡大時の縁の欠けを防いでいます。
- 盤面の再描画は「最初のフレーム」または「スナップ先のマスが変わったとき」だけにしました。
- ドロップ時は最後のサンプルを同期でフラッシュしてから設置判定を行うため、指を離した位置と
  置かれる位置がずれません。
- キャンセル時は保留中のフレームとゴーストを破棄（`disposeDrag`）。`pointercancel` に加えて
  `lostpointercapture` でも中断し、ポインタ ID が一致しないイベントは無視します。
- ドラッグ中のピースは盤面の「埋まったマス判定」と輪郭描画から外すので、持ち上げた瞬間に
  下のマスが見えるようになります。

## 2. 置いたブロックの色（`src/render/art.js`）

- EASY / NORMAL のガイド付きプレイでは、トレイとドラッグ中は中立色のブロックのまま、
  **正しい位置に置いた瞬間に完成絵の色が現れる**ようにしました（盤面の絵をマスでクリップして
  重ねる方式。絵のないステージはインク色で表示）。
- HARD 以上（自分の絵で解く）とノーヒントモードの挙動は変えていません。

## 3. テスト（`tests/`）

- `tests/render-offline.test.js`: ガイド付きプレイの期待値を「置いたら完成絵が見える」に更新
  （盤面の画像2枚＝薄い下絵＋置いたマスのクリップ、という構成を検証）。
- `tests/drag-runtime.cjs`（新規）: `src/main.js` のドラッグ関数を `vm` 上で動かし、
  「1フレーム1サンプル」「ビットマップ生成は1回」「マスが変わらない間は盤面を描き直さない」
  「離したときに最後のサンプルを反映」「キャンセルとポインタ ID ガード」「後片付け」を検証。
  実行は `node tests/drag-runtime.cjs buzz`（`npm test` の対象外）。

## 4. iOS・ストア契約（Build 3 から変更なし、番号だけ 4 へ）

- Bundle ID `jp.signlink.BuzzPuzzle` / 表示名 `バズるパズル`
- `DEVELOPMENT_TEAM = TGBNH8WJV6` / `CODE_SIGN_STYLE = Automatic`
- `CURRENT_PROJECT_VERSION = 4`（Debug / Release とも）/ `MARKETING_VERSION 1.0.0`
- `src/config.js` の `build: 4`、`tests/build.test.js`・`README.md`・`package.json` の表記も 4 に統一
- `Info.plist` の `ITSAppUsesNonExemptEncryption = false` ほか 12 言語・縦固定は維持
- `assets/icon-1024.png` と `AppIcon.appiconset`（三毛ブロック猫）は ZIP 側でも変更なし
- `.github/` は変更なし（ZIP 同梱の `.github/workflows/ios-testflight.yml` とライブ版・
  `docs/ios-testflight.yml` は完全一致。ワークフロー差し替えは不要）

## 5. 反映時の検証（このリポジトリで実行）

```
npm test                              59/59 pass
node tests/drag-runtime.cjs buzz      PASS（ドラッグ実行時テスト）
node tools/verify-ios-project.mjs     69/69 pass（ios/App/App/public を消した状態）
bash tools/preflight-local.sh         preflight OK
npm run ios:sync                      www 生成 → cap sync ios 成功（public は確認後に削除）
ライブの TestFlight ワークフロー preflight を手元再現:
  syntax OK / data OK: 735 stages, 130 cats, 12 languages / product・i18n OK /
  icons OK / 69 iOS contract checks / web assets OK
```

ステージ数・ID・正解・図鑑・PRO 設定・セーブ形式（`buzzpuzzle.v2`）は変えていません。

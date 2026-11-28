# バズるパズル / Nekomino: Cat Puzzle

ねこを組み立てる、ピクセル×猫図鑑パズル。
高精細ピクセル猫のシルエットを、毛柄入りのブロックピースで埋めていく iOS アプリ
（Bundle ID `jp.signlink.BuzzPuzzle` / v1.0.0 Build 2）です。
`work/dog-puzzle-v02`（DogPuzzleWorld v0.2.0）と同等以上の遊び・見た目・操作性を目標に、
猫14種×5ポーズ＋大型ネコ科12ステージ＋ペントミノへ刷新しました。

- リポジトリ: https://github.com/signlinkjp/signlinkjp-buzz-puzzle-game
- プライバシーポリシー: [docs/privacy.md](docs/privacy.md)
- App Store 提出メモ: [docs/app-store.md](docs/app-store.md)
- TestFlight ワークフロー: [docs/ios-testflight.yml](docs/ios-testflight.yml)

## あそび

| モード | 内容 |
|---|---|
| あそぶ | 猫14種（ミケ・チャトラ・クロ・シロ・ハチワレ・サバトラ・キジトラ・グレー・サビ・シャム風・ペルシャ・メインクーン・ベンガル・スコティッシュフォールド）× 5ポーズ（おすわり・立ち・伏せ・歩き・伸び）＝ 70ステージ |
| 大型ネコ科チャレンジ | トラ・ライオン・チーター・ジャガー・ヒョウ・ユキヒョウ・ピューマ・サーバル・オセロット・マヌルネコ・カラカル・ヤマネコの12ステージ（PRO） |
| 猫図鑑 | 130種（家猫105＋大型ネコ科25）。発見した猫は名前・原産地・豆知識・獲得ポーズを表示。未発見はシルエット。 |
| コレクション | 仲間の猫・集めたポーズ・ステージ別の達成率 |
| ねこパーク | クリアした猫が緑の公園で歩き回る。タップすると鳴いて跳ねてハートが出る |
| ペントミノ | 12種のピースで長方形を埋める純パズル（10×6 無料／12×5・15×4 は PRO） |
| 日替わり | 日付ごとに1ステージ |
| クイズ | 図鑑から4択（名前・原産地・特徴・シルエット） |
| 設定 | 12言語、文字サイズ、BGM・効果音・振動、アニメーション軽減、プライバシー、購入の復元、セーブ移行 |

## 操作

- **ドラッグ**：トレイのピースを指で持ち上げると、指の上に浮いて置き場所が見える（フィンガーリフト）。
- **タップ配置**：ピースを選んで盤面をタップすると、近い置ける場所へ吸着する。
- **マグネットスナップ**：緑の点線プレビューが出た位置へ吸着（1マス強のあそび）。
- **回転・左右反転・上下反転**：ボタンで変形。ピースの毛柄も一緒に回る・反転する。
- **ピンチ拡大／パン**：拡大中は空白をドラッグで移動。右上の `−` / `＋` / `⤢` でも操作。
- **取り消し・取り外す・ヒント・やり直し**：ヒントは1ステージ3回。
- 置いたピースはタップで選択、ドラッグで移動、`取り外す` で手に戻る。

## 見た目

- 猫はセル空間で組み立てた **一体化したシルエット**（1セル＝4×4ドットの毛柄入り）。盤面の空きマスには完成猫のゴーストと輪郭を敷き、どこを埋めるかが一目で分かる。
- トレイ・ドラッグ中・配置済みのどの状態でも、ピースは**自分の毛柄**（三毛の斑・トラ縞・ロゼット・タキシード・ポイントなど）を表示する。回転・反転に合わせて絵柄も回る。
- 完成すると盤面のブロックがほどけて、高解像度のピクセル猫（6ドット/セル）に変わる。
- `gen/catpaint.py` がシルエット・毛柄・顔（目・鼻・ωの口・ひげ・ほお紅）・耳（立ち耳・折れ耳・房毛・丸耳）・尾（長い・短い・ふさふさ・房付き）を描き、`gen/build_data.py` がピースへ分割する。

## 構成

```
index.html                画面の外枠（オープニング／ヘッダー／main／タブ／ダイアログ）
styles.css                クリーム×珊瑚×緑のUI
src/
  main.js                 画面遷移・入力・進行・課金UI
  config.js               Bundle ID・商品ID・リポジトリ
  i18n.js                 12言語（locales.js 117キー＋猫版の追加キー）
  locales.js              12言語の基本文言
  audio.js                Web Audio 合成（鳴き声・吸着・ファンファーレ・BGM）
  storage.js              端末内保存
  platform/iap.js         StoreKit 2 ブリッジ（store / preview / unavailable）
  core/engine.js          ポリオミノ幾何（回転・反転・被覆判定）
  core/game.js            パズル状態（配置・変形・ヒント・もどす・復元）
  core/progress.js        解放条件・図鑑・クイズ・デイリー・コレクション
  render/art.js           盤面・ゴースト・ピース・スプライト描画
data/
  stages.js               生成データ（85ステージ＋正解＋スプライト）
  breeds.js               遊べる26種の情報
  species.js              130種の図鑑＋スプライト
gen/
  catpaint.py             猫のシルエット／毛柄／顔の描画
  content.py              130種の原産地・豆知識
  build_data.py           ピース分割・図鑑・ペントミノ生成
tests/
  stages.test.js          全ステージの被覆・連結・穴なし・図鑑
  game.test.js            配置・変形・ヒント・復元・PRO境界
  i18n.test.js            12言語のキー一致
  build.test.js           iOS契約・アイコン・秘匿情報
  e2e.cjs                 Playwright 実操作（タップ／ドラッグ／完成／パーク／図鑑／ペントミノ／クイズ／言語）
tools/
  make-www.mjs            Capacitor の webDir を作る
  verify-ios-project.mjs  iOS プロジェクトの契約チェック（67項目）
  preflight-local.sh      CI と同じ確認をローカルで
  serve.mjs               ローカルプレビュー
```

## コマンド

Node.js は `/workspace/work/node/node-v22.20.0-linux-x64/bin` を使います。

```sh
export PATH=/workspace/work/node/node-v22.20.0-linux-x64/bin:$PATH

npm test                             # 34 unit tests
node tools/verify-ios-project.mjs    # iOS契約 67 checks（www も生成）
node tools/make-www.mjs              # www/ を作る
node tools/serve.mjs 8080            # http://localhost:8080/
bash tools/preflight-local.sh
```

Playwright 実画面テスト（先にサーバーを起動）:

```sh
python3 -m http.server 8080 &
LD_LIBRARY_PATH=/workspace/work/chromelibs/root/usr/lib/x86_64-linux-gnu \
NODE_PATH=/workspace/work/dcd-b17/node_modules \
  node tests/e2e.cjs
```

ホーム → 猫選択 → 立ちポーズ → ヒント＋タップ配置 → ドラッグ（ゴースト）→ 完成演出 → ねこパーク →
猫図鑑130 → ペントミノ → クイズ → 言語切替まで実ポインタで通し、
`downloads/buzz-puzzle-v2-home.png`・`-play.png`・`-finish.png`・`-park.png`・`-book.png` を保存します。

## データの作り直し

```sh
python3 gen/build_data.py
```

- 猫14種 × 5ポーズ：シルエットを4〜10マスのピースへ分割し、正解配置と一緒に出力（必ず解ける）。
- 大型ネコ科12種：1ステージずつ（PRO）。
- ペントミノ3面：Exact Cover で正解を生成。
- 130種の図鑑：`data/species.js` の姿（LOOKS）から1匹ずつスプライトを生成。

## iOS

```
ios/App/App.xcodeproj        Xcode プロジェクト（Build 2 / MARKETING_VERSION 1.0.0）
ios/App/App/AppDelegate.swift  StoreKit 2 プラグイン（jp.signlink.BuzzPuzzle.pro）と BuzzAudio
ios/App/App/Info.plist       CFBundleDisplayName = バズるパズル / 12言語 / 縦固定 / 非該当暗号
ios/App/CapApp-SPM           Capacitor 8.6.2（Swift Package）
assets/icon-1024.png         1024×1024 RGB（アルファなし）
```

TestFlight は `docs/ios-testflight.yml` を GitHub の `.github/workflows/` に貼り付け、
`confirm_bundle_id` に `jp.signlink.BuzzPuzzle` を入れて実行します。ビルド番号は pbxproj から読み取ります。

## メモ

- GitHub への push と TestFlight 発火はメイン側で行います。
- プレミアムの Web プレビューでは購入がその場で解放になりますが、テスト購入の注記は表示しません。
  ネイティブで StoreKit プラグインが無い場合は解放されません。
- 効果音・BGM・絵はすべてアプリ内で生成（外部素材・CDNなし）。文字は M PLUS Rounded 1c を同梱。
- `?e2e` を付けたときだけ、Playwright 用の小さな操作フック（`window.__e2e`）が有効になります。通常起動では無効です。

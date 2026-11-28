# バズるパズル / Nekomino: Cat Puzzle

ねこを組み立てる、ペントミノ×猫図鑑パズル。
こねこパズルで完成させた猫が **1このピース** になり、ジャガー・チーター・トラ・ライオンへ合体していく
2段階パズルです。Capacitor 8 の iOS アプリ（Bundle ID `jp.signlink.BuzzPuzzle` / v1.0.0 Build 2）として
そのまま TestFlight に出せる構成です。

- リポジトリ: https://github.com/signlinkjp/signlinkjp-buzz-puzzle-game
- プライバシーポリシー: [docs/privacy.md](docs/privacy.md)
- App Store 提出メモ: [docs/app-store.md](docs/app-store.md)
- TestFlight ワークフロー: [docs/ios-testflight.yml](docs/ios-testflight.yml)

## 遊び

1. **こねこパズル（26ステージ）** — 猫のシルエットを4〜6マスのピースに切り分けた問題。ピースを回転・反転し、ドラッグかタップで置いて完成させる。
2. **合体！大型ネコ科（6ステージ）** — 図鑑に登録した猫がそのまま1このピースになる。ヤマネコ → ジャガー → チーター → トラ → ライオン → ユキヒョウの順に、猫たちを組み合わせて大きな猫を作る。

### 操作（Build 2 で刷新）

- **フィンガーリフト**：ドラッグ中のピースは指の 84px 上に浮くので、親指でマス目が隠れない。
- **マグネットスナップ**：指が 1 マスずれていても、置ける位置が近くにあれば緑の枠で吸着プレビューを出し、離すとそこへ着地する。
- **タップ配置**：トレイで選んだピースは、盤面をタップした位置に一番近い置ける場所へスナップして置ける。置けなければ軽く揺れて知らせる。
- **1回タップで選択／もう一度タップで90度回転**（「まわす」「うらがえす」ボタンも併用可）。
- **置いたピースをタップで手に戻す**。そのままドラッグすれば移動し直せる。

一度クリアした猫は図鑑に残り、合体ステージのピースとして再利用されます。ヒント3回・もどす・手数/タイム記録・星3段階。

## 収録内容

| 項目 | 内容 |
|---|---|
| ステージ | 26 こねこ + 6 合体 = **32**（すべて正解配置つきで必ず解ける） |
| 図鑑 | **130種**（家猫105 + 大型ネコ科25）。フィルター・達成率・詳細カード（生息地/特徴/レア度/鳴き声） |
| 言語 | ja, en, zh-Hans, zh-Hant, ko, es, pt, fr, de, it, th, id の **12言語**（キー欠け0） |
| 文字サイズ | 標準 / 大 / 特大 |
| 音 | 猫の鳴き声・ピース吸着・完成ファンファーレ・BGM（すべてWeb Audio合成）。BGM/効果音/振動を個別にオンオフ |
| オープニング | 3秒・スキップ可 |
| 無料枠 | 基本のねこ10ステージ + 最初の合体 + 図鑑 + デイリー |
| プレミアム | `jp.signlink.BuzzPuzzle.pro`（非消耗型 ¥300）: 世界のねこ16ステージ、大型ネコ科5チャレンジ、全図鑑カード、カスタムパズル（+1ピースの上級カット） |

## 見た目

- プレイ中は **マス目（凹みスロット）が主役**。各セルに「完成したときの毛色」を薄く敷き、どのマスが空いているかを 0.1 秒で読める。
- 完成すると、ブロックが **ピクセルブロック猫** に変身する（毛色タイル＋太い輪郭＋ピクセルの目・鼻・ひげ）。
- 毛柄はトラ縞・ロゼット（ジャガー/ヒョウ）・スポット（チーター）・三毛・タキシード・ポイント・長毛など45種のプリセット。
- 完成した瞬間、盤面のブロックが毛並みに溶けて、顔（目・鼻・口・ひげ・ほお紅）がポップする。
- 図鑑カード・勝利画面・プレミアム画面は同じ画家（`src/render/art.js`）で描画。

## 構成

```
index.html              画面（タイトル / ホーム / ゲーム / 図鑑 / 設定 / ルール / プレミアム）
styles.css              UI（M PLUS Rounded 1c をローカル同梱）
src/
  main.js               画面遷移・入力・進行・課金UI
  locales.js            12言語の文言（158キー × 12）
  i18n.js               言語判定・フォールバック
  audio.js              Web Audio 合成（鳴き声 / 吸着 / ファンファーレ / BGM）
  storage.js            端末内保存
  platform/iap.js       StoreKit 2 ブリッジ（store / preview / unavailable）
  core/geometry.js      ポリオミノ幾何（回転・反転・配置判定）
  core/game.js          パズル状態（配置・回転・反転・ヒント・もどす・星）
  core/progress.js      解放条件・図鑑・デイリーチャレンジ
  render/art.js         色ユーティリティ・頭の位置計算（旧ベクター猫アートも残置）
  render/pixelcat.js    ピクセルブロック猫（毛色モザイク・ピクセル顔・輪郭）
  render/board.js       盤面・凹みスロット・ブロック・背景・サムネイル
data/
  stages.js             生成データ（32ステージ + 正解 + カスタム用ピース）
  species.js            130種の図鑑 + 45の見た目プリセット
gen/
  poses.py              猫のシルエット（ポリオミノ）
  species.py            図鑑マスタ・ステージ計画
  build_data.py         切り分け＋合体盤面の生成（正解つき）
tests/
  stages.test.js        全ステージの完全敷き詰め・図鑑・解放
  i18n.test.js          12言語のキー一致・言語判定
  build.test.js         Bundle ID / 商品ID / アイコン / 秘匿情報
  game.test.js          配置・回転・ヒント・もどす・星・解放
  e2e.cjs               Playwright 実画面プレイ（フィンガーリフト／マグネット／タップ回転／完成変身）
tools/
  make-www.mjs          Capacitor の webDir を作る
  verify-ios-project.mjs iOS プロジェクトの契約チェック（58項目）
  preflight-local.sh    CI と同じ確認をローカルで
  make-icons.py         アイコン全サイズ生成
  serve.mjs             ローカルプレビュー
ios/                    Capacitor 8 iOS プロジェクト（Bundle ID jp.signlink.BuzzPuzzle）
docs/                   プライバシー・App Store メモ・TestFlight ワークフロー
```

## コマンド

Node.js は `/workspace/work/node/node-v22.20.0-linux-x64/bin` を使います。

```sh
export PATH=/workspace/work/node/node-v22.20.0-linux-x64/bin:$PATH

npm test                    # 30 unit tests（ステージ・i18n・ゲーム・ビルド）
node tools/verify-ios-project.mjs   # iOS 契約 58 checks（www も生成）
node tools/make-www.mjs      # www/ を作る
node tools/serve.mjs 8080    # http://localhost:8080/ でプレビュー
bash tools/preflight-local.sh
```

Playwright 実画面テスト:

```sh
LD_LIBRARY_PATH=/workspace/work/chromelibs/root/usr/lib/x86_64-linux-gnu \
  node tests/e2e.cjs
```

タイトル → こねこパズル（ドラッグ＋タップ）→ 合体パズル → 図鑑130枚 → 言語/文字サイズ → プレミアム購入まで
実ポインタで通し（フィンガーリフト／マグネットスナップ／タップ回転／置いたピースの持ち上げ／完成変身／合体／図鑑／設定／課金）、`downloads/buzz-puzzle-b2-play.png`・`buzz-puzzle-b2-drag.png`・`buzz-puzzle-b2-morph.png`・`buzz-puzzle-b2-done.png`・`buzz-puzzle-b2-held.png` を保存します。

## データの作り直し

```sh
python3 gen/build_data.py
```

- こねこパズル: 猫のシルエットを指定サイズのピースに **切り分け**、正解配置と一緒に出力（必ず解ける）。
- 合体盤面: 完成した猫ピースを **寄せ集めて** 盤面を作り、和集合を正解として出力（必ず解ける）。焼きなましで、詰まりすぎない形に整える。
- ピースは回転・反転した向きでお皿に出すので、プレイヤーが回して戻す必要があります。

## iOS

```
ios/App/App.xcodeproj        Xcode プロジェクト（Build 2 / MARKETING_VERSION 1.0.0）
ios/App/App/AppDelegate.swift  StoreKit 2 プラグイン（jp.signlink.BuzzPuzzle.pro）と BuzzAudio を明示登録
ios/App/App/Info.plist       CFBundleDisplayName = バズるパズル / 12言語 / 縦固定 / 非該当暗号
ios/App/CapApp-SPM           Capacitor 8.6.2（Swift Package）
assets/icon-1024.png         1024×1024 RGB（アルファなし）
```

TestFlight は `docs/ios-testflight.yml` を GitHub の `.github/workflows/` に貼り付け、
`confirm_bundle_id` に `jp.signlink.BuzzPuzzle` を入れて実行します。ビルド番号は pbxproj から読み取ります。

## メモ

- このフォルダの状態では GitHub への push と CI 発火はまだ行っていません（リポジトリ `signlinkjp/signlinkjp-buzz-puzzle-game` は確定済み）。
- プレミアムの Web プレビューでは購入が「その場で解放」になりますが、テスト購入の注記は表示しません。ネイティブで StoreKit プラグインが無い場合は解放されません。
- 効果音・BGM・絵はすべてアプリ内で生成（外部素材・CDNなし）。

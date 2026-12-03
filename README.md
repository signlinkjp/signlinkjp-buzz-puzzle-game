# PENTO CATS / PENTO CATS

ねこを組み立てる、ピクセル×猫図鑑パズル。
高精細ピクセル猫のシルエットを、毛柄入りのブロックピースで埋めていく iOS アプリ
（Bundle ID `jp.signlink.BuzzPuzzle` / v1.0.1 Build 10）です。
`DogPuzzleWorld v0.4.0` の描画方式（連続座標で描いた絵から「高精細イラスト用ドット」と
「毛柄入りの盤面セル」を同時に生成する `art()`）を取り込み、**全130種×5ポーズ（650面）＋
ペントミノ15面**、無料20種・PRO110種、1種1枚の写真という構成に刷新しました。猫の絵は `gen/catart.py` が 16×12 の連続座標に楕円・カプセル・
ベジェで描き、1セル＝4×4ドットの毛柄と、図鑑・完成演出用の高精細スプライトを同じ絵から作ります。

- リポジトリ: https://github.com/signlinkjp/signlinkjp-buzz-puzzle-game
- プライバシーポリシー: [docs/privacy.md](docs/privacy.md)
- App Store 提出メモ: [docs/app-store.md](docs/app-store.md)
- TestFlight ワークフロー: [docs/ios-testflight.yml](docs/ios-testflight.yml)
- Build 4 の変更点: [docs/build-4-changes.md](docs/build-4-changes.md)
- Build 5 の変更点: [docs/build-5-changes.md](docs/build-5-changes.md)
- Build 10（v1.0.1 初級クリアで中級解放・PRO ¥200）: [docs/build-11-changes.md](docs/build-11-changes.md)
- Build 9 の変更点: [docs/build-10-changes.md](docs/build-10-changes.md)
- Build 8 の変更点: [docs/build-9-changes.md](docs/build-9-changes.md)
- Build 7 の変更点: [docs/build-8-changes.md](docs/build-8-changes.md)
- v1.1 カタログ再構成（130種×5ポーズ・無料20種）: [docs/build-7-changes.md](docs/build-7-changes.md)

## あそび

| モード | 内容 |
|---|---|
| あそぶ | 全130種 × 5ポーズ（おすわり・立ち・伏せ・歩き・寝る／ミケは招き）＝ 650ステージ。**最初の20種＝100面が無料**、残り110種＝550面がPRO。**おすわりは4〜6ピースの入門**から始まり、ポーズごとに EASY→NORMAL→HARD→EXPERT→MASTER と段階的に増えます |
| 世界地図 | 描きおろした世界地図に10地域のピン。地域ごとに発見済みの猫と国旗を集計し、地域をひらくと図鑑カードが並ぶ |
| チャレンジ | 大型ネコ科25種125面・ペントミノ15（すべてPRO）・猫ごとの5ポーズ制覇に加え、ヒントなしで最少操作を競うノーヒントチャレンジ（105面） |
| 大型ネコ科チャレンジ | トラ・ライオン・チーター・ジャガー・ヒョウ・ユキヒョウ・ピューマ・サーバル・オセロット・マヌルネコ・カラカルなど25種×5ポーズ＝125面（すべてPRO） |
| 猫図鑑 | 130種（家猫105＋大型ネコ科25）。全130種を実際の写真カードで一覧表示し、未発見でも**正式名称**を表示（写真から拡大鑑賞できる）。発見した猫は名前・原産地・豆知識・獲得ポーズを表示。 |
| コレクション | 仲間の猫・集めたポーズ・ステージ別の達成率 |
| ねこパーク | クリアした猫が緑の公園で歩き回る。タップで鳴いて跳ねてハート。名前をつける・お気に入り（★）・お気に入りだけ表示・一緒に走る・獲得ポーズを選んで飾る・花壇/木/ベンチ/池/猫小屋などの飾りを左右中央に配置 |
| ペントミノ | 12種のピースで長方形3面（10×6・12×5・15×4、すべて PRO）と、**猫型60マス12面**（12種を1回ずつ使って猫のシルエットを埋める） |
| 実績 | 14個のバッジ（はじめての猫・10/50/100ステージ・全ポーズ・コンプリート・大型ネコ科・図鑑25種・ペントミノ・3解答・日替わり・ノーヒント・クイズ・プレミアム） |
| ホーム | ヒーローカードに前回のステージと「操作を練習」、11枚のメニューカード、下部4タブ |
| 日替わり | 日付ごとに1ステージ |
| クイズ | 図鑑から4択。入門（名前・原産地・特徴）と上級（＋なかま・地域・レア度・国旗）。写真を見て答える |
| 設定 | 12言語、文字サイズ3段階、ピースの高さ・吸着感度、BGM・効果音・振動、アニメーション軽減、プライバシー、購入の復元、セーブ移行 |

## 操作

- **ドラッグ**：トレイのピースを指で持ち上げると、指の上に浮いて置き場所が見える（フィンガーリフト）。
- **タップ配置**：ピースを選んで盤面をタップすると、近い置ける場所へ吸着する。
- **マグネットスナップ**：緑の点線プレビューが出た位置へ吸着（1マス強のあそび）。
- **回転・左右反転・上下反転**：ボタンで変形。ピースの毛柄も一緒に回る・反転する。
- **ピンチ拡大／パン**：拡大中は空白をドラッグで移動。右上の `−` / `＋` / `⤢` でも操作。
- **取り消し・取り外す・ヒント・やり直し**：ヒントは1ステージ3回。
- 置いたピースはタップで選択、ドラッグで移動、`取り外す` で手に戻る。

## 見た目

- 猫は 16×12 の**連続座標**に「頭・耳・ほお・胸・胴・腿・脚・肉球・しっぽ」を楕円／カプセル／ベジェで重ねて描き、シルエットは常にひとつながりで穴なし（`_largest`→`_fill_holes`）。盤面セルはその絵を 4×4 ドットで切り出したものなので、ピースの毛柄・目・耳がそのまま見える。
- 盤面の空きマスには完成猫の**灰色ゴースト**を敷き、どこを埋めるかが一目で分かる。
- トレイ・ドラッグ中・配置済みのどの状態でも、ピースは**自分の毛柄**（三毛の斑・トラ縞・ロゼット・タキシード・ポイントなど）を表示する。回転・反転に合わせて絵柄も回る。
- 完成すると盤面のブロックがほどけて、高解像度のピクセル猫（6ドット/セル、輪郭付き）に変わる。
- `gen/catpaint.py` がシルエット・毛柄・顔（目・鼻・ωの口・ひげ・ほお紅）・耳（立ち耳・折れ耳・房毛・丸耳）・尾（長い・短い・ふさふさ・房付き）を描き、`gen/build_data.py` がピースへ分割する。

## 難易度カーブと分割の多様性

- おすわり＝4〜6ピース（EASY）、招き＝6〜9、立ち＝8〜11、毛づくろい＝10〜13、伏せ＝11〜14、
  歩き＝13〜16、伸び＝15〜18、寝る＝18〜21、ジャンプ＝20〜24、ねらい＝24〜28（MASTER）。
- ピースは4〜6マス（補助として3マス・まれに2マス）。5マスのペントミノ形を優先します。
- 同じポーズ・同じピース数の盤面でも分割が似ないよう、生成時に候補を比較して選び、
  `python3 scripts/puzzle-diversity.py` で監査できます（結果は `docs/puzzle-diversity.json`）。

## 構成

```
index.html                画面の外枠（オープニング／ヘッダー／main／タブ／ダイアログ）
styles.css                クリーム×珊瑚×緑のUI
src/
  main.js                 画面遷移・入力・進行・課金UI
  config.js               Bundle ID・商品ID・リポジトリ
  i18n.js                 12言語（locales.js 117キー＋猫版の追加キー約180）
  locales.js              12言語の基本文言
  audio.js                Web Audio 合成（鳴き声・吸着・ファンファーレ・BGM）
  storage.js              端末内保存
  platform/iap.js         StoreKit 2 ブリッジ（store / preview / unavailable）
  core/engine.js          ポリオミノ幾何（回転・反転・被覆判定）
  core/game.js            パズル状態（配置・変形・ヒント・もどす・復元）
  core/progress.js        解放条件・図鑑・世界地図・実績・クイズ・デイリー・コレクション
  render/art.js           盤面・ゴースト・ピース・スプライト描画
data/
  stages.js               生成データ（167盤面＋正解＋スプライト）
  breeds.js               遊べる26種の情報
  species.js              130種の図鑑＋46毛柄ぶんの共通スプライト
gen/
  catart.py               猫のシルエット／毛柄／顔／10ポーズの描画（art() と image()）
  content.py              130種の原産地・豆知識
  build_data.py           ピース分割・図鑑・ペントミノ生成
tests/
  stages.test.js          全ステージの被覆・連結・穴なし・猫型60マス・図鑑・地図・実績
  game.test.js            配置・変形・ヒント・復元・PRO境界
  i18n.test.js            12言語のキー一致
  build.test.js           iOS契約・アイコン・秘匿情報
  e2e.cjs                 Playwright 実操作（ホーム／練習／タップ／ドラッグ／拡大／完成／パーク／図鑑／世界地図／チャレンジ／実績／ペントミノ／猫型／クイズ／言語）
tools/
  make-www.mjs            Capacitor の webDir を作る
  verify-ios-project.mjs  iOS プロジェクトの契約チェック（68項目）
  preflight-local.sh      CI と同じ確認をローカルで
  serve.mjs               ローカルプレビュー
```

## コマンド

Node.js は `/workspace/work/node/node-v22.20.0-linux-x64/bin` を使います。

```sh
export PATH=/workspace/work/node/node-v22.20.0-linux-x64/bin:$PATH

npm test                             # 38 unit tests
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

ホーム → 操作を練習 → 猫選択 → 10ポーズ → ヒント＋タップ配置 → ドラッグ（ゴースト）→ 拡大／パン →
完成演出 → ねこパーク → 猫図鑑130 → 世界地図 → チャレンジ → 実績 → ペントミノ → 猫型60マス → クイズ →
言語切替まで実ポインタで通し、`downloads/buzz-puzzle-v3-*.png`（home / play / finish / park / book /
map / challenge / achievements / pent / pent-cat …）を保存します。

## データの作り直し

```sh
python3 gen/build_data.py
```

- 猫14種 × 10ポーズ：シルエットを **指定したピース数**（4〜28）へ Exact Cover で分割し、正解配置と一緒に出力（必ず解ける）。分割は `scripts/puzzle-diversity.py` で全ステージを比較し、回転・反転・平行移動で同一の分割0組、ピース構成の重複0組、形状・面積・隣接の類似度0.60以上0組を確認しています。
- 大型ネコ科12種：1ステージずつ（PRO、23〜28ピース）。
- ペントミノ3面＋猫型60マス12面：12種を1回ずつ使う正解を Exact Cover で生成。猫型は輪郭・連結・穴なしを検査して採用。
- 130種の図鑑：毛柄（LOOKS）46種ぶんの共通スプライトを1つずつ生成し、同じ毛柄の猫で共有。

## iOS

```
ios/App/App.xcodeproj        Xcode プロジェクト（Build 10 / MARKETING_VERSION 1.0.1）
ios/App/App/AppDelegate.swift  StoreKit 2 プラグイン（jp.signlink.BuzzPuzzle.pro）と BuzzAudio
ios/App/App/Info.plist       CFBundleDisplayName = PENTO CATS / 12言語 / 縦固定 / 非該当暗号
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
- Web版は初回オンライン読み込み後、HTML・JavaScript・CSS・図鑑・ステージデータ・フォント・アイコンをService Workerで端末に保存し、通信がない状態でも起動できます。更新時は内容ハッシュで新しいキャッシュへ切り替えます。
- `?e2e` を付けたときだけ、Playwright 用の小さな操作フック（`window.__e2e`）が有効になります。通常起動では無効です。

## Current catalogue (v1.1)

See [docs/build-7-changes.md](docs/build-7-changes.md) for the 130-cat × 5-pose catalogue, the free 20 / PRO 110 split, one photo per cat and the verification that ships with it. Earlier sections describe historical versions.

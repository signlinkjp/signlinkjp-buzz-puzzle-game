# Build 10（v1.0.1）— 初級クリアで中級解放・PRO ¥200

対象: `signlinkjp/signlinkjp-buzz-puzzle-game`（Version 1.0.1 / Build 10）
本番契約: Bundle ID `jp.signlink.BuzzPuzzle` / Team `TGBNH8WJV6` / IAP `jp.signlink.BuzzPuzzle.pro`（**¥200**・非消耗型）

## 1. 初級クリアで中級解放（PENTOシリーズ統一ルール）

| 区分 | 中身 | 条件 | 価格 |
|---|---|---|---|
| 初級 | 1〜20番の猫・5ポーズ＝**100盤面** | 最初から | 無料 |
| 中級 | 21〜40番の猫・5ポーズ＝**100盤面** | **初級100盤面をすべてクリア** | 無料 |
| 上級＋図鑑 | 残り90種（550盤面）・大型ネコ科125・ペントミノ／猫型15・**図鑑130種すべて** | — | PRO |

- 既存の無料盤面は1枚も減らしていません（増えるだけ）。
- `data/catalog-rules.js` に `INTERMEDIATE_SPECIES`（21〜40番）を追加。`src/core/progress.js` が
  `stageTier()` / `beginnerCleared()` / `intermediateOpen()` / `stageOpen()` を持ち、
  画面（`src/main.js`）はその1か所だけを読む。
- 未解放の中級猫には「中級」バッジ、その猫のページには「初級を全クリアで解放されます（無料）」。
- 「あそぶ」「プレミアム」画面に初級の進み具合（例: 初級を全クリアで中級解放 · 42/100）を表示。

## 2. PRO価格 ¥300 → ¥200

- `src/config.js` `iap.price`、12言語の `proUnlockNote`、`src/main.js` の価格表示（StoreKitのローカライズ価格が優先）を¥200に更新。
- App Store Connect の IAP 価格スケジュールも JPN基準 ¥200（他テリトリーは自動で同等水準）に更新済み。

## 3. 検証

```
npm test                      # 99 tests（中級ルール5本を含む）
node tools/make-www.mjs       # www 生成
```

- `tests/intermediate-tier.test.js` が境界を固定（初級100／中級100、1枚足りなければ開かない、PROは全部開く、図鑑・大型ネコ科・純パズルは中級解放後も閉じたまま）。
- `tests/build.test.js` は Version 1.0.1 / Build 10 / ¥200 を検査。

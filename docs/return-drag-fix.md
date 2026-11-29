# 配置済みピースの返却操作改善

基点: BuzzPuzzle-Icons.zip。Version / Build、盤面・画像データ、PRO契約は変更しない。

- 盤面下端から選択中プレビュー・ガイド・フィルタ・ピース一覧下端+8 CSS px までを返却範囲にする。左右も12 CSS pxの余裕を追加。
- 返却範囲はドラッグ画像の持ち上げ位置ではなく指（ポインタ）の座標で判定する。配置済みピースを盤面から持ち上げた場合のみ適用。
- 返却範囲では盤面吸着より返却を優先し、配置候補表示を消して選択欄を強調。外へ戻ったりキャンセルしたりした場合は強調を解除。
- 指を離す時の座標で再判定し、既存の取り外し処理を利用するため、選択・保存・取り消しを維持。返却後は対象ピースが一覧で見える位置へ移動。
- ドラッグ画像の再利用、requestAnimationFrame、配置前後の色、ズーム、パズルデータは従来どおり。

検証: node --test tests/return-drag.test.js 4/4、npm test 70/70、node tests/drag-runtime.cjs buzz PASS、node tools/verify-ios-project.mjs 69/69。配布用www再生成。Chromium起動成功、ページ遷移はERR_BLOCKED_BY_ADMINISTRATORにより未実施。iPhone実機・WebKit・フレームレート未確認。正式ビルド、署名、Push、Apple送信なし。

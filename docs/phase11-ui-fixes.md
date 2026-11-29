# Phase11 — 設定・猫紹介・盤面境界線（修正のみ）

基点: BuzzPuzzle-Phase10-DragOnly.zip。Version 1.0.0 / Build 2、購入契約、全735面、セーブ形式、ドラッグ処理は変更しない。

- 設定: settings-page 専用の縦スクロール領域。固定ナビ・下部セーフエリア分の余白。設定内再描画時はスクロール位置を維持。WKWebView の既存ネイティブ scrollEnabled 設定は変更しない。
- 猫紹介: おすわりを代表画像に変更し、ミケでは既存の AI 生成写真風 WebP サムネイルを使う。画像ロード失敗時はキャンバスにフォールバック。画像の追加なし。紹介画像を閲覧しても獲得フラグは変化しない。
- 盤面: 配置済みピースの外周に明るい太い下線と濃い細い上線を重ねる。選択時は紫、完成時はフェードアウト。配置前後の色変化、ドラッグの rAF、ピースデータは変更しない。

検証: `bash tools/preflight-local.sh` 62/62 テスト、69/69 iOS静的検査、735面正解、www再生成。`node tests/drag-runtime.cjs buzz` PASS。Phase10の既存ファイルとのバイト比較で変更対象7ファイルのみ（www含む）。ブラウザ実行は localhost へのアクセスが ERR_BLOCKED_BY_ADMINISTRATOR で失敗。iPhoneで設定のタッチスクロールと境界線の見やすさを要確認。正式ビルド・署名・GitHub Push・Apple送信は実施なし。

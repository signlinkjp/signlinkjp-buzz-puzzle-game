# Phase10 — drag and placement color only (no build bump)

- Source baseline: BuzzPuzzle-DogParity-Phase9.zip.
- Drag ghost for tray and placed pieces is rasterized once at current scale; translate3d follows latest pointer position via requestAnimationFrame. Board refresh occurs on first frame or changed snap target. Drop flushes last sample synchronously; cancellation cleans up pending frame/ghost.
- EASY/NORMAL guided play: neutral tray and drag, destination art revealed on valid placement. HARD+ own artwork, no-hint and pure puzzle behavior retained.
- 59 existing/updated tests pass; separate tests/drag-runtime.cjs buzz passes; 69/69 iOS static checks pass. Browser navigation blocked by administrator; no device FPS measurement.
- No stage, save, product, app version, build number or signing changes. www static assets refreshed only. No Xcode, IPA, upload, Push or Actions.

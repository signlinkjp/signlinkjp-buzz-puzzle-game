# Buzz Puzzle — Dog Puzzle World Build 3 alignment, phase 1

Base: user-supplied buzz-puzzle-source-updated.zip. Reference: DogPuzzleWorld-Build3-publish.zip. No release version/build change; no GitHub push or Actions. Existing 167 stages, stage IDs, solutions, localization, save data and StoreKit contract retained. The Dog Build 3 source itself uses a neutral empty grid, so the pale pixel-art guide in normal mode follows the requested updated interaction rather than copying that old visual literally. No-hint mode uses neutral grid and single-color pieces in tray, preview, drag and board. Placed regular pieces use their own ink instead of target-location ink; completed non-challenge boards fade seams. Reduced-motion completion no longer exits before opening dialog. WWW now includes release-workflow-required 1024 icon; generated worker serves navigation and cached assets from its own cache generation. Preview server now serves generated WWW (not source root lacking sw.js).

## Verification
- Node v22.16.0, baseline 38/38; after changes 41/41 (three new mocked canvas/service worker tests).
- iOS static preflight 69/69; this is not a signed build or simulator test.
- Chromium real-browser navigation to loopback was refused by environment (ERR_BLOCKED_BY_ADMINISTRATOR). Offline behavior tested with mocked Cache Storage and fetch, not actual browser or iPhone. Reduced-motion fix is code-reviewed, not runtime-verified.
- Photo-realistic portraits not added; 140 domestic-cat + 12 large-cat stages retain original artwork. The 15 geometric/cat-shape challenge boards are unchanged. Next: individual portrait assets by species/pose, catalog and full-screen viewer, offline asset checks, real browser and iPhone tests.

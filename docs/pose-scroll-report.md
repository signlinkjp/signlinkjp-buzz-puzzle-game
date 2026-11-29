# Pose consistency and scroll fixes
Base: BuzzPuzzle-Return.zip. No build/version changes, no signing/push.
- Enabled native iOS webview scrolling in both Capacitor configs, added common main scroll viewport with fixed nav clearance, and dialog overflow. Board and piece touch handlers unchanged.
- Park and daily preview share breed-specific vector art with 10 pose variants. No photo assets added. 1300 SVG variants tested structurally, representative calico visual preview only; not all visually inspected. Photos are unchanged.
- Rebuilt mike-8 (beckon) using pose vector art sampled to a 7x7 playable mask, six pieces, revision 1. Original in-progress board resumes on original geometry. 734 other stages unchanged. Full partition uniqueness test passed.
- npm test 73/73; iOS static 69/69. Browser navigation blocked by administrator; physical touch, native scrolling and performance unverified. Legacy tests/drag-runtime.cjs targets a dist/game.js not included in this Buzz source; standalone run did not execute. Existing return-drag tests in npm test passed.

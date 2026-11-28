# Buzz Puzzle · Dog parity phase 2 — photo reward pilot

Base: BuzzPuzzle-DogParity-Phase1.zip. Scope: local source modification, no GitHub push, no Apple upload or Build/version bump. Existing 167 stages, data/stages.js, PRO and save format remain unchanged.

## Implemented
- One stage, mike-0 (calico / sitting), independent AI-generated photo-style source in docs/portrait-originals; local WebP full-size 1024px and thumbnail 320px in assets/portraits.
- Registry by exact stage ID, species, and pose. No image substitution for unregistered stages or pure pentomino puzzles. Only completed stage images appear in the book and collection (including old clears); PRO alone does not unlock photo rewards.
- Completion dialog after seam animation, photo fades over pixel canvas; image load errors preserve pixel canvas. Full-screen-style dialog with 2x zoom and close. New labels supplied in 12 languages. Collection includes stage-specific earned photo gallery.
- make-www includes assets and generates content-hashed offline worker. Capacitor webDir is www; native sync and signing not executed. Local server WebP MIME added.
- 152 cat stages: 1 implemented, 151 pending. See portrait-inventory.json. Pure puzzles 15 unchanged.

## Validation
- 45 unit tests, including registration, earned-only, old save, languages, fallback load/error, offline worker mock cache; 69 iOS static project checks. Verify with bash tools/preflight-local.sh.
- Chromium navigation was blocked by environment (ERR_BLOCKED_BY_ADMINISTRATOR); browser UI, actual service worker, and iPhone are not verified. A smoke test for completion, viewer, book, collection and fallback is included in tests/portraits-browser.cjs for a normal environment.

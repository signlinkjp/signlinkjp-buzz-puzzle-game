export const CONFIG = Object.freeze({
  appId: 'jp.signlink.BuzzPuzzle',
  appName: 'バズるパズル',
  appNameEn: 'Nekomino: Cat Puzzle',
  bundleId: 'jp.signlink.BuzzPuzzle',
  version: '1.0.0',
  build: 2,
  repo: 'signlinkjp/signlinkjp-buzz-puzzle-game',
  iap: {
    pro: 'jp.signlink.BuzzPuzzle.pro',
    price: '¥300',
    kind: 'non-consumable',
  },
  /* Web preview may unlock locally so the review screens can be played.
     Native builds without the StoreKit plugin stay locked (no free unlock). */
  mockPurchases: true,
  hintsPerStage: 3,
  textSizes: ['standard', 'large', 'xlarge'],
  storageKey: 'buzzpuzzle.v1',
});

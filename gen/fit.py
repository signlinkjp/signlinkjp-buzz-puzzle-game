"""Fit a cat silhouette to a target number of pieces (development helper)."""
import sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import catart
import tiler
from species import LOOKS


def mask_for(look, pose, big, seed, scale):
    cells, (w, h), origin = catart.mask(look, pose, big, seed, scale)
    return cells, w, h, origin


def fit(look, pose, big, seed, target, size_sets=((4, 5, 6), (3, 4, 5, 6), (4, 5, 6, 7), (3, 4, 5, 6, 7))):
    desired = target * 5.0
    lo, hi = 0.5, 2.0
    best = None
    for _ in range(16):
        mid = (lo + hi) / 2
        cells, w, h, origin = mask_for(look, pose, big, seed, mid)
        best = (mid, cells, w, h, origin)
        if len(cells) < desired:
            lo = mid
        else:
            hi = mid
    scale, cells, w, h, origin = best
    for sizes in size_sets:
        for count in (target, target + 1, target - 1):
            if count <= 0:
                continue
            got = tiler.tile(cells, count, seed=seed + count, sizes=sizes)
            if got:
                return scale, cells, w, h, origin, got
    return None


if __name__ == '__main__':
    look = LOOKS['calico']
    for pose, target in [(0, 4), (0, 6), (1, 9), (2, 12), (3, 14), (4, 16), (5, 19),
                         (6, 22), (7, 25), (8, 7), (9, 11)]:
        t = time.time()
        got = fit(look, pose, False, 1, target)
        dt = time.time() - t
        if not got:
            print(pose, target, 'FAILED', f'{dt:.2f}s')
            continue
        scale, cells, w, h, origin, pieces = got
        print(f'pose {pose} target {target}: scale {scale:.2f} {w}x{h} cells {len(cells)} '
              f'pieces {[len(p) for p in pieces]} {dt:.2f}s')

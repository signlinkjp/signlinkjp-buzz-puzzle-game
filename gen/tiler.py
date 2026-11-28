"""Retile a cat silhouette into a chosen number of connected pieces.

The dog edition fills each board with pentominoes plus small support pieces so
every stage has a pentomino flavour and an exact cover.  This module does the
same for the cats but keeps the *piece count* under control, which is what the
difficulty curve needs: a sitting kitten is four pieces, a big cat is thirty.

``tile(mask, count, seed)`` returns a list of connected cell sets that exactly
cover ``mask``, or None when the budget runs out.  Pieces are 4-6 cells (3 when
the board is tiny, 7 when it is very large), and pentominoes are preferred.
"""
from __future__ import annotations

import random

NEIGHBORS = ((1, 0), (-1, 0), (0, 1), (0, -1))
PREFERENCE = {5: 0, 6: 1, 4: 2, 3: 3, 7: 4, 2: 5, 1: 6}


def normal(cells):
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    return tuple(sorted((x - mx, y - my) for x, y in cells))


def _grow(size):
    """All free polyominoes of ``size`` cells."""
    shapes = {((0, 0),)}
    for _ in range(size - 1):
        grown = set()
        for shape in shapes:
            cells = set(shape)
            for x, y in shape:
                for dx, dy in NEIGHBORS:
                    p = (x + dx, y + dy)
                    if p in cells:
                        continue
                    grown.add(normal(cells | {p}))
        shapes = grown
    return [sorted(shape) for shape in shapes]


_CATALOGUE = {}


def catalogue(sizes):
    key = tuple(sorted(sizes))
    if key not in _CATALOGUE:
        shapes = []
        for size in key:
            shapes.extend(_grow(size))
        _CATALOGUE[key] = shapes
    return _CATALOGUE[key]


def connected(cells):
    cells = set(cells)
    start = next(iter(cells))
    seen = {start}
    stack = [start]
    while stack:
        x, y = stack.pop()
        for dx, dy in NEIGHBORS:
            p = (x + dx, y + dy)
            if p in cells and p not in seen:
                seen.add(p)
                stack.append(p)
    return len(seen) == len(cells)


def placements(cells, sizes):
    """Every shape placement, filed under its smallest cell (no duplicates)."""
    cellset = set(cells)
    filed = {cell: [] for cell in cells}
    for form in catalogue(sizes):
        size = len(form)
        for ax, ay in form:
            for cell in cells:
                coords = tuple(sorted((cell[0] + x - ax, cell[1] + y - ay) for x, y in form))
                if all(c in cellset for c in coords):
                    filed[coords[0]].append(coords)
    for cell in filed:
        filed[cell] = list(dict.fromkeys(filed[cell]))
    return filed


def tile(mask, count, seed=0, sizes=(4, 5, 6), budget=40000, breadth=64):
    """Exact cover of ``mask`` by exactly ``count`` connected pieces."""
    cells = sorted(mask)
    if not cells:
        return [] if count == 0 else None
    lo, hi = min(sizes), max(sizes)
    total = len(cells)
    if count <= 0 or total < count * lo or total > count * hi:
        return None
    filed = placements(cells, sizes)
    rng = random.Random(seed)
    for cell in filed:
        rng.shuffle(filed[cell])
        filed[cell].sort(key=lambda c: PREFERENCE.get(len(c), 5))
    nodes = [0]

    def search(left, pieces, out):
        if not left:
            return out if pieces == 0 else None
        n = len(left)
        if pieces <= 0 or n < pieces * lo or n > pieces * hi:
            return None
        nodes[0] += 1
        if nodes[0] > budget:
            return None
        p = min(left)
        tried = 0
        for coords in filed[p]:
            if coords[0] not in left:
                continue
            if any(c not in left for c in coords):
                continue
            tried += 1
            if tried > breadth:
                break
            result = search(left.difference(coords), pieces - 1, out + [set(coords)])
            if result is not None:
                return result
        return None

    return search(set(cells), count, [])

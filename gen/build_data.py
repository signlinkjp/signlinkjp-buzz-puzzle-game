#!/usr/bin/env python3
"""Generate the puzzle data for バズるパズル / Nekomino.

Outputs
  data/stages.js   26 kitten stages + 6 big-cat fusion boards, each cut into
                   9-15 small (4-7 cell) polyomino pieces
  data/species.js  the 130-entry catalogue

Every stage ships with its own solution, so it is solvable by construction:
the target silhouette is *cut* into the shipped pieces, and each piece also
carries the rotation/flip that returns it to the cut orientation.

Silhouettes and the deco layer (eye / nose / mouth / inner ear / chest fur)
come from gen/poses.py, so the finished cat's face lands exactly on the head.
"""
import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from poses import POSE_CELLS, POSE_DECO, MASK_CELLS, MASK_DECO
from species import LOOKS, SPECIES, KITTENS, FUSIONS, TRAIT_KEYS, REGIONS

SEED = 20261129
random.seed(SEED)
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DATA.mkdir(exist_ok=True)


# ---------------------------------------------------------------- geometry
def norm(cells):
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    return tuple(sorted((x - mx, y - my) for x, y in cells))


def xform(cells, rot, flip):
    """flip first, then rotate 90*rot — the exact order of geometry.xform()"""
    out = [(-x if flip else x, y) for x, y in cells]
    for _ in range(rot % 4):
        out = [(-y, x) for x, y in out]
    return norm(out)


VARIANTS = {}


def variants(cells):
    key = tuple(sorted(cells))
    if key in VARIANTS:
        return VARIANTS[key]
    seen, out = set(), []
    for rot in range(4):
        for flip in (0, 1):
            t = xform(cells, rot, flip)
            if t not in seen:
                seen.add(t)
                out.append((rot, flip, t))
    VARIANTS[key] = out
    return out


def neighbours(c):
    x, y = c
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def connected(cells):
    cells = set(cells)
    if not cells:
        return False
    start = next(iter(cells))
    seen = {start}
    stack = [start]
    while stack:
        c = stack.pop()
        for n in neighbours(c):
            if n in cells and n not in seen:
                seen.add(n)
                stack.append(n)
    return len(seen) == len(cells)


def holes_of(cells):
    cells = set(cells)
    if not cells:
        return 0
    xs = [x for x, _ in cells]
    ys = [y for _, y in cells]
    x0, x1, y0, y1 = min(xs) - 1, max(xs) + 1, min(ys) - 1, max(ys) + 1
    seen = {(x0, y0)}
    stack = [(x0, y0)]
    while stack:
        x, y = stack.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if x0 <= nx <= x1 and y0 <= ny <= y1 and (nx, ny) not in seen and (nx, ny) not in cells:
                seen.add((nx, ny))
                stack.append((nx, ny))
    return (x1 - x0 + 1) * (y1 - y0 + 1) - len(cells) - len(seen)


def bbox(cells):
    xs = [x for x, _ in cells]
    ys = [y for _, y in cells]
    return min(xs), min(ys), max(xs), max(ys)


def compactness(cells):
    x0, y0, x1, y1 = bbox(cells)
    return len(cells) / ((x1 - x0 + 1) * (y1 - y0 + 1))


def balanced_sizes(n, k):
    base, rem = divmod(n, k)
    return [base + (1 if i < rem else 0) for i in range(k)]


def piece_count(n, big=False):
    """9-15 small pieces: ~5-7 cells each, never above 7 or below 4.

    Kitten stages stay at 14 so the PRO custom cut can add a 15th piece.
    """
    top = 15 if big else 14
    lo, hi = max(8, math.ceil(n / 7)), min(top, n // 4)
    want = int(round(n / (6.4 if big else 6.0)))
    return max(lo, min(hi, want))


# ---------------------------------------------------------------- partition
def shape_score(parts, rng):
    score = 0.0
    keys = []
    for part in parts:
        score += 1.9 * compactness(part)
        x0, y0, x1, y1 = bbox(part)
        if x1 - x0 + 1 <= 1 or y1 - y0 + 1 <= 1:
            score -= 1.6          # no 1-wide sticks
        if x1 - x0 + 1 <= 2 and y1 - y0 + 1 <= 2:
            score -= 0.6          # no 2x2 squares (too easy / boring)
        keys.append(tuple(sorted(part)))
    score += 0.65 * len(set(keys))          # a nice, varied set of pieces
    score += 0.45 * len({len(p) for p in parts})
    score += rng.random() * 0.8
    return score


def grow_piece(rem, seed, size, rng, budget):
    """Grow one connected `size`-cell piece from `seed`, keeping `rem` connected."""
    def rec(part, rest, pset):
        if len(part) == size:
            return list(part), rest
        if budget[0] <= 0:
            return None
        budget[0] -= 1
        cands = set()
        for c in part:
            for n in neighbours(c):
                if n in rest:
                    cands.add(n)
        if not cands:
            return None
        xs = [p[0] for p in part]
        ys = [p[1] for p in part]
        scored = []
        for n in cands:
            bb = (max(xs + [n[0]]) - min(xs + [n[0]]) + 1) * (max(ys + [n[1]]) - min(ys + [n[1]]) + 1)
            adj = sum(1 for m in neighbours(n) if m in pset)
            scored.append((1.7 * adj - 0.22 * (bb - len(part)) + rng.random(), n))
        scored.sort(reverse=True)
        for _, n in scored:
            left = rest - {n}
            if left and not connected(left):
                continue
            found = rec(part + [n], left, pset | {n})
            if found:
                return found
        return None

    return rec([seed], set(rem) - {seed}, {seed})


def peel_partition(target, sizes, rng):
    """Peel connected pieces off the silhouette's boundary.

    Every step removes cells from the outside in, always keeping what is left
    connected, so the pieces tile the target exactly and the last piece is a
    valid piece too.
    """
    rem = set(target)
    parts = []
    for size in sizes[:-1]:
        tips = sorted(rem, key=lambda c: sum(1 for n in neighbours(c) if n in rem) + rng.random() * 0.9)[:12]
        done = False
        for seed in tips:
            rest = rem - {seed}
            if rest and not connected(rest):
                continue
            found = grow_piece(rest, seed, size, rng, [2600])
            if found:
                part, rem2 = found
                parts.append(frozenset(part))
                rem = rem2
                done = True
                break
        if not done:
            return None
    if len(rem) != sizes[-1] or not connected(rem):
        return None
    parts.append(frozenset(rem))
    return parts


def partition(target, sizes, seed=1, tries=80):
    target = frozenset(target)
    rng = random.Random(seed)
    best, best_score = None, -1e9
    for _ in range(tries):
        parts = peel_partition(target, sizes, rng)
        if parts is None:
            continue
        if any(not connected(p) for p in parts):
            continue
        union = set()
        for p in parts:
            if union & p:
                break
            union |= p
        if union != set(target):
            continue
        sc = shape_score(parts, rng)
        if sc > best_score:
            best_score, best = sc, parts
    return best


def tray_transform(part, rng, force_move=False):
    """Ship the piece in some rotated/mirrored orientation + the inverse solution."""
    part = norm(part)
    options = [(r, f) for r in range(4) for f in (0, 1)]
    rng.shuffle(options)
    for rot, flip in options:
        shaped = xform(part, rot, flip)
        if (rot, flip) == (0, 0) and force_move:
            continue
        if shaped == part and force_move:
            continue
        for r2 in range(4):
            for f2 in (0, 1):
                if xform(shaped, r2, f2) == part:
                    return shaped, dict(rot=r2, flip=f2)
    return part, dict(rot=0, flip=0)


# ---------------------------------------------------------------- build
def build():
    stages = []
    species_by_id = {row[0]: row for row in SPECIES}
    poses_of = {name: pose for name, pose, _ in KITTENS}

    # --- stage 1: kitten puzzles -------------------------------------
    for index, (sid, pose, _) in enumerate(KITTENS, start=1):
        cells = POSE_CELLS[pose]
        n = len(cells)
        k = piece_count(n)
        sizes = balanced_sizes(n, k)
        assert 4 <= min(sizes) and max(sizes) <= 7, (sid, sizes)
        parts = partition(cells, sizes, seed=SEED + index * 7)
        assert parts is not None, sid
        rng = random.Random(SEED * 3 + index)
        pieces = []
        for pi, part in enumerate(parts):
            shaped, sol = tray_transform(part, rng, force_move=pi < len(parts) - 1)
            x0, y0, _, _ = bbox(part)
            pieces.append(dict(
                id="p%d" % (pi + 1),
                cells=[list(c) for c in shaped],
                sol=dict(x=x0, y=y0, rot=sol["rot"], flip=sol["flip"]),
                color=pi,
            ))

        # PRO custom puzzle: one more, smaller piece (+1 piece, harder cut)
        k2 = min(15, k + 1)
        sizes2 = balanced_sizes(n, k2)
        parts2 = partition(cells, sizes2, seed=SEED * 2 + index, tries=120)
        alt_pieces = []
        if parts2:
            rng2 = random.Random(SEED * 7 + index)
            for pi, part in enumerate(parts2):
                shaped2, sol2 = tray_transform(part, rng2, force_move=pi < len(parts2) - 1)
                x0, y0, _, _ = bbox(part)
                alt_pieces.append(dict(
                    id="p%d" % (pi + 1),
                    cells=[list(c) for c in shaped2],
                    sol=dict(x=x0, y=y0, rot=sol2["rot"], flip=sol2["flip"]),
                    color=pi,
                ))

        x0, y0, x1, y1 = bbox(cells)
        row = species_by_id[sid]
        stages.append(dict(
            id="k%02d" % index,
            kind="kitten",
            species=sid,
            name_ja=row[1],
            name_en=row[2],
            chapter="basic" if index <= 10 else "world",
            index=index,
            cells=[list(c) for c in sorted((x - x0, y - y0) for x, y in cells)],
            deco=[[x - x0, y - y0, role] for x, y, role in POSE_DECO[pose]],
            w=x1 - x0 + 1,
            h=y1 - y0 + 1,
            pieces=pieces,
            altPieces=alt_pieces,
            par=dict(moves=k + 2, seconds=45 + n * 3),
            pro=index > 10,
        ))

    # --- stage 2: fusion boards --------------------------------------
    for fi, (fid, sid, members, mask_name) in enumerate(FUSIONS, start=1):
        cells = MASK_CELLS[mask_name]
        n = len(cells)
        k = piece_count(n, big=True)
        sizes = balanced_sizes(n, k)
        assert 4 <= min(sizes) and max(sizes) <= 7, (fid, sizes)
        parts = partition(cells, sizes, seed=SEED * 5 + fi * 11)
        assert parts is not None, fid
        rng = random.Random(SEED * 5 + fi)
        x0, y0, x1, y1 = bbox(cells)
        pieces = []
        for pi, part in enumerate(parts):
            shaped, sol = tray_transform(part, rng, force_move=pi < len(parts) - 1)
            px0, py0, _, _ = bbox(part)
            pieces.append(dict(
                id="p%d" % (pi + 1),
                species=sid,
                cells=[list(c) for c in shaped],
                sol=dict(x=px0 - x0, y=py0 - y0, rot=sol["rot"], flip=sol["flip"]),
                color=pi,
            ))
        row = species_by_id[sid]
        stages.append(dict(
            id=fid,
            kind="fusion",
            species=sid,
            name_ja=row[1],
            name_en=row[2],
            chapter="big",
            index=fi,
            needs=list(members),
            cells=[list(c) for c in sorted((x - x0, y - y0) for x, y in cells)],
            deco=[[x - x0, y - y0, role] for x, y, role in MASK_DECO[mask_name]],
            w=x1 - x0 + 1,
            h=y1 - y0 + 1,
            pieces=pieces,
            par=dict(moves=k + 2, seconds=90 + n * 3),
            pro=fid != "f01",
        ))

    # --- write stages.js ---------------------------------------------
    header = (
        "// GENERATED by gen/build_data.py — do not edit by hand.\n"
        "// Every piece carries sol{x,y,rot,flip}; applying that transform at that\n"
        "// offset tiles the target exactly (tests/stages.test.js proves it).\n"
        "// deco = [[x, y, role]] with role one of fur/light/dark/pink/eye/nose/mouth.\n"
    )
    body = json.dumps(stages, ensure_ascii=False, separators=(",", ":"))
    # the catalogue / title / win-sheet art: one house cat, one big cat
    art = {
        "house": {
            "cells": [list(c) for c in sorted(POSE_CELLS["sit_a"])],
            "deco": [list(d) for d in POSE_DECO["sit_a"]],
        },
        "big": {
            "cells": [list(c) for c in sorted(MASK_CELLS["lion"])],
            "deco": [list(d) for d in MASK_DECO["lion"]],
        },
    }
    (DATA / "stages.js").write_text(
        header
        + "export const STAGES = " + body + ";\n"
        + "export const CAT_ART = " + json.dumps(art, ensure_ascii=False, separators=(",", ":")) + ";\n"
        + "export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));\n"
        + "export const KITTEN_STAGES = STAGES.filter((s) => s.kind === 'kitten');\n"
        + "export const FUSION_STAGES = STAGES.filter((s) => s.kind === 'fusion');\n"
        + "export const FREE_STAGE_IDS = STAGES.filter((s) => !s.pro).map((s) => s.id);\n",
        encoding="utf-8")

    # --- write species.js --------------------------------------------
    species_rows = []
    for sid, ja, en, family, look, trait, region, rarity in SPECIES:
        species_rows.append(dict(id=sid, ja=ja, en=en, family=family, look=look,
                                 trait=trait, region=region, rarity=rarity))
    look_rows = {k: dict(v) for k, v in LOOKS.items()}
    (DATA / "species.js").write_text(
        "// GENERATED by gen/build_data.py — do not edit by hand.\n"
        "export const LOOKS = " + json.dumps(look_rows, ensure_ascii=False, separators=(",", ":")) + ";\n"
        "export const SPECIES = " + json.dumps(species_rows, ensure_ascii=False, separators=(",", ":")) + ";\n"
        "export const TRAITS = " + json.dumps(TRAIT_KEYS) + ";\n"
        "export const REGIONS = " + json.dumps(REGIONS) + ";\n",
        encoding="utf-8")

    # --- report ------------------------------------------------------
    for s in stages:
        print(f"{s['id']} {s['species']:<18} {s['w']:2d}x{s['h']:<2d} cells={len(s['cells']):>3} "
              f"pieces={len(s['pieces']):>2} alt={len(s.get('altPieces', [])):>2} pro={s['pro']}")
    print(f"\n{len(stages)} stages, {len(species_rows)} species")
    print("total cells", sum(len(s["cells"]) for s in stages))


if __name__ == "__main__":
    build()

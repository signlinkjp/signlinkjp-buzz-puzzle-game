#!/usr/bin/env python3
"""Generate the puzzle data for バズるパズル / Nekomino.

Outputs
  data/stages.js   26 kitten stages (partitioned into 3-5 pieces) and
                   6 big-cat fusion boards (tiled by finished kittens)
  data/species.js  the 130-entry catalogue and the 45 art presets

Every stage ships with its own solution, so it is solvable by construction:

  kitten : the target silhouette is *cut* into the shipped pieces.
  fusion : the big board is the *union* of the shipped cat pieces.

A tray piece is shipped in a rotated / mirrored orientation, and the solution
stores the rotation + flip needed to place it, so rotating pieces is real work.
"""
import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from poses import POSE_CELLS, POSE_TAIL
from species import (LOOKS, SPECIES, KITTENS, FUSIONS, TRAIT_KEYS, REGIONS)

SEED = 20261128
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
    """flip first, then rotate 90*rot — the exact order of render.js xform()"""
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


def piece_count(n):
    return max(3, min(5, int(round(n / 5.6))))


# ---------------------------------------------------------------- partition
def connected_subsets(remaining, first, size):
    """all connected subsets of `remaining` that contain `first` and have `size`"""
    remaining = frozenset(remaining)
    out = []
    seen = set()

    def rec(chosen, frontier):
        if len(chosen) == size:
            key = frozenset(chosen)
            if key not in seen:
                seen.add(key)
                out.append(key)
            return
        for c in sorted(frontier):
            nxt = frozenset((chosen | {c}))
            front = (frontier - {c}) | {n for n in neighbours(c) if n in remaining and n not in nxt}
            rec(nxt, front)
            if len(out) > 12000:
                return

    rec(frozenset({first}), {n for n in neighbours(first) if n in remaining})
    return out


def partition(target, sizes, seed=1):
    target = frozenset(target)
    rng = random.Random(seed)
    best, best_score, found = None, -1e9, 0
    target_area = len(target)

    def rec(remaining, k, acc):
        nonlocal best, best_score, found
        if found > 3500:
            return
        if k == len(sizes):
            if remaining:
                return
            found += 1
            score = 0.0
            keys = []
            for part in acc:
                score += 1.7 * compactness(part)
                x0, y0, x1, y1 = bbox(part)
                if x1 - x0 + 1 <= 1 or y1 - y0 + 1 <= 1:
                    score -= 1.4
                keys.append(tuple(sorted(part)))
            # distinct shapes read as a nicer set of puzzle pieces
            score += 0.5 * len(set(keys))
            # pieces should not all be the same size
            score += 0.35 * len({len(p) for p in acc})
            # random tie-break so different cats get different cuts
            score += rng.random() * 0.9
            if score > best_score:
                best_score, best = score, [frozenset(p) for p in acc]
            return
        rest_sizes = sum(sizes[k:])
        if rest_sizes != len(remaining):
            return
        first = min(remaining, key=lambda c: (c[1], c[0]))
        # the cells left after this piece must still be connected
        for sub in connected_subsets(remaining, first, sizes[k]):
            rest = remaining - sub
            if rest and not connected(rest):
                continue
            acc.append(sub)
            rec(rest, k + 1, acc)
            acc.pop()
            if found > 3500:
                return

    rec(target, 0, [])
    return best


def tray_transform(part, rng, force_move=False):
    """Ship the piece in some rotated/mirrored orientation + the inverse solution."""
    part = norm(part)
    options = [(r, f) for r in range(4) for f in (0, 1)]
    rng.shuffle(options)
    for rot, flip in options:
        shaped = xform(part, rot, flip)
        if shaped != part or not force_move:
            # find the inverse transform that puts the shape back
            for r2 in range(4):
                for f2 in (0, 1):
                    if xform(shaped, r2, f2) == part:
                        if (rot, flip) == (0, 0) and force_move:
                            continue
                        return shaped, dict(rot=r2, flip=f2)
    return part, dict(rot=0, flip=0)


# ---------------------------------------------------------------- fusion
MASKS = {
    "wildcat": """
.....##.....
....####....
...######...
..########..
.##########.
############
############
.##########.
..########..
""",
    "jaguar": """
.....##.....
....####....
...######...
..########..
.##########.
.##########.
############
############
.##########.
..########..
....####....
""",
    "cheetah": """
.....##.....
....####....
...######...
..########..
.##########.
############
############
############
.##########.
..########..
""",
    "tiger": """
.....##.....
....####....
...######...
..########..
.##########.
############
############
############
.##########.
..########..
""",
    "lion": """
......##......
.....####.....
....######....
...########...
..##########..
.############.
##############
##############
.############.
..##########..
...########...
....######....
""",
    "snow_leopard": """
.....##.....
....####....
...######...
..########..
.##########.
############
############
############
.##########.
..########..
""",
}


def parse_mask(text):
    cells = set()
    for y, row in enumerate(text.strip("\n").split("\n")):
        for x, ch in enumerate(row):
            if ch in "#X*":
                cells.add((x, y))
    return cells


def fit_count(mask, n):
    m = set(mask)
    guard = 0
    while len(m) < n and guard < 200:
        guard += 1
        best, bs = None, -1e9
        for (x, y) in list(m):
            for c in neighbours((x, y)):
                if c in m:
                    continue
                cand = m | {c}
                if holes_of(cand):
                    continue
                x0, y0, x1, y1 = bbox(cand)
                sc = 0.5 * len([p for p in neighbours(c) if p in m]) - 0.02 * ((x1 - x0) + (y1 - y0))
                # stay inside the hand-drawn silhouette when possible
                sc += 0.4 if c in mask else 0.0
                if sc > bs:
                    bs = sc
                    best = cand
        if best is None:
            break
        m = best
    guard = 0
    while len(m) > n and guard < 200:
        guard += 1
        best, bs = None, -1e9
        for c in sorted(m):
            cand = m - {c}
            if holes_of(cand) or not connected(cand):
                continue
            x0, y0, x1, y1 = bbox(cand)
            sc = -0.5 * len([p for p in neighbours(c) if p in cand]) + 0.6 * (c not in mask)
            if sc > bs:
                bs, best = sc, cand
        if best is None:
            break
        m = best
    return frozenset(m)


def catness(u):
    xs = [x for x, _ in u]
    ys = [y for _, y in u]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    W, H = x1 - x0 + 1, y1 - y0 + 1
    rows = {}
    for (x, y) in u:
        rows.setdefault(y, []).append(x)
    sc = 0.0
    mirror = frozenset((x0 + x1 - x, y) for x, y in u)
    sc += 0.35 * len(u & mirror) / len(u)
    widths = [len(rows.get(y, [])) for y in range(y0, y1 + 1)]
    peak = max(range(len(widths)), key=lambda i: widths[i])
    if all(widths[i] <= widths[i + 1] + 1 for i in range(peak)):
        sc += 0.15
    if all(widths[i] >= widths[i + 1] - 1 for i in range(peak, len(widths) - 1)):
        sc += 0.15
    if 0.85 <= W / H <= 1.8:
        sc += 0.2
    return sc


def touching(cells, union):
    return any(n in union for c in cells for n in neighbours(c))


def beam_layout(names, mask, seed=1, budget_states=64):
    """Grow a board from the finished cats, aiming at the hand-drawn mask."""
    rng = random.Random(seed)
    shapes = {name: POSE_CELLS[pose] for name, pose in KITTEN_POSE.items()}
    mask = frozenset(mask)

    def score(u, placed):
        inter = len(u & mask)
        union = len(u | mask)
        s = 1.4 * inter / union + 0.55 * catness(u) - 1.6 * holes_of(u)
        # ears should stay near the top
        ys = [y for _, y in u]
        s -= 0.012 * (max(ys) - min(ys))
        return s

    # first piece = the "head", upright, near the top centre
    head = names[0]
    states = []
    span = max(x for x, _ in mask) + 1
    for flip in (0, 1):
        for rot in (0,):
            t = xform(shapes[head], rot, flip)
            w = max(x for x, _ in t) + 1
            for hx in range(0, span - w + 1):
                placed = [(head, hx, 0, rot, flip)]
                u = frozenset((x + hx, y) for x, y in t)
                states.append((u, placed))
    states.sort(key=lambda s: -score(s[0], s[1]))
    states = states[:budget_states]

    for name in names[1:]:
        cands = []
        for union, placed in states:
            xs = [x for x, _ in union]
            ys = [y for _, y in union]
            for rot, flip, t in variants(shapes[name]):
                ws = [x for x, _ in t]
                hs = [y for _, y in t]
                y_lo, y_hi = min(ys) - max(hs) - 1, max(ys) + 2
                x_lo, x_hi = min(xs) - max(ws) - 1, max(xs) + 2
                for ox in range(x_lo, x_hi + 1):
                    for oy in range(y_lo, y_hi + 1):
                        cells = frozenset((x + ox, y + oy) for x, y in t)
                        if cells & union or not touching(cells, union):
                            continue
                        u = union | cells
                        if holes_of(u):
                            continue
                        cands.append((u, placed + [(name, ox, oy, rot, flip)]))
        if not cands:
            raise RuntimeError("no layout candidate for " + name)
        # dedupe by union shape, keep the best few per union
        seen = set()
        uniq = []
        for u, placed in cands:
            key = norm(u)
            if key in seen:
                continue
            seen.add(key)
            uniq.append((u, placed))
        uniq.sort(key=lambda s: -score(s[0], s[1]))
        states = uniq[:budget_states]

    best = max(states, key=lambda s: score(s[0], s[1]))
    return best


# ---------------------------------------------------------------- packing
def perimeter(u):
    return sum(1 for (x, y) in u for nx, ny in neighbours((x, y)) if (nx, ny) not in u)


def thin_cells(u):
    return sum(1 for c in u if sum(1 for n in neighbours(c) if n in u) <= 1)


def symmetry(u):
    x0, y0, x1, y1 = bbox(u)
    mirror = frozenset((x0 + x1 - x, y) for x, y in u)
    return len(u & mirror) / len(u)


def pack_energy(sets, mask):
    u = frozenset().union(*sets)
    if sum(len(s) for s in sets) != len(u):
        return 9e9
    x0, y0, x1, y1 = bbox(u)
    W, H = x1 - x0 + 1, y1 - y0 + 1
    area = len(u)
    e = 0.0
    e -= 1.35 * (area / (W * H))                       # compact
    e -= 0.55 * symmetry(u)                            # balanced
    e -= 0.45 * (len(u & mask) / len(u | mask))        # follows the hand-drawn mask
    e += 0.045 * perimeter(u)                          # few ragged edges
    e += 0.50 * thin_cells(u)                          # no whisker-thin bits
    e += 0.45 * abs(W / H - 1.20)                      # cat-ish proportion
    e += max(0, W - 13) * 0.35                         # keep it thumb-sized
    if holes_of(u):
        e += 6 * holes_of(u)
    if not connected(u):
        e += 6
    return e


def place_piece(shape, st):
    x, y, rot, flip = st
    return frozenset((cx + x, cy + y) for cx, cy in xform(shape, rot, flip))


def pack_cats(shapes, mask, seed=1, iters=26000):
    """Simulated annealing: lay the finished cats into one compact big-cat board."""
    rng = random.Random(seed)
    names = list(shapes)
    W = max(x for x, _ in mask) + 2
    H = max(y for _, y in mask) + 2
    st = [[rng.randint(-2, W), rng.randint(-2, H), rng.choice([0, 1, 2, 3]), rng.randint(0, 1)]
          for _ in names]
    sets = [place_piece(shapes[n], s) for n, s in zip(names, st)]
    cur = pack_energy(sets, mask)
    best, beste = [list(s) for s in st], cur
    for it in range(iters):
        T = 0.9 * (0.004 / 0.9) ** (it / iters)
        i = rng.randrange(len(names))
        old = list(st[i])
        oldset = sets[i]
        r = rng.random()
        if r < 0.55:
            st[i][0] += rng.choice([-2, -1, 1, 2])
            st[i][1] += rng.choice([-2, -1, 1, 2])
        elif r < 0.72:
            st[i][2] = (st[i][2] + rng.choice([1, 3])) % 4
        elif r < 0.82:
            st[i][3] ^= 1
        elif r < 0.94:
            st[i][0] = rng.randint(-2, W)
            st[i][1] = rng.randint(-2, H)
        else:
            ax, ay = rng.choice([(1, 0), (-1, 0), (0, 1), (0, -1)])
            st[i][0] += ax
            st[i][1] += ay
        s = place_piece(shapes[names[i]], st[i])
        if s == oldset:
            continue
        sets[i] = s
        e = pack_energy(sets, mask)
        if e <= cur or rng.random() < math.exp(-(e - cur) / max(T, 1e-6)):
            cur = e
            if e < beste - 1e-9:
                beste, best = e, [list(x) for x in st]
        else:
            st[i] = old
            sets[i] = oldset
    return best, beste


KITTEN_POSE = {name: pose for name, pose, _ in KITTENS}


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
        # keep every piece tetromino-ish (4..7)
        assert 4 <= min(sizes) and max(sizes) <= 7, (sid, sizes)
        parts = partition(cells, sizes, seed=SEED + index)
        assert parts is not None, sid
        # verify exact cover
        union = set()
        for p in parts:
            assert not (union & p)
            union |= p
        assert union == set(cells) and len(parts) == k

        rng = random.Random(SEED * 3 + index)
        pieces = []
        for pi, part in enumerate(parts):
            force = pi < max(1, k - 1)
            shaped, sol = tray_transform(part, rng, force_move=force)
            x0, y0, _, _ = bbox(part)
            pieces.append(dict(
                id="p%d" % (pi + 1),
                cells=[list(c) for c in shaped],
                sol=dict(x=x0, y=y0, rot=sol["rot"], flip=sol["flip"]),
                color=pi,
            ))
        # an extra-pieces variant for the PRO custom puzzle
        k2 = min(6, k + 1)
        sizes2 = balanced_sizes(n, k2)
        parts2 = partition(cells, sizes2, seed=SEED * 2 + index)
        alt_pieces = []
        if parts2:
            rng2 = random.Random(SEED * 7 + index)
            for pi, part in enumerate(parts2):
                shaped2, sol2 = tray_transform(part, rng2, force_move=pi < max(1, k2 - 2))
                x0, y0, _, _ = bbox(part)
                alt_pieces.append(dict(
                    id="p%d" % (pi + 1),
                    cells=[list(c) for c in shaped2],
                    sol=dict(x=x0, y=y0, rot=sol2["rot"], flip=sol2["flip"]),
                    color=pi,
                ))
        w = max(x for x, _ in cells) + 1
        h = max(y for _, y in cells) + 1
        row = species_by_id[sid]
        stages.append(dict(
            id="k%02d" % index,
            kind="kitten",
            species=sid,
            name_ja=row[1],
            name_en=row[2],
            chapter="basic" if index <= 10 else "world",
            index=index,
            cells=[list(c) for c in sorted(cells)],
            w=w,
            h=h,
            pieces=pieces,
            altPieces=alt_pieces,
            par=dict(moves=k + 2, seconds=45 + n * 3),
            pro=index > 10,
            tail=POSE_TAIL[pose],
        ))

    # --- stage 2: fusion boards --------------------------------------
    for fi, (fid, sid, piece_names, mask_name) in enumerate(FUSIONS, start=1):
        shapes = {name: POSE_CELLS[poses_of[name]] for name in piece_names}
        total = sum(len(s) for s in shapes.values())
        mask = fit_count(parse_mask(MASKS[mask_name]), total)
        assert len(mask) == total, (fid, len(mask), total)
        best, _energy = None, 9e9
        for pack_seed in (3, 11, 29, 47):
            cand, energy_value = pack_cats(shapes, mask, seed=pack_seed)
            if energy_value < _energy:
                best, _energy = cand, energy_value
        placed = [(name, st[0], st[1], st[2], st[3]) for name, st in zip(piece_names, best)]
        union = frozenset().union(*[place_piece(shapes[n], st) for n, st in zip(piece_names, best)])
        assert len(union) == total, (fid, len(union), total)
        assert holes_of(union) == 0, (fid, "holes")
        assert connected(union), (fid, "disconnected")

        rng = random.Random(SEED * 5 + fi)
        pieces = []
        for pi, (name, ox, oy, rot, flip) in enumerate(placed):
            shaped = xform(shapes[name], rot, flip)
            # the piece the player owns is the cat itself; show it turned for work
            extra_rot = rng.choice([0, 1, 2, 3])
            extra_flip = 0 if extra_rot else rng.randint(0, 1)
            if pi == 0:
                extra_rot, extra_flip = 0, 0
            display = xform(shaped, extra_rot, extra_flip)
            sol = None
            for r2 in range(4):
                for f2 in (0, 1):
                    if xform(display, r2, f2) == shaped:
                        sol = dict(rot=r2, flip=f2)
            assert sol is not None, (fid, name)
            pieces.append(dict(
                id="p%d" % (pi + 1),
                species=name,
                cells=[list(c) for c in display],
                sol=dict(x=ox, y=oy, rot=sol["rot"], flip=sol["flip"]),
                color=pi,
            ))
        xs = [x for x, _ in union]
        ys = [y for _, y in union]
        x0, y0 = min(xs), min(ys)
        w = max(xs) - x0 + 1
        h = max(ys) - y0 + 1
        # normalise board to 0,0
        cells = [[x - x0, y - y0] for x, y in sorted(union)]
        for p in pieces:
            p["sol"]["x"] -= x0
            p["sol"]["y"] -= y0
        row = species_by_id[sid]
        stages.append(dict(
            id=fid,
            kind="fusion",
            species=sid,
            name_ja=row[1],
            name_en=row[2],
            chapter="big",
            index=fi,
            cells=cells,
            w=w,
            h=h,
            pieces=pieces,
            par=dict(moves=len(pieces) + 1, seconds=60 + len(cells) * 2),
            pro=fid != "f01",
            tail="right",
        ))

    # --- write stages.js ---------------------------------------------
    header = (
        "// GENERATED by gen/build_data.py — do not edit by hand.\n"
        "// Every piece carries sol{x,y,rot,flip}; applying that transform at that\n"
        "// offset tiles the target exactly (tests/stages.test.js proves it).\n"
    )
    body = json.dumps(stages, ensure_ascii=False, separators=(",", ":"))
    (DATA / "stages.js").write_text(header + "export const STAGES = " + body + ";\n"
                                    "export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));\n"
                                    "export const KITTEN_STAGES = STAGES.filter((s) => s.kind === 'kitten');\n"
                                    "export const FUSION_STAGES = STAGES.filter((s) => s.kind === 'fusion');\n"
                                    "export const FREE_STAGE_IDS = STAGES.filter((s) => !s.pro).map((s) => s.id);\n",
                                    encoding="utf-8")

    # --- write species.js -------------------------------------------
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
        print(f"{s['id']} {s['species']:<18} {s['w']}x{s['h']} cells={len(s['cells']):>3} "
              f"pieces={len(s['pieces'])} pro={s['pro']}")
    print(f"\n{len(stages)} stages, {len(species_rows)} species")
    total_cells = sum(len(s["cells"]) for s in stages)
    print("total cells", total_cells)


if __name__ == "__main__":
    build()

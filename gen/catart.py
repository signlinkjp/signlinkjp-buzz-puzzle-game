"""Smooth, cute cats for PENTO CATS.

The cat is drawn as a stack of continuous shapes in a 16 x 12 unit canvas
(ellipses, capsules, polygons and tapered paths).  From one painting we
produce

  * ``art()``   – the puzzle board: puzzle cells plus 4 x 4 fur dots per cell,
                  so every piece carries a fine sample of the same artwork;
  * ``image()`` – the illustration sprite: the same painting sampled on a
                  finer grid, used by the book, the celebration popup, the
                  home card and the cat park.

Poses: 0 sit, 1 stand, 2 loaf, 3 walk, 4 stretch, 5 sleep, 6 jump, 7 pounce.
"""
from __future__ import annotations

import math

# ------------------------------------------------------------------ colour
def _rgb(c):
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def _hex(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in rgb)


def mix(a, b, t):
    ra, rb = _rgb(a), _rgb(b)
    return _hex(tuple(ra[i] + (rb[i] - ra[i]) * t for i in range(3)))


def shade(c, t=0.22):
    return mix(c, '#241820', t)


def lighten(c, t=0.45):
    return mix(c, '#fffdf6', t)


def lum(c):
    r, g, b = _rgb(c)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


def _hash(x, y, seed):
    n = math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return n - math.floor(n)


# ------------------------------------------------------------------ shapes
class Art:
    """Layered painting: later layers win, ``cuts`` always punch through."""

    def __init__(self):
        self.layers = []
        self.cuts = []

    def add(self, fn, color):
        self.layers.append((fn, color))
        return self

    def cut(self, fn):
        self.cuts.append(fn)
        return self

    def ellipse(self, cx, cy, rx, ry, color, rot=0.0):
        c, s = math.cos(rot), math.sin(rot)

        def inside(x, y):
            dx, dy = x - cx, y - cy
            u, v = dx * c + dy * s, -dx * s + dy * c
            return (u / rx) ** 2 + (v / ry) ** 2 <= 1
        return self.add(inside, color)

    def cut_ellipse(self, cx, cy, rx, ry):
        def inside(x, y):
            return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
        return self.cut(inside)

    def ring(self, cx, cy, rx, ry, width, color):
        def inside(x, y):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            inner = ((x - cx) / max(.01, rx - width)) ** 2 + ((y - cy) / max(.01, ry - width)) ** 2
            return d <= 1 and inner >= 1
        return self.add(inside, color)

    def poly(self, points, color):
        def inside(x, y):
            hit = False
            for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay + 1e-12) + ax:
                    hit = not hit
            return hit
        return self.add(inside, color)

    def capsule(self, ax, ay, bx, by, w, color):
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-6

        def inside(x, y):
            if (x - ax) * dx + (y - ay) * dy < 0:
                return math.hypot(x - ax, y - ay) <= w
            if (x - bx) * dx + (y - by) * dy > 0:
                return math.hypot(x - bx, y - by) <= w
            return abs((x - ax) * dy - (y - ay) * dx) / L <= w
        return self.add(inside, color)

    def path(self, pts, w, color, taper=0.0, tip=0.0):
        for i, ((ax, ay), (bx, by)) in enumerate(zip(pts, pts[1:])):
            t = i / max(1, len(pts) - 2)
            ww = w * (1 - taper * t)
            self.capsule(ax, ay, bx, by, ww, color)
            self.ellipse(bx, by, ww, ww, color)
        if tip:
            ex, ey = pts[-1]
            self.ellipse(ex, ey, tip, tip * .96, color)
        return self

    def ink(self, x, y):
        for cut in self.cuts:
            if cut(x, y):
                return None
        for check, color in reversed(self.layers):
            if check(x, y):
                return color
        return None


def palette(look):
    pal = look['pal']
    base, belly, dark, pink = pal[0], pal[1], pal[2], pal[3]
    tint = look.get('tint', base)
    return dict(
        base=base,
        belly=belly,
        dark=dark,
        pink=pink,
        tint=tint,
        light=lighten(base, .34),
        shade=shade(base, .14),
        deep=shade(base, .32),
        cream=lighten(belly, .22) if lum(belly) < .95 else belly,
        outline=mix(shade(dark, .30), '#33232c', .35),
        rim=mix(base, mix(shade(dark, .30), '#33232c', .35), .78 if lum(base) > .90 else .55),
    )



def smooth_closed(points, samples=9):
    """Catmull-Rom through the control points, returned as a closed polyline."""
    out = []
    n = len(points)
    for i in range(n):
        p0, p1, p2, p3 = points[(i - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            out.append((
                0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                       + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                       + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
            ))
    return out


def in_poly(polyline):
    def test(x, y):
        hit = False
        for (ax, ay), (bx, by) in zip(polyline, polyline[1:] + polyline[:1]):
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay + 1e-12) + ax:
                hit = not hit
        return hit
    return test


# --------------------------------------------------------------- skeletons

def _chunky(sk, pose):
    """Widen the neck and rump a little for very small (4-6 piece) boards.

    At a third of the usual resolution a slim neck can shrink to a single
    cell and the kitten reads as a stick; this keeps the little boards round.
    """
    sk = dict(sk)
    nx, ny, nrx, nry = sk['neck']
    sk['neck'] = (nx, ny, max(nrx, 1.38), max(nry, 1.24))
    cx, cy, crx, cry = sk['chest']
    sk['chest'] = (cx, cy, crx * 1.16, cry)
    if sk.get('torso_path'):
        mid = sum(x for x, _ in sk['torso_path']) / len(sk['torso_path'])
        sk['torso_path'] = [(mid + (x - mid) * 1.10, y) for x, y in sk['torso_path']]
    return sk
def skeleton(pose, big=False, chunky=False):
    """Anchors in unit space (16 x 12).  Big cats keep the head but stretch."""
    g = 1.10 if big else 1.0
    if chunky:
        return _chunky(skeleton(pose, big), pose)
    hx_s = 2.36 if big else 2.42
    hy_s = 2.15 if big else 2.20

    if pose == 0:      # sit
        return dict(
            head=(4.30, 2.95, hx_s, hy_s), angle=-0.02,
            neck=(4.98, 5.35, 1.10, 1.02),
            chest=(5.20, 7.25, 1.42 * g, 1.85 * g),
            body=(6.85, 8.75, 1.90 * g, 1.85 * g),
            haunch=(8.45, 8.95, 2.00 * g, 2.00 * g),
            legs=[(4.75, 8.15, 4.78, 11.05, .40), (5.58, 8.25, 5.61, 11.05, .42)],
            paws=[(4.72, 11.18, .52, .36), (5.64, 11.18, .54, .38), (6.85, 11.15, .62, .40)],
            tail=[(9.85, 10.05), (10.75, 9.35), (11.05, 8.15), (10.80, 7.05)],
            tail_w=.70, taper=.06, tip=.50,
            ear_far=[(4.62, 1.45), (5.45, .15), (6.45, 1.95)],
            ear_near=[(1.98, 2.05), (2.62, .10), (3.85, 1.55)],
            torso='sit', big=big, legs_in_path=True,
            torso_path=[(4.55, 5.20), (4.38, 6.60), (4.40, 8.40), (4.50, 9.80), (4.66, 10.72),
                        (4.98, 10.92), (5.18, 10.30), (5.46, 10.94), (5.82, 10.76), (6.60, 10.66),
                        (7.80, 10.58), (8.90, 10.66), (9.72, 10.00), (9.96, 8.85), (9.55, 7.50),
                        (8.55, 6.55), (7.10, 6.05), (5.80, 5.55), (5.10, 5.05)],
        )
    if pose == 1:      # stand (arched back, deep chest, tucked belly)
        return dict(
            head=(3.66, 3.00, 2.14 if not big else 2.16, 1.98 if not big else 1.98), angle=0.02,
            neck=(4.60, 5.00, 1.02, 1.08),
            chest=(5.10, 6.30, 1.40 * g, 1.70 * g),
            body=(7.00, 6.10, 2.10 * g, 1.50 * g),
            haunch=(8.95, 6.25, 1.66 * g, 1.62 * g),
            legs=[(4.86, 7.06, 4.80, 10.72, .30), (5.58, 7.10, 5.62, 10.72, .32),
                  (9.02, 6.95, 9.18, 10.48, .38), (9.62, 6.90, 9.46, 10.52, .42)],
            paws=[(4.74, 10.86, .40, .26), (5.64, 10.86, .42, .27),
                  (9.14, 10.60, .42, .27), (9.50, 10.64, .44, .28)],
            tail=[(9.92, 5.50), (10.62, 4.80), (11.18, 3.80), (11.30, 2.88)],
            tail_w=.56, taper=.30, tip=.30,
            ear_far=[(4.16, 1.62), (4.94, .30), (5.84, 2.10)],
            ear_near=[(1.52, 2.22), (2.16, .28), (3.36, 1.72)],
            torso='stand', big=big, legs_in_path=False,
            torso_path=[(4.74, 4.70), (5.90, 4.44), (7.30, 4.42), (8.60, 4.60), (9.52, 5.06),
                        (9.94, 5.90), (9.96, 6.96), (9.60, 7.82), (8.96, 8.06), (8.36, 7.66),
                        (7.44, 7.36), (6.40, 7.22), (5.42, 7.24), (4.72, 7.02), (4.28, 6.42),
                        (4.32, 5.56)],
        )
    if pose == 2:      # loaf
        return dict(
            head=(3.62, 4.10, 2.36 if not big else 2.30, 2.16 if not big else 2.10), angle=0.03,
            neck=(4.55, 5.05, 1.16, 1.02),
            chest=(5.25, 5.80, 1.48 * g, 1.50 * g),
            body=(7.20, 5.90, 1.98 * g, 1.62 * g),
            haunch=(8.95, 5.85, 1.76 * g, 1.64 * g),
            legs=[],
            paws=[(3.62, 7.02, .86, .40), (4.58, 7.06, .84, .40)],
            tail=[(10.20, 5.50), (11.05, 6.15), (10.85, 7.10), (9.95, 7.30)],
            tail_w=.66, taper=.05, tip=.46,
            ear_far=[(3.90, 2.60), (4.70, .90), (5.60, 3.05)],
            ear_near=[(1.25, 3.25), (1.90, 1.00), (3.10, 2.75)],
            torso='loaf', big=big, legs_in_path=True,
            torso_path=[(4.10, 5.15), (3.85, 6.05), (3.95, 6.98), (4.55, 7.30), (6.00, 7.40),
                        (7.50, 7.42), (8.90, 7.36), (9.80, 6.90), (10.02, 5.90), (9.58, 5.00),
                        (8.50, 4.72), (7.10, 4.80), (5.80, 5.00), (4.90, 4.98)],
        )
    if pose == 3:      # walk (soft sway, front and back legs paired)
        return dict(
            head=(3.72, 3.06, 2.14 if not big else 2.16, 1.98 if not big else 1.98), angle=-0.05,
            neck=(4.64, 5.06, 1.02, 1.06),
            chest=(5.14, 6.34, 1.40 * g, 1.68 * g),
            body=(7.02, 6.12, 2.08 * g, 1.52 * g),
            haunch=(8.96, 6.28, 1.68 * g, 1.64 * g),
            legs=[(4.90, 7.04, 4.14, 10.60, .30), (5.60, 7.10, 6.36, 10.60, .32),
                  (9.04, 6.96, 9.42, 10.44, .38), (9.64, 6.92, 8.96, 10.44, .42)],
            paws=[(4.04, 10.74, .40, .26), (6.44, 10.74, .42, .27),
                  (9.48, 10.58, .42, .27), (8.88, 10.58, .44, .28)],
            tail=[(9.94, 5.44), (10.74, 4.76), (11.36, 3.74), (11.48, 2.82)],
            tail_w=.56, taper=.22, tip=.30,
            ear_far=[(4.20, 1.64), (4.98, .24), (5.88, 2.14)],
            ear_near=[(1.58, 2.26), (2.22, .22), (3.42, 1.76)],
            torso='walk', big=big, legs_in_path=False,
            torso_path=[(4.78, 4.76), (5.92, 4.46), (7.30, 4.44), (8.58, 4.62), (9.50, 5.08),
                        (9.92, 5.92), (9.94, 6.98), (9.58, 7.84), (8.94, 8.08), (8.34, 7.68),
                        (7.42, 7.38), (6.38, 7.24), (5.40, 7.26), (4.70, 7.04), (4.26, 6.44),
                        (4.30, 5.58)],
        )
    if pose == 4:      # stretch (chest low, rump high, rounded arch)
        return dict(
            head=(2.78, 5.34, 2.18 if not big else 2.16, 2.02 if not big else 1.98), angle=0.10,
            neck=(3.90, 5.96, 1.06, 1.04),
            chest=(5.06, 6.58, 1.38 * g, 1.52 * g),
            body=(7.55, 5.86, 2.10 * g, 1.52 * g),
            haunch=(9.48, 5.18, 1.72 * g, 1.74 * g),
            legs=[(4.66, 7.42, 2.62, 9.22, .36), (5.48, 7.54, 3.58, 9.22, .38),
                  (9.26, 6.10, 9.22, 9.22, .42), (10.08, 6.02, 10.04, 9.22, .44)],
            paws=[(2.44, 9.34, .44, .30), (3.74, 9.34, .46, .31),
                  (9.10, 9.34, .48, .32), (10.18, 9.34, .50, .32)],
            tail=[(10.56, 4.42), (11.24, 3.18), (11.34, 2.02)],
            tail_w=.60, taper=.06, tip=.40,
            ear_far=[(3.10, 3.78), (3.96, 2.12), (4.84, 4.10)],
            ear_near=[(0.56, 4.38), (1.24, 2.18), (2.40, 3.96)],
            torso='stretch', big=big, legs_in_path=False,
            torso_path=[(4.20, 6.02), (4.00, 6.86), (4.28, 7.52), (5.22, 7.86), (6.60, 7.66),
                        (7.92, 7.30), (9.04, 6.86), (9.96, 6.34), (10.02, 5.42), (9.36, 4.66),
                        (8.30, 4.60), (7.10, 4.86), (5.96, 5.28), (4.94, 5.62), (4.42, 5.56)],
        )
    if pose == 5:      # sleep (curled up)
        return dict(
            head=(4.15, 7.80, 2.30 if not big else 2.26, 2.10 if not big else 2.06), angle=0.18,
            neck=(4.95, 8.10, 1.10, .96),
            chest=(5.85, 8.20, 1.40 * g, 1.40 * g),
            body=(8.10, 8.10, 2.14 * g, 2.00 * g),
            haunch=(9.45, 8.05, 1.80 * g, 1.88 * g),
            legs=[],
            paws=[(4.05, 9.35, .80, .38), (4.95, 9.38, .78, .36)],
            tail=[(10.60, 8.55), (10.20, 9.75), (8.90, 10.15), (7.40, 10.05), (6.10, 9.85)],
            tail_w=.58, taper=.04, tip=.40,
            ear_far=[(4.40, 6.15), (5.15, 4.60), (6.00, 6.55)],
            ear_near=[(1.80, 6.55), (2.40, 4.55), (3.60, 6.25)],
            torso='sleep', big=big,
        )
    if pose == 6:      # jump (leaping, body curled forward)
        return dict(
            head=(3.50, 3.02, 2.16 if not big else 2.14, 2.00 if not big else 1.96), angle=-0.12,
            neck=(4.58, 4.82, 1.08, 1.02),
            chest=(5.44, 6.04, 1.36 * g, 1.50 * g),
            body=(7.42, 6.44, 1.94 * g, 1.36 * g),
            haunch=(9.16, 6.66, 1.62 * g, 1.52 * g),
            legs=[(5.48, 7.14, 4.02, 8.42, .36), (6.26, 7.24, 4.92, 8.72, .38),
                  (9.02, 7.40, 10.54, 8.42, .38), (9.70, 7.46, 11.22, 7.94, .40)],
            paws=[(3.90, 8.52, .42, .27), (4.80, 8.82, .42, .27),
                  (10.66, 8.52, .42, .27), (11.34, 7.96, .42, .27)],
            tail=[(10.40, 6.24), (11.24, 5.48), (11.96, 4.52)],
            tail_w=.58, taper=.08, tip=.40,
            ear_far=[(3.96, 1.66), (4.80, .22), (5.66, 2.16)],
            ear_near=[(1.28, 2.26), (1.92, .22), (3.10, 1.92)],
            torso='jump', big=big, legs_in_path=False,
            torso_path=[(4.20, 5.10), (4.10, 5.94), (4.42, 6.76), (5.34, 7.26), (6.52, 7.20),
                        (7.72, 7.00), (8.82, 6.80), (9.72, 6.40), (9.98, 5.66), (9.52, 5.00),
                        (8.44, 4.82), (7.20, 4.96), (6.02, 5.24), (4.96, 5.02)],
        )

    if pose == 8:      # beckon: sitting with one front paw raised (maneki-neko)
        return dict(
            head=(4.24, 2.92, hx_s, hy_s), angle=0.02,
            neck=(4.94, 5.32, 1.10, 1.02),
            chest=(5.18, 7.22, 1.42 * g, 1.85 * g),
            body=(6.80, 8.72, 1.88 * g, 1.84 * g),
            haunch=(8.40, 8.92, 1.98 * g, 1.98 * g),
            legs=[(4.72, 8.12, 4.74, 11.02, .40)],
            paws=[(4.70, 11.14, .52, .36), (6.80, 11.12, .60, .38)],
            tail=[(9.80, 10.02), (10.72, 9.30), (11.00, 8.12), (10.74, 7.02)],
            tail_w=.68, taper=.06, tip=.48,
            ear_far=[(4.56, 1.42), (5.38, .12), (6.38, 1.92)],
            ear_near=[(1.92, 2.02), (2.56, .08), (3.78, 1.52)],
            torso='sit', big=big, legs_in_path=True, raised=1,
            torso_path=[(4.50, 5.18), (4.34, 6.58), (4.36, 8.38), (4.46, 9.78), (4.62, 10.70),
                        (4.94, 10.90), (5.14, 10.28), (5.44, 10.92), (5.80, 10.74), (6.56, 10.64),
                        (7.76, 10.56), (8.86, 10.64), (9.68, 9.98), (9.92, 8.83), (9.51, 7.48),
                        (8.51, 6.53), (7.06, 6.03), (5.76, 5.53), (5.06, 5.03)],
            arm=[(6.30, 6.50), (7.10, 4.90)], arm_paw=(7.12, 4.58),
        )
    if pose == 9:      # groom: sitting, head dipped, one paw lifted to the muzzle
        return dict(
            head=(4.06, 3.56, hx_s, hy_s), angle=0.16,
            neck=(4.78, 5.86, 1.10, 1.04),
            chest=(5.10, 7.34, 1.42 * g, 1.82 * g),
            body=(6.72, 8.76, 1.88 * g, 1.84 * g),
            haunch=(8.34, 8.94, 1.98 * g, 1.98 * g),
            legs=[(4.68, 8.16, 4.70, 11.02, .40)],
            paws=[(4.66, 11.14, .52, .36), (6.74, 11.12, .60, .38)],
            tail=[(9.74, 10.04), (10.64, 9.34), (10.92, 8.18), (10.68, 7.10)],
            tail_w=.68, taper=.06, tip=.48,
            ear_far=[(4.40, 2.06), (5.22, .76), (6.22, 2.56)],
            ear_near=[(1.74, 2.66), (2.38, .72), (3.60, 2.16)],
            torso='sit', big=big, legs_in_path=True, raised=1,
            torso_path=[(4.44, 5.30), (4.30, 6.66), (4.34, 8.42), (4.44, 9.80), (4.60, 10.70),
                        (4.92, 10.90), (5.12, 10.28), (5.42, 10.92), (5.78, 10.74), (6.54, 10.64),
                        (7.74, 10.56), (8.84, 10.64), (9.66, 9.98), (9.90, 8.83), (9.49, 7.48),
                        (8.49, 6.53), (7.04, 6.03), (5.74, 5.53), (5.02, 5.12)],
            arm=[(5.98, 6.28), (6.62, 5.16)], arm_paw=(6.64, 4.94),
        )

    # 7: pounce (head low, rump up, tail high)
    return dict(
        head=(3.30, 4.80, 2.32 if not big else 2.28, 2.12 if not big else 2.06), angle=0.07,
        neck=(4.40, 5.95, 1.10, 1.02),
        chest=(5.25, 6.70, 1.44 * g, 1.74 * g),
        body=(7.60, 6.45, 2.22 * g, 1.74 * g),
        haunch=(9.55, 6.30, 1.88 * g, 1.86 * g),
        legs=[(4.75, 7.60, 3.40, 9.35, .40), (5.58, 7.70, 4.45, 9.40, .42),
              (9.30, 8.00, 8.65, 10.05, .46), (10.20, 8.00, 10.30, 10.05, .48)],
        paws=[(3.28, 9.46, .48, .32), (4.52, 9.50, .48, .32),
              (8.55, 10.16, .52, .34), (10.38, 10.16, .54, .34)],
        tail=[(10.70, 5.65), (11.55, 4.50), (11.65, 3.25)],
        tail_w=.66, taper=.06, tip=.44,
        ear_far=[(3.70, 3.45), (4.52, 1.80), (5.40, 3.70)],
        ear_near=[(1.00, 4.00), (1.70, 1.90), (2.90, 3.65)],
        torso='pounce', big=big,
    )


# ---------------------------------------------------------------- painting
def paint(look, pose, big=False, seed=0, chunky=False):
    p = palette(look)
    sk = skeleton(pose, big, chunky)
    a = Art()
    pattern = look['pattern']
    ear = look['ear']
    tailkind = look['tail']
    base, belly, dark, pink = p['base'], p['belly'], p['dark'], p['pink']
    hx, hy, hrx, hry = sk['head']
    bx, by, brx, bry = sk['body']
    vx, vy, vrx, vry = sk['haunch']
    cx, cy, crx, cry = sk['chest']
    nx, ny, nrx, nry = sk['neck']
    torso = sk['torso']
    light = (mix(base, '#ffffff', .22) if lum(base) > .55 else mix(base, '#ffffff', .10)) if lum(base) < .93 else mix(base, '#ffffff', .40)
    soft = mix(dark, base, .55)

    # ---------------------------------------------------------- tail (behind)
    tw = sk['tail_w'] * (1.30 if tailkind in ('bushy', 'thick') else 1.0)
    edge = mix(base, dark, .40)
    if tailkind not in ('bob',):
        a.path(sk['tail'], tw + .10, edge, taper=sk['taper'], tip=tw + .10)
    if tailkind == 'bob':
        ex, ey = sk['tail'][0]
        a.ellipse(ex, ey, .60, .56, base)
        a.ellipse(ex - .08, ey - .16, .28, .24, light)
    elif tailkind == 'bushy':
        for (ax, ay), (bxx, byy) in zip(sk['tail'], sk['tail'][1:]):
            a.capsule(ax, ay, bxx, byy, tw * .86, base)
            a.ellipse(bxx, byy, tw * 1.00, tw * .96, base)
        ex, ey = sk['tail'][-1]
        a.ellipse(ex, ey, tw * 1.06, tw * .98, base)
        a.ellipse(ex - .10, ey - .14, tw * .58, tw * .48, light)
    else:
        a.path(sk['tail'], tw, base, taper=sk['taper'], tip=sk.get('tip', 0))
        if tailkind == 'thick':
            ex, ey = sk['tail'][-1]
            a.ellipse(ex, ey, tw * 1.22, tw * 1.06, base)
        if tailkind == 'tuft':
            ex, ey = sk['tail'][-1]
            a.ellipse(ex, ey, tw * 1.05, tw * 1.02, dark)
    if pattern in ('tabby', 'tiger', 'classic', 'wolf'):
        for t in (.28, .52, .76):
            idx = min(len(sk['tail']) - 2, max(0, int(t * (len(sk['tail']) - 1))))
            tx, ty = sk['tail'][idx]
            a.ellipse(tx, ty, tw * 1.18, tw * .56, soft)
    if pattern in ('spotted', 'rosette', 'ticked'):
        ex, ey = sk['tail'][-1]
        a.ellipse(ex, ey, tw * .55, tw * .52, soft)

    # --------------------------------------------------------- far legs (behind)
    legs = sk['legs']
    raised = sk.get('raised')
    for i, (ax, ay, bxx, byy, w) in enumerate(legs):
        if i % 2 and i != raised:
            a.capsule(ax, ay, bxx, byy, w, p['shade'])
    for i, (px, py, rx, ry) in enumerate(sk['paws']):
        if i % 2 and i != raised:
            a.ellipse(px, py, rx, ry, p['shade'])

    # ----------------------------------------------------------------- torso
    spine = None
    if torso == 'stretch':
        spine = [(4.7, 7.9), (9.3, 4.4), (11.3, 4.5), (11.5, 6.6), (5.6, 8.4)]
    elif torso == 'jump':
        spine = [(4.9, 7.2), (9.4, 4.9), (11.1, 6.3), (10.0, 8.5), (5.3, 8.5)]
    outline = smooth_closed(sk['torso_path']) if sk.get('torso_path') else None
    if spine:
        a.poly(spine, base)
    if outline:
        a.poly(outline, base)
    else:
        a.ellipse(bx, by, brx, bry, base)
        a.ellipse(vx, vy, vrx, vry, base)
        a.ellipse(cx, cy, crx, cry, base)
    a.ellipse(nx, ny, nrx, nry, base)

    if outline:
        inside_outline = in_poly(outline)
        in_body = lambda x, y, pad=0: inside_outline(x, y)
    else:
        in_body = lambda x, y, pad=0: ((x - bx) / (brx + pad)) ** 2 + ((y - by) / (bry + pad)) ** 2 <= 1
    in_haunch = lambda x, y, pad=0: ((x - vx) / (vrx + pad)) ** 2 + ((y - vy) / (vry + pad)) ** 2 <= 1
    in_chest = lambda x, y, pad=0: ((x - cx) / (crx + pad)) ** 2 + ((y - cy) / (cry + pad)) ** 2 <= 1
    in_neck = lambda x, y, pad=0: ((x - nx) / (nrx + pad)) ** 2 + ((y - ny) / (nry + pad)) ** 2 <= 1

    # soft light along the back and shade underneath
    a.add(lambda x, y: in_body(x, y) and (y - by) < -bry * .44, light)
    a.add(lambda x, y: in_haunch(x, y) and (y - vy) > vry * .44, mix(p['shade'], base, .30))
    a.add(lambda x, y: in_body(x, y) and (y - by) > bry * .58, mix(p['shade'], base, .40))
    # cream chest and belly, kept clear of the legs
    body_cream = mix(base, belly, .32 if lum(base) > .5 else .40)
    a.ellipse(cx - crx * .02, cy + cry * .58, crx * .58, cry * .40, body_cream)
    a.ellipse(bx - brx * .16, by + bry * .58, brx * .42, bry * .30, body_cream)

    # ------------------------------------------------------------ fur pattern
    if outline:
        body_area = lambda x, y: in_body(x, y, -.01) or in_neck(x, y, -.01)
    else:
        body_area = lambda x, y: (in_body(x, y, -.01) or in_haunch(x, y, -.01)
                                  or in_chest(x, y, -.01) or in_neck(x, y, -.01))

    if pattern in ('tabby', 'tiger', 'classic', 'wolf'):
        gap = 1.40 if pattern == 'tiger' else 1.20
        width = .22 if pattern == 'tiger' else .16
        for i in range(-14, 16):
            sx = bx - brx + i * gap

            def stripe(x, y, sx=sx):
                pale = ((x - bx) / (brx * .70)) ** 2 + ((y - (by + bry * .80)) / (bry * .26)) ** 2 <= 1
                w = width * (1.0 - .45 * min(1.0, abs(y - (by - bry * .15)) / (bry * .95)))
                on_back = (y - by) < bry * .20
                return (abs(x - (sx + math.sin((y - by) * 1.35 + sx * .45) * .22)) < w
                        and on_back and not pale)
            a.add(lambda x, y, s=stripe: s(x, y) and body_area(x, y),
                  mix(dark, base, .16) if pattern != 'tiger' else soft)
        for i in range(-7, 9):
            sx = vx - vrx + i * gap * .90

            def hstripe(x, y, sx=sx):
                return abs(x - (sx + math.sin((y - vy) * 2.1) * .09)) < width and (y - vy) < vry * .40
            a.add(lambda x, y, s=hstripe: s(x, y) and (in_body if outline else in_haunch)(x, y, -.01), soft)
        if pattern == 'classic':
            a.ring(bx, by, brx * .58, bry * .66, .10, soft)
            a.ring(vx, vy, vrx * .48, vry * .48, .09, soft)

    elif pattern == 'spotted':
        step = .58
        for iy in range(-18, 22):
            for ix in range(-20, 28):
                gx, gy = bx + (ix + (iy % 2) * .5) * step, by + iy * step * .82
                if not (body_area(gx, gy)):
                    continue
                if _hash(ix, iy, 1.3) < .26:
                    continue
                r = .12 + .05 * _hash(ix, iy, 4.1)
                a.ellipse(gx, gy, r, r * .88, soft)

    elif pattern == 'rosette':
        step = .70
        for iy in range(-16, 20):
            for ix in range(-18, 26):
                gx, gy = bx + (ix + (iy % 2) * .5) * step, by + iy * step * .76
                if not body_area(gx, gy):
                    continue
                if _hash(ix, iy, 2.2) < .30:
                    continue
                r = .23 + .05 * _hash(ix, iy, 5.5)
                a.ring(gx, gy, r, r * .86, .065, soft)
                a.ellipse(gx, gy, r * .56, r * .48, mix(base, p['tint'], .45))

    elif pattern == 'calico':
        a.ellipse(vx + .20, vy - .35, vrx * .48, vry * .40, p['tint'])
        a.ellipse(bx - brx * .40, by - bry * .30, brx * .22, bry * .28, p['tint'])
        a.ellipse(bx + brx * .44, by + bry * .26, brx * .16, bry * .18, p['tint'])
        a.ellipse(vx + .50, vy + .26, vrx * .28, vry * .20, dark)
        a.ellipse(bx - brx * .62, by + bry * .20, brx * .13, bry * .18, dark)
        a.ellipse(cx + .14, cy + .52, crx * .30, cry * .16, p['tint'])

    elif pattern == 'tortie':
        for i in range(10):
            gx = bx - brx * .70 + (i % 4 + .5) * brx * .40
            gy = by - bry * .50 + (i // 4) * bry * .46
            a.ellipse(gx, gy, .38, .30, dark if i % 2 else p['tint'])
        a.ellipse(vx + .16, vy + .08, vrx * .40, vry * .36, p['tint'])

    elif pattern in ('tuxedo', 'bicolor'):
        a.ellipse(cx - .02, cy + cry * .30, crx * .40, cry * .52, belly)
        a.poly([(cx - .40, cy - cry * .62), (cx + .44, cy - cry * .58),
                (cx + .12, cy + cry * .70), (cx - .10, cy + cry * .70)], belly)
        a.ellipse(bx - brx * .04, by + bry * .68, brx * .30, bry * .24, belly)

    elif pattern == 'point':
        a.ellipse(bx, by - bry * .12, brx * .94, bry * .86, mix(dark, base, .90))
        a.ellipse(vx + .12, vy - .06, vrx * .88, vry * .80, mix(dark, base, .85))

    elif pattern == 'ticked':
        for iy in range(-18, 22):
            for ix in range(-20, 28):
                gx, gy = bx + ix * .36, by + iy * .32
                if body_area(gx, gy) and _hash(ix, iy, 7.7) > .54:
                    a.ellipse(gx, gy, .055, .05, mix(dark, base, .35))

    elif pattern == 'mask':
        a.ellipse(bx, by, brx * .96, bry * .96, mix(dark, base, .22))
        a.ellipse(vx + .10, vy + .10, vrx * .92, vry * .92, mix(dark, base, .34))

    # haunch thigh: a soft shade crescent reads as the folded rear leg
    if outline:
        a.capsule(vx - vrx * .30, vy + vry * .30, vx + vrx * .30, vy + vry * .16, .035, mix(base, dark, .35))
    else:
        a.ellipse(vx + .06, vy + .24, vrx * .84, vry * .74, p['shade'])
        a.ellipse(vx - .02, vy + .08, vrx * .78, vry * .68, base)

    # near legs, drawn over the belly with a thin separation line
    for i, (ax, ay, bxx, byy, w) in enumerate(legs):
        if i % 2 or sk.get('legs_in_path'):
            continue
        a.capsule(ax, ay, bxx, byy, w + .06, mix(base, dark, .30))
        a.capsule(ax, ay, bxx, byy, w, base)
        if pattern in ('ticked', 'point'):
            pass
    for i, (px, py, rx, ry) in enumerate(sk['paws']):
        if i % 2:
            continue
        if outline:
            a.ellipse(px - .02, py - .06, rx * .86, ry * .80, mix(base, belly, .55))
            for dx in (-.14, .14):
                a.capsule(px + dx, py + ry * .05, px + dx, py + ry * .50, .025, mix(p['shade'], dark, .25))
            continue
        a.ellipse(px, py, rx + .05, ry + .05, mix(base, dark, .30))
        a.ellipse(px, py, rx, ry, mix(base, belly, .55))
        for dx in (-.16, .16):
            a.capsule(px + dx, py + ry * .10, px + dx, py + ry * .58, .028, mix(p['shade'], dark, .25))
    if pattern == 'point':
        for (px, py, rx, ry), i in zip(sk['paws'], range(8)):
            if not i % 2:
                a.ellipse(px, py, rx * .92, ry * .92, mix(dark, base, .25))

    # a lifted paw (beckoning / grooming) sits in front of the chest
    if sk.get('arm'):
        (ax_arm, ay_arm), (bx_arm, by_arm) = sk['arm']
        px, py = sk['arm_paw']
        a.capsule(ax_arm, ay_arm, bx_arm, by_arm, .40, base)
        a.ellipse(px, py, .50, .42, mix(base, dark, .58))
        a.ellipse(px, py, .41, .34, mix(base, belly, .20))
        for dx in (-.15, .15):
            a.capsule(px + dx, py + .08, px + dx, py + .30, .022, mix(p['shade'], dark, .34))

    # ---------------------------------------------------------- head and ears
    if look.get('mane'):
        for i in range(24):
            ang = i / 24 * math.tau
            a.ellipse(hx + math.cos(ang) * hrx * 1.10, hy + math.sin(ang) * hry * 1.12,
                      hrx * .50, hry * .44, mix(dark, base, .28))
        for i in range(18):
            ang = i / 18 * math.tau + .16
            a.ellipse(hx + math.cos(ang) * hrx * .92, hy + math.sin(ang) * hry * .92,
                      hrx * .44, hry * .40, mix(dark, base, .50))

    head_edge = mix(base, dark, .42)
    if ear == 'fold':
        for sign, pts in ((-1, sk['ear_near']), (1, sk['ear_far'])):
            ax, ay = pts[0]
            bxx, byy = pts[1]
            a.ellipse((ax + bxx) / 2 + sign * .10, ay + .10, .94, .66, head_edge)
            a.ellipse((ax + bxx) / 2 + sign * .10, ay + .12, .84, .56, base)
        a.ellipse(hx, hy, hrx + .07, hry + .07, head_edge, rot=sk['angle'])
        a.ellipse(hx, hy, hrx, hry, base, rot=sk['angle'])
        for sign, pts in ((-1, sk['ear_near']), (1, sk['ear_far'])):
            ax, ay = pts[0]
            bxx, byy = pts[1]
            a.ellipse((ax + bxx) / 2 + sign * .12, ay + .14, .80, .50, base)
            a.ellipse((ax + bxx) / 2 + sign * .14, ay + .24, .46, .26, pink)
    else:
        scale_ear = {'big': 1.34, 'tuft': 1.12, 'curl': 1.04, 'round': .66}.get(ear, 1.0)
        ecx, ecy = hx - hrx * .02, hy - hry * .56
        for pts in (sk['ear_far'], sk['ear_near']):
            cx0 = sum(q[0] for q in pts) / 3
            cy0 = sum(q[1] for q in pts) / 3
            grow = [(cx0 + (q[0] - cx0) * 1.14, cy0 + (q[1] - cy0) * 1.12) for q in pts]
            if ear == 'round':
                mid = ((pts[0][0] + pts[2][0]) / 2, min(pts[0][1], pts[2][1]) - .34)
                tri = [(pts[0][0] + .06, pts[0][1] - .06), mid, (pts[2][0] - .06, pts[2][1] - .06)]
                cx1 = sum(q[0] for q in tri) / 3
                cy1 = sum(q[1] for q in tri) / 3
                a.poly([(cx1 + (q[0] - cx1) * 1.16, cy1 + (q[1] - cy1) * 1.14) for q in tri], head_edge)
                a.poly(tri, base)
            elif ear == 'curl':
                a.poly([(ecx + (pts[0][0] - ecx) * scale_ear, ecy + (pts[0][1] - ecy) * scale_ear),
                        (ecx + (pts[1][0] - ecx) * scale_ear * 1.05, ecy + (pts[1][1] - ecy) * scale_ear * .78),
                        (ecx + (pts[1][0] - ecx) * scale_ear * 1.28, ecy + (pts[1][1] - ecy) * scale_ear * .92),
                        (ecx + (pts[2][0] - ecx) * scale_ear, ecy + (pts[2][1] - ecy) * scale_ear)], base)
            else:
                a.poly(grow, head_edge)
                a.poly([(ecx + (x - ecx) * scale_ear, ecy + (y - ecy) * scale_ear) for x, y in pts], base)
            if ear == 'tuft':
                tip = min(pts, key=lambda q: q[1])
                a.capsule(tip[0], tip[1] + .12, tip[0] - .10, tip[1] - .42, .085, dark)
        for pts in (sk['ear_far'], sk['ear_near']):
            tip = min(pts, key=lambda q: q[1])
            mid = ((pts[0][0] + pts[2][0]) / 2, max(pts[0][1], pts[2][1]))
            if ear == 'round':
                mid = ((pts[0][0] + pts[2][0]) / 2, min(pts[0][1], pts[2][1]) - .34)
                a.poly([((pts[0][0] + mid[0]) / 2 + .04, (pts[0][1] + mid[1]) / 2 + .16),
                        (mid[0], mid[1] + .34),
                        ((pts[2][0] + mid[0]) / 2 - .02, (pts[2][1] + mid[1]) / 2 + .14)], pink)
            else:
                a.poly([(mid[0] + (tip[0] - mid[0]) * .34, mid[1] - .36),
                        (tip[0] + (mid[0] - tip[0]) * .20, tip[1] + (mid[1] - tip[1]) * .44),
                        (mid[0] + (pts[2][0] - mid[0]) * .82, mid[1] - .28)], pink)
        a.ellipse(hx, hy, hrx + .07, hry + .07, head_edge, rot=sk['angle'])
        a.ellipse(hx, hy, hrx, hry, base, rot=sk['angle'])

    # cheek tufts give the face its soft, round cat shape
    a.ellipse(hx - hrx * .50, hy + hry * .40, hrx * .54, hry * .40, base)
    a.ellipse(hx + hrx * .44, hy + hry * .42, hrx * .54, hry * .38, base)
    a.ellipse(hx, hy - hry * .10, hrx * .92, hry * .88, base, rot=sk['angle'])

    # head fur patterns
    if pattern in ('tabby', 'tiger'):
        a.poly([(hx - hrx * .38, hy - hry * .78), (hx - hrx * .22, hy - hry * .40),
                (hx - hrx * .05, hy - hry * .70), (hx + hrx * .12, hy - hry * .38),
                (hx + hrx * .28, hy - hry * .76), (hx + hrx * .31, hy - hry * .58),
                (hx + hrx * .12, hy - hry * .22), (hx - hrx * .05, hy - hry * .54),
                (hx - hrx * .22, hy - hry * .24), (hx - hrx * .41, hy - hry * .62)], soft)
        for i in range(2):
            a.capsule(hx - hrx * .92, hy - hry * (.16 - i * .20), hx - hrx * .70, hy - hry * (.20 - i * .20), .08, soft)
            a.capsule(hx + hrx * .90, hy - hry * (.14 - i * .20), hx + hrx * .66, hy - hry * (.18 - i * .20), .08, soft)
        a.capsule(hx - hrx * .30, hy - hry * .98, hx - hrx * .26, hy - hry * .70, .09, soft)
    elif pattern == 'calico':
        a.ellipse(hx + hrx * .30, hy - hry * .70, hrx * .36, hry * .22, p['tint'])
        a.ellipse(hx - hrx * .44, hy - hry * .70, hrx * .22, hry * .15, mix(dark, base, .30))
        a.ellipse(hx + hrx * .62, hy - hry * .06, hrx * .18, hry * .14, dark)
    elif pattern == 'tortie':
        a.ellipse(hx + .30, hy - .30, hrx * .44, hry * .36, p['tint'])
        a.ellipse(hx - .28, hy - .52, hrx * .24, hry * .20, dark)
    elif pattern in ('tuxedo', 'bicolor'):
        a.ellipse(hx - hrx * .12, hy + hry * .44, hrx * .58, hry * .30, belly)
        a.poly([(hx - hrx * .10, hy - hry * .30), (hx + hrx * .06, hy - hry * .92),
                (hx + hrx * .20, hy - hry * .26)], belly)
    elif pattern == 'point':
        a.ellipse(hx - .02, hy + hry * .52, hrx * .52, hry * .34, mix(dark, base, .25))
        for pts in (sk['ear_far'], sk['ear_near']):
            a.poly(pts, mix(dark, base, .15))
        a.ellipse(hx, hy - hry * .30, hrx * .62, hry * .34, mix(dark, base, .80))
    elif pattern in ('mask', 'wolf'):
        a.ellipse(hx - hrx * .05, hy - hry * .28, hrx * .72, hry * .50, mix(dark, base, .18))
        a.ellipse(hx - .02, hy + hry * .30, hrx * .54, hry * .36, belly)
    elif pattern in ('spotted', 'rosette'):
        for dx, dy, r in [(-.62, -.52, .11), (-.12, -.66, .09), (.42, -.50, .10), (.70, -.16, .08)]:
            if pattern == 'rosette':
                a.ring(hx + dx, hy + dy, r * 1.6, r * 1.35, .05, soft)
            else:
                a.ellipse(hx + dx, hy + dy, r, r * .9, soft)

    if look.get('mane'):
        for dx, dy in [(-1.50, .34), (-1.26, -.58), (-.44, -.98), (.54, -.98), (1.30, -.52), (1.54, .28)]:
            a.ellipse(hx + dx, hy + dy, hrx * .38, hry * .34, mix(dark, base, .42))

    # ---------------------------------------------------------------- face
    face(a, p, sk, look, big)

    if look.get('tear'):
        a.capsule(hx - hrx * .32, hy + hry * .04, hx - hrx * .46, hy + hry * .66, .05, p['deep'])
    if torso == 'sleep':
        ex, ey = sk['tail'][-1]
        a.ellipse(ex, ey, .52, .48, base)
    return a, p, sk


def face(a, p, sk, look, big=False):
    hx, hy, hrx, hry = sk['head']
    dark = p['dark']
    base = p['base']
    style = look.get('eye', 'round')
    soft = mix(dark, base, .55)
    ex_l = hx - hrx * .285
    ex_r = hx + hrx * .295
    ey = hy + hry * .07
    eye_rx, eye_ry = hrx * .255, hry * .275

    # muzzle sits slightly left of centre (three-quarter view)
    mx, my = hx - hrx * .03, hy + hry * .50
    nx, ny = mx - hrx * .03, my - hry * .13

    # blush under the eyes
    for ex in (ex_l, ex_r):
        a.ellipse(ex + (ex - hx) * .34, ey + eye_ry * 1.30, eye_rx * .62, eye_ry * .30,
                  mix(p['pink'], '#fff7f0', .42))

    def eye(ex, closed=False):
        a.ellipse(ex, ey, eye_rx * 1.06, eye_ry * 1.04, mix(dark, '#4a3440', .30))
        if closed:
            a.ellipse(ex, ey - .02, eye_rx, eye_ry, mix(base, '#fffdf6', .45))
            return
        a.ellipse(ex, ey, eye_rx, eye_ry, '#fff8ec')
        iris = {'star': '#6cc9a6', 'sleepy': '#93c07a'}.get(style, '#f4bb45')
        a.ellipse(ex + .015, ey + .03, eye_rx * .90, eye_ry * .92, iris)
        a.ellipse(ex + .015, ey + .06, eye_rx * .30, eye_ry * .64, '#241a20')
        a.ellipse(ex - eye_rx * .28, ey - eye_ry * .34, eye_rx * .26, eye_ry * .22, '#ffffff')
        a.ellipse(ex + eye_rx * .34, ey + eye_ry * .40, eye_rx * .15, eye_ry * .13, '#ffffff')

    if style == 'sleepy':
        for ex in (ex_l, ex_r):
            a.ellipse(ex, ey, eye_rx * 1.06, eye_ry * 1.00, base)
            a.capsule(ex - .34, ey + .04, ex + .34, ey + .04, .07, dark)
            a.capsule(ex - .22, ey - .10, ex + .04, ey - .12, .045, dark)
    elif style == 'happy':
        for ex in (ex_l, ex_r):
            a.ellipse(ex, ey + .04, eye_rx * 1.06, eye_ry * .98, base)
            a.capsule(ex - .32, ey + .12, ex - .02, ey - .20, .07, dark)
            a.capsule(ex - .02, ey - .20, ex + .30, ey + .12, .07, dark)
    elif style == 'wink':
        eye(ex_l)
        ex = ex_r
        a.ellipse(ex, ey + .04, eye_rx * 1.06, eye_ry * .98, base)
        a.capsule(ex - .30, ey + .10, ex - .02, ey - .16, .07, dark)
        a.capsule(ex - .02, ey - .16, ex + .28, ey + .10, .07, dark)
    else:
        eye(ex_l)
        eye(ex_r)

    # muzzle: two soft lobes + a rounded chin
    a.ellipse(mx - hrx * .17, my, hrx * .31, hry * .24, p['cream'])
    a.ellipse(mx + hrx * .13, my, hrx * .29, hry * .23, p['cream'])
    a.ellipse(mx - .02, my + hry * .18, hrx * .31, hry * .15, p['cream'])
    # nose
    a.poly([(nx - .19, ny - .08), (nx + .19, ny - .08), (nx + .12, ny + .06),
            (nx, ny + .15), (nx - .12, ny + .06)], mix(p['pink'], '#e8828f', .30))
    a.ellipse(nx - .06, ny - .02, .06, .045, mix('#ffffff', p['pink'], .30))
    # mouth
    a.capsule(nx, ny + .12, nx, ny + .24, .036, mix(dark, p['pink'], .35))
    a.ellipse(nx - .14, ny + .28, .14, .065, mix(dark, p['pink'], .30))
    a.ellipse(nx + .14, ny + .28, .14, .065, mix(dark, p['pink'], .30))
    a.ellipse(nx, ny + .40, .15, .07, mix(p['cream'], '#ffffff', .55))

    # whiskers
    for sx in (-1, 1):
        for dy, tilt in ((-.05, -.12), (.06, .03), (.17, .16)):
            a.capsule(nx + sx * .34, ny + .26 + dy, nx + sx * 1.05, ny + .26 + dy + tilt, .03,
                      mix('#ffffff', soft, .45))


def _largest(cells):
    comps, left = [], set(cells)
    while left:
        start = next(iter(left))
        comp, stack = {start}, [start]
        left.discard(start)
        while stack:
            cx, cy = stack.pop()
            for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                if n in left:
                    left.discard(n)
                    comp.add(n)
                    stack.append(n)
        comps.append(comp)
    return max(comps, key=len)


def _fill_holes(cells, w, h):
    cells = set(cells)
    outside, stack = set(), []
    for x in range(w):
        for y in (0, h - 1):
            if (x, y) not in cells and (x, y) not in outside:
                outside.add((x, y)); stack.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if (x, y) not in cells and (x, y) not in outside:
                outside.add((x, y)); stack.append((x, y))
    while stack:
        x, y = stack.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in cells and (nx, ny) not in outside:
                outside.add((nx, ny)); stack.append((nx, ny))
    return cells | {(x, y) for y in range(h) for x in range(w) if (x, y) not in outside}


def _rim(grid, w, h, color):
    edge = []
    for (x, y) in grid:
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if nx < 0 or ny < 0 or nx >= w or ny >= h or (nx, ny) not in grid:
                edge.append((x, y))
                break
    for p in edge:
        grid[p] = color
    return grid


def _trim_nubs(cells):
    """Drop lone-cell whiskers and ear tips so every piece can stay chunky."""
    cells = set(cells)
    for _ in range(3):
        lonely = [p for p in cells
                  if sum((p[0] + dx, p[1] + dy) in cells for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) <= 1]
        if not lonely:
            break
        for p in lonely:
            cells.discard(p)
        if not cells:
            break
    return cells


def mask(look, pose, big=False, seed=0, scale=1.15, chunky=False):
    """Puzzle silhouette: cells whose centre lies inside the cat."""
    a, p, sk = paint(look, pose, big, seed, chunky)
    W, H = math.ceil(16 * scale), math.ceil(12 * scale)
    cells = {(x, y) for y in range(H) for x in range(W)
             if a.ink((x + .5) / scale, (y + .5) / scale)}
    cells = _trim_nubs(_fill_holes(_largest(cells), W, H))
    minx = min(x for x, _ in cells); miny = min(y for _, y in cells)
    maxx = max(x for x, _ in cells); maxy = max(y for _, y in cells)
    return {(x - minx, y - miny) for x, y in cells}, (maxx - minx + 1, maxy - miny + 1), (minx, miny)


def art(look, pose, detail=4, big=False, seed=0, scale=1.15, chunky=False):
    """Puzzle data: (w, h, palette, pixels) with detail*detail dots per cell."""
    cells, (w, h), (ox, oy) = mask(look, pose, big, seed, scale, chunky)
    a, p, sk = paint(look, pose, big, seed, chunky)
    rim = p['rim']
    dots = {}
    for (x, y) in cells:
        for j in range(detail):
            for i in range(detail):
                u = (ox + x + (i + .5) / detail) / scale
                v = (oy + y + (j + .5) / detail) / scale
                c = a.ink(u, v)
                if c:
                    dots[(x * detail + i, y * detail + j)] = c
    _rim(dots, w * detail, h * detail, rim)
    colors, pixels = [], []
    symbols = '0123456789abcdefghijklmnopqrstuvwxyz'
    for (x, y) in sorted(cells, key=lambda q: (q[1], q[0])):
        shades = []
        for j in range(detail):
            for i in range(detail):
                c = dots.get((x * detail + i, y * detail + j)) or p['base']
                shades.append(c)
                if c not in colors:
                    colors.append(c)
        pixels.append([x, y, ''.join(symbols[colors.index(c)] for c in shades)])
    if len(colors) > 36:
        raise RuntimeError(f'{len(colors)} colours for {look["pattern"]} pose {pose}')
    return w, h, colors, pixels


def image(look, pose, w, h, ox, oy, scale=1.15, dots=7, big=False, seed=0, chunky=False):
    """Illustration sprite: exactly the mask box, `dots` dots per puzzle cell."""
    a, p, sk = paint(look, pose, big, seed, chunky)
    W, H = w * dots, h * dots
    grid = {}
    for y in range(H):
        for x in range(W):
            u = (ox + (x + .5) / dots) / scale
            v = (oy + (y + .5) / dots) / scale
            c = a.ink(u, v)
            if c:
                grid[(x, y)] = c
    filled = _fill_holes(set(grid), W, H)
    for key in filled:
        grid.setdefault(key, p['base'])
    grid = {k: v for k, v in grid.items() if k in filled}
    _rim(grid, W, H, p['rim'])
    colors, rows = [], [['.'] * W for _ in range(H)]
    symbols = '0123456789abcdefghijklmnopqrstuvwxyz'
    for (x, y), c in sorted(grid.items(), key=lambda q: (q[0][1], q[0][0])):
        if c not in colors:
            colors.append(c)
        rows[y][x] = symbols[colors.index(c)]
    return W, H, colors, [''.join(r) for r in rows]

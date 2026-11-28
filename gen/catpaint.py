"""Pixel cats for バズるパズル — drawn in puzzle-cell space.

A cat is built from a handful of overlapping cell-scale shapes (so the
silhouette is always one connected, hole-free mass), then painted with fur
patterns.  The mask is the set of cells inside those shapes; each cell gets
4 x 4 (or more) dots of the same painting, which is what a block piece shows.

Poses: 0 sit, 1 stand, 2 loaf, 3 walk, 4 stretch.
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
    return mix(c, '#241a20', t)


def lighten(c, t=0.45):
    return mix(c, '#fffdf6', t)


def _hash(x, y, seed):
    n = math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return n - math.floor(n)


def _lum(c):
    r, g, b = _rgb(c)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


# ------------------------------------------------------------------ shapes
class Art:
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

    def path(self, pts, w, color, taper=0.0):
        for i, ((ax, ay), (bx, by)) in enumerate(zip(pts, pts[1:])):
            ww = w * (1 - taper * i / max(1, len(pts) - 1))
            self.capsule(ax, ay, bx, by, ww, color)
            self.ellipse(bx, by, ww, ww, color)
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
    base, belly, dark, pink = pal
    return dict(base=base, belly=belly, dark=dark, pink=pink,
                tint=look.get('tint', base), shade=shade(base, .18),
                light=lighten(base, .38), cream=lighten(belly, .12) if _lum(belly) > .82 else belly)


# --------------------------------------------------------------- skeletons
def skeleton(pose, big=False):
    """Cell-space anchors.  1 unit = 1 puzzle cell; the floor is y = 12.6."""
    g = 1.12 if big else 1.0
    if pose == 0:      # sit
        return dict(
            head=(3.85, 3.55, 2.05 * g, 1.90 * g), angle=-0.05,
            neck=(4.75, 5.35, 1.40 * g, 1.25 * g),
            chest=(4.55, 7.20, 1.75 * g, 2.20 * g),
            body=(7.05, 9.00, 2.45 * g, 2.70 * g),
            haunch=(8.55, 9.55, 2.30 * g, 2.40 * g),
            legs=[(3.60, 9.20, 3.55, 12.45, .72), (4.75, 9.55, 4.70, 12.45, .78)],
            paws=[(3.50, 12.55, 1.05, .45), (4.65, 12.57, 1.05, .45)],
            tail=[(9.95, 11.55), (10.85, 10.95), (11.30, 9.20), (11.15, 7.35)],
            tail_w=.62, taper=.24,
            ear_far=[(4.55, 2.35), (5.55, .15), (6.45, 2.45)],
            ear_near=[(1.55, 2.45), (2.45, .15), (3.75, 2.25)],
        )
    if pose == 1:      # stand
        return dict(
            head=(4.00, 3.60, 2.25 * g, 2.05 * g), angle=-0.02,
            neck=(5.20, 5.25, 1.55 * g, 1.45 * g),
            chest=(5.85, 6.85, 2.00 * g, 2.30 * g),
            body=(9.00, 6.90, 3.45 * g, 2.10 * g),
            haunch=(11.05, 7.00, 2.15 * g, 2.15 * g),
            legs=[(5.55, 8.45, 5.45, 12.30, .86), (6.95, 8.50, 6.85, 12.30, .92),
                  (10.30, 8.50, 10.20, 12.30, .96), (11.70, 8.50, 11.60, 12.30, 1.02)],
            paws=[(5.35, 12.46, 1.05, .48), (6.75, 12.48, 1.05, .48),
                  (10.10, 12.46, 1.10, .50), (11.50, 12.48, 1.10, .50)],
            tail=[(13.05, 6.55), (13.95, 5.35), (14.20, 3.45)],
            tail_w=.66, taper=.22,
            ear_far=[(4.35, 2.30), (5.35, .10), (6.25, 2.40)],
            ear_near=[(1.35, 2.40), (2.25, .10), (3.55, 2.20)],
        )
    if pose == 2:      # loaf
        return dict(
            head=(3.60, 4.05, 2.00 * g, 1.85 * g), angle=0.03,
            neck=(4.60, 5.25, 1.30 * g, 1.10 * g),
            chest=(5.20, 5.90, 1.85 * g, 1.70 * g),
            body=(8.45, 5.75, 3.45 * g, 1.90 * g),
            haunch=(10.80, 5.55, 2.05 * g, 1.90 * g),
            legs=[],
            paws=[(3.55, 6.75, 1.05, .45), (4.70, 6.90, 1.00, .45)],
            tail=[(11.80, 5.35), (12.65, 6.10), (12.30, 7.05), (11.45, 7.20)],
            tail_w=.58, taper=.18,
            ear_far=[(4.35, 2.85), (5.35, .65), (6.25, 2.95)],
            ear_near=[(1.45, 2.95), (2.35, .65), (3.65, 2.75)],
        )
    if pose == 3:      # walk
        return dict(
            head=(3.85, 3.70, 2.25 * g, 2.05 * g), angle=-0.06,
            neck=(5.05, 5.30, 1.55 * g, 1.45 * g),
            chest=(5.70, 6.85, 2.00 * g, 2.25 * g),
            body=(8.90, 6.85, 3.50 * g, 2.05 * g),
            haunch=(11.05, 7.00, 2.15 * g, 2.15 * g),
            legs=[(5.45, 8.45, 4.05, 12.30, .86), (6.85, 8.50, 7.75, 12.30, .92),
                  (10.35, 8.50, 11.60, 12.30, .96), (11.70, 8.50, 10.25, 12.30, 1.02)],
            paws=[(3.90, 12.46, 1.05, .48), (7.90, 12.48, 1.05, .48),
                  (11.75, 12.46, 1.10, .50), (10.10, 12.48, 1.10, .50)],
            tail=[(13.00, 6.50), (13.95, 5.85), (14.35, 4.45), (14.45, 3.20)],
            tail_w=.66, taper=.22,
            ear_far=[(4.20, 2.40), (5.20, .20), (6.10, 2.50)],
            ear_near=[(1.20, 2.50), (2.10, .20), (3.40, 2.30)],
        )
    # 4: stretch
    return dict(
        head=(3.60, 5.35, 2.20 * g, 2.00 * g), angle=0.08,
        neck=(4.75, 6.05, 1.50 * g, 1.35 * g),
        chest=(5.95, 6.90, 1.95 * g, 1.95 * g),
        body=(8.90, 5.95, 3.30 * g, 1.95 * g),
        haunch=(11.55, 4.80, 2.25 * g, 2.30 * g),
        legs=[(5.55, 7.45, 2.15, 9.35, .84), (6.55, 7.55, 3.35, 9.45, .88),
              (10.95, 6.10, 10.80, 9.35, .94), (12.25, 6.00, 12.10, 9.35, 1.00)],
        paws=[(1.95, 9.52, 1.05, .48), (3.15, 9.62, 1.05, .48),
              (10.60, 9.50, 1.05, .48), (11.90, 9.50, 1.05, .48)],
        tail=[(13.60, 4.10), (14.20, 2.30)],
        tail_w=.66, taper=.20,
        ear_far=[(4.05, 3.90), (5.05, 1.70), (5.95, 4.00)],
        ear_near=[(1.05, 4.00), (1.95, 1.70), (3.25, 3.80)],
    )


# ---------------------------------------------------------------- painting
def paint(look, pose, big=False, seed=0):
    p = palette(look)
    sk = skeleton(pose, big)
    a = Art()
    pattern = look['pattern']
    ear = look['ear']
    tailkind = look['tail']
    base, belly, dark, pink = p['base'], p['belly'], p['dark'], p['pink']
    hcx, hcy, hrx, hry = sk['head']
    bx, by, brx, bry = sk['body']
    vx, vy, vrx, vry = sk['haunch']
    cx, cy, crx, cry = sk['chest']
    nx, ny, nrx, nry = sk['neck']

    # tail behind the body
    tw = sk['tail_w'] * (1.45 if tailkind in ('bushy', 'thick') else 1.0)
    if tailkind == 'bushy':
        for (ax, ay), (bx2, by2) in zip(sk['tail'], sk['tail'][1:]):
            a.capsule(ax, ay, bx2, by2, tw * .8, base)
            a.ellipse(bx2, by2, tw * .95, tw * .9, base)
        ex, ey = sk['tail'][-1]
        a.ellipse(ex, ey, tw, tw * .9, base)
    else:
        a.path(sk['tail'], tw, base, taper=sk['taper'])
        if tailkind == 'tuft':
            ex, ey = sk['tail'][-1]
            a.ellipse(ex, ey, tw * 1.5, tw * 1.4, dark)

    # far legs behind the body
    for i, (ax, ay, bx2, by2, w) in enumerate(sk['legs']):
        if i % 2:
            a.capsule(ax, ay, bx2, by2, w, p['shade'])
    for i, (px, py, rx, ry) in enumerate(sk['paws']):
        if i % 2:
            a.ellipse(px, py, rx, ry, p['shade'])

    # body mass
    if pose == 4:
        a.poly([(4.0, 7.4), (10.2, 4.4), (12.2, 5.6), (12.0, 7.2), (5.6, 8.2)], base)
    a.ellipse(bx, by, brx, bry, base)
    a.ellipse(vx, vy, vrx, vry, base)
    a.ellipse(cx, cy, crx, cry, base)
    a.ellipse(nx, ny, nrx, nry, base)

    for i, (ax, ay, bx2, by2, w) in enumerate(sk['legs']):
        if not i % 2:
            a.capsule(ax, ay, bx2, by2, w, base)
    for i, (px, py, rx, ry) in enumerate(sk['paws']):
        if not i % 2:
            a.ellipse(px, py, rx, ry, base)

    # leg gaps for the standing poses
    if pose in (1, 3):
        front_gap = (sk['legs'][0][0] + sk['legs'][1][0]) / 2
        rear_gap = (sk['legs'][2][0] + sk['legs'][3][0]) / 2
        a.cut_ellipse(front_gap, 11.6, .38, 2.6)
        a.cut_ellipse((sk['legs'][1][0] + sk['legs'][2][0]) / 2, 11.4, .55, 2.4)
        a.cut_ellipse(rear_gap, 11.6, .40, 2.6)

    # light belly / chest / shading
    a.add(lambda x, y: (((x - bx) / brx) ** 2 + ((y - by) / bry) ** 2 <= 1) and (y - by) < -bry * .35, p['shade'])
    a.add(lambda x, y: (((x - vx) / vrx) ** 2 + ((y - vy) / vry) ** 2 <= 1) and (y - vy) < -vry * .38, p['shade'])
    a.ellipse(bx, by + bry * .62, brx * .80, bry * .36, belly)
    a.ellipse(cx, cy + cry * .48, crx * .80, cry * .40, belly)

    # head (skull + cheeks + chin for a round cat face)
    if look.get('mane'):
        a.ellipse(hcx - hrx * .10, hcy + hry * .12, hrx * 1.55, hry * 1.55, p['dark'])
        a.ellipse(hcx - hrx * .10, hcy + hry * .12, hrx * 1.30, hry * 1.30, mix(p['dark'], p['base'], .35))
    a.ellipse(hcx, hcy, hrx, hry, base, rot=sk['angle'])
    a.ellipse(hcx - hrx * .18, hcy + hry * .42, hrx * .86, hry * .52, base)
    a.ellipse(hcx - hrx * .62, hcy + hry * .30, hrx * .42, hry * .40, base)
    scale_ear = {'big': 1.26, 'tuft': 1.10, 'curl': 1.02, 'fold': .72, 'round': .48}.get(ear, 1.0)
    ecx, ecy = hcx - .18, hcy - hry * .48
    for pts in (sk['ear_far'], sk['ear_near']):
        scaled = [(ecx + (x - ecx) * scale_ear, ecy + (y - ecy) * scale_ear) for x, y in pts]
        if ear == 'round':
            ax, ay = scaled[0]
            bx2, by2 = scaled[1]
            a.ellipse((ax + bx2) / 2 - .10, min(ay, by2) - .30, .86, .78, base)
        elif ear == 'fold':
            a.poly([(scaled[0][0], scaled[0][1] + .20), (scaled[1][0], scaled[1][1] + 1.0),
                    (scaled[2][0], scaled[2][1] + .10)], base)
        else:
            a.poly(scaled, base)
        if ear == 'tuft':
            tip = min(scaled, key=lambda q: q[1])
            a.capsule(tip[0], tip[1] + .12, tip[0] - .18, tip[1] - .45, .10, dark)
    if ear != 'round':
        for pts in (sk['ear_far'], sk['ear_near']):
            tip = min(pts, key=lambda q: q[1])
            mid = ((pts[0][0] + pts[2][0]) / 2, max(pts[0][1], pts[2][1]))
            a.poly([(mid[0] + (tip[0] - mid[0]) * .20, mid[1] - .30),
                    (tip[0] + (mid[0] - tip[0]) * .26, tip[1] + (mid[1] - tip[1]) * .34),
                    (mid[0] + (pts[2][0] - mid[0]) * .76, mid[1] - .24)], pink)

    # muzzle
    a.ellipse(hcx - hrx * .42, hcy + hry * .46, hrx * .52, hry * .38, p['cream'])
    a.ellipse(hcx - hrx * .88, hcy + hry * .22, hrx * .26, hry * .24, p['cream'])
    return a, p, sk


def patterns(a, look, p, sk, big=False):
    kind = look['pattern']
    dark, base, tint = p['dark'], p['base'], p['tint']
    bx, by, brx, bry = sk['body']
    vx, vy, vrx, vry = sk['haunch']
    hcx, hcy, hrx, hry = sk['head']
    cx, cy, crx, cry = sk['chest']

    def in_body(x, y, pad=0):
        return ((x - bx) / (brx + pad)) ** 2 + ((y - by) / (bry + pad)) ** 2 <= 1

    def in_haunch(x, y, pad=0):
        return ((x - vx) / (vrx + pad)) ** 2 + ((y - vy) / (vry + pad)) ** 2 <= 1

    if kind in ('tabby', 'tiger', 'wolf', 'classic'):
        gap = 1.05 if kind == 'tiger' else .82
        width = .30 if kind == 'tiger' else .17
        for i in range(-10, 14):
            sx = bx - brx + i * gap

            def stripe(x, y, sx=sx):
                belly = ((x - bx) / (brx * .78)) ** 2 + ((y - (by + bry * .66)) / (bry * .34)) ** 2 <= 1
                return abs(x - (sx + math.sin((y - by) * 1.1 + sx * .3) * .20)) < width and not belly
            a.add(lambda x, y, s=stripe: s(x, y) and (in_body(x, y, .15) or in_haunch(x, y, .12)), dark)
        for i in range(-6, 8):
            sx = vx - vrx + i * gap * .95

            def hstripe(x, y, sx=sx):
                return abs(x - (sx + math.sin((y - vy) * 1.8) * .13)) < width and (y - vy) < vry * .55
            a.add(lambda x, y, s=hstripe: s(x, y) and in_haunch(x, y, .1), dark)
        for t in (.30, .58, .84):
            idx = min(len(sk['tail']) - 2, max(0, int(t * (len(sk['tail']) - 1))))
            tx, ty = sk['tail'][idx]
            a.ellipse(tx, ty, sk['tail_w'] * 1.25, sk['tail_w'] * .75, dark)
        # forehead M (short strokes, clear of the eyes)
        a.poly([(hcx - hrx * .34, hcy - hry * .82), (hcx - hrx * .20, hcy - hry * .48),
                (hcx - hrx * .06, hcy - hry * .74), (hcx + hrx * .10, hcy - hry * .46),
                (hcx + hrx * .28, hcy - hry * .80), (hcx + hrx * .30, hcy - hry * .68),
                (hcx + hrx * .12, hcy - hry * .34), (hcx - hrx * .06, hcy - hry * .62),
                (hcx - hrx * .20, hcy - hry * .36), (hcx - hrx * .38, hcy - hry * .72)], dark)
        for dy in (0.0, .28):
            a.capsule(hcx - hrx * .98, hcy + hry * (.20 + dy), hcx - hrx * .62, hcy + hry * (.14 + dy), .05, dark)
        for (ax, ay, bx2, by2, w) in sk['legs']:
            for t in (.42, .66, .86):
                a.ellipse(ax + (bx2 - ax) * t, ay + (by2 - ay) * t, w * 1.1, w * .48, dark)

    elif kind == 'spotted':
        step = .62
        for iy in range(-14, 18):
            for ix in range(-16, 22):
                gx, gy = bx + (ix + (iy % 2) * .5) * step, by + iy * step * .84
                if not (in_body(gx, gy, .2) or in_haunch(gx, gy, .18)):
                    continue
                if _hash(ix, iy, 1.3) < .3:
                    continue
                r = .12 + .07 * _hash(ix, iy, 4.1)
                a.ellipse(gx, gy, r, r * .85, dark)
        for iy in range(-6, 7):
            for ix in range(-6, 7):
                gx, gy = vx + ix * .56, vy + iy * .5
                if in_haunch(gx, gy, .22) and _hash(ix, iy, 9.2) > .42:
                    a.ellipse(gx, gy, .12, .11, dark)
        for (ax, ay, bx2, by2, w) in sk['legs']:
            for t in (.28, .55, .82):
                a.ellipse(ax + (bx2 - ax) * t, ay + (by2 - ay) * t, .10, .09, dark)
        for dx, dy in [(-.35, -.55), (.02, -.62), (.38, -.5), (-.12, -.26)]:
            a.ellipse(hcx + dx, hcy + dy, .09, .08, dark)
        tx, ty = sk['tail'][-1]
        for i in range(3):
            a.ellipse(tx - .12 - i * .30, ty + .08 + i * .2, .11, .10, dark)

    elif kind == 'rosette':
        step = .78
        for iy in range(-12, 16):
            for ix in range(-13, 19):
                gx, gy = bx + (ix + (iy % 2) * .5) * step, by + iy * step * .76
                if not (in_body(gx, gy, .12) or in_haunch(gx, gy, .1)) or _hash(ix, iy, 2.2) < .34:
                    continue
                r = .26 + .07 * _hash(ix, iy, 5.5)
                a.ring(gx, gy, r, r * .86, .08, dark)
                a.ellipse(gx, gy, r * .5, r * .44, mix(base, tint, .45))
        for iy in range(-4, 5):
            for ix in range(-4, 5):
                gx, gy = vx + ix * .62, vy + iy * .56
                if in_haunch(gx, gy, .24) and _hash(ix, iy, 6.1) > .5:
                    a.ring(gx, gy, .20, .18, .06, dark)
        for (ax, ay, bx2, by2, w) in sk['legs']:
            for t in (.45, .75):
                a.ellipse(ax + (bx2 - ax) * t, ay + (by2 - ay) * t, .13, .12, dark)
        tx, ty = sk['tail'][-1]
        for i in range(3):
            a.ellipse(tx - .1 - i * .3, ty + .06 + i * .2, .16, .14, dark)

    elif kind == 'calico':
        a.ellipse(vx + .30, vy - .30, vrx * .50, vry * .46, tint)
        a.ellipse(bx - brx * .55, by - bry * .30, brx * .26, bry * .38, tint)
        a.ellipse(bx + brx * .40, by + bry * .30, brx * .22, bry * .28, tint)
        a.ellipse(hcx + hrx * .34, hcy - hry * .46, hrx * .40, hry * .34, tint)
        a.ellipse(vx - vrx * .62, vy + vry * .34, vrx * .28, vry * .26, dark)
        a.ellipse(bx - brx * .70, by + bry * .10, brx * .18, bry * .30, dark)
        a.ellipse(hcx + hrx * .06, hcy - hry * .68, hrx * .24, hry * .18, dark)
        a.ellipse(bx + brx * .55, by - bry * .40, brx * .15, bry * .18, dark)
        a.ellipse(vx + .20, vy + .55, vrx * .22, vry * .20, dark)

    elif kind == 'tortie':
        for i in range(9):
            gx = bx - brx * .75 + (i % 3 + .5) * brx * .6
            gy = by - bry * .55 + (i // 3) * bry * .55
            a.ellipse(gx, gy, .48, .38, dark if i % 2 else tint)
        a.ellipse(hcx + .26, hcy - .2, hrx * .52, hry * .4, tint)
        a.ellipse(hcx - .22, hcy - .5, hrx * .3, hry * .26, dark)

    elif kind == 'tuxedo':
        a.ellipse(cx, cy + cry * .42, crx * .62, cry * .40, p['belly'])
        a.ellipse(bx - brx * .2, by + bry * .72, brx * .34, bry * .34, p['belly'])
        a.ellipse(hcx - hrx * .30, hcy + hry * .34, hrx * .46, hry * .34, p['belly'])
        a.poly([(hcx - hrx * .16, hcy - hry * .44), (hcx + hrx * .02, hcy - hry * .96),
                (hcx + hrx * .18, hcy - hry * .40)], p['belly'])

    elif kind == 'bicolor':
        a.ellipse(cx, cy + cry * .36, crx * .66, cry * .44, p['belly'])
        a.ellipse(bx - brx * .22, by + bry * .70, brx * .36, bry * .36, p['belly'])
        a.ellipse(hcx - hrx * .30, hcy + hry * .30, hrx * .48, hry * .36, p['belly'])
        a.poly([(hcx - hrx * .14, hcy - hry * .46), (hcx + hrx * .02, hcy - hry * .98),
                (hcx + hrx * .18, hcy - hry * .42)], p['belly'])

    elif kind == 'point':
        a.ellipse(hcx - hrx * .06, hcy + hry * .02, hrx * .70, hry * .50, dark)
        for pts in (sk['ear_far'], sk['ear_near']):
            a.poly(pts, dark)
        a.path(sk['tail'], sk['tail_w'] * 1.02, dark, taper=sk['taper'])
        for (ax, ay, bx2, by2, w) in sk['legs']:
            a.capsule(ax + (bx2 - ax) * .55, ay + (by2 - ay) * .55, bx2, by2, w * .96, dark)
        for (px, py, rx, ry) in sk['paws']:
            a.ellipse(px, py, rx * .9, ry * .9, dark)

    elif kind == 'ticked':
        for iy in range(-16, 20):
            for ix in range(-18, 24):
                gx, gy = bx + ix * .38, by + iy * .34
                if (in_body(gx, gy, .12) or in_haunch(gx, gy, .1)) and _hash(ix, iy, 7.7) > .54:
                    a.ellipse(gx, gy, .06, .055, mix(dark, base, .28))
        for iy in range(-5, 6):
            for ix in range(-5, 6):
                gx, gy = hcx + ix * .33, hcy + iy * .30
                if ((gx - hcx) / hrx) ** 2 + ((gy - hcy) / hry) ** 2 <= .9 and _hash(ix, iy, 3.3) > .5:
                    a.ellipse(gx, gy, .05, .045, mix(dark, base, .3))


def face(a, p, sk, look, big=False):
    hcx, hcy, hrx, hry = sk['head']
    dark = p['dark']
    style = look.get('eye', 'round')
    ex, ey = hcx - hrx * .18, hcy - hry * .14
    a.ellipse(ex + .02, ey + .03, .56, .58, mix(p['base'], dark, .32))
    a.ellipse(ex, ey, .50, .53, dark)
    a.ellipse(ex, ey, .42, .45, '#fff8ec')
    iris = '#f2b73c' if style != 'sleepy' else '#c9a25c'
    a.ellipse(ex + .02, ey + .03, .29, .38, iris)
    a.ellipse(ex + .02, ey + .03, .11, .32, '#241a20')
    a.ellipse(ex - .12, ey - .16, .10, .10, '#ffffff')
    if style in ('sleepy', 'happy'):
        a.ellipse(ex, ey - .40, .54, .26, p['base'])
        a.capsule(ex - .44, ey - .2, ex + .44, ey - .2, .075, dark)
    if style == 'wink':
        a.ellipse(ex, ey - .34, .54, .28, p['base'])
        a.capsule(ex - .38, ey - .1, ex + .38, ey - .1, .09, dark)

    mx, my = hcx - hrx * .55, hcy + hry * .50
    a.ellipse(mx, my, hrx * .50, hry * .40, p['cream'])
    a.ellipse(mx - hrx * .16, my + hry * .06, hrx * .26, hry * .24, lighten(p['cream'], .25))
    nxx, nyy = mx - hrx * .34, my - hry * .08
    a.poly([(nxx - .24, nyy - .12), (nxx + .24, nyy - .12), (nxx, nyy + .14)], p['pink'])
    a.capsule(nxx, nyy + .10, nxx, nyy + .24, .045, mix(dark, p['pink'], .3))
    a.ellipse(nxx - .14, nyy + .30, .13, .06, mix(dark, p['pink'], .3))
    a.ellipse(nxx + .14, nyy + .30, .13, .06, mix(dark, p['pink'], .3))
    a.ellipse(hcx - hrx * .04, hcy + hry * .62, .27, .13, p['pink'])
    for dx, dy in ((-1.0, -.16), (-1.05, .06), (-.96, .28)):
        for t in (.34, .60, .86):
            a.ellipse(nxx + dx * t, nyy + .22 + dy * t, .075, .045, mix(dark, p['belly'], .2))


def mane(a, p, sk):
    hcx, hcy, hrx, hry = sk['head']
    for i in range(18):
        ang = i / 18 * math.tau
        a.ellipse(hcx + math.cos(ang) * hrx * 1.12, hcy + math.sin(ang) * hry * 1.05,
                  hrx * .46, hry * .40, mix(p['dark'], p['base'], .28))


# ------------------------------------------------------------------ sample
def _rim(grid, w, h, color):
    edge = []
    for (x, y) in list(grid):
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if nx < 0 or ny < 0 or nx >= w or ny >= h or (nx, ny) not in grid:
                edge.append((x, y))
                break
    for p in edge:
        grid[p] = color
    return grid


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


def _paint(look, pose, big, seed):
    a, p, sk = paint(look, pose, big, seed)
    patterns(a, look, p, sk, big)
    face(a, p, sk, look, big=big)
    if look.get('tear'):
        a.capsule(sk['head'][0] - .5, sk['head'][1] + .18, sk['head'][0] - .68, sk['head'][1] + .8, .06, p['dark'])
    return a, p, sk


def mask(look, pose, big=False, seed=0, scale=1.0):
    """The puzzle silhouette: cells whose centre is inside the cat."""
    a, p, sk = _paint(look, pose, big, seed)
    w, h = math.ceil(22 * scale), math.ceil(18 * scale)
    cells = {(x, y) for y in range(h) for x in range(w)
             if a.ink((x + .5) / scale, (y + .5) / scale)}
    cells = _fill_holes(_largest(cells), w, h)
    minx = min(x for x, _ in cells)
    miny = min(y for _, y in cells)
    maxx = max(x for x, _ in cells)
    maxy = max(y for _, y in cells)
    return {(x - minx, y - miny) for x, y in cells}, (maxx - minx + 1, maxy - miny + 1)


def _fill_holes(cells, w, h):
    """Fill enclosed gaps, starting the flood fill from the empty border."""
    cells = set(cells)
    outside, stack = set(), []
    for x in range(w):
        for y in (0, h - 1):
            if (x, y) not in cells and (x, y) not in outside:
                outside.add((x, y))
                stack.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if (x, y) not in cells and (x, y) not in outside:
                outside.add((x, y))
                stack.append((x, y))
    while stack:
        x, y = stack.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in cells and (nx, ny) not in outside:
                outside.add((nx, ny))
                stack.append((nx, ny))
    return cells | {(x, y) for y in range(h) for x in range(w) if (x, y) not in outside}


def art(look, pose, detail=4, big=False, seed=0, scale=1.0):
    """Puzzle data: (w, h, palette, pixels) with detail*detail dots per cell."""
    cells, (w, h) = mask(look, pose, big, seed, scale)
    a, p, sk = _paint(look, pose, big, seed)
    W, H = math.ceil(22 * scale), math.ceil(18 * scale)
    raw = {(x, y) for y in range(H) for x in range(W) if a.ink((x + .5) / scale, (y + .5) / scale)}
    raw = _fill_holes(_largest(raw), W, H)
    ox = min(x for x, _ in raw)
    oy = min(y for _, y in raw)

    dots = {}
    for (x, y) in cells:
        for j in range(detail):
            for i in range(detail):
                u = (x + ox + (i + .5) / detail) / scale if False else (ox + x + (i + .5) / detail) / scale
                v = (oy + y + (j + .5) / detail) / scale
                c = a.ink(u, v) or a.ink((ox + x + .5) / scale, (oy + y + .5) / scale)
                if c:
                    dots[(x * detail + i, y * detail + j)] = c
    _rim(dots, w * detail, h * detail, mix(p['base'], p['dark'], .5) if _lum(p['base']) > .55 else mix(p['base'], '#1a1218', .55))
    colors, pixels = [], []
    symbols = '0123456789abcdefghijklmnopqrstuvwxyz'
    for (x, y) in sorted(cells, key=lambda q: (q[1], q[0])):
        if True:
            shades = []
            for j in range(detail):
                for i in range(detail):
                    c = dots.get((x * detail + i, y * detail + j))
                    if c is None:
                        c = dots.get((x * detail, y * detail)) or p['base']
                    if c is None:
                        c = p['base']
                    shades.append(c)
                    if c not in colors:
                        colors.append(c)
            pixels.append([x, y, ''.join(symbols[colors.index(c)] for c in shades)])
    if len(colors) > 36:
        raise RuntimeError(f'{len(colors)} colours for {look["pattern"]}')
    return w, h, colors, pixels


def image(look, pose, dots=7, big=False, seed=0, scale=1.0):
    """Display sprite: one symbol per dot at `dots` dots per cell."""
    cells, (w, h) = mask(look, pose, big, seed, scale)
    a, p, sk = _paint(look, pose, big, seed)
    W, H = math.ceil(22 * scale), math.ceil(18 * scale)
    raw = {(x, y) for y in range(H) for x in range(W) if a.ink((x + .5) / scale, (y + .5) / scale)}
    raw = _fill_holes(_largest(raw), W, H)
    ox = min(x for x, _ in raw)
    oy = min(y for _, y in raw)
    W, H = w * dots, h * dots
    grid = {}
    for (x, y) in cells:
        for j in range(dots):
            for i in range(dots):
                c = a.ink((ox + x + (i + .5) / dots) / scale, (oy + y + (j + .5) / dots) / scale)
                if c:
                    grid[(x * dots + i, y * dots + j)] = c
    # cells whose dots all missed take their centre colour
    for (x, y) in cells:
        c = a.ink((ox + x + .5) / scale, (oy + y + .5) / scale) or p['base']
        for j in range(dots):
            for i in range(dots):
                grid.setdefault((x * dots + i, y * dots + j), c)
    _rim(grid, W, H, mix(p['base'], p['dark'], .5) if _lum(p['base']) > .55 else mix(p['base'], '#1a1218', .55))
    colors, rows = [], [['.'] * W for _ in range(H)]
    symbols = '0123456789abcdefghijklmnopqrstuvwxyz'
    for (x, y), c in sorted(grid.items(), key=lambda q: (q[0][1], q[0][0])):
        if c not in colors:
            colors.append(c)
        rows[y][x] = symbols[colors.index(c)]
    return W, H, colors, [''.join(r) for r in rows]

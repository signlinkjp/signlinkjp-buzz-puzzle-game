"""Build every shipped data file for PENTO CATS.

  python3 gen/build_data.py

Writes
  data/stages.js   cat stages (8 poses x playable breeds), big-cat stages,
                   pentomino boards (rectangles + cat silhouettes) and a
                   display sprite per stage
  data/species.js  130 catalogue entries, 46 coat looks and one shared
                   illustration sprite per look
  data/breeds.js   playable breeds (names, flags, coats, sources)
"""
from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import catart
import tiler
from content import DETAIL, REGIONS
from species import LOOKS, SPECIES

ROOT = Path(__file__).resolve().parent.parent
LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

# playable breeds: species id -> (order, free?)
PLAYABLE = [
    ('mike', True), ('chatora', True), ('kuro', True), ('shiro', True),
    ('hachiware', True), ('sabatora', True), ('kijitora', True), ('gure', True),
    ('sabi', False), ('shamu', False), ('persian', False), ('maine_coon', False),
    ('bengal', False), ('scottish_fold', False),
]
BIG = [
    'tiger', 'jaguar', 'lion', 'puma', 'cheetah', 'serval',
    'leopard', 'ocelot', 'snow_leopard', 'manul', 'caracal', 'yamanyan',
]

POSES = [
    ('おすわり', 'Sit'), ('立ち', 'Stand'), ('伏せ', 'Loaf'), ('歩き', 'Walk'),
    ('伸び', 'Stretch'), ('寝る', 'Sleep'), ('ジャンプ', 'Jump'), ('ねらい', 'Pounce'),
    ('招き', 'Beckon'), ('毛づくろい', 'Groom'),
]

# ------------------------------------------------------- difficulty curve
# Pieces per pose for the fourteen house breeds, in play order.  A kitten sit
# starts at four pieces and each pose adds a step, so the first stage is a
# two-minute win and the last is a proper challenge (the dog edition ramps the
# same way).  ``LEVELS`` maps the resulting count to the tier shown in the UI.
CURVE = {
    0: [4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 5, 5, 6, 6],      # sit
    8: [6, 7, 7, 8, 7, 8, 8, 9, 8, 7, 6, 7, 7, 8],      # beckon
    1: [8, 9, 9, 10, 9, 10, 10, 11, 11, 10, 9, 10, 10, 11],   # stand
    9: [10, 11, 11, 12, 12, 13, 12, 13, 13, 12, 11, 12, 12, 13],  # groom
    2: [11, 12, 12, 13, 12, 13, 13, 14, 13, 12, 12, 13, 13, 14],  # loaf
    3: [13, 14, 14, 15, 15, 16, 15, 16, 16, 15, 14, 15, 15, 16],  # walk
    4: [15, 16, 16, 17, 17, 18, 17, 18, 18, 17, 16, 17, 17, 18],  # stretch
    5: [18, 19, 19, 20, 20, 21, 20, 21, 21, 20, 19, 20, 20, 21],  # sleep
    6: [20, 21, 22, 23, 22, 23, 23, 24, 24, 23, 22, 23, 23, 24],  # jump
    7: [24, 25, 26, 27, 26, 27, 27, 28, 28, 27, 26, 27, 27, 28],  # pounce
}
LEVELS = [('EASY', 6), ('NORMAL', 12), ('HARD', 18), ('EXPERT', 25), ('MASTER', 99)]


def level_of(pieces):
    for index, (_, limit) in enumerate(LEVELS):
        if pieces <= limit:
            return index
    return len(LEVELS) - 1

# breed metadata for the detail sheet (name, english, flag, country, size, coat,
# trait, history, work, height, weight)
BREED_INFO = {
    'mike': ('ミケ', 'Calico', '🇯🇵', '日本', 'Japan', '小型', 'Small', '白・黒・茶の三色', 'White, black and red', '三色のまだら模様', 'Three-colour patchwork',
             '日本では古くから招き猫のモデルにもなりました。', 'In Japan, calicoes have long been models for the beckoning cat.', '伴侶猫', 'Companion cat', '—', '—'),
    'chatora': ('チャトラ', 'Ginger Tabby', '🇯🇵', '日本', 'Japan', '小型', 'Small', '茶色の縞', 'Ginger stripes', 'あたたかい色の縞模様', 'Warm ginger stripes',
                '日本の家猫でもっともよく見られる毛色のひとつです。', 'One of the most common coats among Japanese house cats.', 'ネズミ捕り', 'Mousing', '—', '—'),
    'kuro': ('クロ', 'Black Cat', '🇯🇵', '日本', 'Japan', '小型', 'Small', '漆黒', 'Jet black', '艶のある黒い毛', 'Glossy black fur',
             '黒い毛は光の加減で茶色や青に見えることがあります。', 'In some light, black fur can look brown or blue.', 'ネズミ捕り', 'Mousing', '—', '—'),
    'shiro': ('シロ', 'White Cat', '🇯🇵', '日本', 'Japan', '小型', 'Small', '純白', 'Pure white', '真っ白な毛', 'Snow-white coat',
              '白猫は目の色によって聴覚に特徴が出ることがあります。', 'White cats can have hearing differences depending on eye colour.', '伴侶猫', 'Companion cat', '—', '—'),
    'hachiware': ('ハチワレ', 'Tuxedo', '🇯🇵', '日本', 'Japan', '小型', 'Small', '黒と白', 'Black and white', '顔の八の字模様', 'Figure-eight face patch',
                  '顔の白い模様が漢字の「八」に見えることから名づけられました。', 'Named for the white face patch that looks like the character for eight.', 'ネズミ捕り', 'Mousing', '—', '—'),
    'sabatora': ('サバトラ', 'Silver Tabby', '🇯🇵', '日本', 'Japan', '小型', 'Small', '銀灰色の縞', 'Silver grey stripes', '銀色の縞模様', 'Silvery stripes',
                 'サバの背中の模様に似ていることからサバトラと呼ばれます。', 'Named after the mackerel-like pattern on its back.', 'ネズミ捕り', 'Mousing', '—', '—'),
    'kijitora': ('キジトラ', 'Brown Tabby', '🇯🇵', '日本', 'Japan', '小型', 'Small', '茶と黒の縞', 'Brown and black stripes', '茶色の縞と黒い尾', 'Brown stripes and a dark tail',
                 '日本の在来猫で、野生のヤマネコに近い模様をもちます。', 'A Japanese native coat close to the wild tabby pattern.', 'ネズミ捕り', 'Mousing', '—', '—'),
    'gure': ('グレー', 'Blue Gray', '🇯🇵', '日本', 'Japan', '小型', 'Small', '青灰色', 'Blue grey', '青みがかった灰色', 'Bluish grey',
             '灰色の猫は「ブルー」とも呼ばれ、柔らかな印象をもちます。', 'Grey cats are also called blue and have a soft look.', '伴侶猫', 'Companion cat', '—', '—'),
    'sabi': ('サビ', 'Tortoiseshell', '🇯🇵', '日本', 'Japan', '小型', 'Small', '黒と赤のまだら', 'Black and red mottling', 'まだら模様', 'Mottled patches',
             '黒と茶が混ざるサビ猫は、遺伝的にほとんどがメスです。', 'Tortoiseshell cats are almost always female.', '伴侶猫', 'Companion cat', '—', '—'),
    'shamu': ('シャム風', 'Pointed', '🇹🇭', 'タイ', 'Thailand', '小型', 'Small', 'クリームに濃いポイント', 'Cream with dark points', '青い目とポイント模様', 'Blue eyes and points',
              '体の末端だけが濃くなるポイントカラーは温度で色が決まります。', 'Point colour develops on cooler parts of the body.', '伴侶猫', 'Companion cat', '—', '—'),
    'persian': ('ペルシャ', 'Persian', '🇮🇷', 'イラン周辺', 'Iran and nearby', '中型', 'Medium', '白・クリーム・青など', 'White, cream, blue and more', '長い毛と平らな顔', 'Long coat and flat face',
                '長い被毛を保つため、毎日のブラッシングが欠かせません。', 'Its long coat needs daily brushing.', '伴侶猫', 'Companion cat', '—', '—'),
    'maine_coon': ('メインクーン', 'Maine Coon', '🇺🇸', 'アメリカ', 'United States', '大型', 'Large', '茶トラ・黒・白など', 'Brown tabby, black, white and more', '大きな体とふさふさの尾', 'Big body and bushy tail',
                   'アメリカ最古の在来長毛種のひとつといわれます。', 'One of the oldest natural long-haired breeds in the United States.', '農場のネズミ捕り', 'Farm mouser', '—', '—'),
    'bengal': ('ベンガル', 'Bengal', '🇺🇸', 'アメリカ（アジアヒョウネコ起源）', 'United States (Asian Leopard Cat origin)', '中型', 'Medium', 'ヒョウ柄', 'Leopard rosettes', 'ロゼット模様', 'Rosette markings',
               '水を恐れず、水遊びを楽しむことがあります。', 'Many Bengals enjoy water.', '伴侶猫', 'Companion cat', '—', '—'),
    'scottish_fold': ('スコティッシュフォールド', 'Scottish Fold', '🇬🇧', 'イギリス（スコットランド）', 'United Kingdom (Scotland)', '小型', 'Small', '折れ耳と多彩な毛色', 'Folded ears, many colours', '折れ曲がった耳', 'Folded ears',
                      '折れ耳は軟骨の遺伝的な特徴によるものです。', 'The folded ears come from a genetic cartilage trait.', '伴侶猫', 'Companion cat', '—', '—'),
    'tiger': ('トラ', 'Tiger', '🌏', 'アジア', 'Asia', '大型', 'Large', 'オレンジと黒の縞', 'Orange with black stripes', '縞模様と大きな体', 'Stripes and a huge body',
              'トラの縞は毛だけでなく皮膚にも続いています。', 'Tiger stripes continue onto the skin.', '単独で狩りをする', 'Solitary hunter', 'オス 2.7–3.3 m', 'オス 180–260 kg'),
    'lion': ('ライオン', 'Lion', '🌍', 'アフリカ', 'Africa', '大型', 'Large', '黄褐色とたてがみ', 'Tawny with a mane', 'オスのたてがみ', 'The male’s mane',
             'ライオンは群れで暮らす唯一の大型猫です。', 'Lions are the only social big cats.', '群れで狩りをする', 'Pack hunter', 'オス 1.8–2.1 m', 'オス 150–250 kg'),
    'cheetah': ('チーター', 'Cheetah', '🌍', 'アフリカ・イラン', 'Africa and Iran', '大型', 'Large', '黄褐色に黒い斑点', 'Tawny with black spots', '細い体と涙線', 'Slim body and tear lines',
                '時速100kmを超える世界最速の陸上動物です。', 'The fastest land animal, over 100 km/h.', '追跡して狩る', 'Pursuit hunter', '1.1–1.5 m', '21–72 kg'),
    'jaguar': ('ジャガー', 'Jaguar', '🌎', '中南米', 'Central and South America', '大型', 'Large', '黄褐色に輪紋', 'Tawny with rosettes', 'ロゼットと強いあご', 'Rosettes and a powerful jaw',
               'ジャガーは泳ぎが得意で、水辺で獲物を狙います。', 'Jaguars swim well and hunt near water.', '水辺で待ち伏せする', 'Ambush hunter', '1.1–1.9 m', '36–158 kg'),
    'snow_leopard': ('ユキヒョウ', 'Snow Leopard', '🏔', '中央アジアの高山', 'High mountains of Central Asia', '大型', 'Large', '灰色に黒い輪紋', 'Grey with dark rosettes', '長い尾と厚い毛', 'Long tail and thick coat',
                     '長い尾をバランス棒のように使って岩場を跳びます。', 'Its long tail acts as a balance pole when leaping.', '高山で狩りをする', 'Highland hunter', '1.0–1.3 m', '22–55 kg'),
    'caracal': ('カラカル', 'Caracal', '🌍', 'アフリカ・中東', 'Africa and the Middle East', '中型', 'Medium', '赤茶色', 'Reddish brown', '耳の黒い房毛', 'Black ear tufts',
                'カラカルは空中に跳び上がって鳥を捕まえることがあります。', 'Caracals can leap up to catch birds in flight.', '鳥を狩る', 'Bird hunter', '0.7–1.0 m', '8–20 kg'),
    'leopard': ('ヒョウ', 'Leopard', '🌍', 'アフリカ・アジア', 'Africa and Asia', '大型', 'Large', '黄褐色に輪紋', 'Tawny with rosettes', '木登りが得意', 'A strong climber',
                'ヒョウは獲物を木の上に運んで食べることがあります。', 'Leopards often haul prey into trees to eat.', '待ち伏せして狩る', 'Ambush hunter', '0.9–1.9 m', '28–90 kg'),
    'puma': ('ピューマ', 'Puma', '🌎', '南北アメリカ', 'The Americas', '大型', 'Large', '黄褐色', 'Tawny', 'しなやかな体', 'Supple body',
             'ピューマはアメリカ大陸に広く分布する適応力の高い猫です。', 'The puma is a highly adaptable cat spread across the Americas.', '待ち伏せして狩る', 'Ambush hunter', '1.0–1.9 m', '29–90 kg'),
    'serval': ('サーバル', 'Serval', '🌍', 'アフリカ', 'Africa', '中型', 'Medium', '黄褐色に黒斑', 'Tawny with black spots', '長い脚と大きな耳', 'Long legs and big ears',
               'サーバルは草むらの音を聞き分けて獲物を狙います。', 'Servals listen for prey moving in tall grass.', '草むらで狩る', 'Grassland hunter', '0.7–1.0 m', '9–18 kg'),
    'ocelot': ('オセロット', 'Ocelot', '🌎', '中南米', 'Central and South America', '中型', 'Medium', '網目状の斑紋', 'Net-like markings', '流れるような斑点', 'Flowing rosettes',
               'オセロットは木登りも水泳も得意な猫です。', 'Ocelots both climb and swim well.', '夜に狩りをする', 'Night hunter', '0.55–1.0 m', '7–16 kg'),
    'manul': ('マヌルネコ', 'Pallas’s Cat', '🏔', '中央アジア', 'Central Asia', '中型', 'Medium', '灰褐色', 'Grey brown', '丸い耳と厚い毛', 'Round ears and thick fur',
              'マヌルネコは高い山の岩場にすむ、ふわふわの猫です。', 'The Pallas’s cat lives among high mountain rocks.', '岩場で狩る', 'Rocky hunter', '0.45–0.65 m', '2.5–4.5 kg'),
    'yamanyan': ('ヤマネコ', 'Wildcat', '🌏', 'ユーラシア', 'Eurasia', '中型', 'Medium', '灰褐色の縞', 'Grey brown stripes', '太い尾と縞', 'Thick tail and stripes',
                 'ヤマネコは森林にすむ野生の猫で、家猫の祖先のなかまです。', 'A wild forest cat, kin to the ancestors of house cats.', '森で狩る', 'Forest hunter', '0.45–0.75 m', '3–8 kg'),
}


# --------------------------------------------------------------- packing
SHAPES = dict(
    I=['####'], O=['##', '##'],
    L=['#...', '####'], J=['..#', '###'], T=['###', '.#.'], S=['.##', '##.'],
    Z=['##.', '.##'], P=['##', '##', '#.'], F=['.##', '##.', '.#.'],
    U=['#.#', '###'], V=['#..', '###'], W=['#..', '##.', '.##'], X=['.#.', '###', '.#.'],
    Y=['.#..', '####'], N=['##..', '.###'],
)
# small shapes make leftovers fit where a straight pentomino cannot
EXTRA_SHAPES = dict(
    tri=['##', '#.'], tri2=['##', '.#'], L3=['#', '##'], I3=['###'],
    dot=['#'],
)


def normal(cells):
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    return tuple(sorted((x - mx, y - my) for x, y in cells))


def variants(cells):
    seen = set()
    for swap in (0, 1):
        for sx in (-1, 1):
            for sy in (-1, 1):
                seen.add(normal([(sx * y, sy * x) if swap else (sx * x, sy * y) for x, y in cells]))
    return seen


def form_map(shapes):
    return {k: variants([(x, y) for y, row in enumerate(rows) for x, c in enumerate(row) if c == '#'])
            for k, rows in shapes.items()}


PATTERNS = form_map(SHAPES)
SMALL = form_map(EXTRA_SHAPES)


def connected(cells):
    cells = set(cells)
    start = next(iter(cells))
    seen = {start}
    stack = [start]
    while stack:
        x, y = stack.pop()
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n in cells and n not in seen:
                seen.add(n)
                stack.append(n)
    return len(seen) == len(cells)


def partition(mask, seed):
    """Exact cover with pentomino-first shapes, leftovers merged in."""
    rng = random.Random(seed)
    options = {p: [] for p in mask}
    for width, forms in ((PATTERNS, 1.0), (SMALL, 1.0)):
        for name, shapes in width.items():
            for shape in sorted(shapes):
                size = len(shape)
                for x, y in sorted(mask):
                    group = frozenset((x + a, y + b) for a, b in shape)
                    if group <= mask:
                        for p in group:
                            options[p].append((name, group))
    for rows in options.values():
        rng.shuffle(rows)
    budget = [220]

    def find(left, allowance):
        if not left:
            return []
        if budget[0] <= 0 or len(left) % 5 > allowance:
            return None
        budget[0] -= 1
        p = min(sorted(left), key=lambda q: sum(g <= left for _, g in options[q]))
        for name, group in options[p]:
            if group <= left:
                result = find(left - group, allowance)
                if result is not None:
                    return [(name, group)] + result
        if allowance:
            result = find(left - {p}, allowance - 1)
            if result is not None:
                return [('+', frozenset([p]))] + result
        return None

    result = find(mask, len(mask) % 5 + 4) if len(mask) < 260 else None
    if result is None:
        result = []
        left = set(mask)
        while left:
            p = min(sorted(left), key=lambda q: sum(g <= left for _, g in options[q]))
            match = next(((k, g) for k, g in options[p] if g <= left), None)
            name, group = match or ('+', frozenset([p]))
            left -= group
            result.append((name, group))
    pieces = [(k, set(g)) for k, g in result if k != '+']
    extras = set().union(*(g for k, g in result if k == '+')) if any(k == '+' for k, _ in result) else set()
    extras = {p for k, g in result if k == '+' for p in g}
    while extras:
        group = {min(extras)}
        extras -= group
        while len(group) < 4:
            neighbors = {(x + a, y + b) for x, y in group for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))} & extras
            if not neighbors:
                break
            group.add(min(neighbors))
            extras -= group
        pieces.append(('+', group))
    cover = set().union(*(g for _, g in pieces))
    assert cover == set(mask), 'partition does not cover the mask'
    assert sum(len(g) for _, g in pieces) == len(mask), 'partition overlaps'
    for _, group in pieces:
        assert connected(group), 'piece is not connected'
    return pieces


def fit_mask(look, pose, big, seed, target):
    """Choose a scale whose silhouette tiles into roughly ``target`` pieces."""
    desired = target * 5.0
    lo, hi = 0.5, 2.05
    best = None
    for _ in range(15):
        mid = (lo + hi) / 2
        cells, dims, origin = catart.mask(look, pose, big, seed, mid, mid < 0.85)
        best = (mid, cells, dims, origin)
        if len(cells) < desired:
            lo = mid
        else:
            hi = mid
    return best


def tile_target(look, pose, big, seed, target):
    """A mask plus a partition of exactly ``target`` pieces (or the closest)."""
    for attempt in range(3):
        scale, cells, (w, h), origin = fit_mask(look, pose, big, seed + attempt * 17, target)
        for sizes in ((4, 5, 6), (3, 4, 5, 6), (2, 3, 4, 5, 6)):
            pieces = tiler.tile(cells, target, seed=seed * 31 + attempt * 7919, sizes=sizes)
            if pieces:
                return scale, cells, (w, h), origin, pieces
        for count in (target + 1, target - 1):
            pieces = tiler.tile(cells, count, seed=seed * 37 + count, sizes=(4, 5, 6))
            if pieces:
                return scale, cells, (w, h), origin, pieces
    return None


def stage_from(look, pose, big, seed, target):
    fitted = tile_target(look, pose, big, seed, target)
    if not fitted:
        raise RuntimeError(f'cannot tile {look["pattern"]} pose {pose} into {target} pieces')
    scale, cells, (w, h), (ox, oy), pieces = fitted
    pieces = [set(p) for p in pieces]
    if len(pieces) < 4:
        raise RuntimeError(f'too few pieces {len(pieces)}')
    rng = random.Random(seed * 104729 + pose)
    rng.shuffle(pieces)
    solution = [[LABELS[i % 26], sorted([list(p) for p in piece], key=lambda q: (q[1], q[0]))]
                for i, piece in enumerate(pieces)]
    chunky = scale < 0.85
    w, h, palette, pixels = catart.art(look, pose, 4, big, seed, scale, chunky)
    iw, ih, ipal, image = catart.image(look, pose, w, h, ox, oy, scale, 6, big, seed, chunky)
    return dict(w=w, h=h, palette=palette, pixels=pixels, solution=solution,
                image=image, imagePalette=ipal, seed=seed, difficulty=level_of(len(pieces)))


CACHE = ROOT / 'gen' / '.cache'


def cached(key, build):
    """A stage build is slow; keep finished ones so a rerun resumes."""
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f'{key}.json'
    if path.exists():
        try:
            return json.loads(path.read_text())
        except Exception:
            pass
    data = build()
    path.write_text(json.dumps(data, separators=(',', ':')))
    return data


# ------------------------------------------------------------- pentomino
PENT_PATTERNS = form_map(dict(
    F=['.##', '##.', '.#.'], I=['#####'], L=['#...', '####'], N=['##..', '.###'],
    P=['##', '##', '#.'], T=['###', '.#.', '.#.'], U=['#.#', '###'], V=['#..', '#..', '###'],
    W=['#..', '##.', '.##'], X=['.#.', '###', '.#.'], Y=['.#..', '####'], Z=['##.', '.#.', '.##'],
))


def pentomino_board(w, h, seed=0):
    rows, covers = {}, {}
    for i, (label, forms) in enumerate(PENT_PATTERNS.items()):
        for form in sorted(forms):
            fw = max(x for x, _ in form) + 1
            fh = max(y for _, y in form) + 1
            for oy in range(h - fh + 1):
                for ox in range(w - fw + 1):
                    coords = [(x + ox, y + oy) for x, y in form]
                    cols = [x + y * w for x, y in coords] + [w * h + i]
                    rows[len(rows)] = (label, coords, cols)
    for row, (_, _, cols) in rows.items():
        for c in cols:
            covers.setdefault(c, set()).add(row)

    def solve():
        if not covers:
            return []
        col = min(covers, key=lambda c: (len(covers[c]), c))
        for row in sorted(covers[col]):
            removed = []
            for j in rows[row][2]:
                group = covers.pop(j)
                removed.append((j, group))
                for r in group:
                    for k in rows[r][2]:
                        if k in covers:
                            covers[k].discard(r)
            result = solve()
            if result is not None:
                return [row] + result
            for j, group in reversed(removed):
                covers[j] = group
                for r in group:
                    for k in rows[r][2]:
                        if k in covers:
                            covers[k].add(r)
        return None

    result = solve()
    if result is None:
        raise RuntimeError(f'no pentomino solution for {w}x{h}')
    solution = [[rows[r][0], [list(c) for c in rows[r][1]]] for r in result]
    palette = ['#f3c6d4', '#f6d9a8', '#cfe8c9', '#c9ddf2', '#e2d1f2', '#f7e3c0',
               '#cfe9e4', '#f2cfc0', '#d9e6b8', '#e9d4e4', '#d3e0f0', '#f4dfd0']
    return dict(id=f'pent-{w}x{h}', challenge=f'{w}×{h}', species=None, pose=1, w=w, h=h,
                palette=palette, pixels=[[x, y, '0000000000000000'] for y in range(h) for x in range(w)],
                solution=solution, seed=seed)


def _trim_to(cells, target, seed):
    """Shave a silhouette down to `target` cells, keeping it one solid mass."""
    cells = set(cells)
    rng = random.Random(seed)
    cx = sum(x for x, _ in cells) / len(cells)
    cy = sum(y for _, y in cells) / len(cells)
    while len(cells) > target:
        rim = []
        for (x, y) in cells:
            touch = sum((x + a, y + b) in cells for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if touch <= 2:
                rim.append((touch, -(abs(x - cx) + abs(y - cy)), rng.random(), x, y))
        if not rim:
            rim = [(3, 0, rng.random(), x, y) for x, y in cells]
        rim.sort()
        removed = False
        for _, _, _, x, y in rim[:8]:
            rest = cells - {(x, y)}
            if connected(rest):
                cells = rest
                removed = True
                break
        if not removed:
            return None
    return cells


def _tile_exact(cells, w, h):
    """Exact cover of `cells` by the twelve pentominoes, one each."""
    cells = set(cells)
    rows, covers = {}, {}
    for i, (label, forms) in enumerate(PENT_PATTERNS.items()):
        for form in sorted(forms):
            for x, y in sorted(cells):
                coords = [(x + a, y + b) for a, b in form]
                if all(c in cells for c in coords):
                    cols = [c[0] + c[1] * w for c in coords] + [w * h + i]
                    rows[len(rows)] = (label, coords, cols)
    for row, (_, _, cols) in rows.items():
        for c in cols:
            covers.setdefault(c, set()).add(row)

    def go():
        if not covers:
            return []
        col = min(covers, key=lambda c: (len(covers[c]), c))
        for row in sorted(covers[col]):
            removed = []
            for j in rows[row][2]:
                group = covers.pop(j)
                removed.append((j, group))
                for r in group:
                    for k in rows[r][2]:
                        if k in covers:
                            covers[k].discard(r)
            result = go()
            if result is not None:
                return [row] + result
            for j, group in reversed(removed):
                covers[j] = group
                for r in group:
                    for k in rows[r][2]:
                        if k in covers:
                            covers[k].add(r)
        return None

    result = go()
    if result is None:
        return None
    return [[rows[r][0], [list(c) for c in rows[r][1]]] for r in result]


def _tile_full(cells, w, h, budget=6000):
    """Exact cover of a 60-cell cat by the twelve pentominoes."""
    cells = set(cells)
    rows, cover = {}, {}
    for i, (label, forms) in enumerate(PENT_PATTERNS.items()):
        for form in sorted(forms):
            for x, y in sorted(cells):
                coords = [(x + a, y + b) for a, b in form]
                if all(c in cells for c in coords):
                    rows[len(rows)] = (label, i, coords)
    for r, (_, _, coords) in rows.items():
        for c in coords:
            cover.setdefault(c, set()).add(r)
        cover.setdefault(('P', rows[r][1]), set()).add(r)
    used, taken, nodes = set(), {}, [0]

    def go():
        nodes[0] += 1
        if nodes[0] > budget:
            return None
        if len(used) == 12:
            return []
        best, bestn = None, 99
        for col, rs in cover.items():
            if isinstance(col, tuple):
                if col[1] in {rows[r][1] for r in used}:
                    continue
            elif col in taken:
                continue
            n = 0
            for r in rs:
                if r in used:
                    continue
                if any(c in taken for c in rows[r][2]):
                    continue
                n += 1
                if n >= bestn:
                    break
            if n == 0:
                return None
            if n < bestn:
                bestn, best = n, col
            if n == 1:
                break
        if best is None:
            return []
        for r in sorted(cover[best]):
            if r in used:
                continue
            coords = rows[r][2]
            if any(c in taken for c in coords):
                continue
            used.add(r)
            for c in coords:
                taken[c] = r
            res = go()
            if res is not None:
                return [r] + res
            for c in coords:
                del taken[c]
            used.discard(r)
        return None

    res = go()
    if res is None:
        return None
    return [[rows[r][0], [list(c) for c in rows[r][2]]] for r in res]


def _place_inside(cells, seed, tries=4000):
    """Place the twelve pentominoes inside the silhouette (a little slack)."""
    cells = set(cells)
    rng = random.Random(seed)
    labels = list(PENT_PATTERNS)
    places = {}
    for label, forms in PENT_PATTERNS.items():
        opts = []
        for form in forms:
            for x, y in sorted(cells):
                coords = frozenset((x + a, y + b) for a, b in form)
                if coords <= cells:
                    opts.append(coords)
        places[label] = opts
    for _ in range(tries):
        used, chosen = set(), []
        order = labels[:]
        rng.shuffle(order)
        order.sort(key=lambda L: len(places[L]) + rng.random() * 3)
        for label in order:
            opts = [c for c in places[label] if not (c & used)]
            if not opts:
                break
            choice = rng.choice(opts)
            used |= choice
            chosen.append((label, choice))
        if len(chosen) == 12:
            return chosen
    return None


def _has_hole(cells):
    cells = set(cells)
    minx = min(x for x, _ in cells); maxx = max(x for x, _ in cells)
    miny = min(y for _, y in cells); maxy = max(y for _, y in cells)
    outside, stack = set(), [(minx - 1, miny - 1)]
    while stack:
        x, y = stack.pop()
        if (x, y) in cells or (x, y) in outside:
            continue
        if x < minx - 1 or x > maxx + 1 or y < miny - 1 or y > maxy + 1:
            continue
        outside.add((x, y))
        stack.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    total = (maxx - minx + 3) * (maxy - miny + 3)
    return total - len(outside) - len(cells) > 0


def _board(look, pose, big, seed, scale, ox, oy, covered, solution):
    """Pack the puzzle pixels and the illustration sprite for a board."""
    minx = min(x for x, _ in covered)
    miny = min(y for _, y in covered)
    flat = {(x - minx, y - miny) for x, y in covered}
    bw = max(x for x, _ in flat) + 1
    bh = max(y for _, y in flat) + 1
    _, _, palette, pixels = catart.art(look, pose, 4, big, seed, scale)
    new_pixels = [[x - minx, y - miny, ink] for x, y, ink in pixels if (x, y) in covered]
    iw, ih, ipal, image = catart.image(look, pose, bw, bh, ox + minx, oy + miny,
                                       scale, 6, big, seed)
    return dict(id=f'pent-cat-{look["pattern"]}-{pose}', challenge=None, species=None,
                pose=pose, w=bw, h=bh, palette=palette, pixels=new_pixels,
                solution=solution, seed=seed, image=image, imagePalette=ipal,
                catBoard=True)


def cat_board(look, pose, big, seed):
    """A 60-cell cat silhouette that can be tiled by the 12 pentominoes."""
    candidates = []
    for s in range(95, 137, 2):
        scale = s / 100
        cells, (w, h), (ox, oy) = catart.mask(look, pose, big, seed, scale)
        candidates.append((scale, cells, ox, oy))
    # 1) a silhouette of exactly sixty cells, tiled completely
    for scale, cells, ox, oy in candidates:
        if len(cells) != 60:
            continue
        minx = min(x for x, _ in cells)
        miny = min(y for _, y in cells)
        flat = {(x - minx, y - miny) for x, y in cells}
        bw = max(x for x, _ in flat) + 1
        bh = max(y for _, y in flat) + 1
        if _has_hole(flat) or not connected(flat):
            continue
        solution = _tile_full(flat, bw, bh)
        if solution:
            return _board(look, pose, big, seed, scale, ox, oy, cells, solution)
    # 2) twelve pieces fitted inside a slightly larger silhouette
    for scale, cells, ox, oy in candidates:
        if not (61 <= len(cells) <= 82):
            continue
        placed = _place_inside(cells, seed + int(scale * 100))
        if not placed:
            continue
        covered = set().union(*(c for _, c in placed))
        if _has_hole(covered) or not connected(covered):
            continue
        minx = min(x for x, _ in covered)
        miny = min(y for _, y in covered)
        solution = [[label, sorted([[x - minx, y - miny] for x, y in coords], key=lambda q: (q[1], q[0]))]
                    for label, coords in placed]
        return _board(look, pose, big, seed, scale, ox, oy, covered, solution)
    return None


# ------------------------------------------------------------------ main
SPECIES_BY_ID = {s['id']: s for s in SPECIES}
SPECIES_INDEX = {s['id']: i for i, s in enumerate(SPECIES)}


def main():
    stages, breeds = [], []
    for order, (species_id, free) in enumerate(PLAYABLE):
        info = BREED_INFO[species_id]
        breeds.append(dict(species=species_id, order=order, free=free, nameJa=info[0], nameEn=info[1],
                           flag=info[2], country=[info[3], info[4]], size=[info[5], info[6]],
                           coat=[info[7], info[8]], pattern=[info[9], info[10]], history=[info[11], info[12]],
                           work=[info[13], info[14]], height=info[15], weight=info[16],
                           poses=[list(p) for p in POSES]))
        look = LOOKS[SPECIES_BY_ID[species_id]['look']]
        seed = SPECIES_INDEX[species_id] * 31 + 1
        for pose in range(len(POSES)):
            target = CURVE[pose][order]
            data = cached(f'{species_id}-{pose}',
                          lambda sid=species_id, p=pose, t=target, s=seed, lk=look:
                          stage_from(lk, p, False, s + p * 13, t))
            data.update(id=f'{species_id}-{pose}', species=species_id, pose=pose, pro=not free, big=False)
            stages.append(data)
    for bi, species_id in enumerate(BIG):
        info = BREED_INFO[species_id]
        look = LOOKS[SPECIES_BY_ID[species_id]['look']]
        breeds.append(dict(species=species_id, order=len(breeds), free=False, nameJa=info[0],
                           nameEn=info[1], flag=info[2], country=[info[3], info[4]],
                           size=[info[5], info[6]], coat=[info[7], info[8]],
                           pattern=[info[9], info[10]], history=[info[11], info[12]],
                           work=[info[13], info[14]], height=info[15], weight=info[16],
                           poses=[list(p) for p in POSES], big=True))
        data = cached(f'{species_id}-big',
                      lambda lk=look, sid=species_id, n=27 + bi % 5:
                      stage_from(lk, 1, True, SPECIES_INDEX[sid] * 31 + 2, n))
        data.update(id=f'{species_id}-big', species=species_id, pose=1, pro=True, big=True)
        stages.append(data)

    rectangles = [pentomino_board(10, 6), pentomino_board(12, 5), pentomino_board(15, 4)]
    for i, p in enumerate(rectangles):
        p['pro'] = i > 0
    stages.extend(rectangles)

    boards = []
    for species_id, first_pose in [('mike', 0), ('chatora', 1), ('kuro', 2), ('shiro', 3),
                                   ('hachiware', 5), ('sabatora', 6), ('kijitora', 7),
                                   ('tiger', 1), ('puma', 1), ('jaguar', 1), ('snow_leopard', 1),
                                   ('cheetah', 1), ('gure', 1), ('cream', 1), ('shamu', 4),
                                   ('sabatora', 6), ('sabi', 2)]:
        look = LOOKS[SPECIES_BY_ID[species_id]['look']]
        board = None
        for pose in [first_pose] + [p for p in range(len(POSES)) if p != first_pose]:
            board = cat_board(look, pose, species_id in BIG, SPECIES_INDEX[species_id] * 17 + pose)
            if board:
                break
        if not board:
            print('  no 60-cell board for', species_id)
            continue
        board['id'] = f'pent-cat-{species_id}'
        board['challenge'] = None
        board['catBoard'] = True
        board['species'] = species_id
        board['pro'] = len(boards) > 2
        boards.append(board)
    boards = boards[:12]
    stages.extend(boards)

    # ---- data/species.js: 46 shared sprites, one per coat look
    sprites = {}
    for i, (key, look) in enumerate(LOOKS.items()):
        big = bool(look.get('big'))
        cells, (w, h), (ox, oy) = catart.mask(look, 0, big, i * 13 + 5, 1.06)
        W, H, pal, rows = (lambda t: (t[0], t[1], t[2], t[3]))(
            catart.image(look, 0, w, h, ox, oy, 1.06, 6, big, i * 13 + 5))
        sprites[key] = dict(w=W, h=H, palette=pal, rows=rows)

    region_flags = {'jp': '🇯🇵', 'asia': '🌏', 'europe': '🇪🇺', 'north_america': '🇺🇸',
                    'south_america': '🌎', 'africa': '🌍', 'middle_east': '🕌',
                    'oceania': '🌊', 'eurasia': '🌍', 'worldwide': '🌐'}
    catalogue = []
    for i, sp in enumerate(SPECIES):
        origin = DETAIL[sp['id']][0:2]
        fact = DETAIL[sp['id']][2:4]
        sprite = sprites[sp['look']]
        flag = BREED_INFO[sp['id']][2] if sp['id'] in BREED_INFO else region_flags.get(sp['region'], '🌐')
        catalogue.append(dict(id=sp['id'], ja=sp['ja'], en=sp['en'], family=sp['family'],
                              look=sp['look'], trait=sp['trait'], region=sp['region'],
                              rarity=sp['rarity'], origin=list(origin), fact=list(fact),
                              flag=flag, spriteW=sprite['w'], spriteH=sprite['h'],
                              big=sp['family'] == 'big'))

    (ROOT / 'data/stages.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const POSES = ' + json.dumps(POSES, ensure_ascii=False) + ';\n'
        'export const STAGES = ' + json.dumps(stages, ensure_ascii=False, separators=(',', ':')) + ';\n')
    (ROOT / 'data/breeds.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const BREEDS = ' + json.dumps(breeds, ensure_ascii=False, separators=(',', ':')) + ';\n')
    (ROOT / 'data/species.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const LOOKS = ' + json.dumps(LOOKS, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'export const REGIONS = ' + json.dumps({k: list(v) for k, v in REGIONS.items()}, ensure_ascii=False) + ';\n'
        'export const SPRITES = ' + json.dumps(sprites, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'export const SPECIES = ' + json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'for (const entry of SPECIES) {\n'
        '  const sprite = SPRITES[entry.look];\n'
        '  entry.sprite = sprite.rows;\n'
        '  entry.spritePalette = sprite.palette;\n'
        '}\n')

    counts = [sum(1 for s in stages if s.get('pose') == p and s.get('species') and not s.get('big')
                  and s['id'].split('-')[-1].isdigit()) for p in range(len(POSES))]
    print(f'{len(stages)} stages: {sum(1 for s in stages if s.get("species") and not s.get("big") and s["id"].split("-")[-1].isdigit())} cat '
          f'+ {sum(1 for s in stages if s.get("big"))} big + {len(rectangles)} rectangles + {len(boards)} cat boards')
    print('poses:', counts, 'breeds:', len(breeds))
    print('cells per stage:', min(len(s['pixels']) for s in stages if s.get('species')),
          '-', max(len(s['pixels']) for s in stages if s.get('species')))
    for path in sorted((ROOT / 'data').glob('*.js')):
        print(path.name, f'{path.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()

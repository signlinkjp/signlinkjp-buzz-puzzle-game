"""Build every shipped data file for バズるパズル.

  python3 gen/build_data.py

Writes
  data/stages.js   cat stages (5 poses x playable breeds), big-cat stages,
                   pentomino boards, and a display sprite per stage
  data/species.js  130 catalogue entries with origin, fact and book sprite
  data/breeds.js   playable breeds (names, flags, coats, sources)
"""
from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import catpaint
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
    ('tiger',), ('jaguar',), ('lion',), ('puma',), ('cheetah',), ('serval',),
    ('leopard',), ('ocelot',), ('snow_leopard',), ('manul',), ('caracal',), ('yamanyan',),
]

# breed metadata for the detail sheet (name, english, flag, country, size, coat,
# trait, history, work, height, weight)
BREED_INFO = {
    'mike': ('ミケ', 'Calico', '🇯🇵', '日本', 'Japan', '小型', 'Small', '白・黒・茶の三色', 'White, black and red', '三色のまだら模様', 'Three-colour patchwork',
             '日本では古くから招き猫のモデルにもなりました。', 'In Japan, calicoes have long been models for the beckoning cat.', '伴侶犬ならぬ伴侶猫', 'Companion cat', '—', '—'),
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


POSES = [
    ('おすわり', 'Sit'), ('立ち', 'Stand'), ('伏せ', 'Loaf'), ('歩き', 'Walk'), ('伸び', 'Stretch'),
]

# mask scales and piece sizes per pose (cells per unit / piece cell counts)
POSE_SPEC = [0.95, 0.95, 1.00, 0.95, 0.95]
PIECE_SIZES = [(5, 6, 5, 5, 6), (5, 5, 5, 4), (5, 5, 6, 5), (5, 5, 5, 4, 5), (4, 5, 5, 4, 5)]


# --------------------------------------------------------------- packing
def partition(cells, seed, sizes):
    rng = random.Random(seed)
    remaining = set(cells)
    pieces = []
    order = sorted(remaining)
    rng.shuffle(order)
    while remaining:
        start = next((c for c in order if c in remaining), None)
        piece = {start}
        target = rng.choice(sizes)
        while len(piece) < target:
            options = []
            for (x, y) in piece:
                for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if n in remaining and n not in piece:
                        options.append(n)
            if not options:
                break
            # prefer the cell with the most neighbours already in the piece and
            # keep the rest of the region connected
            scores = []
            for n in set(options):
                touch = sum((n[0] + dx, n[1] + dy) in piece for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                rest = remaining - piece - {n}
                if rest and not _connected(rest):
                    continue
                scores.append((touch, rng.random(), n))
            if not scores:
                break
            scores.sort(reverse=True)
            piece.add(scores[0][2])
        remaining -= piece
        pieces.append(sorted(piece))
    return pieces


def fix_sizes(pieces, minimum=4):
    """Merge a too-small remainder into an adjacent piece."""
    pieces = [set(p) for p in pieces]
    changed = True
    while changed:
        changed = False
        for piece in sorted(pieces, key=len):
            if len(piece) >= minimum:
                continue
            best, best_size = None, 10 ** 9
            for other in pieces:
                if other is piece:
                    continue
                if any((x + dx, y + dy) in other for x, y in piece for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    if len(other) < best_size:
                        best, best_size = other, len(other)
            if best is not None:
                best |= piece
                pieces.remove(piece)
                changed = True
                break
    return pieces


def _connected(cells):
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


def scramble(cells, rng):
    cells = normalize(cells)
    if rng.random() < .5:
        cells = normalize([(-x, y) for x, y in cells])
    for _ in range(rng.randint(0, 3)):
        cells = normalize([(-y, x) for x, y in cells])
    return cells


def normalize(cells):
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    return sorted((x - mx, y - my) for x, y in cells)


def stage_from(look, pose, big, seed, pro):
    scale = POSE_SPEC[pose]
    cells, (w, h) = catpaint.mask(look, pose, big, seed, scale)
    pieces = fix_sizes(partition(cells, seed * 7919 + pose, PIECE_SIZES[pose]))
    if len(pieces) < 6:
        raise RuntimeError(f'too few pieces {len(pieces)}')
    rng = random.Random(seed * 104729 + pose)
    solution = []
    for i, piece in enumerate(pieces):
        if len(piece) < 4:
            raise RuntimeError(f'piece too small: {len(piece)}')
        label = LABELS[i % 26]
        solution.append([label, [[x, y] for x, y in piece]])
    w, h, palette, pixels = catpaint.art(look, pose, 4, big, seed, scale)
    iw, ih, ipal, image = catpaint.image(look, pose, 6, big, seed, scale)
    return dict(w=w, h=h, palette=palette, pixels=pixels, solution=solution,
                image=image, imagePalette=ipal, seed=seed)


def make_stage(species_id, pose, big, pro):
    look = LOOKS[SPECIES_BY_ID[species_id]['look']]
    data = stage_from(look, pose, big, SPECIES_INDEX[species_id] * 31 + pose + 1, pro)
    data.update(id=f'{species_id}-{pose}', species=species_id, pose=pose, pro=pro, big=big,
                coat='classic')
    return data


SPECIES_BY_ID = {s['id']: s for s in SPECIES}
SPECIES_INDEX = {s['id']: i for i, s in enumerate(SPECIES)}


# ------------------------------------------------------------- pentomino
SHAPES = dict(F=['.##', '##.', '.#.'], I=['#####'], L=['#...', '####'],
              N=['##..', '.###'], P=['##', '##', '#.'], T=['###', '.#.', '.#.'],
              U=['#.#', '###'], V=['#..', '#..', '###'], W=['#..', '##.', '.##'],
              X=['.#.', '###', '.#.'], Y=['.#..', '####'], Z=['##.', '.#.', '.##'])


def variants(cells):
    out = set()
    for swap in (0, 1):
        for sx in (-1, 1):
            for sy in (-1, 1):
                out.add(tuple(normalize([(sx * y, sy * x) if swap else (sx * x, sy * y) for x, y in cells])))
    return out


PATTERNS = {k: variants([(x, y) for y, line in enumerate(rows) for x, c in enumerate(line) if c == '#'])
            for k, rows in SHAPES.items()}


def pentomino_board(w, h, seed=0):
    rows = {}
    covers = {}
    for i, (label, forms) in enumerate(PATTERNS.items()):
        for form in sorted(forms):
            fw = max(x for x, _ in form) + 1
            fh = max(y for _, y in form) + 1
            for oy in range(h - fh + 1):
                for ox in range(w - fw + 1):
                    coords = [(x + ox, y + oy) for x, y in form]
                    cols = [x + y * w for x, y in coords] + [w * h + i]
                    rows[len(rows)] = (label, coords, cols)
    for row, (label, coords, cols) in rows.items():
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


# ------------------------------------------------------------------ main
def main():
    stages = []
    breeds = []
    for order, (species_id, free) in enumerate(PLAYABLE):
        info = BREED_INFO[species_id]
        breed = dict(species=species_id, order=order, free=free, nameJa=info[0], nameEn=info[1],
                     flag=info[2], country=[info[3], info[4]], size=[info[5], info[6]],
                     coat=[info[7], info[8]], pattern=[info[9], info[10]], history=[info[11], info[12]],
                     work=[info[13], info[14]], height=info[15], weight=info[16],
                     poses=[list(p) for p in POSES])
        breeds.append(breed)
        for pose in range(5):
            stages.append(make_stage(species_id, pose, False, not free))
    for pair in BIG:
        for species_id in pair:
            info = BREED_INFO[species_id]
            if not any(b['species'] == species_id for b in breeds):
                breeds.append(dict(species=species_id, order=len(breeds), free=False, nameJa=info[0],
                                   nameEn=info[1], flag=info[2], country=[info[3], info[4]],
                                   size=[info[5], info[6]], coat=[info[7], info[8]],
                                   pattern=[info[9], info[10]], history=[info[11], info[12]],
                                   work=[info[13], info[14]], height=info[15], weight=info[16],
                                   poses=[list(p) for p in POSES], big=True))
            data = make_stage(species_id, 1, True, True)
            data['id'] = f'{species_id}-big'
            data['pose'] = 1
            data['challenge'] = f'{info[1]}'
            stages.append(data)

    pent = [pentomino_board(10, 6), pentomino_board(12, 5), pentomino_board(15, 4)]
    for i, p in enumerate(pent):
        p['pro'] = i > 0
    stages.extend(pent)

    # ---- data/species.js: catalogue entries with book sprites
    catalogue = []
    for i, sp in enumerate(SPECIES):
        look = LOOKS[sp['look']]
        big = sp['family'] == 'big'
        seed = i * 17 + 3
        scale = 0.95 if not big else 1.0
        img_w, img_h, pal, img = catpaint.image(look, 0, 5, big, seed, scale)
        origin = DETAIL[sp['id']][0:2]
        fact = DETAIL[sp['id']][2:4]
        catalogue.append(dict(id=sp['id'], ja=sp['ja'], en=sp['en'], family=sp['family'],
                              look=sp['look'], trait=sp['trait'], region=sp['region'],
                              rarity=sp['rarity'], origin=list(origin), fact=list(fact),
                              sprite=img, spritePalette=pal, spriteW=img_w, spriteH=img_h,
                              big=big))

    ROOT.joinpath('data/stages.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const POSES = ' + json.dumps(POSES, ensure_ascii=False) + ';\n'
        'export const STAGES = ' + json.dumps(stages, ensure_ascii=False, separators=(',', ':')) + ';\n')
    ROOT.joinpath('data/breeds.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const BREEDS = ' + json.dumps(breeds, ensure_ascii=False, separators=(',', ':')) + ';\n')
    ROOT.joinpath('data/species.js').write_text(
        '// GENERATED by gen/build_data.py — do not edit by hand.\n'
        'export const LOOKS = ' + json.dumps(LOOKS, ensure_ascii=False, separators=(',', ':')) + ';\n'
        'export const REGIONS = ' + json.dumps({k: list(v) for k, v in REGIONS.items()}, ensure_ascii=False) + ';\n'
        'export const SPECIES = ' + json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')) + ';\n')

    counts = [sum(1 for s in stages if s.get('pose') == p and not s.get('challenge')) for p in range(5)]
    print(f'{len(stages)} stages ({len(stages) - len(pent)} cat + {len(pent)} pentomino), '
          f'{sum(1 for s in stages if s.get("big"))} big-cat, {len(breeds)} playable breeds')
    print('poses:', counts)
    print('stage sizes:', sorted({(s['w'], s['h']) for s in stages if 'challenge' not in s})[:8], '...')
    for p in (ROOT / 'data').glob('*.js'):
        print(p.name, f'{p.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()

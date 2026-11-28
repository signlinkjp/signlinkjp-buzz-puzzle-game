"""Cat silhouettes (polyomino targets) for バズるパズル / Nekomino.

Every pose is a pixel-art cat drawn on the puzzle grid: a wide head with two
triangular ears (inner-ear pink), pixel eyes / nose / mouth, a body with front
paws and a tail that reads as a tail.  Silhouettes are 9x10 - 13x11 (62-100
cells), high resolution next to the Build 2 5x5 blobs, and the head is wider
than the body so the finished cat is unmistakable.

The ASCII is the single source of truth for both the polyomino cells and the
"deco" layer, so the renderer paints the face exactly where the artist put it.

  .   empty        #   fur          o   light fur (chest)
  p   inner ear    x   dark fur     E   eye        n   nose        m   mouth
"""

POSES = {
    # ------------------------------------------------------ front-sitting
    "sit_a": """..##...##..
..#p#.#p#..
.#########.
####E#E####
.####n####.
..###m###..
...#####...
..#######.x
..#######.x
..#######.x
..#########
..##.#.##..""",
    "sit_b": """..##...##..
..#p#.#p#..
.#########.
####E#E####
.####n####.
..###m###..
...#####...
x.#######..
x.#######..
x.#######..
#########..
..##.#.##..""",
    "sit_c": """
..###...###..
..#p#...#p#..
#############
####E###E####
.#####n#####.
..####m####..
...#####.....
..#########.x
..#########.x
..###...####x
""",
    "loaf": """
..##...##..
..#p#.#p#..
###########
####E#E####
.####n####.
..###m###..
.##########
###########
.#########x
""",
    "tall": """
..##...##..
..#p#.#p#..
###########
####E#E####
.####n####.
..###m###..
...#####...
...#####...
..#######..
..#######x.
..#######x.
..#######x.
..##.#.##x.
""",
    "round": """
..##...##..
..#p#.#p#..
###########
####E#E####
.####n####.
..###m###..
...#####...
.########x.
.#########x
..#.#.#.#x.
""",
    "paws": """
..##...##..
..#p#.#p#..
###########
####E#E####
.####n####.
..###m###..
...#####...
..#######..
..#######..
.##.###.##.
.##.###.##x
""",
    "mini": """
.##...##.
.#p#.#p#.
#########
###E#E###
.###n###.
..##m##..
..#####..
..#####x.
..#####x.
.##.#.##x
""",
    "slim": """
..##...##..
..#p#.#p#..
###########
####E#E####
.####n####.
..###m###..
...#####...
...#####...
...#####...
..#######..
..#######x.
..#######x.
..##.#.##x.
""",
    "big": """
..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
..#########x.
..###...###x.
""",
    "sit_c2": """
..##.....##..
..#p#...#p#..
#############
####E###E####
.#####n#####.
..####m####..
...#######...
..#########..
.##########x.
..###...###x.
""",
    # --------------------------------------------------------- side views
    "stand": """
..#...#.....
..#p#.#p#...
..#######...
.########...
.#E#E###....
..##n##.....
...#m##.....
..########..
..##########
..##########
..##.##.###.
""",
    "walk": """
..#...#.....
..#p#.#p#...
..#######...
.########...
.#E#E##.....
..##n##.....
...#m##.....
..#########.
..#########.
..##.##.####
""",
}

# ------------------------------------------------------------- big cats
# Fusion boards: one large cat, cut into 12-15 small pieces.
MASKS = {
    "wildcat": """..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
.###########.
..#########x.
..###...###x.""",
    "jaguar": """..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
.##########..
.##########x.
..####.####x.""",
    "cheetah": """..##...##..
..#p#.#p#..
###########
####E#E####
.###n####..
..##m#.....
...#####...
..#########
.##########
.##########
.##########
.##########
.#..#..#.#x""",
    "tiger": """..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
.###########.
.###########x
..###...###x.""",
    "lion": """..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
..#########..
.##########x.
..###...###x.""",
    "snow_leopard": """..##.....##..
..#p#...#p#..
#############
#############
####E###E####
.#####n#####.
..####m####..
...######....
..#########..
.##########x.
..###...###xx""",
}

ROLE_CHARS = {"#": "fur", "o": "light", "x": "dark", "p": "pink", "E": "eye", "n": "nose", "m": "mouth"}


def parse_art(art):
    """(cells, deco) in local coordinates; deco is [(x, y, role)]."""
    rows = art.strip("\n").split("\n")
    cells, deco = set(), []
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in ROLE_CHARS:
                cells.add((x, y))
                role = ROLE_CHARS[ch]
                if role != "fur":
                    deco.append((x, y, role))
    return cells, deco


def _load(art):
    cells, deco = parse_art(art)
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    cells = {(x - mx, y - my) for x, y in cells}
    deco = [(x - mx, y - my, role) for x, y, role in deco]
    return cells, deco


POSE_CELLS = {}
POSE_DECO = {}
for _name, _art in POSES.items():
    POSE_CELLS[_name], POSE_DECO[_name] = _load(_art)

MASK_CELLS = {}
MASK_DECO = {}
for _name, _art in MASKS.items():
    MASK_CELLS[_name], MASK_DECO[_name] = _load(_art)

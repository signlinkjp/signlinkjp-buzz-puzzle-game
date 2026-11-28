"""Cat silhouettes (polyomino targets) for バズるパズル / Nekomino.

Each pose is a hand-drawn polyomino "cat": two ear cells on the top row, a round
head, a body that swells in the middle and a small tail/paw step.  The art layer
draws the ears, tail, mane and face on top, so a pose only needs to read as a
soft, sitting creature.  Stage 1 cuts a pose into pentomino pieces; stage 2
assembles several finished cats into a big board.
"""

POSES = {
    # name: (ascii, tail side)
    "sit_a": ("""
.#.#.
#####
#####
#####
.####
""", "right"),
    "sit_b": ("""
#...#
#####
#####
#####
.###.
""", "left"),
    "sit_c": ("""
.#..#.
######
######
######
.####.
""", "right"),
    "sit_d": ("""
.#.#..
#####.
######
######
.####.
""", "right"),
    "mini": ("""
.#.#
####
####
####
.###
""", "left"),
    "big": ("""
..#..#..
.######.
########
########
..####..
""", "right"),
    "loaf": ("""
.#..#.
######
######
.#####
""", "left"),
    "stand": ("""
.#..#..
######.
######.
.######
""", "right"),
    "round": ("""
.#.#.
#####
#####
.####
""", "right"),
    "tall": ("""
.#.#.
#####
#####
#####
#####
.####
""", "left"),
    "paws": ("""
.#.#..
######
######
##..##
""", "right"),
    "tailstep": ("""
.#.#...
######.
######.
.######
""", "right"),
    "slim": ("""
.#.#.
#####
####.
####.
""", "left"),
    "wide": ("""
.#..#..
#######
#######
.#####.
""", "right"),
    "kitten": ("""
.#.#.
#####
.####
""", "right"),
    "chubby": ("""
.#..#.
######
######
######
.#####
""", "left"),
}


def parse_art(art):
    rows = [r for r in art.strip("\n").split("\n")]
    cells = set()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in "#X*oO":
                cells.add((x, y))
    return cells


def norm(cells):
    if not cells:
        return set()
    mx = min(x for x, _ in cells)
    my = min(y for _, y in cells)
    return {(x - mx, y - my) for x, y in cells}


POSE_CELLS = {name: norm(parse_art(art)) for name, (art, side) in POSES.items()}
POSE_TAIL = {name: side for name, (art, side) in POSES.items()}

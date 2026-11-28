"""Preview sheet for the cat art (development only).

  python3 tools/preview-cats.py out.png [pose,pose,...] [look,look,...]
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'gen'))
from PIL import Image
import catart
from species import LOOKS

out = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/cats.png')
poses = [int(p) for p in (sys.argv[2].split(',') if len(sys.argv) > 2 else ['0', '1', '2', '3', '4', '5', '6', '7'])]
looks = (sys.argv[3].split(',') if len(sys.argv) > 3
         else ['calico', 'tabby', 'black', 'white', 'tuxedo', 'point', 'persian', 'mainecoon',
               'bengal', 'fold', 'snowleopard', 'tiger', 'lion', 'cheetah'])
zoom = int(sys.argv[4]) if len(sys.argv) > 4 else 3

cells = []
for pose in poses:
    row = []
    for key in looks:
        look = LOOKS[key]
        big = bool(look.get('big'))
        mask, (w, h), (ox, oy) = catart.mask(look, pose, big, 0, 1.15)
        W, H, pal, rows = catart.image(look, pose, w, h, ox, oy, 1.15, 7, big, 0)
        im = Image.new('RGB', (W, H), (255, 247, 236))
        px = im.load()
        for y, line in enumerate(rows):
            for x, ch in enumerate(line):
                if ch == '.':
                    continue
                c = pal[int(ch, 36)].lstrip('#')
                px[x, y] = tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
        row.append(im.resize((W * zoom, H * zoom), Image.NEAREST))
    cells.append(row)

cw = max(c.width for r in cells for c in r)
ch = max(c.height for r in cells for c in r)
sheet = Image.new('RGB', (cw * len(looks), ch * len(poses)), (250, 236, 220))
for j, row in enumerate(cells):
    for i, im in enumerate(row):
        sheet.paste(im, (i * cw + (cw - im.width) // 2, j * ch + (ch - im.height) // 2))
sheet.save(out)
print(out, sheet.size)

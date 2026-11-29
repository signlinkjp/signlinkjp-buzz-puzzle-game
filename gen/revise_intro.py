"""Phase7: hand-authored introductory mask and pixel artwork, audited cut."""
from pathlib import Path
import importlib.util,json,sys
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('audit',ROOT/'scripts/puzzle-diversity.py'); a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
import tiler
file=ROOT/'data/stages.js'; raw=file.read_text(); marker='export const STAGES = '; start=raw.index(marker)+len(marker); end=raw.index(';\n',start); base=json.loads(raw[start:end]); legacy=base[0]; assert legacy['id']=='mike-0' and 'revision' not in legacy
rows=['.#.#.','#####','#####','.###.','.#####','.###.']; mask={(x,y) for y,row in enumerate(rows) for x,c in enumerate(row) if c=='#'}
others=[s for s in a.load() if s.get('species') and s['id']!='mike-0' and not s.get('challenge') and not s.get('catBoard')]; near=[a.features(a.parts_of(s)) for s in others if abs(len(s['solution'])-4)<=1]; inventories={a.inventory(a.features(a.parts_of(s))) for s in others}
for seed in range(1,1000):
 parts=tiler.tile(mask,4,seed=seed,sizes=(4,5,6));
 if not parts: continue
 f=a.features(parts); score=max(a.similarity(f,x) for x in near)
 if a.inventory(f) not in inventories and score<.60:break
else:raise RuntimeError('no distinct cut')
# Pixel art drawn on a common coordinate system: 8 artwork pixels per playable cell.
colors=['#493638','#fff4e5','#ed9a50','#d67832','#fbc1b5','#433a39','#fffdf7','#91ae68','#25342c','#d8c0ad','#ae6e45','#f4d6a8']; digits='0123456789abcdefghijklmnopqrstuvwxyz'
img=Image.new('L',(48,48),255); d=ImageDraw.Draw(img)
# Body, sitting paws, and a curled tail along the ground. All artwork uses
# the same coordinate system as the board, so the guide is never stretched.
d.polygon([(11,22),(28,22),(30,30),(31,39),(29,46),(10,46),(8,40),(9,31)],fill=0)
d.polygon([(12,23),(27,23),(28,31),(29,39),(27,44),(11,44),(10,40),(11,31)],fill=1)
d.polygon([(12,25),(16,27),(17,32),(14,37),(10,39),(11,31)],fill=2)
d.polygon([(25,25),(28,27),(28,35),(25,38),(22,33)],fill=5)
d.polygon([(28,34),(38,34),(43,32),(46,32),(47,35),(46,38),(41,39),(29,39)],fill=0)
d.polygon([(29,35),(38,35),(43,33),(45,33),(45,36),(40,38),(29,38)],fill=2)
d.rectangle((34,35,37,37),fill=5);d.rectangle((42,34,44,36),fill=5)
# Round cheeks with two distinct triangular ears.
d.polygon([(4,11),(8,8),(8,0),(14,3),(17,8),(23,8),(26,3),(31,0),(32,8),(35,10),(38,14),(38,18),(34,22),(28,24),(11,24),(5,22),(1,18),(1,15)],fill=0)
d.polygon([(5,12),(10,10),(10,3),(14,5),(17,10),(23,10),(26,5),(29,3),(30,10),(34,12),(36,15),(36,18),(32,21),(27,22),(12,22),(7,21),(3,18),(3,15)],fill=1)
d.polygon([(11,5),(14,8),(11,9)],fill=4);d.polygon([(28,5),(26,8),(29,9)],fill=4)
d.polygon([(4,13),(10,10),(15,11),(17,14),(14,19),(9,20),(4,18)],fill=2)
d.polygon([(25,11),(30,10),(35,13),(36,17),(32,20),(26,20),(23,15)],fill=5)
d.rectangle((10,14,15,18),fill=0);d.rectangle((24,14,29,18),fill=0)
d.rectangle((11,15,14,17),fill=7);d.rectangle((25,15,28,17),fill=7)
d.rectangle((12,15,13,17),fill=8);d.rectangle((26,15,27,17),fill=8);d.point((11,15),fill=6);d.point((25,15),fill=6)
d.polygon([(18,19),(21,19),(20,21),(19,21)],fill=4);d.line([(19,21),(19,22),(17,22)],fill=0);d.line([(20,21),(20,22),(22,22)],fill=0)
d.line([(5,19),(8,19)],fill=9);d.line([(31,19),(34,19)],fill=9)
# Paws and warm chest shading.
d.line([(17,32),(17,42),(15,43)],fill=9,width=1);d.line([(22,32),(22,42),(24,43)],fill=9,width=1);d.line([(12,43),(16,43)],fill=9);d.line([(23,43),(27,43)],fill=9)
# All non-mask pixels are transparent; make sure guide and final image align.
for y in range(48):
 for x in range(48):
  if (x//8,y//8) not in mask:img.putpixel((x,y),255)
# Keep the pale grid/background visible around contours. Sample each playable cell.
pixels=[]
for x,y in sorted(mask,key=lambda p:(p[1],p[0])):
 values=[img.getpixel((x*8+u*2+1,y*8+v*2+1)) for v in range(4) for u in range(4)]
 pixels.append([x,y,''.join(digits[k if k!=255 else 11] for k in values)])
new={**legacy,'w':6,'h':6,'revision':1,'palette':colors,'pixels':pixels,'solution':[[chr(65+i),[list(p) for p in sorted(g,key=lambda p:(p[1],p[0]))]] for i,g in enumerate(parts)],'image':[''.join('.' if img.getpixel((x,y))==255 else digits[img.getpixel((x,y))] for x in range(48)) for y in range(48)],'imagePalette':colors}
# Preserve legacy separately, exact previous data (not an extra playable stage).
(ROOT/'data/legacy-intro.js').write_text('export const LEGACY_INTRO = '+json.dumps(legacy,ensure_ascii=False,separators=(',',':'))+';\n')
base[0]=new;file.write_text(raw[:start]+json.dumps(base,ensure_ascii=False,separators=(',',':'))+raw[end:]);print('revision',new['id'],len(mask),'cells',list(map(len,parts)),'max similarity',score,'seed',seed)

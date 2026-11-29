"""Phase8: front-facing easy sit boards for the original 14 house-cat entries.
Run once against Phase7. Keep every previous board for unversioned saves.
"""
from pathlib import Path
import importlib.util,json,random
from PIL import Image,ImageDraw
from species import SPECIES,LOOKS
import tiler,catart
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('audit',ROOT/'scripts/puzzle-diversity.py'); a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
file=ROOT/'data/stages.js';raw=file.read_text(); start=raw.index('export const STAGES = ')+len('export const STAGES = ');end=raw.index(';\n',start);base=json.loads(raw[start:end]); targets=[s for s in base if s.get('species') and s.get('pose')==0 and not s.get('big') and not s.get('catBoard') and s['id']!='mike-0'];assert len(targets)==13 and all(not s.get('revision') for s in targets)
ids={s['id'] for s in targets}; others=[s for s in a.load() if s.get('species') and not s.get('challenge') and not s.get('catBoard') and s['id'] not in ids]; features=[(len(s['solution']),a.features(a.parts_of(s))) for s in others]; inventories={a.inventory(f) for _,f in features}; layouts={a.layout(a.parts_of(s)) for s in others}
# Wider/higher masks preserve the same original 4–6 piece difficulty.
MASKS={4:['.#.#.','#####','#####','.###.','.#####','.###.'],5:['.#..#.','######','######','.#####.','.######','.######','.####..'],6:['.#..#.','######','######','######','.####.','.######','.######','.####..']}
DIGITS='0123456789abcdefghijklmnopqrstuvwxyz'
legacy={s['id']:s for s in targets}; report=[]
for i,s in enumerate(targets):
 n=len(s['solution']); look=LOOKS[next(x['look'] for x in SPECIES if x['id']==s['species'])]; rows=MASKS[n];mask={(x,y) for y,row in enumerate(rows) for x,c in enumerate(row) if c=='#'}; w=max(x for x,y in mask)+1;h=len(rows)
 for seed in range(1,1500):
  parts=tiler.tile(mask,n,seed=seed+i*1901,sizes=(4,5,6,7,8));
  if not parts:continue
  f=a.features(parts); inv=a.inventory(f); layout=a.layout(parts)
  if inv in inventories or layout in layouts:continue
  score=max(a.similarity(f,g) for k,g in features if abs(k-n)<=1)
  if score<.60:break
 else:raise RuntimeError('no distinct cut '+s['id'])
 inventories.add(inv);layouts.add(layout);features.append((n,f))
 # Draw in the established 48x48 style. Distinct coat markings and ear/face shapes.
 p=catart.palette(look); pattern=look['pattern']; eye='#6dadd5' if pattern=='point' else '#91ae68'; colors=[p['outline'],p['base'],p['belly'],p['dark'],p['pink'],p['tint'],p['light'],eye,'#25342c','#fffdf7',p['shade'],p['cream']]
 img=Image.new('L',(48,48),255);d=ImageDraw.Draw(img)
 def poly(pts,c):d.polygon(pts,fill=c)
 # body and paws
 fluffy=look['tail']=='bushy'; body=[(10,22),(29,22),(32 if fluffy else 30,30),(33 if fluffy else 31,39),(29,46),(9,46),(7 if fluffy else 8,40),(9,31)]
 poly(body,0);poly([(12,23),(27,23),(29,31),(30,39),(27,44),(11,44),(10,40),(11,31)],1)
 poly([(15,24),(25,24),(26,34),(24,43),(15,43),(13,35)],2)
 poly([(28,34),(38,34),(43,32),(46,32),(47,35),(46,39 if fluffy else 38),(41,40 if fluffy else 39),(29,39)],0);poly([(29,35),(38,35),(43,33),(45,33),(45,37),(40,38),(29,38)],1)
 ear=look['ear']; ltip=(8,0) if ear!='round' and ear!='fold' else (7,6);rtip=(31,0) if ear!='round' and ear!='fold' else (32,6)
 poly([(4,11),(8,8),ltip,(14,3 if ear!='fold' else 8),(17,8),(23,8),(26,3 if ear!='fold' else 8),rtip,(32,8),(35,10),(38,14),(38,18),(34,22),(28,24),(11,24),(5,22),(1,18),(1,15)],0)
 poly([(5,12),(10,10),(10,3 if ear not in ('round','fold') else 8),(14,5 if ear not in ('round','fold') else 8),(17,10),(23,10),(26,5 if ear not in ('round','fold') else 8),(29,3 if ear not in ('round','fold') else 8),(30,10),(34,12),(36,15),(36,18),(32,21),(27,22),(12,22),(7,21),(3,18),(3,15)],1)
 if ear not in ('round','fold'):poly([(11,5),(14,8),(11,9)],4);poly([(28,5),(26,8),(29,9)],4)
 if pattern=='tuxedo':poly([(17,10),(20,12),(23,10),(24,18),(30,21),(24,22),(12,22),(10,21),(16,18)],2)
 if pattern=='point':poly([(10,12),(17,11),(24,11),(31,12),(32,20),(24,22),(15,22),(8,20)],3);poly([(10,3),(14,8),(10,10)],3);poly([(29,3),(26,8),(30,10)],3);d.rectangle((34,35,44,37),fill=3)
 if pattern=='tabby':
  for x in (13,18,23):d.line([(x,10),(x+2,13)],fill=3,width=2)
  for y in (28,34,39):d.line([(10,y),(14,y+1)],fill=3,width=2);d.line([(25,y+1),(29,y)],fill=3,width=2)
  for x in (34,39,44):d.line([(x,35),(x,37)],fill=3,width=2)
 if pattern=='tortie':
  for pts in [[(5,13),(10,11),(15,12),(17,15),(12,19),(5,18)],[(25,12),(34,12),(35,18),(29,21),(24,18)],[(10,28),(16,25),(17,32),(12,35)],[(24,32),(29,27),(29,38),(25,40)]]:poly(pts,3 if pts[0][0]<20 else 5)
 if pattern=='rosette':
  for x,y in [(12,27),(26,27),(11,34),(26,35),(14,40),(27,41),(8,13),(31,13)]:d.ellipse((x,y,x+3,y+3),outline=3,width=1)
 # eyes, muzzle, and paw lines
 for x in (10,24):
  d.rectangle((x,14,x+5,18),fill=0);d.rectangle((x+1,15,x+4,17),fill=7);d.rectangle((x+2,15,x+3,17),fill=8);d.point((x+1,15),fill=9)
 if s['species']=='persian':d.line([(16,19),(24,19)],fill=2,width=2)
 poly([(18,19),(21,19),(20,21),(19,21)],4);d.line([(19,21),(19,22),(17,22)],fill=0);d.line([(20,21),(20,22),(22,22)],fill=0)
 d.line([(17,32),(17,42),(15,43)],fill=10);d.line([(22,32),(22,42),(24,43)],fill=10)
 # Scale to the grid; preserve the same 8-dot coordinate system for guide & artwork.
 img=img.resize((w*8,h*8),Image.Resampling.NEAREST)
 for y in range(h*8):
  for x in range(w*8):
   if (x//8,y//8) not in mask:img.putpixel((x,y),255)
 pixels=[]
 for x,y in sorted(mask,key=lambda p:(p[1],p[0])):
  values=[img.getpixel((x*8+u*2+1,y*8+v*2+1)) for v in range(4) for u in range(4)];pixels.append([x,y,''.join(DIGITS[k if k!=255 else 11] for k in values)])
 new={**s,'w':w,'h':h,'revision':1,'palette':colors,'pixels':pixels,'solution':[[chr(65+j),[list(p) for p in sorted(g,key=lambda p:(p[1],p[0]))]] for j,g in enumerate(parts)],'image':[''.join('.' if img.getpixel((x,y))==255 else DIGITS[img.getpixel((x,y))] for x in range(w*8)) for y in range(h*8)],'imagePalette':colors}
 base[base.index(s)]=new;report.append(dict(id=s['id'],pieces=n,cells=len(mask),similarity=score));print(report[-1],flush=True)
(ROOT/'data/legacy-sitting.js').write_text('export const LEGACY_SITTING = '+json.dumps(legacy,ensure_ascii=False,separators=(',',':'))+';\n');file.write_text(raw[:start]+json.dumps(base,ensure_ascii=False,separators=(',',':'))+raw[end:]);(ROOT/'docs/phase8-sitting-audit.json').write_text(json.dumps(report,indent=2))

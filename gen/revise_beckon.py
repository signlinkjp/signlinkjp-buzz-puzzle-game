"""Revise the calico beckon board from the shared vector pose; retain old saves."""
from pathlib import Path
import json,importlib.util,io,re,subprocess
from PIL import Image
import cairosvg
import tiler
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('audit',ROOT/'scripts/puzzle-diversity.py');a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
f=ROOT/'data/stages.js';raw=f.read_text();start=raw.index('export const STAGES = ')+len('export const STAGES = ');end=raw.index(';\n',start);base=json.loads(raw[start:end]);old=next(s for s in base if s['id']=='mike-8');assert not old.get('revision')
svg=subprocess.check_output(['node','--input-type=module','-e',"import {iconSVG} from './src/render/breed-icons.js';process.stdout.write(iconSVG('mike',false,8));"],cwd=ROOT,text=True)
svg=re.sub(r'<ellipse cx="96" cy="169"[^>]+/>','',svg,count=1)
im=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(),output_width=384,output_height=368))).convert('RGBA');im=im.crop(im.getbbox());w=h=7
mask={(x,y) for y,row in enumerate(['######.','######.','.#####.','.#####.','.######','.######','.#####.']) for x,c in enumerate(row) if c=='#'}
others=[s for s in a.load() if s.get('species') and not s.get('challenge') and not s.get('catBoard') and s['id']!=old['id']]; feats=[(len(s['solution']),a.features(a.parts_of(s))) for s in others];inv={a.inventory(f) for _,f in feats};layouts={a.layout(a.parts_of(s)) for s in others}
for seed in range(1,1500):
 parts=tiler.tile(mask,6,seed=seed,sizes=(4,5,6,7,8));
 if not parts:continue
 feat=a.features(parts);score=max(a.similarity(feat,g) for k,g in feats if abs(k-6)<=1)
 if a.inventory(feat) not in inv and a.layout(parts) not in layouts and score<.60:break
else:raise RuntimeError('no distinct partition')
# Render at 8 pixels per puzzle cell, using a small common palette, no assets.
im=im.resize((w*8,h*8),Image.Resampling.LANCZOS);alpha=im.getchannel('A');q=im.convert('RGB').quantize(colors=24);p=q.getpalette();palette=['#%02x%02x%02x'%tuple(p[i:i+3]) for i in range(0,72,3)]+['#fff8ed'];digits='0123456789abcdefghijklmnopqrstuvwxyz';rows=[]
for y in range(h*8):
 rows.append(''.join(digits[q.getpixel((x,y))] if (x//8,y//8) in mask and alpha.getpixel((x,y))>=100 else '.' for x in range(w*8)))
pixels=[]
for x,y in sorted(mask,key=lambda p:(p[1],p[0])):
 values=[rows[y*8+v*2+1][x*8+u*2+1] for v in range(4) for u in range(4)];pixels.append([x,y,''.join(c if c!='.' else digits[24] for c in values)])
new={**old,'w':w,'h':h,'revision':1,'image':rows,'imagePalette':palette,'palette':palette,'pixels':pixels,'solution':[[chr(65+i),[list(p) for p in sorted(g,key=lambda p:(p[1],p[0]))]] for i,g in enumerate(parts)]};base[base.index(old)]=new
(ROOT/'data/legacy-beckon.js').write_text('export const LEGACY_BECKON = '+json.dumps(old,ensure_ascii=False,separators=(',',':'))+';\n');f.write_text(raw[:start]+json.dumps(base,ensure_ascii=False,separators=(',',':'))+raw[end:]);print('mask',len(mask),'max similarity',score,'seed',seed)
# Preview actual game image vs original
from PIL import ImageDraw
out=Image.new('RGB',(600,325),'#fff6e8');d=ImageDraw.Draw(out)
for idx,s in enumerate([old,new]):
 rows=s['image'];p=s['imagePalette'];art=Image.new('RGBA',(len(rows[0]),len(rows)))
 for y,row in enumerate(rows):
  for x,c in enumerate(row):
   if c!='.':art.putpixel((x,y),tuple(bytes.fromhex(p[int(c,36)].lstrip('#')))+(255,))
 art=art.resize((252,252),Image.Resampling.NEAREST);out.paste(art,(24+idx*300,32),art);d.text((24+idx*300,298),'BEFORE' if idx==0 else 'AFTER',fill='#432e33')
out.save(ROOT/'docs/beckon-board-preview.png')

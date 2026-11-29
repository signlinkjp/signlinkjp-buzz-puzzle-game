"""Refine five breed-specific starter sprites without changing their puzzle geometry."""
from pathlib import Path
import json
from PIL import Image, ImageDraw
from species import SPECIES, LOOKS
from catart import palette, mix
ROOT=Path(__file__).resolve().parents[1]
TARGETS={'shamu-0','persian-0','maine_coon-0','bengal-0','scottish_fold-0'}
DIGITS='0123456789abcdefghijklmnopqrstuvwxyz'

def paint(s):
    breed=s['species']; look=LOOKS[next(q['look'] for q in SPECIES if q['id']==breed)]; p=palette(look)
    colors=[p['outline'],p['base'],p['belly'],p['dark'],p['pink'],p['tint'],p['light'],'#83a764','#26332c','#fffdf7',p['shade'],p['cream'],'#61a9dc',p['deep'],mix(p['base'],p['belly'],.5),mix(p['dark'],p['base'],.3)]
    w,h=s['w']*8,s['h']*8
    # Design coordinate grid is 56 x 64; rasterize directly at the actual sprite dimensions.
    img=Image.new('L',(w,h),255);d=ImageDraw.Draw(img)
    def pt(x,y):return (round(x*w/56),round(y*h/64))
    def poly(points,c):d.polygon([pt(*q) for q in points],fill=c)
    def ell(x,y,X,Y,c):d.ellipse([pt(x,y),pt(X,Y)],fill=c)
    def line(points,c,width=1):d.line([pt(*q) for q in points],fill=c,width=width,joint='curve')
    def eye(x,y,c,shape='round'):
        if shape=='almond':poly([(x-4,y),(x,y-3),(x+4,y),(x,y+2)],0);poly([(x-3,y),(x,y-2),(x+3,y),(x,y+1)],c)
        else:ell(x-4,y-4,x+4,y+4,0);ell(x-3,y-3,x+3,y+3,c)
        line([(x,y-2),(x,y+2)],8,2);ell(x-2,y-2,x-1,y-1,9)
    def muzzle(x,y,wide=4):
        ell(x-wide-3,y-2,x+wide+3,y+5,2);poly([(x-2,y-1),(x+2,y-1),(x,y+2)],4);line([(x,y+2),(x,y+3),(x-3,y+4)],0);line([(x,y+3),(x+3,y+4)],0)
    def whiskers(y):
        line([(5,y),(13,y+1)],15);line([(5,y+4),(13,y+3)],15);line([(33,y+1),(40,y)],15);line([(33,y+3),(40,y+4)],15)
    # Tail is intentionally positioned within the same playable tail cells.
    bushy=breed in ('persian','maine_coon')
    if bushy:
        poly([(29,43),(36,45),(41,42),(47,41),(53,43),(55,46),(53,50),(49,53),(42,54),(35,51),(29,52)],0)
        poly([(30,45),(36,47),(42,44),(48,43),(52,44),(53,46),(51,49),(48,51),(42,52),(35,49),(30,50)],1)
        line([(37,48),(43,46),(49,45)],6,2);line([(42,51),(48,49),(51,46)],10,2)
        if breed=='maine_coon':
            for x in (41,46,50):line([(x,44),(x-1,47),(x+1,50)],3,2)
    else:
        poly([(29,46),(37,47),(43,45),(50,43),(54,44),(55,47),(53,50),(46,52),(38,53),(29,52)],0)
        poly([(30,48),(37,49),(44,47),(50,45),(53,46),(52,48),(45,50),(38,51),(30,50)],3 if breed=='shamu' else 1)
        if breed=='bengal':
            for x in (40,44,48,52):line([(x,46),(x+1,49)],3,2)
    if breed=='persian':
        # Broad body, layered long coat, flat face and little rounded ears.
        poly([(12,27),(32,27),(37,34),(36,39),(39,44),(37,48),(39,51),(33,55),(35,58),(29,62),(10,62),(8,58),(10,54),(7,51),(10,46),(8,42),(12,34)],0)
        poly([(13,30),(31,30),(34,35),(33,40),(36,44),(34,48),(36,51),(31,54),(32,57),(28,60),(11,60),(10,57),(13,53),(10,50),(13,46),(11,42)],1)
        poly([(13,34),(17,31),(28,31),(32,35),(30,40),(33,44),(29,49),(30,55),(24,59),(14,57),(15,51),(11,45),(15,40)],2)
        for x,y in [(12,39),(15,45),(12,51),(29,41),(32,46),(29,52),(18,55)]:line([(x,y),(x+2,y+3),(x+4,y+1)],10)
        ell(4,12,44,34,0);ell(6,14,42,32,1);ell(8,8,18,19,0);ell(10,10,16,16,10);ell(30,8,40,19,0);ell(32,10,38,16,10);ell(8,15,40,31,6);ell(8,22,20,30,1);ell(28,22,40,30,1)
        eye(15,23,7);eye(32,23,7);muzzle(24,24,4);line([(23,18),(24,21),(25,18)],10);whiskers(28)
        line([(18,52),(17,59)],10);line([(26,52),(27,59)],10)
    elif breed=='maine_coon':
        # Tall ear tufts, angular muzzle, large chest ruff and heavy paws.
        poly([(11,26),(31,26),(36,34),(34,39),(39,45),(36,54),(32,61),(9,61),(8,54),(11,46),(9,40),(13,35)],0)
        poly([(13,29),(30,29),(33,34),(31,39),(36,45),(34,53),(30,59),(11,59),(10,54),(14,46),(12,40)],1)
        poly([(12,27),(18,29),(23,27),(30,29),(35,28),(32,34),(36,36),(31,40),(32,43),(26,47),(23,51),(19,46),(13,44),(15,39),(10,36),(15,33)],2)
        for x,y in [(13,49),(14,54),(30,48),(30,54)]:line([(x,y),(x+3,y+1)],3,2)
        ell(11,55,22,61,0);ell(13,55,21,59,1);ell(24,55,35,61,0);ell(25,55,33,59,1)
        poly([(7,17),(9,8),(10,0),(13,5),(15,3),(17,11),(20,13),(27,13),(32,10),(33,3),(35,6),(37,0),(38,9),(41,17),(41,24),(36,29),(29,33),(17,33),(9,28),(5,23)],0)
        poly([(9,18),(11,9),(14,5),(16,12),(20,15),(27,15),(33,12),(35,5),(37,10),(39,18),(39,23),(34,28),(29,31),(17,31),(11,27),(7,23)],1)
        poly([(12,8),(15,13),(11,14)],4);poly([(35,8),(37,14),(33,13)],4)
        for x in (19,24,29):line([(x,15),(x-1,18),(x+1,20)],3,2)
        eye(15,22,7,'almond');eye(31,22,7,'almond');muzzle(23,27,5);whiskers(27)
        line([(16,34),(20,37),(23,40),(26,37),(30,34)],10)
    elif breed=='shamu':
        # Fine, elongated build, wedge-shaped face, dark points and blue almond eyes.
        poly([(16,27),(29,27),(31,39),(31,50),(34,56),(29,62),(12,62),(10,58),(15,49),(14,39)],0)
        poly([(18,29),(27,29),(29,40),(29,50),(31,56),(28,60),(14,60),(12,57),(17,50),(16,39)],1)
        poly([(18,34),(24,34),(26,49),(23,57),(17,57)],2);ell(11,55,20,61,3);ell(24,55,32,61,3);line([(22,42),(22,58)],10)
        poly([(6,17),(9,0),(16,6),(21,12),(26,12),(33,5),(37,0),(40,17),(39,24),(32,30),(24,35),(16,31),(7,25)],0)
        poly([(8,17),(10,3),(15,8),(20,14),(27,14),(33,8),(36,3),(38,17),(37,23),(31,28),(24,32),(17,29),(9,24)],1)
        poly([(10,3),(16,11),(11,15),(8,16)],3);poly([(36,3),(31,11),(36,16),(38,16)],3)
        poly([(12,18),(20,15),(27,15),(35,18),(34,25),(24,32),(16,28),(10,24)],3)
        eye(16,22,12,'almond');eye(31,22,12,'almond');poly([(21,27),(26,27),(24,30)],4);line([(24,30),(24,31),(22,32)],0);line([(24,31),(26,32)],0);whiskers(27)
    elif breed=='bengal':
        # Athletic chest and distinct hollow rosettes instead of simple dots.
        poly([(12,28),(32,28),(35,38),(33,48),(36,55),(30,62),(10,62),(8,56),(12,48),(10,38)],0)
        poly([(14,30),(30,30),(33,38),(31,48),(33,55),(29,60),(12,60),(10,56),(14,48),(12,38)],1)
        poly([(17,32),(26,32),(28,42),(25,55),(16,57),(15,46)],2)
        def rosette(x,y):
            poly([(x-2,y-1),(x,y-2),(x+2,y-1),(x+2,y+1),(x,y+2),(x-2,y+1)],3);ell(x-1,y-1,x+1,y+1,5)
        for x,y in [(14,36),(30,36),(13,42),(29,43),(14,50),(29,51),(12,56),(31,57),(19,35),(25,38)]:rosette(x,y)
        line([(21,47),(21,59)],10);line([(25,50),(26,58)],10)
        poly([(5,17),(9,2),(16,7),(20,12),(27,12),(33,7),(37,2),(41,17),(40,24),(34,29),(27,32),(18,32),(10,29),(5,24)],0)
        poly([(7,17),(10,5),(15,10),(20,14),(27,14),(33,10),(36,5),(39,17),(38,24),(33,27),(27,30),(18,30),(11,27),(7,23)],1)
        poly([(11,7),(15,11),(10,13)],4);poly([(35,7),(32,11),(37,13)],4)
        for x in (18,23,28):line([(x,15),(x-1,17),(x+1,19)],3,2)
        for x,y in [(9,19),(36,19),(10,26),(35,26)]:rosette(x,y)
        eye(16,22,7,'almond');eye(31,22,7,'almond');muzzle(24,27,4);whiskers(27)
    else:
        # Low folded ears, circular face and compact rounded body.
        poly([(13,29),(31,29),(35,36),(36,47),(35,55),(30,61),(11,61),(8,56),(8,45),(10,37)],0)
        poly([(15,31),(29,31),(33,37),(34,47),(33,54),(29,59),(12,59),(10,55),(10,45),(12,38)],1)
        ell(14,34,29,57,2);ell(11,53,21,60,10);ell(24,53,34,60,10);ell(12,53,20,58,1);ell(25,53,33,58,1)
        ell(3,10,44,35,0);ell(5,12,42,33,1)
        poly([(7,12),(10,7),(18,11),(19,16),(13,19),(7,16)],0);poly([(9,12),(11,9),(16,12),(16,15),(12,17),(9,15)],10);line([(10,13),(14,15)],4)
        poly([(29,11),(36,7),(40,12),(40,16),(34,19),(28,16)],0);poly([(31,12),(36,9),(38,13),(38,15),(34,17),(31,15)],10);line([(33,15),(37,13)],4)
        ell(8,23,19,31,6);ell(28,23,39,31,6);eye(15,22,7);eye(32,22,7);muzzle(24,26,4);whiskers(27)
    mask={(x,y) for x,y,_ in s['pixels']}
    for y in range(h):
        for x in range(w):
            if (x//8,y//8) not in mask:img.putpixel((x,y),255)
    image=[''.join('.' if img.getpixel((x,y))==255 else DIGITS[img.getpixel((x,y))] for x in range(w)) for y in range(h)]
    pixels=[]
    for x,y,_ in s['pixels']:
        values=[img.getpixel((x*8+u*2+1,y*8+v*2+1)) for v in range(4) for u in range(4)]
        pixels.append([x,y,''.join(DIGITS[k if k!=255 else 11] for k in values)])
    return {**s,'image':image,'palette':colors,'imagePalette':colors,'pixels':pixels}

def main():
    f=ROOT/'data/stages.js'; raw=f.read_text();start=raw.index('export const STAGES = ')+len('export const STAGES = ');end=raw.index(';\n',start);stages=json.loads(raw[start:end]);assert TARGETS=={s['id'] for s in stages if s['id'] in TARGETS};
    result=[paint(s) if s['id'] in TARGETS else s for s in stages];f.write_text(raw[:start]+json.dumps(result,ensure_ascii=False,separators=(',',':'))+raw[end:]);print('Refined',sorted(TARGETS))
if __name__=='__main__':main()

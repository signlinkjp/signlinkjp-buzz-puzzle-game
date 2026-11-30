import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SPECIES} from '../data/species.js';
import {BREEDS} from '../data/breeds.js';
import {iconProfile,iconSVG,drawBreedIcon} from '../src/render/breed-icons.js';

test('all 130 playable models have offline vector artwork and silhouette variants',()=>{
  assert.equal(SPECIES.length,130);
  for(const b of BREEDS){
    const p=iconProfile(b.species); assert.ok(p,b.species);
    for(const locked of [false,true]){
      const svg=iconSVG(b.species,locked);
      assert.match(svg,/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="192" height="184"/);
      assert.match(svg,/<\/svg>$/);
      assert.doesNotMatch(svg,/undefined|NaN|<image|<script|<foreignObject|href=/);
      assert.ok(svg.length<12000,b.species);
      if(locked)assert.doesNotMatch(svg,/#fffaf1|#27232c/);
    }
  }
  assert.equal(iconSVG('missing'),null);
});
test('recognizable breed traits are explicit, not just palette swaps',()=>{
  const p=iconProfile;
  assert.equal(p('mike').pattern,'calico');
  assert.equal(p('persian').flat,true);assert.equal(p('persian').fluffy,true);
  assert.equal(p('maine_coon').ear,'tuft');assert.equal(p('maine_coon').tail,'bushy');
  assert.equal(p('scottish_fold').ear,'fold');assert.equal(p('american_curl').ear,'curl');
  assert.equal(p('siamese').head,'wedge');assert.equal(p('siamese').eye,'#4999c7');
  assert.equal(p('bengal').pattern,'rosette');assert.equal(p('sphynx').hairless,true);
  assert.equal(p('munchkin').short,true);assert.equal(p('manx').tail,'none');
  assert.equal(p('japanese_bobtail').tail,'bob');
  assert.equal(p('lion').mane,true);assert.equal(p('cheetah').tear,true);
  assert.equal(p('tiger').pattern,'tiger');assert.equal(p('clouded_leopard').pattern,'cloud');
  assert.notEqual(iconSVG('jaguar'),iconSVG('leopard'));
});
test('the choose-cat list keeps the vector icons, while the book and the breed page stay photos',()=>{
  const s=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const section=(start,end)=>s.slice(s.indexOf('function '+start),s.indexOf('function '+end));
  const play=section('renderPlay(arg)','renderPlayCat(species)');
  assert.match(play,/drawBreedIcon\(/);
  assert.doesNotMatch(play,/catPhoto\(/);
  for(const [start,end] of [['renderPlayCat(species)','startStage(st, options'],['renderBook(arg)','renderBookCat(species)'],['renderBookCat(species)','renderCollection()']]){
    const part=section(start,end);assert.match(part,/catPhoto\(/);assert.doesNotMatch(part,/drawBreedIcon\(/);
  }
  // The book never hides a cat name behind "？？？" (Build 9).
  assert.doesNotMatch(section('renderBook(arg)','renderCollection()'),/？？？/);
  // Vector art is only the fallback behind a photo that failed to load.
  assert.match(s,/function catPhoto\(/);assert.match(s,/drawBreedIcon\(canvas, species, \{ locked, padding: 4 \}\)/);
  assert.match(s,/attachPortrait\(canvas, completedStage,/);
  assert.match(s,/attachPortrait\(canvas, st, \{ thumbnail: true/);
  assert.match(s,/drawBoard\(/);
  const swUrl=new URL('../www/sw.js',import.meta.url);if(!existsSync(swUrl)){execFileSync(process.execPath,[fileURLToPath(new URL('../tools/make-www.mjs',import.meta.url))],{stdio:'inherit'});}const sw=readFileSync(swUrl,'utf8');assert.ok(sw.includes('./src/render/breed-icons.js'));
});
test('asynchronous icon loading uses one decode per model and ignores stale/detached canvases',async()=>{
  const oldImage=globalThis.Image,oldWindow=globalThis.window;const images=[];
  globalThis.Image=class{constructor(){images.push(this);}set src(v){this.url=v;} };
  globalThis.window={devicePixelRatio:2};
  const calls=[];const make=()=>({isConnected:true,width:0,height:0,getBoundingClientRect:()=>({width:120,height:100}),getContext:()=>({setTransform(){},clearRect(){},drawImage(...x){calls.push(x)}})});
  try{
    const a=make(),b=make(),c=make();drawBreedIcon(a,'mike');drawBreedIcon(b,'mike');drawBreedIcon(c,'mike');assert.equal(images.length,1);
    drawBreedIcon(a,'lion');assert.equal(images.length,2);c.isConnected=false;
    images[0].onload();await Promise.resolve();assert.equal(calls.length,1);assert.equal(b.width,240);
    images[1].onload();await Promise.resolve();assert.equal(calls.length,2);assert.equal(a.width,240);
  }finally{globalThis.Image=oldImage;globalThis.window=oldWindow;}
});

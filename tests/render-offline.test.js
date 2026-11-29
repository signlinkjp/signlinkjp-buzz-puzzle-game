import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {makeWww} from '../tools/make-www.mjs';
import {drawBoard,drawPiece,usesPieceInk} from '../src/render/art.js';

function mockCanvas() {
  const fills=[],strokes=[],images=[],clips=[];
  const ctx={globalAlpha:1,fillStyle:'',fillRect(x,y,w,h){fills.push({color:this.fillStyle,alpha:this.globalAlpha,x,y,w,h});},strokeRect(){},clearRect(){},setTransform(){},save(){this.savedAlpha=this.globalAlpha;},restore(){this.globalAlpha=this.savedAlpha??1;},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(this.globalAlpha);},setLineDash(){},rect(){},clip(){clips.push(true);},drawImage(...args){images.push({alpha:this.globalAlpha,args});}};
  return {fills,strokes,images,clips,ctx,getContext:()=>ctx,getBoundingClientRect:()=>({width:200,height:200}),width:200,height:200};
}
const stage={id:'test',difficulty:2,w:2,h:1,pixels:[[0,0,'0000000000000000'],[1,0,'1111111111111111']],palette:['#112233','#aa8877']};
const piece={cells:[[0,0]],ink:['1111111111111111'],at:[0,0]};
function board(mode,done=false,completing=0,st=stage){const c=mockCanvas();drawBoard(c,{stage:st,mode,done,completing,zoom:1,pan:[0,0],pieces:[piece],selected:-1});return c;}

test('guide is pale, no-hint has no guide or coloured pieces',()=>{
  globalThis.window={devicePixelRatio:1};
  const a=board('play'); assert.ok(a.fills.some(x=>x.color==='#aa8877'&&x.alpha===0.28));
  const b=board('nohint');assert.ok(b.fills.some(x=>x.color==='#b5a6c6'));assert.ok(!b.fills.some(x=>stage.palette.includes(x.color)));
});
test('EASY and NORMAL reveal destination art on placement; HARD keeps own artwork',()=>{
  globalThis.window={devicePixelRatio:1};
  for (const difficulty of [0,1,2,3,4]) {
    const st={...stage,difficulty};
    assert.equal(usesPieceInk(st,'play'),difficulty>=2);
    assert.equal(usesPieceInk(st,'nohint'),false);
    const b=board('play',false,0,st);
    assert.ok(b.fills.some(x=>x.color===(difficulty<2?'#112233':'#aa8877')&&x.alpha===1));
    const c=mockCanvas(); drawPiece(c.ctx,st,piece,0,0,20,{ink:usesPieceInk(st)});
    assert.ok(c.fills.every(x=>x.color===(difficulty<2?'#b5a6c6':'#aa8877')));
  }
  assert.equal(usesPieceInk({...stage,challenge:'10×6',difficulty:0}),true);
});
test('intact reference sprite is drawn once and clipped to the puzzle mask; nohint hides it',()=>{
  globalThis.window={devicePixelRatio:1};
  globalThis.document={createElement:()=>mockCanvas()};
  const st={...stage,id:'whole-art-test',difficulty:0,image:['01'],imagePalette:stage.palette};
  const c=board('play',false,0,st);
  assert.equal(c.images.length,2);assert.equal(c.images[0].alpha,0.52);assert.equal(c.images[1].alpha,1);assert.equal(c.clips.length,2);
  assert.ok(!c.fills.some(x=>x.color==='#b5a6c6'&&x.alpha===1));
  assert.equal(board('nohint',false,0,st).images.length,0);
  delete globalThis.document;
});
test('tray selection updates the existing tiles without replacing the pointer target',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const fn=source.match(/function selectPiece\(index\) \{[\s\S]*?\n\}/)[0];
  const tiles=[0,1].map(i=>({dataset:{piece:String(i)},setAttribute(k,v){this[k]=v;}}));
  const tray={children:tiles}, game={};let updates=0;
  const context={game,Game:{select(g,i){g.selected=i;}},$:sel=>sel==='#tray'?tray:{},previewPiece(){updates++;},drawBoard(){updates++;},status(){updates++;}};
  vm.runInNewContext(fn+';selectPiece(1);',context);
  assert.equal(game.selected,1);assert.strictEqual(tray.children[0],tiles[0]);assert.equal(tiles[1]['aria-pressed'],'true');assert.equal(updates,3);
});
test('placed and tray pieces retain their own colour; final board loses seams',()=>{
  globalThis.window={devicePixelRatio:1};
  const a=board('play');assert.ok(a.fills.some(x=>x.color==='#aa8877'&&x.alpha===1));assert.ok(!a.fills.some(x=>x.color==='#112233'));
  const c=mockCanvas();drawPiece(c.ctx,stage,piece,0,0,20);assert.ok(c.fills.every(x=>x.color==='#aa8877'));
  assert.ok(board('play',true).strokes.every(x=>x===0));
});
test('release worker precaches all payload files and uses current cache offline',async()=>{
  await makeWww(); const root=new URL('../www/',import.meta.url);const code=await readFile(new URL('sw.js',root),'utf8');
  const handlers={},stores=new Map();let offline=false,networkCalls=0;
  const scope='https://example.invalid/game/';const canonical=x=>new URL(typeof x==='string'?x:x.url,scope).href;
  const caches={async open(k){if(!stores.has(k))stores.set(k,new Map());const s=stores.get(k);return {async addAll(urls){for(const u of urls){const path=u==='./'?'index.html':u.slice(2);await readFile(new URL(path,root));s.set(canonical(u),{path});}},async match(x){return s.get(canonical(x));}};},async keys(){return [...stores.keys()];},async delete(k){return stores.delete(k);}};
  stores.set('buzz-puzzle-old',new Map()); stores.set('unrelated',new Map());
  const self={registration:{scope},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  vm.runInNewContext(code,{self,caches,URL,fetch:async()=>{networkCalls++;if(offline)throw Error('offline');return {path:'network'};}});
  const event=async name=>{let pending;handlers[name]({waitUntil:p=>pending=p});await pending;};await event('install');await event('activate');
  assert.ok(!stores.has('buzz-puzzle-old'));assert.ok(stores.has('unrelated'));
  const current=[...stores.keys()].find(k=>k.startsWith('buzz-puzzle-'));const files=stores.get(current);
  for(const p of ['index.html','manifest.webmanifest','src/main.js','data/stages.js','assets/icon-1024.png','assets/brand/icon-256.png','assets/fonts/m-plus-rounded-1c-japanese-800-normal.woff2'])assert.ok(files.has(canonical(p)),p);
  const walk=async(dir,prefix='')=>{let result=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=prefix+e.name;if(e.isDirectory())result.push(...await walk(new URL(e.name+'/',dir),path+'/'));else result.push(path);}return result;};
  for(const p of await walk(root))if(p!=='sw.js')assert.ok(files.has(canonical(p)),p);
  offline=true;const request=async(path,mode='cors')=>{let response;handlers.fetch({request:{url:canonical(path),method:'GET',mode},respondWith:p=>response=p});return response;};
  assert.equal((await request('?offline','navigate')).path,'index.html');assert.equal((await request('src/main.js')).path,'src/main.js');assert.equal((await request('assets/portraits/mike-0.webp')).path,'assets/portraits/mike-0.webp');assert.equal((await request('assets/portraits/mike-0-thumb.webp')).path,'assets/portraits/mike-0-thumb.webp');assert.equal((await request('assets/portraits/abyssinian-0.webp')).path,'assets/portraits/abyssinian-0.webp');assert.equal((await request('assets/portraits/abyssinian-0-thumb.webp')).path,'assets/portraits/abyssinian-0-thumb.webp');assert.equal(networkCalls,0);
});

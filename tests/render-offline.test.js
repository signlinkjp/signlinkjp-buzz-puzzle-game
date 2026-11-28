import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {makeWww} from '../tools/make-www.mjs';
import {drawBoard,drawPiece} from '../src/render/art.js';

function mockCanvas() {
  const fills=[],strokes=[];
  const ctx={globalAlpha:1,fillStyle:'',fillRect(x,y,w,h){fills.push({color:this.fillStyle,alpha:this.globalAlpha,x,y,w,h});},strokeRect(){},clearRect(){},setTransform(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(this.globalAlpha);},setLineDash(){}};
  return {fills,strokes,ctx,getContext:()=>ctx,getBoundingClientRect:()=>({width:200,height:200}),width:200,height:200};
}
const stage={id:'test',w:2,h:1,pixels:[[0,0,'0000000000000000'],[1,0,'1111111111111111']],palette:['#112233','#aa8877']};
const piece={cells:[[0,0]],ink:['1111111111111111'],at:[0,0]};
function board(mode,done=false,completing=0){const c=mockCanvas();drawBoard(c,{stage,mode,done,completing,zoom:1,pan:[0,0],pieces:[piece],selected:-1});return c;}

test('guide is pale, no-hint has no guide or coloured pieces',()=>{
  globalThis.window={devicePixelRatio:1};
  const a=board('play'); assert.ok(a.fills.some(x=>x.color==='#aa8877'&&x.alpha===0.28));
  const b=board('nohint');assert.ok(b.fills.some(x=>x.color==='#8d78bd'));assert.ok(!b.fills.some(x=>stage.palette.includes(x.color)));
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
  assert.equal((await request('?offline','navigate')).path,'index.html');assert.equal((await request('src/main.js')).path,'src/main.js');assert.equal((await request('assets/portraits/mike-0.webp')).path,'assets/portraits/mike-0.webp');assert.equal((await request('assets/portraits/mike-0-thumb.webp')).path,'assets/portraits/mike-0-thumb.webp');assert.equal((await request('assets/portraits/mike-1.webp')).path,'assets/portraits/mike-1.webp');assert.equal((await request('assets/portraits/mike-1-thumb.webp')).path,'assets/portraits/mike-1-thumb.webp');assert.equal(networkCalls,0);
});

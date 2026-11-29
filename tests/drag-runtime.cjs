'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const buzz=process.argv[2]==='buzz';
const src=fs.readFileSync(buzz?'src/main.js':'dist/game.js','utf8');
const functions=src.slice(src.indexOf('function disposeDrag('),src.indexOf(buzz?'function attemptPlace(':'function pinchInfo('));
function fixture(){
 let raf=new Map(),count=0,draw=0,paint=0,created=0,removed=0,placed=[],snaps=0;
 const ghost={style:{},setAttribute(){},remove(){removed++},getContext(){return {setTransform(){}}}};
 const game={pieces:[{cells:[[0,0],[1,0]],at:null}],geom:{cell:20,x0:0,y0:0,width:300,height:300},mode:buzz?'play':'normal',hover:null,drag:{id:1,[buzz?'index':'i']:0,start:[10,200],fromTray:true,startScroll:0}};
 const snap=(i,x,y)=>{snaps++;return [Math.round(x),Math.round(y)]};
 const ctx={game,stage:{},save:{settings:{lift:1,snap:1}},window:{devicePixelRatio:2},devicePixelRatio:2,document:{createElement(){created++;return ghost},body:{append(){}}},$:()=>({scrollWidth:100,clientWidth:100}),local:(x,y)=>[x,y],Game:{snap:(g,...args)=>snap(...args)},snap,drawPiece(){paint++},usesPieceInk:()=>false,drawBoard(){draw++},attemptPlace:(...args)=>placed.push(args),place:(...args)=>placed.push(args),requestAnimationFrame(fn){const id=++count;raf.set(id,fn);return id},cancelAnimationFrame(id){raf.delete(id)}};
 const runtime=vm.createContext(ctx);vm.runInContext(functions+';globalThis.api={dragMove,dragEnd,cancelDrag,disposeDrag};',runtime);
 const ev=(x,y,id=1)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch'});
 const frame=()=>{const next=[...raf.values()];raf.clear();next.forEach(f=>f())};
 return {api:ctx.api,game,ghost,ev,frame,stats:()=>({pending:raf.size,draw,paint,created,removed,placed,snaps})};
}
const f=fixture();
f.api.dragMove(f.ev(100,100));f.api.dragMove(f.ev(101,100));f.api.dragMove(f.ev(102,100));
assert.equal(f.stats().pending,1);assert.equal(f.stats().created,0);f.frame();
assert.equal(f.stats().created,1);assert.equal(f.stats().paint,1);assert.equal(f.stats().snaps,1);assert.equal(f.stats().draw,1);
const prev=f.ghost.style.transform;f.api.dragMove(f.ev(103,100));f.frame();assert.notEqual(f.ghost.style.transform,prev);assert.equal(f.stats().paint,1);assert.equal(f.stats().draw,1);
f.api.dragMove(f.ev(150,100));f.frame();assert.equal(f.stats().draw,2);assert.equal(f.stats().created,1);
f.api.dragMove(f.ev(170,100));assert.equal(f.stats().pending,1);f.api.dragEnd(f.ev(210,120));assert.equal(f.stats().pending,0);assert.equal(f.stats().removed,1);assert.equal(f.stats().placed.length,1);assert.equal(f.stats().placed[0][1][0],Math.round((210-20)/20));assert.equal(f.game.drag,null);assert.equal(f.stats().paint,1);
const g=fixture();g.api.dragMove(g.ev(100,100));g.api.cancelDrag(g.ev(100,100,2));assert.equal(g.stats().pending,1);g.api.cancelDrag(g.ev(100,100));g.frame();assert.equal(g.stats().created,0);assert.equal(g.stats().placed.length,0);
const h=fixture();h.api.dragMove(h.ev(100,100));h.frame();h.api.disposeDrag(h.game.drag);assert.equal(h.stats().removed,1);
console.log('PASS: latest sample per frame; one bitmap; continuous transform between cells; board redraw only on target change; release flush; cancellation; pointer ID guard; cleanup.');

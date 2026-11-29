import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as Game from '../src/core/game.js';
import { STAGES } from '../data/stages.js';

const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const functions=source.slice(source.indexOf('function disposeDrag('),source.indexOf('function attemptPlace('));
const stage=STAGES.find(s=>s.id==='mike-0');
function fixture({fromTray=false,placed=true}={}) {
  const save={boards:{},clears:{},settings:{lift:2,snap:2}};
  const game=Game.createGame(stage);
  Game.applySolution(game.pieces[0],stage,0);
  const points=stage.solution[0][1];
  const initial=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1]))];
  if(placed) Game.place(game,0,initial,save);
  Game.select(game,0);
  game.geom={cell:50,x0:0,y0:0,width:340,height:300};
  game.drag={id:1,index:0,start:[100,100],grab:[0,0],fromTray};
  const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
  let highlighted=new Set(),queued=new Map(),serial=0,placeCalls=[],removals=0,scrolls=0,draws=0;
  const node=(name,r)=>({getBoundingClientRect:()=>r,classList:{toggle:(c,on)=>on?highlighted.add(name):highlighted.delete(name)},querySelector:()=>({scrollIntoView(){scrolls++}}),scrollWidth:100,clientWidth:100});
  const els={'#board':node('board',rect(10,100,350,400)),'.traybar':node('bar',rect(10,435,350,485)),'#tray':node('tray',rect(10,510,350,580))};
  const ghost={style:{},setAttribute(){},remove(){},getContext(){return {setTransform(){}}}};
  const ctx=vm.createContext({game,stage,save,Game,$:s=>els[s],window:{devicePixelRatio:2},document:{createElement:()=>ghost,body:{append(){}}},local:(x,y)=>[x-10,y-100],drawPiece(){},usesPieceInk:()=>false,drawBoard(){draws++},attemptPlace:(...args)=>placeCalls.push(args),remove(){removals++;assert.equal(Game.removeSelected(game),true);Game.persistBoard(game,save)},requestAnimationFrame(fn){queued.set(++serial,fn);return serial},cancelAnimationFrame(id){queued.delete(id)}});
  vm.runInContext(functions+';globalThis.api={dragMove,dragEnd,cancelDrag,isReturnDrop};',ctx);
  const ev=(x,y,id=1)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch'});
  return {game,save,initial,api:ctx.api,ev,frame(){const f=[...queued.values()];queued.clear();f.forEach(fn=>fn())},stats:()=>({highlighted:[...highlighted],pending:queued.size,placeCalls,removals,scrolls,draws})};
}

test('placed piece returns from guide, selected preview, list or near side; undo and save work',()=>{
  for(const [x,y] of [[120,410],[30,460],[180,540],[4,580],[355,585]]){
    const f=fixture();f.api.dragMove(f.ev(x,y));f.frame();
    assert.equal(f.game.hover,null);assert.deepEqual(f.stats().highlighted,['tray','bar']);
    f.api.dragEnd(f.ev(x,y));assert.equal(f.game.pieces[0].at,null);assert.equal(f.game.selected,0);
    assert.equal(f.stats().removals,1);assert.equal(f.stats().placeCalls.length,0);assert.equal(f.stats().scrolls,1);assert.deepEqual(f.stats().highlighted,[]);
    assert.ok(Game.trayEntries(f.game).some(([i])=>i===0));
    const restored=Game.restorePieces(stage,f.game.mask,f.save.boards[stage.id]);assert.equal(restored[0].at,null);
    assert.equal(Game.undo(f.game),true);assert.deepEqual(f.game.pieces[0].at,f.initial);
  }
});

test('release in return zone before animation frame removes once, wrong pointer cannot return',()=>{
  const f=fixture();f.api.dragMove(f.ev(100,470));
  f.api.dragEnd(f.ev(100,470,2));assert.equal(f.stats().removals,0);
  f.api.dragEnd(f.ev(100,470));f.frame();assert.equal(f.stats().removals,1);assert.equal(f.stats().pending,0);assert.equal(f.game.drag,null);
});

test('return hover clears when reentering board or cancelling; normal placement remains',()=>{
  const f=fixture();f.api.dragMove(f.ev(120,540));f.frame();
  f.api.dragMove(f.ev(120,350));f.frame();assert.deepEqual(f.stats().highlighted,[]);assert.ok(f.game.hover);
  f.api.dragEnd(f.ev(120,350));assert.equal(f.stats().placeCalls.length,1);assert.equal(f.stats().removals,0);
  const g=fixture();g.api.dragMove(g.ev(120,540));g.frame();g.api.cancelDrag(g.ev(120,540));assert.deepEqual(g.stats().highlighted,[]);assert.deepEqual(g.game.pieces[0].at,g.initial);
});

test('taps, unused tray pieces and drops far beyond the tray do not remove a piece',()=>{
  const f=fixture();f.api.dragEnd(f.ev(100,100));assert.equal(f.stats().removals,0);
  const g=fixture({fromTray:true,placed:false});assert.equal(g.api.isReturnDrop(g.game.drag,g.ev(100,540)),false);
  g.api.dragMove(g.ev(100,300));g.frame();g.api.dragEnd(g.ev(100,300));assert.equal(g.stats().placeCalls.length,1);assert.equal(g.stats().removals,0);
  const h=fixture();assert.equal(h.api.isReturnDrop(h.game.drag,h.ev(100,610)),false);assert.equal(h.api.isReturnDrop(h.game.drag,h.ev(390,540)),false);
});

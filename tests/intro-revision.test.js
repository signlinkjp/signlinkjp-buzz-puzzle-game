import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGES} from '../data/stages.js';
import {LEGACY_INTRO} from '../data/legacy-intro.js';
import * as Game from '../src/core/game.js';
const current=STAGES.find(s=>s.id==='mike-0');
const fresh=()=>({clears:{},boards:{},stats:{clears:0},records:{},solutions:{}});
function place(g,s,i){const pts=g.stage.solution[i][1];Game.applySolution(g.pieces[i],g.stage,i);return Game.place(g,i,[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))],s);}
test('old first stage resumes exactly, then new revision appears after clearing',()=>{
 const save=fresh(), old=Game.createGame(LEGACY_INTRO);assert.ok(place(old,save,0).ok);assert.ok(Array.isArray(save.boards[current.id]));
 const st=Game.stageForSavedBoard(current,save.boards[current.id]);assert.equal(st,LEGACY_INTRO);const resumed=Game.createGame(st);resumed.pieces=Game.restorePieces(st,resumed.mask,save.boards[st.id]);assert.deepEqual(resumed.pieces,old.pieces);
 for(let i=1;i<4;i++)assert.ok(place(resumed,save,i).ok);assert.ok(resumed.done);assert.equal(save.stats.clears,1);assert.ok(save.clears[current.id]);assert.equal(Game.stageForSavedBoard(current,save.boards[current.id]),current);
});
test('revised four-piece board has a versioned save and correctly restores',()=>{
 const save=fresh(),g=Game.createGame(current);assert.equal(current.revision,1);assert.equal(g.pieces.length,4);assert.ok(place(g,save,0).ok);assert.equal(save.boards[current.id].revision,1);assert.equal(Game.stageForSavedBoard(current,save.boards[current.id]),current);assert.deepEqual(Game.restorePieces(current,g.mask,save.boards[current.id]),g.pieces);for(let i=1;i<4;i++)assert.ok(place(g,save,i).ok);assert.ok(g.done);assert.equal(save.stats.clears,1);
});
test('revised sprite has exact per-cell scale and no visible art outside the playable mask',()=>{
 const mask=Game.buildMask(current);assert.equal(current.image.length,current.h*8);assert.equal(current.image[0].length,current.w*8);for(let y=0;y<current.image.length;y++)for(let x=0;x<current.image[0].length;x++)if(current.image[y][x]!=='.')assert.ok(mask.has(`${Math.floor(x/8)},${Math.floor(y/8)}`));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGES} from '../data/stages.js';
import {LEGACY_SITTING} from '../data/legacy-sitting.js';
import * as Game from '../src/core/game.js';
import {isFreeSpecies} from '../data/catalog-rules.js';
const fresh=()=>({clears:{},boards:{},stats:{clears:0},records:{},solutions:{}});
function place(g,s,i){const pts=g.stage.solution[i][1];Game.applySolution(g.pieces[i],g.stage,i);return Game.place(g,i,[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))],s);}
test('all 14 original sitting stages retain 4–6 pieces and exact sprite alignment',()=>{
 const stages=STAGES.filter(s=>s.species&&!s.expansion&&!s.big&&!s.catBoard&&s.pose===0);assert.equal(stages.length,14);
 for(const s of stages){assert.equal(s.revision,1,s.id);assert.ok(s.solution.length>=4&&s.solution.length<=6);const mask=Game.buildMask(s);assert.equal(s.image.length,s.h*8);for(let y=0;y<s.image.length;y++){assert.equal(s.image[y].length,s.w*8);for(let x=0;x<s.image[y].length;x++)if(s.image[y][x]!=='.')assert.ok(mask.has(`${Math.floor(x/8)},${Math.floor(y/8)}`),s.id);}}
});
test('13 old boards and their new revisions independently resume and clear',()=>{
 assert.equal(Object.keys(LEGACY_SITTING).length,13);
 for(const [id,old] of Object.entries(LEGACY_SITTING)){const cur=STAGES.find(s=>s.id===id);assert.equal(cur.solution.length,old.solution.length);assert.equal(cur.pro, !isFreeSpecies(cur.species));
 for(const s of [old,cur]){const save=fresh(),g=Game.createGame(s);assert.ok(place(g,save,0).ok,id);const chosen=Game.stageForSavedBoard(cur,save.boards[id]);assert.equal(chosen,s,id);const restored=Game.createGame(chosen);restored.pieces=Game.restorePieces(chosen,restored.mask,save.boards[id]);assert.deepEqual(restored.pieces,g.pieces,id);for(let i=1;i<s.solution.length;i++)assert.ok(place(restored,save,i).ok,id);assert.ok(restored.done,id);assert.equal(save.stats.clears,1);assert.equal(Game.stageForSavedBoard(cur,save.boards[id]),cur);}}
});

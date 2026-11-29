import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ALL_STAGES} from '../data/stages.js';
import {LEGACY_BECKON} from '../data/legacy-beckon.js';
import * as Game from '../src/core/game.js';
const base=JSON.parse(readFileSync(new URL('../docs/phase9-geometry-baseline.json',import.meta.url),'utf8'));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const geo=s=>({...s,pro:undefined,palette:undefined,imagePalette:undefined,image:undefined,pixels:s.pixels.map(p=>p.slice(0,2))});
test('five breed art changes preserve every board geometry and all unrelated generated boards',()=>{
 const original=ALL_STAGES.filter(s=>!s.expansion).map(s=>s.id===LEGACY_BECKON.id?LEGACY_BECKON:s);assert.equal(hash(original.map(geo)),base.geometry);
 assert.equal(hash(original.filter(s=>!base.ids.includes(s.id))),base.unchanged);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../data/expanded-stages.js',import.meta.url))).digest('hex'),base.expanded);
 for(const old of base.phase8Stages){const s=ALL_STAGES.find(s=>s.id===old.id);assert.notDeepEqual(s.image,old.image);assert.deepEqual(geo(s),geo(old));assert.equal(s.image.length,s.h*8);for(const row of s.image){assert.equal(row.length,s.w*8);for(const ch of row)assert.ok(ch==='.'||s.imagePalette[parseInt(ch,36)]);}for(const [x,y,ink] of s.pixels){assert.equal(ink.length,16);for(const ch of ink)assert.ok(s.palette[parseInt(ch,36)]);for(let v=0;v<4;v++)for(let u=0;u<4;u++){const ch=s.image[y*8+v*2+1][x*8+u*2+1];assert.equal(ink[v*4+u],ch==='.'?'b':ch);}}}
});
test('each Phase8 in-progress save restores with Phase9 artwork and can clear',()=>{
 for(const old of base.phase8Stages){const s=ALL_STAGES.find(s=>s.id===old.id);const save={clears:{},boards:{},stats:{clears:0},records:{},solutions:{}};const g=Game.createGame(old);const place=(game,i)=>{const p=game.stage.solution[i][1];Game.applySolution(game.pieces[i],game.stage,i);return Game.place(game,i,[Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1]))],save);};assert.ok(place(g,0).ok);assert.equal(Game.stageForSavedBoard(s,save.boards[s.id]),s);const resumed=Game.createGame(s);resumed.pieces=Game.restorePieces(s,resumed.mask,save.boards[s.id]);assert.deepEqual(resumed.pieces.map(({cells,at})=>({cells,at})),g.pieces.map(({cells,at})=>({cells,at})));for(let i=1;i<resumed.pieces.length;i++)assert.ok(place(resumed,i).ok);assert.ok(resumed.done);assert.equal(save.stats.clears,1);}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SPECIES} from '../data/species.js';
import {STAGES} from '../data/stages.js';
import {LEGACY_BECKON} from '../data/legacy-beckon.js';
import {iconSVG} from '../src/render/breed-icons.js';
import * as Game from '../src/core/game.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('all catalogue species support ten distinct offline pose illustrations',()=>{
 for(const sp of SPECIES){const art=new Set();for(let pose=0;pose<10;pose++){const svg=iconSVG(sp.id,false,pose);assert.ok(svg,sp.id);assert.doesNotMatch(svg,/undefined|NaN|<image|<script|href=/);assert.ok(svg.length<16000);art.add(svg);}assert.equal(art.size,10,sp.id);}
 const s=read('src/main.js');assert.match(s,/drawBreedIcon\(canvas, id, \{ padding: 4, pose, fallback: st \}\)/);
});
test('all routed screens share scroll viewport and iOS scrolling is enabled',()=>{
 for(const p of ['capacitor.config.json','ios/App/App/capacitor.config.json']) assert.equal(JSON.parse(read(p)).ios.scrollEnabled,true);
 const css=read('styles.css');assert.match(css,/body > main\s*\{[^}]*overflow-y: auto[^}]*touch-action: pan-y/);assert.match(css,/\.board-wrap canvas\s*\{[^}]*touch-action: none/);assert.match(css,/dialog \{ max-height: calc\(100dvh[^}]*overflow-y: auto/);
});
test('beckon new silhouette retains six pieces, old in-progress saves, full clear',()=>{
 const current=STAGES.find(s=>s.id==='mike-8');assert.equal(current.revision,1);assert.equal(current.solution.length,6);assert.equal(current.pro,LEGACY_BECKON.pro);assert.notDeepEqual(current.pixels,LEGACY_BECKON.pixels);
 for(const stage of [LEGACY_BECKON,current]){const save={clears:{},boards:{},stats:{clears:0},records:{},solutions:{}};const g=Game.createGame(stage);const place=(game,i)=>{const pts=game.stage.solution[i][1];Game.applySolution(game.pieces[i],game.stage,i);return Game.place(game,i,[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))],save);};assert.ok(place(g,0).ok);const chosen=Game.stageForSavedBoard(current,save.boards[stage.id]);assert.equal(chosen,stage);const restored=Game.createGame(chosen);restored.pieces=Game.restorePieces(chosen,restored.mask,save.boards[stage.id]);assert.deepEqual(restored.pieces,g.pieces);for(let i=1;i<6;i++)assert.ok(place(restored,i).ok);assert.ok(restored.done);assert.equal(save.stats.clears,1);}
 const mask=Game.buildMask(current);for(let y=0;y<current.image.length;y++)for(let x=0;x<current.image[y].length;x++)if(current.image[y][x]!=='.')assert.ok(mask.has(`${Math.floor(x/8)},${Math.floor(y/8)}`));
});

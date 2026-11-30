import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { drawBoard } from '../src/render/art.js';
import { portraitFor } from '../data/portraits.js';
import { breedStages } from '../src/core/progress.js';
import { portraitURL } from '../src/render/portraits.js';

test('settings has its own scrollable viewport and restores scroll on settings redraw', async () => {
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  const js = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const rule = css.match(/body\.settings-page main\s*\{([^}]+)\}/)[1];
  for (const expected of [/min-height:\s*0/, /overflow-y:\s*auto/, /touch-action:\s*pan-y/, /padding-bottom:.*safe-area-inset-bottom/]) assert.match(rule,expected);
  assert.match(js,/classList\.toggle\('settings-page', next === 'settings'\)/);
  assert.match(js,/next === 'settings' && page === 'settings' \? app\.scrollTop : 0/);
  // Build 6 keeps the scroll of every screen that re-renders with the same argument,
  // and falls back to the settings scroll (0 elsewhere) for a fresh screen.
  assert.match(js,/const scrollTop = next === page && arg === pageArg && next !== 'game' \? app\.scrollTop : settingsScroll/);
  assert.match(js,/app\.scrollTop = scrollTop;/);
});
test('species introduction opens with the real photo, preserves the compact image, and never grants an unlock', async () => {
  const mike = breedStages('mike').find(s => s.pose === 0);
  const p = portraitFor(mike);
  assert.ok(p);
  const bytes = await readFile(new URL(portraitURL(p,true)));
  assert.ok(bytes.length < 20000);
  const src = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const screen = src.slice(src.indexOf('function renderPlayCat('),src.indexOf('function startStage('));
  assert.match(screen,/catPhoto\(canvas, species,/);
  assert.match(screen,/portraitButton\(catPhotoStage\(species\)/);
  assert.doesNotMatch(screen,/drawBreedIcon\(/);
  assert.doesNotMatch(screen,/attachPortrait\(/);
  assert.doesNotMatch(screen,/save\.clears\[[^\]]+\]\s*=/);
});
test('placed-piece perimeter has a high contrast two-pass stroke, no internal seam, and fades at completion', () => {
  globalThis.window = { devicePixelRatio: 1 };
  const strokes=[]; let path=[];
  const ctx={globalAlpha:1, setTransform(){},clearRect(){},fillRect(){},strokeRect(){},beginPath(){path=[];},moveTo(x,y){path.push(['M',x,y]);},lineTo(x,y){path.push(['L',x,y]);},stroke(){strokes.push({color:this.strokeStyle,width:this.lineWidth,alpha:this.globalAlpha,path:[...path]});}};
  const canvas={width:200,height:200,getContext:()=>ctx,getBoundingClientRect:()=>({width:200,height:200})};
  const stage={id:'seam',difficulty:0,w:2,h:1,pixels:[[0,0,'0000000000000000'],[1,0,'1111111111111111']],palette:['#fff','#111']};
  const game={stage,mode:'play',zoom:1,pan:[0,0],pieces:[{cells:[[0,0],[1,0]],at:[0,0]}],selected:-1};
  drawBoard(canvas,game);
  assert.equal(strokes.length,2);
  assert.equal(strokes[0].color,'rgba(255,250,236,.95)');
  assert.equal(strokes[1].color,'rgba(65,43,49,.92)');
  assert.ok(strokes[0].width>strokes[1].width && strokes[1].width>=1.4);
  assert.equal(strokes[1].path.length,12); // six outer edges, never the internal dividing line
  strokes.length=0; drawBoard(canvas,{...game,selected:0});assert.equal(strokes[1].color,'#6943cf');
  strokes.length=0; drawBoard(canvas,{...game,done:true,completing:.5});assert.ok(strokes.every(s=>s.alpha===.5));
  strokes.length=0; drawBoard(canvas,{...game,done:true});assert.ok(strokes.every(s=>s.alpha===0));
  delete globalThis.window;
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CAT_STAGES, STAGES } from '../src/core/progress.js';
import { SPECIES } from '../data/species.js';
import { PORTRAITS, portraitFor, earnedPortraits } from '../data/portraits.js';
import { portraitText, portraitURL } from '../src/render/portraits.js';
const stage = STAGES.find(s => s.id === 'mike-0');
test('one portrait per species, registered on its sit stage and never on pure puzzles', () => {
  assert.equal(CAT_STAGES.length, 650); assert.equal(STAGES.length, 665);
  assert.equal(Object.keys(PORTRAITS).length, 130);
  assert.equal(SPECIES.length, 130);
  const files = new Set();
  for (const sp of SPECIES) {
    const sit = CAT_STAGES.find(x => x.id === `${sp.id}-0`);
    assert.ok(sit, sp.id);
    assert.equal(sit.pose, 0, sp.id);
    const p = PORTRAITS[`${sp.id}-0`];
    assert.ok(p, sp.id);
    assert.equal(p.species, sp.id);
    assert.equal(p.pose, 0);
    assert.equal(portraitFor(sit), p);
    assert.equal(p.source, 'AI-generated');
    for (const file of [p.image, p.thumb]) {
      assert.ok(!files.has(file)); files.add(file);
      const b = readFileSync(new URL('../assets/portraits/' + file, import.meta.url));
      assert.equal(b.subarray(0,4).toString(), 'RIFF');
      assert.equal(b.subarray(8,12).toString(), 'WEBP');
    }
  }
  assert.deepEqual(readdirSync(new URL('../assets/portraits/', import.meta.url)).sort(), [...files].sort());
  assert.equal(portraitFor({...stage, pose: 1}), null);
  assert.equal(portraitFor({...stage, species: 'other'}), null);
  assert.equal(portraitFor({...stage, catBoard: true}), null);
  assert.equal(portraitFor({id:'toString'}), null);
  for (const s of STAGES.filter(s=>!CAT_STAGES.includes(s))) assert.equal(portraitFor(s),null);
  // only the sit pose of each cat carries a photo; every other pose is null
  for (const s of CAT_STAGES) assert.equal(Boolean(portraitFor(s)), s.pose === 0, s.id);
});
test('only earned exact stage images appear in the gallery, including on old saves', () => {
  assert.deepEqual(earnedPortraits(CAT_STAGES,{clears:{},pro:true}), []);
  assert.deepEqual(earnedPortraits(CAT_STAGES,{clears:{'mike-2':{moves:8}}}), []);
  assert.deepEqual(earnedPortraits(CAT_STAGES,{clears:{'mike-1':{moves:8}}}), []);
  assert.deepEqual(earnedPortraits(CAT_STAGES,{clears:{'mike-0':{moves:4}}}).map(s=>s.id), ['mike-0']);
  assert.deepEqual(earnedPortraits(CAT_STAGES,{}), []);
});
test('portrait text is available in all 12 languages; local URLs resolve for native and web', () => {
  for(let i=0;i<12;i++) assert.equal(portraitText(i).length,5);
  const p=portraitFor(stage);
  assert.ok(portraitURL(p).endsWith('/assets/portraits/mike-0.webp'));
  assert.ok(portraitURL(p,true).endsWith('/assets/portraits/mike-0-thumb.webp'));
});

test('photo load reveals exact asset, error leaves pixel fallback; missing stage stays unchanged', async () => {
  const { attachPortrait } = await import('../src/render/portraits.js');
  class Node {
    constructor(tag){this.tag=tag;this.children=[];this.events={};this.attrs={};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)};this.isConnected=true;}
    append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
    replaceWith(n){const parent=this.parent;parent.children[parent.children.indexOf(this)]=n;n.parent=parent;this.parent=null;}
    addEventListener(type,fn){this.events[type]=fn;}
    setAttribute(k,v){this.attrs[k]=v;}
    remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
  }
  const oldDoc=globalThis.document, oldRaf=globalThis.requestAnimationFrame;
  globalThis.document={createElement:tag=>new Node(tag)};
  globalThis.requestAnimationFrame=()=>1;
  try {
    const host=new Node('div'), canvas=new Node('canvas');host.append(canvas);
    assert.equal(attachPortrait(canvas, stage),true);
    const frame=host.children[0],img=frame.children[1];
    assert.equal(frame.children[0],canvas);assert.ok(!frame.classes.has('ready'));
    assert.ok(img.src.endsWith('/mike-0.webp'));
    img.events.load();assert.ok(frame.classes.has('ready'));
    img.events.error();assert.ok(!frame.classes.has('ready'));assert.deepEqual(frame.children,[canvas]);
    const other=new Node('canvas');host.append(other);
    assert.equal(attachPortrait(other,STAGES.find(s=>s.id==='mike-2')),false);
    assert.equal(host.children[1],other);
  } finally { globalThis.document=oldDoc;globalThis.requestAnimationFrame=oldRaf; }
});

test('the portrait inventory documents one implemented photo per cat', () => {
  const inventory = JSON.parse(readFileSync(new URL('../docs/portrait-inventory.json',import.meta.url)));
  assert.equal(inventory.length,650);
  assert.deepEqual(inventory.filter(x=>x.status==='implemented').map(x=>x.stage).sort(),Object.keys(PORTRAITS).sort());
  assert.deepEqual(inventory.filter(x=>x.status==='implemented').map(x=>x.pose).sort((a,b)=>a-b), Array(130).fill(0));
});

test('the encyclopedia shows every species photo before a stage is cleared', async () => {
  const { attachSpeciesPhoto, speciesPhotoURL } = await import('../src/render/portraits.js');
  for (const sp of SPECIES) assert.ok(speciesPhotoURL(sp.id, true).endsWith(`/${sp.id}-0-thumb.webp`), sp.id);
  assert.equal(speciesPhotoURL('missing', true), null);
  class Node {
    constructor(tag){this.tag=tag;this.children=[];this.events={};this.attrs={};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)};this.isConnected=true;}
    append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
    replaceWith(n){const parent=this.parent;parent.children[parent.children.indexOf(this)]=n;n.parent=parent;this.parent=null;}
    addEventListener(type,fn){this.events[type]=fn;}
    setAttribute(k,v){this.attrs[k]=v;}
    remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
  }
  const oldDoc=globalThis.document;
  globalThis.document={createElement:tag=>new Node(tag)};
  try {
    const host=new Node('div'), canvas=new Node('canvas');host.append(canvas);
    assert.equal(attachSpeciesPhoto(canvas,'mike'),true);
    const frame=host.children[0], img=frame.children[1];
    assert.equal(frame.children[0],canvas);
    assert.ok(img.src.endsWith('/mike-0-thumb.webp'));
    let failed=false;
    const other=new Node('canvas');host.append(other);
    assert.equal(attachSpeciesPhoto(other,'missing',{onError:()=>{failed=true;}}),false);
    assert.equal(host.children[1],other);assert.equal(failed,false);
  } finally { globalThis.document=oldDoc; }
});

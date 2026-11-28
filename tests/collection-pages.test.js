import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionPage, GALLERY_PAGE_SIZE } from '../src/core/collection-pages.js';
test('large portrait collections are paged without loss or duplication', () => {
 const items = Array.from({length:720}, (_,i)=>`cat-${i}`);
 const first = collectionPage(items);
 assert.equal(first.items.length,GALLERY_PAGE_SIZE);
 assert.equal(first.pages,30);
 assert.deepEqual(Array.from({length:first.pages},(_,i)=>collectionPage(items,i).items).flat(),items);
 assert.equal(collectionPage(items,-3).page,0);
 assert.equal(collectionPage(items,999).page,29);
 assert.deepEqual(collectionPage([],9),{page:0,pages:1,items:[]});
 assert.equal(collectionPage(items.slice(0,25),1).items.length,1);
});

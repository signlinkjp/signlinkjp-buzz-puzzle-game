import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BREEDS } from '../data/breeds.js';
import { FREE_SPECIES } from '../data/catalog-rules.js';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const section = (start, end) => source.slice(source.indexOf('function ' + start), source.indexOf('function ' + end));

test('no screen hides a cat name behind "？？？" (Build 9)', () => {
  assert.doesNotMatch(source, /？？？/);
});

test('the book list and the book detail always print the species name', () => {
  const list = section('renderBook(arg)', 'renderBookCat(species)');
  assert.match(list, /item\.append\(canvas, el\('strong', \{\}, speciesName\(sp\)\)\)/);
  assert.match(list, /label: speciesName\(sp\)/);
  const detail = section('renderBookCat(species)', 'renderCollection()');
  assert.match(detail, /header\(speciesName\(sp\), 'book', t\('catBook'\)\)/);
  assert.match(detail, /sheet\.append\(el\('h2', \{\}, speciesName\(sp\)\)\)/);
});

test('an unfound free cat points at its puzzle, only a PRO-only cat at Premium', () => {
  const detail = section('renderBookCat(species)', 'renderCollection()');
  const start = detail.indexOf('if (breed && !breed.free)');
  assert.ok(start > 0, 'the tier branch exists');
  const proBlock = detail.slice(start, detail.indexOf('} else {', start));
  assert.match(proBlock, /t\('proUnlockNote'\)/);
  assert.match(proBlock, /t\('seePro'\)/);
  const freeBlock = detail.slice(detail.indexOf('} else {', start));
  assert.match(freeBlock, /t\('freeUnlockNote'\)/);
  assert.match(freeBlock, /t\('playThisCat'\)/);
  assert.doesNotMatch(freeBlock, /proUnlockNote/);
});

test('the twenty free cats are exactly the breeds flagged free', () => {
  const free = BREEDS.filter((b) => b.free).map((b) => b.species);
  assert.equal(free.length, 20);
  assert.deepEqual([...free].sort(), [...FREE_SPECIES].sort());
});

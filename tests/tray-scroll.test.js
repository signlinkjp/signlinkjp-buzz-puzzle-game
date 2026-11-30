import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the expanded piece tray is a vertical scroller on iOS WebKit', () => {
  const rule = css.match(/\.tray\.expanded\s*\{([^}]+)\}/)[1];
  assert.match(rule, /max-height:/);
  assert.match(rule, /overflow-y:\s*auto/);
  assert.match(rule, /overflow-x:\s*hidden/);
  assert.match(rule, /-webkit-overflow-scrolling:\s*touch/);
  assert.match(rule, /overscroll-behavior:\s*contain/);
  // Grid rows must be able to exceed the box, otherwise nothing scrolls.
  assert.match(rule, /display:\s*grid/);
});

test('a vertical swipe inside the expanded tray scrolls it, and leaving it starts the piece drag', () => {
  assert.match(main, /classList\?\.contains\?\.\('expanded'\)\) && tray\.scrollHeight > tray\.clientHeight/);
  assert.match(main, /drag\.scrolling !== 'y'/);
  assert.match(main, /tray\.scrollTop = drag\.startScrollTop - dy/);
  assert.match(main, /const insideTray = Boolean\(rect\) && event\.clientY >= rect\.top - 6 && event\.clientY <= rect\.bottom \+ 6/);
  assert.match(main, /if \(drag\.scrolling === 'y' && !insideTray\) drag\.scrolling = false/);
  // The horizontal (collapsed) tray scroll from Build 6 still works.
  assert.match(main, /tray\.scrollWidth > tray\.clientWidth/);
  assert.match(main, /tray\.scrollLeft = drag\.startScroll - dx/);
});

test('the tray remembers its scroll offset when it re-renders', () => {
  assert.match(main, /const scroll = tray\.scrollLeft;/);
  assert.match(main, /const scrollTop = tray\.scrollTop;/);
  assert.match(main, /tray\.scrollLeft = scroll;/);
  assert.match(main, /tray\.scrollTop = scrollTop;/);
});

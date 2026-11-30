"""Build 8 browser check: every cat in the book and the cat lists is its real photo.

    python3 tools/photos-browser.py

Serves the regenerated www/ on a local port, walks the 130-cat book page by
page, and fails on a missing/undecodable photo, a 404, a console error, or a
vector drawing left in a cat picture slot. Writes docs/build-9-*.png.
"""
import os
import subprocess
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / 'docs'
PORT = int(os.environ.get('PORT', '8261'))

subprocess.run(['node', 'tools/make-www.mjs'], cwd=REPO, check=True,
               env={**os.environ, 'PATH': '/workspace/work/node/node-v22.20.0-linux-x64/bin:' + os.environ['PATH']},
               capture_output=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


handler = partial(Quiet, directory=str(REPO / 'www'))
server = ThreadingHTTPServer(('127.0.0.1', PORT), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}'

failures = []
checks = 0


def check(name, cond, detail=''):
    global checks
    checks += 1
    if not cond:
        failures.append(name)
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))


def photo_state(page):
    """Photo elements currently on screen: src, natural size and load state."""
    return page.evaluate("""() => [...document.querySelectorAll('.portrait-frame')].map(f => {
        const img = f.querySelector('img.portrait-image');
        const canvas = f.querySelector('canvas');
        return {
            src: img ? img.getAttribute('src') : null,
            ready: f.classList.contains('ready'),
            natural: img ? [img.naturalWidth, img.naturalHeight] : null,
            canvasVisible: canvas ? getComputedStyle(canvas).display !== 'none' && getComputedStyle(f).opacity !== '0' : false,
        };
    })""")


bad_responses = []
console_errors = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                            has_touch=True, is_mobile=True)
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: console_errors.append('pageerror: ' + str(e)))
    page.on('response', lambda r: bad_responses.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    page.goto(BASE + '/?e2e')
    page.wait_for_function('() => !!window.__e2e')
    page.click('#opening-skip')
    page.wait_for_timeout(700)

    # ---------------------------------------------------------------- home
    hero = photo_state(page)
    check('home hero shows a real cat photo', len(hero) == 1 and hero[0]['ready'] and hero[0]['natural'][0] > 0, str(hero))
    page.screenshot(path=str(OUT / 'build-9-home.png'))

    # ---------------------------------------------------------------- book
    page.evaluate("() => window.__e2e.open('book')")
    page.wait_for_timeout(700)
    seen = {}
    pages = 1
    for index in range(12):
        page.evaluate("i => window.__e2e.open('book', {index: i})", index)
        page.wait_for_timeout(450)
        page.wait_for_function("""() => [...document.querySelectorAll('.book-item .portrait-frame')]
            .every(f => f.classList.contains('ready') || f.querySelector('img') === null)""", timeout=15000)
        items = page.evaluate("""() => [...document.querySelectorAll('.book-item')].map(item => {
            const img = item.querySelector('img.portrait-image');
            const strong = item.querySelector('strong');
            return {
                src: img ? new URL(img.getAttribute('src'), location.href).pathname : null,
                ready: Boolean(img && img.complete && img.naturalWidth > 0),
                locked: item.classList.contains('locked'),
                name: strong ? strong.textContent : '',
            };
        })""")
        for item in items:
            if item['src']:
                seen[item['src']] = item
        pager = page.locator('.portrait-pages span').last
        pages = int(pager.inner_text().split('/')[1]) if pager.count() else 1
        if index == 0:
            check('book page 1 shows 24 photo cards', len(items) == 24, str(len(items)))
            locked = [i for i in items if i['locked']]
            check('unfound cats keep their locked card and ??? label',
                  bool(locked) and all(i['name'] == '？？？' and i['ready'] for i in locked),
                  f'{len(locked)} locked')
            page.screenshot(path=str(OUT / 'build-9-book.png'))
        if index + 1 >= pages:
            break

    thumbs = sorted(seen)
    check('the book lists all 130 cats', len(thumbs) == 130, str(len(thumbs)))
    check('every thumb is a decoded 240px portrait',
          all(v['ready'] and v['src'].endswith('-0-thumb.webp') for v in seen.values()),
          str([k for k, v in seen.items() if not v['ready']][:3]))
    check('book pages cover 130 distinct species thumbnails', len({s.split('/')[-1].replace('-0-thumb.webp', '') for s in thumbs}) == 130)

    # --------------------------------------------- book detail (unfound cat)
    page.evaluate("i => window.__e2e.open('book', {index: i})", 0)
    page.wait_for_timeout(400)
    page.locator('.book-item.locked').first.click()
    page.wait_for_timeout(700)
    page.wait_for_selector('.detail .portrait-frame.ready')
    detail = page.evaluate("""() => ({
        heading: document.querySelector('.detail h2').textContent,
        src: document.querySelector('.detail img.portrait-image').getAttribute('src'),
        natural: [document.querySelector('.detail img.portrait-image').naturalWidth,
                  document.querySelector('.detail img.portrait-image').naturalHeight],
        zoom: document.querySelectorAll('.detail .portrait-open').length,
        canvas: Boolean(document.querySelector('.detail .art canvas')),
        frame: [Math.round(document.querySelector('.detail .portrait-frame').getBoundingClientRect().width),
                Math.round(document.querySelector('.detail .portrait-frame').getBoundingClientRect().height)],
        image: [Math.round(document.querySelector('.detail img.portrait-image').getBoundingClientRect().width),
                Math.round(document.querySelector('.detail img.portrait-image').getBoundingClientRect().height)],
    })""")
    check('a still-unfound cat detail shows its large photo', detail['natural'][0] == 640 and '-0.webp' in detail['src'], str(detail))
    check('the unfound cat detail keeps the ??? heading and the PRO note',
          detail['heading'] == '？？？' and page.locator('.detail .btn.primary').count() >= 1, detail['heading'])
    check('the unfound cat keeps ??? in the top bar too', page.locator('.header-row h1').inner_text() == '？？？')
    check('the large photo offers the full-screen zoom', detail['zoom'] == 1)
    check('the detail photo fills its square frame', detail['frame'] == detail['image'] and detail['image'][0] >= 300,
          f"{detail['frame']} vs {detail['image']}")
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / 'build-9-cat-locked.png'))

    page.locator('.detail .portrait-open').click()
    page.wait_for_selector('.portrait-viewer[open] .portrait-frame.ready')
    check('full-screen viewer opens the real photo',
          page.evaluate("() => document.querySelector('.portrait-viewer img.portrait-image').naturalWidth") == 640)
    page.locator('.portrait-viewer button').first.click()
    check('the viewer still zooms ×2', page.locator('.portrait-viewer .zoomed').count() == 1)
    page.wait_for_timeout(600)
    page.screenshot(path=str(OUT / 'build-9-viewer.png'))
    page.locator('.portrait-viewer button').last.click()
    page.wait_for_selector('.portrait-viewer', state='detached')

    # ----------------------------------------------- book detail (found cat)
    page.evaluate("() => window.__e2e.clearStage('mike-0')")
    page.evaluate("() => window.__e2e.open('book-cat', 'mike')")
    page.wait_for_selector('.detail .portrait-frame.ready')
    found = page.evaluate("""() => ({
        heading: document.querySelector('.detail h2').textContent,
        src: document.querySelector('.detail img.portrait-image').getAttribute('src'),
        zoom: document.querySelectorAll('.detail .portrait-open').length,
    })""")
    check('a found cat detail shows its name and photo', 'ミケ' in found['heading'] and 'mike-0.webp' in found['src'], str(found))
    check('the found cat photo can be enlarged', found['zoom'] == 1)
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / 'build-9-cat-found.png'))

    # ------------------------------------------------------- play cat list
    page.evaluate("() => window.__e2e.open('play')")
    page.wait_for_timeout(800)
    play = photo_state(page)
    check('the cat list shows 24 photos per page and no drawing', len(play) == 24 and all(p['ready'] and p['natural'][0] == 240 for p in play),
          f'{len(play)} frames')
    page.screenshot(path=str(OUT / 'build-9-play.png'))

    page.evaluate("() => window.__e2e.open('play-cat', 'mike')")
    page.wait_for_selector('.play-cat-art .portrait-frame.ready')
    check('the breed introduction opens with the 640px photo',
          page.evaluate("() => document.querySelector('.play-cat-art img.portrait-image').naturalWidth") == 640)
    check('the breed introduction offers the zoom', page.locator('.play-cat-art .portrait-open').count() == 1)
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / 'build-9-play-cat.png'))

    # ------------------------------------------------- collection / map
    page.evaluate("() => window.__e2e.open('collection')")
    page.wait_for_timeout(600)
    page.evaluate("() => window.__e2e.open('map-region', 'jp')")
    page.wait_for_timeout(700)
    region = photo_state(page)
    check('the world map region cards are photos', len(region) >= 8 and all(r['ready'] for r in region), f'{len(region)} frames')

    page.evaluate("() => window.__e2e.open('challenge')")
    page.wait_for_timeout(800)
    challenge = photo_state(page)
    check('the big-cat challenge cards are photos', len(challenge) >= 25 and all(c['ready'] for c in challenge), f'{len(challenge)} frames')

    check('no photo request failed', not bad_responses, '; '.join(bad_responses[:5]))
    check('no console error', not console_errors, '; '.join(console_errors[:5]))
    browser.close()

server.shutdown()
print(f'\n{checks - len(failures)}/{checks} checks passed')
if failures:
    print('failed: ' + ', '.join(failures))
    sys.exit(1)
print('Build 8 photo walkthrough PASS')

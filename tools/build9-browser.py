"""Build 9 browser check: the book names every cat, "あそぶ" picks with icons.

    python3 tools/build9-browser.py

Serves the regenerated www/ on a local port and walks the app with a real
Chromium: the 130-cat book page by page, an unfound free cat and an unfound
PRO-only cat in the detail, the found-cat detail, and the "choose a cat" list.
Fails on a "？？？" left on screen, a missing/undecodable photo, a painted
vector icon where a photo belongs, a Premium note on a free cat, a 404, or a
console error. Writes docs/build-10-*.png.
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
PORT = int(os.environ.get('PORT', '8262'))

# This sandbox ships Chromium's shared libraries outside the default search
# path, so hand them to the browser process before it starts.
lib_dirs = sorted(str(p) for p in Path('/workspace/tmplibs').glob('*/usr/lib/x86_64-linux-gnu'))
if lib_dirs:
    os.environ['LD_LIBRARY_PATH'] = ':'.join(lib_dirs + [os.environ.get('LD_LIBRARY_PATH', '')]).strip(':')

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


CANVAS_INK = """() => [...document.querySelectorAll('.grid.two .card canvas')].map(c => {
    const ctx = c.getContext('2d');
    if (!c.width || !c.height) return 0;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) ink += 1;
    return ink;
})"""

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

    # ---------------------------------------------------------------- book
    page.evaluate("() => window.__e2e.open('book')")
    page.wait_for_timeout(600)
    cards = {}
    pages = 1
    for index in range(12):
        page.evaluate("i => window.__e2e.open('book', {index: i})", index)
        page.wait_for_timeout(350)
        page.wait_for_function("""() => [...document.querySelectorAll('.book-item .portrait-frame')]
            .every(f => f.classList.contains('ready') || f.querySelector('img') === null)""", timeout=15000)
        items = page.evaluate("""() => [...document.querySelectorAll('.book-item')].map(item => {
            const img = item.querySelector('img.portrait-image');
            return {
                src: img ? new URL(img.getAttribute('src'), location.href).pathname : null,
                ready: Boolean(img && img.complete && img.naturalWidth > 0),
                locked: item.classList.contains('locked'),
                name: (item.querySelector('strong') || {}).textContent || '',
            };
        })""")
        for item in items:
            if item['src']:
                cards[item['src']] = item
        pager = page.locator('.portrait-pages span').last
        pages = int(pager.inner_text().split('/')[1]) if pager.count() else 1
        if index == 0:
            check('book page 1 shows 24 photo cards', len(items) == 24, str(len(items)))
            locked = [i for i in items if i['locked']]
            check('unfound cats keep their dimmed card',
                  bool(locked) and all(i['ready'] for i in locked), f'{len(locked)} locked')
            check('no "？？？" card label is left in the book',
                  all('？' not in i['name'] for i in items),
                  str([i['name'] for i in items if '？' in i['name']][:3]))
            check('an unfound cat shows its real name',
                  any(i['locked'] and i['name'] for i in locked),
                  str([i['name'] for i in locked][:3]))
            page.screenshot(path=str(OUT / 'build-10-book.png'))
        if index + 1 >= pages:
            break

    check('the book lists all 130 cats', len(cards) == 130, str(len(cards)))
    check('every thumb is a decoded 240px portrait',
          all(v['ready'] and v['src'].endswith('-0-thumb.webp') for v in cards.values()),
          str([k for k, v in cards.items() if not v['ready']][:3]))
    names = {v['name'] for v in cards.values()}
    check('all 130 cards carry a real species name, none "？？？"',
          len(names) == 130 and all(n and '？' not in n for n in names),
          f'{len(names)} names')
    body_text = page.evaluate("() => document.body.innerText")
    check('no "？？？" anywhere on the book screen', '？？？' not in body_text)

    # ------------------------------------------- unfound FREE cat detail
    page.evaluate("() => window.__e2e.open('book', {index: 0})")
    page.wait_for_timeout(350)
    locked_labels = page.locator('.book-item.locked strong').all_inner_texts()
    page.locator('.book-item.locked').first.click()
    page.wait_for_timeout(600)
    page.wait_for_selector('.detail .portrait-frame.ready')
    free_detail = page.evaluate("""() => ({
        name: document.querySelector('.book-item.locked') ? null : null,
    })""")
    free = page.evaluate("""() => ({
        heading: document.querySelector('.detail h2').textContent,
        topbar: document.querySelector('.header-row h1').textContent,
        note: document.querySelector('.detail p') ? document.querySelector('.detail p').textContent : '',
        body: document.querySelector('.detail').innerText,
        photo: document.querySelector('.detail img.portrait-image').naturalWidth,
        play: document.querySelectorAll('.detail .btn.coral').length,
        pro: document.querySelectorAll('.detail .btn.primary').length,
    })""")
    check('an unfound free cat is named in the card it was opened from',
          free['heading'] == locked_labels[0] and free['heading'] not in ('', '？？？'),
          f"{free['heading']} vs {locked_labels[0]}")
    check('its name is in the top bar too', free['topbar'] == free['heading'], free['topbar'])
    check('a free cat never shows the Premium purchase note',
          '¥300' not in free['body'] and free['pro'] == 0, free['body'][:80])
    check('a free cat says a cleared puzzle opens its profile',
          'パズルをクリアすると' in free['body'], free['body'][:80])
    check('a free cat offers "play this cat"', free['play'] == 1, str(free['play']))
    check('the unfound detail still shows the 640px photo', free['photo'] == 640, str(free['photo']))
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / 'build-10-cat-free.png'))

    # --------------------------------------------- unfound PRO-only cat detail
    page.evaluate("() => window.__e2e.setPro(false)")
    page.evaluate("() => window.__e2e.open('book-cat', 'american_wirehair')")
    page.wait_for_timeout(500)
    pro = page.evaluate("""() => ({
        heading: document.querySelector('.detail h2').textContent,
        topbar: document.querySelector('.header-row h1').textContent,
        body: document.querySelector('.detail').innerText,
        see: document.querySelectorAll('.detail .btn.primary').length,
    })""")
    check('an unfound PRO cat is named too', pro['heading'] == 'アメリカンワイヤーヘア' and pro['topbar'] == pro['heading'],
          f"{pro['heading']} / {pro['topbar']}")
    check('a PRO-only cat keeps the Premium note and the Premium button',
          '¥300' in pro['body'] and pro['see'] == 1, pro['body'][:80])
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / 'build-10-cat-pro.png'))

    # ------------------------------------------------------ found cat detail
    page.evaluate("() => window.__e2e.clearStage('mike-0')")
    page.evaluate("() => window.__e2e.open('book-cat', 'mike')")
    page.wait_for_selector('.detail .portrait-frame.ready')
    found = page.evaluate("""() => ({
        heading: document.querySelector('.detail h2').textContent,
        body: document.querySelector('.detail').innerText,
        photo: document.querySelector('.detail img.portrait-image').getAttribute('src'),
    })""")
    check('a found cat still opens the full profile',
          found['heading'] == 'ミケ' and '原産' in found['body'] and 'mike-0.webp' in found['photo'],
          found['heading'])
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / 'build-10-cat-found.png'))

    # ------------------------------------------------------- play cat list
    page.evaluate("() => window.__e2e.open('play')")
    page.wait_for_timeout(900)
    page.wait_for_function("""() => {
        const list = [...document.querySelectorAll('.grid.two .card')];
        if (list.length !== 24) return false;
        return list.every(card => {
            const c = card.querySelector('canvas');
            if (!c || !c.width || !c.height) return false;
            const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
            return false;
        });
    }""", timeout=20000)
    play = page.evaluate("""() => ({
        cards: document.querySelectorAll('.grid.two .card').length,
        photos: document.querySelectorAll('.grid.two .card .portrait-frame').length,
        images: document.querySelectorAll('.grid.two .card img').length,
        ink: [...document.querySelectorAll('.grid.two .card canvas')].map(c => {
            const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n += 1;
            return n;
        }),
        names: [...document.querySelectorAll('.grid.two .card strong')].map(s => s.textContent),
    })""")
    check('the cat list shows 24 cards', play['cards'] == 24, str(play['cards']))
    check('the cat list draws vector icons, not photos',
          play['photos'] == 0 and play['images'] == 0, f"{play['photos']} frames / {play['images']} img")
    check('every icon canvas is painted', all(n > 500 for n in play['ink']),
          str(sorted(play['ink'])[:3]))
    check('the cat list keeps the breed names', all(play['names']) and len(play['names']) == 24)
    page.screenshot(path=str(OUT / 'build-10-play.png'))

    page.evaluate("() => window.__e2e.open('play', {kind: 'big', index: 0})")
    page.wait_for_timeout(900)
    big = page.evaluate("""() => ({
        cards: document.querySelectorAll('.grid.two .card').length,
        photos: document.querySelectorAll('.grid.two .card .portrait-frame').length,
    })""")
    check('the big-cat list is icons too', big['cards'] == 24 and big['photos'] == 0, str(big))
    page.screenshot(path=str(OUT / 'build-10-play-big.png'))

    # the breed page keeps the real photo
    page.evaluate("() => window.__e2e.open('play-cat', 'mike')")
    page.wait_for_selector('.play-cat-art .portrait-frame.ready')
    check('the breed page keeps the 640px photo',
          page.evaluate("() => document.querySelector('.play-cat-art img.portrait-image').naturalWidth") == 640)
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / 'build-10-play-cat.png'))

    # ------------------------------------------------- book from the world map
    page.evaluate("() => window.__e2e.open('map-region', 'jp')")
    page.wait_for_timeout(700)
    region = page.evaluate("""() => ({
        names: [...document.querySelectorAll('.book-item strong')].map(s => s.textContent),
        photos: [...document.querySelectorAll('.book-item .portrait-frame')].filter(f => f.classList.contains('ready')).length,
    })""")
    check('the world-map region list names its cats too',
          bool(region['names']) and all(n and '？？？' not in n for n in region['names']), str(region['names'][:4]))
    check('the world-map cards are photos', region['photos'] >= 6, str(region['photos']))

    check('no request failed', not bad_responses, '; '.join(bad_responses[:5]))
    check('no console error', not console_errors, '; '.join(console_errors[:5]))
    browser.close()

server.shutdown()
print(f'\n{checks - len(failures)}/{checks} checks passed')
if failures:
    print('failed: ' + ', '.join(failures))
    sys.exit(1)
print('Build 9 browser walkthrough PASS')

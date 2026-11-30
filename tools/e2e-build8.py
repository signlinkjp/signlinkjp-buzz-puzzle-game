import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8137"
OUT = "/workspace/work/pento-cats-b7/docs"

results = {}
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce",
                              permissions=["clipboard-read", "clipboard-write"])
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/index.html?e2e")
    page.wait_for_function("() => !!window.__e2e")
    page.locator("#opening-skip").click()

    # ---- home ----
    brand = page.locator("#brand-name").inner_text()
    share_home = page.locator(".hero-actions .btn.share")
    results["home_brand"] = brand
    results["home_share_count"] = share_home.count()
    results["home_share_label"] = share_home.first.inner_text()
    page.screenshot(path=OUT + "/build-8-home.png")

    # share click: Web Share is absent in headless Chromium, so the copy path runs
    share_home.first.click()
    page.wait_for_timeout(300)
    results["share_toast"] = page.locator("#toast").inner_text()
    results["share_toast_hidden"] = page.locator("#toast").get_attribute("hidden") is not None
    try:
        results["clipboard"] = page.evaluate("navigator.clipboard.readText()")
    except Exception as exc:
        results["clipboard"] = "unreadable: %s" % exc

    # ---- tray scroll (a board with more pieces than one row) ----
    page.evaluate("window.__e2e.setPro(true)")
    page.evaluate("window.__e2e.solveStage('tiger-big')")
    page.wait_for_selector("#tray .piece")
    results["tray_pieces"] = page.evaluate("window.__game.pieces.length")
    page.locator(".traybar .secondary").click()
    page.wait_for_timeout(200)
    metrics = page.evaluate("""() => {
      const t = document.querySelector('#tray');
      return {expanded: t.classList.contains('expanded'), clientH: t.clientHeight, scrollH: t.scrollHeight,
              overflows: t.scrollHeight > t.clientHeight + 1};
    }""")
    results["tray_metrics"] = metrics
    # a real vertical swipe inside the expanded tray must scroll it, not drag a piece
    drag = page.evaluate("""() => {
      const t = document.querySelector('#tray');
      const tile = t.querySelector('.piece');
      const rect = t.getBoundingClientRect();
      const x = rect.left + 20, y = rect.top + 30;
      const opts = (cy) => ({pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0,
                            clientX: x, clientY: cy, bubbles: true, cancelable: true});
      tile.dispatchEvent(new PointerEvent('pointerdown', opts(y)));
      for (const dy of [-10, -24, -40, -58, -80, -110]) tile.dispatchEvent(new PointerEvent('pointermove', opts(y + dy)));
      const after = {top: t.scrollTop, ghost: Boolean(document.querySelector('.drag-ghost')),
                     programmatic: t.scrollTop > 0};
      tile.dispatchEvent(new PointerEvent('pointerup', opts(y - 110)));
      return after;
    }""")
    results["tray_swipe"] = drag
    page.screenshot(path=OUT + "/build-8-tray-expanded.png")
    page.evaluate("window.__e2e.open('home')")
    page.evaluate("window.__e2e.solveStage('tiger-big')")
    page.wait_for_selector("#tray .piece")
    page.locator(".traybar .secondary").click()
    page.wait_for_timeout(150)
    # leaving the tray upward must start the piece drag (ghost appears on the next frame)
    page.evaluate("""() => {
      const t = document.querySelector('#tray');
      const tile = t.querySelector('.piece');
      const rect = t.getBoundingClientRect();
      const x = rect.left + 20, y = rect.top + 30;
      const opts = (cy) => ({pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0,
                            clientX: x, clientY: cy, bubbles: true, cancelable: true});
      tile.dispatchEvent(new PointerEvent('pointerdown', opts(y)));
      for (const cy of [y - 20, y - 80, rect.top - 80]) tile.dispatchEvent(new PointerEvent('pointermove', opts(cy)));
      window.__dragTestPoint = [x, rect.top - 80];
    }""")
    page.wait_for_timeout(250)
    results["drag_out_ghost"] = page.evaluate("Boolean(document.querySelector('.drag-ghost'))")
    page.evaluate("""() => {
      const t = document.querySelector('#tray');
      const [x, y] = window.__dragTestPoint;
      const tile = t.querySelector('.piece');
      tile.dispatchEvent(new PointerEvent('pointerup', {pointerId: 9, pointerType: 'touch', isPrimary: true,
        button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true}));
    }""")
    page.wait_for_timeout(150)
    results["ghost_after_release"] = page.evaluate("Boolean(document.querySelector('.drag-ghost'))")
    page.evaluate("window.__e2e.open('home')")

    # ---- quiz uses real photos ----
    page.evaluate("window.__e2e.clearStage('mike-0')")
    page.evaluate("window.__e2e.open('home')")
    page.evaluate("window.__e2e.open('quiz')")
    page.wait_for_selector(".quiz-card .quiz-photo")
    page.wait_for_function("() => { const i = document.querySelector('.quiz-card .quiz-photo'); return i && i.complete && i.naturalWidth > 0; }")
    results["quiz_photo"] = page.evaluate("() => { const i = document.querySelector('.quiz-card .quiz-photo'); return {src: i.getAttribute('src'), w: i.naturalWidth}; }")
    page.screenshot(path=OUT + "/build-8-quiz.png")

    # ---- result screen share ----
    page.evaluate("window.__e2e.open('home')")
    page.evaluate("window.__e2e.solveStage('mike-0')")
    page.evaluate("window.__e2e.solve()")
    page.wait_for_selector("#celebrate[open]")
    page.wait_for_timeout(500)
    dialog_share = page.locator("#celebrate .btn.share")
    results["result_share_count"] = dialog_share.count()
    results["result_share_label"] = dialog_share.first.inner_text()
    dialog_share.first.click()
    page.wait_for_timeout(300)
    try:
        results["result_clipboard"] = page.evaluate("navigator.clipboard.readText()")
    except Exception as exc:
        results["result_clipboard"] = "unreadable: %s" % exc
    page.screenshot(path=OUT + "/build-8-result.png")

    # ---- every one of the 130 photos responds ----
    page.evaluate("window.__e2e.open('home')")
    ids = page.evaluate("window.__e2e.species()")
    missing = page.evaluate("""async (ids) => {
      const bad = [];
      for (const id of ids) {
        for (const f of [`${id}-0.webp`, `${id}-0-thumb.webp`]) {
          const r = await fetch(`assets/portraits/${f}`, {method: 'HEAD'});
          if (!r.ok) bad.push(f);
        }
      }
      return bad;
    }""", ids)
    results["photos_checked"] = len(ids)
    results["photos_missing"] = missing

    # ---- PRO boundary in the UI ----
    page.evaluate("window.__e2e.setPro(false)")
    page.evaluate("window.__e2e.open('play')")
    page.wait_for_timeout(300)
    results["play_locked_cards"] = page.locator(".card.locked, .locked").count()
    pro_stage = page.evaluate("window.__e2e.stages().find(s => s.pro && s.species && !s.challenge)")
    page.evaluate("window.__e2e.open('book')")
    page.wait_for_timeout(300)
    results["book_page"] = page.locator("main").get_attribute("class")
    results["pro_flags"] = page.evaluate("""() => {
      const st = window.__e2e.stages();
      return {free: st.filter(s => !s.pro).length, pro: st.filter(s => s.pro).length,
              freeCats: new Set(st.filter(s => !s.pro).map(s => s.species)).size,
              proCats: new Set(st.filter(s => s.pro && s.species && !s.challenge).map(s => s.species)).size};
    }""")
    results["errors"] = errors
    browser.close()

print(json.dumps(results, ensure_ascii=False, indent=1))

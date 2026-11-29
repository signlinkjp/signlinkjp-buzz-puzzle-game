from playwright.sync_api import sync_playwright
from pathlib import Path
import mimetypes, json
from urllib.parse import urlsplit,unquote
root=Path(__file__).resolve().parents[1] / 'www'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,reduced_motion='reduce',service_workers='block')
 def serve(r):
  path=root / (unquote(urlsplit(r.request.url).path).lstrip('/') or 'index.html')
  mime={'.js':'application/javascript','.webmanifest':'application/manifest+json','.woff2':'font/woff2'}.get(path.suffix,mimetypes.guess_type(path)[0] or 'application/octet-stream')
  if path.is_file(): r.fulfill(status=200,content_type=mime,body=path.read_bytes())
  else: r.fulfill(status=404,body='Not found')
 c.route('https://buzz-preview.test/**',serve)
 page=c.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('https://buzz-preview.test/?e2e',wait_until='domcontentloaded',timeout=10000)
 page.wait_for_function('!!window.__e2e',timeout=10000)
 page.locator('#opening-skip').click(timeout=5000)
 page.locator('.hero-actions .btn').nth(1).click();page.wait_for_selector('#board');page.wait_for_timeout(300)
 page.screenshot(path=str(root.parent / 'phase6-board.png'),full_page=True)
 assert page.evaluate('window.__e2e.state().stage')=='mike-0'
 # Test actual touch pointer sequence, not e2e placement hook.
 tile=page.locator('#tray [data-piece="0"]'); box=tile.bounding_box(); start=[box['x']+box['width']/2,box['y']+box['height']/2]
 target=page.evaluate('''() => {let g=window.__game,r=document.querySelector('#board').getBoundingClientRect(),p=g.pieces[0],a=window.__e2e.target(0),w=1+Math.max(...p.cells.map(c=>c[0])),h=1+Math.max(...p.cells.map(c=>c[1]));return [r.x+g.geom.x0+(a[0]+w/2)*g.geom.cell,r.y+g.geom.y0+(a[1]+h)*g.geom.cell+28]}''')
 session=c.new_cdp_session(page)
 def touch(typ,xy=None): session.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':([] if xy is None else [{'x':xy[0],'y':xy[1],'id':1}])})
 touch('touchStart',start)
 for i in range(1,17):
  xy=[start[j]+(target[j]-start[j])*i/16 for j in range(2)];touch('touchMove',xy)
 touch('touchEnd');page.wait_for_timeout(200)
 print('drag state',page.evaluate('window.__e2e.state().placed'))
 assert page.evaluate('window.__e2e.state().placed')==1
 # hint, tap, completion
 page.locator('#hint').click(); target=page.evaluate('''() => {const g=window.__game,r=document.querySelector('#board').getBoundingClientRect(),[x,y]=window.__e2e.target(g.selected);return [r.x+g.geom.x0+(x+.5)*g.geom.cell,r.y+g.geom.y0+(y+.5)*g.geom.cell]}''');page.touchscreen.tap(*target);assert page.evaluate('window.__e2e.state().placed')==2
 assert page.evaluate('window.__e2e.solve()');page.wait_for_selector('#celebrate[open]');page.wait_for_timeout(200)
 page.screenshot(path=str(root.parent / 'phase6-complete.png'),full_page=True)
 assert not errors,errors
 print('PASS: browser rendered board, real CDP touch drag, hint tap, completion, zero uncaught JS errors')
 b.close()

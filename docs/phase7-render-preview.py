from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess
root=Path(__file__).resolve().parents[1]
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {STAGES} from './data/stages.js';import {LEGACY_INTRO} from './data/legacy-intro.js';console.log(JSON.stringify([LEGACY_INTRO,STAGES[0]]))"],cwd=root))
source=(root/'src/render/art.js').read_text().replace('export function ','function ')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':800,'height':600},device_scale_factor=2)
 page.set_content('''<meta charset="utf-8"><style>body{margin:0;padding:18px;background:#f7f2e8;font:16px sans-serif;color:#46383a}h1{font-size:22px;margin:0 0 10px}.row{display:flex;gap:16px}.card{width:360px;padding:8px;background:#fffdf7;border:1px solid #e5d8c0;border-radius:16px}canvas{display:block;width:360px;height:280px;background:#fff7e4;border-radius:12px}.finish{height:170px;background:#fffdf7}h2{font-size:16px;margin:6px 0}.note{font-size:13px;color:#695b5c;margin-top:9px}</style><h1>Buzz Puzzle · Intro board revision</h1><div class="row"><section class="card"><h2>Phase 6 — original</h2><canvas id="a"></canvas><h2>Completed pixel illustration</h2><canvas class="finish" id="c"></canvas></section><section class="card"><h2>Phase 7 — revised</h2><canvas id="b"></canvas><h2>Completed pixel illustration</h2><canvas class="finish" id="d"></canvas></section></div><p class="note">Actual canvas renderer, isolated preview. Not a full app or iPhone screenshot.</p>''')
 page.add_script_tag(content=source+'\nwindow.preview=(stages)=>{stages.forEach((stage,i)=>{let game={stage,mode:"play",done:false,zoom:1,pan:[0,0],pieces:[],selected:-1};drawBoard(document.getElementById(i?"b":"a"),game);drawSprite(document.getElementById(i?"d":"c"),stage,{padding:4});});};');page.evaluate('stages=>window.preview(stages)',data)
 page.screenshot(path=str(root/'docs/phase7-board-preview.png'));b.close()

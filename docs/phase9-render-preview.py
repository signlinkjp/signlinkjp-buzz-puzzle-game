from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess
root=Path(__file__).resolve().parents[1]
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {STAGES} from './data/stages.js';console.log(JSON.stringify(STAGES.filter(s=>s.revision===1&&s.pose===0)))"],cwd=root))
source=(root/'src/render/art.js').read_text().replace('export function ','function ')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1080,'height':850},device_scale_factor=1)
 page.set_content('''<meta charset="utf-8"><style>body{margin:0;padding:18px;background:#f7f2e8;font:16px sans-serif;color:#46383a}h1{font-size:24px;margin:0 0 10px}.row{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}.card{padding:8px;background:#fffdf7;border:1px solid #e5d8c0;border-radius:12px}canvas{display:block;width:185px;height:165px;background:#fff7e4;border-radius:10px}h2{font-size:15px;margin:4px 0}.note{font-size:13px;color:#695b5c;margin-top:9px}</style><h1>Buzz Puzzle · 14 starter sitting boards - Phase 9</h1><div class="row"></div><p class="note">Actual canvas sprite renderer, isolated preview. Not an iPhone screenshot.</p>''')
 page.add_script_tag(content=source+'''\nwindow.preview=stages=>{for(const s of stages){const card=document.createElement('section');card.className='card';const h=document.createElement('h2');h.textContent=s.id+' · '+s.solution.length+' pieces';const c=document.createElement('canvas');card.append(h,c);document.querySelector('.row').append(card);drawSprite(c,s,{padding:8});}};''');page.evaluate('stages=>window.preview(stages)',data)
 page.screenshot(path=str(root/'docs/phase9-starter-preview.png'));b.close()

"""Integrate generated exact covers, maintain release manifest, compact sprites and metadata.

v1.1 note: data/stages.js ships a curated catalogue (POOL_STAGES -> STAGES via
data/catalog-rules.js). This script writes the pool and the same curation tail,
but the release/portrait manifests are now produced from the shipped data by
`node tools/make-catalog-docs.mjs`; run that after regenerating.
"""
import json, itertools, hashlib, sys
from pathlib import Path
from expand_standard import ROOT,readjs,writejs
import build_data as b

def main():
    d=ROOT/'data'; docs=ROOT/'docs'; path=d/'stages.js'
    old=readjs(path,'POOL_STAGES'); old=[s for s in old if not s.get('expansion')]; ids={s['id'] for s in old}
    plan=json.loads((docs/'stage-release-plan.json').read_text()); records={s:(x,e) for p in (ROOT/'gen/.expansion-checkpoint').glob('*.json') for s,x,e in json.loads(p.read_text())}
    new=[records[r['id']][0] for r in plan['standard'] if r['id'] not in ids and records.get(r['id'],(None,))[0]]
    # Fix repeated labels above 26 for new stages (engine stores index, legacy untouched).
    for s in new:
        for i,row in enumerate(s['solution']): row[0]=chr(65+i) if i<26 else 'A'+chr(65+i-26)
    # Pack each new sprite with row RLE; decode on first access. Preserve board artwork.
    packed=[]
    for s in new:
        s=dict(s); rows=s.pop('image'); s['imageRLE']=[''.join(f'{len(list(g))}:{k}' for k,g in itertools.groupby(row)) for row in rows]; packed.append(s)
    writejs(d/'expanded-stages.js','EXPANDED_STAGES',packed,'// Generated from exact-cover expansion checkpoints.\n')
    with (d/'expanded-stages.js').open('a') as f:
        f.write('''// Decode only the displayed stage; retain original full-resolution sprite.\nfor (const stage of EXPANDED_STAGES) {\n  let sprite;\n  Object.defineProperty(stage, 'image', { enumerable: true, get() {\n    return sprite ??= stage.imageRLE.map(row => row.replace(/(\\d+):([.0-9a-z])/g, (_, n, ch) => ch.repeat(Number(n))));\n  }});\n}\n''')
    writejs(path,'POOL_STAGES',old,'// Original protected stages + standard expansion.\nimport { EXPANDED_STAGES } from "./expanded-stages.js";\nimport { curateStages } from "./catalog-rules.js";\nexport const POSES = '+json.dumps(b.POSES,ensure_ascii=False)+';\n')
    with path.open('a') as f:f.write('POOL_STAGES.push(...EXPANDED_STAGES);\nexport const ALL_STAGES = POOL_STAGES;\nexport const STAGES = curateStages(POOL_STAGES);\n')
    breeds=readjs(d/'breeds.js','BREEDS'); known={s['species'] for s in breeds}; playable={s['species'] for s in new+old if s.get('species') and not s.get('catBoard')}
    for sp in b.SPECIES:
        if sp['id'] not in playable or sp['id'] in known: continue
        # Existing catalogue metadata, not invented breed facts.
        breeds.append(dict(species=sp['id'],order=len(breeds),free=False,nameJa=sp['ja'],nameEn=sp['en'],flag=sp['flag'],country=sp['origin'],size=['—','—'],coat=[sp['trait'],sp['trait']],pattern=[sp['trait'],sp['trait']],history=sp['fact'],work=['—','—'],height='—',weight='—',poses=[list(p) for p in b.POSES],big=sp['family']=='big'))
    writejs(d/'breeds.js','BREEDS',breeds,'// Original breed metadata + catalogue entries.\n')
    current={s['id']:s for s in old+new}; manifest=[]
    portraits={'mike-0','mike-1'}
    for row in plan['standard']+plan['legacyBonus']:
        s=current.get(row['id']); row['implemented']=bool(s)
        if s and not row['existingStage']: row['access']='provisional-pro'
        if s: manifest.append(dict(stage=s['id'],species=row['species'],ja=row['nameJa'],en=row['nameEn'],pose=row['pose'],poseName=[row['poseJa'],row['poseEn']],status='implemented' if s['id'] in portraits else 'pending'))
    plan['status']='expanded standard boards; portrait assets pending; new access provisional PRO';plan['summary']['implementedAnimalStages']=len(manifest);plan['summary']['implementedPortraits']=2
    (docs/'stage-release-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
    (docs/'portrait-inventory.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('integrated',len(new),'total',len(current),'breeds',len(breeds),'missing',650-sum(r['implemented'] for r in plan['standard']))
if __name__=='__main__':main()

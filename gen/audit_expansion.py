"""Improve only new-stage partitions against protected originals, then report all failures."""
import sys,json,collections,hashlib,functools,time,random,importlib.util
from pathlib import Path
from expand_standard import ROOT,readjs,placements_cached
import tiler
spec=importlib.util.spec_from_file_location('div',ROOT/'scripts/puzzle-diversity.py'); d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
d.shape=functools.lru_cache(maxsize=8192)(d.shape)
# The JS test uses a flattened sorted area/degree signature; retain that same
# stricter regression metric as an additional check beside the Python metric.
def features_js(parts):
    areas=tuple(map(len,parts)); edges=d.adjacency(parts); degrees=collections.Counter(i for e in edges for i in e)
    return (collections.Counter(d.shape(p) for p in parts),collections.Counter(areas),collections.Counter(tuple(sorted((areas[i],degrees[i],areas[j],degrees[j]),key=str))+(n,) for (i,j),n in edges.items()))
# Precompute inverted shape maps, with cheap bound before expensive similarity.
def sim(a,b):
    sa=d.jaccard(a[0],b[0]); aa=d.jaccard(a[1],b[1]); bound=.55*sa+.15*aa
    if bound+.3<.6:return bound+.3
    return bound+.3*d.jaccard(a[2],b[2])

def main():
    original=readjs(ROOT/'data/stages.js','STAGES'); original=[s for s in original if s.get('species') and not s.get('catBoard') and not s.get('challenge')]
    checkpoints=ROOT/'gen/.expansion-checkpoint'; groups={p:json.loads(p.read_text()) for p in sorted(checkpoints.glob('*.json'))}; entries=[(p,x) for p,rs in groups.items() for x in rs if x[1]]
    allrows=original+[x[1] for p,x in entries]; accepted=collections.defaultdict(list); inv=set(); layouts=set(); bad=[]; changed=[]
    def row(parts):return (d.features(parts),features_js(parts))
    def worst(parts,features):
        # exact layout + inventory as well as score in both metrics
        if d.inventory(features[0]) in inv or d.layout(parts) in layouts: return 1
        n=len(parts); w=0
        for j in (n-1,n,n+1):
            for af,bf in accepted[j]:
                w=max(w,sim(features[0],af),sim(features[1],bf))
                if w>=.6:return w
        return w
    def keep(parts,f):
        accepted[len(parts)].append(f);inv.add(d.inventory(f[0]));layouts.add(d.layout(parts))
    for s in original:
        parts=d.parts_of(s);keep(parts,row(parts))
    for i,(p,entry) in enumerate(entries):
        s=entry[1];parts=d.parts_of(s);f=row(parts); score=worst(parts,f)
        if score>=.6:
            mask=frozenset(tuple(c[:2]) for c in s['pixels']); n=len(parts); seed=int(hashlib.sha256(s['id'].encode()).hexdigest()[:8],16)
            for k in range(24):
                sizes=(4,5,6) if k<14 else (3,4,5,6)
                trial=tiler.tile(mask,n,seed=seed+k*7919,sizes=sizes,budget=7000)
                if not trial:continue
                cand=tuple(frozenset(q) for q in trial); cf=row(cand); v=worst(cand,cf)
                if v<.6:
                    d.apply(s,cand);parts=cand;f=cf;score=v;changed.append(s['id']);break
        if score>=.6:bad.append((s['id'],score))
        keep(parts,f)
        if i%50==0:print(i,'changed',len(changed),'remaining',len(bad),flush=True)
    for p,rs in groups.items():p.write_text(json.dumps(rs,ensure_ascii=False))
    report={'protected':len(original),'new':len(entries),'retiled':changed,'unresolved':bad,'threshold':.6,'note':'Both original Python and existing JS similarity metrics checked; no original stage modified.'}
    (ROOT/'docs/phase5-retile-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print('DONE',len(changed),len(bad),flush=True)
if __name__=='__main__':main()

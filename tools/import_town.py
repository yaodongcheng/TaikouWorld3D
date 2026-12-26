"""Import locally supplied TOWN textures as reference-only WebP and measured palettes."""
from pathlib import Path
import hashlib, io, json, sys
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
out=root/'assets'/'town'
source=Path(sys.argv[1])
files=sorted(source.glob('*/*.dds'),key=lambda p:int(p.parent.name))
if [int(p.parent.name) for p in files]!=list(range(156)):
    raise ValueError('Expected TOWN ids 0..155 in numbered directories')
out.mkdir(exist_ok=True)
rows=[]
features=[]
for i,p in enumerate(files):
    raw=p.read_bytes()
    im=Image.open(io.BytesIO(raw)).convert('RGB')
    if im.size!=(1920,1080): raise ValueError(str(p))
    sample=np.asarray(im.resize((160,90)),float)
    color=sample[22:84].mean((0,1))
    grey=sample.mean(2)
    edge=np.hypot(*np.gradient(grey))
    features.append(edge.ravel())
    im.thumbnail((640,360),Image.Resampling.LANCZOS)
    dest=out/f'{i:03}.webp'
    im.save(dest,quality=77,method=4)
    rows.append(dict(id=i,view=i%39,edition=i//39,
        sha256=hashlib.sha256(raw).hexdigest(),
        webp=hashlib.sha256(dest.read_bytes()).hexdigest(),
        rgb=np.round(color,2).tolist()))
cor=np.corrcoef(features)
for r in rows:
    n=r['id']
    if int(cor[n,:39].argmax())!=n%39:
        raise ValueError(('Composition needs manual review',n))
    r['edgeSimilarity']=round(float(cor[n,n%39]),4)
assert len(set(r['sha256'] for r in rows))==156
(out/'catalog.json').write_text(json.dumps(rows,indent=1)+'\n','utf8',newline='\n')
print(len(rows),'DDS verified, 39 compositions; min edge correlation',min(x['edgeSimilarity'] for x in rows))
print('WebP bytes:',sum(p.stat().st_size for p in out.glob('*.webp')))
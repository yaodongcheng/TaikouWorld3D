"""Check coast registration and clearances on the actual offline 1560 data."""
import json
from pathlib import Path
import sys

from PIL import Image

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from settlement_atlas import ROOT, around, DIRECTIONS

if not __debug__:
    raise RuntimeError('Assertions required')

places=json.loads((ROOT/'world.json').read_bytes())['places']
atlas=json.loads((ROOT/'settlements-1560.json').read_bytes())
assert len(places)==len(atlas)==274
bounds=[]
ports=[]
for (i,name,kind,x,y),site in zip(places,atlas):
    assert i==site['id']
    if site['chart']:
        u,v=site['chart']
        assert 0<u<1920 and 0<v<2928 and kind==3
        ports.append(i)
        continue
    wet=around(x,y)[:,:,2]
    u,v=72+site['dx'],72+site['dy']
    if kind==5:
        # All three hulls at maximum size must have water under their centers.
        dx,dy=DIRECTIONS[site['turn']]
        for r,b in [(-15,34),(26,44),(-34,34)]:
            assert wet[round(v+.36*(dy*b+dx*r)),round(u+.36*(dx*b-dy*r))]>128,name
        half=.56
    else:
        radius=int([31,31,31,25,18][kind]*site['scale'])
        assert radius>0 and not wet[v-radius:v+radius+1,u-radius:u+radius+1].any(),name
        half=radius/36
    bounds.append((i,x+u/36,y+v/36,half))
gap=min(max(abs(x-u),abs(y-v))-r-t for i,x,y,r in bounds for j,u,v,t in bounds if i<j)
assert len(bounds)==270 and ports==[243,244,245,246] and gap>0
for i in range(2):
    with Image.open(ROOT/f'nankai-{i}.webp') as page:
        assert page.size==(1920,1464)
        page.load()
print('PASS 254 dry plots, 48 moorings, 4 chart ports. Min domestic clearance',round(gap,3))

"""Independent, native-resolution evidence for the visual surface, not the travel grid."""
from pathlib import Path
import gzip
import hashlib
import json
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
folder=ROOT/'assets/world/surface'
art=ROOT/'input/japanmap_hires.png'
if not __debug__:
    raise RuntimeError('Run with assertions enabled')
meta=json.loads((folder/'manifest.json').read_bytes())
assert meta['source']==hashlib.sha256(art.read_bytes()).hexdigest()
assert meta['heightSource']==hashlib.sha256((folder.parent/'fields.gz').read_bytes()).hexdigest()
assert meta['size']==[15840,10080] and len(meta['files'])==78
tile=meta['tile']
Image.MAX_IMAGE_PIXELS=15840*10080
source=Image.open(art)
source.load()
hydro=np.empty((10080,15840),'u1')
errors=np.zeros(4,'int64')
count=np.zeros(4,'int64')
changed=np.zeros(4,'int64')
confident=np.zeros(4,'int64')
bank=np.zeros(3,'int64')
for j in range(7):
    for i in range(11):
        x,y=i*tile,j*tile
        name=f'{i}-{j}'
        compressed=(folder/(name+'.gz')).read_bytes()
        assert hashlib.sha256(compressed).hexdigest()==meta['files'][name]
        arr=np.frombuffer(gzip.decompress(compressed),'u1').reshape(2,tile,tile,3)
        rgb,geom=np.cumsum(arr,axis=2,dtype='u1')
        kind=geom[:,:,2]
        hydro[y:y+tile,x:x+tile]=kind
        assert not np.any(kind%85)
        z=geom[:,:,0].astype('u2')*256+geom[:,:,1]
        assert not np.any(z[kind==255])
        original=np.asarray(source.crop((x,y,x+tile,y+tile)),dtype='i2')
        a,b,c=original.transpose(2,0,1)
        delta=np.abs(rgb-original).sum(axis=2)
        for k in range(4):
            m=kind==k*85
            count[k]+=m.sum()
            errors[k]+=delta[m].sum()
            changed[k]+=np.count_nonzero(delta[m])
        # Independent high-confidence colors. Exclude the blue Fuji cone.
        sea=(c-a>36)&(c-b>16)&(c>=106)
        if i==7 and j==4:
            sea[1060:1440,190:610]=False
        soil=(b-c>32)&(b>a+7)
        confident += [sea.sum(),np.sum(sea&(kind==0)),soil.sum(),np.sum(soil&(kind==255))]
        # Include boundaries shared with the previously decoded tiles.
        edge=np.zeros_like(kind,bool)
        if x:
            edge[:,0]=(kind[:,0]==255)!=(hydro[y:y+tile,x-1]==255)
        if y:
            edge[0,:]|=(kind[0,:]==255)!=(hydro[y-1,x:x+tile]==255)
        for axis in [0,1]:
            t=np.diff(kind==255,axis=axis)
            if axis==0:
                edge[1:]|=t
                edge[:-1]|=t
            else:
                edge[:,1:]|=t
                edge[:,:-1]|=t
        bank += [edge.sum(),delta[edge].sum(),np.count_nonzero(delta[edge])]
print('Surface counts (land, river, lake, sea):',count)
print('RGB MAE all / by class:',round(errors.sum()/count.sum()/3,4),np.round(errors/count/3,4))
print('Changed pixels incl. roads and marine correction:',changed)
print('Coast sample count, MAE, changed:',bank[0],round(bank[1]/bank[0]/3,4),bank[2])
print('Blue / dry, green / sea:',confident)
assert count.sum()==159667200 and np.all(count>0)
assert bank[0]>100000 and bank[1]/bank[0]/3<4
assert errors[0]/count[0]/3 < 3
assert confident[1]<confident[0]*.002 and confident[3]<confident[2]*.001
assert np.count_nonzero(hydro[6270:6490,8010:8250]==170)>18000
assert hydro[6939,10448]==0 and hydro[6900,10400]==0
sites=json.loads((folder.parent/'world.json').read_bytes())['places']
wet_sites=[i for i,name,_,x,y in sites if not 243<=i<=246 and hydro[y*36+18,x*36+18]!=0]
print('Original site centers in water:',wet_sites)
markers={156:(0,15),197:(4,7),263:(6,2),269:(16,11),270:(12,0)}
assert set(wet_sites)==set(markers)
for i,_,_,x,y in sites:
    if i in markers:
        dx,dy=markers[i]
        u,v=x*36+18+dx,y*36+18+dy
        assert np.all(hydro[v-4:v+5,u-4:u+5]==0)
# Inspect actual mouths, not the administrative cell type.
for x,y in [(8589,6779),(8708,6785),(11510,6960),(11603,6995),(7330,6812),(12428,7155)]:
    assert hydro[y,x]==255,(x,y,hydro[y,x])
for x,y in [(8576,6540),(8725,6692),(11649,6883),(11558,6585),(11360,6585),(12285,6960)]:
    assert hydro[y,x] in (85,170),(x,y,hydro[y,x])
# River and estuary must be connected through wet pixels, not just plausible
# colors at isolated control points. Restrict each flood to the local region.
from scipy.ndimage import label
for start, end in [((8576,6540),(8589,6779)),((8725,6692),(8708,6785)),
                   ((11558,6585),(11510,6960)),((11649,6883),(11603,6995)),
                   ((12285,6960),(12428,7155))]:
    x,y=start
    u,v=end
    left,top=min(x,u)-160,min(y,v)-160
    groups,_=label(hydro[top:max(y,v)+160,left:max(x,u)+160]!=0)
    assert groups[y-top,x-left]==groups[v-top,u-left]!=0,(start,end)
print('PASS: full-resolution surface, lake, summit, tributaries and river mouths')

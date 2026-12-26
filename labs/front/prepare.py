from pathlib import Path
import json,struct,base64,sys
import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image
root=Path(sys.argv[1])
lab=root/'export/motion_lab'
model=root/'export/models/a10_0802'
def enc(b):return base64.b64encode(b).decode()
def pack(x,t='<f4'):return enc(np.ascontiguousarray(x,dtype=t).tobytes())
def load(path):
    if path.suffix=='.glb':
        b=path.read_bytes()
        end=20+struct.unpack_from('<I',b,12)[0]
        j=json.loads(b[20:end]); data=b[end+8:]
    else:
        j=json.loads(path.read_bytes());data=(path.parent/j['buffers'][0]['uri']).read_bytes()
    def read(idx):
        a=j['accessors'][idx];v=j['bufferViews'][a['bufferView']]
        assert 'byteStride' not in v
        d={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.frombuffer(data,{5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],a['count']*d,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,d)
    return j,read
base,read=load(lab/'infantry.glb')
nodes=base['nodes'][:56]
parents=[next((i for i,n in enumerate(nodes) if k in n.get('children',[])),-1) for k in range(56)]
assert all(p<i for i,p in enumerate(parents))
D=dict(parents=parents,bind=pack(read(base['skins'][0]['inverseBindMatrices'])),clips={},textures=[])
D.update(normals=[],surfaces=[])
images={}
def outfit(parts,folder=model,horse=False):
    rows=[];ids=[];offset=0
    for part in parts:
        j,read=load(folder/f'{folder.name}_MODEL_{part}.gltf')
        ns=j['nodes'];up={k:i for i,n in enumerate(ns) for k in n.get('children',[])}
        bones={n['name']:i for i,n in enumerate(nodes)}
        def bone(i):
            while ns[i]['name'] not in bones:i=up[i]
            return bones[ns[i]['name']]
        for n in ns:
            if 'mesh' not in n or 'skin' not in n:continue
            pal=np.array([(i if horse else bone(i)) for i in j['skins'][n['skin']]['joints']])
            for p in j['meshes'][n['mesh']]['primitives']:
                attrs=p['attributes']
                pos,norm,uv,joint,w=[read(attrs[k]) for k in ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0']]
                w=w.clip(0,1);w[w.sum(1)==0,0]=1;w/=w.sum(1)[:,None]
                joint=pal[np.where(w>0,joint,0)]
                tex=j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
                path=folder/j['images'][j['textures'][tex]['source']]['uri']
                if path not in images:
                    images[path]=(len(images),np.asarray(Image.open(path).convert('RGB')))
                    D['textures'].append(enc(path.read_bytes()))
                    normal=j['materials'][p['material']]['normalTexture']['index']
                    normpath=folder/j['images'][j['textures'][normal]['source']]['uri']
                    D['normals'].append(enc(normpath.read_bytes()))
                    D['surfaces'].append(folder.name+'/'+path.stem)
                layer,img=images[path];h,b=img.shape[:2]
                colors=img[(uv[:,1]*h).astype(int)%h,(uv[:,0]*b).astype(int)%b]/255
                rows.append(np.column_stack([pos*.01,norm,uv,joint,w,np.full(len(pos),layer),colors,read(attrs['TANGENT'])]))
                ids.append(read(p['indices']).reshape(-1,3).astype(int)+offset)
                offset+=len(pos)
    return np.vstack(rows),np.vstack(ids)
def mesh(a,f):
    print('mesh',len(a),len(f))
    return dict(data=pack(a),indices=pack(f,'<u2'))
D['meshes']=[mesh(*outfit(parts)) for parts in [[0,1,13],[0,9,15]]]

import csv,re
rows=list(csv.reader((lab/'william.csv').open(encoding='utf-8-sig')))[1:]
index={(int(i[6]),int(i[7])):i for i in rows}
assert len(index)==len(rows)
def extract(p,i,length,attack=False):
    line=index[p,i]
    j,read=load(lab/line[16])
    a=j['animations'][0]
    count=int(line[8])
    assert [n['name'] for n in j['nodes'][:56]]==[n['name'] for n in nodes]
    data=np.tile(np.array([n['translation']+n['rotation'] for n in nodes]),(count,1,1))
    for ch in a['channels']:
        t=ch['target']
        v=read(a['samplers'][ch['sampler']]['output'])[:-1]
        if t['path']=='scale':assert np.allclose(v,1,atol=.003)
        if t['path']!='scale':data[:,t['node'],slice(0,3) if t['path']=='translation' else slice(3,7)]=v
    path=data[:,0,[0,2]].copy()
    path-=path[:1].copy()
    data[:,0,[0,2]]=0
    key=f'{p}/{i}'
    c=D['clips'][key]=dict(n=count,data=pack(data),root=path.round(5).ravel().tolist(),speed=float(line[13] or 0),name=line[3],source=line[16])
    if not attack:return
    m=np.tile(np.eye(4),(count,56,1,1))
    for k,parent in enumerate(parents):
        m[:,k,:3,:3]=Rotation.from_quat(data[:,k,3:]).as_matrix()
        m[:,k,:3,3]=data[:,k,:3]
        if parent>=0:m[:,k]=m[:,parent]@m[:,k]
    # Locate the forward crossing near a swing cue, never use audio to deal damage.
    cues=list(map(int,re.findall(r'(\d+) WPN_\w+_(?:SWING|STAB)',line[-1])))
    ref=cues[0] if cues else round(count*.29)
    hands=[21,20] if p==3667 else [21]
    def score(h):
        x,y,z=(m[:,h]@[0,0,length,1])[:,:3].T
        return z-.72*abs(x)-.52*abs(y-1.12)
    f=np.maximum.reduce([score(h) for h in hands])
    lo=max(3,ref-5)
    peak=int(f[lo:ref+19].argmax())+lo
    start=max(3,peak-7)
    end=min(count-4,peak+8)
    c['window']=[start,end,min(count-3,peak+10),min(count-2,peak+14),min(count-1,peak+(32 if i%1000>=300 else 26))]
    print(key,ref,peak,round(f[peak],2),path[peak].round(2))
for p,length in [(3664,1),(3667,.78),(3670,1.96),(3676,1.16)]:
    for i in [1020,2061,2063,2064,2066,*range(1080,1084),*range(1090,1094)]:extract(p,i,length)
    for b in (2000,3000,4000):
        for k in (0,6,7,20,21,24,26,28,30,31,32,33):
            extract(p,b+k,length)
        for k in (700,800,710,711,712,713):
            if (p,b+k) in index:extract(p,b+k,length,True)
        for k in (100,300):
            for j in range(0,60,10):
                if (p,b+k+j) not in index:break
                extract(p,b+k+j,length,True)
for i in [30002,30012,30014,30016,30128,30132,30333]:extract(3661,i,0)
Path('assets.json').write_text(json.dumps(D,separators=(',',':')),encoding='utf8')
Path('moves.json').write_text(json.dumps({k:{a:b for a,b in c.items() if a not in ('root','data')} for k,c in D['clips'].items()},ensure_ascii=False,indent=2),encoding='utf8')
print(len(rows),len(D['clips']))


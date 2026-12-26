"""Build 1560 map placements from the supplied logs and native hydrology."""
import argparse
import gzip
import hashlib
import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]/'assets/world'
SURFACE = ROOT/'surface'
HASHES = json.loads((SURFACE/'manifest.json').read_bytes())['files']
# NANKAIMAP consists of two vertically consecutive charts. Painted landings
# in source pixels, not the Japanese world grid or the scenario coordinates.
PORTS = {243:(1425,363), 244:(708,991), 245:(1343,1394), 246:(696,2705)}
GATES = {81:206,206:81,82:206,205:78,78:205,85:88,269:226,247:11}
DIRECTIONS = [(0,1),(-1,0),(0,-1),(1,0)]
GLYPHS = str.maketrans({'\ue426':'槻','\ue416':'栃','\ue42b':'筱','\ue40a':'堺','\ue40d':'畠','\ue415':'驒'})


@lru_cache(maxsize=9)
def tile(x,y):
    key = f'{x}-{y}'
    data = (SURFACE/(key+'.gz')).read_bytes()
    if hashlib.sha256(data).hexdigest()!=HASHES[key]:
        raise ValueError(key)
    return np.frombuffer(gzip.decompress(data),'u1').reshape(2,1440,1440,3)[1].cumsum(axis=1,dtype='u1')


def around(x,y):
    # Include neighboring texture pages, especially for coastal inlets.
    xx,yy = np.meshgrid(np.arange(-72,73)+36*x+18,np.arange(-72,73)+36*y+18)
    result = np.zeros((145,145,3),'u1')
    for i in np.unique(xx//1440):
        for j in np.unique(yy//1440):
            mask = (xx//1440==i)&(yy//1440==j)
            result[mask] = tile(i,j)[yy[mask]%1440,xx[mask]%1440]
    return result


def place(idx,kind,x,y,gate,turn):
    patch = around(x,y)
    wet = patch[:,:,2]>0
    heights = (256.*patch[:,:,0]+patch[:,:,1])*8.5/65535
    # Evaluate full-grown square foundations with a summed-area table.
    integral = np.pad(wet.astype(int),((1,0),(1,0))).cumsum(0).cumsum(1)
    def count(u,v,r):
        a,b,c,d = 72+u-r,72+u+r+1,72+v-r,72+v+r+1
        return integral[d,b]-integral[c,b]-integral[d,a]+integral[c,a]
    if kind==5:
        # Site the pier at the low bank, with open water at the moored hulls.
        u,v = np.meshgrid(np.arange(-36,37),np.arange(-36,37))
        score = None
        for k,(dx,dy) in enumerate(DIRECTIONS):
            if idx==269 and k!=2:
                continue
            sea = count(u+dx*13,v+dy*13,10)/441
            bank = count(u-dx*6,v-dy*6,6)/169
            height = heights[72+v,72+u]
            cost = np.hypot(u,v)+45*(1-sea)+18*bank+height*550+4*(k!=turn)
            cost += np.maximum(0,heights[72+v-dy*5,72+u-dx*5]-.028)*500
            j,i = np.unravel_index(cost.argmin(),cost.shape)
            result = (cost[j,i],int(u[j,i]),int(v[j,i]),k)
            if score is None or result<score:
                score = result
        _,dx,dy,turn = score
        if idx==269:
            dx,dy = 16,11
        return dx,dy,turn,'fort',1.
    u,v = np.meshgrid(np.arange(-23,24),np.arange(-23,24))
    full = [31,31,31,25,18][kind]
    clearance = np.zeros_like(u)
    for r in range(1,full+1):
        clearance[count(u,v,r)==0] = r
    score = (full-clearance)*1.85 + np.hypot(u,v)
    score[clearance==0] += 500
    j,i = np.unravel_index(score.argmin(),score.shape)
    dx,dy = int(u[j,i]),int(v[j,i])
    if idx==206:
        dx,dy = 0,-9
        i,j = dx+23,dy+23
    fit = int(clearance[j,i])
    if fit<1 or count(dx,dy,fit):
        raise ValueError(f'No dry anchor for {idx}')
    scale = min(1.,int(fit*100/full)/100)
    coastal = bool((patch[54:90,54:90,2]>128).mean()>.08)
    if kind==4:
        style = 'village'
    elif kind==3:
        style = 'portTown' if coastal and idx not in (205,206) else 'inlandTown'
    elif idx in (81,82,78):
        style = 'plainCastle'
    elif idx==85 or heights[72+dy,72+dx]>1.28:
        style = 'hillCastle'
    else:
        style = 'portCastle' if coastal else 'plainCastle'
    return dx,dy,turn,style,scale


def build(log,chart):
    world = json.loads((ROOT/'world.json').read_bytes())
    rows = {}
    for line in log.read_text('utf-8-sig').splitlines():
        if 'SET|1560|' not in line:
            continue
        key,kind,name,*attrs = line.split('SET|1560|')[1].split('|')
        if int(key) in rows:
            raise ValueError(key)
        rows[int(key)] = kind,name,dict(s.split(':',1) for s in attrs)
    directions = defaultdict(dict)
    for a,b,weight,path in world['edges']:
        for src,dst,(x,y),(u,v) in [(a,b,*path[:2]),(b,a,path[-1],path[-2])]:
            directions[src][dst] = (weight,DIRECTIONS.index((u-x,v-y)))
    records = []
    for idx,_,kind,x,y in world['places']:
        family,name,stats = rows[idx]
        if family!='城城城町里砦'[kind]:
            raise ValueError(idx)
        if idx in PORTS:
            ax,ay = PORTS[idx]
            dx,dy,turn,style,scale = 0,0,0,'portTown',.55 if idx==245 else 1.
        else:
            if (x,y)!=(int(stats['横']),int(stats['纵'])):
                raise ValueError(idx)
            adj = directions[idx]
            gate = GATES.get(idx,min(adj,key=adj.get))
            dx,dy,turn,style,scale = place(idx,kind,x,y,gate,adj[gate][1])
        name = name.translate(GLYPHS)+'城寺馆町里砦'[kind]
        records.append(dict(id=idx,name=name,size=int(stats['规模']),owner=stats['势力'].translate(GLYPHS),
                            province=stats['国'].translate(GLYPHS),region=stats['地'],turn=turn,style=style,
                            dx=dx,dy=dy,scale=scale,chart=PORTS.get(idx)))
    if sorted(s['id'] for s in records)!=list(range(1,275)):
        raise ValueError('Incomplete atlas')
    for i in range(2):
        # Lossless format conversion only. Preserve original dimensions and pixels.
        with Image.open(chart/f'{i:03}.dds') as image:
            if image.size!=(1920,1464):
                raise ValueError('Unexpected NANKAIMAP chart size')
            image.save(ROOT/f'nankai-{i}.webp',lossless=True)
    (ROOT/'settlements-1560.json').write_text(json.dumps(records,ensure_ascii=False,indent=1)+'\n','utf8')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log',type=Path)
    parser.add_argument('chart',type=Path)
    args = parser.parse_args()
    build(args.log,args.chart)

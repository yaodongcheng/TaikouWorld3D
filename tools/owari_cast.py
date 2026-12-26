"""Pack only local field actors. No model or generated mesh goes into release."""
import base64
import hashlib
from io import BytesIO
from PIL import Image
import json
import os
from actor_buffers import actor_buffers
import subprocess
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree


def encoded(data):
    return base64.b64encode(data).decode('ascii')


def read_local(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('Unexpected local actor source: ' + str(path))
    return data


def rig_nobunaga(raw, reference):
    # 1936 is a posed-for-binding gallery mesh, not an animated GLB. Its
    # hands, shoulders and knees coincide with the infantry A pose at 94.5%.
    gltf, view, array = actor_buffers(raw)

    tree = cKDTree(reference[:,:3])
    def transfer(pos):
        dist, idx = tree.query(pos, k=12)
        w = 1/(.00005+dist**2)
        weighted = reference[idx,12:16]*w[:,:,None]
        # Combine contributions by joint before truncating to four influences.
        sums = np.zeros((len(pos),56),dtype='f4')
        np.add.at(sums,(np.arange(len(pos))[:,None,None],reference[idx,8:12].astype(int)),weighted)
        joints = np.argsort(-sums,axis=1)[:,:4]
        weights = np.take_along_axis(sums,joints,axis=1)
        weights /= weights.sum(1,keepdims=True)
        return joints,weights

    vertices,indices,offset = [],{},0
    for i,m in enumerate(gltf['meshes']):
        # Exclude the preview's loose local-space cloth pieces, eye glare
        # overlays, duplicate hair and degenerate material anchors.
        if i in (3,4,5,6,7,9,12,15,16,23,24,26):
            continue
        p = m['primitives'][0]
        a = {k:array(v) for k,v in p['attributes'].items()}
        pos = a['POSITION']*.945
        joints,weights = transfer(pos)
        if i>=19:
            joints[:]=11
            weights[:]=[1,0,0,0]
        # Keep each lower leg on its own side of the narrow boot gap.
        if i in (11,13,14):
            left = i==11
            t = np.clip((pos[:,1]-.09)/.11,0,1)
            joints[:]=[4 if left else 5,6 if left else 7,0,0]
            weights[:]=np.column_stack((t,1-t,t*0,t*0))
        vertices.append(np.column_stack((pos,a['NORMAL'],a['TEXCOORD_0'],joints,weights)))
        indices.setdefault(p['material'],[]).append(array(p['indices']).ravel().astype('i4')+offset)
        offset+=len(pos)
    textures={}
    for k in indices:
        slot=gltf['materials'][k]['pbrMetallicRoughness']['baseColorTexture']['index']
        img=gltf['images'][gltf['textures'][slot]['source']]
        textures[k]='data:'+img['mimeType']+';base64,'+encoded(view(img['bufferView']))
    return pack('a01_1936',np.vstack(vertices),{i:np.concatenate(v) for i,v in indices.items()},textures)


def pack(name,rows,indices,textures):
    if (not np.isfinite(rows).all() or np.max(rows[:,8:12])>=56 or np.min(rows[:,8:12])<0
            or not np.allclose(rows[:,12:16].sum(1),1,atol=.001)):
        raise ValueError('Invalid skin '+name)
    groups=[]
    for slot,idx in indices.items():
        if idx.min()<0 or idx.max()>=len(rows) or len(idx)%3:
            raise ValueError('Invalid triangles '+name)
        groups.append(dict(indices=encoded(idx.astype('<u4')),map=textures[slot],slot=int(slot)))
    print('Field actor',name,len(rows),'vertices',sum(len(v) for v in indices.values())//3,'triangles')
    return dict(name=name,vertices=encoded(rows[:,:16].astype('<f4')),groups=groups)


def map_company(field):
    """Reduce the same skinned actors for the sand table. Preserve palette indices."""
    result={}
    for key,spacing in [('oda',.026),('foot',.038)]:
        source=field[key]
        rows=np.frombuffer(base64.b64decode(source['vertices']),'<f4').reshape(-1,16)
        # Sample the original albedo at the exported UVs before merging seams.
        rgb=np.zeros((len(rows),3),'f4')
        faces=[]
        for g in source['groups']:
            ids=np.frombuffer(base64.b64decode(g['indices']),'<u4')
            ix=np.unique(ids)
            with Image.open(BytesIO(base64.b64decode(g['map'].split(',')[1]))) as im:
                sheet=np.asarray(im.convert('RGB'))
                uv=((rows[ix,6:8]%1)*im.size).astype(int)
                rgb[ix]=sheet[uv[:,1],uv[:,0]]/255
            faces.append(ids.reshape(-1,3))
        cells=np.rint(rows[:,:3]/spacing).astype('i4')
        _,rep,index,counts=np.unique(cells,axis=0,return_inverse=True,return_index=True,return_counts=True)
        index=index.ravel()
        if len(rep)>=65536:
            raise ValueError('Map actor exceeds index range')
        data=np.zeros((len(rep),24),'<f4')
        data[:,8:16]=rows[rep,8:16]
        data[:,16]=2
        for column,values in [(0,rows[:,:6]),(20,rgb)]:
            part=data[:,column:column+values.shape[1]]
            np.add.at(part,index,values)
            part/=counts[:,None]
        triangles=index[np.vstack(faces)]
        a,b,c=triangles.T
        triangles=triangles[(a!=b)&(b!=c)&(a!=c)]
        _,keep=np.unique(np.sort(triangles,axis=1),axis=0,return_index=True)
        if not len(keep) or not np.isfinite(data).all():
            raise ValueError('Invalid map actor')
        print('Map actor',source['name'],len(rep),'vertices',len(keep),'triangles')
        result[key]=dict(name=source['name'],data=encoded(data),indices=encoded(triangles[keep].astype('<u2')))
    return result


def field_cast(root):
    labs=root/'labs'
    expected=json.loads((labs/'inputs.json').read_bytes())['front']['inputs']['assets.json']
    army=json.loads(read_local(labs/'front/assets.json',expected))
    mesh=army['meshes'][0]
    rows=np.frombuffer(base64.b64decode(mesh['data']),'<f4').reshape(-1,24)
    faces=np.frombuffer(base64.b64decode(mesh['indices']),'<u2').reshape(-1,3)
    layers=rows[faces,16].astype(int)
    if np.any(layers!=layers[:,0:1]) or len(army['parents'])!=56:
        raise ValueError('Unrecognized infantry layout')
    groups={int(i):faces[layers[:,0]==i].ravel() for i in np.unique(layers)}
    textures={i:'data:image/png;base64,'+army['textures'][i] for i in groups}
    foot=pack('a10_0802',rows,groups,textures)
    default=r'D:\BrainMaker\仁王资产解包分析\export\nioh2\characters\label\glb\1936.glb'
    source=Path(os.environ.get('TAIKOU_NOBUNAGA',default))
    oda=rig_nobunaga(read_local(source,'010b78453dec36342a96a6710ac6d0ed788eeb734ac1cf60e3da1edf6d688fd1'),rows)
    clips={k:army['army'][k] for k in ['hurt','fallBack']}
    poses=json.loads(subprocess.check_output(['node',str(root/'tools/world-motion.mjs'),'--field'],cwd=root))
    clips.update(stand=poses['0'],iai=poses['5003'])
    # Same katana family and directional gait keys used by dojo locomotion.
    matrix=json.loads((root/'labs/elements/dojo-local/arsenal/catalog.json').read_text('utf8'))['matrix']['3664']
    declared=json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {katanaBranches} from './src/combat/armory.mjs';console.log(JSON.stringify(katanaBranches))"],cwd=root))
    if matrix!=declared:
        raise ValueError('Review dojo stance branches and strike windows together')
    actions=[1020,1090,1091,1092,1093,2061,2063,2064,2066]+[
        int(stance)+k for stance in matrix for k in (0,20,21,24,26,28,30,31,32,33)]
    actions.extend(action for groups in matrix.values() for chain in groups for action in chain)
    for action in sorted(set(actions)):
        clip=army['clips']['3664/'+str(action)]
        clips[str(action)]={key:clip[key] for key in ('n','data')}
    for action in [30002,30012,30014,30016]:
        clip=army['clips']['3661/'+str(action)]
        clips[str(action)]={key:clip[key] for key in ('n','data')}
    return dict(oda=oda,foot=foot,parents=army['parents'],bind=army['bind'],clips=clips)

"""Pack only local field actors. No model or generated mesh goes into release."""
import base64
import hashlib
from io import BytesIO
from PIL import Image
import json
import os
from actor_buffers import actor_buffers, mesh_accessors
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


def general_models():
    library = Path(os.environ.get('ASTRA_LIBRARY','D:/Astra/ResourceLibrary'))
    return Path(os.environ.get('TAIKOU_GENERAL',library/'characters/jp-sengoku/packages/general-1.1.0/Models'))


def historical_company(field):
    from career_traveller import tokichiro
    people = historical_armour(field['foot'], ARMOUR)
    # 0/1, 3/4 and 5/6 are alternative shoe, trouser and coat meshes.
    # Combining both levels leaves overlapping faces on the skin.
    folder = general_models()/'J1-a10_0858'/'01'
    digest = hashlib.sha256()
    for path in sorted(folder.rglob('*')):
        if path.is_file():
            digest.update(path.relative_to(folder).as_posix().encode())
            digest.update(hashlib.sha256(path.read_bytes()).digest())
    if digest.hexdigest()!='761245b7cb1870ae17a5e9400e9af9570a17f02e3d1fa891b1f124a0ffb1d3f1':
        raise ValueError('Recheck the general-1.1.0 0858 outfit')
    people['ieyasu'] = costume('0858',[1,2,4,6,7,8])
    people['hideyoshi'] = tokichiro(field['bind'], articulated=True, field_pack=pack)
    return people


# Selected JP56 costumes. Values are original mesh ordinals (0858 uses
# MODEL file numbers), never texture ids. Identity includes face and hair.
# Adjacent armour panels that share an edge with the glove or cuff travel
# together. A missing outer piece is distinct from a missing base garment.
TAILOR = {
    'a01_1996': dict(body=[0,13,14,15,16,17,19], head=[3], arms=[1,2,20],
                     torso=[6], back=[4,5,7], legs=[9,11,12], feet=[8,10]),
    'a01_1936': dict(body=[19,20,21,22,25,27], arms=[0,1,2,18],
                     torso=[10], back=[8], legs=[17], feet=[11,13,14]),
    'J2-a01_0574': dict(body=[8,9,10,29,30,32,36,37], arms=[0,1,2,3,5,27,28,31],
                        head=[12,13,14], torso=[16,17,18,19,20], legs=[26], feet=[21,22,23,24]),
    'J2-a01_0562': dict(body=[0,1,10,11,12,15,16,17], head=[2], back=[5],
                        arms=[6], torso=[7], legs=[9], feet=[8]),
    'J2-a01_0565': dict(body=[0,7,8,26,27,28,31,32,33,34], head=[9], arms=[1,2,3,4,5,6],
                        torso=[11], back=[19], legs=[25], feet=[20,21,22,23]),
    'J2-a01_0577': dict(body=[0,1,11,12,13,19,20], head=[2], arms=[14],
                        torso=[15], back=[7], legs=[16], feet=[8]),
    'J2-a01_1946': dict(body=[0,2,3,4,5,6,7,8,9,12,15,16,17,22], torso=[1,14,19]),
    '0858': dict(body=[7,8], arms=[2], torso=[6], legs=[4], feet=[1])
}


# Eye line and forward depth in millimetres in the final JP56 bind pose.
# Compress only the listed topknot meshes under borrowed helmets. Hair is
# still part of the wearer's identity, never donated with a helmet.
HEAD_FIT = {
    'a01_1996': (1716,109,[13]), 'a01_1936': (1690,97,[22,25]),
    'J2-a01_0574': (1622,91,[9,10]), 'J2-a01_0562': (1626,92,[0,1]),
    'J2-a01_0565': (1610,89,[7,8]), 'J2-a01_0577': (1633,67,[0,1,19]),
    'J2-a01_1946': (1613,101,[]),
    '0858': (1603,56,[7])
}


def garment_ranges(name, cuts, sizes):
    template = TAILOR[name]
    owner = {n:slot for slot,nums in template.items() for n in nums}
    if len(owner) != sum(map(len,template.values())):
        raise ValueError('Multiple owners for a piece of '+name)
    seen, result = set(), {}
    for group,(material,total) in enumerate(sizes.items()):
        start = 0
        for source,count in cuts[material]:
            if source not in owner or count <= 0 or count%3:
                raise ValueError(f'Check {name} mesh {source}')
            result.setdefault(owner[source],[]).append([group,start,count,source])
            seen.add(source)
            start += count
        if start != total:
            raise ValueError('Unassigned triangles in '+name)
    if seen != owner.keys():
        raise ValueError(f'Missing pieces of {name}: {owner.keys()-seen}')
    return result


def costume(number, parts):
    base = general_models()
    folder = base / ('J1-a10_'+number) / '01'
    bones = {'bone_'+str(n): i for i,n in enumerate([*range(1,25),*range(100,132)])}
    verts, indices, textures, layers = [], {}, {}, {}
    offset = 0
    cuts = {}
    for part in parts:
        g = json.loads((folder/f'a10_{number}_MODEL_{part}.gltf').read_bytes())
        _, _, read = mesh_accessors(g, memoryview((folder/g['buffers'][0]['uri']).read_bytes()))
        nodes = g['nodes']
        parents = {child:i for i,n in enumerate(nodes) for child in n.get('children',[])}
        def parent(i):
            while nodes[i]['name'] not in bones and i in parents:
                i = parents[i]
            return bones.get(nodes[i]['name'], 0)
        for n in nodes:
            if 'skin' not in n or 'mesh' not in n:
                continue
            palette = np.array([parent(i) for i in g['skins'][n['skin']]['joints']])
            for face in g['meshes'][n['mesh']]['primitives']:
                if 'baseColorTexture' not in g['materials'][face['material']]['pbrMetallicRoughness']:
                    continue
                pos,norm,uv,joints,w = [read(face['attributes'][k]) for k in
                                        ('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0')]
                w = w.clip(0,1)
                w[w.sum(1)==0,0] = 1
                w /= w.sum(1)[:,None]
                scale = .0108 if number=='0868' else .01
                mapped = palette[np.where(w>0,joints,0)]
                if number=='0868' and part==1 and face['material']==8:
                    # The sleeve rig has a different finger rest pose. Keep each hand on its own wrist.
                    mapped = np.where(mapped>=24, np.where(pos[:,0:1]>0,18,19),mapped)
                verts.append(np.column_stack((pos*scale,norm,uv,mapped,w)))
                tex = g['materials'][face['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
                path = folder/g['images'][g['textures'][tex]['source']]['uri']
                layer = layers.setdefault(path,len(layers))
                if layer not in textures:
                    textures[layer] = 'data:image/png;base64,'+encoded(path.read_bytes())
                faces = read(face['indices']).ravel().astype('i4')+offset
                indices.setdefault(layer,[]).append(faces)
                cuts.setdefault(layer,[]).append((part,len(faces)))
                offset += len(pos)
    return dict(pack(number,np.vstack(verts),{i:np.concatenate(v) for i,v in indices.items()},textures,cuts if number in TAILOR else None),alpha=.32)


# Local general-1.1.0 gallery meshes in bind pose. Remove unplaced cloth
# fragments, duplicate hair cards and corneal reflections. Keep the actual
# face, iris, armour and headpiece. No identity inference from a costume.
ARMOUR = {
    'maeda_toshiie': (574, '39e6525619e5f19de421412522992e3769cc36f591148175871d81faf659fd1d',
                      .952, {4,6,7,11,15,25,33,34,35}, {8,9,10,12,29,30,32,36,37}),
    'shibata': (562, '36d9926fc68e94991c8c5a616eee0a433b7d0e75aee26455ab93b3eb36eccaaf',
                .909, {3,4,13,14}, {0,1,2,10,11,12,15,16,17}),
    'mitsuhide': (565, '33eeff71fe99c0600d650f7729148160c6ee6a718e2fa58429494428ac5c97ec',
                  .945, {10,12,13,14,15,16,17,18,24,29,30}, {7,8,9,26,27,28,31,32,33,34}),
    'yoshimoto': (577, 'eac8c660c3e48eea2030593dc850a171f53b760c633e57bbc9b0e3a5a8deebec',
                  .904, {3,4,5,6,9,10,17,18}, {0,1,2,11,12,13,19,20})
}


# The loose meshes at or below the origin are unplaced gallery variants.
# Keep the long hair with the wearer. Do not add civilians to the army pack.
RESIDENTS = {**ARMOUR,
    'kicho': (1946, 'ee73eba7ced60f46459a35047658d5a00c20f08cdc4a124f05e4318e7de435a5',
              1.024, {10,11,13,18,20,21}, {3,4,5,6,7,8,9,12,15,16,17,22})
}


def historical_armour(foot, people):
    reference = np.frombuffer(base64.b64decode(foot['vertices']),'<f4').reshape(-1,16)
    transfer = skin_transfer(reference)
    actors = {}
    for person in people:
        number, digest, scale, skip, head = RESIDENTS[person]
        models = general_models()
        name = 'J2-a01_%04d'%number
        raw = read_local(models/name/'01'/('%d.glb'%number), digest)
        gltf, view, array = actor_buffers(raw)
        vertices,indices,textures,offset,cuts = [],{},{},0,{}
        for i,mesh in enumerate(gltf['meshes']):
            if i in skip:
                continue
            for p in mesh['primitives']:
                # Several materials share the same large source vertex buffer.
                ids, faces = np.unique(array(p['indices']).ravel(),return_inverse=True)
                attrs = p['attributes']
                pos = array(attrs['POSITION'])[ids]*scale
                joints, weights = transfer(pos)
                if i in head:
                    joints[:] = 11
                    weights[:] = [1,0,0,0]
                else:
                    boots = pos[:,1]<.4
                    ankle = np.where(pos[boots,0]>0,6,7)
                    joints[boots,:2] = np.column_stack((ankle,ankle-2))
                    t = np.clip((pos[boots,1]-.08)/.12,0,1)
                    weights[boots] = np.column_stack((1-t,t,t*0,t*0))
                vertices.append(np.column_stack((pos,array(attrs['NORMAL'])[ids],array(attrs['TEXCOORD_0'])[ids],joints,weights)))
                k = p['material']
                cuts.setdefault(k,[]).append((i,faces.size))
                indices.setdefault(k,[]).append(faces.ravel().astype('i4')+offset)
                offset += len(ids)
                if k not in textures:
                    slot = gltf['materials'][k]['pbrMetallicRoughness']['baseColorTexture']['index']
                    img = gltf['images'][gltf['textures'][slot]['source']]
                    # Limit embedded texture cost for dossiers with several actors.
                    with Image.open(BytesIO(view(img['bufferView']))) as im:
                        im.thumbnail((1536,1536))
                        buf = BytesIO()
                        im.save(buf,format='WEBP',quality=92)
                    textures[k]='data:image/webp;base64,'+encoded(buf.getvalue())
        actors[person] = dict(pack(name,np.vstack(vertices),{i:np.concatenate(v) for i,v in indices.items()},textures,cuts),alpha=.34)
    return actors


def skin_transfer(reference):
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
    return transfer


def rig_nobunaga(raw, reference):
    # 1936 is a posed-for-binding gallery mesh, not an animated GLB. Its
    # hands, shoulders and knees coincide with the infantry A pose at 94.5%.
    gltf, view, array = actor_buffers(raw)

    transfer = skin_transfer(reference)
    vertices,indices,offset,cuts = [],{},0,{}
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
        cuts.setdefault(p['material'],[]).append((i,len(indices[p['material']][-1])))
        offset+=len(pos)
    textures={}
    for k in indices:
        slot=gltf['materials'][k]['pbrMetallicRoughness']['baseColorTexture']['index']
        img=gltf['images'][gltf['textures'][slot]['source']]
        textures[k]='data:'+img['mimeType']+';base64,'+encoded(view(img['bufferView']))
    return pack('a01_1936',np.vstack(vertices),{i:np.concatenate(v) for i,v in indices.items()},textures,cuts)


def pack(name,rows,indices,textures,cuts=None):
    if (not np.isfinite(rows).all() or np.max(rows[:,8:12])>=56 or np.min(rows[:,8:12])<0
            or not np.allclose(rows[:,12:16].sum(1),1,atol=.001)):
        raise ValueError('Invalid skin '+name)
    groups=[]
    for slot,idx in indices.items():
        if idx.min()<0 or idx.max()>=len(rows) or len(idx)%3:
            raise ValueError('Invalid triangles '+name)
        groups.append(dict(indices=encoded(idx.astype('<u4')),map=textures[slot],slot=int(slot)))
    print('Field actor',name,len(rows),'vertices',sum(len(v) for v in indices.values())//3,'triangles')
    actor = dict(name=name,vertices=encoded(rows[:,:16].astype('<f4')),groups=groups)
    if cuts is not None:
        actor['headFit'] = HEAD_FIT[name]
        actor['pieces'] = garment_ranges(name,cuts,{k:len(v) for k,v in indices.items()})
    return actor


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


def field_cast(root, *, nobunaga=None):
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
    source=Path(os.environ.get('TAIKOU_NOBUNAGA',nobunaga or default))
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

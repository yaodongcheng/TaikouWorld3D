"""Local-only 1996 skin. Reuse the checked campaign poses and saddle IK."""
import base64
import hashlib
import io
import os
from pathlib import Path
from actor_buffers import actor_buffers

import numpy as np
from PIL import Image


def tokichiro(bind, *, articulated=False, field_pack=None, model=None):
    default = r'D:\BrainMaker\仁王资产解包分析\export\nioh2\tokichiro\tokichiro_default_skin.glb'
    raw = Path(os.getenv('TAIKOU_TOKICHIRO', model or default)).read_bytes()
    if hashlib.sha256(raw).hexdigest() != '32e8c10b6dac401d9dc5ec9bf2d86f48e67716a84e4c4c93e23d12c68894a2b3':
        raise ValueError('Expected the verified 1996 default skin')
    g, view, array = actor_buffers(raw)

    # Core joints 2..24 correspond to 1..23. Collapse accessory chains to
    # their actual animated ancestor instead of interpreting IDs as pose slots.
    skin = g['skins'][0]
    rest = np.linalg.inv(array(skin['inverseBindMatrices']).reshape(-1,4,4))[:,3,:3]
    rig = np.linalg.inv(np.frombuffer(base64.b64decode(bind), '<f4').reshape(-1,4,4))[:,3,:3]
    scale = rig[1,1]/rest[2,1]
    if np.max(np.abs(rest[2:25]*scale-rig[1:24])) > .003:
        raise ValueError('Traveller bind positions differ')
    parents = {c:i for i,n in enumerate(g['nodes']) for c in n.get('children', [])}
    joints = skin['joints']
    limit = 56 if articulated else 24
    if articulated and np.max(np.abs(rest[25:57]*scale-rig[24:56])) > .003:
        raise ValueError('Traveller finger bind positions differ')
    def core(i):
        while i > limit:
            i = joints.index(parents[joints[i]])
        return max(0, i-1)
    remap = np.array([core(i) for i in range(len(joints))])

    # Single texture, with dedicated quadrants for robe, trousers and face.
    atlas = Image.new('RGBA', (2048,2048))
    slots = {5:(0,0,1024),8:(1024,0,1024),10:(0,1024,512),16:(512,1024,512),
             9:(1024,1024,512),7:(1536,1024,512),1:(0,1536,512),2:(512,1536,512)}
    for i,key in enumerate([0,3,4,6,11,12,13,15]):
        slots[key] = (1024+i%4*256,1536+i//4*256,256)
    for key,(x,y,w) in slots.items():
        with Image.open(io.BytesIO(view(g['images'][key]['bufferView']))) as im:
            layer = im.convert('RGBA')
            if key not in (2,9,13):
                layer.putalpha(255)
            atlas.paste(layer.resize((w,w),Image.Resampling.LANCZOS),(x,y))
    vertices, indices, offset = [], [], 0
    cuts = []
    for number,m in enumerate(g['meshes']):
        prim = m['primitives'][0]
        material = prim['material']
        if material not in slots:
            continue  # transparent eye reflection
        attrs = {k:array(v) for k,v in prim['attributes'].items()}
        pos = attrs['POSITION']*scale
        uv = attrs['TEXCOORD_0']
        x,y,w = slots[material]
        tex = (np.clip(uv,.003,.997)*w+[x,y])/2048
        joint = remap[attrs['JOINTS_0']]
        weights = attrs['WEIGHTS_0'].copy()
        # Mesh 14 contains 53 zero-weight facial vertices. They move rigidly
        # with the head in the absence of the source facial animation.
        missing = weights.sum(1) == 0
        if missing.any():
            if material != 10 or missing.sum() != 53:
                raise ValueError('Unexpected unweighted vertices')
            joint[missing,0] = 11
            weights[missing,0] = 1
        weights /= weights.sum(1,keepdims=True)
        if material == 8:
            # Lower trouser panels have secondary cloth joints in the source.
            # Carry the cuffs with their own knee even on horseback.
            amount = np.clip((.91-pos[:,1])/.33,0,1)
            if articulated:
                # Ease the shared crotch seam into the pelvis as the knees spread.
                amount *= np.clip((np.abs(pos[:,0])+.56-pos[:,1])/.12,0,1)
            rows = np.where(amount>0)[0]
            if articulated:
                joint[amount==0] = [1,0,0,0]
                weights[amount==0] = [1,0,0,0]
            bend = np.clip((.62-pos[rows,1])/.23,0,1)
            hip = np.where(pos[rows,0]>0,2,3)
            joint[rows] = np.stack([hip,hip+2,np.ones(len(rows)),np.zeros(len(rows))],1)
            weights[rows] = np.stack([amount[rows]*(1-bend),amount[rows]*bend,1-amount[rows],np.zeros(len(rows))],1)
        # Reduce fine surface topology while retaining UV seams and skin regions.
        grid = .004 if material in (10,11,15) or (articulated and np.any(joint>=24)) else .013
        cells = np.rint(np.column_stack([pos/grid,uv*50])).astype('i4')
        _,pick,inverse = np.unique(cells,axis=0,return_index=True,return_inverse=True)
        tris = inverse.reshape(-1)[array(prim['indices']).reshape(-1,3)]
        tris = tris[(tris[:,0]!=tris[:,1])&(tris[:,1]!=tris[:,2])&(tris[:,2]!=tris[:,0])]
        cuts.append((number,tris.size))
        indices.append(tris+offset)
        offset += len(pick)
        if field_pack:
            vertices.append(np.column_stack((pos[pick],attrs['NORMAL'][pick],tex[pick],joint[pick],weights[pick])))
            continue
        packed = np.empty((len(pick),22),dtype='u1')
        packed[:,:6] = np.rint(pos[pick]*12000).astype('<i2').view('u1')
        packed[:,6:9] = np.rint(attrs['NORMAL'][pick]*127).astype('i1').view('u1')
        packed[:,9] = 0
        packed[:,10:14] = np.rint(tex[pick]*65535).astype('<u2').view('u1')
        packed[:,14:18] = joint[pick]
        packed[:,18:] = np.rint(weights[pick]*255)
        vertices.append(packed)
    if offset >= 65536:
        raise ValueError(f'1996 needs wider indices ({offset})')
    tex = io.BytesIO()
    atlas.save(tex, 'WEBP', quality=87, method=4)
    enc = lambda a: base64.b64encode(a).decode('ascii')
    print('Career Tokichiro 1996:', offset, 'vertices,', sum(map(len,indices)), 'triangles')
    if field_pack:
        body = field_pack('a01_1996',np.vstack(vertices),{0:np.vstack(indices).ravel()},
                          {0:'data:image/webp;base64,'+enc(tex.getvalue())},{0:cuts})
        return dict(body,alpha=.38)
    from owari_cast import garment_ranges, HEAD_FIT
    pieces = garment_ranges('a01_1996',{0:cuts},{0:sum(v.size for v in indices)})
    return dict(model='a01_1996',pieces=pieces,headFit=HEAD_FIT['a01_1996'],color='data:image/webp;base64,'+enc(tex.getvalue()),
                mesh=dict(packed=enc(np.concatenate(vertices)),indices=enc(np.concatenate(indices).astype('<u2'))))


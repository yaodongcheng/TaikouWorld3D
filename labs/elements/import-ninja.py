"""Convert the local masked shinobi to the lab's 24-float skinned vertex layout."""
from pathlib import Path
import base64
import json
import struct
import sys
import numpy as np

root = Path(sys.argv[1])/'export'
folder = root/'models'/'a18_0204'
src = json.loads((folder/'a18_0204_MODEL_4.gltf').read_bytes())
binary = (folder/src['buffers'][0]['uri']).read_bytes()
base = (root/'motion_lab'/'infantry.glb').read_bytes()
rig = json.loads(base[20:20+struct.unpack_from('<I', base, 12)[0]])
bones = {n['name']:i for i, n in enumerate(rig['nodes'][:56])}


def read(index):
    acc = src['accessors'][index]
    view = src['bufferViews'][acc['bufferView']]
    dtype = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[acc['componentType']]
    channels = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[acc['type']]
    assert 'byteStride' not in view
    offset = view.get('byteOffset',0)+acc.get('byteOffset',0)
    return np.frombuffer(binary,dtype,acc['count']*channels,offset).reshape(-1,channels)


def enc(data):
    return base64.b64encode(data).decode('ascii')


rows, faces = [], []
offset = 0
for node in src['nodes']:
    if 'mesh' not in node:
        continue
    palette = np.array([bones[src['nodes'][k]['name']] for k in src['skins'][node['skin']]['joints']])
    for prim in src['meshes'][node['mesh']]['primitives']:
        assert prim['mode'] == 4 and prim['material'] == 0
        pos, norm, uv, j, w, tangent = [read(prim['attributes'][key]) for key in
            ('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0','TANGENT')]
        w = w.clip(0,1)
        w[w.sum(1)==0,0] = 1
        w /= w.sum(1)[:,None]
        ids = palette[np.where(w>0,j,0)]
        rows.append(np.column_stack((pos*.01,norm,uv,ids,w,np.full(len(pos),10),np.ones((len(pos),3)),tangent)))
        faces.append(read(prim['indices']).astype(int)+offset)
        offset += len(pos)
vertices = np.vstack(rows).astype('<f4')
indices = np.vstack(faces)
assert len(vertices)<65536 and indices.max()<len(vertices) and np.isfinite(vertices).all()
textures = [enc((folder/item['uri']).read_bytes()) for item in src['images']]
asset = dict(model='a18_0204',mesh=dict(data=enc(vertices.tobytes()),indices=enc(indices.astype('<u2').tobytes())),
             color=textures[0],normal=textures[1])
out = Path(__file__).with_name('ninja.local.json')
with out.open('x',encoding='utf8') as f:
    json.dump(asset,f,separators=(',',':'))
print(out.name,len(vertices),'vertices',len(indices)//3,'triangles')

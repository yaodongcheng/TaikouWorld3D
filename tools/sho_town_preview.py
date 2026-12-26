"""Local study only. Repack the supplied town's commercial district, without re-encoding it."""
import base64
import hashlib
import json
import re
import struct
from kiyosu_preview import walking_inputs, pack_walk
from world_preview import local_cast, write_preview

SOURCE = '766a8ffc27459da44f685fb859fdd0738a016ca25eab76e5ac387c4db4fcdea7'


def district(source):
    blob = source.read_bytes()
    if hashlib.sha256(blob).hexdigest() != SOURCE:
        raise ValueError('Expected the reviewed sho_town_a.glb export')
    size = struct.unpack_from('<I',blob,12)[0]
    doc = json.loads(blob[20:20+size])
    binary = memoryview(blob)[28+size:]
    # Exclude elevated sets and misplaced nested prefab copies. Preserve complete
    # transforms, including mirrored stalls. Only exact duplicate placements collapse.
    catalog, seen = {}, set()
    for n in doc['nodes']:
        x,y,z = n.get('translation',(0,0,0))
        if not (665<x<1000 and 343<-z<567 and 108<=y<123):
            continue
        idx = n['mesh']
        pose = (*n['translation'],*n.get('rotation',[0,0,0,1]),*n.get('scale',[1,1,1]))
        if (idx,pose) in seen:
            continue
        seen.add((idx,pose))
        catalog.setdefault(idx,[]).append([n['name'],*pose])

    # The loader decodes a single prototype per mesh. Instance transforms are
    # supplied separately to avoid creating thousands of transient scene nodes.
    out = {k:doc[k] for k in ('asset','extensionsUsed','extensionsRequired','samplers')}
    out.update(nodes=[],scenes=[{'nodes':list(range(len(catalog)))}],scene=0)
    remap = {}
    buf = bytearray()
    def keep(kind,i):
        if (kind,i) in remap:
            return remap[kind,i]
        items = out.setdefault(kind,[])
        remap[kind,i] = len(items)
        entry = doc[kind][i].copy()
        items.append(entry)
        if kind=='bufferViews':
            start = entry.get('byteOffset',0)
            entry['byteOffset'] = len(buf)
            buf.extend(binary[start:start+entry['byteLength']])
            buf.extend(b'\0'*(-len(buf)%4))
        if kind=='images':
            entry['bufferView'] = keep('bufferViews',entry['bufferView'])
        if kind=='textures':
            entry['source'] = keep('images',entry['source'])
        if kind=='materials':
            color = entry['pbrMetallicRoughness']['baseColorTexture']
            color['index'] = keep('textures',color['index'])
        if kind=='meshes':
            for part in entry['primitives']:
                draco = part['extensions']['KHR_draco_mesh_compression']
                draco['bufferView'] = keep('bufferViews',draco['bufferView'])
                part['attributes'] = {k:keep('accessors',v) for k,v in part['attributes'].items()}
                part['indices'] = keep('accessors',part['indices'])
                if 'material' in part:
                    part['material'] = keep('materials',part['material'])
        return remap[kind,i]
    for i in catalog:
        out['nodes'].append({'mesh':keep('meshes',i)})
    out['buffers'] = [{'byteLength':len(buf)}]
    meta = json.dumps(out,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    glb = struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON')
    glb += meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf
    records = [[doc['meshes'][i]['name'],items] for i,items in catalog.items()]
    print('District',len(seen),'placements,',len(records),'meshes,',len(out['images']),'images,',
          sum(len(rows) for name,rows in records if 'machiya_house' in name),'machiya,',len(glb),'B')
    return glb,records


def build_study(root,source):
    web,modules,data = walking_inputs(root,local_cast)
    out = root/'dist'
    out.mkdir(exist_ok=True)
    if out.resolve()!=out or out.is_junction() or out.is_symlink():
        raise ValueError('Unexpected preview folder')
    glb,data['district'] = district(source)
    del data['craft']
    jsm = root/'labs/elements/node_modules/three/examples/jsm'
    for path in ('loaders/GLTFLoader','loaders/DRACOLoader','utils/BufferGeometryUtils','utils/SkeletonUtils'):
        js = (jsm/(path+'.js')).read_text('utf8').replace("'../utils/","'utils/")
        # ES modules run from blob URLs. Use the pinned offline WASM URLs passed
        # to setDecoderPath instead of resolving unused defaults against a blob.
        if path.endswith('/DRACOLoader'):
            js = re.sub(r"new URL\( '\.\./libs/draco/[^']+', import.meta.url \)\.toString\(\)","''",js)
        modules[path+'.js'] = js
    for file in ('draco_wasm_wrapper.js','draco_decoder.wasm'):
        data[file] = base64.b64encode((jsm/'libs/draco/gltf'/file).read_bytes()).decode()
    modules['street'] = '\n'.join((web/name).read_text('utf8') for name in ('street.js','sho-town.js','play.js'))
    template = (web/'street.html').read_text('utf8').replace('尾张　清洲町','织丰　商街').replace('清洲町','织丰町')
    template = template.replace('南口','街口').replace('走过布店或旅宿的门帘即可入内。室内自动切换为平视。',
        '按 1 到鱼铺，2 到米铺，3 到开放町屋，4 到长街。按 R 回街口。')
    template = template.replace('<script>','<script type="application/octet-stream" id="district">__GLB__</script>\n<script>')
    html = pack_walk(root,modules,data,template.encode())
    write_preview(out/'sho-town-a.html',html.replace(b'__GLB__',base64.b64encode(glb)))

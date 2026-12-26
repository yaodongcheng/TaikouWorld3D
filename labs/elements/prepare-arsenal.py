"""Build offline practice packs from Motion Lab and the separate P1400 weapon."""
import base64, csv, hashlib, importlib.util, json, re, struct, sys, zlib
from pathlib import Path
import numpy as np

source = Path(sys.argv[1] if len(sys.argv)>1 else r'D:\BrainMaker\仁王资产解包分析')/'export/motion_lab'
out = Path(__file__).resolve().parent/'dojo-local/arsenal'
out.mkdir(parents=True,exist_ok=True)
def rows(name):
    with (source/name).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.reader(f))[1:]
def dump(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))

def kama_sources(records):
    root=source.parents[1]
    decoder=root/'tools/g2a_decode.py'
    if hashlib.sha256(decoder.read_bytes()).hexdigest()!='6ebed8a51bb87e555c59cb5672afe6a500e124eea0c1d302c49fe27855ba71b3':
        raise ValueError('Unexpected G2A decoder')
    spec=importlib.util.spec_from_file_location('g2a_decode',decoder)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    # Sorted by local ID, these runs are the P1400 lookup-table slots
    # joined to the P3673 human roster in archive_01. Validate ID + bytes
    # together: identical durations do not imply interchangeable clips.
    slots=[*range(22,54),*range(55,63),*range(68,107),*range(110,219),*range(222,231),425]
    clips={}
    body_hash,weapon_hash=hashlib.sha256(),hashlib.sha256()
    for row,slot in zip(sorted(records,key=lambda r:int(r[3])),slots,strict=True):
        key=int(row[3])
        body=(root/'export/animations'/row[4]).read_bytes()
        weapon=(root/f'export/animations/a01_1400/a01_1400_anim{slot:02d}.g2a').read_bytes()
        for digest,buf in [(body_hash,body),(weapon_hash,weapon)]:
            digest.update(struct.pack('<I',key))
            digest.update(buf)
            h=module.header(buf)
            if not h or (h['frames'],h['framerate'])!=(int(row[5]),60):
                raise ValueError(f'Invalid kama timing {key}')
        clips[key]=(body,weapon)
    if (body_hash.hexdigest()!='d9597118591408ee0c1b6fda6fc6a76a11dfde4958218202a0727d73bd585e23' or
        weapon_hash.hexdigest()!='06e8169a19ca75bbe1aaaeee4718d975a8a9f67f095a8e651ee9771544106796'):
        raise ValueError('P3673 or P1400 source/slot mismatch')
    return module,clips

def single_curves(buf):
    # A one-key G2A channel can still contain a cubic over the whole clip.
    # The external decoder returns only its initial value. In 2007 and 3007
    # that would lose bone 13's 1 -> 0.1 compensation for bone 31.
    h=g2a.header(buf)
    start=h['checkpoint']
    base=start+h['boneInfoSize']
    n=h['frames']
    for i in range(h['boneInfoCount']):
        entry=g2a.u32(buf,start+4*i)
        bone=(entry>>4)&1023
        off=(base+(entry>>14))&~3
        for _ in range(entry&15):
            code,count,index=struct.unpack_from('<HHI',buf,off)
            if count==1:
                q=struct.unpack_from('<4Q',buf,base+h['timingSize']+32*index)
                if any(q[1:]):
                    values=[g2a.function1(q,f,n) for f in range(n)]
                    if code==0:
                        values=[g2a.function2(v) for v in values]
                    yield bone,code,np.asarray(values)
            off=(off+8+2*count+3)&~3

def kama_motion(key,body,scale):
    raw,weapon=inputs[key]
    n=len(body)
    # Keep the approved 2000 samples identical, down to sub-mm quantization.
    if key!=2000:
        for bone,code,v in single_curves(raw):
            if bone not in human_index:continue
            i=human_index[bone]
            if code==0:body[:,i,3:]=v
            elif code==1:body[:,i,:3]=v*.01
            else:
                assert bone==21 and np.allclose(v,v[:,:1])
                scale=v[:,:1]
    _,tracks=g2a.decode(weapon)
    assert set(tracks)==set(range(1,34))
    if key!=2000:
        for bone,code,v in single_curves(weapon):
            tracks[bone][code]=(None,v)
    data=np.zeros((n,33,7),dtype='<f4')
    for bone,channels in tracks.items():
        assert 0 in channels and (1 in channels or bone in (2,3))
        assert set(channels)<={0,1,2}
        for times,values in channels.values():
            assert len(values) in (1,n)
            assert times is None or np.allclose(times,np.arange(len(values))/60)
        # The weapon has a serial parent chain and uniform scales. Bake
        # inherited scale into each child offset before Astra interpolation.
        xyz=channels[1][1] if 1 in channels else bind_offsets[bone]
        data[:,bone-1,:3]=np.asarray(xyz)*.01*scale
        data[:,bone-1,3:]=channels[0][1]
        if 2 in channels:
            s=np.asarray(channels[2][1])
            assert np.allclose(s,s[:,:1]) and np.min(s)>0
            scale=scale*s[:,:1]
    assert np.isfinite(data).all() and np.allclose(np.linalg.norm(data[:,:,3:],axis=2),1)
    return data

index={a[16].split('/')[1]+'/'+a[7]:a for a in rows('william.csv')}
groups={}
for row in rows('clips.csv'):
    groups.setdefault(row[0],[]).append(row)
g2a,inputs=kama_sources(groups['kama'])
human_index={bone:i for i,bone in enumerate([*range(1,25),*range(100,132)])}
bind_offsets={2:[0,0,0],3:g2a.decode(inputs[5211][1])[1][3][1][1][0]}
matrix={}
for row in rows('stance_matrix.csv'):
    matrix.setdefault(int(row[1]),{})[int(row[3])]=[[int(v) for v in row[i].split(' / ')] for i in [12,13]]
meta={'matrix':matrix,'groups':{},'hashes':{}}
rig=json.loads((out.parents[2]/'front/assets.json').read_bytes())['parents']
for group,records in groups.items():
    assert re.fullmatch('[a-z_]+',group)
    glb=(source/(group+'.glb')).read_bytes()
    end=20+struct.unpack_from('<I',glb,12)[0]
    j=json.loads(glb[20:end])
    nodes=j['nodes'][:56]
    assert [n['name'] for n in nodes]==['bone_'+str(i) for i in [*range(1,25),*range(100,132)]]
    assert [next((i for i,n in enumerate(nodes) if k in n.get('children',[])),-1) for k in range(56)]==rig
    def read(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]
        assert a['componentType']==5126 and 'byteStride' not in v
        width={'VEC3':3,'VEC4':4}[a['type']]
        return np.frombuffer(glb,'<f4',a['count']*width,end+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
    animations={a['extras']['file']:a for a in j['animations']}
    info=meta['groups'][group]=[]
    packed=zlib.compressobj(2); chunks=[]
    for _,tmg,slot,id,file,count,fps,bones,events in records:
        a=animations[file]
        n=int(count)
        assert float(fps)==60 and a['extras']['frames']==n and int(id)==a['extras']['id']
        data=np.tile(np.asarray([v['translation']+v['rotation'] for v in nodes],dtype='<f4'),(n,1,1))
        scale=1
        for ch in a['channels']:
            t=ch['target']
            v=read(a['samplers'][ch['sampler']]['output'])
            assert len(v) in (2,n+1),(group,id,n,len(v))
            if t['path']=='scale':
                if group=='kama':
                    assert t['node']==20 and np.allclose(v,v[:,:1])
                    scale=v[:-1,:1]
                assert np.isfinite(v).all()
            else:
                key=slice(0,3) if t['path']=='translation' else slice(3,7)
                data[:,t['node'],key]=v[:-1]
        if group=='kama':weapon=kama_motion(int(id),data,scale)
        assert np.isfinite(data).all()
        chunks.append(packed.compress(data.tobytes()))
        row=index.get(group+'/'+id)
        if row:assert file==row[17]
        ref=[int(k) for k in re.findall(r'(\d+) WPN_\w+_(?:SWING|STAB|SLASH)',events)]
        info.append([int(id),n,int(tmg)+1,*(row[:6] if row else ['普通兵','','兵种动作',group+' '+id,'待核','']),ref])
        if group=='kama':
            info[-1].append(weapon.shape[1])
            chunks.append(packed.compress(weapon.tobytes()))
    chunks.append(packed.flush())
    script=b'document.currentScript.bank="'+base64.b64encode(b''.join(chunks))+b'"\n'
    (out/(group+'.js')).write_bytes(script)
    meta['hashes'][group]=hashlib.sha256(script).hexdigest()
    print(group,len(info),len(script),flush=True)
assert sum(map(len,meta['groups'].values()))==2524
# The local weapon rack supplies two rigid mesh profiles. Sample its texture
# at vertices for the existing army shader's solid-color material.
from PIL import Image
folder=source.parent/'models/a17_1775'
meta['gear']={}
for part,name,origin in [(0,'blade',[60.2,-103.87,0]),(10,'pole',[61.23,-103.87,-22])]:
    j=json.loads((folder/f'a17_1775_MODEL_{part}.gltf').read_bytes())
    raw=(folder/j['buffers'][0]['uri']).read_bytes()
    def meshbuf(idx,width):
        a=j['accessors'][idx];v=j['bufferViews'][a['bufferView']]
        return np.frombuffer(raw,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],a['count']*width,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
    prim=j['meshes'][0]['primitives'][0];attr=prim['attributes']
    pos=(meshbuf(attr['POSITION'],3)+origin)*.01
    tex=np.asarray(Image.open(folder/j['images'][0]['uri']).convert('RGB'))
    uv=meshbuf(attr['TEXCOORD_0'],2)
    rgb=tex[(uv[:,1]*tex.shape[0]).astype(int)%tex.shape[0],(uv[:,0]*tex.shape[1]).astype(int)%tex.shape[1]]/255
    meta['gear'][name]=[np.column_stack((pos,meshbuf(attr['NORMAL'],3),rgb)).round(6).tolist(),meshbuf(prim['indices'],1).ravel().tolist()]
(out/'catalog.json').write_text(dump(meta),encoding='utf8')

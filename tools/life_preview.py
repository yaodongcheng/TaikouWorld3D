"""Local-only sunrise chapter. Uses the same town, road graph and actor pipeline as the field."""
from pathlib import Path
import gzip, hashlib, json, os, re, subprocess
import numpy as np
from actor_buffers import mesh_accessors
from career_traveller import tokichiro
from career_art import travel_paper
from owari_cast import field_cast, pack
from sortie_preview import town_assets
from visit_preview import dojo_field
from world_preview import uri, write_preview


def costume(number, parts):
    base = Path(os.environ.get('TAIKOU_GENERAL', 'D:/Astra/ResourceLibrary/characters/jp-sengoku/packages/general-1.1.0/Models'))
    folder = base / ('J1-a10_'+number) / '01'
    bones = {'bone_'+str(n): i for i,n in enumerate([*range(1,25),*range(100,132)])}
    verts, indices, textures, layers = [], {}, {}, {}
    offset = 0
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
                    textures[layer] = uri('image/png',path.read_bytes())
                indices.setdefault(layer,[]).append(read(face['indices']).ravel().astype('i4')+offset)
                offset += len(pos)
    return dict(pack(number,np.vstack(verts),{i:np.concatenate(v) for i,v in indices.items()},textures),alpha=.32)


def residents(root):
    actors = field_cast(root)
    actors['clips'].update(json.loads(subprocess.check_output(['node','tools/world-motion.mjs','--life'],cwd=root)))
    actors['hero'] = tokichiro(actors['bind'], articulated=True)
    for key in ['0806','0808','0810']:
        actors[key] = costume(key,[0,1,2,4,5,6])
    actors['0840'] = costume('0840',[1,2,3,5,6,7,8])
    actors['0868'] = costume('0868',[0,1])
    return actors


def road_data(root):
    world = root/'assets/world'
    strokes = (world/'main-roads.gz').read_bytes()
    digest = hashlib.sha256(gzip.decompress(strokes))
    for name in ['world.json','settlements-1560.json','surface/manifest.json']:
        digest.update((world/name).read_bytes())
    return dict(hash=digest.hexdigest(),places=json.loads((world/'world.json').read_bytes())['places'],
                atlas=json.loads((world/'settlements-1560.json').read_bytes()),
                layers=[uri('application/gzip',(world/f'{key}.gz').read_bytes())
                        for key in ['surface/far','fields','main-roads']])


def build_life(root,kiyosu=False):
    out = root/'dist'
    out.mkdir(exist_ok=True)
    if out.resolve()!=out:
        raise ValueError('Unexpected dist directory')
    web = root/'src/web'
    modules, craft, ground, _ = town_assets(root)
    modules.update(dojo_field(root))
    if kiyosu:
        from kiyosu_district import district_module
        modules['kiyosu-district'] = district_module(os.environ.get('ASTRA_LIBRARY','D:/Astra/ResourceLibrary'))
        ground = []
    else:
        modules['kiyosu-district'] = 'export const createDistrict=null'
    engine = root/'node_modules/@astra/engine'
    exports = json.loads((engine/'package.json').read_bytes())['exports']
    for key in ['animation','geometry','motion','input','timeline','audio','cloth','wind','fx']:
        modules['@astra/engine/'+key] = (engine/exports['./'+key]).read_text('utf8')

    def link(file):
        name = file.relative_to(root).as_posix()
        if name in modules:
            return name
        modules[name] = ''
        def dependency(match):
            key = match[1]
            if key.startswith('../towns/') and file.parent==web/'life':
                key = 'towns/'+Path(key).stem
            if key=='../sortie/quarter.mjs':
                key = 'sortie/quarter'
            if key.startswith('@shared/') or key.startswith('@combat/'):
                key = ('../shared/' if key.startswith('@shared/') else '../../combat/')+key.split('/')[1]+'.mjs'
            if key.startswith('.'):
                key = link((file.parent/key).resolve())
            if key not in modules:
                raise ValueError(key)
            return "from '"+key+"'"
        modules[name] = re.sub(r"from '([^']+)'",dependency,file.read_text('utf8'))
        return name
    for name,symbol in [('world/travel','travelRoutes'),('world/settlements','mapSites'),
                        ('shared/utterance','utterance'),('career/traveller','unpackTokichiro')]:
        modules['src/web/'+name+'.js'] = (web/(name+'.js')).read_text('utf8')+'\nexport {'+symbol+'}'
    modules['src/web/world/travel.js'] += "\nimport {createGridPlanner} from '@astra/engine/navigation'\nimport {turnTowards} from '@astra/engine/motion'"
    entry = link(web/'life/main.mjs')
    art = {}
    for path,sha in re.findall(r'\(\.\./\.\./(\.local/.*?jpg)\).*?\x60([a-f0-9]{12})\x60',
                               (root/'docs/design/atlas/EVENTS-01-UI.md').read_text('utf8')):
        key = Path(path).stem
        if key in 'A01 A02 A03 B01 B02 B03 C01 C02 C05 E07 W01'.split():
            raw = (root/'docs'/path).read_bytes()
            if hashlib.sha256(raw).hexdigest()[:12]!=sha:
                raise ValueError('Review art changed '+key)
            art[key] = uri('image/jpeg',raw)
    if len(art)!=11:
        raise ValueError('Missing approved opening art')
    art['paper'] = uri('image/webp',(root/'assets/career/washi.webp').read_bytes())
    samples=root/'labs/elements/dojo-local/nioh'
    steps={k:[uri('audio/wav',(samples/f'WALK_{k}-{i}.wav').read_bytes()) for i in range(2)] for k in 'LR'}
    payload = dict(kiyosu=kiyosu,steps=steps,art=art,craft=craft,ground=ground,roads=road_data(root),actors=residents(root))
    text = json.loads((web/'career/text.json').read_bytes())
    payload['chapter'] = dict(text['2'],title=text['1']['newGame'],intro=text['3'])
    # Local, user-supplied DX-play-01 transcription. Never embed it in a release.
    script = root/'docs/.local/life-dialogue.json'
    if script.exists():
        payload['dialogue'] = json.loads(script.read_text('utf-8-sig'))
        print('DX-play-01 local dialogue',len(payload['dialogue']))
    else:
        print('Local transcription absent, using adapted lines')
    imports = {k:uri('text/javascript',v.encode()) for k,v in modules.items()}
    html = (web/'life/page.html').read_text('utf8').replace('__ENTRY__',entry)
    paper = travel_paper(root).replace('.career{','main{').replace('url("../assets/career/washi.webp")','var(--paper)')
    html = html.replace('__STYLE__',paper+(web/'life/style.css').read_text('utf8'))
    html = html.replace('__MODULES__',json.dumps(dict(imports=imports)))
    html = html.replace('__DATA__',json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
    target = out/('life-kiyosu.html' if kiyosu else 'life.html')
    write_preview(target,html.encode())
    print(target.name,len(html),'characters')

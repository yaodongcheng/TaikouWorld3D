"""Local-only sunrise chapter. Uses the same town, road graph and actor pipeline as the field."""
from pathlib import Path
import gzip, hashlib, json, os, re, subprocess
import numpy as np
from historical_cast import portraits, selected_model
from career_traveller import tokichiro
from career_art import travel_paper
from owari_cast import field_cast, costume, historical_armour
from sortie_preview import town_assets
from visit_preview import dojo_field
from world_preview import uri, write_preview, theater_inputs, theater_css


def residents(root):
    actors = field_cast(root, nobunaga=selected_model('nobunaga'))
    actors['clips'].update(json.loads(subprocess.check_output(['node','tools/world-motion.mjs','--life'],cwd=root)))
    actors['hero'] = tokichiro(actors['bind'], articulated=True, model=selected_model('hideyoshi'))
    actors['people'] = historical_armour(actors['foot'],('maeda_toshiie','shibata','yoshimoto','kicho'))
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


def formation_assets(root):
    # Same local pack fingerprint as the mounted map column. Only rendering
    # data and shader literals cross the lab boundary, never its game loop.
    base = root/'labs/front'
    expected = json.loads((root/'labs/inputs.json').read_bytes())['front']['inputs']['assets.json']
    raw = (base/'assets.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError('Unexpected formation pack')
    data = json.loads(raw)
    allowed = ('bind','parents','army','horse','meshes','textures','normals')
    pack = {k:data[k] for k in allowed}
    pack['army'] = {k:v for k,v in pack['army'].items() if k in
                    ('run','idle','ready','charge','cut','stab','pike','bow','volley','hurt','fallForward','fallSide','fallBack')}
    def shader(source, name):
        return re.search(r'const '+name+r'=`([^`]+)`', source).group(1)
    # Import only the existing field particle shader literals.
    effects = (base/'army.js').read_text('utf8')
    def particle(key, stage):
        block = effects.split('const '+key+'=instances(',1)[1].split('}))',1)[0]
        return re.search(stage+r'Shader:`([^`]+)`',block).group(1)
    pack['billboard'] = particle('wake','vertex')
    pack['dust'] = particle('wake','fragment')
    pack['spark'] = particle('flares','fragment')
    source = (base/'actors.js').read_text('utf8')
    surface = shader((base/'surface.js').read_text('utf8'), 'surfaceModel')
    # Replace the lab's team lacquer with the same garment masks as close combat.
    first = surface.index('  if(!face&&!horse&&id!=5.)')
    last = surface.index('  if(horse)base*=', first)
    surface = surface[:first] + '  base=livery(base,local,id,unitKit);\n' + surface[last:]
    # Match the close actors' overcast fill instead of the lab's hard noon sun.
    surface = surface.replace('vec3 key=vec3(2.08,1.67,1.18);','vec3 key=vec3(.56,.57,.60);')
    # The rank ShaderMaterial writes to the same output as MeshStandardMaterial.
    # Convert once, after linear fog. Keep the bright noon reflection off the hats.
    surface = surface.replace('vec3(1.4,1.12,.8)', 'vec3(.23,.23,.24)')
    output = 'gl_FragColor=vec4(mix(rgb,mist,1.-exp(-d*d)),1.);'
    if surface.count(output) != 1 or 'colorspace_fragment' in surface:
        raise ValueError('Review field colour space on the new material')
    surface = surface.replace(output, output.replace('mix(rgb,', 'mix(rgb*.46,') + '\n#include <colorspace_fragment>\n')
    vertex = shader(source, 'vertexShader')
    if vertex.count('void main(){') != 1:
        raise ValueError('Review field instance layout')
    pack['vertex'] = 'attribute vec4 fieldKit;varying vec4 unitKit;\n'+vertex.replace('void main(){','void main(){unitKit=fieldKit;')
    pack['fragment'] = 'varying vec4 unitKit;\n'+shader(source, 'fragmentShader').replace('${surfaceModel}',surface)
    return pack


def build_life(root,kiyosu=False,*,preview_dir=None):
    out = preview_dir or root/'dist'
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
    for key in ['animation','navigation','terrain','mass','focus','geometry','motion','input','timeline','audio','cloth','wind','fx','effects']:
        modules['@astra/engine/'+key] = (engine/exports['./'+key]).read_text('utf8')

    _, shared, stage_assets, sheets, stage = theater_inputs(root)
    modules.update(shared)
    modules['@owari/theater'] = stage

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
                base = web/'shared' if key.startswith('@shared/') else root/'src/combat'
                key = link(base/(key.split('/')[1]+'.mjs'))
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
    modules['@owari/actors'] = "export * from '"+link(web/'sim/actors.mjs')+"'"
    modules['@owari/interaction'] = "export * from '"+link(web/'sim/interaction.mjs')+"'"
    modules['@combat/spatial'] = "export * from '"+link(root/'src/combat/spatial.mjs')+"'"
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
    from character_audio import character_audio
    actors = residents(root)
    actors['audio'] = character_audio(actors['clips'])
    from owari_cast import pack
    stage_assets['formations'] = formation_assets(root)
    library = Path(os.environ.get('ASTRA_LIBRARY','D:/Astra/ResourceLibrary'))
    stage_assets['okehazama'] = json.loads(subprocess.check_output(
        ['node','tools/okehazama.mjs',str(library.parent)],cwd=root))
    stage_assets['retainer'] = tokichiro(actors['bind'], articulated=True, field_pack=pack, model=selected_model('hideyoshi'))
    payload = dict(stage=stage_assets,kiyosu=kiyosu,art=art,craft=craft,ground=ground,roads=road_data(root),actors=actors)
    text = json.loads((web/'career/text.json').read_bytes())
    payload['chapter'] = dict(text['2'],title=text['1']['newGame'],intro=text['3'])
    payload['chapter']['portraits'] = portraits()
    # Local, user-supplied DX-play-01 transcription. Never embed it in a release.
    script = root/'docs/.local/life-dialogue.json'
    if script.exists():
        payload['dialogue'] = json.loads(script.read_text('utf-8-sig'))
        print('DX-play-01 local dialogue',len(payload['dialogue']))
    court = root/'docs/.local/oda-court.json'
    if court.exists():
        lines = json.loads(court.read_text('utf-8-sig'))
        payload.setdefault('dialogue', {})['court'] = lines
        print('DX-play-02 local dialogue',len(lines))
    else:
        print('Local transcription absent, using adapted lines')
    imports = {k:uri('text/javascript',v.encode()) for k,v in modules.items()}
    html = (web/'life/page.html').read_text('utf8').replace('__ENTRY__',entry)
    paper = travel_paper(root).replace('.career{','main{').replace('url("../assets/career/washi.webp")','var(--paper)')
    html = html.replace('__STYLE__',paper+(web/'life/style.css').read_text('utf8')+sheets+theater_css(root))
    html = html.replace('__MODULES__',json.dumps(dict(imports=imports)))
    html = html.replace('__DATA__',json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
    target = out/('life-kiyosu.html' if kiyosu else 'life.html')
    write_preview(target,html.encode())
    print(target.name,len(html),'characters')
    if preview_dir is None:
        from world_preview import build_world
        from owari_cast import map_company
        build_world(root,career_company=map_company(actors))

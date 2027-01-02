"""Build only the offline world inspector. The Town delivery path is independent."""
import base64
import gzip
import hashlib
import json
import struct
import tempfile
import zlib
import os
import re
import subprocess
from pathlib import Path


def uri(mime, data):
    return 'data:' + mime + ';base64,' + base64.b64encode(data).decode()


def local_hud(root, paper=False):
    """One read-only sprite source for the offline research viewer."""
    atlas = json.loads((root/'assets/world/hud.json').read_bytes())
    if paper:
        # Keep only the placement data. The career HUD draws from the book atlas.
        frames = json.loads((root/'assets/career/washi.json').read_bytes())['frames']
        return json.dumps(dict(frames=atlas['frames'], paper=frames,
                               image='../assets/career/washi.webp'), separators=(',', ':'))
    path = root/'input'/atlas['source']
    if not path.is_file():
        return 'null'
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != atlas['sha256']:
        raise ValueError('Map HUD source changed. Recheck the atlas coordinates.')
    w, h = atlas['size']
    for key, (x, y, width, height) in atlas['frames'].items():
        if not (0 <= x < x+width <= w and 0 <= y < y+height <= h):
            raise ValueError('Invalid map HUD frame: ' + key)
    return json.dumps(dict(frames=atlas['frames'], image=uri('image/png', data)), separators=(',', ':'))


def map_gallop(palette, heights):
    """Soften the front cavalry rig's gallop for the magnified map traveller."""
    # Column-major skin matrices. Measure the muzzle on head joint 7 in bind
    # space, relative to the saddle, so the body's bounce stays in the pose.
    data = list(struct.unpack(f'<{38*58*16}f', palette))
    offsets = []
    for frame in range(24, 38):
        head = (frame*58+7)*16
        def muzzle(axis):
            return data[head+4+axis]*1.554 + data[head+8+axis]*2.062 + data[head+12+axis]
        offsets.append((muzzle(1)-heights[frame], muzzle(2)))
    y0, z0 = (sum(axis)/len(offsets) for axis in zip(*offsets))
    # Translate head, ears, bit and bridle together. Taper through neck and mane.
    weights = {5: .32, 6: .8, 7: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1,
               39: .18, 40: .18, 41: .84, 42: .58, 43: .34, 44: .16}
    for frame, (y, z) in enumerate(offsets, 24):
        for joint, weight in weights.items():
            start = (frame*58+joint)*16
            data[start+13] += (y0-y)*.72*weight
            data[start+14] += (z0-z)*.72*weight
    return struct.pack(f'<{len(data)}f', *data)


def local_cast(root):
    """Only the offline map may embed the player's existing dojo and cavalry data."""
    labs = root/'labs'
    ninja = labs/'elements/ninja.local.json'
    if not ninja.is_file():
        return 'null'
    def checked(path, expected):
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError('Unexpected local map input: ' + str(path))
        return data
    assets = json.loads((labs/'inputs.json').read_bytes())['front']['inputs']
    player = json.loads(checked(ninja, 'aa835a5dbd4c0a373b1914edb4e2c060429b3d2aa8c0250ee63aea63b2d03fb8'))
    army = json.loads(checked(labs/'front/assets.json', assets['assets.json']))
    horse = army['horse']
    # Only stationary and travelling cycles. Leave combat and sound banks out.
    horse['height'] = horse['height'][:38]
    frames = base64.b64decode(horse['palette'])[:38*58*64]
    horse['palette'] = base64.b64encode(map_gallop(frames, horse['height'])).decode()
    if os.getenv('TAIKOU_LEGACY_MOTION') == '1':
        folder = labs/'elements/dojo-local/arsenal'
        catalog = json.loads(checked(folder/'catalog.json', 'fcccf38b9c48562337087cd7536d053274ee5260f565d43124d8acef632cc922'))
        packed = checked(folder/'common.js', catalog['hashes']['common'])
        rows = catalog['groups']['common']
        end = next(i for i,r in enumerate(rows) if r[0] == 30)
        stride = 56*7*4
        block = zlib.decompressobj().decompress(base64.b64decode(packed.split(b'"')[1]), sum(r[1] for r in rows[:end+1])*stride)
        clips = {}
        cursor = 0
        for key, count, package, *_ in rows[:end+1]:
            stop = cursor + count*stride
            if key in (0, 30):
                if package != 3661 or len(block) < stop:
                    raise ValueError('Invalid map locomotion clip')
                clips[str(key)] = dict(n=count, data=base64.b64encode(block[cursor:stop]).decode())
            cursor = stop
    else:
        clips = json.loads(subprocess.check_output(
            ['node', str(root/'tools/world-motion.mjs')], cwd=root))
    if len(clips) != 2 or len(army['parents']) != 56 or player['model'] != 'a18_0204':
        raise ValueError('Map traveller rig mismatch')
    mats = json.loads(checked(labs/'front/mats.json', assets['mats.json']))
    materials = [mats[name][kind] for name in ('rock_wall_03','weathered_planks','brown_mud_03','forest_ground_04')
                 for kind in ('color','normal','armh')]
    return json.dumps(dict(player=player, horse=horse, parents=army['parents'], bind=army['bind'],
                           clips=clips, coats=army['textures'][16:20], relief=army['normals'][16:20],
                           materials=materials), separators=(',', ':'))


def theater_inputs(root):
    # Both entry points use the same 3D encounter, combat sounds and equipment HUD.
    sim = root/'src/web/sim'
    from kiyosu_preview import walking_inputs
    from visit_preview import dojo_field
    from career_art import travel_paper
    street, modules, materials = walking_inputs(root, lambda _: 'null')
    modules.update(dojo_field(root))
    modules['@shared/field-status'] = (root/'src/web/shared/field-status.mjs').read_text('utf8')
    modules['@shared/field-actions'] = (root/'src/web/shared/field-actions.mjs').read_text('utf8')
    modules['dojo-meters'] = (root/'src/web/shared/dojo-hud.js').read_text('utf8')
    modules['@owari/interaction'] = (sim/'interaction.mjs').read_text('utf8')
    # Share the map's crest painter with the field, without map HUD state or chart textures.
    flags = (sim.parent/'world/standards.js').read_text('utf8')
    modules['@owari/crests'] = 'export '+flags[flags.index('function paintCrest('):flags.index('function flagIcon(')]
    modules['@owari/standards'] = (sim/'standards.mjs').read_text('utf8')
    career = sim.parent/'career'
    modules['@owari/utterance'] = 'export '+(root/'src/web/shared/utterance.js').read_text('utf8')
    palette = (root/'labs/elements/dojo-local/hud.rgb').read_bytes()
    if hashlib.sha256(palette).hexdigest() != '25bf7013c83ad70f8a52e4bc8e8985403e77fefe89884277528caa0459acafe2':
        raise ValueError('Wrong dojo meter palette')
    materials['hudRGB'] = base64.b64encode(palette).decode()
    slices = travel_paper(root).replace('url("../assets/career/washi.webp")','var(--sheet)')
    materials['fieldCSS'] = slices.replace('.career{',':host{') + (career/'field.css').read_text('utf8')
    materials['combatAudio'] = json.loads(subprocess.check_output(
        ['node','../../tools/combat-audio.mjs'],cwd=root/'labs/elements'))
    stage = (street/'street.js').read_text('utf8')
    stage = stage.replace('document.body.prepend(canvas)', 'host.prepend(canvas)')
    stage = stage.replace('const assets=window.streetAssets', "const assets=provided??JSON.parse($('owari-materials').textContent)")
    imports_end = stage.index('const $=')
    stage = stage[:imports_end] + '\nexport async function theater(host,provided){\n' + stage[imports_end:]
    stage += (street/'trees.js').read_text('utf8')
    stage += (sim/'field.js').read_text('utf8')
    return street, modules, materials, slices, stage


def theater_css(root):
    career = root/'src/web/career'
    washi = (career/'washi.css').read_text('utf8')
    return (washi[washi.index('.adventure.career .court .leaf .utterance,'):washi.index('.career .court iframe.still')]
            + (root/'src/web/shared/field-status.css').read_text('utf8')
            + (root/'src/web/shared/field-actions.css').read_text('utf8')
            + (root/'src/web/sim/field.css').read_text('utf8'))


def page(root, tile_dir=None, *, visit=None, cast_source=local_cast, paper_hud=False, owari=False, career_company=None):
    web = root/'src/web/world'
    assets = root/'assets/world'
    meta = json.loads((assets/'world.json').read_bytes())
    atlas = json.loads((assets/'settlements-1560.json').read_bytes())
    if [s['id'] for s in atlas] != list(range(1,275)) or [s[0] for s in meta['places']] != list(range(1,275)):
        raise ValueError('Expected all 274 settlement IDs')
    meta['atlas'] = atlas
    engine = root/'node_modules/@astra/engine'
    pkg = json.loads((engine/'package.json').read_bytes())
    lock = json.loads((root/'package-lock.json').read_bytes())
    if pkg['version'] != lock['packages']['node_modules/@astra/engine']['version']:
        raise ValueError('Unexpected engine version')
    imports = {pkg['name'] + key[1:]: uri('text/javascript', (engine/path).read_bytes())
               for key, path in pkg['exports'].items() if key in ('./core', './input', './webgl', './navigation', './assembly', './animation',
                                                                  './motion', './terrain', './environment', './water', './resources',
                                                                  './simulation', './geometry', './timeline')}
    imports['@shared/character-control'] = uri('text/javascript',(web.parent/'shared/character-control.mjs').read_bytes())
    imports['#astra-human'] = uri('text/javascript',(root/'vendor/.local/human-2.mjs').read_bytes())
    imports['@shared/character-render'] = uri('text/javascript',(web.parent/'shared/character-render.mjs').read_bytes())
    if visit and '@astra/engine/flipbook' in visit[1]:
        imports['@astra/engine/flipbook'] = uri('text/javascript', (engine/pkg['exports']['./flipbook']).read_bytes())
    def load(name):
        content = (assets/name).read_bytes()
        if hashlib.sha256(content).hexdigest() != meta['hashes'][name]:
            raise ValueError('Stale world data: ' + name)
        return content
    html = (web/'world.html').read_text('utf8')
    if career_company is not None:
        group = json.dumps(career_company,separators=(',',':')).replace('<',r'\u003c')
        html = html.replace('__SURFACE__','<script type="application/json" id="map-company">'+group+'</script>__SURFACE__')
    manifest = json.loads((assets/'surface/manifest.json').read_bytes())
    if tile_dir is not None:
        # Raw gzip payloads use .bin to prevent transparent HTTP decompression.
        meta['surfacePages'] = {name: base64.b64encode(bytes.fromhex(digest)).decode()
                                for name, digest in manifest['files'].items()}
    if (manifest['source'] != meta['inputs']['art'] or
            manifest['heightSource'] != meta['hashes']['fields.gz']):
        raise ValueError('Stale surface. Run python -B tools/world_surface.py')
    currents = (assets/'current.gz').read_bytes()
    raw = gzip.decompress(currents)
    if len(raw)!=32+1980*1260*3 or raw[:32].hex()!=manifest['files']['far']:
        raise ValueError('Stale currents. Run python -B tools/world_currents.py')
    roads = (assets/'main-roads.gz').read_bytes()
    survey = gzip.decompress(roads)
    if (len(survey)!=64+3960*2520*3 or survey[:32].hex()!=manifest['source']
            or survey[32:64].hex()!=manifest['heightSource']):
        raise ValueError('Stale roads. Run python -B tools/world_roads.py')
    def tiles():
        for name, checksum in manifest['files'].items():
            data = (assets/'surface'/(name+'.gz')).read_bytes()
            if hashlib.sha256(data).hexdigest() != checksum:
                raise ValueError('Damaged terrain tile: '+name)
            if tile_dir is not None:
                target = tile_dir/(checksum+'.bin')
                if target.is_symlink():
                    raise ValueError('Unexpected tile link')
                if target.exists():
                    if target.read_bytes() != data:
                        raise ValueError('Unexpected terrain cache contents: '+name)
                else:
                    with target.open('xb') as dst:
                        dst.write(data)
                continue
            yield b'<script type="application/octet-stream" id="data-'+name.encode()+b'">'
            yield base64.b64encode(data)
            yield b'</script>'
    review_css, review_js = visit or ('', '')
    if not visit:
        sim = web.parent/'sim'
        combat = root/'src/combat'
        parts = ['armory', 'exchange', 'spatial', 'swordplay', 'melee']
        if owari:
            parts += ['character-motion', 'character-pose', 'character-audio', 'locomotion', 'kama', 'blade', 'duel', 'pose', 'sound', 'effects']
            imports['@astra/engine/effects'] = uri('text/javascript', (engine/pkg['exports']['./effects']).read_bytes())
            imports['@astra/engine/audio'] = uri('text/javascript', (engine/pkg['exports']['./audio']).read_bytes())
            for key in ('wind', 'cloth'):
                imports['@astra/engine/'+key] = uri('text/javascript', (engine/pkg['exports']['./'+key]).read_bytes())
        for name in ('tactics','encounter','owari'):
            source = (root/'src/ai'/(name+'.mjs')).read_text('utf8')
            source = source.replace("from './tactics.mjs'", "from '@ai/tactics'").replace("from '../combat/exchange.mjs'", "from '@combat/exchange'")
            imports['@ai/'+name] = uri('text/javascript', source.encode())
        for name in parts:
            source = (combat/(name+'.mjs')).read_text('utf8').replace("from '../ai/encounter.mjs'", "from '@ai/encounter'")
            source = re.sub(r"from '\./([\w-]+)\.mjs'", r"from '@combat/\1'", source)
            imports['@combat/'+name] = uri('text/javascript', source.encode())
        for name in ('scenario', 'battle', 'signals', 'corps', 'personal', 'world', 'formations', 'desk'):
            source = (sim/(name+'.mjs')).read_text('utf8').replace("from '../../ai/owari.mjs'", "from '@ai/owari'")
            source = re.sub(r"from '\./(\w+)\.mjs'", r"from '@owari/\1'", source)
            source = re.sub(r"from '\.\./\.\./combat/([\w-]+)\.mjs'", r"from '@combat/\1'", source)
            imports['@owari/'+name] = uri('text/javascript', source.encode())
        review_js = "\nimport {campaignDesk} from '@owari/desk'\n"
        fingerprint = hashlib.sha256(survey)
        for filename in ('world.json','settlements-1560.json','surface/manifest.json'):
            fingerprint.update((assets/filename).read_bytes())
        meta['owariHash'] = fingerprint.hexdigest()
        meta['owariPlay'] = owari
        if owari:
            checks = ['tests/owari-interaction.test.mjs', 'tests/owari-companies.test.mjs']
            subprocess.run(['node','--test',*checks],cwd=root,check=True)
            street, modules, materials, slices, stage = theater_inputs(root)
            imports.update({key: uri('text/javascript', value.encode()) for key,value in modules.items()})
            from owari_cast import field_cast, map_company, historical_company
            from character_audio import character_audio
            materials['field'] = field_cast(root)
            materials['actionAudio'] = character_audio(materials['field']['clips'])
            materials['field']['people'] = historical_company(materials['field'])
            company = json.dumps(map_company(materials['field']), separators=(',', ':'))
            html = html.replace('__SURFACE__','<script type="application/json" id="map-company">'+company+'</script>__SURFACE__')
            # Keep binary payloads out of the import URL. Each relative module
            # resolution would otherwise parse a multi-megabyte referring URL.
            payload = json.dumps(materials, separators=(',', ':')).replace('<', r'\u003c')
            html = html.replace('__SURFACE__','<script type="application/json" id="owari-materials">'+payload+'</script>__SURFACE__')
            imports['@owari/actors'] = uri('text/javascript',(sim/'actors.mjs').read_bytes())
            imports['@combat/weapon-mesh'] = uri('text/javascript',(combat/'weapon-mesh.mjs').read_bytes())
            imports['@owari/theater'] = uri('text/javascript',stage.encode())
        review_css = (sim/'desk.css').read_text('utf8')
        if owari:
            review_css += slices + theater_css(root)
        paper = root/'assets/career'
        if (paper/'washi.webp').is_file():
            sheet = json.loads((paper/'washi.json').read_bytes())
            W, H = sheet['width'], sheet['height']
            review_css += '\n#owari{--sheet:url(' + uri('image/webp', (paper/'washi.webp').read_bytes()) + ');'
            for name in ('cloth','folio','memo','normal','focus','rule','sumi'):
                x,y,w,h = (sheet['frames'][name][k] for k in ('x','y','w','h'))
                review_css += f'--{name}:var(--sheet) {100*x/(W-w):.6f}% {100*y/(H-h):.6f}% / {100*W/w:.6f}% {100*H/h:.6f}% no-repeat;'
            review_css += '}'
    if visit:
        html = html.replace('<a id="openOwari" href="?owari=1">尾张一日</a>', '')
    for token, data in [('STYLE', '\n'.join((web/file).read_text('utf8') for file in ('world.css','hud.css')) + review_css),
                        ('IMPORTS', json.dumps(dict(imports=imports))),
                        ('SCRIPT', '\n'.join((web/file).read_text('utf8') for file in
                                             ['landscape.js', 'growth.js', 'town-link.js', 'kiyosu.js', 'miniatures.js',
                                              'settlements.js', 'standards.js', 'ocean.js', 'surface.js', 'forest.js',
                                              'travel.js', 'map-cast.js', 'traveller.js', 'hud.js', 'campaign.js', 'world.js']) + review_js),
                        ('HUDATLAS', local_hud(root, paper_hud)),
                        ('LOCALCAST', cast_source(root)),
                        ('CHARTS', json.dumps([uri('image/webp',(assets/f'nankai-{i}.webp').read_bytes()) for i in range(2)])),
                        ('CURRENT',base64.b64encode(currents).decode()),
                        ('MAINROADS',base64.b64encode(roads).decode()),
                        ('META', json.dumps(meta).replace('<', r'\u003c')),
                        ('FIELDS', base64.b64encode(load('fields.gz')).decode()),
                        ('REFERENCE', uri('image/webp', load('reference.webp')))]:
        key = '__'+token+'__'
        if html.count(key) != 1:
            raise ValueError(key)
        html = html.replace(key, data)
    head, tail = html.encode('utf8').split(b'__SURFACE__')
    return b''.join((head,*tiles(),tail))


def write_preview(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
    try:
        tmp.write_bytes(data)
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)
    print('Built dist/'+path.name, len(data), hashlib.sha256(data).hexdigest())


def build_world(root, split=False, owari=False, *, career_company=None):
    from kiyosu_preview import walking_page
    out = root/'dist'
    out.mkdir(exist_ok=True)
    if out.resolve() != out or out.is_junction() or out.is_symlink():
        raise ValueError('Unexpected dist directory')
    if owari:
        write_preview(out/'太阁世界.html',page(root,owari=True))
        return
    write_preview(out/'kiyosu.html',walking_page(root,local_cast))
    if split:
        tiles = out/'world-tiles'
        tiles.mkdir(exist_ok=True)
        if tiles.resolve() != tiles or tiles.is_junction() or tiles.is_symlink():
            raise ValueError('Unexpected terrain directory')
        write_preview(out/'world-split.html',page(root,tiles))
        return
    catalog = (root/'src/web/world/hud-library.html').read_text('utf8')
    atlas = (root/'assets/world/hud.json').read_text('utf8').replace('<', r'\u003c')
    write_preview(out/'world.html', page(root,career_company=career_company))
    write_preview(out/'world-ui.html', catalog.replace('__ATLAS__', atlas).encode('utf8'))

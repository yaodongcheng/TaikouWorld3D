"""Build the local walking scene. No map ground, horse or combat packages here."""
import base64
import gzip
import hashlib
import json
import re


def dojo_hud_css(root):
    """Use the dojo field UI without embedding its battle screens or artwork."""
    blocks = []
    for sheet, selectors in (
        ('docs/ui/night-raid/review.css', ('*','body','kbd','.field:after','.fieldnav',
            '.guideHead','.guideHead h1','.guideHead span','.map','.map span',
            '.map:nth-child(odd)','.map.headings','.guide p')),
        ('labs/elements/raid.css', ('#talk','#talk h3','#talk div','#talk kbd','#talk small','#caption')),
    ):
        css = (root / sheet).read_text('utf8')
        for selector in selectors:
            match = re.search(r'(?m)^' + re.escape(selector) + r'\s*\{[^{}]*\}', css)
            if not match or 'url(' in match[0]:
                raise ValueError(f'Check dojo selector {selector} in {sheet}')
            blocks.append(match[0])
    return '\n'.join(blocks).encode()


def scene_modules(root, public_entries):
    engine = root / 'node_modules/@astra/engine'
    lock = json.loads((root / 'package-lock.json').read_bytes())['packages']
    pkg = json.loads((engine / 'package.json').read_bytes())
    if pkg['version'] != lock['node_modules/@astra/engine']['version']:
        raise ValueError('Unpinned Astra')
    # Same renderer and hashes as labs/three.mjs. No dependency on the engine checkout.
    lab = root / 'labs/elements'
    three = lab / 'node_modules/three'
    if (json.loads((lab/'package-lock.json').read_bytes())['packages']['node_modules/three']['version']
            != '0.188.0' or json.loads((three/'package.json').read_bytes())['version'] != '0.188.0'):
        raise ValueError('Expected the offline Three r188 installation in labs/elements')
    def source(name, sha):
        data = (three/'build'/name).read_bytes()
        if hashlib.sha256(data).hexdigest() != sha:
            raise ValueError(name)
        return data.decode('utf8')
    modules = {
        'three/core': source('three.core.js','d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7'),
        'three': '/*'+(three/'LICENSE').read_text('utf8')+'*/\n'+source(
            'three.module.js','39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d'
        ).replace("from './three.core.js'","from 'three/core'")
    }
    for k in public_entries:
        modules['@astra/engine/'+k] = (engine/pkg['exports']['./'+k]).read_text('utf8')
    modules['#astra-human'] = (root/'vendor/.local/human-2.mjs').read_text('utf8')
    return modules


def walking_inputs(root, local_cast):
    web = root / 'src/web/kiyosu'
    modules = scene_modules(root, ('controls','animation','assembly'))
    modules['@shared/character-render'] = (root/'src/web/shared/character-render.mjs').read_text('utf8')
    modules['@shared/character-control'] = (web.parent/'shared/character-control.mjs').read_text('utf8')
    raw = (root/'labs/front/mats.json').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=json.loads((root/'labs/inputs.json').read_bytes())['front']['inputs']['mats.json']:
        raise ValueError('Unexpected materials')
    mats = json.loads(raw)
    data = {k:[mats[name][a] for a in ('color','normal')] for k,name in
            zip(('wood','soil','rock','moss'),('weathered_planks','brown_mud_03','rock_wall_03','forest_ground_04'))}
    data['craft'] = 'data:image/webp;base64,'+base64.b64encode(
        (root/'assets/materials/kiyosu-craft.webp').read_bytes()).decode()
    cast = json.loads(local_cast(root))
    if cast:
        data['hero'] = {k:cast[k] for k in ('parents','bind','clips')}
        if 'tokichiro' in cast:
            data['tokichiro'] = cast['tokichiro']
        data['hero'].update({k:cast['player'][k] for k in ('mesh','color')})
    return web, modules, data


def walking_page(root, local_cast, *, visit=None, career=False):
    web, modules, data = walking_inputs(root, local_cast)
    layout = (root/'docs/art/kiyosu-1560/town/layout.js').read_text('utf8')
    town = ('../career/lane.js',) if career else ('machiya.js','buildings.js','landscape.js','locations.js')
    modules['street'] = '\n'.join(['' if career else layout]+[(web/name).read_text('utf8') for name in
        ('street.js','collision.js','trees.js',*town,'play.js')])
    template = (web/'street.html').read_bytes()
    if career:
        from career_art import seller
        seller(root, modules, data)
    if visit:
        css, script, field_modules = visit
        modules.update(field_modules)
        template = template.replace(b'</style>', css.encode()+b'</style>')
        modules['street'] += script
    return pack_walk(root,modules,data,template)


def pack_walk(root,modules,data,template):
    body = json.dumps([modules,data],ensure_ascii=False,separators=(',',':')).encode()
    payload = base64.b64encode(gzip.compress(body,compresslevel=6,mtime=0))
    template = template.replace(b'__DOJO_HUD__', dojo_hud_css(root))
    return template.replace(b'__STREET__',payload)


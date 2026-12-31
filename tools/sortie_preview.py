"""Build a separate local event review without changing the Town delivery."""
import json
import hashlib
import subprocess
from world_preview import page, uri, write_preview
from kiyosu_preview import scene_modules


def town_assets(root):
    def read(name):
        return (root/'src/web/sortie'/name).read_text('utf8')
    modules = scene_modules(root, ('controls','assembly','animation', 'navigation', 'simulation','terrain','webgl','water','settlement','detail','resources'))
    modules['@shared/character-render'] = (root/'src/web/shared/character-render.mjs').read_text('utf8')
    mirror = (root/'labs/elements/node_modules/three/examples/jsm/objects/Reflector.js').read_bytes()
    if hashlib.sha256(mirror).hexdigest()!='b5240b9cc39185ea5a9dfabad87631e4ff0e4555838c630e1bd56518ec8c3162':
        raise ValueError('Unexpected Three r188 Reflector')
    modules['three/addons/objects/Reflector.js']=mirror.decode('utf8')
    craft = uri('image/webp', (root/'assets/materials/kiyosu-craft.webp').read_bytes())
    raw = (root/'labs/front/mats.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != json.loads((root/'labs/inputs.json').read_bytes())['front']['inputs']['mats.json']:
        raise ValueError('Unexpected ground materials')
    library = json.loads(raw)
    ground = [library[name][slot] for name,slot in [('brown_mud_03','color'),('brown_mud_03','normal'),
              ('forest_ground_04','color'),('rock_wall_03','color')]]
    towns=('plan','walk','machiya','yard','ground','moat','courts','roof-pages')
    recipe = subprocess.check_output(['node','--input-type=module','-e',
        "import {kit} from './src/web/towns/style.mjs';process.stdout.write(JSON.stringify(kit))"],cwd=root)
    modules['towns/style'] = 'export const kit='+json.dumps(json.loads(recipe),separators=(',',':'))
    def resolve(source, prefix):
        source=source.replace("from '#machiya'", "from 'towns/style'")
        for item in towns:
            source=source.replace(f"from '{prefix}{item}.mjs'", f"from 'towns/{item}'")
        return source
    for name in towns:
        modules['towns/'+name] = resolve(read('../towns/'+name+'.mjs'),'./')
    modules['sortie/quarter'] = resolve(read('quarter.mjs'),'../towns/')
    return modules, craft, ground, resolve


def build_sortie(root):
    out = root / 'dist'
    out.mkdir(exist_ok=True)
    if out.resolve() != out:
        raise ValueError('Unexpected dist directory')
    web = root/'src/web/sortie'
    def read(name):
        return (web/name).read_text('utf8')
    event = read('kiyosu.json')
    json.loads(event)
    modules, craft, ground, resolve = town_assets(root)
    modules['@ai/dispatch'] = (root/'src/ai/dispatch.mjs').read_text('utf8')
    for name in ('rules', 'view'):
        modules['sortie/'+name] = resolve(read(name+'.mjs'),'../towns/').replace(
            "from '../../ai/dispatch.mjs'", "from '@ai/dispatch'").replace(
            "from './rules.mjs'", "from 'sortie/rules'").replace("from './quarter.mjs'", "from 'sortie/quarter'")
    imports = {k: uri('text/javascript', v.encode()) for k,v in modules.items()}
    html = read('page.html').replace('__EVENT__',event.replace('<',r'\u003c')).replace('__CRAFT__',craft)
    html = html.replace('__GROUND__',json.dumps(ground))
    html = html.replace('__IMPORTS__',json.dumps(dict(imports=imports))).replace("import './view.mjs'", "import 'sortie/view'")
    write_preview(out/'sortie.html',html.encode())
    css = """
#rally{position:fixed;z-index:21;right:18px;top:14%;max-width:270px;background:#163545eb;color:#f9ebce;
border:1px solid #cbb48b;padding:12px;font:15px/1.6 Microsoft YaHei,sans-serif}
#rally button{display:block;width:100%;height:auto;margin-top:7px;text-align:left;padding:7px;background:#ecdcbf;color:#17384a}
#rally button:hover{background:#fff3d4}
#rally[hidden]{display:none}#interior{z-index:22}
"""
    review = ('\n'+css, '\n'+read('map.js').replace('__RALLY_DATA__',event))
    write_preview(out/'sortie-world.html',page(root,visit=review))

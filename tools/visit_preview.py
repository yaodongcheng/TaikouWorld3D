"""Optional offline UI review. No source sheets or generated images enter release."""
from collections import defaultdict
from hashlib import sha256
from io import BytesIO
import json
import re
from PIL import Image
from world_preview import local_cast, page, uri, write_preview
from kiyosu_preview import walking_page


def sprites(root, market=False):
    spec = json.loads((root / 'assets/world/visit-sprites.json').read_bytes())
    if market:
        # No policy hover or diplomacy banner in the cloth-order prototype.
        spec['walk'].clear()
        del spec['map']['highlight']
    groups = {'map': [], 'walk': []}
    requested = defaultdict(list)
    for group in groups:
        for alias, (sheet, x, y, w, h, name) in spec[group].items():
            requested[sheet].append((group, alias, x, y, w, h, name))
    total = 0
    for sheet, entries in requested.items():
        data = (root / 'input/织丰UI图集' / sheet).read_bytes()
        if sha256(data).hexdigest() != spec['files'][sheet]:
            raise ValueError(f'Atlas changed, check the sprite rectangles in {sheet}')
        with Image.open(BytesIO(data)) as atlas:
            for group, alias, x, y, w, h, name in entries:
                if not (0 <= x < x+w <= atlas.width and 0 <= y < y+h <= atlas.height):
                    raise ValueError(f'Invalid sprite bounds: {sheet} {name}')
                # Copy the precise texture region, preserving size, colour and alpha.
                part = atlas.crop((x, y, x+w, y+h))
                if part.getbbox() is None:
                    raise ValueError(f'Empty sprite: {name}')
                dest = BytesIO()
                part.save(dest, format='PNG')
                total += dest.tell()
                groups[group].append(f'--sho-{alias}:url({uri("image/png", dest.getvalue())});')
    print('Shokuho sprites:', sum(map(len,groups.values())), 'PNG bytes:', total)
    return {key: ':root{'+''.join(values)+'}' for key, values in groups.items()}


def dojo_field(root):
    """Use the same field components as labs/elements/build.mjs, without the battle."""
    ui = root / 'docs/ui/night-raid'
    lab = root / 'labs/elements'
    style = (ui/'review.css').read_text('utf8')+'\n'+(lab/'raid.css').read_text('utf8')
    # The largest item slot is 78 CSS pixels. Retain two samples per pixel
    # on the original four-column grid and share the indigo weave across rules.
    textures = {}
    widths = {'b-objects.png':624, 'f-gear.png':624, 'd-sigils.png':624, 'indigo.png':760}
    def art(match):
        name = match[1]
        if name not in widths:
            return 'none'
        key = '--dojo-'+name[:-4]
        if key not in textures:
            with Image.open(ui/'art'/name) as sheet:
                sheet.thumbnail((widths[name], widths[name]), Image.Resampling.LANCZOS)
                dest = BytesIO()
                sheet.save(dest, format='WEBP', lossless=True)
                textures[key] = 'url('+uri('image/webp', dest.getvalue())+')'
        return 'var('+key+')'
    style = re.sub(r'url\(art/([\w-]+\.png)\)', art, style)
    style += '\n:host{'+''.join(k+':'+v+';' for k,v in textures.items())+'}'
    components = '\n'.join((ui/name).read_text('utf8') for name in
                           ('loadout.js', 'controls.js', 'review.js'))
    adapter = (root/'src/web/shared/visit-field.js').read_text('utf8')
    return {'dojo-field': adapter.replace('/* RAID_COMPONENTS */', components)
                                .replace('null /* RAID_STYLE */', json.dumps(style)),
            'stance-wheel': (root/'src/web/shared/stance-wheel.js').read_text('utf8'),
            '@combat/armory': (root/'src/combat/armory.mjs').read_text('utf8')}


def build_visit(root, *, market=False, journey=False, career=False):
    out = root / 'dist'
    out.mkdir(exist_ok=True)
    if out.resolve() != out or out.is_junction() or out.is_symlink():
        raise ValueError('Unexpected dist directory')
    cast_source = local_cast
    art = sprites(root, market)
    if journey:
        import subprocess
        subprocess.run(['node','build.mjs','--journey'],cwd=root/'labs/elements',check=True)
    if career:
        from career_art import career_css, career_copy, career_book, travel_paper
        from career_traveller import tokichiro
        cast = json.loads(local_cast(root))
        cast['tokichiro'] = tokichiro(cast['bind'])
        packed = json.dumps(cast, separators=(',', ':'))
        def cast_source(root):
            return packed
        edition = career_css(root, out)
        paper = travel_paper(root)
        field_css = paper + (root/'src/web/career/travel.css').read_text('utf8')
        # One skin for both shadow trees. UVs still point to the one book atlas.
        combat = paper.replace('.career{', ':host{') + (root/'src/web/career/field.css').read_text('utf8')
        write_preview(out/'career-field.css', combat.encode('utf8'))
    def bundle(group, folder):
        stem = root / 'src/web' / folder / 'visit'
        css = '\n'+art[group]+'\n'+stem.with_suffix('.css').read_text('utf8')
        js = '\n'+stem.with_suffix('.js').read_text('utf8')
        if market:
            css += '\n'+(stem.parent/'merchant.css').read_text('utf8')
            js = (js if group == 'walk' else '')+'\n'+(stem.parent/'merchant.js').read_text('utf8')
        if journey:
            feature = root/'src/web/journey'
            js += '\n'+(feature/(group+'.js')).read_text('utf8')
            if group == 'map':
                css += '\n'+(feature/'journey.css').read_text('utf8')
        if career:
            if group == 'map':
                css += edition + (feature.parent/'career/style.css').read_text('utf8')
                css += '\n'+(feature.parent/'career/washi.css').read_text('utf8')
                js += '\n'+(feature.parent/'career/road-ink.js').read_text('utf8')
                js += '\n'+(feature.parent/'shared/utterance.js').read_text('utf8')
                js += career_book(root)
                js += '\nconst careerText = ' + json.dumps(career_copy(root), ensure_ascii=False).replace('</', r'<\/') + ';\n'
            js += '\n'+(feature.parent/'career/traveller.js').read_text('utf8')
            css += '\n'+field_css
            js += '\n'+(feature.parent/'career'/(group+'.js')).read_text('utf8')
        return css, js
    street = walking_page(root, cast_source, career=career, visit=(*bundle('walk','kiyosu'), dojo_field(root)))
    world = page(root, visit=bundle('map','world'), cast_source=cast_source, paper_hud=career)
    name = 'career' if career else 'journey' if journey else 'kiyosu-demo' if market else 'visit'
    write_preview(out/(name+'-street.html'), street)
    write_preview(out/(name+'.html'), world)

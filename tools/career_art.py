"""Reference original sheets by UVs. Only stage the private, pre-rendered shots locally."""
import csv
import json
import os
import shutil
from pathlib import Path
from PIL import Image


def review_folder():
    if os.environ.get('TAIKOU_CAREER_ART'):
        return Path(os.environ['TAIKOU_CAREER_ART'])
    local = Path(__file__).resolve().parents[1] / '.local'
    setting = local / 'career-art.txt'
    return Path(setting.read_text('utf8').strip()) if setting.is_file() else local / 'career-art'


def career_copy(root):
    """Use the supplied captures first. Only read missing profiles for the local review."""
    text = json.loads((root/'src/web/career/text.json').read_text('utf8'))
    text['gateStill'] = (review_folder()/'Career/seiza-gate.jpg').is_file()
    table = Path(os.environ.get('TAIKOU_HERO_CSV', r'H:/SteamLibrary/steamapps/common/Mount & Blade II Bannerlord/Modules/LivingWorldNpcs/Knowledge/太阁5/骑砍2织丰角色ID对应/csv/TaikouHero.csv'))
    if not table.is_file():
        print('No local TaikouHero.csv. Showing capture 4 for the four missing profiles.')
        return text
    # Screenshot 5 takes priority for Tokichiro. The table has different skill
    # levels for him, so never override his opening sheet with entry 517.
    houses = {entry[0] for entry in text['houses']}
    text['retainers'] = {}
    targets = {'587', '740', '279', '549'}
    template = text['5']
    text['profiles'] = {}
    owners = {}
    forces = table.with_name('TaikouForce.csv')
    if forces.is_file():
        with forces.open(encoding='utf-8-sig', newline='') as f:
            owners = {r['势力名']: r['Owner_1560'] for r in csv.DictReader(f)}
    leaders = set(owners.values())
    names = {}
    heroes = []
    family_rows = {}
    by_id = {}
    with table.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            by_id[row['ID']] = row
            if row['原版编号'] in targets | {'517'}:
                family_rows[row['姓名_1560']] = row
            if row['ID'] in leaders:
                names[row['ID']] = row['姓名_1560']
            if row['姓名_1560'] in houses and row['所属据点_1560'] == '清洲城':
                text['retainers'][row['姓名_1560']] = {
                    group: {k: int(row[k]) if row[k] else None for k in template[group]}
                    for group in ('ratings', 'skills')
                }
            if row['原版编号'] in targets:
                heroes.append(row)
    # Only show relatives alive by the scenario opening. The spouse field
    # has no marriage date, so it cannot establish a 1560 relationship.
    text['kin'] = {}
    for hero, row in family_rows.items():
        relatives = {}
        for field, label in [('父亲', '父亲'), ('母', '母亲'), ('亲族', '亲族')]:
            for ref in row.get(field, '').split('|'):
                if not ref:
                    continue
                person = by_id.get(ref)
                if person:
                    if int(person.get('生年') or 0) > 1560 or 0 < int(person.get('终年') or 0) < 1560:
                        continue
                    name = person['姓名_1560']
                else:
                    name = '' if ref.startswith('lord_') else ref
                if name and name != hero:
                    relatives.setdefault(name, label)
        text['kin'][hero] = list(relatives.items())
    for row in heroes:
        name = row['姓名_1560']
        facts = dict.fromkeys(template['facts'])
        facts.update(所属=row['所属势力_1560'], 据点=row['所属据点_1560'],
                     所属流派=row['所属流派_1560'])
        relation = row['立场_1560']
        if relation.startswith('陪臣（') and relation.endswith('）'):
            facts['上司'] = relation[3:-1]
        elif relation == '直臣':
            facts['上司'] = names.get(owners.get(facts['所属']))
        skills = {k: int(row[k]) if row[k] else None for k in template['skills']}
        if any(value is not None and not 0 <= value <= 4 for value in skills.values()):
            raise ValueError(f'Unexpected skill level for {name}')
        bio = row['列传原文']
        # The archived Yagyu entry ends mid-sentence. Never fabricate its ending.
        if not bio.endswith('。'):
            bio = bio[:bio.rfind('。')+1]
        text['profiles'][name] = dict(
            name=name, rank=row['身份_1560'], life=row['生年']+'～'+row['终年'],
            facts=facts, ratings={k: int(row[k]) for k in template['ratings']},
            skills=skills, bio=bio)
    return text


def career_css(root, out):
    review = review_folder()
    folder = out/'career-art'
    if folder.is_symlink() or folder.is_junction():
        raise ValueError(folder)
    folder.mkdir(exist_ok=True)
    shots = [review/f'Career/desk-{i}.jpg' for i in (0,1,2,3,4,6)]
    gate = review/'Career/seiza-gate.jpg'
    if gate.is_file():
        shots.append(gate)
    for src in [review/'HeroReview/figureB.png', review/'Career/audience-hall.jpg', review/'Career/audience-lord.jpg', *shots]:
        dest = folder/src.name
        if dest.is_symlink():
            raise ValueError(dest)
        shutil.copyfile(src, dest)
    sheets = root/'input/织丰UI图集'
    ids = {8, 9, 47, 57, 126, 135, 137, 164, 231, 723, 715, 837, 853, 857, 859, 861, 863, 867, 15, 119, 131, 1507, 134, 136, 156, 540, 725, 726, 845, 849, 855, 865, 1458, 1509, 1547}
    rules = []
    with (root/'docs/design/reference-study/sprites.csv').open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            i = int(row['索引'][1:])
            if i not in ids:
                continue
            ids.remove(i)
            sheet = sheets/row['文件']
            with Image.open(sheet) as im:
                W, H = im.size
            x, y, w, h = [int(row[k]) for k in ('X','Y','宽','高')]
            if i == 57:
                w = 450  # Only the tree and pavilion at the left of this print.
            assert 0 <= x <= W-w and 0 <= y <= H-h
            rules.append(f'--s{i}:url("../input/织丰UI图集/{sheet.name}") {100*x/max(W-w,1)}% {100*y/max(H-h,1)}% / {100*W/w}% {100*H/h}% no-repeat;')
    if ids:
        raise ValueError(ids)
    return '\n.career{'+''.join(rules)+'}\n'


def travel_paper(root):
    """Shared slice coordinates. The map and street live in separate documents."""
    rules = []
    paper = root/'assets/career'
    atlas = json.loads((paper/'washi.json').read_text('utf8'))
    with Image.open(paper/'washi.webp') as im:
        W, H = im.size
        assert (W,H)==(atlas['width'],atlas['height']) and 'A' in im.getbands()
    for name, frame in atlas['frames'].items():
        x,y,w,h = (frame[k] for k in ('x','y','w','h'))
        assert 0<=x<=W-w and 0<=y<=H-h
        rules.append(f'--wa-{name}:url("../assets/career/washi.webp") {100*x/(W-w):.7f}% {100*y/(H-h):.7f}% / {100*W/w:.7f}% {100*H/h:.7f}% no-repeat;')
    return '\n.career{'+''.join(rules)+'}\n'


def career_book(root):
    """Embed just two textures and the page's brush paths. file:// WebGL needs origin-clean sources."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.ttLib import TTFont
    import base64
    import hashlib
    review = review_folder()/'Career'
    text = json.loads((root/'src/web/career/book-ja.json').read_text('utf8'))
    letters = set(text['title']+''.join(text['lines'])+''.join(text['ruby'].values()))
    font = review/'KouzanGyousho.ttf'
    if hashlib.sha256(font.read_bytes()).hexdigest() != '6b063cc0f9591ea2e71c97f06c8e663d04a0b0ac4bbe6c0e4c3b49a13215db99':
        raise ValueError('Check the Kouzan Gyousho source')
    text['ink'] = {}
    with TTFont(font) as face:
        glyphs, cmap = face.getGlyphSet(), face.getBestCmap()
        for letter in sorted(letters):
            pen = SVGPathPen(glyphs)
            glyphs[cmap[ord(letter)]].draw(pen)
            text['ink'][letter] = pen.getCommands()
    for key, name in [('desk','desk-plate'), ('print','warrior-print')]:
        raw = (review/(name+'.jpg')).read_bytes()
        text[key] = 'data:image/jpeg;base64,'+base64.b64encode(raw).decode()
    payload = json.dumps(text, ensure_ascii=False, separators=(',',':'))
    print('Live chronicle assets (including encoded JPEGs):',len(payload.encode()),'bytes')
    return '\nconst volumeArt='+payload+';\n'+(root/'src/web/career/volume.js').read_text('utf8')

def seller(root, modules, data):
    """One unrigged shopkeeper study, supplied locally. No character exports in release."""
    import base64
    import hashlib
    path = Path(os.environ.get('TAIKOU_SELLER', r'D:\BrainMaker\仁王资产解包分析\export\nioh2\characters\label\glb\1931.glb'))
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != '8f5e6512f52029608c51c76a5b19581b4f0125b37f9c78c7b2a970fcb8b9bd14':
        raise ValueError('Unexpected merchant study')
    data['seller'] = base64.b64encode(raw).decode()
    jsm = root/'labs/elements/node_modules/three/examples/jsm'
    for name in ('loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js'):
        modules[name] = (jsm/name).read_text('utf8').replace("'../utils/", "'utils/")

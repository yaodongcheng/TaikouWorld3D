from pathlib import Path
import base64,json,subprocess,sys,tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from army_build import engine, read, url, render_imports
import wave,hashlib
bank={}
folder=Path("local-audio")
meta=json.loads(read(folder/'manifest.json'))
for sample in meta['samples']:
    f=folder/sample['file']
    if hashlib.sha256(f.read_bytes()).hexdigest()!=sample['processedSHA256']:
        raise ValueError('Unexpected local sample: '+f.name)
    with wave.open(str(f)) as w:
        assert w.getparams()[:3]==(1,2,32000)
        bank.setdefault(sample["cue"],[]).append(base64.b64encode(w.readframes(w.getnframes())).decode())
files='surface cast earth valley siege fires winch company footsteps grade weather director main'
js='\n'.join(read(p+'.js') for p in files.split())
js="import {siegeWeapon as weapon} from '"+url(Path('../../src/combat/weapon-mesh.mjs'))+"'\n"+js
js="import {fightLane,orderVolley,advanceReserve,escortGuard} from '"+url(Path('../../src/ai/assault.mjs'))+"'\n"+js
js="import {applyDamage,landProjectile} from '"+url(Path('../../src/combat/exchange.mjs'))+"'\n"+js
data=json.loads(read('cast.json'))
three=json.dumps(render_imports(),separators=(',',':'))
html=read('page.html').replace('__IMPORTS__',three).replace('__SCRIPT__',js.replace('SIMULATION_URL',url(engine('simulation'))).replace('ELEMENTS_URL',url(engine('elements'))).replace('MATERIAL_BANK',read('mats.json')).replace('SOUND_BANK',json.dumps(bank)).replace('AUDIO_URL',url(engine('audio'))).replace('ANIM_URL',url(engine('animation'))).replace('ASSETS_JSON',json.dumps(data,separators=(',',':'))))
if len(bank)!=15 or sum(map(len,bank.values()))!=32:
    raise ValueError("Local audio bank incomplete")
print(meta['usage'])
target=Path('candidate/index.html')
if '--verify' in sys.argv:
    with tempfile.TemporaryDirectory(prefix='front-build-') as tmp:
        rebuilt=Path(tmp)/'index.html'
        rebuilt.write_text(html,encoding='utf8')
        assert rebuilt.read_bytes()==target.read_bytes()
        print('Rebuild identical')
else:
    target.parent.mkdir(exist_ok=True)
    target.write_text(html,encoding='utf8')
    print(target.stat().st_size)

from pathlib import Path
import base64,json,subprocess,sys,tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from army_build import engine, read, url, render_imports
import wave
bank={}
for f in sorted(Path("original").glob("*.wav")):
    with wave.open(str(f)) as w:
        assert w.getparams()[:3]==(1,2,32000)
        bank.setdefault(f.stem.split("-")[0],[]).append(base64.b64encode(w.readframes(w.getnframes())).decode())
files='surface actors rules combat controls camera habitat court gear mix fx grade army front pad main'
js='\n'.join(read(p+'.js') for p in files.split())
js="import {weapon,armyWeapon} from '"+url(Path('../../src/combat/weapon-mesh.mjs'))+"'\n"+js
js="import {sweepBlade,sweepEdges,sweepSphere as sweep} from '"+url(Path('../../src/combat/blade.mjs'))+"'\n"+js
js="import {eliteDecision} from '@ai/elite'\nimport {formationStep,chooseThreat} from '@ai/army'\n"+js
for module,symbols in [('exchange','applyDamage,defenseResult,guardFacing,recordExchange,consumeStrike,landProjectile'),('spatial','proximity')]:
    js="import {"+symbols+"} from '"+url(Path('../../src/combat')/(module+'.mjs'))+"'\n"+js
# Bind standalone public modules once for the shared script.
for name,symbols in {
    'simulation':'createFixedClock,createRandom,createEventTrace',
    'input':'createCommandBuffer,radialStick,triggerPressed,createGamepadReader',

    'navigation':'createSpatialGrid',
    'motion':'turnTowards',
}.items():
    js="import {"+symbols+"} from '"+url(engine(name))+"'\n"+js
data=json.loads(read('assets.json'))
for k,v in json.loads(read('moves.json')).items():
    if 'window' in v:data['clips'][k]['window']=v['window']
bindings=render_imports()
bindings['imports']['@combat/spatial']=url(Path('../../src/combat/spatial.mjs'))
for module in ('army','elite','tactics'):
    code=read('../../src/ai/'+module+'.mjs').replace("from './tactics.mjs'", "from '@ai/tactics'").replace("from '../combat/spatial.mjs'", "from '@combat/spatial'")
    bindings['imports']['@ai/'+module]="data:text/javascript;base64,"+base64.b64encode(code.encode()).decode()
bindings['imports']['@astra/engine/geometry']=url(engine('geometry'))
three=json.dumps(bindings,separators=(',',':'))
html=read('page.html').replace('__IMPORTS__',three).replace('__SCRIPT__',js.replace('MATERIAL_BANK',read('mats.json')).replace('SOUND_BANK',json.dumps(bank)).replace('AUDIO_URL',url(engine('audio'))).replace('ANIM_URL',url(engine('animation'))).replace('ASSETS_JSON',json.dumps(data,separators=(',',':'))))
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

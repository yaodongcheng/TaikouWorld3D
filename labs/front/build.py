from pathlib import Path
import base64,json,subprocess,sys,tempfile
def engine(name):
    script="import {fileURLToPath} from 'node:url';console.log(fileURLToPath(import.meta.resolve(process.argv[1])))"
    resolved=Path(subprocess.check_output(['node','--input-type=module','-e',script,'@astra/engine/'+name],encoding='utf8').strip()).resolve()
    local=Path('node_modules/@astra/engine').resolve()
    if not resolved.is_relative_to(local) or not local.is_relative_to(Path.cwd().resolve()):
        raise RuntimeError('Run npm ci --offline --ignore-scripts in this lab first')
    installed=json.loads((local/'package.json').read_text(encoding='utf8'))['version']
    locked=json.loads(Path('package-lock.json').read_text(encoding='utf8'))['packages']['node_modules/@astra/engine']['version']
    if installed!=locked:raise RuntimeError('Installed Astra does not match this lab lock')
    return resolved
def read(p):return Path(p).read_text(encoding="utf8")
def url(p):return "data:text/javascript;base64,"+base64.b64encode(Path(p).read_bytes()).decode()
import wave
bank={}
for f in sorted(Path("original").glob("*.wav")):
    with wave.open(str(f)) as w:
        assert w.getparams()[:3]==(1,2,32000)
        bank.setdefault(f.stem.split("-")[0],[]).append(base64.b64encode(w.readframes(w.getnframes())).decode())
files='surface actors rules combat controls camera habitat court gear mix fx grade army front pad main'
js='\n'.join(read(p+'.js') for p in files.split())
# Bind standalone public modules once for the shared script.
for name,symbols in {
    'simulation':'createFixedClock,createRandom,createEventTrace',
    'input':'createCommandBuffer,radialStick,triggerPressed',
    'geometry':'createSweep',
    'navigation':'createSpatialGrid',
    'motion':'turnTowards',
}.items():
    js="import {"+symbols+"} from '"+url(engine(name))+"'\n"+js
data=json.loads(read('assets.json'))
for k,v in json.loads(read('moves.json')).items():
    if 'window' in v:data['clips'][k]['window']=v['window']
# One pinned, self-contained core/renderer pair for all labs.
three=subprocess.check_output(['node','--input-type=module','-e',
    "import {imports} from '../three.mjs';process.stdout.write(JSON.stringify({imports}))"],encoding='utf8')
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

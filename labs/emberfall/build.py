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
data=json.loads(read('cast.json'))
# One pinned, self-contained core/renderer pair for all labs.
three=subprocess.check_output(['node','--input-type=module','-e',
    "import {imports} from '../three.mjs';process.stdout.write(JSON.stringify({imports}))"],encoding='utf8')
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

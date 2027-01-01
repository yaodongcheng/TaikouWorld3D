"""Shared assembly for the two army labs. Resolve dependencies in the calling lab."""
import base64,json,subprocess
from pathlib import Path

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

def render_imports():
    # One pinned, self-contained core/renderer pair for all labs.
    three=subprocess.check_output(['node','--input-type=module','-e',
        "import {imports} from '../three.mjs';process.stdout.write(JSON.stringify({imports}))"],encoding='utf8')
    bindings=json.loads(three)
    bindings['imports']['@astra/engine/assembly']=url(engine('assembly'))
    bindings['imports']['@astra/engine/animation']=url(engine('animation'))
    bindings['imports']['@shared/character-render']=url(Path('../../src/web/shared/character-render.mjs'))
    bindings['imports']['#astra-human']=url(Path('../../vendor/.local/human-2.mjs'))
    return bindings

"""Run local browser controls on the two checked candidates, outside the projects."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def check(lab, cases):
    source = Path(__file__).resolve().parents[1] / 'labs' / lab
    with tempfile.TemporaryDirectory(prefix='taikou-army-', ignore_cleanup_errors=True) as temp:
        for path in ['candidate/index.html'] + (['local-audio/manifest.json'] if lab == 'emberfall' else []):
            dest = Path(temp, path)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source / path, dest)
        for script, *args in cases:
            print(lab, script, *args, flush=True)
            subprocess.run([sys.executable, '-I', '-B', '-X', 'utf8', source / script, *args],
                           cwd=temp, check=True)


if __name__ == '__main__':
    check('front', [('verify_pad.py',), ('verify_field.py',), ('verify_field.py', '--contact'), ('verify.py',)])
    check('emberfall', [('verify.py',)])

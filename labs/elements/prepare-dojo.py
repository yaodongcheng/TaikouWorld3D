"""Import local-only dojo samples and read HUD colour references from the supplied screenshot."""
from pathlib import Path
import hashlib, json, sys
import numpy as np
from PIL import Image
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

out=Path('dojo-local')
out.mkdir(exist_ok=True)
source=Path(json.loads(Path('../emberfall/local-audio/manifest.json').read_text('utf8'))['source'])
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

ref=Path(sys.argv[1])
if sha(ref)!='2191e4162d049dc9630604e959d74c8fef71188cc8a62a7793aafac31af8912a':
    raise ValueError('Use the supplied 335 x 419 HUD reference')
# Only colours of the meter and lock point are used, never the scene or actor.
im=Image.open(ref)
def swatches(x,y,w,h):
    return bytes(c for v in range(y,y+h) for u in range(x,x+w) for c in im.getpixel((u,v))[:3])
palette=out/'hud.rgb'
palette.write_bytes(swatches(72,8,144,24)+swatches(128,199,14,14))
manifest={'hudSHA256':sha(palette),'samples':[]}

# Trim excess resonance. No synthetic thumps, no layering on a blade impact.
for cue,names,limit,highpass,db in [
    ('swing',['挥刀 (3)','swing-sword','swing-sword2'],.27,130,-22),
    ('cut',['被砍 (1)','被砍 (2)','被砍 (11)'],.265,105,-19),
    ('pierce',['被砍 (3)','被砍 (12)'],.32,95,-19),
    ('guard',['格挡 (1)','格挡 (6)','格挡 (2)'],.235,490,-22)
]:
    for i,name in enumerate(names):
        src=source/(name+'.wav')
        rate,x=wavfile.read(src)
        if x.dtype!=np.int16:raise ValueError(src)
        x=x.astype(float)/32768
        if x.ndim==2:x=x.mean(1)
        x=resample_poly(x,32000,rate)
        x=sosfilt(butter(2,highpass,fs=32000,btype='highpass',output='sos'),x)
        onset=np.flatnonzero(abs(x)>.04*max(abs(x)))[0]
        start=max(0,onset-100)
        x=x[start:start+round(limit*32000)]
        x[:16]*=np.linspace(0,1,16)
        fade=min(len(x)//2,round(.09*32000))
        x[-fade:]*=np.cos(np.linspace(0,np.pi/2,fade))**2
        x*=min(10**(db/20)/np.sqrt(np.mean(x*x)),.84/max(abs(x)))
        path=out/f'{cue}-{i}.wav'
        wavfile.write(path,32000,np.rint(x*32767).astype('<i2'))
        manifest['samples'].append(dict(cue=cue,file=path.name,source=src.name,
            sha256=sha(src),processedSHA256=sha(path)))
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print(len(manifest['samples']),'local clips and HUD swatches verified',manifest['hudSHA256'])

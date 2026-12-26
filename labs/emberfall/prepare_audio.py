"""Prepare the private local Emberfall bank from the supplied WAV folder."""
from pathlib import Path
from scipy.io import wavfile
from scipy.signal import resample_poly
import hashlib, html, json, math, sys
import numpy as np

if len(sys.argv)!=2:raise SystemExit('Usage: python prepare_audio.py <local WAV folder>')
source=Path(sys.argv[1])
out=Path('local-audio')
out.mkdir(exist_ok=True)
# Event, title, target RMS in dBFS, maximum length in seconds, actual sample names.
choices=[
 ('parry','短格挡',-21,.42,['格挡 (3)','iron-cut-iron2','iron-cut-iron3','iron-knock-iron']),
 ('armor','甲胄受击',-20,.42,['meat-knock-iron','meat-knock-iron2','meat-knock-iron3']),
 ('blade','近身挥砍',-21,.40,['swing-sword','swing-katana','swing-sword2']),
 ('fall','倒地甲片碰撞',-20,.85,['body-armor-b4','body-armor-b5']),
 ('charge','起步衣甲',-20,.56,['body-armor-3','body-armor-4']),
 ('step','泥地脚步',-21,.40,['foot-soil-w1','foot-soil-w2','foot-soil-w3']),
 ('draw','拉弓',-22,1.02,['bow-stance1']),
 ('loose','放箭',-20,.64,['bow-shot1','bow-shot2','bow-shot3']),
 ('winch','绞盘受力 · 木箱开合拟音',-22,1.23,['treasurebox']),
 ('wood','棘轮 · 木击拟音',-24,.26,['wood-knock-wood','wood-knock-wood2','wood-knock-stone']),
 ('release','投石释放 · 重弓拟音',-19,.88,['bow-large-shot']),
 ('blast','石弹爆破 · 火瓶拟音',-19,2.1,['molotovcocktail']),
 ('rock','墙体冲击',-20,.72,['wood1','wood-knock-stone2']),
 ('chips','碎片散落',-22,1.22,['fragment','fragment2']),
 ('torch','近处火盆',-24,3.66,['torch'])]
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

manifest={'source':str(source.resolve()),'usage':'只狼音包 · 仅限本机研究与演示，不随引擎、公开版本或其他项目分发。','samples':[]}
page=['''<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>烬关 · 本机试听</title><style>body{background:#191715;color:#f7ebd4;margin:4% auto;padding:0 22px;max-width:1040px;font:15px/1.7 system-ui}
h1,h2{font-family:serif;font-weight:normal}h2{border-top:1px solid #61523d;padding-top:16px}a,b{color:#e8bc83}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}audio{width:100%;height:36px}article{color:#d0c6ba}
</style><a href="../candidate/index.html">返回战场</a><h1>烬关 · 本机试听</h1>
<p>只狼音包　/　仅供本机研究与演示，请勿分发。以下为处理后的单条素材，战场中另有距离衰减和混音。</p>''']
for name,title,db,limit,names in choices:
    page.append(f'<h2>{title}</h2><section>')
    for index,stem in enumerate(names):
        src=source/(stem+'.wav')
        rate,data=wavfile.read(src)
        assert data.dtype==np.int16
        x=data.astype(np.float64)/32768
        if x.ndim==2:x=x.mean(1)
        x=resample_poly(x,32000,rate)
        onset=np.flatnonzero(np.abs(x)>.05*np.max(abs(x)))[0]
        start=max(0,onset-160) if name not in ('torch','draw') else 0
        x=x[start:start+round(limit*32000)]
        n=min(len(x)//4,round(32000*(.29 if name=='torch' else .077)))
        x[:12]*=np.linspace(0,1,12)
        x[-n:]*=np.cos(np.linspace(0,math.pi/2,n))**2
        if name=='torch':x[:n]*=np.sin(np.linspace(0,math.pi/2,n))**2
        x*=min(10**(db/20)/np.sqrt(np.mean(x*x)),.79/np.max(abs(x)))
        dst=out/f'{name}-{index}.wav'
        wavfile.write(dst,32000,np.rint(x*32767).astype('<i2'))
        manifest['samples'].append(dict(cue=name,source=src.name,sha256=sha(src),file=dst.name,
            processedSHA256=sha(dst),seconds=len(x)/32000,rms=round(10*np.log10(np.mean(x*x)),2)))
        page.append(f'<article>{html.escape(stem)}　{len(x)/32000:.2f} s<audio preload="none" controls src="{dst.name}"></audio></article>')
    page.append('</section>')
page.append("""<script>document.addEventListener('play',e=>{for(const a of document.querySelectorAll('audio'))if(a!==e.target)a.pause()},true)</script></html>""")
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
(out/'listen.html').write_text('\n'.join(page),encoding='utf8')
print(len(choices),'events',len(manifest['samples']),'samples')


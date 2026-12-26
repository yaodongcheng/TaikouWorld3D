"""Select local dojo cues from the user's library. Never write to the library."""
import csv, hashlib, json, re, sys, wave
from fractions import Fraction
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

library = Path(sys.argv[1] if len(sys.argv)>1 else r'D:\BrainMaker\仁王资产解包分析').resolve()/'export/library'
out = Path(__file__).resolve().parent/'dojo-local/nioh'
catalog = out.parent/'arsenal/catalog.json'
sha = lambda b: hashlib.sha256(b).hexdigest()

def rows(name):
    with (library/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        yield from csv.DictReader(f)

# cue -> bank, event, variant count, maximum ms, RMS dBFS, rationale
selection = {}
for weapon,label in [('KATANA','刀与双刀'),('SPEAR','长枪'),('AXE','斧'),('TACHI','大太刀'),
                     ('KAMA','镰刃'),('WEIGHT','锁锤'),('TONFA','旋棍')]:
    for size in ('SML' if weapon=='WEIGHT' else 'SL'):
        cue = weapon+'_'+size
        selection[cue] = (4,'WPN_'+weapon+'_SWING_'+size,2,350 if size=='L' else 265,-22,
                          label+'挥击，按片内规格选音')
for weapon in ('KATANA','TACHI','TONFA'):
    selection[weapon+'_STAB'] = (4,'WPN_'+weapon+'_STAB',2,290,-22,'突刺破风，区别横挥')
selection.update({
    'spin':(4,'WPN_TONFA_SWING_ROLL',2,176,-25,'旋棍旋转，密集段削短尾音'),
    'iai':(1,'MOV_IAI_SWISH_METAL',1,360,-23,'居合拔刀金属层'),
    'cut':(6,'HIT_CHA_ARMOR_CUT_BY_KATANA',3,265,-19,'刀剑和枪刃斩甲'),
    'pierce':(6,'HIT_CHA_ARMOR_STAB_BY_KATANA',2,285,-19,'尖刃刺甲'),
    'axe':(6,'HIT_CHA_ARMOR_CUT_BY_AXE',2,320,-19,'斧刃重击'),
    'kama':(6,'HIT_CHA_ARMOR_CUT_BY_KAMA',2,245,-19,'镰刃接触'),
    'weight':(6,'HIT_CHA_ARMOR_HIT_BY_WEIGHT',2,260,-19,'锁锤钝击'),
    'tonfa':(6,'HIT_CHA_ARMOR_HIT_BY_TONFA',2,260,-19,'同分支重击与木质声合成一条'),
    'guard':(6,'HIT_CHA_GRD_METAL_BY_METAL',3,210,-21,'短促接刀，给完美弹反留空间'),
    'brace':(6,'HIT_CHA_GRD_METAL_BY_METAL_HEAVY',2,265,-21,'重击接刀'),
    'chain':(6,'HIT_CHA_GRD_METAL_BY_METAL_FOR_KAMA',2,220,-21,'锁镰接刀'),
    'roll':(1,'MOV_LIGHT_ROLLING',2,460,-23,'翻滚衣甲摩擦'),
    'hurt':(8,'AV_WILLIAM_DAMAGE_WEAK',3,340,-22,'玩家受击短呼，区别命中对手'),
    'break':(8,'AV_WILLIAM_GUARD_BREAK',2,460,-21,'架势崩溃反馈'),
    'land':(2,'FT_WOOD_DOWN_M',1,385,-22,'跃起落在道馆木板上'),
})
for pace in ('RUN','WALK'):
    for side in 'LR':
        selection[pace+'_'+side]=(2,'FT_WOOD_'+pace+'_'+side,2,245,-24,'木地板落脚，按事件左右脚分组')

waves = {(r['bank'],r['wave_id']):r for r in rows('waves')}
links = {(r['bank'],r['event'],r['branch']):r for r in rows('audio_links') if r['status']=='ok'}
def load(bank,event,branch):
    link = links[bank,event,branch]
    w = waves[bank,link['wave_id']]
    path = (library/w['wav']).resolve()
    if w['wav']!=link['wav'] or not path.is_relative_to(library.parent):
        raise ValueError(link)
    with wave.open(str(path)) as f:
        rate=f.getframerate()
        if (rate,f.getnchannels(),f.getsampwidth(),f.getnframes())!=(int(w['rate']),1,2,int(w['samples'])):
            raise ValueError(path)
        pcm=f.readframes(f.getnframes())
    if sha(f'{rate}_1:'.encode()+pcm)!=w['pcm_sha256'] or not int(w['peak']):
        raise ValueError(path)
    x=np.frombuffer(pcm,dtype='<i2').astype(float)/32768
    ratio=Fraction(32000,rate).limit_denominator(2000)
    return resample_poly(x,ratio.numerator,ratio.denominator), dict(bank=bank,event=event,event_id=link['event_id'],
        branch=branch,wave_id=w['wave_id'],source=str(path),rate=rate,pcm_sha256=w['pcm_sha256'])

def render(x,ms,db):
    x=sosfilt(butter(2,65,fs=32000,btype='highpass',output='sos'),x)
    start=max(0,int(np.flatnonzero(abs(x)>.025*max(abs(x)))[0])-64)
    x=x[start:start+ms*32]
    x[:12]*=np.linspace(0,1,12)
    fade=min(len(x)//3,2560)
    x[-fade:]*=np.cos(np.linspace(0,np.pi/2,fade))**2
    x*=min(10**(db/20)/np.sqrt(np.mean(x*x)),.80/max(abs(x)))
    return np.rint(x*32767).astype('<i2'),start

# Only index existing native attacks and locomotion. Keep audio outside strikeTiming.
roster={}
for group,clips in json.loads(catalog.read_text('utf8'))['groups'].items():
    if group not in ('common','unarmed','sword','sword_b','katana','dual','yari','kama','axe','odachi','tonfa'):
        continue
    for i,n,p,_,_,kind,*_ in clips:
        attack=kind in ('普攻','强攻击','移动攻击','武技') or (p,i)==(3664,5003)
        if attack or i in (10,1020,1160,1161,1162,1163) or i%1000 in (20,22,23,24,26,28,30,31,32,33):
            roster[f'a01_{p}',str(i)]=(n,attack)
matched={}
for r in rows('animations'):
    key=(r['pack'],r['id'])
    if key in roster and r['tmg_status']=='matched':
        if key in matched or (int(r['frames']),float(r['fps']),r['core56'])!=(roster[key][0],60,'1'):
            raise ValueError(key)
        matched[key]=r
events={v[1]:k for k,v in selection.items() if v[0] in (1,4) and k!='roll'}
events['WPN_SPEAR_STAB']='KATANA_STAB'
tracks=defaultdict(list)
for r in rows('animation_sound'):
    key=(r['pack'],r['id'])
    if key not in matched or r['in_clip']!='1':continue
    n,attack=roster[key]
    event=r['cue']
    if attack and event in events:
        cue=events[event]
        bank='a16_%04d'%selection[cue][0]
        if r['bank_event_ids']!=bank+':'+links[bank,event,'1.1']['event_id']:
            raise ValueError(r)
    elif not attack and re.fullmatch('FT_GROUND_(RUN|WALK)_[LR]',event):
        cue=event[10:]
    else:continue
    frame=int(r['frame'])
    if not 0<=frame<n or matched[key]['file']!=r['g2a'] or matched[key]['slot']!=r['slot']:
        raise ValueError(r)
    tracks[str(int(key[0][4:]))+'/'+key[1]].append([frame,cue])

# Collapse duplicate markers and close roll accents, retaining separate blade/weight layers.
for key,seq in tracks.items():
    last={}
    tracks[key]=[]
    for frame,cue in sorted(seq):
        if frame-last.get(cue,-100)>=(5 if cue=='spin' else 1):
            last[cue]=frame
            tracks[key].append([frame,cue])

out.mkdir(parents=True,exist_ok=True)
samples=[]
for cue,(number,event,count,ms,db,reason) in selection.items():
    bank=f'a16_{number:04d}'
    for i in range(count):
        branch=f'1.{i+1}'
        if cue=='tonfa':
            x,a=load(bank,event,branch+'.1')
            y,b=load(bank,event,branch+'.2')
            length=min(len(x),len(y))
            x=.65*x[:length]+.55*y[:length]
            sources=[a,b]
        else:
            x,a=load(bank,event,branch)
            sources=[a]
            if cue=='KATANA_STAB':
                _,alias=load(bank,'WPN_SPEAR_STAB',branch)
                if alias['wave_id']!=a['wave_id']:raise ValueError(alias)
                a['also']=alias
        data,start=render(x,ms,db)
        dest=out/f'{cue}-{i}.wav'
        with wave.open(str(dest),'wb') as f:
            f.setparams((1,2,32000,0,'NONE',''))
            f.writeframes(data.tobytes())
        with wave.open(str(dest)) as f:
            if f.readframes(f.getnframes())!=data.tobytes() or not data.any():raise ValueError(dest)
        samples.append(dict(cue=cue,file=dest.name,reason=reason,sources=sources,
            trimMs=start/32,ms=len(data)/32,peak=int(max(abs(data))),
            rmsDb=round(float(20*np.log10(np.sqrt(np.mean((data/32768)**2)))),2),
            processedSHA256=sha(dest.read_bytes())))
manifest=dict(library=str(library),catalogSHA256=sha(catalog.read_bytes()),samples=samples,tracks=tracks)
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
with (out/'sources.csv').open('w',newline='',encoding='utf-8-sig') as f:
    table=csv.writer(f)
    table.writerow(['本机成品','选择理由','来源关系','包','事件','事件编号','分支','音频编号','源路径',
                    '原采样率','裁去头部ms','成品时长ms','RMS dBFS','峰值 PCM16','校验'])
    for s in samples:
        for src in s['sources']:
            parts=[('同组叠层' if len(s['sources'])>1 else '独立变体',src)]
            if 'also' in src:parts.append(('共用同一录音',src['also']))
            for relation,r in parts:
                table.writerow([s['file'],s['reason'],relation,r['bank'],r['event'],r['event_id'],r['branch'],
                    r['wave_id'],r['source'],r['rate'],s['trimMs'],s['ms'],s['rmsDb'],s['peak'],'源摘要和成品回读通过'])
print(len(samples),'local clips,',len(tracks),'motion timelines,',sum(map(len,tracks.values())),'markers')

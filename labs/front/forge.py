"""Original Foley. No input recordings or spectral templates."""
from pathlib import Path
import numpy as np, json
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write

sr=32000
rng=np.random.default_rng(816)
folder=Path('original')
folder.mkdir(exist_ok=True)
def render(name,duration,body,noise,band,metal=(),attack=.002,drop=0,echo=.12):
    for i in range(3):
        t=np.arange(int(duration*sr))/sr
        def hiss(lo,hi):
            y=sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
            return y/y.std()
        detune=rng.uniform(.955,1.045)
        env=np.minimum(1,t/attack)**2*np.exp(-np.maximum(0,t-attack)*6/duration)
        x=noise*hiss(*band)*env
        if body:
            phase=2*np.pi*body*detune*(t+.023*(1-np.exp(-52*t)))
            x+=.98*np.sin(phase)*env**1.5
        if metal:
            x+=.45*hiss(2200,11200)*np.exp(-t*263)
            for k,f in enumerate(metal):
                y=2*np.pi*f*detune*t
                x+=(np.sin(y)+.37*np.sin(y*1.004))*.44/(1+k*.19)*np.exp(-t*(5+k*.76)/duration)
        if drop:
            x+=.29*hiss(340,1900)*np.exp(-abs(t-drop)*28)
        for delay in [.018,.039,.076]:
            j=int(sr*delay)
            x[j:]+=echo*x[:-j]
        x*=np.minimum(1,t*2500)*np.minimum(1,(duration-t)*90)
        x=np.tanh(x*.93)
        x*=min(.84/np.max(abs(x)),.123/np.sqrt(np.mean(x*x)))
        write(folder/f'{name}-{i}.wav',sr,np.int16(x*32767))
render('parry',1.46,128,.16,(1100,8400),(792,1499,2570,3872,6211,8120),echo=.21)
render('guard',.49,127,.38,(840,6600),(414,1011,1584,3370,4127))
render('armor',.36,103,.6,(350,4100),(373,762,1359,3620))
render('cloth',.35,86,.66,(118,2450),drop=.054)
render('wood',.53,77,.58,(280,2200),(141,258,726),drop=.09)
render('break',1.08,71,.51,(180,4300),(474,896,1813,2443),drop=.13)
render('splinter',1.71,47,.68,(56,2200),(96,179,324),drop=.32,echo=.29)
render('blade',.32,0,1,(540,3780),attack=.084)
render('pair',.27,0,1,(920,5280),attack=.049,drop=.155)
render('spear',.41,0,.85,(210,1930),attack=.094)
render('axe',.5,64,.92,(115,1240),attack=.133)
render('charge',.64,0,1,(230,2260),attack=.45)
render('step',.22,99,.52,(142,1430),drop=.043)
render('rustle',.28,0,.56,(1240,7100),attack=.046)
render('roll',.62,62,.83,(212,1455),attack=.126,drop=.27)
render('evade',.33,0,.85,(388,2220),attack=.056)
render('breath',.9,0,1,(443,1280),attack=.15,drop=.48)
render('fall',.85,61,.42,(94,800),attack=.063,drop=.31)
render('gun',1.28,54,.87,(60,1650),echo=.36)
render('hoof',.28,93,.37,(127,867),(183,318),drop=.086)
render('creak',1.11,0,.44,(125,510),(126,173,311,566),attack=.32,drop=.56)
render('wind',3.3,0,1,(70,340),attack=1.26)
print(len(list(folder.glob('*.wav'))))

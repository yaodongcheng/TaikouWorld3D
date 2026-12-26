"""Inner residence, sliding screens and veranda overlooking a garden court."""
from structures import *
from survey import Survey,interpolate
from random import Random

def maple(x,y,h,spread=.334,tone=1.):
    rng=Random(round(x*35+y))
    rand=rng.uniform
    def point(a,r,t):return x+r*cos(a),y+r*sin(a),1.18+t*h
    root=(x,y,1.169)
    for i in range(10):
        a=i*2.4
        b=point(.83,.019*h,.284)
        if i==0:beam(root,b,.024*h,C,.581,7,h*.013)
        r=spread*h*rand(.57,1.)*(1.-.047*i)
        knee=point(a,r*.33,.423+i*.033)
        tip=point(a,r,.61+i*.041)
        beam(b,knee,h*.012,C,.57,7,h*.007)
        beam(knee,tip,h*.008,C,.61,6,.018)
        for j in range(4):
            ang=a+(j-1.5)*.29
            pos=point(ang,r*rand(.69,1.04),.59+i*.04+rand(-.067,.093))
            beam(interpolate(knee,tip,.68),pos,.024,C,.62,5,.009)
            r0=spread*h*rand(.286,.473)
            t=tone*rand(.74,1.48)
            oval(*pos,r0*.398,r0*.346,r0*.227,'leaves',(1.139*t,.836*t,.479*t),7,4,.24)
            oval(*pos,r0,r0*.9,r0*.661,'spray',(1.289*t,.801*t,.489*t),30,4)

camera=Survey(3.13,1333.,.19)
p=camera.point

def veranda():
    # Eave and posts follow the long edge of the walk. The shoji face west
    # and slide within a separate set of lintels, sills and paper screens.
    local(.37,10.155,-pi/2+.0591)
    box(6.68,4.65,1.198,13.36,5.41,.263,C,.92)
    box(6.68,4.65,1.451,13.36,5.34,2.581,L,1.041)
    box(6.68,.988,4.087,13.76,2.08,.08,I,rgb('cfb575'))
    for i,(lo,hi) in enumerate(zip([0,2.915,4.343,5.751,7.338,9.131,11.036],
                                    [2.915,4.343,5.751,7.338,9.131,11.036,13.34])):
        paper=i==1
        x=(lo+hi)*.5
        w=hi-lo
        box(x,1.909,1.42,w,.14,2.16,I,((1.353,1.14,.906) if paper else (.812,.691,.567)))
        box(x,1.871,3.573,w,.145,.616,I,(1.195,1.068,.831))
        if paper:
            box(x,1.826,1.42,w,.049,.743,C,1.37)
            for j in range(6):
                box(lo+j*w/5,1.822,2.161,.021,.051,1.382,C,1.189)
            for j in range(9):
                box(x,1.816,2.19+j*.166,w,.041,.026,C,1.031)
            for j in range(5):
                box(lo+j*w/4,1.785,1.454,.029,.048,.694,C,1.21)
        else:
            for j in range(14):
                box(x,1.829,1.46+j*.154,w,.027,.004,C,.659)
        for s in [-1,1]:
            box(x+s*(w*.5-.106),1.801,1.514,.032,.054,1.941,C,1.062)
        for z in [1.512,3.403]:
            box(x,1.813,z,w-.201,.037,.049,C,.939)
        box(lo,1.789,1.39,.101,.212,2.628,I,rgb('654c32'))
    for z in [1.421,3.537,4.019]:
        box(6.68,1.767,z,13.36,.228,.081,I,rgb('5d4a36'))
    for j in range(10):
        box(6.68,.523+j*.136,1.306,13.42,.13,.124,C,1.51)
    for x in [.163,2.661,5.124,8.43,11.31,13.161]:
        box(x,.563,1.162,.111,.151,.249,C,.678)
    # Each column has a load bearing block and a square stone base.
    for x in [0,6.184,8.773,11.,13.24]:
        box(x,0,1.168,.203,.221,.107,G,.911)
        s=.033 if x>8 else .067 if x>2 else .151
        box(x,0,1.237,s,s,2.47,I,rgb('86643e'))
        box(x,-s*.51,1.247,.008,.007,2.416,I,rgb('b79062'))
        box(x,1.039,3.659,s*1.12,2.26,.136,C,.666)
        box(x,0,3.592,s*1.18,s*1.55,.141,C,.831)
    box(6.563,0,3.651,14.024,.134,.084,I,rgb('826548'))
    box(6.563,-.117,3.649,14.017,.016,.025,C,1.08)
    for i in range(75):
        x=-.59+i*.189
        a=(x,-.123,3.777)
        beam(a,(x,2.245,4.006),.039,C,.639,4)
        box(x,-.163,3.753,.056,.028,.047,I,rgb('d9c291'))
    box(6.576,-.128,3.852,14.154,.103,.091,S,.467)
    roof(6.613,3.669,3.962,14.468,7.623,1.607,False,0,True,S,.972)
    world()

def garden():
    slab(0,7.67,18.81,19.39,1.212,'earth',(2.361,2.29,2.1))
    for j in range(12):
        x,y=-5.488+.474*j,16.537-.562*j
        oval(x,y,1.218,.328,.347,.058,'paving',R(.98,1.48),9,4,.17)
    x,y,z=p(1107,991,13.724)
    for dz,r,h in [(0,.24,.13),(.13,.086,.59),(.72,.21,.136),(.85,.158,.31),(1.16,.27,.07)]:
        beam((x,y,1.18+dz),(x,y,1.18+dz+h),r,G,1.13,8)
    beam((x,y,2.395),(x,y,2.589),.327,G,1.13,6,.067)
    oval(x,y,2.604,.058,.067,.086,G,1.32)
    for j in range(34):
        x=R(-1.599,2.126) if j<18 else R(-8.4,-3.422)
        y=R(13.92,16.54) if j<18 else R(7.992,8.981)
        height=R(.375,.816)
        oval(x,y,1.274,.599,.474,height*.843,'leaves',(1.496,1.084,.725),7,4)
        oval(x,y,1.286,.696,.648,height,'spray',(1.88,1.217,.847),61,4)
    for x,y in [(-4.614,9.855),(-3.829,9.082),(-3.337,9.117)]:
        oval(x,y,1.233,.529,.515,.537,G,1.24,9,6,.24)
    maple(-9.134,16.342,3.769,.472,1.73)
    maple(-2.556,22.658,4.26,.425,1.47)
    maple(-6.897,7.046,10.451,.201,.675)
    maple(2.869,14.77,6.403,.331,1.21)
    maple(6.426,19.54,13.421,.398,.977)

def palace():
    # Five receding floors. The broad double gables alternate with a single
    # central gable, and the gilt verge covers wrap around to the inner court.
    local(-5.728,46.17,-.023)
    z=11.03
    for j,(w,v,rh) in enumerate([(15.63,126,1.741),(13.18,94,1.43),(11.593,60,1.327),
                                  (9.29,34,1.322),(7.231,-1,1.64)]):
        d=.776*w
        edge=-d*.5-1.02
        eave=camera.z(v*3,46.17+edge)
        h=eave-z
        facade(0,0,z,w,d,h,5 if j<3 else 3)
        for side in [-1,1]:
            # Pale plaster panels around the slatted upper windows.
            for u in range(5 if j<3 else 3):
                w0=w/(5 if j<3 else 3)
                x0=(u+.5)*w0-w*.5
                for s in [-1,1]:
                    box(x0+s*.331*w0,side*(d*.5+.127),z+.398*h,w0*.278,.086,h*.342,I,(1.439,1.484,1.491))
            at=side*(d*.5+.164)
            box(0,at,eave-.523,w+.044,.113,.194,I,rgb('2b7588'))
            box(0,at,eave-.61,w+.044,.143,.069,I,rgb('7f6651'))
            for sx in (-1,1):
                oval(sx*(w*.5+1.07),side*(d*.5+.977),eave+.19*rh,.151,.15,.153,'bronze',rgb('f7ad4e'))
        roof(0,0,eave,w+2.222,d+2.028,rh,False,1,True,S,1.426)
        if j==4:balcony(0,0,z+.061,w+.553,d+.59)
        elif j<4:
            for x in ([-3.137,3.137] if j==0 else [0]):
                width=2.719 if j==0 else 3.512
                top=1.473 if j==0 else 1.949
                dormer(x,edge,eave+.131,width,top)
                for u in [-1,1]:
                    beam((x+u*width*.513,edge-.235,eave+.179),(x,edge-.235,eave+top+.235),.087,I,(1.96,1.051,.499),8)
                oval(x,edge-.251,eave+top+.274,.112,.093,.144,I,(1.866,1.103,.501))
        z=eave+.525
    world()

def build():
    world()
    rampart(-4.36,48.3,27.39,19.31,1.07,11.03,3.07)
    wall((-16.64,38.66),(11.18,38.66),11.03,1.853)
    palace()
    # A lower western curtain projects beyond the keep.
    rampart(-24.,48.,13.4,17.8,1.09,10.577,1.567)
    wall((-30.29,39.33),(-16.721,39.33),10.577,.744)
    world()
    # A second line of low walls and the boarded service entrance.
    for x,w in [(-11.719,7.681),(4.615,19.08)]:
        box(x,18.11,1.141,w,.669,1.755,C,.91)
        box(x,18.11,2.416,w,.69,.486,L,1.079)
        for j in range(round(w/.491)):
            box(x-w/2+j*.491,17.72,1.183,.042,.07,1.38,C,.581)
        roof(x,18.11,2.617,w+.28,1.229,.405,False,0,True,S,1.14)
    for x in [-7.787,-5.216]:
        box(x,17.35,1.174,.139,.207,1.711,I,rgb('64442b'))
    for j in range(23):
        box(-7.879+j*.128,17.468,1.192,.127,.164,1.987,C,R(.81,1.34))
    for x in [-7.879,-4.923]:box(x,17.48,1.17,.148,.26,2.35,C,.65)
    roof(-6.401,17.64,3.086,3.336,2.27,.797,False,0,True,S,1.16)
    home(-5.16,25.4,1.18,5.41,4.48,pi/2,0)
    home(-11.55,24.56,1.18,5.37,6.33,0,0)
    world()
    for i in range(19):
        box(-15.11+i*1.415,38.058,11.096,.032,.058,1.408,C,.78)
    box(-3.21,38.012,11.024,26.432,.102,1.082,I,rgb('90765f'))
    box(-3.21,37.929,12.103,26.44,.104,.098,C,.644)
    garden()
    veranda()
    return camera.lens(34)

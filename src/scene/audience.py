"""Ceremonial approach. Timber audience hall with karahafu entrance and pond."""
from structures import *
from survey import Survey,interpolate
from courtyards import pine
from coastroad import rock

cam=Survey(2.563,1470.,.047)
p=cam.point
lacquer=rgb('542d36')
gilt=rgb('d5b569')
tile=rgb('665467')

def entrance():
    # Profile from the crest down to the two turned tips of a curved bargeboard.
    local(-2.243,19.17,0)
    for side in [-1,1]:
        box(side*1.273,0,1.195,.18,.189,3.31,I,lacquer)
        box(side*1.273,0,1.211,.216,.21,.18,G)
        for z in [1.462,3.94,4.49]:
            box(side*1.273,0,z,.211,.227,.096,I,gilt)
        for v in [0.,1.34]:
            box(side*1.273,v+.58,4.488,.142,1.57,.219,I,lacquer)
    box(0,1.721,1.61,2.482,.142,2.46,I,rgb('321d28'))
    for k in range(4):box(-.887+.595*k,1.631,2.013,.536,.107,1.596,I,rgb('714850'))
    box(0,0,4.212,3.13,.256,.18,I,lacquer)
    box(0,1.29,1.474,3.423,2.73,.14,I,lacquer)
    for i in range(3):
        box(0,-.529+i*.194,1.2,2.765,.231,(i+1)*.117,'paving',1.34)
    def point(t,y,h=0):
        k=t*pi
        return 2.497*t,y,5.067-.633*sin(.545*k)**2+.084*cos(2*k)+h+.049*y
    for j in range(36):
        a,b=j/18-1,(j+1)/18-1
        def strip(y,h,k):
            return [point(a,y,h),point(b,y,h),point(b,y,k),point(a,y,k)]
        loft(strip(-.46,-.373,0),strip(2.66,-.373,0),I,tile)
        beam(point(a,-.461),point(a,2.66),.034,I,rgb('9e8692'),6)
        for h,k,c in [(-.293,.071,lacquer),(-.15,.047,gilt),(-.075,.086,tile)]:
            beam(point(a,-.498,h),point(b,-.498,h),k,I,c,6)
    for t in range(5):
        oval(0,-.493,4.398+t*.065,.23-.034*t,.099,.047,I,gilt)
    world()

def hall():
    x,y=-7.496,26.13
    z=1.206
    slab(x,y,17.627,10.63,z+.241,G,1.07)
    box(x,y,z+.21,17.03,10.12,3.14,L,.99)
    for side in [-1,1]:
        v=y+side*5.071
        box(x,v,1.453,17.05,.12,.685,I,lacquer)
        for k in [1.408,1.656,2.1,3.91,4.321]:
            box(x,v,k,17.217,.167,.086,I,lacquer)
        for k in range(12):
            u=x-8.417+k*1.528
            box(u,v,1.458,.139,.296,2.994,I,lacquer)
            box(u-.742,v,2.114,.056,.152,1.87,I,lacquer)
        box(x+side*8.55,y,1.46,.126,10.11,.63,I,lacquer)
        for k in range(8):
            box(x+side*8.55,y-5.02+k*1.431,1.41,.282,.117,3.23,I,lacquer)
    for k in range(8):
        box(x,20.11+.123*k,1.464,17.18,.123,.138,I,rgb('72504c'))
    for j in range(9):
        u=x-8.16+j*2.026
        box(u,20.01,1.208,.13,.17,3.35,I,lacquer)
        box(u,20.04,1.48,.167,.17,.14,I,gilt)
    for j in range(62):
        box(x-8.92+j*.289,20.539,4.324,.118,1.694,.137,I,lacquer)
    roof(x,y,4.333,18.611,12.79,2.12,False,0,True,S,.83)
    # Open lattice in the gable above the hall, behind the entrance.
    a,b,c=[p(u,v,20.24) for u,v in [(333,446),(614,195),(875,450)]]
    loft([a,b,c],[(x,y+4.87,z) for x,y,z in (a,b,c)],I,rgb('3b283d'))
    for corner in (a,c):
        for j in range(20):
            def pt(t,d,h):
                u,v,z=interpolate(b,corner,t)
                return u,v+d,z+h-.254*sin(t*pi)
            for h,col,r in [(.052,tile,.098),(-.094,rgb('ad8f87'),.052),(-.246,lacquer,.133)]:
                beam(pt(j/20,-.09,h),pt((j+1)/20,-.09,h),r,I,col,7)
            t=j/20
            u,v,z=pt(t,-.063,-.227)
            if z>a[2]:
                box(u,v,a[2],.036,.046,z-a[2],I,rgb('795e68'))
                if j in (2,3,4,9,10):oval(u,v-.143,z,.093,.066,.092,I,gilt,6,4)
            beam(pt(t,0,.08),pt(t,4.914,.08),.047,I,tile,5)
    for j in range(5):
        beam(interpolate(a,b,j*.141),interpolate(c,b,j*.141),.037,I,tile)
    for j in range(3):
        oval(b[0],b[1]-.316,b[2]-1.21+j*.149,.109+j*.061,.061,.11,I,gilt)
    entrance()

def build():
    world()
    slab(0,16,54,46,1.212,'earth',1.47)
    hall()
    home(-20.1,19.,1.209,8.1,11.1,pi/2,2)
    for s in [-1,1]:
        wall((9.79+s*1.716,33.89),(9.79+s*26.2,33.89),1.209,1.77,False)
        for j in range(12):
            box(9.79+s*(1.77+j*2.011),33.508,1.205,.105,.095,1.77,C,.56)
    lintel(9.79,33.7,1.202,3.433,2.536)
    for j in range(12):
        box(8.18+j*.291,33.63,1.202,.28,.124,2.416,C,R(.71,.98))
    for z in [1.43,2.24,3.25]:box(9.79,33.53,z,3.471,.119,.091,C,.64)
    citadel(19.28,51.38,4.51,6.1,2,False,.136)
    home(5.04,44.12,1.209,7.93,6.94,0,1)
    tree(10.914,21.12,1.212,3.312)
    for j in [-1,1]:
        for t in range(12):
            def edge(k,u):
                y=2.+k*1.123
                x=j*17 if u else 1.083+j*(2.107+.011*y+.094*sin(.84*y)+R(-.13,.17))
                return x,y,1.232
            a,b=(edge(t,0),edge(t,1)) if t==0 else (c,d)
            c,d=edge(t+1,0),edge(t+1,1)
            poly([a,b,d,c],'grass',1.44)
        for i in range(71):
            x=j*R(4.1,11.)+1.13;y=R(6.,14.66)
            oval(x,y,1.224,.411,.512,R(.135,.418),'leaves',R(.87,1.58),8,6,.27)
    oval(-7.85,10.74,1.247,3.4,2.285,.065,'pond',1.,27,6,.174)
    for j in range(19):
        a=j*.33
        rock(-8+3.346*cos(a),10.74+2.318*sin(a),1.287,R(.34,.618),R(.4,.747),1.118)
    for k in range(15):oval(5.48+R(-.51,.69),10.07+R(-.56,.67),1.43,.511,.462,.562,'leaves',R(.71,1.4),9,6,.28)
    for x,y in [(4.331,10.84),(4.553,11.),(-4.566,14.89)]:
        rock(x,y,1.271,.633,.957,1.052)
    return cam.lens(42.)

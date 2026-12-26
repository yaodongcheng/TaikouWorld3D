"""Castle town along a canal, with a footbridge, flood gate and two open towers."""
from structures import *
from survey import Survey,interpolate,frame
from whitegate import finial

cam=Survey(3.31,1456.,.038125)
p=cam.point
rail=rgb('493533')

def walk():
    # Opposite banks have different path widths; top edge of the bridge faces south.
    rows=[]
    for u,v,y in [(791,739,18.31),(1235,731,18.31),(1123,705,20.62),(746,710,20.62)]:
        a=p(u,v,y)
        rows.append(a)
    for j in range(24):
        pts=[interpolate(rows[a],rows[b],t/24) for a,b,t in [(0,1,j),(0,1,j+1),(3,2,j+1),(3,2,j)]]
        loft([(x,y,z-.127) for x,y,z in pts],pts,C,R(.79,1.21))
    for i,k in [(0,1),(3,2)]:
        a,b=rows[i],rows[k]
        for h in [-.14,.037,.419,.785]:
            beam((a[0],a[1],a[2]+h),(b[0],b[1],b[2]+h),.049,I,rail,6)
        for j in range(9):
            x,y,z=interpolate(a,b,j/8)
            r=.068 if j in (0,8) else .043
            beam((x,y,z),(x,y,z+.92),r,I,rail,7)
            if j in (0,8):finial(x,y,z+.91,r*1.14)
            if j in (1,3,5,7):
                beam((x,y,-.54),(x,y,z-.109),.071,I,rail,7)
                beam((x,y,.25),(x-.873,y,z-.177),.038,I,rail,5)
    for x in [2.612,3.334]:
        figure(x,19.586,1.34,1,True,-1.177)

def lookout(x,y,z,w,h):
    local(x,y,-.201)
    for j in range(9):
        a,b=z+j*h/9,z+(j+1)*h/9
        rim(0,0,a,2*w,2*w,.053,C,.74)
        for side in [-1,1]:
            for v in [-1,0,1]:
                box(side*w,v*w,a,.107,.103,b-a,C,.681)
                box(v*w,side*w,a,.1,.105,b-a,C,.724)
            if j%2==0:beam((-w,w*side,a),(w,w*side,b),.065,C,.779)
    box(0,0,z+h-.336,2*w,2*w,.124,C,.817)
    for s in [-1,1]:
        a,b=(s*(w+.448),-w-.52,z+h),(0,-w-.52,z+h+1.08)
        poly([a,b,(0,w+.53,z+h+1.08),(a[0],w+.53,z+h)],S,.723)
        beam(a,b,.066,C,1.02)
    world()

def gate():
    local(4.704,23.24,-.038)
    box(0,0,1.15,2.381,6.214,4.38,L,1.031)
    for s in [-1,1]:
        box(1.221*s,0,1.218,.172,5.238,2.491,C,1.124)
        box(1.221*s,0,4.362,.173,3.95,.531,B,D)
        for j in range(16):
            box(1.321*s,-1.95+j*.256,1.22,.069,.104,4.1,C,.79)
    for s in [-1,1]:
        box(1.236*s,-3.146,1.21,.124,.167,4.22,I,rail)
    box(0,-3.17,3.687,2.64,.122,.154,I,rail)
    for j in range(16):
        box(-1.269+j*.17,-3.15,1.21,.166,.13,2.51,C,R(.897,1.2))
    box(0,-3.156,4.284,2.139,.091,.61,B,D)
    for j in range(10):box(-.976+j*.212,-3.203,4.268,.067,.047,.669,C,.64)
    for z in [3.678,4.121,5.092,5.441]:
        rim(0,0,z,2.932,6.399,.067,C,.648)
    for side in [-1,1]:
        a=(side*1.653,-3.381,5.364)
        b=(0,-3.381,6.58)
        poly([a,b,(0,-3.381,5.364)],L,1.12)
        poly([a,b,(0,3.38,6.58),(a[0],3.38,5.364)],S,.984)
        beam(a,b,.097,S,.78)
        for j in range(26):
            v=-3.321+j*.265
            beam((a[0],v,a[2]),(0,v,b[2]),.041,S,1.159,6)
    roof(-1.341,0,3.366,1.364,5.832,.443,True,0,False,S,1.12)
    world()

def build():
    # The canal bends west. Both revetments, walking strips and plots follow it.
    for side in [-1,1]:
        inside=4.012 if side<0 else 8.93
        def bank(y,u,z):return (inside-.312*y+u*side,y,z)
        for a,b in [(-39,0),(0,18),(18,38),(38,51)]:
            for u,v,h,k,mat,t in [(0,.84,-.57,1.18,'grass',1.17),(.84,1.5,1.18,1.21,'grass',1.38),(1.5,61,1.21,1.21,'earth',1.35)]:
                poly([bank(a,u,h),bank(b,u,h),bank(b,v,k),bank(a,v,k)],mat,t)
            poly([bank(a,61,-2),bank(b,61,-2),bank(b,61,1.21),bank(a,61,1.21)],G)
        for j in range(700):
            y=R(1,43);u=R(.47,1.43)
            x,y,z=bank(y,u,min(1.2,-.57+u*2.08))
            oval(x,y,z,.147,.147,R(.131,.293),'rice',R(.938,1.83),6,2)
        if side>0:
            for j in range(76):
                x,v,z=bank(2.46+j*.27,.276,.022)
                oval(x,v,z,.193,.216,R(.134,.239),G,R(.86,1.24),7,5,.271)
        else:
            for j in range(642):
                x,v,z=bank(R(4.3,21.),R(4.208,4.66),1.21)
                oval(x,v,z,.134,.121,R(.061,.217),'rice',R(.677,1.028),5,2)
        u=5.493 if side<0 else 1.76
        for y,end in [(-32,17.8),(21.1,34),(37,51)]:
            a,b=bank(y,u,1.21),bank(end,u,1.21)
            wall(a[:2],b[:2],1.21,2.42 if side>0 else 2.25,side>0)
            if side<0:
                w,rot=frame(a,b)
                local(a[0],a[1],rot)
                for j in range(round(w/1.61)):
                    offset=j*1.61
                    box(offset,-.619,1.21,.089,.114,2.312,I,rail)
                    box(offset+.73,-.544,2.551,.346,.117,.601,I,rgb('382837'))
                box(w*.5,-.562,1.208,w,.131,1.143,C,.61)
                box(w*.5,-.546,2.291,w,.117,.098,I,rail)
                world()
            for q in range(5):
                edge((a[0]-.391*side,a[1]),(b[0]-.391*side,b[1]),1.34+q*.229,.138,C,.59)
            edge(a[:2],b[:2],2.44,.073,C,.61)
            for k in range(int((end-y)/2)):
                x,v,_=bank(y+k*2,u,1.21)
                box(x,v,1.21,1.06,.104,2.09,C,.52)
        for y in ((-21,-12,-3,6,14,23,32,41) if side<0 else (-21,-12,-3,7,30,40)):
            x,y,z=bank(y,u+4.07,1.21)
            home(x,y,z,7.1,6,-side*pi/2+.303,1,False)
    walk()
    for y in [35.51,-9]:
        span(6.38-.312*y,y,1.27,8.76,2.67,pi/2,.12)
    # Timber gatehouse on the raised east bank and its covered gallery.
    gate()
    lookout(4.928,34.19,1.22,1.594,10.624)
    lookout(-5.449,44.112,1.21,.981,9.78)
    for x,y in [(-9.765,19.57),(-10.5,22),(-14,26),(-16,24),(10.7,28),(8.1,31),(9.4,35),(1,43),(-13,32)]:
        tree(x,y,1.21,R(4.3,7.1))
    for x,y,w,z in [(-18,55,32,5.84),(5,54,20,8.29),(23,52,19,11.92),(42,52,20,12.67)]:
        loft(rect(x,y,1.12,w+6,24),rect(x,y,z,w,18),'grass',1.39)
        wall((x-w*.49,y-9),(x+w*.49,y-9),z,1.65)
        for j in range(8):tree(x+R(-w*.52,w*.52),y-11,1.19,R(3,6.1))
    keep(22.86,51,11.93,6.817,4,2.36,False,-.31)
    keep(13.63,53,8.32,4.03,2,2.09)
    keep(-7.4,51,5.84,5.23,1)
    return cam.lens(32)

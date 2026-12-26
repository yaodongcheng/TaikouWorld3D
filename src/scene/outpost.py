"""Earth causeway with a continuous split-log palisade and timber watch huts."""
from structures import *
from survey import Survey, interpolate

cam=Survey(3.46,1387.,.01385)
p=cam.point
iron=rgb('352927')
pine=rgb('965f35')

def lookout(x,y,z,w,h,angle,high=False):
    local(x,y,angle)
    d=w*.75
    for s in [-1,1]:
        for t in [-1,1]:
            box(s*w*.408,t*d*.418,z,.18,.18,h+1.87,C,.79)
        for k in range(4):
            rim(0,0,z+k*h/4,w*.84,d*.86,.091,C,.72)
        beam((s*w*.4,-d*.41,z+h*.31),(-s*w*.4,-d*.41,z+h),.069,C,.89)
        beam((w*.4,s*d*.41,z+h*.31),(w*.4,-s*d*.41,z+h),.067,C,.89)
        beam((s*w*.47,-d*.52,z+h+1.63),(0,-d*.52,z+h+2.52),.096,C,.71)
    box(0,0,z+h,w+.21,d+.17,.159,C,.73)
    for i in range(3):
        rim(0,0,z+h+.24+i*.27,w+i*.086,d+i*.086,.216,C,.91)
    for j in range(5):
        box(w*(j*.25-.5),-d*.5,z+h,.105,.17,.95,C,.59)
    for s in [-1,1]:
        a=(s*w*.451,-d*.52,z+h+1.75)
        b=(0,-d*.52,z+h+2.59)
        poly([a,b,(0,d*.52,b[2]),(a[0],d*.52,a[2])],C,.76)
        for i in range(22):
            v=d*(i/21-.5)
            beam((a[0],v,a[2]),(0,v,b[2]),.054,C,R(.76,1.12),6)
        for t in [-1,1]:
            box(s*w*.354,t*d*.36,z+h,.127,.127,1.98,C,.63)
    beam((0,-d*.546,z+h+2.59),(0,d*.546,z+h+2.59),.09,C,.53,6)
    world()
    if not high:
        for k in [-1,1]:
            u=k*w*.247
            figure(x-u*sin(angle),y+u*cos(angle),z+h+.16,2,True,k*.51)

def build():
    world()
    quay(0,46,112,48,1.12)
    # Broad footing at the near end joins the village street on the opposite shore.
    top=[(-4.39,-1.1,1.19),(3.46,-1.1,1.19),
         (cam.x(1391,21.87,714),22.91,1.19),(cam.x(708,21.87,714),22.91,1.19)]
    loft([(x,y,-1.) for x,y,z in top],top,'earth',1.49)
    # Crumbled earth and rubble along both edges of the causeway.
    for i,j in [(0,3),(1,2)]:
        a,b=top[i],top[j]
        strand(a[:2],b[:2],1.13,.276,.48)
        for k in range(96):
            t=k/95
            x=a[0]+(b[0]-a[0])*t
            y=a[1]+(b[1]-a[1])*t
            r=R(.087,.31)
            oval(x+R(-.26,.26),y,1.175,r,r*.79,r*.57,'earth',R(.66,1.37),7,4,.21)
        for k in range(580):
            x,y,z=interpolate(a,b,R(.17,.98))
            u=R(0,1)**1.81
            r=R(.014,.105)*(1.-u*.61)
            oval(x+(1 if i==0 else -1)*u*2.77,y,1.195,r,r*.68,r*.21,'earth',R(.49,1.56),6,3,.22)
    for s in [-1,1]:
        u=3.571+s*2.54
        v=u+s*1.47
        for j in range(13):
            box(u+s*(.16+j*.107),22.66,1.141,.109,.201,3.05,C,R(.96,1.32))
        for z in [1.21,2.35,3.24,4.23]:
            box(u+s*.782,22.58,z,1.636,.282,.122,C,.57)
        for z in [1.69,2.27]:
            box(u+s*.42,22.391,z,.589,.067,.083,I,iron)
        box(v,22.56,1.14,.205,.31,3.09,C,.79)
        box((u+v)/2,22.57,4.23,1.93,.62,.148,C,.96)
        box(u,22.51,1.14,.416,.432,5.18,C,1.26)
        for z in [1.14,5.994]:box(u,22.51,z,.452,.456,.252,I,iron)
        for j in range(11):
            box(u-s*(.235+.033*j),22.71+.189*j,1.15,.163,.212,3.92,C,.72)
        figure(3.571+s*1.419,22.17,1.18,2,True,-s*.41)
        length=abs(s*47-v)
        for i in range(round(length/.265)+1):
            x=v+s*(.19+i*.265)
            y=22.61+R(-.032,.032)
            h=R(3.71,3.863)
            beam((x,y,1.08),(x,y,h),.132,C,R(.36,1.02),7)
            beam((x,y,h),(x+.029,y,h+R(.178,.326)),.132,C,R(1.12,1.57),7,.013)
        for z in [1.54,2.54,3.42]:
            beam((v,22.467,z),(s*47,22.467,z),.018,I,iron)
        for j in range(98):
            x=v+s*j*.372
            r=R(.256,.492)
            oval(x,21.76,.372,r,.77,.98,'earth',R(.41,.69),8,5,.36)
            oval(x,20.31,.01,r*1.21,1.56,.65,'earth',R(.29,.51),8,5,.31)
        wallfoot=[(v,18.5,-.21),(v+s*39.,18.5,-.21),(v+s*39.,21.91,1.07),(v,21.91,1.07)]
        poly(wallfoot,'earth',.55)
    box(3.57,22.55,5.112,6.52,.34,.334,C,1.32)
    for x in [.391,6.75]:box(x,22.55,5.105,.192,.366,.394,I,iron)
    lookout(-3.93,26.96,1.131,5.35,3.82,-1.41)
    lookout(12.15,27.81,1.131,5.22,3.89,-1.76)
    lookout(-14.72,37.1,1.131,5.12,8.62,.33,True)
    lookout(12.81,41.32,1.131,2.75,5.57,1.43,True)
    home(-15.96,30.41,1.131,9.63,10.73,1.123,2)
    home(7.84,49.37,1.131,10.61,5.13,.12,1)
    for j in range(4):
        beam((7.34+1.723*j,57,1.12),(7.34+1.723*j,57,8.2),.19,C,.64)
        for i in range(5):
            oval(7.34+1.723*j,57,7.04+.582*i,.91-i*.136,.83-i*.141,1.46,'leaves',1.25,8,6,.22)
    for s in [-1,1]:
        district(22*s,47,3,5,1.12,-pi/2*s,0)
        for k in range(14):tree(s*R(8.41,25.4),R(31,39),1.13,R(3.58,5.96))
    return cam.lens(26)

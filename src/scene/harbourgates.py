"""Harbour castle with a timber crossing and an inset guard quay."""
from structures import *
from survey import Survey,frame,interpolate
from masonry import facing

cam=Survey(4.69,1500.,-.04667)
p=cam.point
deck=2.84

def crossing():
    # Positions of the five principal posts along a curved crossing, starting ashore.
    knots=[(-19.1,13.73),(-10.12,10.32),(-5.151,8.03),(-2.293,7.203),(-.172,6.465),
           (1.946,5.52),(4.072,5.068),(11.21,1.01),(17.58,-1.24)]
    # Crown and clearance of each rail are independent of the deck slope.
    def heights(x,y):
        u=960+1500*x/y if y>0 else 2310
        u=max(-230,min(2310,u))
        y=max(4.93,min(8.08,y))
        return [(-.169,.19),
                (cam.z(768+.077*u,y)-deck-.126,.196),
                (cam.z(686+.056*u+3*max(0,1-abs(u-1320)/450),y)-deck-.088,.128),
                (cam.z(599+.0348*u-4*max(0,1-abs(u-910)/465)+2*max(0,(u-1516)/430),y)-deck-.037,.038)]
    for i,(x,y) in enumerate(knots):
        if i<len(knots)-1:
            u,v=knots[i+1]
            count=round(math.hypot(u-x,v-y)/.301)
            def at(t,l,h):
                return (x+t*(u-x)-l*.342,y+t*(v-y)-l*.94,deck+h)
            for k in range(count):
                a,b=k/count,(k+1)/count
                top=[at(a,0,0),at(b,0,0),at(b,7.69,0),at(a,7.69,0)]
                tone=R(.89,1.15)
                loft([(x,y,z-.145) for x,y,z in top],top,C,(tone*1.17,tone*1.28,tone*.93))
                beam(top[0],top[-1],.006,I,rgb('724628'),5)
                for j in range(5):
                    q=R(a,b)
                    start=R(.21,6.94)
                    beam(at(q,start,.001),at(q,start+R(.16,.58),.001),.004,C,R(.58,1.48),4)
            for l in [0,7.51]:
                sections=list(zip(heights(x,y),heights(u,v)))
                for index,((h,w),(j,_)) in enumerate(sections):
                    if index==3:
                        beam(at(0,l,h),at(1,l,j),w,C,1.18,12)
                    else:
                        a,b=at(0,l,h),at(1,l,j)
                        length,r=frame(a,b)
                        local(a[0],a[1],r)
                        def face(level,width):
                            return [(0,-width,a[2]+level),(length,-width,b[2]+level),
                                    (length,width,b[2]+level),(0,width,a[2]+level)]
                        loft(face(-w*.59,.082),face(w*.59,.082),C,1.14 if index else .83)
                        if index==1:
                            footing=[(x,y,deck-.16) for x,y,z in face(0,.079)]
                            loft(footing,face(-w*.59,.079),C,.78)
                        loft(face(w*.59,.084),face(w*.59+.01,.084),I,rgb('deb476'))
                        world()
                lo=(sections[1][0][0]+sections[1][1][0])*.5
                hi=(sections[2][0][0]+sections[2][1][0])*.5
                beam(at(.5,l,lo),at(.5,l,hi),.078,C,1.18,6)
        for l in [0,7.51]:
            a=x-.342*l;b=y-.94*l
            box(a,b,deck-.11,.136,.213,.113+heights(x,y)[3][0],C,.93)
            if i%2 or i==0:beam((a,b,-1),(a,b,deck-.13),.162,C,.72,10)
            if i==5:
                beam((a,b,deck-.067),(a,b,deck+1.27),.096,C,1.18,14)
                beam((a,b,deck+1.27),(a,b,deck+1.62),.066,C,1.33,14)
                for j in range(5):
                    h=deck+1.27+j*.066
                    beam((a,b,h),(a,b,h+.012),.076,I,rgb('5b4230'),14)
                oval(a,b,deck+1.638,.073,.073,.067,'bronze',rgb('b97b41'),14,7)
    quay(16.56,-3,9.6,9.56,deck)
    quay(-19.58,7.24,8.31,15.74,deck)
    span(-24.1,23.31,deck,24.88,3.42,.184,.04)
    quay(-23.4,10.31,9.57,5.71,deck)
    quay(-22.6,37,8.48,9.91,deck)
    steps(SEC,-20.78,38.71,deck,3.17,5.46,2.07)
    world()

def bastion(a,b,height,depth=4,panels=True):
    w,rot=frame(a,b)
    local(a[0],a[1],rot)
    base=rect(w*.5,depth/2,-1,w+2.1,depth+2.69)
    top=rect(w*.5,depth/2,height,w,depth)
    loft(base,top,G,.74)
    facing(base[0],base[1],top[1],top[0],round(w/.66),11,round(w*31),(.582,.553,.511))
    if panels:
        box(w*.5,1.23,height,w,2.47,1.961,L,1.096)
        for j in range(4):box(w*.5,-.043,height+.18*j,w,.1,.167,C,.81)
        for j in range(int(w/.25)):
            x=.125+.25*j
            box(x,-.023,height+1.05,.197,.08,.434,B,D)
            box(x,-.067,height+1.05,.015,.029,.448,C,.41)
        for j in [.781,1.536,1.79]:box(w/2,-.071,height+j,w+.1,.085,.063,C,.89)
        roof(w/2,1.19,height+1.9,w+.86,3.54,1.066,False,0,True,S,.91)
    world()

def build():
    world()
    bastion(p(-632,455,31),p(318,461,32),4.91)
    bastion(p(318,461,32),p(416,454,41),4.91)
    bastion(p(539,467,43),p(758,469,44),4.81)
    bastion(p(758,469,44),p(1031,464,55),4.81)
    rampart(-13.18,83,43,54,-1,4.78,1.21)
    bastion(p(841,407,54),p(1128,407,58),7.28,16,False)
    bastion(p(1128,407,58),p(1268,407,66),7.28,7,False)
    local(3.071,65.3,.328)
    rampart(0,0,13.15,12.54,-1,7.28,1.06)
    local(3.071,65.3,.328)
    for level,(z,w,d,h) in enumerate([(7.28,11.9,9.5,2.87),(10.61,8.76,7.65,2.65),
                                     (13.65,6.72,5.56,2.81),(17.03,4.68,4.23,4.37)]):
        facade(0,0,z,w,d,h,round(w/1.63))
        if level==3:balcony(0,0,z+.158,w+1.11,d+1.16)
        roof(0,0,z+h,w+2.52,d+2.36,w*.21+.48,False,0,True,S,1.11)
        if level in (0,1):
            for j in [-1,1]:
                box(j*(w*.5+.06),0,z+1.4,.168,d,.092,C,.67)
    world()
    world()
    quay(-12.66,40.37,8.24,12.81,1.61,'paving',1.41)
    home(-13.71,45.75,1.61,8.29,8.15,.082,0,False)
    steps(SEC,-12.8,33.1,.12,9.16,3.28,1.52)
    world()
    for i in range(12):figure(-15.73+i*.379,36.52,1.61,1,True,.15)
    for i in range(13):tree(R(-18,-8),R(58,73),4.81,R(3.,6.33))
    keep(-17.21,65.61,4.81,6.52,2,2.25,False,.26)
    crossing()
    return cam.lens(45)

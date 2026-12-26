"""Walled approach, courtyard gates and fortified switchbacks."""
from structures import *
from survey import Survey,interpolate,frame
from seawall import armour
from whitegate import finial
from masonry import courses

def flank(a,b,h,z=1.2):
    w,r=frame(a,b)
    local(a[0],a[1],r)
    rampart(w/2,.367,w,.74,z-.37,z+.64,.14)
    box(w/2,.35,z+.64,w,.71,h-.64,L,1.03)
    box(w/2,.354,z+h-.072,w,.843,.106,C,.74)
    roof(w*.5,.34,z+h,w+.46,1.55,.496,False,0,True,S,1.02)
    world()

def front(x,y,z,w,h):
    for side in [-1,1]:
        box(x+side*w/2,y,z,.173,.217,h,C,.42)
        box(x+side*w/2,y+1.62,z,.173,.217,h,C,.49)
    box(x,y,z+h-.39,w+.21,.188,.182,C,.77)
    box(x,y,z+h-.12,w+.83,.392,.171,C,.61)
    for side in [-1,1]:
        a=(x+side*(w*.57+.41),y-.41,z+h-.036)
        b=(x,y-.41,z+h+1.31)
        poly([a,b,(x,y-.41,z+h)],C,.63)
        poly([a,b,(x,y+2.04,b[2]),(a[0],y+2.04,a[2])],S,1.26)
        beam(a,b,.094,C,.72)
        for j in range(16):
            v=y-.49+.17*j
            beam((a[0],v,a[2]),(x,v,b[2]),.052,S,1.34,6)

def pine(x,y,z,h):
    beam((x,y,z),(x+.08*h,y,z+h),.204,C,.59,8,.049)
    for k in range(19):
        a=k*2.4
        r=R(.23,.39)*h*(1-k*.034)
        t=z+h*(.48+k*.027)
        u,v=x+.08*h+r*cos(a),y+r*sin(a)
        beam((x+.04*h,y,t-.12*h),(u,v,t),.075,C,.56,6,.021)
        for j in range(3):
            oval(u+R(-.8,.8),v+R(-.68,.68),t+R(-.12,.17),h*.122,h*.097,h*.034,'leaves',R(.63,1.43),9,5,.37)

def avenue():
    cam=Survey(2.534,1480.,-.019)
    p=cam.point
    world()
    slab(-1.48,14,19.61,77,1.19,'earth',1.43)
    # Street wall recesses continue past both gates to the back courtyard.
    flank((-9.04,27.29),(-9.04,-6),4.14)
    flank((5.91,-6),(5.91,28.12),3.589)
    flank((-7.04,45.45),(-7.04,30.84),4.02)
    flank((4.97,31.06),(4.97,45.77),4.22)
    front(-7.58,26.76,1.2,3.44,3.74)
    front(5.89,26.42,1.2,3.22,3.14)
    for side in [-1,1]:
        district(side*22,19,5,8.5,Z0,-side*pi/2)
        home(side*12,33.81,1.2,9,5.77,.12,1,True)
        pine(13.214*side,24.96,1.2,8.23)
        for j in range(6):tree(R(8,26)*side,39+j*1.33,1.22,R(1.73,4.48))
    for x,y in [(-3.98,7.39),(-3.01,7.19)]:
        armour(x,y,1.19,True)
        a=(x-.199,y-.144,2.21)
        b=(x-.571,y+.173,4.33)
        beam(a,b,.019,C,.69,7)
        beam(b,(b[0]-.069,b[1],4.747),.042,G,.56,6,.004)
    figure(3.06,10.38,1.2,5,False,-.02)
    beam((3.06,10.38,2.88),(3.06,10.38,3.087),.322,I,rgb('988563'),11,.038)
    for x,y,k in [(-6.14,24.45,2),(-3.66,28.3,1),(-2.91,28.4,6),(.36,28.17,2),
                  (1.46,23.79,0),(2.11,21.43,1),(.97,32.36,5)]:
        figure(x,y,1.2,k,False,k*1.074)
    # Three terraces step back toward the donjon and west turret.
    front(-.77,42,1.18,4.22,2.56)
    for j in [-1,1]:
        home(j*6.01,47.23,1.21,7.69,5.4,0,1)
    for x,y,z,w,h in [(-20.21,61.53,12.87,19.78,1.76),(-22.,73,16.38,25.5,1.65),
                      (9.38,66.,8.58,32.,1.61),(12.94,82.3,12.43,28.11,2.13)]:
        rampart(x,y,w,19,1.12,z,2.86)
        wall((x-w/2,y-9.33),(x+w/2,y-9.33),z,h)
    for x,y,z,w,h in [(7.75,68.4,8.58,6.89,4),(-13.31,69.12,16.38,6.43,2),(21.,86.,12.43,5.94,1)]:
        keep(x,y,z,w,h,2.37,False,.07)
    rampart(-5.14,63,11.32,16,1.18,12.02,1.62)
    wall((-10.79,55),(.51,55),12.02,1.59)
    rampart(4.77,54.23,25.11,12,1.11,5.31,1.93)
    wall((-7.52,48.25),(17.03,48.25),5.31,1.27)
    for j in range(36):
        tree(R(-7.1,16.8),R(50,55),5.31,R(1.32,2.67))
    return cam.lens(41)

def moat_bridge():
    cam=Survey(3.29,1390.,.0065)
    p=cam.point
    world()
    # Recessed moat. The path on either side has individual stone courses.
    slab(0,-4,48,31,1.26,'earth',1.09)
    slab(-6.95,31,54,29,1.25,'earth',1.21)
    poly(rect(0,14,1.072,58,8.13),'pond')
    # The path climbs to the bridge sill. Close the abutment on all sides.
    top=[(-14,6.1,1.26),(13,6.1,1.26),(13,10.96,1.681),(-14,10.96,1.681)]
    loft([(x,y,.17) for x,y,z in top],top,'earth',1.04)
    slab(-4.5,18.4,20.1,6.3,1.47,'earth',1.14)
    # Broad irregular paving follows a continuous bed rather than a staircase.
    def joint(j,k):
        y=10.746-j*.719
        z=1.301+max(0.,min(.421,(y-6.1)*.0865))
        return -5.24+.328*j+k*(.574+j*.024),y,z
    grid={}
    for j in range(16):
        for k in range(10):
            x,y,z=joint(j,k)
            grid[j,k]=(x+R(-.093,.093),y+R(-.116,.116),z+R(-.013,.013))
    for j in range(15):
        for i in range(9):
            corners=[grid[j+1,i],grid[j+1,i+1],grid[j,i+1],grid[j,i]]
            mid=interpolate(corners[0],corners[2],.5)
            rim=[]
            for a,b in zip(corners,corners[1:]+corners[:1]):
                for f in [.113,.426,.883]:
                    rim.append(interpolate(interpolate(a,b,f),mid,R(.013,.084)))
            tone=R(.379,.537)
            loft([(x,y,z-.093) for x,y,z in rim],rim,'fieldstone',(tone,tone*.956,tone*.878))
    first=[p(263,764,10.48),p(964,758,10.48)]
    last=[p(283,652,21.18),p(606,652,21.18)]
    def at(i,t):
        x,y,z=interpolate(first[i],last[i],t)
        return x,y,z+sin(t*pi)*.18
    for j in range(44):
        t=j/44;q=(j+1)/44
        pts=[at(0,t),at(1,t),at(1,q),at(0,q)]
        loft([(x,y,z-.19) for x,y,z in pts],pts,I,rgb('734e49',R(.917,1.122)))
        beam(pts[0],pts[1],.012,C,.46,6)
        for i in [0,1]:
            if j%4:continue
            x,y,z=at(i,t)
            beam((x,y,z-.16),(x,y,z+1.021),.065,I,rgb('46323d'),8)
            finial(x,y,z+.979,.067)
            for h in [.12,.69,.956]:
                def v(k):
                    x,y,z=at(i,k)
                    return x,y,z+h
                beam(v(t),v((j+4)/44),.052,I,rgb('58414b'),6)
        def middle(t):return interpolate(at(0,t),at(1,t),.5)
        beam(middle(t),middle(q),.034,C,.51)
    for i in [0,1]:
        x,y,z=first[i];x2=x+(1 if i else -1)*1.12
        beam((x2,y,z-.161),(x2,y,z+1.083),.071,I,rgb('49363b'),8)
        finial(x2,y,z+1.08,.079)
        for h in [.11,.69,.944]:beam((x,y,z+h),(x2,y,z+h),.051,I,rgb('5e4151'))
    # Projecting corner, plaster panels over an inset stone sill.
    local(-3.247,17.748,.028)
    rampart(5.27,.076,10.67,.951,1.231,2.394,.195)
    box(5.28,0,2.394,10.64,.844,1.682,L,1.341)
    roof(5.29,0,4.061,11.,1.606,.438,False,0,True,S,.84)
    for j in range(11):
        beam((j*1.053,-.438,2.392),(j*1.053-.181,-.438,4.09),.081,I,rgb('4b3238'))
    world()
    flank((-5.42,18.),(-3.247,17.748),2.67)
    flank((-6.34,22.5),(-5.42,18.),2.77)
    flank((-19.4,19.58),(-11.14,19.58),2.91)
    x,y,z=p(421,640,23.2)
    for s in [-1,1]:
        box(x+s*1.774,y,1.26,.191,.285,3.94,I,rgb('853b30'))
        figure(x+s*1.327,y-.47,1.331,1,True,-s*.28)
    box(x,y,4.97,4.37,.59,.272,C,.634)
    for i in range(32):
        def node(i,v):
            t=i/32
            return (x+5.02*(t-.5),y+v,5.525+.643*sin(t*pi)**3+.21*abs(2*t-1)**9+.64*v)
        poly([node(i,-.57),node(i+1,-.57),node(i+1,.63),node(i,.63)],S,.91)
        back=lambda u:(node(u,0)[0],y,5.114)
        poly([node(i,0),node(i+1,0),back(i+1),back(i)],I,rgb('67484b'))
        beam(node(i,-.57),node(i+1,-.57),.118,C,.69,7)
        beam(node(i,-.57),node(i,.63),.051,S,1.211,7)
    home(.37,28.8,1.25,8.24,6.04,.28,1)
    dormer(1.42,24.76,4.43,5.81,1.77)
    wall((-12.86,31.36),(-4.17,31.36),1.25,1.21,False)
    home(-12.244,36.76,1.25,8.13,6.24,0,1)
    for x,y,w,z in [(-7.71,55.,10.2,16.73),(9.27,57.,17.45,17.99),(19.14,47.,12.8,16.27)]:
        rampart(x,y,w,16.,1,z,2.79)
        wall((x-w*.48,y-7.96),(x+w*.48,y-7.96),z,1.73)
        if y>20:keep(x,y,z,6.87,2)
    rampart(1.166,53.22,6.971,11.532,1.206,12.312,2.348)
    wall((-2.232,47.571),(4.511,47.571),12.346,1.46)
    # The eastern bartizan turns away from the bridge, tapering at the water.
    bottom=[p(1455,723,13.),p(2197,785,11.4),p(2197,600,34.),p(1742,600,34.)]
    upper=[p(1619,164,13.8),p(2197,112,12.41),p(2197,370,34.),p(1742,370,34.)]
    loft([(x,y,.86) for x,y,z in bottom],upper,G,.51)
    courses((bottom[0][0],13.,.89),(bottom[1][0],11.4,.89),upper[1],upper[0],13,13,774,(.281,.307,.392))
    local(upper[0][0],13.8,-.32)
    box(3.31,3.35,7.016,6.68,6.66,3.74,L,.61)
    for t in range(7):box(t*.946,0,7.019,.113,.192,3.719,C,.47)
    roof(3.33,3.35,10.752,7.37,7.48,1.86)
    world()
    for j in range(53):
        x=R(-21,19.)
        y=R(31,41)
        if x<-10 or x>-6:tree(x,y,1.26,R(4.53,8.13))
    rampart(0,44.88,45.2,5.379,1.25,4.746,1.12)
    for i in range(24):
        x=R(-22,22)
        tree(x,43.14,4.73,R(2.98,5.23))
    return cam.lens(28)

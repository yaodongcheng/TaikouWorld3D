"""Continuous graded roads, cliff faces and tidal rocks for the two coastal approaches."""
from structures import *
from survey import Survey, interpolate

camera=Survey(4.03,1374.,-.012)
p=camera.point

def rock(x,y,z,r,height,t=1):
    # Irregular broken crown on three rings with a broader foot and chipped sides.
    angle=R(0,pi)
    tint=R(.81,1.13)*t
    rings=[]
    for f,h in [(1.05,-.57),(.96,.061),(.61,.68),(.24,.82)]:
        points=[]
        for i in range(8):
            a=i*pi/4+angle+R(-.122,.122)
            k=f*R(.79,1.15)*r
            points.append((x+cos(a)*k+.19*h*r,y+sin(a)*k*.85,z+height*(h+R(-.14,.11))))
        rings.append(points)
    for j in range(3):
        loft(rings[j],rings[j+1],'fieldstone',(tint*.47,tint*.494,tint*.535))
    
def lane(points,coast):
    # Surveyed centres, heights and widths. The outer face goes all the way below water.
    rows=[]
    for a,b in zip(points,points[1:]):
        n=math.ceil(math.dist(a[:3],b[:3])/.37)
        for j in range(n):
            x,y,z,w=interpolate(a,b,j/n)
            rows.append([(x+coast*w*(k/8-.5),y,z+.069*sin(k*pi/8)+R(-.022,.022)) for k in range(9)])
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        for k in range(8):
            poly([a[k],b[k],b[k+1],a[k+1]],'earth',1.54)
        def beach(r,f):
            x,y,z=r[-1]
            return x+coast*1.42*f,y,z*(1-f)-f
        poly([a[-1],b[-1],beach(b,1),beach(a,1)],G,.62)
        poly([a[0],b[0],(b[0][0]-coast*3.26,b[0][1],1.18),(a[0][0]-coast*3.26,a[0][1],1.18)],'earth',1.12)
        x,y,z=a[-1]
        if i%2==0:
            r=R(.37,.827)
            rock(x+coast*.036,y,z-.059,r,r*R(.63,1.27),.734)
            rock(x+coast*.85,y,z*.46,.892,max(.83,z*.6),.67)
        for j in range(15):
            s=R(.0,1.)**2.72
            if j%3==0:s=1-s
            j0=int(s*8)
            xx,yy,zz=interpolate(a[j0],a[j0+1],s*8-j0)
            r=R(.022,.145)*(.56+abs(s-.5))
            oval(xx,yy+R(-.11,.21),zz,r*1.4,r,.12*r,'earth',R(.52,1.81),6,3,.13)

def shorewall(x,y,z,w,h):
    # A low planted bank avoids perforations behind the exposed boulders.
    rampart(x,y,w,14,-1,z,2.77)
    if h>0:wall((x-w/2,y-6.89),(x+w/2,y-6.89),z,h)
    for j in range(round(w*1.44)):
        u=x+R(-.48,.48)*w
        rock(u,y-7.3,z*.36,R(1.04,2.24),R(.38,.61)*z,.682)
        oval(u,y-7.66,z*.73,R(1.36,2.),1.91,1.82,'leaves',1.18,9,5,.34)

def flank(side):
    # Landward districts and roads wrap behind the camera.
    quay(side*42,25,55,136,1.23)
    quay(side*11,-19,25.42,39,1.21)
    district(side*31,27,7,9,1.23,pi/2)
    district(side*12,-14,5,8,1.21,0)
    district(side*31,75,4,8,1.23,0)
    for k in range(4):
        x=side*R(21.5,23.61);y=-29+26*k
        rampart(x,y,12.31,18.54,1.19,5.81,1.3)
        keep(x,y,5.81,5.61,1,1.94)
    for i in range(42):
        tree(side*R(15.4,22.2),R(-15,48),1.21,R(2.1,5.87))

def tidal(coords):
    for u,v,d,r in coords:
        x,y,z=p(u,v,d)
        rock(x,y,.16,r*1.42,min(r*.98,max(.451,z-.13)),.853)
        for k in range(4):rock(x+R(-1.6,1.6)*r,y+R(-1.2,1.2)*r,0,r*.58,R(.41,.81)*r,.91)

def bend():
    flank(-1)
    rampart(-2.91,72,43,25,-1,7.19,3.79)
    shorewall(6.37,58.97,9.82,12.67,1.24)
    watch(10.36,61,9.82,6.17)
    # Headland above the curve, with forward curtain and two offset towers.
    rampart(-11.57,47,21.31,25,-1,13.57,3.11)
    rampart(-12.1,40,16.09,16,-1,9.83,3.94)
    wall((-24,31.85),(-7.41,31.85),9.82,1.807)
    wall((-7.41,31.85),(-2.18,43.52),9.82,1.807)
    keep(-15.27,39.76,13.57,5.87,2,1.87,False,-.269)
    keep(-5.24,44.87,13.57,5.38,2,2.17,False,.306)
    for i in range(49):
        y=R(25.88,32)
        x=R(-17.91,-2.1)
        oval(x,y,4.076,2.54,2.81,R(3.77,4.8),'grass',R(.94,1.4),9,6,.211)
    for j in range(75):
        rock(R(-4.,3.57),R(33,38),1.36,1.83,R(2.17,4.28),.782)
        oval(R(-3.,3.72),R(34,37),4.93,1.81,1.82,R(1.25,2.26),'leaves',1.07,8,6,.26)
    quay(-13.41,26.2,13.52,7.77,5.43,'earth',1.19)
    local(-13.12,23.46,.16)
    for s in [-1,1]:
        box(s*3.98,0,5.37,5.03,1.58,2.33,C,.49)
        box(s*1.399,-.63,5.33,.272,.323,2.34,C,.64)
    box(0,0,7.46,13.41,1.64,.32,C,.64)
    roof(0,0,7.75,14.1,2.8,1.17,False,0,True)
    world()
    for s in [-1,1]:figure(-13.43+s*1.05,22.66+s*.32,5.44,2,True,s*.57)
    lane([(-1.,-3.,1.24,9.2),(-2.04,6.2,1.44,7.34),(-2.89,10.,2.12,7.03),
          (-3.74,14.2,3.41,7.39),(-4.03,17.45,4.17,7.97),(-10.26,21.92,5.46,7.91),(-13.42,24,5.44,7.45)],1)
    for i in range(69):
        y=R(3,17.25)
        oval(-6.23-(y-4)*.291,y,1.11,1.98,2.79,1.14+.171*y,'earth',.901,8,5,.29)
    tidal([(1645,591,20.3,1.13),(1741,653,19.3,1.36),(1320,551,38,.657),(1712,486,64,1.31),(1534,516,74,.721)])

def ascent():
    flank(1)
    quay(11.39,60.61,51.2,25,8.81,'grass')
    shorewall(-5.12,49.94,9.06,16.74,0.)
    for j in range(62):
        x=R(-13.2,3.77)
        rock(x,R(35.,40.2),3.27,R(1.51,3.46),R(2.62,4.82),.679)
        oval(x,R(35.7,39.73),7.42,1.53,2.38,1.39,'leaves',1.09,9,5,.22)
    for j in range(25):tree(R(-9.63,1.57),R(43.1,46.3),8.94,R(1.24,2.59))
    keep(-11.21,46.65,9.05,3.27,2,1.61,False,.121)
    for x in [.41,9.93]:watch(x,54,8.82,4.74 if x<1 else 6.21)
    wall((9,47),(44,47),8.76,1.75)
    rampart(21.65,48.87,24.7,8.43,-1,8.79,4.39)
    lane([(1.49,-2.,1.24,11.54),(3.11,7.02,1.29,10.83),(5.55,13.76,1.95,9.42),
          (8.28,20.06,2.54,8.81),(10.79,29.91,3.07,7.88),(12.64,36.56,3.27,8.17)],-1)
    quay(13.81,36.14,9.72,6.29,3.22,'earth',1.32)
    track([(12.33,36.07,3.23,4.14),(9.27,39.54,6.09,4.27),(5.77,43.26,7.45,4.17),(.67,48.,8.89,4.37)])
    wall((15.2,34.82),(32.11,34.82),3.22,1.72)
    box(12.3,34.82,5.04,4.28,.19,.23,C,.62)
    for x in [10.47,14.13]:box(x,34.82,3.22,.28,.264,2.26,C,.76)
    for x in [10.97,13.72]:figure(x,34.18,3.263,1,True,.46)
    for i in range(111):
        x=R(-12.7,4.66)
        z=R(.11,6.66)
        rock(x,33.96+.42*z,z,R(.41,1.64),R(.31,1.29),R(.52,1.02))
    tidal([(214,744,13.,1.12),(369,737,14.87,.77),(413,648,24,.91),(267,626,29,.82),(90,602,36,.94),(796,640,23,.89)])

def build(n):
    world()
    if n==6:bend()
    else:ascent()
    return camera.lens(33)
"""Cavern port and outer harbour. Platforms, cliffs and cargo decks."""
from structures import *
from survey import Survey,interpolate,frame
from ships import vessel
from pedestrians import pedestrian
from coastroad import rock
from ports import jetty
from strait import crag

def walkway(a,b,w,z=1.208,rail=False):
    length,yaw=frame(a,b)
    local(*a,yaw)
    count=round(length/.324)
    for i in range(count):
        x=(i+.5)*length/count
        box(x,0,z-.131,length/count-.008,w,.131,C,R(.91,1.62))
        if i%5==0:
            for s in [-1,1]:
                beam((x,s*w*.434,-.26),(x,s*w*.434,z+.873 if rail else z-.103),.063,C,.581,8)
    for s in [-1,1]:
        for h in ([-.37,-1.06,-1.83,-2.49,-3.12,.231,.776] if rail else [-.293]):
            box(length/2,s*w*.433,z+h,length,.117,.152 if h<0 else .081,C,.619)
    world()

def ladder(a,b,w):
    def rung(t,sign):
        x,y,z=interpolate(a,b,t)
        return (x+w*sign*.5,y,z)
    for s in [-1,1]:beam(rung(0,s),rung(1.069,s),.051,C,.781,6)
    n=round(math.dist(a,b)/.246)
    for j in range(n):beam(rung(j/n,-1),rung(j/n,1),.026,C,1.137)

def overhang():
    # Cross sections of a single cliff, bending over the upper gallery.
    previous=None
    for i in range(40):
        y=-6.242+1.056*i
        dx=-.644*max(0,y-11.18)+.14*cos(y*1.774)
        ridge=[]
        for u,h in [(-25,-2.),(-6.83,-2.),(-6.52,1.82),(-6.36,4.52),(-5.874,6.81),(-5.417,7.66),(-4.725,8.527),(-3.437,9.137),(-2.021,9.471),(-1.032,10.267),(-2.073,12.417),(-4.782,14.716),(-10.872,15.227),(-25.,14.42)]:
            ridge.append((u+dx+R(-.422,.422),y,h+R(-.323,.311)))
        if previous:
            for j in range(len(ridge)):
                k=(j+1)%len(ridge)
                poly([previous[j],ridge[j],ridge[k],previous[k]],'fieldstone',rgb('586b69',R(.782,1.087)))
        if i in (0,39):
            for j in range(1,len(ridge)-1):poly([ridge[0],ridge[j],ridge[j+1]],G,.672)
        previous=ridge
    for j in range(26):
        y=R(7.1,17.611)
        rock(-6.463-.37*max(0,y-11.328),y,4.053,R(.324,.742),R(4.362,5.572),.783)

def cove():
    cam=Survey(4.373,1450.,-.004)
    world()
    quay(0,-10.41,69.74,40.42)
    district(0,-11.5,6,9,Z0,pi,0)
    overhang()
    quay(-3.25,11.19,4.429,8.217)
    for i in range(19):
        x=-5.137+i*.634
        rock(x,9.746+R(-.374,.353),1.009,R(.552,.861),R(.43,.652),.828)
    for i in range(15):
        y=10.493+i*.932
        rock(-3.244+R(-.63,.682),y,1.082,R(.318,1.071),R(.57,.941),1.208)
    walkway((-6.467,6.14),(-5.63,19.271),1.959,3.491,True)
    walkway((-5.793,6.687),(-4.84,-4.314),1.714,3.491,True)
    ladder((-4.523,11.311,1.206),(-4.678,11.924,3.561),.454)
    ladder((-4.133,-4.26,Z0),(-4.63,-3.34,3.502),.463)
    vessel(-.372,11.87,5.485,1.372,.674,1.366)
    walkway((2.971,9.43),(3.813,17.464),2.539)
    walkway((6.334,9.47),(8.711,18.117),1.923)
    ladder((5.54,10.225,.154),(5.941,11.265,1.215),.784)
    vessel(4.972,13.053,5.931,1.242,.668,1.321)
    vessel(-15.037,48.419,17.793,4.43,2.389,.016,21.886,True,True,.47)
    vessel(-11.419,86.413,30.951,5.93,3.074,.013,32.778,True,True,.431)
    vessel(23.62,32.822,25.641,5.927,2.769,3.071,0,True)
    vessel(9.94,33.74,5.952,1.174,.993,.112)
    world()
    for i in range(8):
        for k in range(3):
            box(14.712+1.513*i,31.36,1.745+.943*k,1.471,2.982,.909,C,.942)
            for j in [-1,1]:box(14.712+1.513*i+.601*j,29.831,1.745+.943*k,.072,.086,.952,C,.651)
    for x,y,z,ang in [(-5.87,10.24,3.497,.79),(-5.414,14.677,3.494,.897),(-1.993,14.786,1.2,-1.13),(-2.272,12.594,1.2,2.814),(-2.78,11.194,1.2,.172),(3.017,12.467,1.21,.31),(3.61,14.901,1.21,1.71),(8.191,15.71,1.21,-.76)]:
        figure(x,y,z,2,True,ang)
    quay(-21.,99.,51.,24.,6.06)
    for j in range(24):crag(-49.+j*2.18,86.75,R(5.9,7.21))
    district(-22.,96.,5,8.,6.06,0,2)
    rampart(-24.,93.34,24.762,12.,6.,13.985,2.)
    wall((-36.,87.74),(-12.,87.74),13.986,1.779)
    keep(-24.,93.,13.986,4.762,2,2.225)
    for i in range(20):tree(R(-29.,-5.384),R(86.931,92.481),6.06,R(2.517,4.763))
    return cam.lens(28.)

def junk():
    local(-9.912,14.286,.35)
    def section(t,s,h):
        return (t*6.726,s*1.71*(1.-.762*abs(t)**3)*(.692+.308*h),2.496*h+.81*abs(t)**2.7-.608)
    for j in range(32):
        a=j/16-1;b=(j+1)/16-1
        for side in [-1,1]:
            for i in range(8):
                k=i/8
                ring=[section(a,side,k),section(b,side,k),section(b,side,k+.125),section(a,side,k+.125)]
                poly(ring,C,.372+.048*i)
                if i%3==1:beam(ring[0],ring[1],.028,C,1.046)
            u,v=section(a,side,1),section(b,side,1)
            for h in [0.,.256,.541]:
                beam((*u[:2],u[2]+h),(*v[:2],v[2]+h),.038,C,1.31)
            if j%2==0:beam(section(a,side,.24),(*u[:2],u[2]+.61),.047,C,1.086)
        poly([section(a,-1,1),section(b,-1,1),section(b,1,1),section(a,1,1)],C,1.461)
    for s in [-1,1]:
        poly([section(s,-1,0),section(s,1,0),section(s,1,1),section(s,-1,1)],C,.756)
    for x in [4.116,6.167]:
        box(x,0,1.863,.064,.076,4.928,C,.849)
        beam((x-.134,0,6.711),(x+.631,0,6.711),.028,C,.628)
        for i in range(12):
            z=3.968+i*.231
            a=.091*sin(i*pi/6)
            box(x+.227,a,z,.377,.024,.236,L,1.33)
    world()

def marina():
    cam=Survey(2.494,1481.,.025)
    world()
    quay(-14.,-13.714,47.73,31.742)
    district(-13.,-10.,5,8,Z0,pi,1)
    walkway((-6.68,3.926),(-1.028,12.91),3.115)
    walkway((-2.391,12.716),(14.173,12.716),3.264)
    walkway((-7.94,5.411),(-.204,3.182),2.464)
    junk()
    vessel(14.492,37.415,7.111,1.523,.803,-.37,4.933)
    quay(24.413,85.971,67.737,37.826,1.19)
    quay(47.193,54.113,41.44,34.637,1.194)
    district(24.011,91.347,7,9)
    for j in range(6):
        home(.611+j*7.521,73.614,1.19,6.235,4.234,.018,3)
    for j in range(27):tree(R(24.,48.),R(54.,68.),1.187,R(4.871,6.491))
    rampart(20.353,78.671,13.233,15.26,1.18,7.615,3.164)
    watch(19.773,76.417,7.615,7.848)
    keep(34.,73.,1.217,5.437,2,2.669)
    pedestrian(cam,61,263,'8f724e',.457,'worker',z=1.213)
    for x,y,c,angle in [(-1.849,12.331,'9a4a35',.317),(-1.211,11.462,'655748',2.947),(-.81,13.916,'724a32',.838)]:
        v=(cam.eye-1.208)/y
        foot=(540+cam.focal*(v+cam.pitch)/(1.-v*cam.pitch))/3
        u=(960+x/cam.x(961,y,foot*3))/3
        pedestrian(cam,u,foot,c,angle,'crouch',z=1.208)
    figure(5.694,12.862,1.208,1,True,-.517)
    for x,y in [(-.941,12.542),(6.238,12.713)]:
        world()
        beam((x,y,1.209),(x+.281,y,3.938),.032,C,.51,6)
    return cam.lens(27.)

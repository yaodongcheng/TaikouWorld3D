"""Cargo landings with hand carts, moored ships and stone slipways."""
from structures import *
from streets import sign,shop,cast,barrels
from survey import Survey,frame
from ports import jetty
from pedestrians import pedestrian
from ships import vessel
from avenues import curtain

def freight_cart(x,y,angle):
    local(x,y,angle)
    for j in range(8):
        box(-.664+j*.189,0,1.826,.184,1.877,.126,C,1.26)
    for s in [-1,1]:
        u=.87*s
        beam((s*.595,.79,1.836),(s*.468,-3.167,1.278),.057,C,.789,6)
        for j in range(23):
            def wheel(i,x):return (x,.671*cos(i*2*pi/23),1.867+.671*sin(i*2*pi/23))
            for offset in [-.031,.031]:
                beam(wheel(j,u+offset),wheel(j+1,u+offset),.044,C,1.223,6)
            beam(wheel(j,u),(u,0,1.867),.023,C,.857)
    beam((-.989,0,1.867),(.989,0,1.867),.112,C,.72,9)
    beam((-.49,-3.167,1.278),(.49,-3.167,1.278),.063,C,.973)
    for j in range(3):
        for s in [-1,1]:
            x=s*.343;y=.619-j*.63;z=2.246
            oval(x,y,z,.376,.359,.368,'earth',1.135,11,7,.039)
            for k in range(2):
                for i in range(14):
                    def rope(t):
                        a=t*pi/7
                        h=.371*sin(a)
                        return (x+.381*cos(a),y,z+h) if k else (x,y+.369*cos(a),z+h)
                    beam(rope(i),rope(i+1),.019,C,.762,4)
    world()

def freight():
    cam=Survey(3.086,1461.,-.046)
    world()
    quay(29.291,18.821,62.384,113.18)
    district(25.83,-15.,7,8,Z0,pi,0)
    # Lower towpath on the left with a flight of stairs cut into its end.
    slab(-3.233,21.244,2.62,31.19,.648,G,1.21)
    for j in range(32):
        for i in range(4):
            x=-3.862+i*.528;y=6.061+j*.781
            z=.651 if i<3 or j<3 else 1.202
            box(x,y,-.54,.518,.772,z+.54,'fieldstone',rgb('98958a',R(.844,1.147)))
    for j in range(6):
        y=.626+j*6.92
        shop((4.976-.041*(y+6.92),y+6.92),(4.976-.041*y,y),2.942,j<4,1)
        local(4.118-.041*y,y+3.467,-1.61)
        for i in range(13):
            box(-3.121+i*.528,-.191,3.124,.521,.041,.401,I,rgb('b2a0ba' if j<2 else 'b09587'))
        world()
    curtain(4.131,8.42,-1.529,'84789f',2.93,1.854,.08,False)
    sign(3.148,8.68,5.213,-.06,'624840')
    vessel(-19.683,36.12,6.481,1.954,1.101,.061,10.221,True,True)
    vessel(-6.497,14.96,8.016,1.864,.911,1.442)
    vessel(-7.103,22.748,4.218,1.341,.591,-.81)
    for y in [28.187,38.117]:
        vessel(-5.604,y,5.821,1.529,.742,1.52,5.017)
    quay(-3.61,58.713,29.43,22.462)
    district(-2.941,52.81,4,6.54,Z0,0,1)
    freight_cart(-1.278,9.987,.536)
    for i in range(24):
        box(-2.161,5.663+.647*i,.592,.538,.644,.629,'fieldstone',rgb('95958b',R(.834,1.132)))
    for i in range(16):
        for k in range(3):
            box(-1.912+k*.343,4.326+.19*i,.1,.341,.185,.276+.061*i,G,1.109)
    cast(cam,[(252,232,'8f7657',.593,'worker'),(371,269,'4f7575',-.141,'porter'),
              (398,225,'938557',.361,'worker'),(428,231,'7d835a',2.955,'walk'),
              (504,302,'b18f63',1.033,'carry'),(569,303,'6a947e',-1.01,'lady'),
              (326,203,'8c7473',.276,'walk')])
    pedestrian(cam,144,263,'69697c',2.197,'porter',z=.666)
    pedestrian(cam,239,210,'716f55',.538,'walk',z=.668)
    for j in range(3):barrels(-3.251,11.22+j*.53,.656)
    return cam.lens(31.)

def mountain_port():
    cam=Survey(3.176,1457.,-.014)
    world()
    quay(0,-20,112,44,Z0)
    quay(34,24,43,62)
    a=(-5.313,3.426);b=(9.391,22.538)
    width,angle=frame(a,b)
    local(*a,angle)
    quay(width*.5,-9.5,width,19.)
    for j in range(36):
        for k in range(7):
            x=(j+.5)*width/36
            box(x,-.216-k*.447,1.18,width/36-.011,.441,.104,'fieldstone',rgb('8a948f',R(.855,1.15)))
    world()
    quay(6.322,25.17,9.39,5.94)
    jetty((8.9,25.16),(19.581,25.16),3.851)
    quay(0,66,126,36)
    district(0,59,10,9)
    district(0,71,9,9)
    for j in range(8):
        home(-13.842+j*5.714,51.819,1.2,5.504,5.115,0,1)
    for j in range(38):tree(R(5.,46.),R(53.,67.),1.217,R(6.42,9.78))
    for i in range(3):
        x=11.+i*10
        h=4.73+3.48*i
        rampart(x,57.41,10.,12.516,1.,h)
        keep(x,57.,h,6.112,1 if i==0 else 2,2.42)
    for x,y in [(-24.,84.),(15.,97.),(42.,85.)]:
        oval(x,y,-2.,31.,26.,18.47 if x<0 else 25.66,'leaves',1.366,24,9,.079)
    vessel(-3.33,8.136,7.971,2.391,.993,.41)
    local(-3.33,8.136,.41)
    box(.209,0,.517,1.631,1.704,1.116,C,1.144)
    for s in [-1,1]:
        poly([(-.782,s*1.21,1.116),(1.37,s*1.21,1.116),(1.37,0,1.86),(-.782,0,1.86)],C,1.15)
        for i in range(13):beam((-.782+i*.181,s*1.21,1.116),(-.782+i*.181,0,1.86),.029,C,.73)
    world()
    vessel(-18.234,35.09,12.056,2.921,1.42,.142,11.478,True)
    vessel(2.315,32.091,5.677,1.498,.613,.17)
    for u in [4.29,5.003,5.771]:
        for y in [8.67,9.44]:barrels(u,y,1.221)
    cargo(3.495,5.101,1.2,4)
    cast(cam,[(303,287,'716748',-1.117,'worker'),(588,304,'567e7a',2.58,'worker'),
              (429,215,'976164',-.837,'worker'),(463,216,'937651',1.745,'walk'),
              (482,218,'ae6546',.604,'walk'),(506,217,'8b8a50',-.911,'worker')])
    for x,y,c in [(-1.448,9.043,'87705a'),(-4.288,7.676,'799467')]:
        # Anchor the crew to a thwart in the same hull frame as the cabin.
        z=.823
        local(-3.33,8.136,.41)
        xx=(x+3.33)*cos(.41)+(y-8.136)*sin(.41)
        box(xx,0,.489,.591,1.849,z-.489,C,.878)
        world()
        v=(cam.eye-z)/y
        foot=(540+cam.focal*(v+cam.pitch)/(1.-v*cam.pitch))/3
        u=(960+x/cam.x(961,y,foot*3))/3
        pedestrian(cam,u,foot,c,2.716,'worker',z=z)
    return cam.lens(32.)

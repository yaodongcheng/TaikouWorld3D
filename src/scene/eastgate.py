"""East gate at the moat. Timber drawbridge with paired spherical post caps."""
from structures import *
from whitegate import tiled
from masonry import courses, facing
from survey import Survey,frame,interpolate
from courtyards import pine

cam=Survey(4.27,1434.,-.054)
p=cam.point
wood=rgb('513339')
band=rgb('393342')
coping=rgb('b3aea3')

def log(a,b,r,t=wood,k=6):
    beam(a,b,r,I,t,k)

def stud(u,top,foot,d,r):
    a=p(u,foot,d)
    x,y,z=p(u,top,d)
    q=z-2.38*r
    log(a,(x,y,q),r*.959,wood,24)
    for f in [.261,.668,.973]:
        t=a[2]+(q-a[2])*f
        log((x,y,t-r*.214),(x,y,t+r*.213),r*.979,band,20)
    for i in range(29):
        angle=i*2*pi/29
        u,v=x+.953*r*sin(angle),y+.953*r*cos(angle)
        value=rgb('64484a',R(.68,1.29))
        log((u,v,a[2]),(u,v,q),r*.017,value,4)
    log((x,y,q),(x,y,q+.66*r),.979*r,rgb('35404d'),20)
    for v in [.023,.36,.664]:
        log((x,y,q+v*r),(x,y,q+(v+.046)*r),r*1.019,rgb('77959d'),18)
    oval(x,y,z-.811*r,.808*r,.811*r,.838*r,I,rgb('7f9ca6'),22,12)

def bridge():
    # Centrelines surveyed at each upright. Lower, middle and upper rails.
    stations=[(5.51,362,797,592,694),(7.11,565,729,570,638),
              (8.72,705,679,553,605),(10.28,792,641,541,584),
              (11.98,859,614,534,569),(13.77,912,598,528,558),
              (15.83,961,582,523,549),(17.81,997,571,518,543),
              (19.33,1029,561,512,537),(21.31,1066,553,511,531),
              (23.41,1096,547,510,528),(24.87,1124,544,509,526)]
    rows=[]
    for d,u,v,h,m in stations:
        x,y,z=p(u,v,d)
        left=(x-4.47,y,z+.005)
        rows.append([left,(x,y,z),p(u,m,d),p(u,h,d),
                     (left[0],y,cam.z(506+.000031*(u-960)**2,y))])
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        count=round((b[1][1]-a[1][1])/.353)
        for k in range(count):
            q=[interpolate(a[i],b[i],t/count) for i,t in [(0,k),(1,k),(1,k+1),(0,k+1)]]
            loft([(x,y,z-.112) for x,y,z in q],q,'board',(.746,.704,.652))
            log(q[0],q[1],.006,rgb('654c4b'))
        for i in [0,1]:
            x,y,z=a[i];u,v,w=b[i]
            for off in [.19,.317]:
                log((x,y,z-off),(u,v,w-off),.103,wood)
            if j in [0,4,8,10]:
                log((x+.161,y,-.53),(x,y,z-.21),.126,wood,8)
                for q in ([max(0,j-2)] if j else [2]):
                    l,r,t=rows[q][i]
                    log((x,y,z-1.27),(l,r,t-.33),.071)
                log((x,y,z-1.27),(a[1-i][0],y,z-1.27),.083)
        log(a[1],a[3],.061)
        log(a[0],a[4],.055)
        for i in [2,3,4]:
            log(a[i],b[i],.049 if i==2 else .035 if i==3 else .047)
        log(interpolate(a[0],a[4],.55),interpolate(b[0],b[4],.55),.039)
    for args in [(268,339,873,4.4,.187),(375,374,811,5.41,.172),
                 (1029,459,561,19.33,.109),(1121,486,544,24.81,.092),(638,452,586,17.81,.103)]:
        stud(*args)

def landing():
    # Stone apron wraps around the bridge start, leaving an open view across the water.
    slab(-7.57,-5.75,41.61,18.15,2.868,'earth',1.48)
    apron=[(-22.3,3.16,2.892),(-2.513,3.16,2.892),(-1.561,5.474,3.012),(-22.3,5.474,3.012)]
    loft([(x,y,-1) for x,y,z in apron],apron,'earth',1.41)
    slab(5.474,3.31,7.21,1.49,3.034,G,1.21)
    low=[(-2.61,3.22,-1),(1.97,3.22,-1),(1.97,3.39,-1),(-2.61,3.68,-1)]
    high=[(-2.61,3.22,3.),(1.97,3.22,2.876),(1.97,3.39,2.876),(-2.61,3.68,3.)]
    loft(low,high,'earth',1.43)
    courses((-2.23,3.63,-1.),(-1.56,5.48,-1.),(-1.56,5.48,3.02),(-2.23,3.63,3.02),6,10,553,(.47,.406,.343))
    for l,r,n in [((-2.232,3.63,3.052),(1.936,3.35,2.942),14),
                  ((-2.232,3.63,3.052),(-1.56,5.48,3.055),8),
                  ((1.914,3.33,3.057),(1.914,4.04,3.057),3),
                  ((1.914,4.04,3.057),(5.46,4.04,3.057),12)]:
        w,rot=frame(l,r)
        local(l[0],l[1],rot)
        for j in range(n):
            z=l[2]+(r[2]-l[2])*(j+.5)/n
            box((j+.5)*w/n,0,z-.145,w/n-.006,.201,.144,'fieldstone',rgb('b3ada1',R(.93,1.12)))
        world()
    for j in range(143):
        y=R(3.67,5.21)
        x=-2.37+.327*(y-3.61)+R(-.183,.055)
        beam((x,y,3.),(x+R(-.053,.044),y+.043,3.+R(.039,.151)),.009,'grass',R(.74,1.72),3,.001)


def gate():
    # Hinged leaf on the left and exposed tenons on the rear.
    a,b=p(914,546,25.13),p(1143,545,25.13)
    x,y,z=a
    w=b[0]-x
    h=cam.z(306,y)
    for s in [a,b]:
        u=s[0]
        box(u,y,2.91,.369,.376,h-2.92,I,rgb('775256'))
        for t in [3.,h-.21]:
            box(u,y,t,.392,.4,.182,I,band)
        box(u,y+.15,h-.12,.398,2.21,.208,I,wood)
    box(x+w*.5,y,h-.99,w,.31,.4,I,rgb('855e58'))
    box(x+w*.5,y,h-.61,w,.32,.61,L,1.07)
    box(x+w*.5,y,h-.043,w+2.62,.38,.134,I,wood)
    for j in range(9):
        box(x-1.16+j*.77,y-.31,h-.21,.149,1.7,.173,I,rgb('825853'))
    tiled(p(851,294,24.06),p(1197,295,24.06),1.081,.788,.103,.222,.168)
    tiled(p(1179,312,26.25),p(862,311,26.25),1.11,.874,.117,.227,.153)
    local(x+.24,y+.27,-.367)
    box(0,1.,2.98,.115,2.,2.91,I,rgb('504042'))
    for j in range(11):
        box(.07,j*.192+.038,3.,.037,.167,2.88,C,.449)
    for t in [3.01,4.3,5.7]:
        box(.106,.97,t,.072,2.056,.137,I,wood)
    world()
    for x,y in [(-.54,24.738),(2.298,25.42)]:
        figure(x,y,2.928,1,True,.23)
        world()
        log((x-.213,y-.11,2.98),(x-.213,y-.11,5.614),.031,wood)

def wing(x,y,w,d,z,h,angle):
    local(x,y,angle)
    a,b=rect(0,0,-1,w+.52,d+.48)[:2]
    bottom=rect(0,0,-1,w+.52,d+.48)
    upper=rect(0,0,z,w,d)
    loft(bottom,upper,G,.88)
    for j in [0,1 if x<0 else 3]:
        k=(j+1)%4
        courses(bottom[j],bottom[k],upper[k],upper[j],round((w if j==0 else d)/.671),round(z/.512)+2,315+j,(.479,.528,.576))
    box(0,0,z,w,d,h,L,1.166)
    for v in [z+.323,z+h-.13]:
        rim(0,0,v,w+.12,d+.112,.089,S,.926)
    for u in range(-3,4):
        for t in [-.21,.21]:
            if abs(u*2.19+t)<w*.49:
                box(u*2.19+t,-d*.5-.024,z+.72,.245,.087,.608,B,D)
            if abs(u*2.19+t)<d*.49:
                box(-w*.5-.025,u*2.19+t,z+.72,.077,.245,.608,B,D)
    roof(0,0,z+h,w+1.24,d+1.18,1.83,False,1,True,S,1.23)
    if x>0:dormer(-2.134,-d*.5-.57,z+h+.22,4.79,2.135)
    world()

def build():
    world()
    quay(0,45.41,96,39.67,3.)
    quay(-20.69,16,24.12,37,3.0,'grass')
    landing()
    bridge()
    gate()
    for x,end in [(-.93,-16.94),(3.32,15.11)]:
        l,r=sorted([x,end])
        w=r-l;u=(r+l)*.5
        rampart(u,26.63,w,2.56,-1,4.46,.21)
        courses((l-.214,25.14,-1),(r+.214,25.14,-1),(r,25.35,4.46),(l,25.35,4.46),round(w/.713),11,411,(.432,.409,.435))
        box(u,25.81,4.46,w,.869,1.047,L,1.134)
        roof(u,25.8,5.52,w+.43,1.71,.453,False,0,True,S,1.14)
    wing(14.28,29.45,10.84,11.72,6.62,2.41,-.034)
    wing(-13.52,24.42,11.71,7.97,4.76,1.485,.075)
    rampart(0,42.07,39.16,14.11,2.99,4.06,.376)
    wall((-19.43,34.94),(19.43,34.94),4.06,1.14,False)
    keep(6.113,49.88,4.06,5.44,4,2.913)
    keep(-15.27,48.24,4.06,7.15,3,3.126,False,-.15)
    keep(11.121,48.98,4.06,3.81,2,3.22)
    for x,y,h in [(-15.31,32.71,9.16),(-5.61,31.,7.94),(-3.44,33.183,9.269),(6.64,35.,4.14)]:
        pine(x,y,3.,h)
    for s in [-1,1]:
        for y in [38.,46.3,54.7]:
            home(28.27*s,y,3.,7.12,6.15,pi/2*s,1)
            home(36.51*s,y,3.,5.72,5.57,pi/2*s,0)
        wall((s*22.,30.),(s*22.,58.),3.,1.48)
    return cam.lens(34)

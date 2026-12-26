"""The stone bridge crosses the waterway behind the unloading berth."""
from structures import *
from survey import Survey,interpolate
from ships import vessel
from pedestrians import pedestrian
from streets import cast,barrels

camera=Survey(3.142,1464.,-.055)

def arch_bridge():
    y=39.128;depth=5.134
    def top(x):return 4.127-.0114*(x-.186)**2
    def stone(a,b,h,k):
        front=[(a,y,h),(b,y,k),(b,y,top(b)),(a,y,top(a))]
        loft(front,[(x,v+depth,z) for x,v,z in front],G,.811)
    for cx,w,h in [(-8.171,3.154,2.439),(.29,4.471,3.227),(8.713,3.102,2.468)]:
        def rim(t,offset=0):
            return cx+(w+offset)*cos(t),y-.034,.124+(h+offset)*sin(t)
        for j in range(29):
            a,b=pi*j/29,pi*(j+1)/29
            l,r=rim(a),rim(b)
            stone(l[0],r[0],l[2],r[2])
            block=[l,r,rim(b,.313),rim(a,.313)]
            loft(block,[(x,v+.153,z) for x,v,z in block],'fieldstone',rgb('81888e',R(.748,1.188)))
            beam(l,(l[0],l[1]+depth,l[2]),.034,G,.54,5)
        for side in [-1,1]:box(cx+w*side,y+depth*.5,-1.,.149,depth,1.149,G,.674)
    for l,r in [(-15.24,-11.325),(-5.017,-4.181),(4.761,5.611),(11.815,15.14)]:
        stone(l,r,-1.262,-1.262)
    for j in range(60):
        l,r=-15.24+j*.506,-15.24+(j+1)*.506
        for v in [y+.061,y+depth-.089]:
            for z in [.008,.526]:
                beam((l,v,top(l)+z),(r,v,top(r)+z),.082,G,1.041,6)
            box((l+r)/2,v,top(l)-.132,.093,.127,.702,G,.846)
            box((l+r)/2,v,top(l)-.115,.493,.102,.51,G,.897)
    for x in [-7.17,-1.61,3.628,8.766]:
        figure(x,40.678,top(x),4,False,1.511)

def skiff():
    # Station sections run from the stern to the narrow, high prow.
    stations=[(2.91,4.214,1.612,1.259),(5.743,3.896,1.654,1.241),
        (7.18,3.426,1.515,1.269),(8.348,2.963,1.411,1.341),
        (9.774,2.675,1.153,1.464),(11.711,2.352,.866,1.578),
        (14.782,2.264,.574,1.934),(17.847,2.231,.343,2.212),(19.32,2.316,.084,2.964)]
    def at(a,s,t):
        y,x,w,h=a
        return x+s*w*(.528+.472*t),y,-.193+(h+.193)*t
    def trim(a,b,r,col):beam(a,b,r,I,rgb(col),6)
    for j,(a,b) in enumerate(zip(stations,stations[1:])):
        for s in (-1,1):
            for k in range(9):
                lo,hi=k/9,(k+1)/9
                face=[at(a,s,lo),at(b,s,lo),at(b,s,hi),at(a,s,hi)]
                poly(face,C,.397+.047*k)
                trim(face[0],face[1],.016,'63371f')
            trim(at(a,s,1),at(b,s,1),.057,'bc8348')
            trim(at(a,s,.94),at(b,s,.94),.031,'56402a')
        count=round((b[0]-a[0])/.351)
        for k in range(count):
            u,v=interpolate(a,b,k/count),interpolate(a,b,(k+1)/count)
            t=.537 if j<5 else .731
            pts=[at(u,-1,t),at(u,1,t),at(v,1,t),at(v,-1,t)]
            poly(pts,C,R(.481,.837))
            trim(pts[0],pts[1],.023,'60422b')
        if j in [1,2,3,4,5]:
            box(a[1],a[0],.514,1.27*a[2],.407,.303,C,1.064)
    for i in [0,-1]:
        a=stations[i]
        poly([at(a,s,h) for s,h in [(-1,0),(1,0),(1,1),(-1,1)]],C,.86)
    for j in range(3):
        for i in range(4):
            oval(3.225+.542*i-.075*j,4.812+j*.535,.936,.299,.283,.317,'earth',1.33,12,7,.038)
    for x,y,c,face in [(2.312,8.347,'61776e',-.714),(3.302,7.183,'aa9175',2.884)]:
        z=.846
        f=(camera.eye-z)/y
        v=(540+camera.focal*(f+camera.pitch)/(1.-f*camera.pitch))/3
        u=(960+x/camera.x(961,y,v*3))/3
        pedestrian(camera,u,v,c,face,'rest',.912,z)
        box(x,y-.136,.623,.557,.472,.209,C,.875)
        box(x,y,.821,.617,.383,.366,C,.739)
        x+=.326*sin(face);y-=.326*cos(face)
        beam((x,y,z+1.226),(x,y,z+1.361),.328,'earth',1.092,16,.078)
        beam((x,y,z+1.281),(x,y,z+1.427),.127,'earth',1.269,11,.084)

def store(x,y,w,d):
    local(x,y)
    box(0,0,3.141,w,d,3.652,L,1.116)
    for side in [-1,1]:
        v=side*d*.5
        poly([(-w*.5,v,6.793),(w*.5,v,6.793),(0,v,8.352)],L,1.179)
        for k in (-1,1):
            u=k*w*.251
            for z in [3.626,5.658]:
                box(u,v+side*.031,z,.861,.088,.943,I,rgb('436078'))
                for j in [-1,0,1]:
                    box(u+.449*j,v+.091*side,z,.056,.071,.983,L,1.341)
                    box(u,v+.091*side,z+.481*(j+1),.916,.071,.057,L,1.34)
        for h in [5.042,6.795]:
            box(0,v,h,w+.161,.187,.094,S,.951)
        for j in range(25):
            a,b=[d*((j+i)/24-.5) for i in (0,1)]
            u=side*(w*.5+.369)
            poly([(u,a,6.731),(u,b,6.731),(0,b,8.397),(0,a,8.397)],S,.946)
            beam((u,a,6.737),(0,a,8.397),.059,S,1.356,6)
    roof(0,-d*.5,4.611,w+.496,1.813,.637,False,1,True,S,1.198)
    world()

def warehouses():
    # Upper quay with a balustrade and white merchants' houses.
    quay(-16.954,27.43,26.529,16.513,3.143)
    for j in range(5):
        h=1.207+j*.387
        for i in range(11):
            box(-4.161-i*.923-.26*(j%2),19.102,h,.916,.223,.367,'fieldstone',rgb('817f76',R(.821,1.113)))
    for j in range(8):box(-3.713-j*1.763,19.107,3.128,.121,.235,1.134,G,1.213)
    for z in [3.157,4.168]:box(-9.978,19.107,z,12.632,.237,.163,G,1.238)
    store(-11.914,27.171,4.319,7.494)
    for i in range(6):
        x=-18.153-i*6.337
        home(x,24.946,3.145,5.982,6.945,1.553,1,False)
    for x in [-5.241,-5.984,-8.372,-10.412]:
        figure(x,20.627,3.156,5,False,-.726)
    quay(28.221,41.751,26.223,10.475,2.792)
    for j in range(5):home(18.652+j*5.412,43.081,2.798,5.251,5.361,1.571,1)
    for j in range(3):vessel(17.12+j*3.531,32.761,5.72,1.128,.737,-1.183)
    vessel(1.841,54.817,12.827,3.143,2.218,-.101,10.11,True,True)
    vessel(5.79,68.555,8.826,2.412,1.717,.377,10.13,True,True)
    vessel(24.662,61.741,10.663,2.931,1.791,.223,10.391,True,True)

def build():
    world()
    quay(0,-17.,122.,39.)
    district(0,-15.,9,9,Z0,pi,0)
    quay(-31.886,28.525,39.126,65.61)
    quay(29.24,82.17,90.,19.412)
    district(24.,83.,8,9)
    # Rectangular paving laid diagonally to the water.
    for j in range(29):
        a=1.529+j*.735
        end=2.211-.166*a
        for i in range(17):
            x=end-(i+.5)*.826
            box(x,a,-1.,.814,.716,2.233,'fieldstone',rgb('af9688',R(.833,1.061)))
            if i==0 and j>15:
                box(x+.234,a,1.222,.397,.716,.483,G,.647)
                box(x+.234,a,1.674,.399,.708,.102,'fieldstone',rgb('99958d'))
            if R(0,1)<.29:
                oval(x+.399,a,1.213,.056,.104,.079,'rice',.767,6,2)
    quay(-7.66,11.036,12.639,20.,.532)
    warehouses()
    world()
    arch_bridge()
    skiff()
    cast(camera,[(78,262,'9d956c',.81,'walk'),(111,266,'8c906d',2.974,'worker'),
                 (162,250,'745371',-.351,'walk'),(203,247,'a1523d',-.57,'walk')],1.235)
    for i in range(2):barrels(-4.908+.413*i,7.812,1.236)
    cargo(-5.733,10.036,1.234,2)
    return camera.lens(37.)

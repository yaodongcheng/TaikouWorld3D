"""Ascending wharves and working waterfronts of the port districts."""
from structures import *
from survey import Survey,interpolate,frame
from streets import shop,cast,barrels
from ships import vessel
from pedestrians import pedestrian
from coastroad import rock
from courtyards import pine

def shoreline(path,height=1.204,stone=True):
    for l,r in zip(path,path[1:]):
        cap=[(-68,l[1],height),(*l,height),(*r,height),(-68,r[1],height)]
        loft([(x,y,-2) for x,y,z in cap],[(x,y,z-.052) for x,y,z in cap],G,.83)
        loft([(x,y,z-.053) for x,y,z in cap],cap,'earth',1.186)
        w,t=frame(l,r)
        if stone:
            local(*l,t)
            n=round(w/.61)
            for j in range(n):
                box((j+.5)*w/n,.073,height-.207,w/n-.011,.274,.232,'fieldstone',rgb('a3a59a',R(.849,1.107)))
            world()
        else:
            for j in range(round(w*2.573)):
                x,y=interpolate(l,r,j/(w*2.573))
                rock(x,y,height-.216,R(.419,.746),R(.49,.762),R(.837,1.294))
                for k in range(4):
                    oval(x-R(.19,1.212),y+R(-.36,.36),height,.161,.187,R(.12,.334),'rice',R(.68,1.237),6,2)

def jetty(a,b,w):
    length,t=frame(a,b)
    local(*a,t)
    n=round(length/.321)
    for j in range(n):
        x=j*length/n
        box(x,0,1.079,length/n-.006,w,.129,C,R(.98,1.397))
        if j%5==0:
            for s in [-1,1]:
                u=s*w*.447
                beam((x,u,-.824),(x,u,1.399),.072,C,.657,8)
                beam((x,u,.212),(x+length/n*4.92,u,1.097),.056,C,.73,6)
    world()

def east_port():
    cam=Survey(3.014,1451.,.006)
    world()
    shoreline([(6.726,-39),(2.104,0),(-1.425,24.01),(-2.81,69.)])
    district(-22,-17,5,9,Z0,pi,0)
    for i in range(6):
        y=-3.242+i*7.05
        shop((-7.825-.041*y,y),(-7.825-.041*(y+7.05),y+7.05),2.753,i<3,1)
    local(-7.736,9.11,pi/2)
    for j in range(14):
        box(-2.945+j*.418,-1.047,1.492,.41,.063,2.032,I,rgb('8079a5',.98+.126*cos(j*.643)))
    world()
    jetty((1.351,6.174),(9.615,4.628),1.717)
    jetty((-.348,16.81),(4.72,12.23),.947)
    jetty((3.171,12.242),(13.69,11.904),1.207)
    vessel(6.131,16.211,7.21,1.614,.762,.159)
    vessel(15.581,29.112,12.887,3.755,2.147,-.939,13.59,True)
    vessel(9.896,37.616,9.491,2.417,1.168,.12,8.532)
    vessel(1.796,58.1,8.672,2.46,.954,.043,7.21)
    vessel(-.779,47.18,6.499,1.819,.849,.12,6.449)
    cart(-3.782,18.273,Z0,-.947)
    for x,y in [(-1.74,11.91),(-2.674,14.237),(-1.963,13.114)]:
        barrels(x,y,Z0)
    for j in range(5):
        x=-6.227+j*.47
        beam((x,21.736,1.23),(x+R(.81,2.766),21.197,R(3.75,5.35)),.039,C,.597,6)
    for y in [30.23,38.11,45.61]:
        mast(-3.116,y,R(6.,11.))
    cast(cam,[(21,278,'a5a282',.165,'walk'),(66,243,'b17b68',-.282,'lady'),
        (94,250,'907f5a',2.94,'walk'),(120,305,'487c59',.092,'hat'),
        (222,259,'806756',.393,'worker',.737),(248,256,'795042',-.68,'worker'),
        (291,259,'b97155',2.736,'walk')])
    pedestrian(cam,442,254,'a69c79',-.511,'worker')
    pedestrian(cam,519,258,'548477',-2.317,'rest')
    return cam.lens(27.)

def ferry(cam):
    # Twin gunwales, open passenger well and rounded planked foredeck.
    # Stations run from stern to bow. Each side is measured independently.
    p=cam.point
    far=[(-1044,875,8.107),(-581,869,8.174),(-40,839,8.276),(263,813,8.396),
         (578,797,8.526),(632,793,8.559),(673,791,8.576),(716,788,8.613),
         (765,786,8.641),(813,785,8.667),(864,783,8.705),(912,785,8.613),(936,797,8.262),(961,819,7.957)]
    near=[(-1833,1092,5.976),(-1129,1072,5.994),(-429,1051,6.072),(14,1027,6.119),
          (535,959,6.242),(605,944,6.317),(670,927,6.391),(738,909,6.504),
          (791,891,6.666),(843,873,6.857),(912,846,7.212),(944,834,7.521),(958,826,7.796),(961,819,7.957)]
    aft=[p(*mark) for mark in near]
    fore=[p(*mark) for mark in far]
    def at(k,s,h):
        a,b=aft[k],fore[k]
        x,y,z=interpolate(a,b,s+(.5-s)*.236*(1.-h))
        return x-.511*max(0.,(k-7)/6)**2*(1-h),y,z*h-.024
    def spar(a,b,r,t):beam(a,b,r,I,rgb(t),7)
    for i in range(13):
        for side in (0,1):
            for j in range(6):
                h=(j-1)*.2
                q=[at(i,side,h),at(i+1,side,h),at(i+1,side,h+.2),at(i,side,h+.2)]
                color=['45291d','503422','67432a','684126','693e28','6a462d'][j]
                poly(q,I,rgb(color))
                spar(q[2],q[3],.009,'361f17')
            a,b=at(i,side,1),at(i+1,side,1)
            spar(a,b,.038,'8e5b2e')
            spar((a[0],a[1],a[2]+.029),(b[0],b[1],b[2]+.029),.022,'d8b989')
        # Boards bear on top of the forward frames. A lower floor continues
        # aft to the transom, with rowing thwarts across the passenger well.
        t=.267 if i<4 else 1.
        n=8 if i<4 else 1
        for j in range(n):
            l=i+j/n;r=i+(j+1)/n
            def across(u):return [interpolate(at(i,s,t),at(i+1,s,t),u-i) for s in (0,1)]
            a,b=across(l);c,d=across(r)
            if i==12:poly([a,c,b],I,rgb('966738'))
            else:
                top=[a,c,d,b]
                loft([(x,y,z-.038) for x,y,z in top],top,'board',(.758,.643,.459) if i<4 else (1.031,.836,.623))
            if i<12:spar(a,b,.011,'432716')
            if i>=4:
                for m in range(1,10):
                    f=m/10
                    spar(interpolate(a,c,f),interpolate(b,d,f),.003,'b59364' if m%3 else '88623d')
        if i in (1,3,4,7,10):
            a,b=at(i,0,1.),at(i,1,1.)
            spar(a,b,.053 if i>3 else .037,'57351f')
            spar((a[0]-.017,a[1],a[2]+.047),(b[0]-.017,b[1],b[2]+.047),.012,'d7b47e')
    poly([at(0,s,h) for s,h in [(0,-.2),(1,-.2),(1,1),(0,1)]],C,.684)
    # Deck support, lower skin and forward bulkhead close the hull below the planks.
    for i in range(4,13):
        q=[at(i,0,-.17),at(i+1,0,-.17),at(i+1,1,-.17),at(i,1,-.17)]
        poly(q[:2]+q[3:] if i==12 else q,C,.492)
    wall=[at(4,s,t) for s,t in [(0,-.17),(1,-.17),(1,.994),(0,.994)]]
    loft(wall,[(x+.068,y,z) for x,y,z in wall],C,.683)
    # Crossbeam over the seating area, with flared supports at the ends.
    for u in [-357,549]:
        x,y,z=p(u,651,6.882)
        beam((x,y,.227),(x,y,z),.054,C,.942,9,.046)
        beam((x,y,z-.059),(x,y,z+.079),.069,C,.728,7,.108)
    a,b=p(-421,646,6.882),p(673,636,6.882)
    spar(a,b,.082,'795738')
    for j in [-1,1]:
        def stripe(k):return k[0],k[1]-.05,k[2]+.061*j
        spar(stripe(a),stripe(b),.014,'dfc495' if j>0 else '392215')

def coaster(cam):
    # A seagoing hull narrows to the keel, with a raked stem and a raised poop.
    p=cam.point
    oak=rgb('674833')
    def cord(a,b,r=.022,c='50443c'):
        beam(a,b,r,I,rgb(c),7)
    def station(u,v,y,half,foot):
        x,y,z=p(u,v,y)
        # Axis of the ship runs toward the approaching end of the channel.
        def section(t,h):
            return (x+foot*(1.-h)+.476*t*half,y+.884*t*half,z*h)
        return [section(t,h) for t,h in [(-1,1),(-.937,.67),(-.741,.29),(-.536,0),(-.125,-.25),(.125,-.25),(.536,0),(.741,.29),(.937,.67),(1,1)]]
    marks=[(172,441,72.131,.99,1.086),(188,451,71.624,2.,.682),(222,465,70.823,2.821,.456),
           (274,472,69.052,3.021,.151),(307,475,67.273,2.938,-.154),(347,454,65.344,2.672,-.294),
           (377,438,64.567,1.638,-.946),(406,429,63.322,.858,-1.51),(417,412,62.861,.109,-2.261)]
    hull=[station(*m) for m in marks]
    for j,(a,b) in enumerate(zip(hull,hull[1:])):
        loft(a,b,I,rgb('855936' if j<5 else '664332'))
        for side in [0,-1]:
            for k in range(3):
                f=1 if not side else -1
                for t in [0,.5]:
                    cord(interpolate(a[side+k*f],a[side+(k+1)*f],t),interpolate(b[side+k*f],b[side+(k+1)*f],t),.036,'503124')
            cord(a[side],b[side],.094,'482e23')
            if j>=4:continue
            for t in [0,.5]:
                x,y,z=interpolate(a[side],b[side],t)
                cord((x,y,z),(x,y,z+.681),.065)
            v,w=a[side],b[side]
            cord((v[0],v[1],v[2]+.681),(w[0],w[1],w[2]+.681),.087,'e3bd83')
    mast=p(269,141,68.463)
    x,y,z=mast
    cord((x,y,2.711),mast,.106,'63422e')
    cord(p(417,423,62.861),p(445,352,62.111),.106,'493224')
    for end in [hull[0][0],hull[-1][0],hull[0][-1],hull[-1][-1]]:cord(end,(x,y,z-2.07))
    # A billowing square sail, with panel seams and a loose foot.
    a,b=p(158,351,69.724),p(392,344,66.71)
    cord(a,b,.086)
    def sail(i,k):
        u,v=i/24,k/11
        x,y,z=interpolate(a,b,.081+.857*u+(.5-u)*v*.201)
        return x,y-1.672*sin(v*2.246)-.092*sin(i*2.3),z-v*(4.793+.217*sin(u*6.11)+.094*cos(i*2.327))
    for i in range(24):
        for j in range(11):
            quad=[sail(i,j),sail(i+1,j),sail(i+1,j+1),sail(i,j+1)]
            poly(quad,I,rgb('dacdaf',.917+.114*cos(i*1.925)))
            if i%3==0:cord(quad[0],quad[-1],.017,'8f755d')
    for i in [0,24]:cord(sail(i,11),hull[1 if not i else -2][0])

def inlet():
    from masonry import courses
    cam=Survey(3.038,1441.,-.049)
    p=cam.point
    world()
    local(0,5.449,.237)
    quay(0,-23,139,46,Z0)
    for j in range(-13,15):
        box(j*.623,0.,1.069,.611,.327,.162,'fieldstone',rgb('afa991',R(.871,1.217)))
    world()
    district(0,-15,8,9,Z0,pi,0)
    ferry(cam)
    # A quay in two levels, linked to a landing stage at the water line.
    def bench(a,b,w,z):
        length,ang=frame(a,b)
        local(*a,ang)
        box(length*.5,w*.5,-.793,length,w,z+.738,G,.778)
        box(length*.5,w*.5,z-.055,length,w,.055,'earth',1.571)
        courses((0,0,-.24),(length,0,-.24),(length,0,z-.092),(0,0,z-.092),round(length/.531),round(z/.261),238,(.598,.63,.577))
        k=round(length/.514)
        for j in range(k):box((j+.5)*length/k,0,z-.114,length/k-.009,.293,.122,'fieldstone',rgb('b5b29c'))
        world()
    a,b=(1.873,34.931),(14.812,5.271)
    w,ang=frame(a,b)
    bench(a,b,22.,1.441)
    # Width of the open lower wharf.
    l=3.844
    def at(u,v):return a[0]+u*cos(ang)-v*sin(ang),a[1]+u*sin(ang)+v*cos(ang)
    bench(at(0,l),at(w,l),22.,2.669)
    local(*a,ang)
    for i in range(8):
        box(16.496,l-2.391+(i+.5)*.298,1.441,2.637,.317,(i+1)*.154,'paving',1.131)
        box(16.496,l-2.393+i*.298,1.434+(i+1)*.154,2.681,.037,.052,L,1.327)
    for s in [-1,1]:
        x=16.493+s*1.349
        beam((x,l-2.435,1.513),(x,l,2.761),.098,'fieldstone',rgb('a1a7a4'),7)
    # The lower treads end at boarding height, with battered stone cheeks.
    for j in range(10):
        t=.506+(j+1)*.093
        box(9.812,-3.126+.318*j,-.495,3.046,.327,.47+t,'paving',1.193)
        box(9.812,-3.269+.318*j,t-.031,3.137,.062,.038,C,1.592)
    for s in [-1,1]:
        x=9.812+1.562*s
        q=[(x,-3.511,-.374),(x,0,-.374),(x,0,1.47),(x,-3.511,.528)]
        loft(q,[(u+.112*s,v,z) for u,v,z in q],G,.827)
        beam((x,-3.49,.569),(x,0,1.493),.077,G,1.654,6)
    world()
    # Merchant stalls and stowed cargo along the quay.
    for j in range(5):
        u=.071+j*6.434
        shop(at(u,l+3.393),at(u+6.531,l+3.393),2.411,j!=0,1,2.676)
        if j:
            local(*at(u,l+3.393),ang)
            for k in range(6):
                x=1.007+k*.721
                box(x,-.411,2.739,.703,.045,1.852,I,rgb('605c89' if j%2 else '594e45'))
                box(x,-.444,4.183,.664,.043,.168,I,rgb('a39087'))
            world()
    for u in [3.961,5.337,11.89,12.965,14.119,18.831,25.611]:
        x,y=at(u,1.911)
        cargo(x,y,1.446,3)
    for u in [4.1,7.8,10.72,12.15,13.21,14.559,21.952]:
        x,y=at(u,.587)
        figure(x,y,1.45,int(u)%5,False,.6-u*.41)
    for u in [9.323,13.632,17.29,21.623,24.11,26.885]:
        x,y=at(u,l+1.536)
        figure(x,y,2.683,int(u)%4,False,u)
    local(*at(8.546,2.564),ang)
    box(0,0,1.45,2.531,1.398,1.288,C,.984)
    for j in range(12):
        angle0,angle1=pi*j/12,pi*(j+1)/12
        q=[(x,.886*cos(t),2.748+.479*sin(t)) for x,t in [(-1.457,angle0),(1.457,angle0),(1.457,angle1),(-1.457,angle1)]]
        poly(q,C,.694)
        beam(q[0],q[1],.041,C,.96,7)
    world()
    # Storage area beyond the harbour and the raised houses on the spit.
    quay(30.137,51.271,42.732,43.614,1.372)
    quay(11.751,61.471,44.391,19.481,1.44)
    bench((-10.379,51.877),a,12.331,1.471)
    for j in range(5):
        home(-6.419+j*6.647,55.384,1.469,6.374,4.976,0,1)
    for j in range(10):
        x=-14.39+6.716*j
        oval(x,84.,1.,13.631,19.696,6.476+.177*x,'paint',rgb('38505a'),16,9,.19)
    coaster(cam)
    for x,y in [(-16.112,49.331),(-11.189,49.559),(-10.833,53.772)]:
        vessel(x,y,3.768,1.341,.839,-.352)
        for k in [-1,1]:
            figure(x+.586*k,y,.341,1 if k==1 else 3,False,-1.321)
            beam((x+.556*k,y,.997),(x-.428+.556*k,y-1.853,-.094),.036,C,1.31,6)
    for x,y,h in [(-.043,45.81,7.51),(2.872,38.397,7.531),(4.941,34.219,7.698)]:
        vessel(x,y,8.211,1.976,1.12,-.629,h,True)
    vessel(9.227,14.227,6.864,1.483,.724,-.794)
    return cam.lens(29)

def port_market():
    cam=Survey(3.031,1470.,.047)
    world()
    quay(5.4,-8.11,72.37,72.564)
    quay(22.153,48.3,25.347,44.174)
    district(-11.112,-16.,8,8,Z0,pi,0)
    for k in range(4):
        v=-2.24+k*7.362
        shop((6.081+.055*(v+7.362),v+7.362),(6.081+.055*v,v),2.637,k<2,1)
    home(-9.763,10.917,Z0,5.334,4.967,1.267,3)
    home(-11.463,16.78,Z0,5.688,4.872,.47,1,False)
    # Gable-end merchant house and grille separating its back yard from the pier.
    local(-8.858,22.713,.106)
    box(0,0,Z0,5.949,5.277,4.522,I,rgb('655044'))
    for s in [-1,1]:
        box(2.981*s,0,4.367,.083,5.023,1.372,L,1.437)
        for i in range(5):
            box(3.026*s,(i-2)*1.229,4.33,.081,.104,1.524,C,.68)
    for j in range(11):
        box(2.167-j*.554,-2.641,1.238,.058,.084,3.214,C,.573)
    for j in range(3):
        box(-1.857+1.858*j,-2.682,4.484,1.539,.156,1.02,I,rgb('2e3033'))
    roof(0,0,5.644,6.831,5.886,1.171,True,1,True,'earth',.947)
    roof(0,0,3.689,6.65,6.61,.817,True,0,True,'earth',.987)
    world()
    for j in range(12):
        x=-7.782+j*.308
        box(x,19.763,1.181,.123,.146,2.351,C,1.016)
        beam((x,19.763,3.532),(x,19.763,3.713),.079,C,.82,5,.012)
    for z in [1.672,2.662,3.384]:box(-6.116,19.741,z,3.663,.171,.098,C,.684)
    for j in range(3):
        home(16.929+j*4.61,26.433,Z0,4.28,6.51,.088,1)
    for u in [-3.561,-2.109]:
        box(u,20.231,1.22,.164,.167,2.641,C,.649)
        box(u,20.231,3.693,.219,.186,.238,S,.73)
    for h in [1.461,2.246,3.454]:
        box(-4.546,20.291,h,5.024,.086,.124,C,.724)
    for j in range(14):box(-6.974+j*.24,20.254,1.2,.074,.084,2.118,C,.65)
    vessel(1.44,33.7,8.309,3.14,3.142,.471,11.678,True)
    local(1.44,33.7,.471)
    # Stern castle and rope ladder, raised above the after rail.
    box(3.62,0,3.982,1.282,1.559,.619,C,.749)
    for s in [-1,1]:
        for j in range(6):
            box(3.033+j*.233,s*.792,4.593,.08,.092,.35,C,.633)
        box(3.61,s*.792,4.943,1.279,.092,.086,C,.71)
    for i in range(7):
        box(-3.433,-.853,.411+i*.296,.522,.065,.059,C,1.013)
    world()
    cart(-1.287,22.139,1.214,-1.012)
    barrels(-3.023,18.57,Z0)
    willow(7.076,20.02,4.71)
    for k in range(7):
        x,y=R(6.78,7.925),R(19.292,20.975)
        z=R(4.361,4.943)
        beam((7.076,20.02,3.941),(x,y,z),.083,C,.891,5)
        oval(x,y,z,1.152,.847,.91,'spray',(.71,1.43,1.11),46,4)
    # Produce is on the counter, behind its keeper.
    local(5.467,10.296,-1.592)
    box(0,-.74,2.126,2.29,.687,.11,I,rgb('433034'))
    for s in [-1,1]:
        box(1.11*s,-.74,Z0,.078,.523,.967,C,.637)
    for j in range(62):
        x,y=R(-1.08,1.029),R(-1.027,-.439)
        oval(x,y,2.287+R(-.023,.094),.068,.078,.094,I,rgb(['a53b28','ba8436','638244','457854'][j%4]),7,4)
    for j in range(16):
        box(-3.91+j*.511,1.055,1.227,.504,.053,2.421,I,rgb('586496',1.277+j%3*.096))
    world()
    cast(cam,[(47,302,'957957',.928,'worker',.871),(115,294,'7d8559',-1.296,'worker',.828),
              (161,264,'aa6d56',-2.79,'lady',.79),
              (308,241,'69646f',-.714,'worker'),
              (447,305,'837aa8',.417,'carry'),(483,307,'b4544d',-.267,'lady'),
              (591,306,'9b766b',-.936,'walk')])
    pedestrian(cam,212,312,'714934',-1.326,'bundle',1.033,outer='628a9b')
    pedestrian(cam,385,329,'5d8648',3.028,'bale',1.038,outer='ccaf37')
    pedestrian(cam,293,237,'af8988',1.781,'pull',.962)
    pedestrian(cam,277,231,'706670',.819,'worker',.94)
    # A short-legged dog on the left of the street.
    local(-4.607,9.769,-1.132)
    oval(0,0,1.547,.15,.365,.167,I,rgb('ad8152'),9,6)
    oval(0,-.291,1.686,.134,.118,.131,I,rgb('bc9967'),9,5)
    for s in [-1,1]:
        for t in [-1,1]:
            beam((s*.068,t*.172,1.518),(s*.097,t*.212,1.219),.05,C,1.178,6,.027)
        beam((s*.071,-.281,1.76),(s*.099,-.248,1.873),.054,C,.749,5,.005)
    beam((0,.211,1.601),(0,.432,1.762),.051,C,1.123,6,.014)
    world()
    return cam.lens(26.)

def fishing_village():
    cam=Survey(3.114,1434.,-.004)
    world()
    shoreline([(19.,-37.),(9.129,2.),(5.209,6.),(1.961,8.482),(-2.072,11.982),(-4.243,17.11),(-4.711,29.),(1.37,45.),(2.,77.)],stone=False)
    quay(3.528,46.38,22.968,14.826)
    for j in range(5):
        home(-10.352+j*5.414,40.021+j*.841,Z0,5.229,4.377,0,1)
    for j in range(4):
        y=23.18+j*5.031
        x=-12.92+j*1.853
        home(x-.127,y+.583,Z0,4.314,4.245,1.172,1)
    district(-18,-9,5,9,Z0,pi,3)
    for j in range(17):
        tree(R(-22,-10),R(24.91,47.879),Z0,R(3.536,5.191))
    for j in range(9):tree(R(-12,17.88),44.1,Z0,R(4.67,5.216))
    rock(8.79,11.431,-.918,1.042,2.818)
    # Horizontal pine boughs with sprays over the water.
    beam((8.79,11.431,1.19),(8.232,11.462,8.169),.244,C,.521,8,.091)
    for j in range(6):
        tip=(1.689+j*.758,11.647+cos(2.4*j),6.745+R(-.262,.417))
        beam((8.368,11.421,8.087),tip,.033,C,.563,6,.021)
        for t in range(5):
            x,y,z=tip
            oval(x+R(-.73,.746),y+R(-.72,.674),z+R(-.173,.128),.669,.394,.256,'spray',(.669,1.016,1.08),33,4)
    for x,y,h in [(-14.481,26.11,10.539),(-9.09,31.,7.84),(-4.11,45.,8.11)]:
        beam((x,y,1.16),(x+.84,y,h),.129,C,.521,7,.042)
        for i in range(12):
            t=i/12
            a=i*2.4
            end=(x+.44+cos(a)*3.51*(1.-t),y+sin(a)*3.05*(1.-t),h*(.533+.46*t))
            beam((x+t*.84,y,end[2]-.78),end,.047,C,.681,5,.018)
            oval(*end,1.56-t*.72,1.239,.92,'spray',(.829,1.33,1.092),73,5)
    for j in range(8):
        x,y=-21.07+j*3.367,45.35+j*.812
        h=5.936+1.021*cos(j*.636)
        beam((x,y,1.12),(x+.14,y,h),.153,C,.81,6)
        for i in range(6):
            a=i*2.4
            tip=(x+cos(a)*1.731,y+sin(a)*1.433,h+i*.332)
            beam((x,y,h-.42),tip,.058,C,.616,5,.024)
            oval(*tip,2.512,1.736,1.372,'spray',(.517,1.017,.933),41,4)
        oval(x,y,h,3.516,2.446,2.221,I,rgb('376661'),12,7)
    vessel(.127,24.723,8.719,1.977,.858,.118)
    vessel(3.478,32.643,15.667,2.334,1.733,.061,4.713,True)
    vessel(8.94,34.115,6.181,1.283,1.073,.217,4.533)
    local(.52,24.113,.049)
    for i in range(12):
        x=-1.174+i*.207
        for j in range(6):
            z=1.101+j*.136
            for dx in [-.122,.122]:
                beam((x,0,z),(x+dx,.023,z+.143),.014,I,rgb('aab9b3'),5)
    for u in (-1.31,1.269):beam((u,0,.38),(u,0,2.297),.031,C,.894)
    world()
    for u in [313,367]:
        pedestrian(cam,u,225,'89998d',1.244 if u<350 else -1.384,'worker',1.09,.744)
    for x in [-2.02,2.193]:
        beam((x,24.731,.321),(x+.789,24.521,4.886),.068,C,.687)
    for j in range(15):
        t=j/14
        u=-2.442+t*4.091
        beam((u,24.69,.44),(u,24.61,2.287-.497*sin(t*pi)),.032,I,rgb('6f797f'),5)
    for j in range(8):
        v=j/7
        path([(-2.442+4.091*t/12,24.621,.442+1.82*v-.497*v*sin(t*pi/12)) for t in range(13)],.029,I,rgb('8a928d'))
    for u,v in [(420,289),(531,304)]:
        d=(cam.eye-Z0)/(cam.eye-cam.z(3*v,1))
        x=cam.x(3*u,d,3*v)
        rock(x,d,1.138,.677,.517,.87)
        for k in [-1,1]:
            rock(x+k*.497,d+.214,1.132,.425,.44,.926)
    cast(cam,[(21,271,'9c7067',-.072,'walk'),(73,298,'516e91',3.013,'hat'),
              (117,243,'516676',.084,'walk'),(143,275,'5e7183',2.747,'child',.737),
              (168,268,'806c59',.274,'worker',.817),(198,271,'796b5f',-.527,'worker',.871),
              (413,288,'b68771',.933,'mender',1.021),(524,299,'9a955c',1.946,'mender',.976)])
    # Lower run of fieldstones and short plants scattered along the dry bank.
    for j in range(19):
        f=j/18
        x=1.512+f*3.04
        y=7.625-2.1*f
        rock(x,y,1.063,R(.203,.441),R(.373,.631),.83)
        for k in range(4):
            oval(x+R(-.24,.24),y-R(.06,.427),Z0,.121,.127,.089,'rice',R(.59,.926),7,3)
    return cam.lens(33)

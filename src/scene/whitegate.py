"""White gate. Survey coordinates are in the original 1920 by 1080 frame.
The bridge follows a cambered timber deck with a splayed connection at the near pier.
"""
from structures import *
from structures import start as begin_group
from masonry import facing, courses
from seawall import armour
from survey import Survey, interpolate, frame

camera=Survey(5.,1470.)
p=camera.point
oak=rgb('63391e')
iron=rgb('453335')
gold=rgb('d49445')

def pin(a,b,r,col=oak,k=8,end=None):
    beam(a,b,r,I,col,k,end)

def finial(x,y,z,r):
    # Turned bronze giboshi, flared collar and pointed cap.
    rings=[(0,.96),(.23,.944),(.39,.66),(.55,.62),(.76,.89),(.95,1.02),
           (1.15,1.06),(1.33,1.035),(1.51,.935),(1.71,.73),(1.94,.39),(2.22,.17),(2.36,.03)]
    if y<4:
        rings=[(0,.881),(.14,.893),(.26,.771),(.355,.81),(.473,.924),(.68,1.01),(.92,1.032),
               (1.15,.914),(1.379,.711),(1.546,.463),(1.817,.193),(2.188,.089),(2.36,.023)]
    for j,((a,s),(b,t)) in enumerate(zip(rings,rings[1:])):
        beam((x,y,z+a*r),(x,y,z+b*r),s*r,'bronze',rgb('633719' if j in (0,3,4,5,6,7,8,9) else '714531'),48 if y<9 else 24,t*r)
    if y<4:
        # The near return uses a flared base and a narrower turned neck.
        for a,b,s,t in [(-2.31,-2.17,1.37,1.37),(-2.17,-1.97,1.37,1.037),(-1.97,-.38,1.037,.859),(-.38,-.24,.859,.974),(-.24,-.18,.974,.962),(-.18,0,.852,.782)]:
            beam((x,y,z+a*r),(x,y,z+b*r),s*r,'bronze',rgb('815130'),54,t*r)
    else:
        beam((x,y,z-1.82*r),(x,y,z-.43*r),1.099*r,'bronze',rgb('744625'),42,.917*r)
        beam((x,y,z-1.84*r),(x,y,z-1.68*r),1.127*r,'bronze',rgb('825536'),40)
    pin((x,y,z+.17*r),(x,y,z+.24*r),1.018*r,rgb('79512a'),24)

def post(u,v,base,d,r):
    x,y,z=p(u,base,d)
    h=camera.z(v,d)-z
    jacket=d<4
    shoulder=z+h-(4.58 if jacket else 2.34)*r
    beam((x,y,z-.11),(x,y,shoulder),r*(1.344 if jacket else .99),'bronze',rgb('814627'),56)
    for frac in ([] if jacket else [.025,.799]):
        t=z+(h-2.34*r)*frac
        pin((x,y,t),(x,y,t+.026),r*1.044,rgb("533127"),18)
    finial(x,y,z+h-2.34*r,r)

def approach():
    begin_group(SEC,'finished:arched bridge')
    # Survey stations. Port edge, central rubbing strip and starboard edge.
    # Railing heights are independent of the varying crown of the deck.
    stations=[
      (3.65,-1560,1370,-1560,1100,-425,1360,1058,1390,934),
      (5.74,-813,1065,-813,829,43,1061,905,1056,758.7),
      (6.56,-555,947,-555,764,194,983,954,957,718.95),
      (6.86,-466.667,917,-466.667,747,251,955.333,972,929.667,704.574),
      (7.55,-290,857,-290,713,365,900,1008,875,682.54),
      (8.78,-63,813,-63,683,510,831,1058,816,652.55),
      (10.4,131,764,131,659,624,779,1103,771,644.5),
      (12.74,331,722,331,639,739,731,1153,739,630),
      (15.3,462,703,462,633,815,704,1198,715,623),
      (17.71,585,697,585,632,872,690,1230,701,621),
      (20.43,660,693,660,635,937,679,1274,685,620),
      (22.8,704,691,704,641,990,674,1313,669,624)]
    # The sustained rise varies with the span. Use the same stations for
    # the centre rail and for mortises in the short balusters.
    midrails=[[.519,.519,.519,.519,.519,.519,.532,.563,.563,.563,.563,.563],
              [.47,.47,.484,.478,.481,.491,.491,.518,.514,.48,.48,.48]]
    rows=[]
    for d,u,a,l,b,c,m,r,h,t in stations:
        rows.append([p(u,a,d),p(c,m,d),p(r,h,d),p(l,b,d),p(r,t,d)])
    def strip(a,b,depth,mat,color):
        deck=[a[0],a[1],b[1],b[0]]
        loft([(x,y,z-depth) for x,y,z in deck],deck,mat,color)
    # Survey the transverse butt joints. Intersect each joint plane with the three
    # longitudinal girders so that a plank runs straight across the crown.
    def cut(lane,v,slope):
        def side(pt):
            x,y,z=pt
            return (540-v-960*slope)*y-camera.focal*(z-camera.eye+x*slope)
        for a,b in zip(rows,rows[1:]):
            l,r=a[lane],b[lane]
            f,g=side(l),side(r)
            if f>=0 and g<=0:return interpolate(l,r,f/(f-g))
        return rows[0 if side(rows[0][lane])<0 else -1][lane]
    previous=rows[0]
    for i,v in enumerate([1216,1135,1068,1024,979,938,903,871,843,816,795,779,764,751,
                          740,730,722,714,707,701,696,692,688,684,681,678,675,672,669,666,660,650]):
        slope=min(.058,(v-731)*.000176)
        nextrow=[cut(l,v,slope) for l in range(3)]
        for side in (0,1):
            a=previous[side:side+2];b=nextrow[side:side+2]
            if a==b:continue
            strip(a,b,.128,'board',(1.209,1.107,.695))
            pin(*b,.0089,rgb('775428'),6)
        previous=nextrow
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for e in [0,2]:
            x,y,z=a[e]
            u,v,h=b[e]
            pin((x,y,z-.21),(u,v,h-.21),.207,rgb('512d20'),8)
            if j in (1,5,7,9,10):
                pin((x,y,-1),(x,y,z-.18),.195,rgb('4b3230'),10)
                pin((x,y,.23),(u,v,h-.19),.081,rgb('573323'))
        pin(a[1],b[1],.057,rgb('935f29'),7)
        pin(tuple(t+s for t,s in zip(a[1],(-.034,0,.043))),tuple(t+s for t,s in zip(b[1],(-.034,0,.043))),.012,rgb('f2cc92'))
        for edge in [0,2]:
            pin(a[edge],b[edge],.048,rgb('6e482e'),6)
        for e,top in [(0,3),(2,4)]:
            if e==2 and j==0:continue
            # The main rail passes through the finials. The light mid-rail
            # runs closer to the handrail along the outer bank.
            mid,next_mid=midrails[e//2][j:j+2]
            timber=rgb('875430') if e else rgb('906f54')
            for frac,w in [(1,.057 if e else .046),(mid,.043 if e else .034)]:
                start=interpolate(a[e],a[top],frac)
                end=interpolate(b[e],b[top],1 if frac==1 else next_mid)
                if e and frac!=1:
                    # Half-lap the outer runner across the faces of the uprights.
                    def notch(pt):
                        x,y,z=pt
                        return (x+.036,y,z+.032)
                    start,end=notch(start),notch(end)
                    w=.043
                pin(start,end,w,timber,8)
                if frac==1:
                    def bead(pt):
                        x,y,z=pt
                        return (x-.019,y,z+w*.806) if e else (x,y,z+w*.74)
                    pin(bead(start),bead(end),.009 if e else .012,rgb('ca9868' if e else 'b08b54'),6)
            # Mortises at measured stations. Intersect the ray with the
            # 3D girder segment, so both ends of each spindle line up in plan.
            long=[(972,1018,1101,1128,1186,1213,1257,1275,1294),
                  (-1371,-1148,-919,-736,-514,-310,-119,109,231,425,513,633,675)][0 if e else 1]
            short=[(947,994,1043,1081,1115,1141,1171,1202,1224,1243,1267,1286,1304),
                   (-1240,-1021,-823,-619,-402,-218,43,171,285,387,467,549,610,655,690)][0 if e else 1]
            for full,positions in enumerate([short,long]):
                for u in positions:
                    def distance(pos):return pos[0]*camera.focal-(u-960)*pos[1]
                    lo,hi=distance(a[e]),distance(b[e])
                    if lo>0 or hi<=0:continue
                    t=-lo/(hi-lo)
                    foot=interpolate(a[e],b[e],t)
                    hand=interpolate(a[top],b[top],t)
                    end=hand if full else interpolate(interpolate(a[e],a[top],mid),interpolate(b[e],b[top],next_mid),t)
                    r=(.047 if full else .029) if e else (.058 if full else .045)
                    if e:
                        x,y,z=foot
                        # Pairs of tenoned uprights with bevels along the long edges.
                        def rim_at(h):
                            b=.759
                            return [(x+r*u,y+r*v,h) for u,v in [(-1,-b),(-b,-1),(b,-1),(1,-b),(1,b),(b,1),(-b,1),(-1,b)]]
                        loft(rim_at(z),rim_at(end[2]),I,rgb('815132'))
                        pin((x-r*.85,y-r*.936,z),(x-r*.85,y-r*.936,end[2]),r*.107,rgb('d8ae7c'),5)
                    else:pin(foot,end,r,timber,7)
                    if full:pin(interpolate(foot,end,.916),interpolate(foot,end,.983),r*1.17,timber,7)
    for args in [(905,655,1056,5.74,.098),(1058,583,816,8.78,.091),(1153,569,739,12.74,.101),
                 (1230,597,701,17.71,.086),(1310,607,669,22.8,.085),(331,569,724,12.74,.103),
                 (585,588,697,17.71,.095),(704,613,691,22.8,.081)]:
        post(*args)
    # The nearest newel is on the short flare, not on the straight run to the gate.
    near=p(1060,1410,3.65)
    corner=p(906,818,5.74)
    turning=p(1058,1042,3.65)
    for t in [0,.484,1]:
        a=interpolate(near,turning,t)
        b=interpolate(rows[1][2],corner,t)
        r=.039 if t<1 else .051
        pin(a,b,r,rgb('895838'),8)
        pin((a[0]-.032,a[1],a[2]+r*.731),(b[0]-.032,b[1],b[2]+r*.731),.006,rgb('ddab68'),6)
    for t in [.53,.79]:
        pin(interpolate(near,rows[1][2],t),interpolate(turning,corner,t),.036,oak,6)
    post(1058,775,1410,3.65,.1005)
    for s in (0,1):
        low=[(x,-4,2.91) for x,y,z in rows[0][s:s+2]]
        strip(low,rows[0][s:s+2],.23,C,1.39)

def tiled(a,b,run,rise,lip=.19,spacing=.245,hip=0,joints=0):
    """Continuous bowed eaves, round ridge tiles and exposed rafter ends."""
    width,angle=frame(a,b)
    local(a[0],a[1],angle)
    count=max(5,round(width/spacing))
    def vertex(t,y):
        f=abs(t*2-1)
        x=t*width+hip*(1-2*t)*(y/run)
        return x,y,a[2]+t*(b[2]-a[2])+rise*(y/run)**1.42+lip*f**6
    for i in range(count):
        x=i/count
        for k in range(4):
            pts=[vertex(t,q*run/4) for t,q in [(x,k),(x+1/count,k),(x+1/count,k+1),(x,k+1)]]
            poly(pts,S,.901 if joints else 1.04)
            down=[(x,y,z-.11) for x,y,z in pts]
            poly(down,C,.65)
            beam(pts[0],pts[3],.049,S,1.761+(i*7%11)*.044 if joints else 1.819,8)
            if joints and k%joints==0:
                x0,y0,z0=pts[0]
                beam((x0,y0-.026,z0+.021),(x0,y0+.008,z0+.031),.052,S,.321,7)
        v=vertex(x,0);w=vertex(x+1/count,0)
        beam(v,w,.055,S,.77,6)
        pin((v[0],-.02,v[2]-.093),(v[0],.33,v[2]-.09),.054,rgb('e1bd87'),5)
        if i%2==0:beam(v,(v[0],-.103,v[2]+.012),.068,S,.361,9)
    for i in range(18):
        a0,a1=vertex(i/18,0),vertex((i+1)/18,0)
        low=lambda a:(a[0],a[1],a[2]-.12)
        poly([a0,a1,low(a1),low(a0)],S,.71)
        pin(low(a0),low(a1),.031,rgb('f5e6c4'),6)
        beam(vertex(i/18,run),vertex((i+1)/18,run),.082,S,1.17,7)

    world()

def gate_roof():
    # Both sides of the pitched roof share a ridge. Its ends turn up above
    # the gable, and the round cover tiles extend past the fascia.
    def crest(t):
        return p(919+442*t,237.5-4*t-22.6*t**3-6.8*(2*t-1)**6,24.68+1.09*t)
    def tile(t,q,side):
        foot=p(879+492*t,315-17*t-10*t**3-5*(2*t-1)**6,23.107+1.021*t) if side==1 else p(893+456*t,339-19*t,26.328+1.121*t)
        x,y,z=interpolate(foot,crest(t),q)
        return x,y,z-.077*sin(pi*q)
    for side in (-1,1):
        n=34
        for i in range(n):
            t=i/n
            for j in range(3):
                q=[tile(k/n,v/3,side) for k,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
                poly(q,S,1.179)
                poly([(x,y,z-.131) for x,y,z in q],C,.549)
                beam(q[0],q[3],.074,S,2.317,10)
                x,y,z=q[0]
                beam((x,y-.074*side,z+.006),(x,y+.03*side,z+.021),.071,S,.298,9)
            a,b=tile(t,0,side),tile(t+1/n,0,side)
            pin((a[0],a[1],a[2]-.077),(b[0],b[1],b[2]-.077),.044,rgb('e0cfb2'),6)
            if side==1:
                beam(crest(t),crest(t+1/n),.079,S,1.464,9)
            if i in (0,n-1):
                for j in range(11):
                    a,b=tile(t,j/11,side),tile(t+.041,(j+.12)/11,side)
                    beam(a,b,.079,S,.731 if j%2 else 1.341,7)
    for t in [0.,1.]:
        a,b=tile(t,0,1),tile(t,0,-1)
        poly([a,b,crest(t)],L,.953)
        x,y,z=crest(t)
        beam((x,y,z),(x,y-.091,z+.167),.122,S,.719,10,.047)

def portal_house():
    # Pier centres line up with the guard posts at the end of the bridge.
    a,b=p(960,674,23.7),p(1295,663,24.84)
    w,rot=frame(a,b)
    local(a[0],a[1],rot)
    for u in [0,w]:
        box(u,0,2.69,.472,.59,5.78+.62*u/w,I,rgb('947258'))
        for k in range(6):
            box(u-.178+.071*k,-.3,2.71,.014,.015,5.63+.62*u/w,C,.89)
        for z in [2.871,4.14,5.982,8.23]:
            box(u,0,z,.194,.668,.146,I,iron)
            oval(u,-.34,z+.072,.054,.048,.055,I,gold)
        box(u,.53,8.21+.60*u/w,.68,2.38,.24,C,.73)
        pin((u,.44,7.57),(u,1.47,8.25),.129)
    def lintel(z):
        return [(x,y,z+.289*x/w) for x,y,_ in rect(w/2+.079,-.177,0,w+1.618,.636)]
    loft(lintel(6.941),lintel(7.249),I,rgb('ac8e75'))
    for z in (6.94,7.,7.19,7.248):
        left,right,*_=lintel(z)
        pin(left,right,.023,rgb('795c47'))
    for u in [0,w]:
        for side in [-1,1]:
            pin((u+side*.173,-.301,2.792),(u+side*.173,-.301,8.31+.62*u/w),.032,rgb('553726'))
        for z in [2.897,4.128,5.97]:
            box(u,-.292,z,.134,.117,.248,I,iron)
            pin((u,-.351,z+.134),(u,-.397,z+.134),.052,rgb('b78d4b'),8)
    beam((.16,0,6.827),(w-.16,0,7.25),.082,I,iron,6)
    loft(rect(w/2,-.281,7.217,w-.55,.26),[(x,y,8.58+x*.6/w) for x,y,z in rect(w/2,-.281,8.58,w-.55,.26)],L,1.32)
    box(w*.448,-.437,7.373,.456,.126,1.163,I,rgb('cdba9f'))
    # A continuous tie beam supports the row of rafter tails.
    def tie(h):
        return [(x,y,h+.432*x/w) for x,y,_ in rect(w*.5,-.334,0,w-.259,.236)]
    loft(tie(8.054),tie(8.212),I,rgb('647181'))
    for u in [0,w,w*.448]:
        box(u,-.35,8.053+.49*u/w,.416,.595,.327,I,rgb('524134'))
    beam((-.23,0,8.48),(w+.23,0,9.05),.19,C,.57)
    for i in range(15):
        u=(i-1.91)*w/10.41
        z=8.295+.457*u/w
        box(u,-.07,z,.23,1.374,.151,C,.74)
        box(u,-.745,z,.217,.034,.105,I,rgb('e9c07f'))
    # The inclined bridge terminates at a full-width threshold.
    world()
    sill=[p(704,691,22.8),p(1313,669,22.8),(5.82,23.467,2.806),(-4.04,23.467,2.806)]
    loft([(x,y,z-.261) for x,y,z in sill],sill,C,1.26)
    local(a[0],a[1],rot)
    # Hinged gate leaves retain their thickness from the reverse view.
    for u,side in [(.463,1),(w-.129,-1)]:
        local(a[0],a[1],rot)
        pin((u,0,2.798),(u,0,6.89),.115,iron)
        # One continuous leaf per hinge. All stiles and cladding turn together.
        angle=.553 if side>0 else .367
        local(a[0]+u*cos(rot),a[1]+u*sin(rot),rot-angle)
        span=(w-.66)/2
        box(0,span*.5,2.818,.166,span,4.052,I,rgb('221619'))
        for i in range(13):
            v=span*(i+.5)/13
            box(0,v,2.831,.19,span/13-.007,4.04,I,rgb('261b18',.79+i%4*.151))
            pin((-.093*side,v,2.835),(-.093*side,v,6.866),.011,rgb('614635'),5)
        for h in [2.956,3.917,5.682,6.621]:
            box(-.114*side,span*.5,h,.119,span+.014,.147,I,rgb('543728'))
            for v in [.09,span-.09]:
                box(0,v,h-.018,.277,.066,.196,I,iron)
                oval(-.165*side,v,h+.076,.039,.047,.045,I,gold)
        pin((-.118*side,.098,3.11),(-.118*side,span-.098,6.62),.072,rgb('4b3527'))
    world()
    gate_roof()
    # Splayed side eaves behind the columns, supported on the lintel ends.
    for u,v,w0,h in [(866,392,964,337),(1299,328,1401,391)]:
        a0=p(u,v,24.067);b0=p(w0,h,24.127)
        ridge=(a0,b0,(b0[0],b0[1]+1.901,b0[2]+.087),(a0[0],a0[1]+1.901,a0[2]+.087))
        loft([(x,y,z-.273) for x,y,z in ridge],list(ridge),S,.618)
        for offset,r,mat in [(0.,.068,S),(-.087,.062,L),(-.198,.071,C)]:
            beam((a0[0],a0[1]-.082,a0[2]+offset),(b0[0],b0[1]-.082,b0[2]+offset),r,mat,1.214,7)
    for x,y,z in [a,b]:
        pin((x,y+.53,9.34),(x,y+1.52,8.63),.09)
    for x,y in [(-.244,23.25),(4.741,24.05)]:
        armour(x,y,2.798,False,True)
        world()
        a=x-.31
        pin((a,y-.35,2.86),(a,y-.35,5.59),.032,rgb('703d24'),7)
        pin((a,y-.35,5.58),(a,y-.35,5.83),.036,iron,6,.003)

def tile_course(a,b,c,d,count,seed,rafter=.071):
    """A hipped tile field with separately surveyed ridge and fascia."""
    from random import Random
    rng=Random(seed)
    def pos(t,f,z=0):
        x,y,h=interpolate(interpolate(a,b,t),interpolate(c,d,t),f)
        return x,y,h-.04*sin(f*pi)+z
    for i in range(count):
        t=i/count
        t1=(i+1)/count
        q=rng.uniform(.77,1.16)
        for k in range(3):
            m=k/3
            n=(k+1)/3
            face=[pos(u,v) for u,v in [(t,m),(t1,m),(t1,n),(t,n)]]
            loft([(x,y,z-.13) for x,y,z in face],face,S,.951*q)
            beam(pos(t,m),pos(t,n),.061,S,1.99*q,8,.049)
            beam(pos(t,m-.014),pos(t,m+.031),.063,S,.437*q,7)
    # Continuous adjustable fascia with narrow caps over the rafter ends.
    beam(pos(0,0,-.088),pos(1,0,-.088),.071,S,.699,7)
    pin(pos(0,0,-.071),pos(1,0,-.071),.051,rgb('fff8e2'),8)
    for i in range(round(count*1.41)):
        t=i/round(count*1.41)
        pin(pos(t,-.014,-.184),pos(t,.189,-.19),rafter,rgb('edc795'),6)
    beam(c,d,.091,S,.703,7)
    beam(pos(0,1,.066),pos(1,1,.066),.045,S,1.619,7)

def curtain(a,b,h,plaster=1.69,core=True):
    w,rot=frame(a,b)
    local(a[0],a[1],rot)
    if core:loft(rect(w/2,.4,-1,w+.27,1.21),rect(w/2,.4,h,w,.85),G,.78)
    if core and w>.85:
        def foot(x):return (x,-.205,-1.)
        def top(x):return (x,-.025,h)
        facing(foot(-.135),foot(w+.135),top(w),top(0),round(w/.488),14,round(w*15),(.762,.701,.597) if abs(rot)<.15 else (.396,.317,.283))
    if not core:
        # A shallow taper carries the fascia towards the outlying watchtower.
        ends=rect(w/2,.36,h,w,.72)
        loft(ends,[(x,y,h+plaster+.069+.547*x/w) for x,y,z in ends],L,1.014)
    else:
        # Stop the return beam inside the east curtain, preserving the
        # thickness of the plaster face at the corner.
        span=w-.574 if a[0]>7. and b[1]<a[1] else w
        box(span/2,.36,h,span,.72,plaster,L,1.038 if abs(rot)<.15 else .55)
        box(span/2,.38,h+plaster,span+.15,.95,.115,C,.68)
    world()
    def end(u,k):return a[0]+cos(rot)*u-sin(rot)*k,a[1]+sin(rot)*u+cos(rot)*k,h+plaster+.21
    if not core:
        # Front and reverse planes of the east curtain meet the hip above
        # the corner. Continue the rising ridge to the side street.
        begin_group(SEC,'finished:east corner tiles')
        a0,a1=p(1442,406,17.198),p(2775,368,18.125)
        c0,c1=p(1497,369,18.013),p(2643,328,18.841)
        t0,t1=p(1508,417,18.727),p(2682,389,19.437)
        tile_course(a0,a1,c0,c1,79,884,.049)
        tile_course(t1,t0,c1,c0,85,885,.043)
        for e,f,c in [(a0,t0,c0),(a1,t1,c1)]:
            poly([e,f,c],S,.773)
            beam(e,c,.065,S,1.437,6)
            beam(f,c,.069,S,.824,6)
        beam(a0,a1,.061,L,1.064,8)
        beam(c0,c1,.078,S,1.29,8)
        return
    if a[0]>7. and b[1]<a[1]:
        begin_group(SEC,'east return')
        e0,e1=p(1409,435,24.441),p(1442,406,17.198)
        c0,c1=p(1421,411,24.668),p(1497,369,18.013)
        tile_course(e0,e1,c0,c1,34,858,.049)
        tile_course(p(1508,417,18.727),p(1442,437,24.789),c1,c0,31,859,.052)
        return
    west=a[0]<-11 and w>7
    if west:
        # The ridge ascends towards the corner tower.
        tile_course(p(103,459,22.39),p(729,442,22.763),p(187,421,23.241),p(686,396,23.614),50,153)
        beam(p(103,459,22.39),p(187,421,23.241),.077,S,1.372,7)
    else:
        tiled(end(-1.02 if w>7 else -.17,-.29),end(w+.32,-.29),.67,.686,.102,.186,min(.83,w*.378),2)
    if west:
        tile_course(p(713,453,24.117),p(156,477,24.012),p(686,396,23.614),p(187,421,23.241),44,154)
    else:tiled(end(w+.17,1.05),end(-.17,1.05),.67,.5,.076)

def landing_blocks(tl,tr,bl,br):
    """Surveyed joints on the battered landing. Each outline describes one solid."""
    from random import Random
    rng=Random(467)
    # The returns and headers share bed joints. Coordinates are measured
    # in the survey frame relative to the western edge of the landing.
    blocks=[
        # Each row meets a larger quoin. Splitting out the small chinking
        # stones keeps the joints from running vertically through the face.
        [(151,78),(224,76),(227,117),(205,124),(154,120)],
        [(224,76),(281,74),(276,122),(226,119)],
        [(281,74),(327,72),(324,109),(314,130),(277,121)],
        [(327,72),(367,71),(369,104),(327,104)],
        [(367,71),(422,68),(427,103),(369,104)],
        [(422,68),(489,67),(496,129),(443,129),(427,103)],
        [(155,120),(211,124),(211,159),(198,168),(166,161)],
        [(211,124),(263,121),(254,157),(241,166),(211,159)],
        [(263,121),(315,133),(318,167),(297,175),(254,158)],
        [(315,133),(349,139),(362,156),(353,180),(319,173)],
        [(326,104),(368,104),(380,130),(349,139),(315,133)],
        [(368,104),(427,103),(444,129),(424,159),(401,165),(380,130)],
        [(349,139),(380,130),(402,165),(422,178),(410,200),(365,210),(353,180),(362,156)],
        [(444,129),(496,129),(506,196),(436,211),(422,178),(402,165),(424,159)],
        [(166,161),(198,168),(241,166),(237,202),(188,209),(173,197)],
        [(241,166),(254,158),(297,175),(292,190),(238,202)],
        [(298,175),(318,167),(353,180),(369,211),(319,218),(292,190)],
        [(173,197),(188,209),(222,204),(232,260),(183,267)],
        [(222,204),(269,196),(274,216),(273,242),(232,260)],
        [(269,196),(292,190),(319,218),(273,215)],
        [(273,215),(318,218),(321,255),(273,242)],
        [(318,218),(369,211),(375,242),(364,260),(320,255)],
        [(369,211),(410,200),(403,241),(375,242)],
        [(410,200),(436,211),(435,246),(403,241)],
        [(436,211),(506,196),(527,263),(456,283),(435,246)],
        [(183,267),(227,257),(233,309),(193,319)],
        [(227,257),(273,242),(302,262),(274,309),(233,309)],
        [(273,242),(320,255),(339,272),(334,286),(298,285),(302,262)],
        [(320,255),(364,260),(339,272)],
        [(275,313),(299,268),(302,286)],
        [(273,310),(292,278),(301,283),(334,286),(333,328),(317,344),(282,345)],
        [(334,286),(339,272),(364,260),(384,285),(389,321),(333,328)],
        [(364,260),(375,242),(435,246),(456,283),(412,280),(384,285)],
        [(384,285),(423,279),(424,322),(389,321)],
        [(423,279),(456,283),(477,329),(424,322)],
        [(456,283),(527,263),(545,330),(484,344)],
        [(193,319),(233,309),(256,315),(266,357),(214,375),(203,362)],
        [(256,315),(275,313),(282,345),(266,357)],
        [(266,357),(282,345),(317,344),(307,373),(269,381)],
        [(317,344),(333,328),(369,326),(374,374),(334,385),(307,373)],
        [(369,326),(389,321),(425,323),(419,362),(374,374)],
        [(425,323),(477,329),(484,355),(419,362)],
        [(484,344),(545,330),(562,370),(500,383)],
        [(203,362),(214,375),(266,357),(269,381),(270,433),(219,435)],
        [(269,381),(307,373),(334,385),(337,433),(270,433)],
        [(334,385),(374,374),(391,431),(337,433)],
        [(374,374),(419,362),(447,368),(452,428),(391,431)],
        [(447,368),(484,355),(500,383),(509,429),(452,428)],
        [(500,383),(562,370),(577,429),(509,429)]]
    def cross(a,b):
        x,y,z=a;u,v,w=b
        return y*w-z*v,z*u-x*w,x*v-y*u
    def minus(a,b):return tuple(x-y for x,y in zip(a,b))
    def dot(a,b):return sum(x*y for x,y in zip(a,b))
    eye=(0.,0.,camera.eye)
    n=cross(minus(tr,tl),minus(tl,bl))
    n=tuple(t/dot(n,n)**.5 for t in n)
    def locate(u,v,offset):
        ray=minus(p(u,v,1.),eye)
        return p(u,v,(dot(n,minus(tl,eye))+offset)/dot(n,ray))
    for corners in blocks:
        u,v=[sum(x)/len(x) for x in zip(*corners)]
        h=rng.uniform(.069,.099)
        value=rng.uniform(.921,1.105)
        chain=[]
        # A clipped corner and a shallow break in every long edge.
        for start,end in zip(corners,corners[1:]+corners[:1]):
            count=max(1,round(math.hypot(start[0]-end[0],start[1]-end[1])/13))
            for i in range(count+1):
                t=.057+.885*i/count
                x,y=interpolate(start,end,t)
                chain.append((x+rng.uniform(-1.41,1.41),y+rng.uniform(-1.32,1.32)))
        def cut(scale,depth,rough):
            ring=[]
            for x,y in reversed(chain):
                k=scale+rng.uniform(-rough,rough)
                ring.append(locate(1125+u+(x-u)*k,682+v+(y-v)*k,depth+rng.uniform(-.002,.002)))
            return ring
        root,rim,face=cut(1.136,-.043,.012),cut(.947,h-.026,.092),cut(.832,h,.103)
        loft(root,rim,'fieldstone',rgb('805c37',value))
        loft(rim,face,'fieldstone',rgb('ad977b' if u>448 else 'f1d29f',value))
    # The submerged face continues below the last surveyed joint.
    courses(bl,br,interpolate(tr,br,.695),interpolate(tl,bl,.695),7,3,340,(.68,.61,.52))

def stonework():
    # A stone abutment occupies the entire right foreground below the rail.
    upper=[p(1281,758,12.57),p(1610,750,13.274),p(1425,667,24),p(1305,667,24)]
    lower=[(x+(.536 if i in (1,2) else .476),y-.7,-1) for i,(x,y,z) in enumerate(upper)]
    loft(lower,upper,I,rgb('88715b'))
    landing_blocks(upper[0],upper[1],lower[0],lower[1])
    # Paving follows the splayed joint along the bridge approach.
    for i in range(13):
        a,b=interpolate(upper[0],upper[3],i/13),interpolate(upper[0],upper[3],(i+1)/13)
        c,d=interpolate(upper[1],upper[2],i/13),interpolate(upper[1],upper[2],(i+1)/13)
        for s,t in [(0,.15),(.844,1)]:
            pts=[interpolate(a,c,s),interpolate(a,c,t),interpolate(b,d,t),interpolate(b,d,s)]
            loft(pts,[(x,y,z+.07) for x,y,z in pts],'fieldstone',rgb('c4b39c',.814+i%3*.12))
    # Return on the inner cheek. Its change in azimuth makes it face away
    # from the morning sun and opens it to afternoon light from the east.
    nose=p(1159,766,10.974)
    heel=(nose[0]+.226,nose[1]-.69,-1)
    corner=[nose,upper[0],upper[3],p(1131,792,12.73)]
    root=[heel,lower[0],lower[3],(corner[-1][0],corner[-1][1],-1)]
    loft(root,corner,I,rgb('35201b'))
    courses(heel,lower[0],upper[0],nose,5,11,338,(.621,.369,.314))
    facing(lower[1],lower[2],upper[2],upper[1],15,9,341)
    # Dressed inner spandrel rises directly below the last timber span.
    # The stone cheek follows the side girder, including its curve at the pier.
    a=p(904,1072,5.74)
    for b in [p(954,977,6.56),p(1007,894,7.55),p(1056,829,8.78),p(1101,790,10.4),p(1155,759,12.74)]:
        top=[a,b,(b[0]-.37,b[1],b[2]),(a[0]-.37,a[1],a[2])]
        loft([(x,y,-1.) for x,y,z in top],top,I,rgb('462b23'))
        courses((a[0],a[1],-1),(b[0],b[1],-1),b,a,max(2,round((b[1]-a[1])/.41)),9,round(a[1]*115),(.56,.416,.338))
        a=b
    poly([(x,y,z+.014) for x,y,z in upper],I,rgb('d4c2a5'))
    for i in [0,1]:
        a,b=upper[i],upper[i+1]
        w,angle=frame(a,b)
        local(a[0],a[1],angle)
        n=round(w/.458)
        for j in range(n):
            box((j+.5)*w/n,.156,a[2]+(b[2]-a[2])*(j+.5)/n-.04,w/n-.017,.352,.12,'fieldstone',rgb('bca983',R(.74,1.22)))
        world()
    # Offset outer parapets sit on continuous stone cores.
    curtain(p(1481,540,17.6),p(2800,540,18.55),4.93,1.35,False)
    curtain(p(1403,559,24.69),p(1480,540,17.6),4.89,1.3)
    curtain(p(1308,578,24.69),p(1403,559,24.69),4.59,1.59)
    curtain(p(170,583,22.95),p(706,568,23.2),4.51,1.58)
    curtain(p(706,568,23.2),p(842,571,26.6),4.47,1.50)
    curtain(p(842,571,26.6),p(947,575,26.6),4.51,1.56)
    # Battered seawall projects forward below water level. The face continues
    # out of frame, with no open gap behind the abutment.
    sea=[(6.232,17.64,4.9),(36.7,18.37,4.9),(36.7,33.,4.9),(10.4,33.,4.9)]
    foot=[(5.86,12.12,-1),(37.72,12.91,-1),(37.72,33.,-1),(10.4,33.,-1)]
    loft(foot,sea,I,rgb('887969'))
    # Finer blocks at the junction with the landing, larger ones on the sea face.
    c,d=interpolate(foot[0],foot[1],.232),interpolate(sea[0],sea[1],.232)
    courses(foot[0],c,d,sea[0],24,24,762,(.609,.553,.477),rubble=True)
    courses(c,foot[1],sea[1],d,37,15,763,(.594,.555,.479))
    rampart(-16.44,29.77,21.67,11.28,-1,4.37,.31)
    rampart(-15.15,30.95,15.08,12.31,-1,6.61,.21)
    courses((-23.03,24.58,-1.),(-7.42,24.58,-1.),(-7.61,24.79,6.61),(-22.69,24.79,6.61),34,19,477,(.714,.665,.585))
    # Back court visible through the open gate.
    rampart(4.15,39,45,11.43,1.1,5.64,.41)
    courses((-5.,33.05,2.79),(11.,33.05,2.79),(11.,33.23,5.64),(-5.,33.23,5.64),29,7,256,(.992,.913,.848))
    # Thin round tiles along the inner curtain above the arrow slits.
    box(3.,33.28,5.67,56.,.643,1.319,L,1.186)
    roof(3.,33.28,6.989,56.18,1.192,.221,False,0,True,S,1.291)
    for j in range(76):
        x=-3.87+j*.192
        beam((x,32.679,6.991),(x,33.28,7.21),.051,S,1.677,7)
    box(3.,32.617,6.916,56.16,.113,.056,C,1.193)
    # Guardhouse and access stair to the inner bailey.
    box(2.694,39.142,5.64,16.832,4.203,2.811,L,1.307)
    roof(2.694,39.142,8.412,17.536,4.988,1.361,False,1,True,S,1.176)
    for i in range(7):
        x=-4.782+2.477*i
        box(x,41.284,5.697,1.819,.133,1.931,C,.593)
        for k in range(9):box(x-.811+.202*k,41.358,5.821,.096,.094,1.686,C,1.147)
    steps(SEC,.722,49.236,2.796,4.026,4.55,2.849,pi)
    world()
    box(3.35,32.968,5.666,15.74,.222,1.239,L,1.436)
    for j in range(-12,15):
        for x in [-.229,.229]:
            box(2*j+x+.49,32.821,6.512,.137,.061,.263,B,D)
    quay(-3,47,89,48,2.8,'earth',1.64)
    home(-14.178,39,5.69,6.68,5.949,0,1)

def storehouse():
    # Broad gable and recessed barred windows over the western curtain.
    local(-7.116,23.43,-.172)
    box(-7.35,6.22,6.61,14.7,12.44,2.91,L,1.249)
    # The shutters share the wall plane. The sill rises about half a metre
    # from the outside corner to the returning wing.
    def at(u,v,recess):
        a=-.172
        f=(u-960)/camera.focal
        t=(7.116+sin(a)*recess+f*(23.43+recess*cos(a)))/(cos(a)-f*sin(a))
        return t,recess,camera.z(v,t*sin(a)+23.43+recess*cos(a))
    def sill(u):return 372.-u*.067
    def inset(u,v):return at(u,sill(u)+v,-.117)
    for z,r in [(9.,.061),(1.,.072),(-66.,.079),(-73.,.071)]:
        pin(inset(-327,z),inset(513,z),r,rgb('a38a70'),7)
    for l,r in [(-183,54),(230,454)]:
        mid=.5*(l+r)
        corners=[inset(u,v) for u,v in [(l,0),(r,0),(r,-59),(l,-59)]]
        loft([(x,y+.091,z) for x,y,z in corners],corners,I,rgb('222e41'))
        for u in [l-5,mid,r+5]:
            pin(at(u,sill(u)+2,-.185),at(u,sill(u)-64,-.185),.08,rgb('8f7862'),6)
        for t in range(1,18):
            u=l+(r-l)*t/18
            if t!=9:pin(at(u,sill(u)-3,-.179),at(u,sill(u)-53,-.179),.032,rgb('b69f88'),6)
        for h in [0.,-53.]:
            pin(at(l,sill(l)+h,-.205),at(r,sill(r)+h,-.205),.046,rgb('998669'),6)
    roof(-7.35,6.22,9.34,15.25,13.09,2.275,False,0,True,S,1.04)
    world()
    # Expanded side wing under the diagonal eave, tied into the main hall.
    a,b=p(513,263,23.43),p(924,411,36.97)
    w,r=frame(a,b)
    local(a[0],a[1],r)
    rampart(w*.5,1.83, w,3.67,2.73,6.22,.12)
    # The wing drops towards the back. The top plate follows the roof line.
    loft(rect(w*.5,1.83,6.22,w,3.67),[(x,y,9.45-x/w*1.044) for x,y,z in rect(w*.5,1.83,9.45,w,3.67)],L,.588)
    for z in [8.076,8.184,9.22,9.41]:
        beam((0,-.027,z),(w,-.027,z-.91),.069,C,.91,5)
    box(4.528,-.071,8.082,4.18,.099,.828,I,rgb('2f3946'))
    for i in range(19):box(2.479+i*.225,-.137,8.082,.069,.092,.828,C,1.19)
    world()
    tile_course(p(-341,283,25.644),p(521,228,23.109),p(-181,181,28.738),p(384,131,26.509),63,155)
    begin_group(SEC,'finished:west gable')
    # Half-round ridge behind the dormer.
    a,b=p(-180,177,28.731),p(251,141,27.013)
    beam(a,b,.14,S,.816,9)
    for i in range(28):
        beam(interpolate(a,b,i/28),interpolate(a,b,(i+.866)/28),.157,S,1.531,8)
    # The east slope runs back to a pitched ridge above the side wing.
    hip=[p(346,54,23.644),p(389,94,25.43),p(511,164,28.052),p(709,261,32.894),p(932,370,38.63)]
    eave=[p(507,211,23.06),p(519,214,23.091),p(561,243,24.11),p(748,326,29.39),p(937,393,36.9)]
    returns=[(-12.,24.37,10.376),(-12.3,25.43,10.43),(-11.762,28.291,9.98),
             (-10.084,34.532,9.214),(-4.734,39.813,8.453)]
    for j in range(4):
        n=[4,8,24,33][j]
        for i in range(n):
            a,b=[interpolate(hip[j],hip[j+1],t/n) for t in [i,i+1]]
            c,d=[interpolate(eave[j],eave[j+1],t/n) for t in [i,i+1]]
            rooflet=[a,c,d,b]
            loft([(x,y,z-.135) for x,y,z in rooflet],rooflet,S,.671)
            f,g=[interpolate(returns[j],returns[j+1],t/n) for t in [i,i+1]]
            slope=[a,b,g,f]
            loft([(x,y,z-.122) for x,y,z in slope],slope,S,.894)
            beam(a,f,.039,S,1.256,6)
            beam(f,g,.065,S,1.124,6)
            beam(a,b,.105,S,.74,8)
            beam(c,d,.064,S,.821,7)
            beam(c,a,.036,S,1.139,6)
            pin((c[0],c[1],c[2]-.137),(c[0]-.27,c[1],c[2]-.097),.061,rgb('c6a277'),6)
    poly([eave[-1],hip[-1],returns[-1]],S,.91)
    for u,v,d in [(511,164,28.05),(535,213,23.746)]:
        oval(*p(u,v,d),.127,.086,.13,S,.751,9,5)
    a,b=p(516,229,23.12),p(933,388,36.75)
    loft([(x,y,z-.44) for x,y,z in [a,b,(b[0]-1.,b[1],b[2]),(a[0]-1.,a[1],a[2])]],
         [a,b,(b[0]-1.,b[1],b[2]),(a[0]-1.,a[1],a[2])],S,.74)
    # The dormer's flared bargeboards and lattice are built around a deep triangular frame.
    base=[p(148,216,23.01),p(331,48,23.11),p(507,191,23.21)]
    rear=[(x,y+5.32,z+(.231 if i!=1 else -.71)) for i,(x,y,z) in enumerate(base)]
    anchor=p(335,217,23.116)
    # A sloping apron supports the lattice and meets the long row of rafter tails.
    tile_course(p(-101,268,24.083),p(523,228,22.653),p(-42,234,24.933),p(493,193,23.154),42,156)
    beam(p(149,215,22.64),p(477,190,22.923),.069,L,1.4,7)
    for side in [0,2]:
        a,b=base[1],base[side]
        def knee(t,h,front=0):
            x,y,z=interpolate(a,b,t)
            drop=(.378+.918*(1-t)**3+.118*(1-t)) if side==0 else .392
            return x,y-.073-front,z-drop*sin(pi*t)+h
        for i in range(21):
            a0,a1=i/21,(i+1)/21
            u,v=knee(a0,0),knee(a1,0)
            back=[interpolate(rear[1],rear[side],t) for t in (a0,a1)]
            loft([anchor,u,v],[(anchor[0],anchor[1]+5.32,anchor[2]),*back],L,1.079)
            poly([u,v,back[1],back[0]],S,.974)
            beam(u,back[0],.042,S,1.262,6)
            for h,mat,r,tone in [(.104,S,.103,.47),(-.048,L,.073,1.292),(-.176,S,.071,.932),(-.277,L,.077,1.19)]:
                beam(knee(a0,h,.061),knee(a1,h,.061),r,mat,tone,7)
            beam(knee(a0,.151,.154),knee(a0+.038,.151,.154),.099,S,(2.811 if i%3 else 2.43) if side==0 else .926,7)
    # Triangular ventilation recess with a white mortised grill.
    triangle=[p(232,208,22.834),p(333,104,22.834),p(433,193,22.834)]
    loft([(x,y+.25,z) for x,y,z in triangle],triangle,I,rgb('425467'))
    for i in range(1,23):
        t=i/23
        a=interpolate(triangle[0],triangle[2],t)
        b=interpolate(triangle[0 if t<.5 else 2],triangle[1],min(t,1-t)*2)
        def trim(point):return point[0],point[1]-.046,point[2]
        beam(trim(a),trim(b),.025,L,1.19,5)
    for i in range(11):
        t=i/11
        beam(trim(interpolate(triangle[0],triangle[1],t)),trim(interpolate(triangle[2],triangle[1],t)),.026,L,1.21,5)
    for i in range(3):
        beam(triangle[i-1],triangle[i],.066,L,1.068,7)
    for u,v,r in [(330,33,.168),(318,44,.082),(342,44,.082)]:
        oval(*p(u,v,22.942),r,r,r,S,1.532)
    # The terminal collar spans both rows of caps below the finial.
    pin(p(319,51,22.743),p(340,55,22.743),.056,rgb('48536c'),8)
    pin(p(326,50,22.742),p(317,64,22.742),.067,rgb('474e63'),7)
    pin(p(334,51,22.742),p(348,65,22.742),.071,rgb('475678'),7)
    oval(*p(328,33,22.694),.138,.145,.179,S,2.973,9,7)
    for u,v,w,h in [(318,45,.119,.122),(326,43,.133,.081),(339,48,.098,.191)]:
        oval(*p(u,v,22.612),w,.109,h,I,rgb('b6d5ed'),9,6)
    for u,v in [(334,119),(329,128),(339,128),(323,134),(345,134)]:
        oval(*p(u,v,22.72),.051,.086,.054,L,1.21)

def donjon():
    # The watch gallery rests on a projecting floor, with a single run
    # of cantilevered joists under its railing.
    x,y=12.32,48.6
    rampart(x,y,14.36,13.72,2.79,8.46,1.63)
    local(x,y,-.113)
    for i,(z,w,d,h,rh) in enumerate([(8.46,10.58,9.32,3.134,2.039),(12.09,8.12,7.67,2.29,2.01),
                                     (14.66,4.16,4.93,2.588,0.),(17.236,3.879,3.95,2.286,2.741)]):
        if i<2:
            facade(0,0,z,w,d,h,max(3,int(w/1.92)))
        else:
            if i==2:local(x+.292,y+.129,-.016)
            box(0,0,z,w,d,h,L,1.519)
            for t in (0,.564,h-.409,h-.097):
                rim(0,0,z+t,w+.081,d+.091,.092,C,.893)
            for side in [-1,1]:
                for k in range(5):
                    box(side*(w*.5+.038),d*(k*.25-.5),z,.091,.123,h,C,.976)
                    box(w*(k*.25-.5),side*(d*.5+.041),z,.097,.112,h,C,1.096)
                if i==3:
                    for k in [-1.146,0,1.146]:
                        width=.972 if not k else .342
                        box(k,side*(d*.5+.074),z+.846,width,.076,.757,I,rgb('55556b'))
                        for j in range(5 if not k else 1):
                            box(k+(.195*(j-2) if not k else 0),side*(d*.5+.138),z+.816,.062,.097,.794,L,1.223)
        if i==3:
            box(0,0,z-.194,5.726,5.402,.243,C,.995)
            for step in (.06,.511,.842):
                rim(0,0,z+step,5.658,5.344,.056,I,rgb('ab7346'))
            for side in (-1,1):
                for k in range(5):
                    u=(k-2)*1.398
                    box(u,2.681*side,z,.086,.092,1.032,C,1.334)
                    box(2.815*side,u*.949,z,.09,.087,1.061,C,1.334)
                    if k in (0,4):oval(u,2.681*side,z+1.079,.093,.092,.151,S,1.26)
                for k in range(18):
                    u=(k-8.5)*.311
                    box(u,2.291*side,z-.321,.136,1.011,.156,C,1.231)
                    box(u,2.796*side,z-.32,.147,.051,.159,L,1.378)
        if rh and i!=3:
            roof(0,0,z+h,w+2.13,d+1.7,rh,False,0,True,S,1.414)
        if i==0:
            dormer(-.22,-d*.5-1.01,z+h+.406,5.96,2.861)
            for k in range(-12,13):
                for j in range(6):
                    u,v=k*.193,j*.354
                    if abs(u)+v<2.427:box(u-.22,-d*.5-1.13,z+h+.489+v,.139,.08,.269,L,1.349)
    world()
    # A complete hip roof. The eave corners rise above the central run,
    # and the four rake ends meet the same ridge on the rear and front.
    begin_group(SEC,'watchtower cap')
    west,east=p(1291,27,48.577),p(1411,21,48.577)
    left,right=p(1241,61,45.543),p(1455,51,45.101)
    far_left,far_right=(left[0]+.611,51.854,left[2]+.05),(right[0]+.611,51.469,right[2]+.017)
    for a,b,l,r,n in [(left,right,west,east,32),(right,far_right,east,east,24),
                       (far_right,far_left,east,west,32),(far_left,left,west,west,24)]:
        def cap(t,f):
            x,y,z=interpolate(interpolate(a,b,t),interpolate(l,r,t),f)
            return x,y,z-.374*sin(pi*f)-.476*(1.-(2*t-1)**6)*(1.-f)
        for i in range(n):
            t=i/n
            s=(i+1)/n
            for j in range(5):
                f,u=j/5,(j+1)/5
                pts=[cap(t,f),cap(s,f),cap(s,u),cap(t,u)]
                if pts[-1]==pts[-2]:pts.pop()
                loft([(x,y,z-.18) for x,y,z in pts],pts,S,1.203)
                beam(cap(t,f),cap(t,u),.055,S,1.712,6)
            p0,p1=cap(t,0),cap(s,0)
            beam(p0,p1,.133,S,.934,7)
            pin((p0[0],p0[1],p0[2]-.164),(p1[0],p1[1],p1[2]-.164),.037,rgb('e2d5ba'),6)
            beam(p0,(12.449,48.451,19.198),.065,C,.847,6)
        for j in range(5):
            beam(cap(0,j/5),cap(0,(j+1)/5),.119,S,.8,7)
    # The flanking crest ornaments curve inwards above the ceramic ridge.
    for u,v,s in [(1291,24,-1),(1411,20,1)]:
        a=p(u,v,48.577)
        for j in range(7):
            t=(j+1)/7
            b=p(u+s*6.2*sin(pi*t),v-15.*t,48.577-.087*t)
            beam(a,b,.099-.048*t,S,1.09,7)
            a=b
    beam(p(1289,31,48.522),p(1414,24,48.522),.117,S,.844,8)
    beam(p(1289,26,48.43),p(1414,19,48.43),.075,S,1.67,8)

def east_court():
    # A service courtyard above the east curtain. Its entrance is from
    # the inner street, leaving the front bastion continuous above the moat.
    world()
    pad=[(6.232,17.64,4.901),(36.7,18.37,4.901),(36.7,33.,4.901),(10.4,33.,4.901)]
    loft(pad,[(x,y,z+.038) for x,y,z in pad],'earth',1.21)
    for i in range(13):
        box(18.+i*1.257,25.47,4.937,1.237,1.617,.062,'paving',1.21)
    for i in range(6):
        box(33.735,26.81+i*1.144,4.934,1.76,1.13,.066,'paving',1.17)
    steps(SEC,33.735,32.271,4.937,2.41,1.103,.708)
    world()
    wall((36.52,18.42),(36.52,32.767),4.915,1.412,True)
    wall((36.52,32.767),(35.064,32.767),4.915,1.412,False)
    wall((32.38,32.767),(10.5,32.767),4.915,1.412,False)
    home(21.764,30.605,4.935,20.23,3.196,.022,1)
    home(30.391,21.621,4.934,7.627,3.52,pi,0)
    world()
    # Recessed bays and an open walkway under the southern eave.
    for i in range(12):
        x=11.746+1.769*i
        box(x,27.351,4.947,.127,.131,3.467,C,.755)
        box(x,27.351,4.938,.279,.281,.207,G,.914)
        if i%3==1:lantern(x,26.231,4.946)
        world()
    box(21.36,27.45,5.015,20.196,1.351,.138,C,1.22)
    box(21.36,27.35,8.12,20.296,.197,.192,C,.89)
    # Guard walk above the east curtain with an offset hip over its left end.
    e0,e1=p(1501,371,26.191),p(2652,346,26.664)
    c0,c1=p(1547,334,28.778),p(2507,297,29.492)
    tile_course(e0,e1,c0,c1,132,918,.057)
    for e,c,t in [(e0,c0,(10.227,29.612,8.216)),(e1,c1,(30.796,29.612,8.271))]:
        poly([e,c,t],S,1.276)
        beam(e,c,.096,S,1.298,7)
        beam(e,t,.096,C,.807,7)
    for i in range(13):
        z=8.026+.628*i/12
        beam((11.746+1.769*i,27.351,8.112),(11.746+1.769*i,26.353,z),.108,C,.976,7)
    for x,y in [(32.721,20.35),(20.678,21.84),(16.378,21.772)]:
        tree(x,y,4.941,3.691)

def build():
    world()
    stonework()
    storehouse()
    donjon()
    portal_house()
    approach()
    quay(-2.79,-.1,10.3,8.24,2.89,'earth',1.29)
    steps(SEC,-2.8,-7.24,1.2,7.86,3.12,1.69)
    world()
    keep(-30,49,2.8,8.5,2)
    # The east house and landing sit on the extension of the inner terrace.
    world()
    rampart(35.421,39.018,17.56,11.318,2.778,5.64,.29)
    home(35.664,40.619,5.641,14.213,4.903,-.011,1)
    world()
    steps(SEC,29.439,48.673,2.798,2.695,4.061,2.847,pi)
    world()
    east_court()
    return camera.lens()

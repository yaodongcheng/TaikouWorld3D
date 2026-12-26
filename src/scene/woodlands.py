"""Yashiki walls on the curving lane and the village below the cedar grove."""
from structures import *
from survey import Survey,frame,interpolate
from masonry import courses

def compound(a,b,detail=False,stone=(.552,.502,.422),h=1.31):
    # Interior on the left as the survey proceeds along the wall.
    w,angle=frame(a,b)
    local(*a,angle)
    box(w*.5,.422,1.13,w+.046,.691,h+.163,G,.538)
    top=1.29+h
    if detail:
        courses((0,.009,1.232),(w,.009,1.232),(w,.091,top),(0,.091,top),round(w/.573),4,round(181*w),stone)
    box(w*.5,.413,top,w+.069,.621,1.081,L,1.563)
    box(w*.5,.466,top+1.021,w+.083,.773,.097,C,.57)
    roof(w*.5,.473,top+1.102,w+.32,1.042,.228,False,1,detail,S,.653)
    world()

def alley():
    cam=Survey(3.44,1494.,-.012)
    world()
    # A continuous raised street and two stone banks leave the drain open.
    p=[(3.823,4.314),(2.313,8.962),(-4.753,23.868),(-12.895,42.275)]
    left=[(-2.893,3.253),(-3.737,8.114),(-5.973,15.964),(-7.364,20.438),(-11.633,30.754),(-17.531,43.)]
    for a,b in zip(left,left[1:]):compound(a,b,a[1]<26,(.393,.422,.431),1.156)
    compound((-2.,-12.64),left[0])
    for a,b in [(p[2],p[1]),(p[3],(-6.65,24.44)),((-6.65,24.44),p[2])]:
        compound(a,b,True,(.524,.423,.32),1.027)
    def patch(a,b,c,d,z,mat='earth',t=1.65):
        surface=[(x,y,z) for x,y in [a,b,c,d]]
        loft([(x,y,1.178) for x,y in [a,b,c,d]],surface,mat,t)
    for a,b in zip(p,p[1:]):
        w,v=frame(a,b)
        local(*a,v)
        box(w*.5,.692,1.219,w+.05,1.39,.042,I,rgb('789793'))
        for s in [.122,1.203]:
            n=round(w/.603)
            for i in range(n):
                box((i+.5)*w/n,s,1.167,w/n-.009,.337,.264,'fieldstone',rgb('a49d89',R(.797,1.136)))
        box(w*.5,1.556,1.194,w+.121,.445,.199,'earth',1.213)
        world()
        patch((a[0]-6.8,a[1]),(a[0]-1.406,a[1]),(b[0]-1.406,b[1]),(b[0]-6.8,b[1]),1.388)
    patch((-6.,-9.),(3.623,-9.),(2.429,4.429),(-5.426,4.429),1.387)
    a,b=p[1],(3.712,8.469)
    compound(a,b,True,(.377,.305,.268),1.027)
    local(*b,-.243)
    for s in [0,3.21]:
        box(s,0,1.199,.218,.247,3.04,C,.472)
        box(s,-.042,3.954,.312,1.514,.166,C,.518)
    for i in range(22):
        box((i+.5)*.146,0,1.264,.142,.132,2.596,I,rgb('463d38',R(.84,1.158)))
    for z in [1.312,3.782,4.014]:
        box(1.606,-.086,z,3.313,.157,.123,C,.387)
    roof(1.603,0,4.061,4.836,2.386,1.24,False,0,True,S,.779)
    for i in range(11):box(.081+i*.301,-.095,1.306,.038,.048,2.452,C,.408)
    world()
    for j in range(6):
        box(2.813+j*.491,8.209-j*.112,1.139,.496,1.864,.259,'earth',1.288)
    # Short stone foot crossing over the drain.
    local(1.945,7.642,-.005)
    for i in range(3):box(0,i*.324-.339,1.259,2.094,.317,.214,'fieldstone',rgb('afa897',R(.91,1.114)))
    world()
    compound((6.911,7.495),(22.312,6.795))
    for i in range(5):
        home(-11.611-i*2.838,5.729+i*8.47,1.2,7.821,5.516,-1.27,1)
        home(8.976-i*4.063,17.927+i*8.523,1.2,7.141,4.164,1.89,1)
    for j in range(8):home(-32.779+8.661*j,51.474,1.2,7.637,4.826,0,1)
    for j in range(34):tree(R(-4,31),R(35,48),1.21,R(2.87,7.81))
    for i in range(9):
        x=R(-58,58);y=R(82,97)
        oval(x,y,-3.,R(17.2,26.53),20.74,R(18.,23.81),'mist',(.68,.784,.78),22,12,.062)
    # Upper tree line above the gardens and a stand of narrow Japanese cedars.
    for i in range(57):
        x=R(-53.,57.);y=R(65.,78.)
        oval(x,y,.12,R(4.3,8.83),R(4.61,7.49),R(6.714,13.241),'leaves',R(1.084,1.625),12,8,.166)
    for i in range(23):
        x=R(6.449,16.812);y=R(20.58,29.79);h=R(7.689,12.46)
        beam((x,y,1.2),(x,y,h),.134,C,.613,6,.023)
        for j in range(8):
            r=1.038-j*.11
            oval(x+.104*sin(j),y+.071*cos(j),h*(.626+.05*j),r,r,r+.354,'leaves',R(.657,1.121),7,5,.294)
    for i in range(12):
        tree(R(-1.6,3.848),R(22.635,31.47),1.216,R(3.929,5.96))
    local(3.317,10.243,2.019)
    roof(1.703,.332,3.468,4.797,2.079,.821,False,0,True,'earth',.747)
    for i in range(24):box(-.586+i*.201,-.661,3.331,.072,.317,.097,C,.377)
    world()
    return cam.lens(26.)

def cedar(x,y,z,r,lean):
    top=(x+lean,y+.234,z+14.631)
    def point(t,a,k):
        return x+t*lean+k*r*cos(a),y+t*.234+k*r*sin(a),z+14.631*t
    # Fluted buttress and tapered trunk. Ridges follow growth instead of plank seams.
    n=18
    rings=[]
    for t,k in [(-.034,1.719),(.019,1.146),(.099,1.),(.32,.882),(.67,.732),(1.,.43)]:
        ring=[point(t,i*2*pi/n,k*(1.+.076*sin(i*8.138)+R(-.036,.036))) for i in range(n)]
        if rings:
            for i in range(n):
                j=(i+1)%n
                poly([rings[-1][i],rings[-1][j],ring[j],ring[i]],'bark',rgb('433d41',1.086+.223*cos(i*11.56)))
        rings.append(ring)
    for i in range(34):
        a=i*pi/17
        t=R(.007,.24)
        beam(point(t,a,1.-t*.355),point(t+.106,a+.075,.964-t*.367),.012*r,I,rgb('786b52' if i%2 else '323035'),4)
    for j in range(8):
        a=j*.784
        beam(point(.031,a,.829),point(-.009,a,2.412),r*.297,'bark',rgb('444240'),7,r*.075)
        if j%2==0:
            oval(*point(.013,a,1.237),r*.542,r*.489,r*R(.31,.683),'leaves',.45,7,4,.241)
    if 4.7<y<23 and abs(x)<6:
        for j in range(17):
            t=R(0,.135)
            a=j*2.4
            oval(*point(t,a,1.019),r*.48,r*.543,R(.131,.362),'spray',(.44,.634,.701),31,4)
        for j in range(8):
            a=j*.79
            t=R(.21,.242)+y*.0191
            tip=point(t,a,1.426)
            end=(tip[0]+1.166*cos(a),tip[1]+1.22*sin(a),tip[2]-.217)
            beam(point(t-.023,a,.633),end,.048,'bark',rgb('43423f'),6,.018)
            oval(*end,.681,.571,.317,'spray',(.541,.903,.829),29,4)
    for i in range(9):
        t=R(.839 if y>28 else .679,.987);a=i*2.416
        end=point(t,a,2.146/r)
        beam(point(t-.043,a,0),end,.057,C,.382,6,.017)
        oval(*end,1.292,1.271,.847,'leaves',.573,9,6,.273)

def grove():
    cam=Survey(6.482,1447.,-.102)
    def hill(x,y):
        flank=2.8*min(1.,max(0.,(x-6.)*.091))*max(0.,1.-abs(y-31.)*.131)
        return flank+max(1.262,4.18-.085*max(0,y-9.319)-.109*max(0,y-21.984)+.013*x+.112*sin(x*1.046+y*.314))
    def trail(y):return 1.584*cos(.223*y-.667)-.021*y-.103
    world()
    # Sloped terrain strips share vertices with the path.
    for i in range(137):
        y=-13+i*.374
        def row(y):
            x=trail(y)
            left=x-1.531+.214*cos(y*1.304)+.112*sin(y*15.36)
            right=x+1.384+.22*sin(y*2.637)+.167*sin(y*18.036)
            interval=[-.647,-.378,-.172,0.,.18,.387,.673]
            us=[-28,-12,x-4.4]+[left+i for i in interval]+[right+i for i in interval]+[x+5.,13.,28.]
            return [(u,y,hill(u,y)) for u in us]
        a=row(y);b=row(y+.374)
        for j in range(len(a)-1):
            blend=min(1.,max(0.,(min(j,len(a)-2-j)-2)/7))
            q=[a[j],a[j+1],b[j+1],b[j]]
            # Gradual changes in soil and grass at the edge of the woodland.
            light=min(1,max(0.,(y-4.77)/6.195))
            dark=interpolate(rgb('43554d'),rgb('736451'),blend)
            openland=interpolate(rgb('a1af4a'),rgb('b6986e'),blend)
            colour=interpolate(dark,openland,light*light*(3.-2*light))
            poly(q,'forestfloor',colour)
            if i in (0,136) or j in (0,len(a)-2):
                for k in range(4):
                    u,v=q[k],q[(k+1)%4]
                    if (u[0]==v[0] and abs(u[0])==28) or (u[1]==v[1] and (u[1]<-12.99 or u[1]>38.56)):
                        poly([u,v,(*v[:2],1.199),(*u[:2],1.199)],'earth',.942)
    for u,d,r,l in [(24,9.69,.334,-.04),(98.24,9.105,.395,.153),(173.7,8.724,.398,.472),(230.61,9.476,.203,.47),
                    (345.5,21.737,.473,.242),(392.65,15.961,.396,-.046),(468.3,17.626,.289,-.734),
                    (529,8.357,.532,.458),(590,33.142,.661,.421)]:
        x=cam.x(u*3,d,669)
        cedar(x,d,hill(x,d),r,l)
    for j in range(13):
        x=(-1)**j*R(7.177,17.63)
        y=R(-9.,min(18.,abs(x)*1.324))
        cedar(x,y,hill(x,y),R(.31,.49),R(-.81,.81))
    # Trees to the west of the road cast a long broken shadow over the junction.
    for x,y in [(-10.63,9.438),(-12.785,14.148),(-9.243,15.178),(-14.241,11.804)]:
        z=hill(x,y)
        cedar(x,y,z,.482,-.812)
        for j in range(7):
            angle=j*2.4
            oval(x+1.917*cos(angle),y+2.301*sin(angle),z+12.297+R(-1.81,1.782),
                 R(1.938,3.796),R(1.53,2.463),1.461,'leaves',.916,9,5,.185)
    # Staggered patches of scattered needles, moss and saplings.
    for i in range(281):
        y=R(3.917,10.571)
        x=trail(y)+(-1 if i%2 else 1)*R(1.052,4.639)
        z=hill(x,y)
        r=R(.063,.142)
        oval(x,y,z+.052,r,r*.913,r*.466,'spray',(.74,.946,.801),12,3)
        if i%5==0:oval(x+.09,y+.06,z-.018,r,r*.886,r*.741,'rice',(.697,.832,.768),8,3)
    for i in range(294):
        y=R(4.13,18.311)
        x=trail(y)+R(-1.844,1.652)
        z=hill(x,y)
        r=R(.019,.088)
        oval(x,y,z+.003,r,r*.631,.002+.135*r,'fieldstone',rgb('6d6256',R(.777,1.255)),6,3,.097)
    for i in range(116):
        y=R(5.941,23.862);x=R(-12.,12.)
        if abs(x-trail(y))<1.931:continue
        r=R(.054,.387)
        oval(x,y,hill(x,y)+.039,r,r*.798,r*R(.484,1.171),'leaves',R(.483,1.045),7,4,.233)
    for i in range(93):
        x=R(-21.,22.);y=R(31.,38.)
        if abs(x-trail(y))>2.226:oval(x,y,hill(x,y)+.48,1.11,1.791,R(.417,1.717),'leaves',R(.742,1.321),8,4,.144)
    # Steep thatched ridges alternate with lower wood-shingle houses.
    for j in range(7):
        x=-26.142+j*8.921
        y=45.877+1.443*(j%2)
        local(x,y,.034*(-1)**j)
        box(0,0,1.204,7.814,5.81,2.862,L,1.447)
        for i in range(6):
            box(i*1.559-3.89,-2.94,1.202,.126,.151,2.884,C,.517)
        for h in [1.579,3.373,3.962]:box(0,-2.94,h,7.877,.177,.156,C,.637)
        box(0,-2.971,1.2,1.361,.167,2.264,C,.779)
        if j in (2,3,4,5):
            roof(0,0,4.023,8.875,7.924,3.026,False,0,True,'earth',1.549)
            box(0,0,6.911,6.228,.517,.381,C,.662)
            for i in [-1,1]:
                beam((3.004*i,-.477,6.942),(3.004*i,.389,7.45),.094,C,.89,6)
        else:roof(0,0,4.023,9.136,7.864,1.886,False,0,True,S,1.261)
        world()
    rampart(1.,58.978,19.73,10.153,1.207,4.974,.521)
    home(1.,58.978,4.974,11.477,6.732,0,2)
    # A line of green foothills behind the village with smaller treetops
    # breaking the skyline. The path continues behind the trees.
    for j in range(39):
        x=-56+j*2.983
        y=R(71.,84.)
        h=16.364+2.047*sin(x*.098-2.011)+R(-.559,.418)
        oval(x,y,h*.396,7.361,6.631,h*.609,I,rgb('356c5d'),16,11,.027)
        for i in range(4):
            u=x+R(-2.122,2.14)
            oval(u,y-2.,h-.739,2.012,1.731,1.71,'leaves',(.67,.891,.873),9,5,.061)
            oval(u,y-2.94,h-.232,1.737,1.481,R(.863,1.317),'spray',(.672,1.181,1.024),22,4)
    for i in range(26):
        x,y=R(3.452,6.4),R(16.733,20.407)
        oval(x,y,hill(x,y)+.434,.651,.711,.639,'leaves',.757,8,4,.277)
    for i in range(21):
        x,y=R(-12,12),R(35.035,39.31)
        z=hill(x,y)
        if abs(x-trail(y))>1.721:
            oval(x,y,z+1.142,1.752,1.024,R(1.038,1.643),'leaves',.946,9,5,.183)
            oval(x,y-.748,z+1.543,1.439,1.193,.962,'spray',(.796,.941,.861),37,3)
    for x,y in [(-4.53,9.781),(-3.818,8.102),(-2.611,8.009),(3.548,7.986),(-1.848,9.923)]:
        z=hill(x,y)
        for j in range(9):
            dx,dy=R(-.429,.66),R(-.132,.381)
            oval(x+dx,y+dy,z+R(.12,.354),.243,.311,.338,'spray',(.547,.677,.721),34,5)
    return cam.lens(33.)

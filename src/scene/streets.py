"""The four shop streets. Camera marks are recorded on 640-wide survey sheets."""
from structures import *
from survey import Survey,interpolate,frame
from pedestrians import pedestrian

dark=rgb('412f31')
reed=rgb('b49a70')
framewood=rgb('57413c')
paper=rgb('d1c1ac')

def cast(cam,spots,z=Z0):
    for actor in spots:pedestrian(cam,*actor,z=z)

def shop(a,b,h=2.893,upper=True,style=0,z=1.202,gallery=False):
    w,angle=frame(a,b)
    local(a[0],a[1],angle)
    base=z+.141
    height=base+h
    colour='99816c' if gallery else ['554143','624d49','764d46','423740'][style]
    box(w/2,3.193,z,w,6.224,.242,G,.86)
    box(w/2,3.344,base,w,5.81,h,L,1.11)
    box(w/2,.347,base,w,.201,h,I,rgb(colour))
    for j in range(6):
        x=(j+.5)*w/6
        box(x,.218,base+.068,w/6-.047,.078,h-.174,I,rgb('392e33' if j not in [2,3] else '261e26'))
        box(x,.171,base+.078,w/6-.079,.067,.571,I,rgb(colour))
        for i in range(6):
            box(x+(i-2.5)*w/36,.142,base+.644,.037,.065,h-.801,I,rgb(colour,1.18))
    for j in range(7):
        box(w*j/6,.069,base,.131,.169,h+.033,I,dark)
    for k in [.09,.634,1.816,h-.085]:box(w*.5,.114,base+k,w,.174,.083,I,framewood)
    if style==1:
        for j in (0,2,4):box((j+.5)*w/6,.115,base+.135,w/6-.143,.091,h-.27,L,1.104)
    if upper:
        height-=.324 if gallery else 0.
        box(w*.5,3.134,height,w,6.06,2.283,L,1.342 if gallery else 1.052)
        for k in [.027,.25,1.621,2.209]:rim(w*.5,3.134,height+k,w+.107,6.196,.076,I,framewood)
        for i in range(3):
            x=w*(i+.5)/3
            box(x,.03,height+.46,w*.211,.182,1.002,I,rgb('322b35'))
            for j in range(9):box(x+w*.024*(j-4),-.078,height+.471,.064,.067,1.009,I,rgb(colour,1.28))
        for j in range(4):box(w*j/3,.002,height,.128,.144,2.218,I,framewood)
        roof(w/2,3.048,height+2.276,w+.222,7.687,1.526,False,1,True,S,.92)
        height+=.324 if gallery else 0.
    else:roof(w/2,3.048,height,w+.233,7.234,1.391,False,1,True,S,.979)
    e=height-.479
    count=round(w/.173)
    for j in range(count):
        x=j*w/count
        a,b=(x,-1.138,e),(x,.39,e+.531)
        poly([a,b,(b[0]+w/count,b[1],b[2]),(x+w/count,a[1],e)],S,.824)
        beam(a,b,.042,S,1.28,6)
        box(x,-1.129,e-.091,.082,.119,.064,I,reed)
    box(w*.5,-1.087,e-.142,w+.137,.131,.087,I,dark)
    world()

def sign(x,y,z,angle,col):
    local(x,y,angle)
    box(0,0,z,.051,1.81,.091,I,framewood)
    box(0,-.742,z-1.23,.528,.138,1.19,I,rgb(col))
    for h in [z-1.26,z-.064]:box(0,-.742,h,.609,.17,.067,I,dark)
    for s in [-1,1]:box(s*.244,-.742,z-1.23,.06,.166,1.206,I,dark)
    for j in range(16):
        def emblem(i):
            t=i*pi/8
            return .165*cos(t),-.833,z-.614+.221*sin(t)
        beam(emblem(j),emblem(j+1),.013,I,reed,5)
    for j in [-1,1]:
        beam((0,-.833,z-.722),(j*.077,-.833,z-.541),.016,I,reed)
    world()

def skyline():
    # Tiled roofs recede down the slope to the mountains beyond the town.
    for j in range(9):
        a=R(-.28,.28)
        for k in range(12):
            x=-15+k*4.015+R(-.641,.641)
            y=24.027+j*4.23+R(-.451,.419)
            local(x,y,a)
            h=R(1.01,2.11)
            box(0,0,1.216,3.421,3.04,h,L,1.12)
            roof(0,0,1.216+h,3.91,3.574,1.151,False,0,False,S,R(.73,1.27))
    world()

def overlook():
    cam=Survey(6.87,1458.,.076)
    world()
    slab(0,6.,46.,32.,5.02,'earth',1.41)
    for j in range(3):
        y=-2.018+j*7.417
        shop((-6.246+.131*y,y),(-6.246+.131*(y+7.417),y+7.417),2.687,j<2,0,5.019)
    skyline()
    for j in range(22):box(1.152,22+.09*j,1.195,9.749,.099,3.826-.173*j,'paving',1.084)
    # Long indigo shop cloth with the lower edge rolling out toward the street.
    for j in range(18):
        def pt(i,t):
            return -4.082+.774*t**2+.017*cos(i),8.114+i*.112,7.431-2.261*t+.061*sin(i*.73)*t
        for q in range(9):
            u,v=q/9,(q+1)/9
            poly([pt(j,u),pt(j+1,u),pt(j+1,v),pt(j,v)],I,rgb('626288',1+.136*cos(j*.69)))
    for i in range(14):
        box(-3.672,5.083+i*.483,7.322,.074,.464,.419,I,rgb('b4a580'))
    sign(-3.621,11.741,8.528,.146,'705c46')
    sign(-2.689,16.31,8.166,.092,'826551')
    cart(-2.082,12.036,5.025,-1.009)
    for x,y in [(-1.983,15.646),(4.473,18.41)]:
        box(x,y,5.019,.106,.106,2.723,C,.87)
        box(x,y,7.186,.397,.439,.632,L,1.32)
        roof(x,y,7.795,.67,.64,.274,False,0,False)
    for u in [-1,1]:
        rampart(15.448*u,20.123,7.092,16.774,1.182,5.021,.426)
    for v in [-1,1]:wall((18.844*v,-9.949),(18.844*v,17.543),5.007,.894,False)
    # Side streets are kept open to the rows of shops behind the overview.
    for j in range(3):
        shop((16.4,21.-j*7.61),(16.4,13.39-j*7.61),3.017,j==0,1,5.019)
    cast(cam,[(48,322,'965958',-.639,'lady'),(125,286,'536066',-.392,'worker'),
        (196,301,'9c885c',-.89,'pull'),(274,306,'655873',.132,'walk'),
        (300,282,'9a5c6a',.162,'lady',.836),(355,289,'83624d',2.86,'hat'),
        (374,292,'bc736c',.198,'walk',.813),(413,312,'71456d',2.918,'lady'),
        (455,292,'a69989',-.359,'worker'),(490,353,'7b8656',.254,'lady'),
        (519,361,'d6b28b',-.218,'lady'),(574,314,'9e9073',2.901,'worker'),
        (612,289,'837665',1.14,'walk')],5.019)
    return cam.lens(26.)

def willow_lane():
    cam=Survey(3.053,1434.,.061)
    world()
    # Canal is lower than both streets. Width and towpath stay constant along its bend.
    def x(y):return -6.731+.153*y
    def pt(y,side,z):return x(y)+side,y,z
    for k in range(16):
        y=k*4.87-18.1
        for l,r in [(0,28.),(-20.,-3.423)]:
            low=[pt(y,l,1.151),pt(y,r,1.151),pt(y+4.87,r,1.151),pt(y+4.87,l,1.151)]
            loft(low,[(a,b,2.151) for a,b,z in low],'earth',1.582)
        poly([pt(y,0,1.362),pt(y,-3.43,1.362),pt(y+4.87,-3.43,1.362),pt(y+4.87,0,1.362)],'pond')
        if k not in (6,11):
            for j in range(4):
                u=y+j*1.2175
                beam(pt(u,0,2.131),pt(u,0,2.988),.043,C,.63,7)
            for z in [2.229,2.989]:beam(pt(y,0,z),pt(y+4.87,0,z),.04,C,.618,7)
        else:
            span(x(y+2.5)-1.711,y+2.5,2.166,3.726,2.276,pi/2-.152,.286)
    for j in range(6):
        y=-.991+j*7.264
        shop((x(y+7.264)+10.31,y+7.264),(x(y)+10.31,y),2.921,j!=2,1,2.148)
        shop((x(y)-4.361,y),(x(y+7.264)-4.361,y+7.264),2.611,j%2==0,1,2.148)
    for y,h in [(6.217,6.28),(12.251,5.921),(17.711,5.773),(23.014,5.987),(29.172,5.417)]:
        willow(x(y)-.093,y,h)
        beam((x(y)+.268,y,2.15),(x(y)+.451,y,h*.736),.151,C,.562,6,.085)
    sign(3.896,8.516,6.484,0.,'2d394c')
    # Noren curtain under the eaves and a circular dyed crest.
    local(5.231,15.101,-1.382)
    for i in range(7):
        box(-1.623+i*.526,-.93,2.942,.496,.043,1.521,I,rgb('353e5c'))
    for j in range(28):
        def emblem(k):return -.098+.376*cos(k*pi/14),-.964,3.62+.38*sin(k*pi/14)
        beam(emblem(j),emblem(j+1),.021,I,paper,5)
    world()
    for x0,y in [(-3.364,14.941),(-2.862,22.29)]:
        box(x0,y,2.15,.061,.061,3.246,C,.57)
        box(x0+.23,y,4.235,.431,.046,1.136,I,rgb('ca737b'))
    cam=Survey(cam.eye+.95,cam.focal,cam.pitch)
    cast(cam,[(145,346,'857559',-.264,'staff'),(184,298,'c0914a',2.99,'child',.615),
              (201,296,'85838b',-.39,'child',.696),(233,290,'885456',.384,'worker'),
              (252,295,'827d56',3.01,'carry'),(275,296,'495575',-.718,'walk',.82),
              (295,266,'6f8175',2.76,'walk'),(334,275,'62544c',.223,'worker'),
              (381,277,'706052',-.11,'hat'),(422,321,'a7aa8b',3.02,'worker'),
              (474,286,'8a8261',.154,'walk'),(509,288,'50586a',-.721,'hat'),
              (557,292,'646778',-1.01,'walk')],2.15)
    return cam.lens(33)

def barrels(x,y,z,big=False):
    r=.391 if big else .234
    h=1.26 if big else .868
    beam((x,y,z),(x,y,z+h),r,C,1.18,17)
    for j in range(19):
        u=x+cos(j*2*pi/19)*r
        v=y+sin(j*2*pi/19)*r
        beam((u,v,z),(u,v,z+h),.014,C,.702,4)
    for t in [.066,.191,.786,.944]:
        beam((x,y,z+h*t),(x,y,z+h*t+.039),r+.017,I,dark,18)

def street_corner():
    cam=Survey(2.997,1462.,.061)
    world()
    slab(0,19.,44.,66.,1.209,'earth',1.603)
    # Alternating shopfront widths with an open passage to the courtyard.
    a,b=(-7.83,4.81),(-4.29,11.881)
    shop(a,b,3.084,True,0)
    shop(b,(-.17,19.82),3.059,True,3)
    shop((-.431,21.419),(1.48,27.232),2.868,False,0)
    for j in range(4):
        shop((3.29+j*6.41,25.96),(9.7+j*6.41,25.96),2.819,False,1)
        home(-11.429+j*6.71,34.31,Z0,6.32,6.35,0,1)
    sign(.09,16.322,5.815,-.063,'44323d')
    local(-3.296,14.824,1.103)
    for i in range(6):
        box((i-2.5)*.338,-1.176,2.424,.335,.051,1.238,I,rgb('953e4f'))
    for j in range(25):
        def at(k):return .277*cos(k*pi/12),-1.213,3.096+.316*sin(k*pi/12)
        beam(at(j),at(j+1),.021,I,paper)
    world()
    barrels(-3.71,12.1,Z0,True)
    barrels(-3.871,12.884,Z0)
    local(-4.273,9.162,1.208)
    for u in [-1.,1.]:
        box(u,0,Z0,.071,.361,.71,I,dark)
    box(0,0,1.88,2.382,.57,.089,C,.89)
    for k in range(5):
        for j in range([2,5,3,4,2][k]):box(-.842+k*.392,0,1.972+j*.066,.342,.396,.057,I,rgb(['b08057','bdaf74','89462d'][k%3]))
    world()
    for j in range(3):
        x,y=2.139+j*.59,10.167+j*.676
        box(x,y,1.209,.071,.093,3.196,C,.65)
    beam((2.062,10.061,4.412),(3.524,11.726,4.415),.077,C,.73,6)
    for j in range(791):
        x=R(-4.021,1.619)
        y=R(4.143,10.816)
        if x>(y-9.4)*.233:continue
        oval(x,y,1.209,.194,.189,R(.107,.337),'rice',R(.721,1.189),6,2)
    cast(cam,[(137,291,'91676d',1.391,'lady'),(274,266,'77805d',.583,'walk'),
        (314,339,'796d63',.538,'crouch',.592),(347,321,'8a979a',-.315,'carry',.785),
        (365,344,'b98645',-.319,'child',.481),(391,286,'625361',-.849,'worker'),
        (485,340,'745862',2.609,'pails'),(551,266,'73634f',-.371,'walk'),
        (620,302,'656774',-2.58,'porter')])
    return cam.lens(28)

def mountain_village():
    cam=Survey(2.941,1431.,.033)
    world()
    slab(0,8.42,41,49,1.214,'earth',1.294)
    for x,y,w,h in [(-32,68,27,18.),(2,64,25,13.),(18,69,23,17.)]:
        oval(x,y,1.,w,16,h,'leaves',1.62,19,7,.126)
    for j in range(45):
        tree(R(-18,19),R(32,44),1.202,R(3.22,6.13))
    for s in range(6):
        home(-14.6+s*6.06,33.14+R(-2,1),1.213,5.66,5.73,0,1,False)
    for i in range(4):
        home(-11.573+i*.146,12.07+7.05*i,1.211,6.781,5.83,1.432,1,False)
    # Plastered inn wall, barred window and a low gable facing the lane.
    local(1.108,20.742,-.137)
    box(0,0,1.218,4.828,5.24,4.071,L,1.244)
    for k in [-2.27,-.88,0.,.88,2.27]:
        box(k,-2.67,1.206,.116,.126,4.066,I,framewood)
    for h in [1.354,3.247,4.448,5.192]:
        box(0,-2.71,h,4.861,.088,.122,I,framewood)
    box(.267,-2.691,4.653,2.46,.157,.486,I,dark)
    box(.77,-2.696,1.258,3.24,.167,1.914,I,dark)
    for s in [-1,1]:
        a=(s*2.814,-2.896,5.193)
        b=(0,-2.896,6.523)
        poly([a,b,(0,-2.896,5.193)],L,1.331)
        poly([a,b,(0,2.996,6.523),(a[0],2.996,5.193)],S,.891)
        beam(a,b,.124,I,framewood)
    world()
    local(3.836,6.251,-1.336)
    box(0,1.883,1.205,7.923,4.207,4.392,L,.919)
    for i in range(7):box(i*1.288-3.899,-.258,1.223,.106,.116,4.364,I,framewood)
    for z in [1.223,2.229,3.824,5.613]:
        box(0,-.312,z,7.947,.136,.119,I,framewood)
    for x,z in [(1.781,2.206),(-1.98,4.18)]:
        box(x,-.334,z,2.351,.182,1.247,I,rgb('293142'))
        for j in range(13):box(x-1.1+j*.18,-.431,z,.05,.069,1.266,I,framewood)
    roof(0,1.78,5.351,8.728,6.261,1.496,False,0,True)
    world()
    shop((3.584,19.83),(4.871,11.14),2.96,False,1)
    # Deep timber canopy with a cloth fringe and a recessed bench.
    left,right=(.491,9.301),(3.044,6.643)
    width,rot=frame(left,right)
    local(left[0],left[1],rot)
    for j in range(16):
        u=j*width/16
        a,b=(u,0,3.372),(u,2.648,4.437)
        poly([a,b,(u+width/16,2.648,4.437),(u+width/16,0,3.372)],I,rgb('654d49'))
        box(u+width/32,-.023,3.042,width/16,.041,.289,I,rgb('9099a8'))
        beam(a,b,.034,I,framewood)
    for j in [0,width]:box(j,0,Z0,.087,.107,2.133,I,framewood)
    box(width*.5,0,3.287,width+.087,.141,.089,I,framewood)
    for j in range(11):
        box(.65+j*.257,.921,1.36,.256,.047,2.183,I,rgb('665275',1.021+j%3*.067))
    world()
    local(1.214,8.293,-.29)
    box(0,0,1.59,1.04,.576,.071,I,framewood)
    for x in [-.441,.441]:box(x,0,Z0,.085,.417,.432,C,.69)
    world()
    for j in range(10):
        tree(R(1.89,3.761),R(12.854,15.),1.21,R(1.547,3.137))
    barrels(3.127,6.286,1.21)
    cast(cam,[(132,362,'b47e7e',-.302,'basket'),(197,282,'9e8757',3.13,'hat'),
              (217,299,'887fa9',.287,'walk',.9),(270,289,'78905c',.42,'worker'),
              (317,348,'705f5f',2.961,'worker',.934),(394,299,'815f47',-.721,'rest',.938),
              (440,318,'788461',-.589,'worker'),(472,321,'bea661',-.727,'child',.568)])
    return cam.lens(26.)

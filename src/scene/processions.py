"""Temple route and southern embankment. Dimensions are metres, Z up."""
from structures import *
from survey import Survey,frame,interpolate
from streets import cast
from pedestrians import pedestrian
from masonry import courses

def temple_gate():
    local(-.287,44.648)
    for s in [-1,1]:
        box(s*1.749,.94,Z0,2.065,2.271,2.63,L,1.04)
        for j in range(12):
            def arch(i):
                a=(i/12)*pi*.5
                return (.725*s*cos(a),2.447+.822*sin(a))
            a,z=arch(j);b,h=arch(j+1)
            q=[(a,-.191,z),(b,-.191,h),(b,-.191,3.77),(a,-.191,3.77)]
            loft(q,[(x,2.061,z) for x,y,z in q],L,1.053)
    box(0,2.091,Z0,1.831,.103,2.14,I,rgb('312821'))
    for i in range(2):
        w=3.714-i*1.25
        facade(0,.813,3.812+.981*i,w,2.321,.962,4,True)
        roof(0,.813,4.761+.981*i,w+1.574,3.795,.698,False,0,True,S,.632)
    world()

def plaster_wall(a,b,h,stone,colour,shade):
    w,r=frame(a,b)
    local(*a,r)
    box(w*.5,.198,1.181,w+.022,.477,stone+.05,G,.641)
    courses((0,-.112,1.19),(w,-.112,1.19),(w,-.053,Z0+stone),(0,-.053,Z0+stone),round(w/.36),max(2,round(stone/.248)),int(w*71),shade)
    if h>stone:box(w*.5,.193,Z0+stone,w+.011,.469,h-stone,I,rgb(colour))
    box(w*.5,.216,Z0+h,w+.076,.573,.092,C,.554)
    roof(w*.5,.241,Z0+h+.047,w+.195,1.027,.341,False,1,True,S,.784)
    world()

def child(cam,u,v,turn,runner=False):
    y=(cam.eye-Z0)/(cam.eye-cam.z(3*v,1.))
    x=cam.x(3*u,y,3*v)
    local(x,y,turn)
    def limb(a,b,r,col,r1):beam((*a[:2],a[2]+Z0),(*b[:2],b[2]+Z0),r,I,rgb(col),8,r1)
    trousers='8a5250' if runner else '473222';jacket='e59884' if runner else 'b9744a'
    legs=[((.249,-.163,.362),(.149,-.133,.532)),((.036,.111,.043),(-.046,.036,.237))]
    if runner:legs=[((.299,-.218,.041),(.129,-.139,.26)),((-.283,.127,.029),(-.341,.038,.33))]
    for foot,knee in legs:
        limb(foot,knee,.049,'ba8666' if runner else trousers,.074)
        limb(knee,(-.091,0,.541),.079,trousers,.111)
        limb(foot,(foot[0]+.085,foot[1]-.043,foot[2]-.012),.042,'402b26',.025)
    limb((-.068,0,.517),(-.143,0,.822),.132,jacket,.115)
    limb((-.075,0,.523),(-.102,0,.566),.134,'693a32',.138)
    for hand,joint in [((-.231,-.037,.47),(-.28,.014,.683)),((.257,-.062,.827),(.122,-.058,.903))]:
        limb((-.121,0,.789),joint,.071,jacket,.047)
        limb(joint,hand,.041,'af7152',.028)
        oval(hand[0],hand[1],Z0+hand[2],.034,.031,.042,I,rgb('aa7755'))
    if runner:
        limb((-.087,0,.58),(-.138,0,.758),.142,jacket,.141)
        limb((-.13,.006,.786),(-.126,-.177,.663),.089,jacket,.071)
    oval(-.147,-.094,Z0+.934,.015,.016,.012,I,rgb('352428'))
    oval(-.08,-.087,Z0+.93,.014,.016,.013,I,rgb('352428'))
    oval(-.136,-.012,Z0+.933,.091,.093,.134,I,rgb('b4794c'),10,6)
    oval(-.156,.033,Z0+.971,.091,.091,.09,I,rgb('39252a'),10,6)
    oval(-.183,.058,Z0+1.069,.063,.062,.076,I,rgb('362425'))
    world()

def street_house(side):
    # Recessed two-storey house. The lattice screens sit behind a continuous
    # projecting tiled sill and a deep eave, supported by short outriggers.
    local(side*9.194,10.843,side*pi*.5)
    box(0,0,Z0,8.298,5.777,.227,G,.72)
    facade(0,0,Z0+.223,8.106,5.621,1.951,5,False)
    roof(0,0,3.361,8.727,7.128,.926,False,0,True,S,.781)
    facade(0,0,3.607,7.767,5.323,1.462,6,False)
    roof(0,0,5.062,9.132,7.825,1.967,False,1,True,S,.686)
    for i in range(21):
        x=(i-10)*.374
        beam((x,-2.499,4.958),(x,-3.766,5.024),.055,C,.682,6)
        beam((x,-3.811,5.046),(x,-3.926,5.113),.063,S,1.519,8)
    for i in range(6):
        x=(i-2.5)*1.277
        box(x,-2.713,3.869,1.113,.077,.866,I,rgb('333231'))
        for k in range(10):box(x+(k-4.5)*.111,-2.782,3.864,.047,.056,.88,I,rgb('82654d'))
        for z in [3.871,4.263,4.713]:box(x,-2.813,z,1.15,.047,.052,C,.761)
    world()

def temple_road():
    cam=Survey(3.119,1494.,.015)
    world()
    slab(0,16.,29.,56.,1.201,'earth',(2.146,2.143,2.011))
    temple_gate()
    gray=(.402,.378,.281)
    plaster_wall((-3.74,1.),(-3.645,19.331),1.917,1.857,'807863',gray)
    plaster_wall((-3.645,19.331),(-3.328,36.87),1.967,.528,'a3a49e',gray)
    plaster_wall((3.612,8.416),(3.706,-1.),1.859,.65,'a5a584',gray)
    plaster_wall((3.833,14.846),(3.612,8.416),1.856,.652,'ca8f50',(.597,.356,.231))
    plaster_wall((3.774,33.13),(3.833,17.187),1.827,.661,'dfb16f',(.663,.387,.251))
    local(3.817,16.016,-1.562)
    box(0,.089,Z0,2.254,.234,1.924,C,.436)
    for j in [-1,1]:box(j*1.134,.021,Z0,.189,.332,2.22,C,.596)
    roof(0,0,3.344,3.152,1.87,.817,False,1,True)
    for u in [-1.053,1.053]:
        for y in [-.173,.131]:box(u,y,1.236,.056,.057,2.061,I,rgb('c9873c'))
    world()
    for side in [-1,1]:
        street_house(side)
        for j in range(1,4):
            home(side*9.063,10.864+j*9.894,Z0,8.142,5.748,side*pi*.5,1)
            tree(side*R(4.59,5.684),18.947+j*5.752,1.21,R(2.512,4.211))
        wall((side*3.011,40.),(side*16.,40.),1.202,1.933)
        for j in range(25):
            x=side*R(4.725,6.328);y=R(5.51,23.86)
            oval(x,y,3.23,.811,.931,R(.24,.859),'spray',(.42,.821,.42),16,4)
    for j in range(7):
        oval(-32.+j*10.,75.,-3.,18.,21.,R(11.82,15.78),'leaves',1.172,14,8,.167)
    for x,y,z in [(-9,63,12.883),(2.88,69,12.86),(11.83,67,13.49)]:
        oval(x,y,1.21,10.32,11.46,z,'paint',rgb('527f6e'),24,11,.103)
    for j in range(27):
        x=R(-9.83,8.929)
        if abs(x)<2.891:continue
        y=R(42.88,45.996)
        tree(x,y,Z0,R(2.951,5.524))
    for side in [-1,1]:
        # The left tree has an open crown above the roof. Its counterpart is pollarded.
        x,y=(-4.917,14.122) if side<0 else (4.661,16.639)
        z=3.37
        beam((x-.281,y,Z0),(x,y,z),.143,C,.691,9,.082)
        for j in range(12):
            a=2.4*j
            b=(x+cos(a)*.686,y+sin(a)*.507,z+R(.274,.757))
            tip=(x+cos(a)*R(.705,1.176),y+sin(a)*1.072,z+R(1.172,2.213 if side<0 else 1.673))
            beam((x,y,z),b,.046,C,.611,7,.037)
            beam(b,tip,.037,C,.613,7,.014)
            for k in [-1,1]:
                sprig=(tip[0]+k*.45,tip[1]+k*.178,tip[2]+R(.068,.59))
                beam(interpolate(b,tip,.662),sprig,.016,C,.587,6)
                oval(*sprig,.611,.486,.524,'spray',(.436,.834,.422),15 if side<0 else 9,4)
    for j in range(4):
        for u in [287,330,362]:
            pedestrian(cam,u+R(-9.111,9.071),210.1+j*2.761,'755b44',R(-2.18,2.87),'worker',.912)
    pedestrian(cam,118,351,'5b412b',3.121,'guide',.994,outer='74503b')
    pedestrian(cam,319,254,'7c8257',-.091,'lady',.968,outer='be463a')
    cast(cam,[(435,268,'577274',-.925,'walk'),
              (302,225,'957357',2.936,'walk'),(336,235,'57414a',.387,'worker'),
              (352,237,'75523a',2.867,'porter'),(236,246,'636262',1.729,'walk')])
    pedestrian(cam,264,303,'bf525e',-.132,'tray',.933,outer='829a46')
    child(cam,385,314,-.179)
    child(cam,536,319,-2.502,True)
    return cam.lens(31.)

def vermilion_gate(x,y):
    local(x,y,.041)
    lacquer=rgb('894231')
    for i in [-3.391,-1.543,1.543,3.391]:
        for j in [-.516,.516]:
            box(i,j,Z0,.193,.225,3.587,I,lacquer)
            box(i,j,Z0,.317,.324,.337,G,1.273)
            for u in [4.181,4.463,4.647]:
                box(i,j,u,.377,.325,.096,I,rgb('b48a59'))
        for s in [-1,1]:
            beam((i,s*1.823,Z0),(i,s*.461,3.511),.068,C,.721)
    for j in [-.562,.562]:
        for h in [4.277,4.579]:
            box(0,j,h,7.886,.194,.163,I,lacquer)
        for k in range(21):box((k-10)*.358,j,4.41,.134,.248,.128,I,rgb('c28d5c'))
    roof(0,0,4.757,9.411,3.512,.996,False,1,True,S,.671)
    box(0,0,5.178,3.349,1.61,1.094,I,lacquer)
    box(0,-.842,5.411,2.772,.128,.568,I,rgb('b8934e'))
    box(0,-.923,5.501,2.619,.054,.406,I,rgb('603b37'))
    for j in range(5):
        for i in [-1,1]:box((j-2)*.462+i*.066,-.966,5.58,.039,.021,.219,I,rgb('b8954f'))
    roof(0,0,6.193,4.492,2.785,.739,False,1,True,S,.708)
    world()

def south():
    cam=Survey(2.989,1481.,-.018)
    world()
    slab(0,15.861,33.622,57.731,1.201,'earth',1.779)
    vermilion_gate(5.412,24.311)
    # Steps to the left-hand guildhall occupy a separate rotated terrace.
    local(-7.013,9.895,1.102)
    box(0,2.131,1.196,15.527,5.493,1.173,'fieldstone',rgb('928481'))
    for j in range(9):
        box(0,-.691-(8-j)*.249,Z0,3.821,.25,.131*(j+1),'fieldstone',rgb('c6baa2',R(.91,1.103)))
    for s in [-1,1]:
        u=s*1.881
        for v,z in [(-2.689,1.309),(-.721,2.364)]:
            box(u,v,z,.157,.187,1.113,C,.837)
            box(u,v,z+1.058,.207,.223,.108,I,rgb('705545'))
        for h in [.159,.457,.841]:beam((u,-2.689,1.309+h),(u,-.721,2.364+h),.076,C,.661)
        for j in range(7):box(u+s*j*.973,-.641,2.369,.136,.152,.831,C,.781)
        for h in [2.623,3.038]:box(s*4.839,-.648,h,5.958,.114,.091,C,.747)
    box(0,2.99,2.364,15.501,4.389,3.683,I,rgb('914d45'))
    for i in range(67):
        box((i-33)*.232,.752,2.383,.031,.088,3.624,C,.672)
    for j in [2.762,3.948,5.272,5.713]:
        box(0,.682,j,15.497,.134,.139,I,rgb('663d37'))
    for j in [-5.221,0.,5.221]:
        box(j,.697,2.374,1.822,.232,2.375,I,rgb('532e2b'))
    roof(0,2.944,5.947,16.571,7.347,2.011,False,1,True,'earth',.833)
    world()
    for x,y,h in [(-4.253,18.619,5.118),(-2.174,21.173,5.83),(.276,23.842,5.14),(9.57,24.773,4.776)]:
        tree(x,y,Z0,h,True)
    for i in range(4):
        home(-14.324+4.361*i,25.93,1.205,4.16,5.331,0,1)
        home(14.982+i*6.701,26.776,1.213,6.28,5.32,.02,3)
    for i in [-3,-2,-1,2,3,4]:home(5.811+8.031*i,36.881,1.209,6.98,5.31,.08,1)
    for x in (-3.24,15.16):wall((x,32.1),(x*1.112,55.311),Z0,1.6)
    for x in (4.12,8.66,12.06):
        beam((x,46.,1.21),(x,46.,6.597),.058,C,.91,6)
        for j in range(13):box(x+.796,46.+.2*sin(j*.437),2.468+j*.261,1.693,.126,.269,L,1.238)
    for x in (-18.,21.,26.):
        for j in range(4):tree(x,6.081+j*7.11,1.212,5.612,True)
    cast(cam,[(227,302,'c0a16b',.734,'worker',.891),(275,303,'845955',-.793,'walk',.943),
        (322,245,'ae7964',-.24,'lady',.721),(348,245,'8a915e',.45,'walk',.752),
        (397,293,'658467',-1.13,'basket',.931),(429,226,'c6ac7d',3.082,'worker',.914),
        (453,229,'996753',-.341,'walk',.787),(505,276,'a1a567',.443,'carry',.862),
        (538,353,'d68a72',.384,'child',.636),(585,354,'cba997',-.819,'basket',.904)])
    figure(-8.517,7.107,2.372,1,False,.41)
    figure(-5.841,13.595,2.368,5,False,-1.613)
    return cam.lens(29.)

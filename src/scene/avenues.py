"""Two gates with separate street axes, fabric awnings and painted house crests."""
from structures import *
from survey import Survey
from streets import shop,barrels,sign
from pedestrians import pedestrian

def cast(cam,actors):
    for u,v,c,yaw,pose,*options in actors:
        scale=options[0] if options else 1.
        coat=options[1] if len(options)>1 else c
        pedestrian(cam,u,v,c,yaw,pose,scale,outer=coat)

def curtain(x,y,yaw,col,width,height,roll=.87,crest=True,base=1.347):
    local(x,y,yaw)
    def point(u,t):
        return (width*u,-roll*t*t+.042*cos(32*u+t),height*(1.-t)+base+.056*cos(u*23.)*t)
    for j in range(24):
        a,b=j/24-.5,(j+1)/24-.5
        for k in range(9):
            t,v=k/9,(k+1)/9
            poly([point(a,t),point(b,t),point(b,v),point(a,v)],I,rgb(col,1.+.061*cos(j*.78)))
        beam(point(a,1),point(b,1),.024,C,1.36)
    if crest:
        for r in [.171,.135]:
            for k in range(40):
                def pt(q):
                    u,v,h=point(r*cos(q*pi/20),.514+r*sin(q*pi/20))
                    return u,v-.016,h
                beam(pt(k),pt(k+1),.016,I,rgb('e7ddd0'),6)
        for s in [-1,1]:
            a,b=point(-.102,.51),point(.106,.51)
            c=point(0,.511+.092*s)
            poly([(u,v-.028,z) for u,v,z in [a,b,c]],I,rgb('dedbc9'))
    world()

def gate(x,y,w,tall):
    local(x,y)
    brown=rgb('825445')
    h=4.289 if tall else 3.267
    for side in [-1,1]:
        for v in [0.,1.843]:
            box(w*side*.5,v,Z0,.316,.365,h,I,brown)
            box(w*side*.5,v,Z0,.423,.463,.302,G,1.27)
        box(w*side*.5,.877,Z0+h-.343,.382,3.665,.312,I,brown)
        box(w*side*.758,.85,Z0,w*.453,1.216,h*.728,L,1.015)
        roof(w*side*.758,.85,Z0+h*.732,w*.663,3.461,1.017,False,0,True,S,1.126)
    box(0,.17,Z0+h-1.086,w,.26,1.126,L,1.111)
    for v in [0.,1.841]:
        for z in [Z0+h-1.18,Z0+h-.109]:
            box(0,v,z,w+1.,.362,.224,I,brown)
    for i in range(12):box((i-5.5)*w/11,-.572,Z0+h-.117,.169,1.279,.162,C,.847)
    roof(0,.867,Z0+h,w+2.923,4.61,1.093,False,0,True,S,1.37)
    world()

def shops():
    cam=Survey(2.984,1456.,.027)
    world()
    slab(0,16.,42.,61.,1.201,'earth',1.47)
    for s in [-1,1]:
        for j in range(5):
            y=2.781+j*6.83
            a=(s*(6.772-.033*y),y);b=(s*(6.549-.033*y),y+6.83)
            shop(*((a,b) if s<0 else (b,a)),2.582,j in (1,3),1,gallery=True)
            local(s*(6.631-.033*y),y+3.419,-s*1.607)
            for k in range(13):
                box(-3.06+k*.506,-1.147,3.077,.502,.042,.471,I,rgb('be7883' if s>0 else 'c88b6c',R(.91,1.109)))
            world()
        for j in range(5):
            home(15.36*s,3.51+j*7.491,Z0,6.321,5.703,-s*pi/2,1)
    curtain(5.291,11.221,-1.619,'615e93',3.931,1.797,1.314)
    curtain(-5.338,14.097,1.629,'ad5a71',3.625,1.934,1.115,False)
    barrels(-5.773,11.162,Z0)
    # Additional pale limewashed gallery at the distant end of the market.
    for s in (-1,1):
        local(s*5.292,26.729,-s*1.608)
        box(0,0,Z0,11.219,.18,2.054,L,1.733)
        roof(0,0,3.254,11.513,1.771,.74,False,0,True,S,1.214)
        world()
    gate(0,36.824,3.316,False)
    for s in (-1,1):
        for i in range(17):tree(s*R(5.,19.),R(38,52),Z0,R(2.84,5.88))
    for x in [-8.242,8.242]:wall((x*.622,36.676),(x*2,36.676),1.204,2.278,False)
    keep(10.171,43.776,1.232,3.94,3,2.087)
    beam((10.171,43.776,9.227),(10.171,43.776,13.969),.118,I,rgb('41505c'),8,.027)
    for j in range(9):beam((10.171,43.776,10.49+j*.355),(10.171,43.776,10.57+j*.355),.245-j*.014,S,1.273,8)
    cast(cam,[(55,282,'856684',-.362,'lady'),(146,292,'586f64',.29,'worker',1.,'728574'),
        (183,252,'b06795',-.71,'walk'),(217,321,'7e874e',2.814,'worker',.925,'859253'),
        (271,304,'764959',3.064,'walk',.96,'86586c'),(324,254,'c08091',-.27,'lady'),
        (381,284,'c1b097',2.913,'staff',.873),(428,343,'9ba361',.731,'crouch',.964),
        (472,342,'cb9353',-.683,'child',.654),(569,308,'ad875c',-2.984,'walk'),
        (616,294,'916441',-.671,'walk')])
    for i in range(18):
        x=R(-4.3,4.3);y=R(22.37,32.89)
        figure(x,y,Z0,i,False,R(-2.87,3.07))
    return cam.lens(32.)

def courtyard_cat():
    # A seated cat beside the bucket. Head turns back toward the kneeling woman.
    local(-1.657,4.45,.911)
    cream=rgb('c9baa2')
    grey=rgb('706661')
    oval(.013,.021,1.393,.103,.164,.176,I,cream,17,9)
    oval(.009,-.097,1.527,.092,.091,.106,I,cream,14,8)
    oval(.018,.087,1.428,.088,.112,.143,I,grey,15,8)
    tail=[(.032,.148,1.27),(.182,.171,1.241),(.247,.086,1.226),(.23,-.035,1.233),(.192,-.107,1.252)]
    for i,(a,b) in enumerate(zip(tail,tail[1:])):beam(a,b,.026,I,grey if i%2 else cream,9)
    for k in [-1,1]:
        oval(.084*k,.07,1.321,.067,.11,.114,I,cream,12,7)
        beam((k*.052,-.121,1.417),(.047*k,-.157,1.234),.038,I,cream,12,.024)
        oval(.047*k,-.164,1.228,.044,.059,.025,I,cream,11,6)
    local(-1.581,4.371,.396)
    oval(0,0,1.63,.116,.106,.103,I,cream,18,11)
    for s in [-1,1]:
        beam((s*.066,-.006,1.686),(s*.083,.003,1.791),.053,I,grey,6,.004)
        poly([(s*.038,-.051,1.694),(s*.097,-.042,1.694),(s*.081,-.014,1.772)],I,rgb('ac7469'))
        oval(s*.047,-.101,1.641,.022,.016,.014,I,rgb('382e29'),10,5)
        oval(s*.017,-.094,1.589,.037,.031,.027,I,rgb('ebdbc5'))
        for i in range(3):
            beam((s*.031,-.122,1.593),(s*.143,-.146,1.607-i*.016),.002,I,cream)
    oval(0,-.124,1.601,.013,.011,.009,I,rgb('433432'))
    world()

def laundry():
    # Open staves, an inset floor, hoops and a carrying bar over the bucket.
    local(-1.977,4.511,.231)
    beam((0,0,Z0),(0,0,Z0+.046),.214,C,.736,23)
    for j in range(24):
        a=j*pi/12
        beam((.197*cos(a),.197*sin(a),Z0),(.235*cos(a),.235*sin(a),1.581),.029,I,rgb('956739' if j%3 else 'bd9157'),6,.032)
    for z,r in [(1.263,.238),(1.478,.264),(1.575,.265)]:
        for j in range(24):
            a=j*pi/12
            beam((r*cos(a),r*sin(a),z),(r*cos(a+pi/12),r*sin(a+pi/12),z),.014,I,rgb('3c3326' if z<1.57 else 'cbad75'),7)
    for s in [-1,1]:box(s*.243,0,1.282,.04,.059,.554,C,.683)
    box(0,0,1.776,.516,.062,.046,I,rgb('6e512e'))
    beam((.034,.128,1.31),(.129,.149,1.936),.024,C,1.221,7)
    world()
    courtyard_cat()

def fabric_shop():
    # Four separate split curtains, each bearing a lozenge and a circular
    # crest. Work in metres so each motif stays attached to the fabric.
    for j in range(4):
        local(3.395+j*.178,7.502-j*.951,-1.386)
        def face(u,v):
            return (u,-.017-.037*cos(u*8.6)-.034*v,3.114-v)
        for i in range(12):
            a=-.456+i*.076;b=a+.075
            poly([face(a,0.),face(b,0.),face(b,.969),face(a,.969)],I,rgb('497db0',1.+.063*cos(a*12.)))
        for k in range(2):
            points=[]
            for i in range(33):
                a=i*pi/16
                r=.218 if k==0 else .166/(abs(cos(a))+abs(sin(a)))
                x,y,z=face(1.533*r*cos(a),.442+r*sin(a))
                points.append((x,y-.031,z))
            for a,b in zip(points,points[1:]):beam(a,b,.011 if not k else .023,I,rgb('dae7e9'),6)
    world()

def dye_sign():
    local(1.657,8.99,-.065)
    box(.247,.032,Z0,.101,.127,4.012,C,.716)
    box(0,-.096,3.383,.565,.181,1.279,I,rgb('503b32'))
    for s in [-1,1]:
        box(.264*s,-.191,3.389,.041,.053,1.294,I,rgb('b0814c'))
        box(.197*s,-.192,3.49,.014,.027,1.087,I,rgb('98683e'))
    for z in [3.394,4.618]:
        box(0,-.156,z,.784,.269,.081,I,rgb('754327'))
        box(0,-.292,z+.058,.717,.026,.028,I,rgb('d6a158'))
    roof(0,-.061,4.687,.833,.577,.159,False,1,True,S,.926)
    box(.247,.031,5.188,.288,.329,.074,S,.881)
    for h in [3.673,3.992,4.287]:
        strokes=[(-.121,.049),(.086,.141),(.112,.084),(.013,.073),(.062,-.041),(.035,-.11),(-.059,-.058)]
        for a,b in zip(strokes,strokes[1:]):
            beam((a[0],-.221,h+a[1]),(b[0],-.221,h+b[1]),.015,I,rgb('cc9136'),6)
    world()

def archway():
    cam=Survey(2.943,1458.,-.019)
    world()
    slab(0,13.52,41.,57.,1.203,'earth',(2.151,2.168,2.263))
    gate(-7.133,28.852,3.944,True)
    local(-7.133,28.852)
    for s in [-1,1]:
        for j in range(4):
            box(s*(1.912-.06*j),-.217,3.787+j*.102,.254+j*.082,.159,.087,I,rgb('7d5334'))
        for j in range(7):
            box(s*3.627,-.236,1.295+.388*j,1.776,.123,.075,I,rgb('976448'))
    for j in range(26):box(-3.031+j*.241,-1.349,5.179,.103,.366,.159,I,rgb('c2986a'))
    world()
    local(.365,26.41,pi*.5)
    box(0,0,Z0,6.233,4.321,4.013,L,1.262)
    for h in [1.371,3.362,5.144]:rim(0,0,h,6.286,4.411,.092,I,rgb('6f533a'))
    for side in [-1,1]:
        for u in [-3.126,.465,3.126]:box(u,2.152*side,Z0,.116,.139,4.031,C,.637)
    roof(0,0,5.216,6.852,4.941,1.013,False,1,True,S,.693)
    world()
    for j in range(3):
        box(.379,23.263,1.241+j*1.774,4.412,.16,.074,C,.854)
    for x in [-1.719,-.141,2.339]:
        box(x,23.289,1.218,.087,.138,3.686,C,.738)
    for j in range(6):
        y=.23+j*6.741
        a=(5.084-.187*y,y);b=(3.824-.187*y,y+6.741)
        shop(b,a,2.564,j in (0,1,2),0,gallery=True)
        if j<=2:
            local(*b,-1.386)
            # Deep slatted upper windows, lower continuous beam and rows of eave tiles.
            for h in [3.992,4.748,4.979]:box(3.397,-.227,h,6.837,.162,.092,I,rgb('976b49'))
            box(3.409,-.18,4.052,6.871,.113,.806,I,rgb('3a3033'))
            for i in range(57):
                box(i*.121,-.269,4.077,.032,.046,.758,I,rgb('b88954'))
            for i in range(48):
                beam((.139*i,-1.219,3.412),(.139*i,-.116,3.824),.064,S,1.243,8)
            for i in range(23):
                box(i*.291,-.24,4.881,.149,.62,.102,C,.964)
            world()
        if j<4:
            local(4.451-.187*y,y+3.598,-1.386)
            for k in range(14):
                box(-3.122+k*.478,-1.226,3.014,.465,.042,.291,I,rgb('c97b88' if j<2 else '9b79aa'))
            world()
    box(-5.976,5.672,1.206,6.318,2.24,3.651,L,1.053)
    shop((-3.623,6.819),(-5.929,11.821),3.269,True,0)
    for j in range(4):
        y=11.81+j*6.461
        shop((-6.03-j*1.683,y),(-7.713-j*1.683,y+6.461),2.89,False,0)
    fabric_shop()
    curtain(1.873,11.918,-1.472,'b665ad',3.348,1.862,.692,False)
    curtain(-2.499,5.935,2.087,'434481',1.643,2.252,.242,False,1.527)
    local(-2.451,4.562,.15)
    box(-1.389,.169,1.201,2.743,.511,3.679,L,.981)
    for h in [1.238,3.54,3.779,4.619]:
        box(-1.363,-.083,h,2.832,.171,.061,C,.687)
    for u in [0.,-1.201,-2.635]:box(u,-.065,1.203,.136,.176,3.682,C,.621)
    box(-.026,.813,1.201,.054,1.652,2.736,I,rgb('291e1b'))
    for j in range(9):box(.03,.062+.161*j,1.219,.079,.041,2.619,C,.733)
    for h in [1.228,1.677,2.018,3.849]:box(.069,.791,h,.071,1.653,.063,C,.718)
    box(.044,.816,1.251,.061,1.418,.673,C,.626)
    for u in [-.169,.21]:box(u,.919,3.817,.143,1.911,.142,I,rgb('7b6044'))
    roof(-2.717,.93,4.918,5.891,3.541,.947,False,1,True,S,.971)
    for k in range(22):
        y=-.711+.174*k
        beam((-.141,y,4.571),(.268,y,3.958),.083,S,1.471,8)
    box(.262,1.063,3.883,.162,3.881,.136,I,rgb('695042'))
    world()
    dye_sign()
    laundry()
    for j in range(5):
        pedestrian(cam,166+j*17.572,211.482+3.831*cos(j*5.45),'776864',j*.57,'worker',.844)
    cart(-1.389,18.428,1.213,.777)
    cargo(-2.787,16.383,Z0,3)
    cast(cam,[(144,308,'c38672',.93,'vendor',1.015,'914e58'),(190,288,'6f9183',.089,'straps'),
        (213,398,'ac6c78',-1.607,'crouch',.91,'b06a84'),(254,284,'be9c7e',2.667,'worker'),
        (301,251,'745a43',-2.162,'worker',.976,'55746c'),(324,252,'80916f',.595,'walk'),
        (365,253,'806454',-.624,'worker'),(385,248,'a6775e',-.921,'worker'),
        (441,314,'67567a',3.079,'walk',.927,'bcab7d'),(514,283,'374755',-.191,'sweep',.731,'7d9b59'),
        (589,352,'b89256',-.064,'bolts',.991,'d4ad79')])
    return cam.lens(27.)

"""Bamboo dwellings on tidal islands."""
from structures import *
from pedestrians import pedestrian
from survey import Survey

def longhouse(x,y,angle,w,d=4.95,stairs=True):
    """Raised woven walls, separate verandah and reed bundles on a pitched roof."""
    local(x,y,angle)
    v=-d*.5
    second=abs(x+.81)<.01
    floor=4.264 if second else 3.34
    opening=1.71 if second else 0
    eave=floor+((3.282 if x<-4 else 3.169) if stairs else 3.706)
    straw=(1.231,1.014,.636) if stairs else (.572,.512,.396)
    recess=0 if stairs else 2.743
    if stairs:
        box(0,v-.954,Z0,w-.11,.061,floor-Z0-.166,I,rgb('3a2914'))
    for u in [-w*.48,-w*.23,0,w*.23,w*.48]:
        for t in ([v-1.13,v,-v] if stairs else [-.23,-v]):
            beam((u,t,Z0),(u,t,eave if t==v else floor),.094,C,.64,8)
            if t<0:
                beam((u,t,Z0+.2),(u+(-1.42 if u>0 else 1.42),t,floor-.18),.056,I,rgb("543314"))
    # Storage bays below the occupied floor, set back behind the braces.
    for s in [-1,1]:
        box(0,s*d*.49+(recess*.39 if s<0 else 0),Z0,w,.08,floor-Z0-.17,I,rgb("40391d" if stairs else "261e16"))
        box(s*w*.486,recess*.195,Z0,.08,d-recess*.39,floor-Z0-.17,I,rgb("3d361b"))
    box(0,recess/2,floor-.19,w,d-recess,.19,C,.93)
    if stairs:
        for j in range(10):box(0,v-j*.145,floor-.10,w+.2,.139,.1,C,1.22)
    else:
        box(w*.379,v*.742,floor-.182,w*.281,d*.863,.182,C,.692)
        beam((w*.259,v-1.041,Z0),(w*.259,v-1.167,eave-.584),.069,C,.465,8)
    for j in [-1,1]:
        depth=d if stairs or j>0 else d-recess
        shift=(d-depth)/2
        box(j*w*.5,shift,floor,.13,depth,eave-floor,I,(1.262,1.,.691) if stairs else rgb('59676a'))
        poly([(j*w*.5,v+2*shift,eave),(j*w*.5,-v,eave),(j*w*.5,0,eave+1.9)],I,straw)
        for u in range(16):
            b=v+2*shift+depth*(u+.5)/16
            box(j*(w*.5+.083),b,floor,.024,.023,eave-floor,C,.671)
        for k in [0,1.834,2.722]:box(j*(w*.5+.083),shift,floor+k,.091,depth,.067,C,.461)
        # Long thatch, with an irregular cut edge and visible ridge lashing.
        for i in range(9):
            def under(u,t):return (u,j*(d*.5+.942)*t,eave+1.912-t*2.11)
            q=w*.5+.493
            poly([under(-q,i/9),under(q,i/9),under(q,(i+1)/9),under(-q,(i+1)/9)],I,rgb('c7954b'))
        for k in range(174):
            a=(w+1.14)*(k/174-.5)
            t=R(.883,1.176)
            beam((a,0,eave+1.93),(a,j*(d*.5+R(.962,1.074)),eave-R(.149,.232)),.067,I,tuple(c*t for c in straw),6,.076)
        if stairs and j<0:
            # Overlapping straw tips and the dark, recessed underside of each eave.
            from random import Random
            bundles=Random(137)
            box(0,v-.887,eave-.288,w+.484,.131,.094,I,rgb('604527'))
            for k in range(344):
                a=(w+1.14)*(k/344-.5)
                t=bundles.uniform(.82,1.192)
                beam((a,v-.842,eave+.028),(a+.052,v-1.059,eave-bundles.uniform(.212,.366)),.028,I,tuple(c*t for c in straw),4,.008)
        for k in [.227,.549,.809]:
            box(0,j*(d*.5+1.01)*k,eave+2.029-k*2.07,w+1.28,.042,.056,C,.82)
        for u in ((-w*.5,w*.5) if stairs else []):
            beam((u,v-1.379,floor),(u,v-1.379,eave-.15),.06,C,.8)
    if not stairs:
        # Woven return rail on the gable wall.
        for h in (.02,.963):box(w*.5+.091,-.719,floor+h,.099,d+1.463,.082,I,rgb('281f17'))
        box(w*.5+.113,-.719,floor+.064,.075,d+1.383,.913,I,rgb('382825'))
        for i in range(49):
            b=v-1.335+i*.146
            box(w*.5+.163,b,floor+.074,.034,.032,.856,C,.339)
            for k in range(13):
                box(w*.5+.181,b+(k%2)*.018,floor+.106+.063*k,.041,.071,.028,C,.721 if k%2 else .501)
        for i in range(7):box(w*.5+.203,v-1.391+1.174*i,floor,.069,.044,1.,I,rgb('22161a'))
    for j in range(8):
        u=(j-3.5)*w/8
        for t in [v+recess,-v]:
            mat=rgb('372717') if (j in [3,4] if x<-4 else j==4) and t<0 else (1.474,1.257,.928) if stairs else rgb('714e33')
            box(u,t,floor,w/8,.119,eave-floor,I,mat)
            box(u+w/16,t,floor,.058,.196,eave-floor,C,.66)
            for k in range(9):
                box(u+(k-4)*w/74,t+(-.067 if t<0 else .067),floor,.005,.01,eave-floor,C,1.09)
    for k in [.06,1.43,2.46]:box(0,v+recess-.069,floor+k,w,.115,.081,C,.84)
    for side in ([-1,1] if stairs else []):
        span=w*.5-.74-side*opening
        # Panels are framed individually and step up from the stair opening
        # to a taller corner post. Fascia boards overlap the deck edge.
        count=max(2,round(span/.939))
        def height(u):
            if x<-4:return .823+.038*u
            if second:return .937-.043*u
            return .944
        for j in range(count):
            a=opening+side*(.74+span*j/count)
            b=a+side*span/count
            l,r=height(a),height(b)
            y0=v-1.352
            base=floor-.124 if x<-4 else floor-.102
            q=[(a,y0,base),(b,y0,base),(b,y0,floor+r),(a,y0,floor+l)]
            loft(q,[(u,t+.065,z) for u,t,z in q],I,(1.036,.795,.286) if x<-4 else (1.317,1.008,.688))
            for (u,d) in [(a,l),(b,r)]:box(u,y0,base,.067,.097,d+floor-base+.069,C,.414)
            beam((a,y0,floor+l),(b,y0,floor+r),.052,I,rgb('4e311b'),7)
            beam((a,y0,base),(b,y0,base),.049,I,rgb('573e21'),7)
            for k in range(5):
                u=a+(b-a)*(.16+.167*k)
                for row in range(8):
                    h=(height(u)+floor-base)*(.097+.115*row)
                    box(u+row%2*.031,y0-.007,base+h,.079,.016,.034,C,.925)
        beam((opening+.705*side,v-(2.942 if second else 2.136),Z0),(opening+.705*side,v-1.33,floor),.117,C,.891)
        beam((opening+.661*side,v-(2.978 if second else 2.166),Z0),(opening+.661*side,v-1.358,floor),.062,C,1.531)
        beam((opening+.741*side,v-(2.899 if second else 2.094),Z0),(opening+.741*side,v-1.276,floor),.066,C,.653)
    if not stairs:
        # The open veranda turns the corner. The storage wall is inside the house.
        box(.386*w,v-1.273,floor+.045,w*.261,.082,.943,I,rgb('281e19'))
        for k in range(6):
            u=w*(k/20+.262)
            box(u,v-1.228,floor,.087,.138,1.004,C,.372)
        for t in [.046,.963]:
            box(w*.384,v-1.265,floor+t,w*.261,.186,.086,I,rgb('2d201a'))
        beam((.374*w-.681,v-1.371,Z0),(.374*w+.712,v-1.371,floor-.067),.063,C,.39,7)
        # Deep porch carrying the projecting gable, with woven infill and cross bracing.
        box(w*.5,v-.85,floor-.13,.26,1.81,.19,C,.57)
        beam((w*.5,v-1.392,Z0),(w*.5,v-1.392,eave-.327),.067,C,.55,6)
        beam((w*.5,v-1.301,Z0+.1),(w*.5,v,floor),.078,C,.49,6)
        beam((w*.5,v-1.301,floor),(w*.5,v,Z0+.21),.078,C,.49,6)
        poly([(w*.5+.49,v-1.744,eave-.531),(-w*.5-.49,v-1.744,eave-.531),(-w*.5-.49,0,eave+1.96),(w*.5+.49,0,eave+1.96)],'earth',1.14)
        for i in range(80):
            u=(i/79-.5)*(w+.96)
            beam((u,0,eave+1.989),(u,v-1.758,eave-R(.508,.642)),.071,I,rgb('825e36',R(.771,1.177)),5)
        for u in [w*.262]:
            box(u,v-.67,floor+.05,.113,1.35,.93,C,.45)
            for h in [0,.924]:box(u,v-.67,floor+h,.192,1.45,.113,C,.32)
            for k in range(9):box(u+.062,v-k*.159,floor,.052,.048,.981,C,1.19)
    if stairs:
        n=12 if second else 8
        run=1.618 if second else .777
        for j in range(n):
            center=v-1.317-run*(1-(j+.5)/n)
            z=Z0+(floor-Z0)*(j+1)/n
            box(opening,center,z-.087,1.421,.169,.085,C,1.283)
            box(opening,center-.082,z-.041,1.429,.038,.047,C,1.577)
    world()

def island():
    # The near gable ends crop the street. The eastern terrace faces the court.
    cam=Survey(3.88,1349.333,.05)
    slab(0,15.284,51.854,56.67,Z0+.009,'earth',(2.34,1.782,.435),low=Z0-.072)
    longhouse(-7.773,12.756,1.134,10.64)
    longhouse(-.81,22.861,.913,11.891)
    longhouse(7.511,32.41,.84,11.6)
    longhouse(7.165,12.291,-1.613,6.358,5.72,False)
    longhouse(17.84,22.08,-1.99,10.86)
    longhouse(21.72,33.21,-1.89,10.4)
    district(-4,53,3,8,Z0,0,3)
    for x,y,h in [(-1.927,12.625,8.66),(-3.165,16.962,11.507),(-5.307,16.052,12.322),(14.615,23,17.31),(5.514,34,19.92),(11.61,15,11.3),(12,26,10.4)]:
        local(x,y,-.08)
        if x<0:
            for i in range(24):
                def trunk(k):return (k*k*(.00286 if x>-2.4 else -.001019),0,Z0+k*h/24)
                beam(trunk(i),trunk(i+1),.183-.003*i,C,.8+.23*(i%2),8,.169-.003*i)
            tree(trunk(24)[0],0,Z0+h-.09,4.74,True)
        else:tree(0,0,Z0,h,True)
        world()
    for g in range(4):
        tree(-14+g*2.1,29+g*1.71,Z0,12.05+g*.157)
    # Short hedges flank the woodpile and the shaded side of the lane.
    for j in range(218):
        if j<112:x,y=R(1.384,4.91),R(7.401,9.011)
        else:x,y=R(-2.926,.444),R(13.312,18.844)
        oval(x,y,1.201,.141,.177,.172,'rice',R(.812,1.588),7,3)
    # Closed door under the first palm.
    local(-7.773,12.756,1.134)
    box(4.333,-2.601,3.34,1.902,.084,3.112,I,rgb('34291b'))
    for u in [3.398,4.552,5.217]:
        box(u,-2.682,3.34,.063,.11,3.19,C,.519)
    world()
    for i in range(41):
        x,y=R(1.022,3.866),R(9.227,10.521)
        oval(x,y,1.221,.164,.211,.251,'rice',1.511,9,3)
    for i in range(36):
        x=R(2.647,5.121);y=R(8.14,13.341)
        oval(x,y,1.247,.165,.161,.245,'rice',1.182,6,2)
    for j in range(308):
        x=R(-5.01,3.1); y=R(4.5,21)
        if -3.121<x<.387:continue
        for j in range(11):
            u=x+.018*y+R(-.36,.36)
            beam((u,y,1.192),(u+R(-.16,.16),y+.041,1.21+R(.04,.22)),.019,'grass',R(.81,1.82),3,.001)
    # Along the porch, measure distances from the stairhead in the local frame.
    for off,c,a in [(-1.866,'467069',.457),(-.916,'99865a',.591),(-.071,'525642',.625)]:
        x=-7.773+off*cos(1.134)+3.541*sin(1.134)
        y=12.756+off*sin(1.134)-3.584*cos(1.134)
        v=(cam.eye-3.34)/y
        foot=(540+cam.focal*(v+cam.pitch)/(1.-v*cam.pitch))/3
        u=(960+x/cam.x(961,y,foot*3))/3
        pedestrian(cam,u,foot,c,a,'walk',1.079,3.34)
    pedestrian(cam,164,305,'bb7255',.51,'crouch',1.015,1.602)
    pedestrian(cam,182,321,'93be73',-1.581,'child',.683)
    pedestrian(cam,202,318,'488081',1.574,'child',.627)
    pedestrian(cam,229,322,'e76d61',2.871,'headload',.72)
    pedestrian(cam,338,271,'98774e',-.124,'pails',1.07)
    # Locate the carrier on the upper tread, independent of the vanishing point.
    a=.913
    run=-2.475-1.317-1.618*(1-10.5/12)
    x=-.81+1.71*cos(a)-run*sin(a)
    y=22.861+1.71*sin(a)+run*cos(a)
    z=Z0+(4.264-Z0)*11/12
    u=(z-cam.eye)/y
    v=540-cam.focal*(u-cam.pitch)/(1+u*cam.pitch)
    pedestrian(cam,(960+x/cam.x(961,y,v))/3,v/3,'36868a',pi+a,'tray',1.077,z)
    for u,v,c,a in [(393,314,'ed8c45',.271),(423,299,'b83473',-.682)]:
        x,y=pedestrian(cam,u,v,c,a,'tray' if u==393 else 'headload',1.044)
        beam((x,y,3.086),(x,y,3.331),.186,I,rgb('a37338'),19,.277)
        for i in range(5):
            z=3.109+i*.052
            beam((x,y,z),(x,y,z+.016),.203+.019*i,I,rgb('573218'),21)
        for i in range(16):
            t=i*pi*.125
            beam((x+.179*cos(t),y+.179*sin(t),3.086),(x+.283*cos(t),y+.283*sin(t),3.326),.009,I,rgb('edd69e'),5)
        for i in range(17):oval(x+R(-.19,.19),y+R(-.19,.19),3.333,.089,.072,.096,'leaves',1.117,6,4)
    for i in range(4):
        a,b=-6.02+i*.429,-5.594+i*.429
        beam((a,9.846,Z0+.321),(b,9.846,Z0+.321),.355,I,rgb('bca451'),12)
        for j in range(16):
            t=pi*j/8
            beam((a,9.846+.338*cos(t),Z0+.321+.331*sin(t)),(b,9.846+.338*cos(t),Z0+.321+.331*sin(t)),.017,I,rgb('90733d'),4)
        beam((a,9.846,Z0+.321),(a+.047,9.846,Z0+.321),.363,I,rgb('493a15'),16)
    for u,v in [(3.633,9.41),(4.11,9.677),(-5.97,9.404),(4.727,9.124)]:
        oval(u,v,1.49,.224,.219,.317,I,rgb('8b5632'),17,9)
        for z0,z1,r,t,col in [(1.715,1.834,.157,.092,'874620'),(1.834,1.886,.096,.105,'a66831'),(1.886,1.927,.133,.134,'7c4b28'),(1.927,1.941,.129,.14,'c89b52'),(1.941,1.945,.101,.101,'291813')]:
            beam((u,v,z0),(u,v,z1),r,I,rgb(col),17,t)
        for i in range(22):
            x=u+R(-.617,.584);y=v+R(-.502,.381)
            oval(x,y,1.212,.137,.149,.207,'rice',R(.875,1.652),6,3)
    for j in range(7):
        tree(R(-2,10),R(35,39),Z0,R(6,11))
    for j in range(42):
        a=j*.382
        x=-9.591+R(-5.816,3.492)
        y=26.112+R(-2.916,5.112)
        oval(x,y,12.116+1.241*sin(a),1.223,1.333,1.466,'spray',(.322,.761,.412),39,4)
    return cam.lens(27.)

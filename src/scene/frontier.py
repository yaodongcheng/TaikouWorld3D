"""Frontier climbs, woven palisades and work yards."""
from structures import *
from survey import Survey, interpolate
from seawall import armour
from coastroad import rock

def weave(a,b,h,spacing):
    n=round(math.dist(a,b)/spacing)
    for i in range(n+1):
        x,y,z=interpolate(a,b,i/n)
        lean=R(-.05,.064)
        tip=(x+lean,y,z+h+R(-.07,.13))
        beam((x,y,z-.11),tip,.057,C,R(.52,.94),7)
        beam(tip,(x+lean,y,tip[2]+.23),.058,C,1.25,7,.007)
        for j in range(3):
            t=z+h*(.165+j*.329)
            if i%3==0:
                beam((x,y,t-.036),(x,y,t+.037),.074,I,rgb('705139'),8)
    for j in range(3):
        x,y,z=a;u,v,q=b
        t=h*(.165+j*.329)
        beam((x,y,z+t),(u,v,q+t),.052,C,.69,8)

def brush(x,y,z,w,n):
    for i in range(n):
        a=x+R(-w,w);b=y+R(-.27,.27)
        col=rgb('74782d',R(.77,1.37))
        for j in range(4):
            poly([(a-.018,b,z),(a+.021,b,z),(a+R(-.097,.097),b+R(-.136,.136),z+R(.056,.197))],I,col)

def passroad():
    cam=Survey(4.01,1432.,-.042)
    world()
    # The shoulder flattens where the guards stand, with a stone-lined drop to the ditch.
    rows=[(-3.01,-5,1.62,5.39),(-3.67,7.09,1.864,4.87),(-4.79,14.21,2.91,4.84),
          (-5.43,22,3.228,4.19),(-6.52,32,3.48,4.32),(-5.16,39.,4.29,5.89)]
    for a,b in zip(rows,rows[1:]):
        for j in range(16):
            def nodes(t):
                x,y,z,w=interpolate(a,b,t)
                l=x-w/2;r=x+w/2
                v=R(-.09,.1)
                return [(l-2.8,y,z+6.5),(l-1.8+v,y,z+3.89),(l+v,y,z+.16),(x,y,z+.08),
                        (r+v,y,z),(r+.32+v,y,z-.38),(r+1.28+v,y,1.22),(1.97,y,1.23),
                        (4.21+v,y,2.04),(14.6,y,1.21)]
            A=nodes(j/16) if j==0 else B
            B=nodes((j+1)/16)
            for k,m in enumerate([G,G,'earth','earth','grass',G,'earth','earth','grass']):
                poly([A[k],B[k],B[k+1],A[k+1]],m,[.6,.51,.93,1.02,.62,.46,.61,.72,1.11][k])
            for k in [2,4]:
                x,y,z=A[k]
                brush(x,y,z,.32,5)
                if j%3==0:rock(x,y,z-.163,.34,.231,.57)
    rampart(-17.,19,15.46,60,1.18,8.54,.31)
    for j in range(95):
        y=R(6.14,26.34)
        x=-8.61-R(0.,1.1)
        rock(x,y,3.52,R(1.11,1.69),R(1.97,4.32),.64)
        oval(x,y,6.33,.97,1.13,1.46,'leaves',.74,9,6,.34)
    wall((-9.26,-5),(-9.26,26),8.54,1.93)
    district(-18,21,6,8,8.54,pi/2,1)
    weave((4.331,3.6,2.284),(-2.71,32.26,.846),1.978,.953)
    # Freight basket secured with three ropes around the porter's shoulders.
    figure(-4.28,7.43,1.982,4,False,3.04)
    local(-4.179,7.014,.181)
    for i in range(5):
        box(0,0,3.12+.144*i,.868,.55,.14,C,1.46)
        box(0,-.283,3.136+.144*i,.887,.053,.038,C,.64)
    for u in [-.266,.03,.29]:
        box(u,-.3,3.10,.043,.05,.788,C,.51)
        box(u,0,3.87,.044,.64,.03,C,.51)
    world()
    rampart(-11.5,51.49,10.28,15.31,1.14,9.51,1.79)
    keep(-11.83,50.,9.49,6.42,3,2.32,False,.25)
    rampart(1.86,46.17,12.28,13.69,1.01,8.39,2.91)
    keep(2.24,45.19,8.39,6.77,2,2.92,True)
    rampart(10.,51.14,8.64,12.76,1.,8.29,2.82)
    watch(10.21,50.76,8.29,4.08)
    for s in [-1,1]:figure(-5.12+s*.715,21.57,3.29,1,True,3.14)
    return cam.lens(34)

def hillside_fence(cam):
    # The heavy outer rail follows the notch in the trail, then turns inland.
    # Tie the three horizontal rails on the valley side of each slanted stake.
    sections=[]
    stakes=[(-143,3.22,1.641), (50,4.26,1.115),(95,5.88,.954),
            (78,6.49,.923),(110,7.19,.732),(122,7.93,.554),
            (133,8.93,.449),(144,9.99,.302),(155,11.34,.19)]
    for j in range(19):
        y=12.36+j*1.16
        stakes.append((320+470*(-4.071+.154*(y-12.36))/y,y,.145-.021*(y-12.36)))
    for i,(u,y,top) in enumerate(stakes):
        crown=cam.x(3*u,y)
        width=.074 if i<=1 else .069 if i==2 else .039
        x=crown+(.294 if i<=2 else R(-.104,.091))
        point=(crown,y,6.95+top+R(-.044,.052))
        root=(x,y,4.986)
        if i==1:point,root=cam.point(148,94,y),cam.point(256,1139,y)
        if i==2:point,root=cam.point(283,245,y),cam.point(355,990,y)
        short=interpolate(point,root,.105)
        tint=rgb('623e35' if i<3 else '553b34',R(.87,1.091))
        beam(root,short,width*1.066,I,tint,10,width)
        beam(short,point,width,I,rgb('c9ab92'),8,.004)
        if i<=2:
            for k in range(13):
                t=pi*k/12
                def split_at(u):
                    a,b,c=interpolate(root,short,u)
                    r=width*(1.056-.056*u)
                    return a+r*cos(t),b-r*sin(t),c
                beam(split_at(.04+.031*(k%3)),split_at(.963+.007*(k%4)),.002,I,rgb('644433' if k%3 else '472d2a'),4)
        row=[]
        for j,f in enumerate([.214,.567,.829]):
            a,b,c=interpolate(point,root,f)
            if i<=2:
                # Each rail seats against the post at a separate mortise.
                mark=[[-41,854,1664],[381,661,921],[418,626,778]][i][j]
                c=cam.z(mark,y)
                a,b,_=interpolate(point,root,(c-point[2])/(root[2]-point[2]))
            a+=width*.773
            for m in range(4):
                k=.12*(m-1.5)
                beam((a-width*.7,b,c+width*k),(a-width*.7,b,c+width*(k+.119)),width*1.29,I,rgb('3b2823'),10)
            row.append((a,b,c))
        sections.append(row)
    for i,(a,b) in enumerate(zip(sections,sections[1:])):
        for j,(p,q) in enumerate(zip(a,b)):
            if i==2:continue
            r=([.079,.078,.083] if i==0 else [.059,.063,.068])[j] if i<3 else .039
            if i==0:
                # Set the rail slope from the measured centreline at the left verge.
                # Intersection with the viewing ray may lie behind the nearest
                # stake. Extend the timber in the direction of the fourth post.
                x0=cam.x(0,1.,[238,731,1269][j])
                dist=(q[0]-q[1]*x0)/((q[0]-p[0])-x0*(q[1]-p[1]))
                depth=q[1]+dist*(p[1]-q[1])
                c=cam.z([238,731,1269][j],depth)
                p=(p[0],p[1],q[2]+(c-q[2])/dist)
            beam(interpolate(p,q,-.04),interpolate(p,q,1.374 if i==1 else 1.025),r,I,rgb('594034'),10)
            if i<=1:
                for k in [-1,1]:
                    def split(v):return v[0]+r*k*.684,v[1],v[2]+r*.691
                    beam(split(p),split(q),.009,I,rgb('bb9163'),4)
                for u in [p,q]:
                    for m in range(-2,3):
                        a0,b0,c0=u
                        beam((a0,b0+.016*m,c0),(a0,b0+.016*m+.012,c0),r*1.134,I,rgb('38232b' if m%2 else '563c36'),11)
    # Brace from the low outer rail to the inner post of the turn.
    beam(sections[2][1],sections[3][2],.052,C,.684,9)

def lookout(x,y,z):
    local(x,y,.664)
    col=rgb('493937')
    for s in [-1,1]:
        poly([(u,s*1.501,h+z) for u,h in [(-1.63,8.091),(0,9.228),(1.63,8.091)]],C,.872)
        for u in [-1.239,1.239]:
            beam((u,s*1.38,z+8.078),(u,s*1.38,z+8.324),.089,C,.76,7)
    # Open lookout with two crossing flights rising inside the timber frame.
    for a in [-1.239,0,1.239]:
        for b in [-1.38,1.38]:
            beam((a,b,z),(a,b,z+8.09+(1-abs(a)/1.239)*.861),.091,I,col,7)
    for j in range(15):
        h=z+.55*j+.121
        for a in [-1,1]:
            box(0,a*1.382,h,2.927,.163,.101,I,col)
            box(a*1.24,0,h,.135,3.163,.101,I,col)
    for j in range(3):
        k=(-1)**j
        h=z+j*1.781
        for m in range(11):
            box(k*(-.926+.182*m),.511*k,h+.162*m,.238,1.039,.085,C,.741)
        for s in [-1,1]:beam((-1.069*k,.529*k+.521*s,h-.129),(1.069*k,.529*k+.521*s,h+1.699),.083,C,.73)
        box(1.048*k,0,h+1.648,.487,2.739,.143,C,.698)
    box(0,0,z+5.413,2.481,2.784,.111,C,.731)
    for side in [-1,1]:
        q=[(u,v,h+z) for u,v,h in [(-1.63*side,-1.753,8.091),(0,-1.753,9.228),(0,1.753,9.228),(-1.63*side,1.753,8.091)]]
        loft(q,[(u,v,h+.08) for u,v,h in q],I,rgb('98614d'))
        for j in range(15):
            v=-1.7+j*.24
            beam((0,v,z+9.298),(-1.63*side,v,z+8.151),.022,C,.615,6)
    world()

def stockade():
    from pedestrians import pedestrian
    cam=Survey(6.95,1411.,-.045)
    world()
    # A continuous earthwork rises from the lower village behind the camera.
    # West bank drops into a wooded valley. East bank carries a fenced yard.
    deck=5.2
    sections=[(-13,-4.5,5.37,1.217),(-4,-3.05,4.58,deck),(4,-2.54,3.899,deck),
              (6.2,-3.24,4.471,deck),(12,-4.55,3.064,deck),(18,-3.994,2.47,deck),
              (26,-2.28,1.45,deck),(34,-1.36,2.37,deck),(42,-.71,3.25,deck)]
    for a,b in zip(sections,sections[1:]):
        for i in range(7):
            def cross(t):
                y,l,r,z=interpolate(a,b,t)
                return [(l-2.58,y,.88),(l-.341,y,z-.636),(l,y,z),(r,y,z),
                        (r+1.63,y,z+1.865),(r+2.337,y,z+2.687),(18,y,z+2.687),(19,y,.88)]
            A,B=cross(i/7),cross((i+1)/7)
            for j,mat in enumerate([G,'earth','earth',G,'grass','grass',G]):
                poly([A[j],A[j+1],B[j+1],B[j]],mat,[.61,.891,1.319,.814,1.074,1.161,.817][j])
            for k in [2,3,5]:
                x,y,z=A[k]
                rock(x,y,z-.091 if k!=5 else z-.376,R(.131,.374) if k!=5 else .641,.287 if k!=5 else .614,.714)
                brush(x,y,z,.347,18)
            x,y,z=A[3]
            for j in range(3):
                u=R(.089,.86)
                rock(x+u*1.617,y,z+2.287*u,.569,R(.552,1.186),.797)
            x,y,z=A[5]
            oval(x-.461,y,z-.094,.978,.865,.761,'leaves',(.604,.659,.284),10,6,.418)
            oval(x-.714,y,z-.067,.881,.918,.571,'spray',(.686,.721,.366),57,4)
    # Front and rear end faces of the graded path.
    for y,l,r,z in (sections[0],sections[-1]):
        poly([(l-2.58,y,.88),(l,y,z),(r,y,z),(r+2.337,y,z+2.687),(18,y,z+2.687),(19,y,.88)],G,.641)
    for i in range(92):
        y=R(3.71,12.021)
        x=-2.544-.249*(y-4.)
        rock(x+R(-.178,.147),y,deck-.03,R(.121,.363),R(.144,.411),.653)
    hillside_fence(cam)
    weave((5.62,3.18,7.889),(4.02,26.14,7.889),1.632,.694)
    for y in [22.76,29.04]:
        home(12.91,y,7.901,6.42,4.53,-pi/2,0)
    for j in range(17):tree(12.51,6.+j*1.612,7.89,R(3.54,6.89))
    # The tower is on the projecting bastion at the end of the turn.
    rampart(.83,47.,19.36,14.611,1.19,8.72,3.08)
    # A dogleg at the head of the stair keeps the approach behind a parapet.
    box(2.442,39.09,5.175,5.538,2.029,3.533,G,.873)
    box(2.442,39.095,8.664,5.604,2.1,.082,'paving',1.065)
    wall((-8.862,40.414),(3.146,40.414),8.718,.736)
    wall((5.194,40.414),(10.563,40.414),8.718,.736)
    wall((1.898,38.214),(5.187,38.214),8.732,.724)
    wall((5.187,38.214),(5.187,40.414),8.731,.724)
    for x in [3.146,5.194]:
        box(x,40.417,8.715,.193,.671,1.338,C,.928)
        box(x,40.417,10.046,.297,.794,.126,S,1.)
    home(.019,45.091,8.72,6.656,5.214,.112,0)
    lookout(-7.528,41.25,8.727)
    steps(SEC,.842,33.341,deck,1.922,4.814,3.52,0)
    world()
    for j in range(37):
        x=R(-35,-10);y=R(18,56)
        oval(x,y,1.22,5.916,6.014,R(5.15,7.591),'paint',(.093,.301,.223),12,6,.271)
    for j in range(27):
        x=R(-6.12,9.42)
        tree(x,52.923,8.719,R(2.72,5.212))
    # Intermediate crowns break the horizon above the valley.
    for j in range(28):
        x=-24+.43*j
        y=34.+.41*j
        oval(x,y,7.467+.61*sin(j*.43),2.14,2.691,1.363,'spray',(.148,.419,.352),23,4)
    # Stone chips and clumps collect along the wheel tracks and around the woodpile.
    for j in range(483):
        y=R(3.749,15.4)
        side=-1 if j%2==1 else 1
        x=side*R(1.863,3.01)
        if side<0 and y<7:x=max(x,-2.22)
        r=R(.021,.102)
        if j%3:rock(x,y,deck+.003,r,r*.561,R(.473,.851))
        else:brush(x,y,deck-.056,.122,8)
    for j in range(343):
        x=R(-1.44,1.44);y=R(3.806,22.)
        oval(x,y,deck+.006,R(.02,.108),R(.026,.071),.012,I,rgb('956f47' if j%2 else 'bd955f',R(.795,1.107)),6,3,.334)
    for u,v,back in [(169,245,True),(235,211,True),(339,261,True)]:
        d=(cam.eye-deck)/(cam.eye-cam.z(3*v,1.))
        x=cam.x(u*3,d,v*3)
        armour(x,d,deck,back)
        if back:
            local(x,d,pi-.395)
            for k in range(9):
                h=deck+1.017+k*.047
                beam((0,0,h),(0,0,h+.032),.208+.004*k,I,rgb('41323b' if k%2 else '62515a'),14)
            for k in [-1,1]:
                beam((.17*k,.115,deck+1.42),(.065*k,.213,deck+1.028),.015,I,rgb('b5a489'),6)
                for j in range(8):
                    h=deck+.556+j*.045
                    beam((.11*k,0,h),(.11*k,0,h+.043),.142,I,rgb('4a3542' if j%2 else '312331'),12,.131)
            world()
        if u!=339:
            beam((x-.218,d-.059,deck),(x-.49,d+.207,deck+2.451),.022,I,rgb('5b372b'),9)
            beam((x-.49,d+.207,deck+2.451),(x-.556,d+.28,deck+2.817),.049,I,rgb('b4b1a3'),6,.002)
    pedestrian(cam,372,256,'554141',-.33,'walk',.954,deck,'829455')
    # Splayed log ends beneath four mats. The lower two mats meet the ground.
    local(3.079,6.669,-.504)
    for j in range(8):
        for k in range(6-j//3):
            a,b=(k if j%2==0 else k+.5),j*.139
            beam((-1.765+j*.033+R(-.128,.166),a*.163,deck+.086+b),(1.941,a*.163,deck+.086+b),.09,C,R(.473,.828),9)
    for u,f,g in [(-1.374,0,2),(-.214,0,2),(-1.41,2,5),(-.391,2,5)]:
        for j in range(30):
            x=u+j*.033
            pts=[(x-.121,-.516,deck+.043),(x-.051,-.377,deck+.272),(x,-.021,deck+.441),
                 (x+.116,-.177,deck+.674),(x+.247,-.117,deck+1.133),(x+.37,.782,deck+1.121)]
            for a,b in zip(pts[f:g],pts[f+1:g+1]):
                beam(a,b,.021,C,R(1.13,1.976),5)
    world()
    for y,x in [(8.501,2.62),(10.431,2.358),(14.723,1.277),(19.658,1.321)]:
        for k in range(7):
            dy=.127*k
            beam((x,y+dy,deck),(x+.59,y+dy,deck+2.116),.088,C,R(.51,.927),7)
        for dy in [.041,.69]:
            beam((x+.466,y+dy,deck+1.693),(x+.859,y+dy,deck),.059,I,rgb('422329'),7)
        for h in [.431,1.597]:
            beam((x+.279*h-.072,y-.061,deck+h),(x+.279*h-.072,y+.812,deck+h),.037,I,rgb('452735'),7)
    return cam.lens(42)

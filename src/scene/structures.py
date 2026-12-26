"""Shared Z-up construction kit for the TOWN plates. Z=0 is the water surface."""
from architecture import *
from details import lantern, fence, portal, steps, standard
from hero import rgb

Z0=1.2
I='paint'
SEC='12'
def world():
    start(SEC,'world')
def local(x,y,angle=0):
    start(SEC,'local',x,y,angle)

def slab(x,y,w,d,z=Z0,m='earth',t=1.34,low=-2):
    box(x,y,low,w,d,z-low,m,t)
def quay(x,y,w,d,z=Z0,m='earth',t=1.4):
    slab(x,y,w,d,z-.055,G,.86)
    slab(x,y,w+.07,d+.07,z,m,t,z-.063)
    rim(x,y,z-.02,w,d,.074,'paving',1.1)
def strand(a,b,z=Z0,step=.81,rock=.5):
    n=max(2,int(math.dist(a,b)/step))
    for i in range(n+1):
        x,y=[s+(e-s)*i/n for s,e in zip(a,b)]
        k=R(.7,1.38)*rock
        oval(x+R(-.14,.14),y+R(-.14,.14),z-.44*k,k,k*.86,k*.88,G,R(.49,1.12),7,4,.27)
def tree(x,y,z,h,palm=False):
    top=(x+h*.064,y,h+z)
    beam((x,y,z),top,h*(.027 if palm else .047),C,.58,7,h*.017)
    if palm:
        for j in range(14):
            a=j*2.4;run=h*R(.29,.48);fall=R(-.16,.054)
            def frond(k,u):
                w=h*.05*sin(k*pi)*u
                return (top[0]+cos(a)*run*k-sin(a)*w,y+sin(a)*run*k+cos(a)*w,z+h*(1+fall*k+.094*sin(k*pi)-abs(u)*.02))
            for i in range(5):
                for side in [-1,1]:
                    poly([frond(i/5,0),frond(i/5,side),frond((i+1)/5,side),frond((i+1)/5,0)],'leaves',1.14+.25*side)
        return
    for j in range(6):
        a=j*2.4;f=.47+.099*j; r=h*(.206-.012*j)
        xx=x+cos(a)*r*1.25; yy=y+sin(a)*r*1.25
        beam((x,y,z+h*(f-.23)),(xx,yy,z+h*f),h*.024,C,.52,5,h*.009)
        for k in range(3):
            oval(xx+R(-.56,.56)*r,yy+R(-.6,.6)*r,z+h*f+k*.26*r,r*.83,r*.78,r*.52,'leaves',R(.78,1.54),7,4,.32)
def surround(n,coast=False):
    world()
    oval(0,55,0,675,675,625,'mist',1,64,36)
    if coast: poly(rect(0,30,0,578,580),'pond')
    for j in range(58):
        a=2*pi*j/58; r=R(155,217);h=R(18,47)
        if coast and sin(a)>.32: h*=.48
        if n==4 and sin(a)>.49:h*=.21
        if n in (17,18,21,22,23,24) and sin(a)>.34:
            # Distant islands and lower passes beyond the coastal plain.
            h*=.42 if n in (17,18) else .21 if n==21 or n==22 and cos(a)<-.243 or n==24 and cos(a)>.23 else .578
        if n in (11,35) and sin(a)>.27:h*=.241
        if n==31 and sin(a)>.53:h*=.46
        if n==5 and sin(a)>.49:h*=.38
        if n in (32,34) and sin(a)>.45:h*=.207
        if n==33 and sin(a)>.42 and cos(a)<-.059:h*=.091
        oval(r*cos(a),34+sin(a)*r,-6,R(27,56),R(29,50),h,'mist',(.51,.71,.76),11,6,.2)
    if not coast:
        slab(0,22,288,265,Z0-.21,'grass')
        for i in range(80):
            a=i*2.4;r=R(68,99)
            tree(r*cos(a),30+r*sin(a),Z0-.21,R(5,12))

def stake(a,b,z,h=2.4,sharp=True):
    length=math.dist(a,b)
    n=math.ceil(length/(.38 if sharp else 1.1))
    for i in range(n+1):
        x,y=[s+(e-s)*i/n for s,e in zip(a,b)]
        k=z+h+R(-.07,.08)
        beam((x,y,z),(x,y,k),.172 if sharp else .065,C,R(.44,.96),6)
        beam((x,y,k),(x,y,k+.32),.172 if sharp else .065,C,1.38,6,.008)
    for u in [.3,.82]:edge(a,b,z+h*u,.09,C,.55)
def watch(x,y,z,h=9):
    local(x,y)
    for u in (-1,1):
        for v in (-1,1):
            box(u*1.36,v*1.36,z,.21,.21,h,C,.63)
        for a in range(3):
            b=z+h*a/3
            for side in (-1,1):
                beam((side*1.36,u*1.36,b),(-side*1.36,u*1.36,b+h/3),.102,C,.72)
                beam((u*1.36,side*1.36,b),(u*1.36,-side*1.36,b+h/3),.102,C,.72)
    for k in range(4):rim(0,0,z+h*k/3,2.8,2.8,.145,C,.76)
    box(0,0,z+h,3.8,3.8,.25,C,.75)
    for u in (-1,1):
        for v in (-1,1):box(u*1.55,v*1.55,z+h,.16,.16,2,C,.48)
    for k in [.4,.88]:rim(0,0,z+h+k,3.2,3.2,.09,C,.9)
    roof(0,0,z+h+1.94,4.93,4.93,1.42,False,1,True)
    world()
def keep(x,y,z,width,levels=3,h=2.9,dark=False,angle=0):
    local(x,y,angle)
    for j in range(levels):
        w=width*.824**j;d=w*.79
        facade(0,0,z,w,d,h,max(3,round(w/1.74)),dark)
        if j==levels-1:balcony(0,0,z+.15,w+1.21,d+1.21)
        top=z+h; rh=w*(.246 if j==levels-1 else .149)
        roof(0,0,top,w+2.22,d+2.21,rh,False,1,True)
        if j<levels-1 and w>6:
            for s in [-1,1]:
                dormer(s*w*.23,-d*.5-.84,top+.08,w*.22,1.16)
        z=top+rh*.37
    world()
def citadel(x,y,z,w,levels=3,dark=False,angle=0):
    rampart(x,y,w+2,w*.79+2,-.9,z,min(3.8,z*.34))
    keep(x,y,z,w,levels,2.86,dark,angle)
def home(x,y,z,w=7,d=6,angle=0,style=0,upper=False,accent=0):
    local(x,y,angle)
    hut=style==3
    wood=style in (0,3,4)
    mat='earth' if hut else S
    base=z+(.98 if hut else .22)
    if hut:
        for u in (-1,1):
            for v in (-1,1):
                box(u*w*.45,v*d*.45,z,.17,.17,1.35,C,.7)
                beam((u*w*.45,v*d*.45,z),(-u*w*.45,v*d*.45,z+1.01),.081,C,.7)
    box(0,0,base-.22,w+.3,d+.38,.25,C if hut else G,.84)
    h=2.94 if style!=2 else 3.82
    facade(0,0,base,w,d,h,max(3,int(w/1.95)),wood)
    e=base+h
    if upper:
        roof(0,0,e,w+1.35,d+1.54,1.24,False,0,False)
        facade(0,0,e+.41,w*.88,d*.87,2.21,5,style==4)
        e+=2.62
    roof(0,0,e,w+1.48,d+1.7,min(w*.29,d*.42),False,1,True,mat,1.32 if hut else 1)
    if hut:
        for j in range(2):
            for i in range(26):
                xx=(i-12.5)*w/26
                box(xx,(1 if j else -1)*d*.5,base,.045,.144,h,C,.59)
                box(xx,(1 if j else -1)*(d*.5+.56),e-.17,.069,.14,.19,'earth',1.37)
    box(0,-d*.5-.084,base,1.79,.138,2.43,C,.39)
    for j in range(9):box((j-4)*.19,-d*.5-.171,base,.025,.028,2.41,C,.82)
    for j in range(3 if not hut else 6):
        box(0,-d*.5-.96+j*.15,z,2.05,.22,(j+1)*(base-z)/ (6 if hut else 3)+.012,'paving' if not hut else C)
    if style in (0,4):
        for i in range(18):
            u=(i-8.5)*(w/19)
            if abs(u)>1.01:
                box(u,-d*.5-.072,base,.044,.046,2.58,C,.47)
        for i in range(4):
            box(0,-d*.5-.11,base+.29+i*.135,w-.42,.058,.033,C,1.19)
        color=['28496a','783c46','b06438','436460','a49170','504270'][accent%6]
        y0=-d*.5
        for j in [-1,1]:
            box(j*(w*.5-.34),y0-1.2,z,.129,.129,2.84,C,.65)
            oval(j*(w*.5-.47),y0-.76,z+2.18,.212,.212,.344,I,rgb('c9502d'),9,6)
            for k in [1.87,2.46]:beam((j*(w*.5-.47),y0-.76,z+k),(j*(w*.5-.47),y0-.76,z+k+.069),.12,C,.33,8)
        loft(rect(0,y0-.71,z+2.7,w+.24,1.42),rect(0,y0-.71,z+2.84,w+.24,1.42),S)
        for j in range(6):
            u=(j-2.5)*w/6.82
            box(u,y0-.61,z+1.94,w/7.08,.048,.81,I,rgb(color))
            if j%2:oval(u,y0-.65,z+2.39,.122,.022,.122,B,.89)
    elif style==2:
        for j in range(7):
            box((j-3)*w*.155,-d*.5-.64,z,.26,.28,4.1,C,.81)
        box(0,-d*.5-.83,z+.26,w+1,2,.22,C,1.31)
        dormer(0,-d*.5-1.45,e+.07,w*.36,2.08)
    world()
def gate(x,y,z,asian=False):
    if not asian:portal(SEC,x,y,z,5.2);world();return
    local(x,y)
    for s in (-1,1):
        for v in (-1,1):
            box(3*s,v,z,.47,.47,5.43,I,rgb('99372a'))
            box(3*s,v,z,.82,.82,.58,'paving')
    for k in [3.65,4.15,5.1]:box(0,0,z+k,8.92,2.5,.27,I,rgb('a54026'))
    roof(0,0,z+5.33,10.63,4.8,1.78,False,1,True,'earth',1.28)
    roof(0,0,z+6.39,7.13,3,1.58,False,1,True,S)
    world()

def span(x,y,z,length,width=4,angle=0,rise=.45,rope=False,stone=False,rails=True):
    local(x,y,angle)
    n=int(length/(.6 if stone else .34))+1
    def pt(t,u,k=0):return (u,(t-.5)*length,z+4*t*(1-t)*rise+k)
    for i in range(n):
        t=i/n;v=(i+1)/n
        def deck(k):return [pt(t,-width/2,k),pt(t,width/2,k),pt(v,width/2,k),pt(v,-width/2,k)]
        loft(deck(-.3 if stone else -.128),deck(0),'paving' if stone else C,R(.88,1.26))
    for s in (-1,1):
        u=s*(width*.5-.1)
        if not rope and not stone:
            for i in range(1,6):
                a,b,c=pt(i/6,u,-.15)
                beam((a,b,-1.8),(a,b,c),.24 if not stone else .65,G if stone else C,.68,8)
        if stone:
            for i in range(24):
                t=i/24;v=(i+1)/24
                def arch(f,k):
                    f2=(f*3)%1
                    return pt(f,u,k-4*rise*f*(1-f)-1.5+(1.63+rise*4*f*(1-f))*(1-(2*f2-1)**2)**.5)
                poly([pt(t,u,-.22),pt(v,u,-.22),arch(v,-.85),arch(t,-.85)],G,.75)
                beam(arch(t,-.85),arch(v,-.85),.116,'paving',1.21)
            for j in range(4):
                a,b,c=pt(j/3,u);box(a,b,-1.56,1.1,.8,c+1.3,G,.97)
        if not rails:continue
        count=max(1,int(length/1.65))
        for i in range(count+1):
            t=i/count
            beam(pt(t,u),pt(t,u,1.06),.124 if not rope else .052,C,.66,6)
            if i in (0,count) and not rope:oval(*pt(t,u,1.1),.15,.15,.21,I,rgb('425a53'))
        for k in ([.09,.51,1] if not rope else [.35,1.02]):
            path([pt(i/24,u,k) for i in range(25)],.067 if not rope else .031,C,.91,5)
    world()
def boat(x,y,scale=1,angle=0,sails=True):
    local(x,y,angle)
    s=scale
    def point(t,u,k):
        return (s*t*4.2,s*u*(1.21-.85*abs(t)**3),s*(k+.67*t*t))
    for i in range(16):
        t=i/8-1;v=t+.125
        for j in [-1,1]:
            for k in range(5):
                def p(t,k):return point(t,j*(.56+.114*k),-.52+.294*k)
                poly([p(t,k),p(t,k+1),p(v,k+1),p(v,k)],C,.7+.12*(k%2))
            beam(point(t,j,.95),point(v,j,.95),.061*s,C,1.32)
        poly([point(t,-1,.61),point(t,1,.61),point(v,1,.61),point(v,-1,.61)],C,1.08)
    for j in [-1,1]:
        poly([point(j,-1,.95),point(j,1,.95),point(j,.56,-.58),point(j,-.56,-.58)],C,.81)
    if sails:
        box(-1.77*s,0,s*.65,2.82*s,2*s,1.24*s,C,.92)
        roof(-1.77*s,0,1.86*s,3.67*s,2.79*s,.52*s,False,0,False)
        beam((s*.61,0,.64*s),(s*.61,0,7.58*s),.12*s,C,.72,7,.058*s)
        for j in [-1,1]:
            beam((s*.61,0,7.38*s),point(j,0,1.26),s*.021,C,.38)
        for k in range(9):
            def sail(u,v):return (s*(.61+u*1.76+.4*sin(v*pi)),s*(u*.58+.74*sin(v*pi)),s*(2.36+4.46*v))
            poly([sail(-1,k/9),sail(1,k/9),sail(1,(k+1)/9),sail(-1,(k+1)/9)],B,(.94,.87,.7))
            beam(sail(-1,k/9),sail(1,k/9),.024*s,C,.91)
    else:
        for j in range(-2,3):box(j*s,0,s*.78,.29*s,2.09*s,.085*s,C,.9)
    world()

def figure(x,y,z=Z0,k=0,guard=False,angle=0):
    local(x,y,angle)
    color=rgb(('394451' if guard else ['4c6366','955951','95855b','57547a','7f8671','ba7955','476681','c3a784'][k%8]))
    skin=rgb('dbad85');hair=rgb('292832')
    for s in [-1,1]:
        beam((s*.092,0,z+.81),(s*.125,s*.135,z+.087),.099,I,hair,6)
        oval(s*.125,s*.135-.044,z+.083,.08,.154,.068,I,hair,6,4)
    # Hems flare away from the lead leg. Sleeve turns at elbow, independent of yaw.
    pose=(k+round(abs(x*2+y)))%4
    hem=.24 if guard or k%3==0 else .11
    beam((0,.023,z+hem),(0,0,z+.99),.25,I,color,11,.163)
    beam((0,0,z+.91),(0,0,z+1.36),.174,I,color,11,.225)
    beam((0,0,z+1.31),(0,0,z+1.46),.231,I,color,9,.115)
    beam((0,0,z+1.41),(0,0,z+1.53),.086,I,skin,8)
    beam((0,0,z+.86),(0,0,z+1.04),.191,I,rgb('574336') if k%2 else rgb('c5a360'),11)
    for s in (-1,1):
        beam((0,-.215,z+1.18),(s*.108,-.14,z+1.43),.021,I,rgb('d7caae'))
        bent=not guard and (pose==2 or pose==3 and s==1)
        reach=not guard and pose==1 and s==-1
        hand=(s*(.07 if bent else .29),-.32 if bent else -.446 if reach else -.15,z+(1.11 if bent else 1.28 if reach else .89))
        elbow=(s*.271,-.116 if bent or reach else .016,z+1.095)
        beam((s*.171,0,z+1.338),elbow,.112,I,color,7,.129)
        wrist=tuple(.82*e+.18*u for e,u in zip(hand,elbow))
        beam(elbow,wrist,.128,I,color,8,.139)
        beam(wrist,hand,.063,I,skin,6,.04)
        oval(*hand,.049,.067,.073,I,skin,6,4)
        beam(wrist,tuple(.89*t+.11*v for t,v in zip(wrist,hand)),.14,I,rgb('c3b695'),8,.139)
        if bent:beam(elbow,(wrist[0],wrist[1],z+.79),.119,I,color,7,.084)
    oval(0,0,z+1.57,.134,.131,.171,I,skin,9,6)
    oval(0,.028,z+1.68,.155,.149,.117,I,hair,9,5)
    oval(0,.076,z+1.81,.06,.07,.087,I,hair)
    # Overlapping lapels, sash, sleeve borders and an angled sword sheath.
    for s in [-1,1]:
        oval(s*.052,-.121,z+1.598,.018,.009,.012,I,hair,6,4)
        beam((s*.025,-.129,z+1.623),(s*.081,-.105,z+1.63),.008,I,hair,5)
        oval(s*.128,0,z+1.57,.025,.025,.046,I,skin,6,4)
        beam((s*.126,s*.135-.055,z+.032),(s*.126,s*.135+.06,z+.032),.067,I,rgb('715534'),6)
    oval(0,-.13,z+1.561,.018,.023,.032,I,skin,6,4)
    beam((-.032,-.127,z+1.51),(.032,-.127,z+1.51),.008,I,rgb('8b5443'))
    beam((-.1,-.17,z+1.44),(.115,-.189,z+.989),.028,I,rgb('cbbb9c'),5)
    beam((0,0,z+.96),(0,0,z+1.017),.218,I,rgb('876449'),9)
    for u in range(9):
        a=u*pi*2/9
        beam((.246*sin(a),.246*cos(a)+.023,z+hem),(.187*sin(a),.187*cos(a),z+.84),.012,I,tuple(q*.69 for q in color),4)
    if guard:
        for side in (-1,1):
            for layer in range(4):
                box(side*(.226+.021*layer),0,z+1.29-layer*.067,.136,.33,.059,I,rgb('374155' if layer%2 else '596274'))
        for belt in [.87,.966,1.06,1.16]:
            beam((0,0,z+belt),(0,0,z+belt+.047),.207,I,rgb('252f3d'),12)
    if guard or k%3==0:
        beam((.217,-.4,z+1.11),(.226,.7,z+.57),.038,I,hair,7)
        beam((.219,-.22,z+1.07),(.219,-.264,z+.99),.076,I,rgb('be9554'),8)
    if guard or k%5==3:
        beam((0,0,z+1.68),(0,0,z+1.92),.36,I,hair if guard else rgb('cca46d'),12,.048)
    if guard:
        beam((.29,-.15,z),(.29,-.15,z+2.69),.025,C,.52)
        beam((.29,-.15,z+2.67),(.29,-.15,z+3.04),.044,G,1.15,5,.001)
    world()
def people(x,y,w,d,n,z=Z0):
    spots=[]
    for j in range(n):
        for _ in range(30):
            p=(x+R(-w,w)/2,y+R(-d,d)/2)
            if all(math.dist(p,q)>.96 for q in spots):break
        spots.append(p)
        figure(*p,z,j,False,R(-2.5,2.5))
def cargo(x,y,z=Z0,n=5):
    for i in range(n):
        u=x+i%3*.71;v=y+i//3*.74
        if i%3==0:
            box(u,v,z,.73,.72,.65,C,.89)
            for k in [.04,.61]:rim(u,v,z+k,.74,.73,.042,C,.53)
        else:
            beam((u,v,z),(u,v,z+.83),.338,C,R(.91,1.36),12)
            for a in [.11,.22,.71]:beam((u,v,z+a),(u,v,z+a+.04),.352,C,.46,12)
def cart(x,y,z=Z0,angle=-.48):
    local(x,y,angle)
    box(0,0,z+.58,1.35,2,.13,C)
    for j in [-1,1]:
        a=j*.81
        beam((a,0,z+.61),(a,-3.3,z+.11),.07,C,.61)
        for k in range(16):
            def wheel(i):return (a,.6*cos(i*pi/8),z+.63+.6*sin(i*pi/8))
            beam(wheel(k),wheel(k+1),.058,C,.62)
            beam(wheel(k),(a,0,z+.63),.023,C,.84)
    for i in range(3):beam((0,1-i*.66,z+1),(0,.42-i*.66,z+1),.36,'earth',1.56,10)
    world()
def district(x,y,n=7,step=9,z=Z0,angle=0,style=1):
    for j in range(n):
        u=(j-(n-1)*.5)*step
        home(x+u*cos(angle),y+u*sin(angle),z,step-1.32,5.9,angle,style,j%3==0,j)
def distant_blocks():
    # Close the reverse side of the walkable district beyond the reference camera.
    district(0,-21,7,9,Z0,-pi,0)
    for j in (-1,1):
        district(44*j,15,5,10,Z0,j*pi/2)
        for y in range(-17,49,8):tree(35*j+R(-1,1),y,Z0,R(4,9))
def lintel(x,y,z,width,h):
    local(x,y)
    for s in [-1,1]:
        for v in [-.5,.5]:
            beam((s*width*.5,v,z),(s*width*.5,v,z+h),.236,C,.84,8)
            box(s*width*.5,v,z,.56,.56,.24,G,1.25)
        box(s*width*.5,0,z+h-.47,.55,2.01,.21,C,.8)
        box(s*width*.5,0,z+h-.14,.65,1.89,.14,L,.75)
    box(0,0,z+h,width+1,1.71,.22,C,.92)
    roof(0,0,z+h+.22,width+2.62,3.03,1.22,False,.84,True)
    world()

def track(nodes):
    """Continuous sloped dirt lanes. Cross sections are x,y,elevation,width."""
    for (x,y,z,w),(a,b,c,d) in zip(nodes,nodes[1:]):
        for side in [-1,1]:
            u=x+side*w*.5
            v=a+side*d*.5
            poly([(x,y,z+.07),(u,y,z),(v,b,c),(a,b,c+.07)],'earth',1.35)
            poly([(u,y,z),(v,b,c),(v+side*1.91,b,Z0),(u+side*1.91,y,Z0)],'grass',1.14)

def willow(x,y,h):
    # Twisted limbs and hanging sprays of narrow leaves, rooted along canal edge.
    z=Z0
    path([(x,y,z),(x+.16,y,z+h*.32),(x-.28,y+.31,z+h*.71),(x+.61,y,z+h*.84)],.105,C,.69,7)
    for b in range(11):
        a=b*2.4
        k=R(.19,.38)*h
        u,v=x+k*cos(a),y+k*sin(a)
        top=z+h*R(.68,1)
        beam((x-.2,y+.21,z+h*.64),(u,v,top-.16),.065,C,.69,5,.022)
        for j in range(9):
            p,q=u+R(-.46,.46),v+R(-.46,.46)
            length=R(.94,3.77)
            shade=R(.71,1.84)
            for i in range(6):
                def tip(t):return (p+t*.52+.118*sin(t*6+a),q+.22*t,top-length*t)
                beam(tip(i/6),tip((i+1)/6),.023,'leaves',shade,3,.013)
                l,m,r=tip((i+.56)/6)
                for side in [-1,1]:
                    poly([(l,m,r),(l+.09*side,m+.03,r-.11),(l+.094*side,m,r-.32)],'leaves',shade)

def stall(x,y,z,side,hue):
    local(x,y,-side*pi/2)
    for j in [-1,1]:
        for k in [-1,1]:box(j*1.3,.42*k,z,.067,.063,2.4 if k>0 else .84,C,.67)
    box(0,0,z+.82,2.83,.96,.088,C,1.2)
    for j in range(8):
        a=(j-3.5)*.37
        t=tuple(v*(.91 if j%2 else 1) for v in rgb(hue))
        poly([(a-.19,.5,z+2.53),(a+.19,.5,z+2.53),(a+.19,-.73,z+2.28),(a-.19,-.73,z+2.28)],I,t)
        box(a,-.73,z+1.98,.36,.024,.31,I,t)
        for s in [-1,1]:
            oval(a,s*.23,z+.99,.19,.16,.14,I,rgb(['ad854b','8d913f','b34e36'][j%3]),7,4)
    world()

def assembly(spots):
    for u,y,k,angle in spots:
        figure((u-160)*y/229,y,Z0,k,False,angle)

def mast(x,y,height):
    beam((x,y,.67),(x,y,height),.083,C,.87,8,.044)
    for s in [-1,1]:
        beam((x,y,height-.25),(x+s*3.11,y,.83),.016,C,.78)
    beam((x-2.53,y,height*.67),(x+2.53,y,height*.71),.052,C,.88)

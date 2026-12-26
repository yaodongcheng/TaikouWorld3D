"""Eastern crossing. Oblique timber gate, grass bastions and moat watch."""
from structures import *
from survey import Survey, frame, interpolate
from whitegate import finial

cam=Survey(3.1,1500.,.06667)
p=cam.point
timber=rgb('775630')
deck=1.56

def bridge():
    # Timber runs across the canal. Deck and both parapets meet the landing.
    x0,y0,_=p(654,955,7.36)
    yaw=-.077
    local(x0,y0,yaw)
    length=19.36
    for k in range(82):
        x=length*(k+.5)/82
        box(x,-3.46,deck-.14,length/82-.003,7.06,.14,C,(1.015,.92,.72))
        beam((x-.117,-6.23,deck),(x-.117,.1,deck),.008,I,rgb('795633'),4)
        for j in range(4):
            u=x+R(-.1,.1)
            y=R(-4.4,-.43)
            beam((u,y-.26,deck),(u+.005,y+.26,deck),.004,I,rgb('c59459'),4)
    for y in [-6.81,0]:
        for z,w,h in [(.072,.21,.099),(.355,.124,.153),(.787,.16,.17),(1.185,.127,.084)]:
            box(length*.5,y,deck+z-h/2,length,w,h,I,timber)
            box(length*.5,y,deck+z+h/2-.011,length,w+.01,.012,C,1.25)
        for i in range(15):
            x=[0,1.25,2.61,3.87,5.216][i] if i<5 else length*(i/14)
            box(x,y,deck,.194,.213,1.029,I,timber)
            box(x,y,deck+.97,.138,.149,.224,I,timber)
            box(x,y,deck+1.109,.161,.171,.044,C,.54)
            if i in (0,14):
                beam((x,y,deck),(x,y,deck+1.28),.108,C,.64,12)
                finial(x,y,deck+1.245,.103)
            if i%2==0:
                beam((x,y,-1),(x,y,deck-.13),.159,C,.57,10)
                box(x,-3.46,deck-.34,.28,7.13,.21,C,.7)
                if i<14:beam((x,y,.11),(x+1.84,y,deck-.21),.096,C,.64)
    world()
    # Bank jogs back past the opening as it meets the earthwork.
    quay(x0-10.32,3.64,20.64,11.62,deck,'earth',1.44)
    for j in range(10):
        x=x0+.047-.072*j
        y=7.76-j*.65
        box(x,y,deck,.291,.638,.028,'paving',.71)
    quay(-3.76,9.22,8.82,1.75,deck,'earth',1.21)
    quay(25.86,3.,16.47,11.24,deck,'earth',1.48)
    home(23.38,6.42,deck,6,3.7,0,1)
    quay(19.58,-3.,4.5,7.01,1.52)
    quay(-7.12,-3.,8.68,7.68,1.52)

def gate():
    # Braced planks, studded iron bands and two heavy timber posts on stone shoes.
    x,y,z=p(513,900,8.98)
    local(x,y,-.062)
    for u in [0,-5.32]:
        box(u,0,deck,.56,.59,.175,G,1.31)
        box(u,0,deck+.163,.421,.507,4.227,C,.73)
        for j in range(9):
            box(u-.182+j*.046,-.256,deck+.165,.012,.017,3.67,I,rgb('51362a',.64+j%4*.158))
        for h in [.43,1.89,3.02]:
            box(u+.177,0,deck+h-.053,.151,.54,.19,I,rgb('322829'))
    for j in range(4):
        box(-2.66,0,5.496+j*.116,6.31,.53,.128,C,.69)
    for side in [0,1]:
        cx=-2.218-side*2.78
        for j in range(13):
            z=deck+j*.264
            box(cx,-.017,z,2.61,.22,.26,C,.362)
            box(cx,-.139,z+.256,2.54,.034,.016,I,rgb('48342d'))
            for s in [-1,1]:
                for dz in [.076,.198]:
                    oval(cx+s*1.116,-.146,z+dz,.022,.021,.022,I,rgb('282526'),6,4)
        for h in [.014,3.18]:
            box(cx,-.15,deck+h,2.67,.059,.205,I,rgb('453532'))
            for s in range(14):
                oval(cx-1.242+.19*s,-.188,deck+h+.09,.019,.027,.019,I,rgb('7c624b'))
        for i in [-1,1]:
            box(cx+i*1.331,0,deck,.215,.335,3.542,C,.59)
            box(cx+i*1.331,0,deck+3.511,.232,.356,.091,I,rgb('2a2423'))
    for h in [1.81,2.98]:
        box(-.46,.107,deck+h,.88,.261,.241,C,.68)
    # Gabled roof over the entrance, visible soffit on the approach.
    a,b=p(251,-147,6.83),p(728,223,8.87)
    world()
    back=(b[0]-.88,b[1]+2.16,b[2]+.616)
    for start,end in [(a,b),(b,back)]:
        f=[start,end,(end[0]-7.63,end[1],end[2]),(start[0]-7.63,start[1],start[2])]
        loft([(x,y,z-.192) for x,y,z in f],f,I,rgb('3e4143'))
        for k in range(38):
            u=k*.199
            beam((start[0]-u,start[1],start[2]),(end[0]-u,end[1],end[2]),.059,S,1.08,6)
    local(x,y,-.062)
    box(-2.66,0,5.381,6.47,1.28,.37,C,.44)
    box(-2.66,-.52,5.332,6.47,.357,.14,I,rgb('343947'))
    for i in range(18):
        box(.364-.418*i,.43,5.51,.102,1.4,.156,C,.48)
        beam((.072-.408*i,-.13,5.43),(-1.38-.408*i,-2.01,6.81),.048,C,.47,4)
    world()
    # Edge rafters and bargeboards of the hip over the gate.
    a,b=p(251,-134,6.83),p(728,223,8.87)
    for h,r in [(0,.07),(-.116,.063),(-.196,.038)]:
        beam((a[0],a[1],a[2]+h),(b[0],b[1],b[2]+h),r,C,.58,5)
    for j in range(15):
        x,y,z=interpolate(a,b,j/14)
        box(x-.15,y,z-.188,.35,.09,.107,C,.96)
    sentinel()

def sentinel():
    # A lamellar coat, separate shoulder lames, shin guards and a polearm.
    x,y,z=p(399,950,7.58)
    yaw=1.01
    local(x,y,yaw)
    red=rgb('84351c')
    leather=rgb('482e20')
    cream=rgb('e1c797')
    skin=rgb('d7a880')
    for s in [-1,1]:
        foot=(s*.152,-s*.05,deck+.088)
        knee=(s*.138,-.042,deck+.5)
        beam(foot,knee,.055,I,red,9,.077)
        oval(s*.152,-s*.05-.061,deck+.062,.079,.147,.052,I,cream)
        beam(knee,(s*.09,0,deck+.901),.106,I,rgb('5f5744'),8,.129)
        for f in [.16,.91]:
            a,b=[interpolate(foot,knee,t) for t in (f,f+.064)]
            beam(a,b,.082,I,cream,8)
        beam((s*.132,0,deck+.847),(s*.154,0,deck+.961),.141,I,red,9,.115)
    for i in range(9):
        h=deck+.971+.056*i
        r=.178+i*.006
        beam((0,0,h),(0,0,h+.058),r,I,red,11,r-.009)
        beam((0,0,h),(0,0,h+.011),r+.002,I,leather,11)
    for s in [-1,1]:
        elbow=(s*.261,.012,deck+1.19)
        hand=(s*.19,-.214,deck+(.886 if s>0 else 1.136))
        beam((s*.163,0,deck+1.382),elbow,.084,I,leather)
        beam(elbow,hand,.078,I,rgb('6a6b53'),8,.056)
        oval(*hand,.05,.057,.068,I,skin)
        for j in range(5):
            a,b=[interpolate((s*.161,0,deck+1.474),elbow,(j+t)/5) for t in [0,1]]
            beam(a,b,.099,I,red,9,.107)
        beam((s*.078,-.136,deck+1.463),(s*.171,-.173,deck+1.293),.014,I,cream)
    beam((0,0,deck+1.422),(0,0,deck+1.592),.095,I,skin)
    oval(0,0,deck+1.658,.116,.128,.166,I,skin,12,8)
    oval(0,.018,deck+1.726,.124,.135,.129,I,leather,12,8)
    beam((0,0,deck+1.723),(0,0,deck+1.769),.146,I,cream,14)
    for s in [-1,1]:
        oval(s*.046,-.119,deck+1.672,.022,.009,.01,I,leather)
        beam((s*.027,-.131,deck+1.691),(s*.086,-.104,deck+1.703),.007,I,leather)
    oval(0,-.125,deck+1.636,.016,.018,.032,I,skin)
    beam((-.255,-.032,deck),(-.255,-.032,deck+2.22),.014,C,.78,8)
    beam((-.255,-.032,deck+2.22),(-.255,-.032,deck+2.415),.026,G,.77,6,.002)
    beam((.113,-.214,deck+1.05),(.356,.45,deck+.66),.034,I,leather)
    world()

def bank(a,b,depth,width):
    w,r=frame(a,b)
    local(a[0],a[1],r)
    h=a[2]
    def rimpoints(t):
        return [(x,-depth*(1-t)**.64,h*t) for x in (0,w)]
    for j in range(6):
        lo,hi=rimpoints(j/6),rimpoints((j+1)/6)
        poly(lo+hi[::-1],'grass',1.48)
        for k in (0,1):poly([lo[k],hi[k],(w*k,0,0)],'grass',.89)
    box(w*.5,width*.5,-1,w,width,h+1,'grass',1.05)
    world()

def gallery(a,b,high=2.2):
    w,r=frame(a,b)
    local(a[0],a[1],r)
    z=a[2]
    box(w/2,1.23,z,w,2.41,high,L,1.09)
    count=max(4,round(w/2.04))
    for j in range(count):
        x=(j+.5)*w/count
        box(x,-.039,z+high*.52,.39,.081,high*.248,B,D)
        for u in [-.219,.219]:
            box(x+u,-.096,z+high*.487,.053,.087,high*.291,C,1.18)
        box(x,-.093,z+high*.756,.49,.08,.061,C,.91)
        box(j*w/count,-.057,z,.081,.111,high,C,1.27)
    for j in range(7):box(w/2,-.16,z+high*.069*j,w,.16,high*.067,C,1.39)
    for j in range(count*3+1):box(j*w/(count*3),-.27,z,.068,.072,high*.5,C,1.03)
    roof(w/2,1.19,z+high,w+.53,3.07,.74,False,0,True,C,1.08)
    world()

def bastions():
    a=p(101,490,11.4)
    b=p(1082,596,32.3)
    bank(a,b,2.73,12)
    gallery(a,b,1.58)
    bank(b,p(1226,602,45),1.43,16)
    bank(p(1192,603,46),p(1531,611,47),2.44,13)
    gallery(p(1192,603,46),p(1531,611,47),1.43)
    bank(p(1531,611,47),p(3022,624,45),3.94,11)
    gallery(p(1531,611,47),p(3022,624,45),2.14)
    quay(18.74,26,7.62,22,1.33,'grass')
    bank(p(1572,687,22.86),p(2760,684,23),1.81,3.1)
    quay(-11,55,51,16,4.04,'grass',1.19)
    for j in range(39):
        tree(R(-23,35),R(54,62),3.87,R(1.94,4.31))
    for j in range(8):
        oval(-5.19,26,5.12+j*.817,.981-.064*j,.943-.054*j,1.43,'leaves',.926,11,6,.25)
    for i in range(7):tree(R(-3.,1.),R(32,36),4.02,R(2.72,4.1))
    keep(-2.92,45,4.,3.16,3,2.94,False,.29)
    keep(4.38,47,4.,3.28,3,2.65,False,.31)
    local(4.19,40)
    facade(0,0,4.03,4.87,3.15,2.36,4)
    roof(0,0,6.39,6.11,4.09,1.71,False,0,True)
    dormer(0,-2.067,6.56,2.34,2.08)
    world()
    home(9.11,51.72,4.07,7.53,4.25,0,1)
    local(17.92,51)
    for i in range(7):
        h=4.08+i*1.65
        rim(0,0,h,3.85,3.61,.182,C,.69)
        for s in [-1,1]:
            for t in [-1,1]:box(s*1.82,t*1.64,h,.186,.18,1.68,C,.67)
            for j in [-1,0,1]:box(j*.93,s*1.64,h,.094,.101,1.68,C,.63)
        x=1.525*(1 if i%2 else -1)
        beam((-x,-1.393,h),(x,1.393,h+1.6),.11,C,.68)
        for j in range(8):
            box(x*(1.-j/4),-1.3+.34*j,h+.2*j,.47,.76,.094,C,.68)
    rim(0,0,15.63,3.97,3.81,.145,C,.91)
    for s in [-1,1]:
        for t in [-1,1]:box(s*1.82,t*1.64,15.62,.172,.201,1.14,C,.76)
        a=(s*2.45,-2.02,16.12)
        b=(0,-2.02,18.04)
        poly([a,b,(0,2.02,18.04),(s*2.45,2.02,16.12)],S,1.11)
        beam(a,b,.156,C,.68)
        poly([a,b,(0,-2.02,16.12)],S,.97)
        box(s*1.8,-1.71,15.42,.156,.16,1.26,C,.56)
    world()
    district(-23,38,3,6,4.21)
    quay(-1,74,52,23,3.96)
    district(2,69,4,7,3.96)
    for x in [-23,49]:
        quay(x,68,6.1,6.1,3.98)
        watch(x,68,3.98,5.2)

def build():
    world()
    bastions()
    bridge()
    gate()
    return cam.lens(32)

"""Seaward castle, quayside and guard boat, in world metres."""
from structures import *
from survey import Survey, interpolate
from masonry import facing

cam=Survey(3.75,1410.,-.022)
p=cam.point
black=rgb('302c36')
brass=rgb('bd9158')
strap=rgb('674e43')
cloth=rgb('484a38')
skin=rgb('be906f')

def armour(x,y,z,rear,gate=False):
    # Split stance, raised shin plates, hanging tassets, sleeves and conical helmet.
    angle=(1.184 if x<0 else -1.167) if gate else (pi-.395 if rear else .725)
    local(x,y,angle)
    black=rgb('4f4542') if gate else rgb('302c36')
    cloth=rgb('7c775b') if gate else rgb('484a38')
    def rod(a,b,w,c=black,end=None):beam(a,b,w,I,c,10,end)
    def band(h,r,c=black):
        rod((0,0,z+h),(0,0,z+h+.023),r,c)
    for s in [-1,1]:
        foot=(s*.146,s*.04-.023,z+.082)
        knee=(s*.128,-.062,z+.462)
        oval(foot[0],foot[1]-.026,z+.042,.077,.151,.043,I,strap,9,5)
        oval(foot[0],foot[1]-.06,z+.072,.062,.117,.043,I,rgb('cbb99c'))
        rod(foot,knee,.047,strap,.073)
        for j in [.09,.84,.94]:
            rod(interpolate(foot,knee,j),interpolate(foot,knee,j+.05),.075,black)
        rod(knee,(s*.09,.02,z+.896),.108,cloth,.128)
        for j in range(6):
            t=j*.043+.75
            rod((s*.139,0,z+t),(s*.134,0,z+t+.048),.121,black,.115)
            rod((s*.139,0,z+t),(s*.139,0,z+t+.01),.122,rgb('827673'))
    rod((0,0,z+.95),(0,0,z+1.39),.173,black,.237)
    band(.976,.216,strap)
    band(1.024,.211,brass)
    if gate:
        for j in range(7):
            band(1.069+.038*j,.197+.005*j,brass if j%3==0 else rgb('837261'))
        for s in (-1,1):
            for i in range(4):
                t=1.399-i*.048
                oval(s*(.232+i*.021),0,z+t,.09,.134,.044,I,rgb('866a43'),10,5)
    rod((0,0,z+1.349),(0,0,z+1.469),.213,cloth,.107)
    for s in [-1,1]:
        shoulder=(s*.188,0,z+1.379)
        elbow=(s*.272,-.024,z+1.156)
        if gate:
            if (x<0)==(s<0):
                hand=(-.31*cos(angle)-.35*sin(angle),.31*sin(angle)-.35*cos(angle),z+1.084)
            else:hand=(s*.257,-.113,z+.892)
        elif rear:hand=(s*.318,.206,z+(1.047 if s>0 else .907))
        else:hand=(s*.312,-.35,z+1.209) if s>0 else (-.261,-.16,z+.921)
        rod(shoulder,elbow,.094,cloth)
        rod(elbow,hand,.079,black,.044)
        for i in range(5):
            a,b=[interpolate(shoulder,elbow,(i+t)/5) for t in [0,1]]
            rod(a,b,.105,black,.112)
            rod(a,interpolate(a,b,.26),.106,rgb('736b68'))
        for i in range(5):
            a,b=[interpolate(elbow,hand,(i+t)/5) for t in [0,.16]]
            rod(a,b,.083-.006*i,rgb('6c5d56'))
        oval(*hand,.045,.06,.064,I,skin,9,5)
        rod((s*.06,-.146,z+1.45),(s*.164,-.164,z+1.291),.017,strap)
    rod((0,0,z+1.415),(0,0,z+1.596),.092,skin)
    oval(0,0,z+1.598,.114,.124,.159,I,skin,12,7)
    oval(0,.047,z+1.677,.127,.141,.133,I,black)
    for s in [-1,1]:
        oval(s*.049,-.112,z+1.611,.02,.013,.01,I,black)
        rod((s*.03,-.121,z+1.631),(s*.081,-.09,z+1.64),.008)
        rod((s*.122,-.04,z+1.713),(s*.07,-.139,z+1.472),.011,strap)
    oval(0,-.12,z+1.577,.016,.019,.029,I,skin)
    rod((0,0,z+1.698),(0,0,z+1.853),.254,black,.018)
    band(1.694,.263,rgb('756c67'))
    if gate:oval(0,.041,z+1.781,.136,.155,.098,I,rgb('63503b'),14,6)
    rod((.121,-.204,z+1.046),(.301,.436,z+.687),.031,strap)
    world()

def landing():
    # Progressively deeper courses produce the stepped edge of the landing.
    quay(4.22,1.64,15.08,7.02,1.325,'paving')
    for j in range(18):
        x=-3.083+j*.485
        far=6.58+min(j,8)*.222
        z=1.33+min(max(j-2,0),6)*.087
        box(x,(far-.4)/2,-1,.492,far+.4,z+1,G,.69)
        for k in range(12):
            y=far-.462-k*.922
            if y<-.5:break
            tone=R(.81,1.41)
            box(x,y,z-.015,.473,.911,.096,G,tone)
            box(x+R(-.008,.008),y,z+.081,.457,.886,.012,'paving',tone)
    quay(8.65,3.22,6.42,11.89,1.94,'paving')
    # Boat with raised prow, benches, rails and poles.
    local(-5.557,5.01,-.456)
    hull=[(-1.17,-4.89),(1.17,-4.89),(1.38,3.84),(.72,5.24),(-.72,5.24),(-1.38,3.84)]
    loft([(a*.79,b*.897,-.26) for a,b in hull],[(a,b,1.37) for a,b in hull],C,.79)
    for k in range(27):
        box(0,-4.68+.346*k,1.347,2.43,.342,.074,C,1.53)
    for s in [-1,1]:
        for k in range(8):
            box(s*1.196,-4.58+k*1.271,1.39,.117,.127,.826,C,.59)
        for h in [1.45,1.749,2.075]:
            box(s*1.19,-.087,h,.128,9.68,.111,C,.76)
            box(s*1.19,-.087,h+.094,.134,9.68,.023,I,brass)
    for k in range(3):
        box(0,4.24+k*.06,1.519+k*.223,2.18,.128,.223,C,.63)
    box(0,4.23,2.211,2.46,.213,.104,I,brass)
    world()
    for u in [92,425]:
        a,b=p(u,817,7.97),p(u,543,7.97)
        beam(a,b,.037,C,1.11)
        oval(*b,.042,.045,.059,I,brass)
    beam(p(64,545,7.97),p(447,549,7.97),.052,C,.92)
    armour(-2.371,6.64,1.425,False)
    armour(3.099,6.88,1.94,True)
    for a,b,t in [(p(543,982,6.51),p(548,382,6.51),.738),
                  (p(1722,840,6.599),p(1297,456,6.973),.763)]:
        c=interpolate(a,b,t)
        beam(a,c,.019,C,1.11,8)
        beam(c,b,.029,I,rgb('53545c'),6,.004)
        for j in range(4):
            beam(interpolate(a,b,t-j*.017),interpolate(a,b,t-j*.017-.008),.025,I,brass,8)

def parapet(x,y,z,w,h=1.58):
    box(x,y,z,w,1.73,h,L,1.14)
    for j in range(int(w/2.14)):
        u=x-w/2+1.06+j*2.14
        for t in range(6):
            box(u+(t-2.5)*.124,y-.892,z+h*.47,.087,.054,h*.315,B,D)
    box(x,y-.014,z+h-.076,w,1.97,.123,C,.71)
    roof(x,y,z+h,w+.63,2.89,.648,False,0,True,S,1.06)

def build():
    world()
    # Main seawall and flanking bastions have independent slopes and crest levels.
    rampart(18.1,73.2,58.31,52,-1,5.01,1.95)
    for x,d,w,h in [(-14.48,57.6,10.9,4.12),(-5.54,42.1,7.26,5.31),(2.32,44.92,9.64,5.15),
                    (13.73,43.76,10.9,5.86),(28.3,45.3,18.17,5.38)]:
        base=rect(x,d+5,-1,w+1.91,12.57)
        crest=rect(x,d+5,h,w,10)
        loft(base,crest,G,.81)
        facing(base[0],base[1],crest[1],crest[0],round(w/.71),10,round(10*d),(.496,.492,.511))
        parapet(x,d+.88,h,w)
    keep(-14.39,59.1,4.12,5.72,1,2.62,False,.16)
    keep(-5.16,46.75,5.31,6.53,3,2.46,False,.196)
    rampart(24.41,70.1,43.76,32,4.93,10.33,.96)
    parapet(23.61,54.55,10.33,41.51,1.29)
    rampart(24.37,73.66,33.39,28,10.23,13.17,.86)
    parapet(24.37,60.48,13.17,33.53,1.17)
    keep(19.63,67.27,13.17,9.06,4,2.72,False,-.062)
    keep(31.43,66.55,13.17,7.66,3,3.09,False,.18)
    for i in range(24):tree(R(4,36),R(50.1,53.2),5.02,R(2.19,3.67))
    landing()
    return cam.lens(46)
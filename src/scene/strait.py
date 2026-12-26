"""A timber suspension bridge above the strait."""
from structures import *
from survey import Survey,interpolate
from coastroad import rock
from ships import vessel

cam=Survey(10.641,1512.,.016)
deck=9.107
def point(u,v,y):return cam.point(u*3,v*3,y)
def lash(a,b,w=.017,col='362b26',n=6):
    beam(a,b,w,I,rgb(col),n)

def sentry():
    # Raised left hand at his ear, the other on the slanting pole.
    x,y,_=point(132,352,4.718)
    local(x,y,-.188)
    def tr(q):return (q[0],q[1],deck+q[2])
    def line(a,b,r,c,end=None):beam(tr(a),tr(b),r,I,rgb(c),10,end)
    def ball(a,r,s,h,c):oval(*tr(a),r,s,h,I,rgb(c),11,7)
    skin='b69066';iron='434443';leather='604338'
    for i in (-1,1):
        foot=(i*.168,i*-.067,.036)
        ball(foot,.066,.131,.034,'5a4436')
        ball((foot[0],foot[1]-.013,.063),.062,.104,.044,skin)
        knee=(i*.194,-.039,.471)
        line((foot[0],foot[1],.071),knee,.044,'55604d',.081)
        for k in range(5):
            a=k*.594-1.181
            line((foot[0]+.042*sin(a),foot[1]-.043*cos(a),.121),(knee[0]+.076*sin(a),knee[1]-.077*cos(a),.43),.012,'83917f')
        line(knee,(i*.082,0,.871),.079,'ad9672',.102)
        for j in range(6):
            h=.709+j*.044
            line((i*.128,0,h),(i*.126,0,h+.044),.115,iron,.108)
            line((i*.128,0,h),(i*.128,0,h+.009),.119,'7a795c')
    line((0,0,.916),(0,0,1.278),.147,iron,.196)
    line((0,0,.929),(0,0,.993),.19,'423331')
    line((0,0,1.263),(0,0,1.336),.194,'64644e',.088)
    line((0,0,1.313),(0,0,1.476),.075,skin)
    ball((0,-.017,1.447),.106,.12,.134,skin)
    ball((0,.019,1.508),.112,.117,.093,'2a2a27')
    for s in [-1,1]:
        line((s*.011,-.134,1.476),(s*.068,-.116,1.484),.009,'423428')
        ball((s*.047,-.132,1.459),.011,.005,.005,'312625')
        line((s*.081,-.034,1.516),(s*.105,.021,1.345),.025,'2e2722')
    line((0,-.135,1.46),(0,-.157,1.412),.013,'856544',.019)
    line((-.026,-.136,1.388),(.016,-.136,1.387),.006,'7f5743')
    for s in [-1,1]:
        elbow=(s*.266,-.067,1.087)
        wrist=(-.166,-.196,1.189) if s<0 else (.127,-.097,1.404)
        line((s*.171,0,1.276),elbow,.081,'8f835f',.063)
        line(elbow,wrist,.066,'a29473',.036)
        ball(wrist,.041,.046,.054,skin)
    line((-.439,-.223,.024),(.209,-.17,2.496),.022,'735032',.019)
    line((.209,-.17,2.496),(.263,-.17,2.772),.034,'afb8b5',.002)
    line((-.012,-.17,2.449),(.361,-.17,2.352),.022,'625346')
    line((-.297,-.19,1.031),(.516,-.179,.778),.027,'363432')
    line((-.031,-.185,.877),(-.001,-.188,1.018),.019,leather)
    world()

def crossing():
    # Surveyed right edge, handropes and upper cable. The two ropes
    # meet the abutment at separate heights; lashings bind them to the trestles.
    marks=[(6.739,189,301,265,237,-10.79),(9.161,273,270,252,232,121),
           (11.314,314,256,242,226,159),(13.771,345,244,232,219,181),
           (16.096,366,233,222,213,191),(18.77,382,226,218,209,195),
           (22.827,395,218,210,204,193),(27.32,402,212,205,199,189),
           (33.589,413,208,202,196,184),(40.32,428,204,198,191,172)]
    rows=[]
    for d,u,v,a,b,h in marks:
        right=[point(u,t,d) for t in (v,a,b,h)]
        run=(d-marks[0][0])/(marks[-1][0]-marks[0][0])
        left=[(x-3.23+.963*run,y,z+.059) for x,y,z in right]
        rows.append((left,right))
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        for side in (0,1):
            start,end=a[side],b[side]
            for k,r in enumerate([.053,.017,.018,.026]):
                if k==3:
                    sag=(.119 if j==0 else .023) if j<2 else .023
                    def cable(t):
                        x,y,z=interpolate(start[k],end[k],t)
                        return (x,y,z-sag*4*t*(1.-t))
                    for seg in range(7):lash(cable(seg/7),cable((seg+1)/7),.016,'5f5448')
                else:lash(start[k],end[k],r,'352825' if k else '684c35')
            lash(start[0],start[-1],.017,'37292a')
            for k in [1,2,3]:
                oval(*start[k],.043,.043,.046,I,rgb('413733'),7,5)
        n=round(math.dist(a[0][0],b[0][0])/.449)
        for i in range(n):
            def ties(t,offset):
                l,r=[interpolate(a[s][0],b[s][0],t) for s in (0,1)]
                return [(x+offset*f,y,z) for f,(x,y,z) in zip((-1,1),(l,r))]
            top=ties(i/n,.029)+ties((i+.962)/n,.029)[::-1]
            loft([(x,y,z-.096) for x,y,z in top],top,C,R(.582,.847))
            if i%2==0:
                lash(*[(x,y,z-.143) for x,y,z in ties(i/n,.322)],.081,'4c3527',8)
    for j in (0,-1):
        for k in (0,1):
            x,y,z=rows[j][k][0];h=rows[j][k][-1][2]+.184
            lash((x,y,z-.49),(x-.077,y,h),.132,'59402f',14)
            for t in [z+.104,z+.452,z+.62,h-.47]:
                for i in range(4):lash((x,y,t+i*.023),(x,y,t+i*.023+.022),.143,'2d2524',11)
            lash((x-.066,y,h-.136),(x+(-2.628 if not j else 2.4),y+(-1.943 if not j else 4.8),deck),.031,'584533')
        l,r=[s[-1] for s in rows[j]]
        h=.487 if j==0 else .302
        lash((l[0]-.54,l[1],l[2]-h),(r[0]+.599,r[1],r[2]-h),.146,'5c4f42',8)
    return rows

def crag(x,y,z,warm=False):
    col='958271' if warm else '646e79'
    def course(dx,dy,h,r):
        return [(x+dx+cos(i*pi/4)*r*R(.77,1.19),y+dy+sin(i*pi/4)*r*R(.77,1.19),h+R(-.31,.31)) for i in range(8)]
    previous=course(.041,.117,-1.6,1.451)
    for h,r in [(z*.552,1.619),(z-.467,1.384),(z,.938)]:
        ring=course(R(-.26,.26),R(-.23,.32),h,r)
        loft(previous,ring,'fieldstone',rgb(col,R(.81,1.254)))
        previous=ring

def headland():
    world()
    # Two landings at the true deck heights, with a deep inlet between them.
    quay(-4.,-13.056,24.,23.54,deck,'earth',1.331)
    bank=[(-16.,-1.32),(8.,-1.32),(8.,.071),(-1.762,6.751),(-16.,6.751)]
    loft([(x,y,-1.) for x,y in bank],[(x,y,deck-.062) for x,y in bank],G,.65)
    loft([(x,y,deck-.07) for x,y in bank],[(x,y,deck) for x,y in bank],'earth',1.292)
    district(-4.,-12.24,4,7.574,deck,pi,0)
    for x in (-12.6,7.212):
        for j in range(4):tree(x,-9+j*2.173,deck,R(5.21,6.777))
    for i in range(18):
        x=-1.646+i*.327
        y=6.55-.731*i*.327
        rock(x,y,9.091,R(.261,.427),R(.317,.475),.96)
    for i in range(12):
        rock(-5.63-i*.514,6.59,8.881,.617,.458,1.091)
    quay(18.,63.41,36.417,46.524,9.291)
    quay(12.,57.325,31.84,24.134,9.207)
    for j in range(54):
        x=-.17+j*.634
        if 5.14<x<9.94:continue
        y=40.45 if x>=0. else 45.23
        crag(x,y-.823,9.371+R(-.39,.371))
        if x>11. and j%2:
            tree(x,y+1.716,9.304,R(3.318,8.342))
            for k in range(4):oval(x+R(-1.34,1.27),y+.96,9.866+R(-.252,1.624),1.612,1.436,R(.56,2.41),'leaves',1.193,8,6,.311)
    for i in range(11):
        x=.271+i*.44
        crag(x,40.213,R(10.339,12.371),True)
        rock(x,40.113,11.31,1.491,R(1.883,2.444),1.289)
    # A two-storey open guardhouse on the western outcrop.
    for i in range(5):
        for j in range(3):
            x=-1.542+2.785*i/2;y=45.718+2.17*j
            box(x,y,9.207,.171,.183,7.287,C,.639)
            if j==0:
                for h in range(9):box(x,y,10.12+.47*h,1.47,.141,.077,C,.779)
    for h in [13.715,14.312]:
        box(1.23,47.888,h,6.74,5.281,.157,C,.698)
    local(1.23,47.888)
    roof(0,0,16.46,8.326,6.682,1.487,False,0,True,S,1.027)
    balcony(0,0,14.384,7.,5.479)
    world()
    home(17.72,51.111,9.291,6.315,6.231,1.451,1,True)
    district(16.831,79.61,5,7.582,9.291,0,1)
    rampart(26.,64.341,21.416,19.121,9.291,23.238,3.526)
    for j in range(23):
        rock(R(13.,36.),54.951,13.328,3.3,R(5.514,9.362),.84)
    wall((18.37,55.011),(36.63,55.011),23.238,1.858,True)
    wall((18.37,55.011),(16.721,68.211),23.238,1.858,True)
    keep(20.674,64.123,23.238,6.611,2,2.716)
    home(30.531,65.001,23.238,8.612,7.918,0,1)
    vessel(-7.83,66.743,13.748,3.927,1.728,.097,20.11,True,True)
    vessel(-3.223,44.638,4.017,1.125,.411,-.403)
    vessel(-21.52,61.739,16.517,4.537,2.398,.084,24.373,True,True)
    world()
    poly([(-286.,319.94,0),(286.,319.94,0),(341.,581.85,0),(-341.,581.85,0)],'pond')
    crossing()
    sentry()
    return cam.lens(37.1)
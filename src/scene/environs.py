"""Out-of-frame, inferred districts. Small independent lots keep core landmarks clear."""
from structures import *

def cottage(x,y,z,angle,style):
    local(x,y,angle)
    w=R(4.7,6.83);d=R(3.23,4.89)
    h=R(2.4,3.3)+(1.55 if R(0,1)<.18 else 0)
    mat=C if style or R(0,1)<.49 else L
    box(0,0,z,w+.27,d+.21,.22,G,.81)
    box(0,0,z+.21,w,d,h,mat,R(.61,1.01))
    for s in [-1,1]:
        for j in range(5):
            box(w*(j/4-.5),d*.503*s,z+.22,.11,.1,h,C,.51)
        for j in (-1,1):
            box(w*.31*j,d*.5*s,z+1,w*.17,.115,.79,B,D)
        box(0,s*d*.5,z+.21,1.16,.13,2.02,C,.48)
        box(0,s*(d*.5+.39),z+.19,1.72,.76,.15,G,1.04)
        box(0,s*(d*.5+.35),z+2.24,w+.42,.86,.135,S,.87)
    e=z+h+.24
    width=w*.5+.62;depth=d*.5+.53
    pitch=R(1.14,2.11); top=e+pitch
    tile='earth' if style==3 else S
    for j in [-1,1]:
        poly([(-width,j*depth,e),(width,j*depth,e),(width*.64,0,top),(-width*.64,0,top)],tile,1.11)
        poly([(j*width,-depth,e),(j*width,depth,e),(j*width*.64,0,top)],tile,.98)
        for s in [-1,1]:
            beam((width*s,depth*j,e),(width*.64*s,0,top),.067,tile,1.5)
    beam((-width*.71,0,top),(width*.71,0,top),.145,tile,1.27)
    box(0,0,e-.131,width*2,depth*2,.14,C,.49)
    world()

def garden(x,y,z):
    slab(x,y,8,7,z+.037,'grass',R(.71,1.19),z-.037)
    for j in range(3):
        xx=x+R(-3.2,3.2);yy=y+R(-2.4,2.4);h=R(2.62,6)
        beam((xx,yy,z),(xx+.16,yy,z+h*.88),.189,C,.46,6,.055)
        for k in range(3):
            oval(xx+R(-.82,.82),yy+R(-.92,.92),z+h*(.66+.12*k),1.66,1.37,1.31,'leaves',R(.59,1.43),7,4,.28)
    for s in (-1,1):box(x,y+s*3.48,z,8.3,.16,.41,G,.76)

def field(x,y,z):
    slab(x,y,8.6,7.1,z+.035,'grass',R(.83,1.48),z-.065)
    for q in range(9):box(x,y-3+q*.75,z+.05,8.37,.32,.08,'grass',R(.58,.94))
    for s in (-1,1):box(x+4.17*s,y,z,.36,7.2,.21,'earth',.91)

def extend(n,groups):
    random.seed(1029+n*79)
    blocked=[]
    # Source records are millimetre-quantized. Reserve existing large structures,
    # wall posts, gates and raised decks before filling the surrounding parcels.
    for section,name,x,y,a,items in groups:
        for k,m,t,*v in items:
            if k==0:
                dx,dy,b,w,d,h=[q*.001 for q in v]
                if b<0 or b+h<1.9 or max(w,d)<1 or (h<.16 and max(w,d)>40):continue
                c,s=cos(a),sin(a)
                blocked.append((x+c*dx-s*dy,y+s*dx+c*dy,(abs(c*w)+abs(s*d))/2,(abs(c*d)+abs(s*w))/2))
            if k==4 and len(v)==25:
                lo=np.array(v[1:]).reshape(8,3)*.001
                if lo[:,2].max()>4 and np.ptp(lo[:,0])>5 and np.ptp(lo[:,1])>5:
                    blocked.append((x+lo[:,0].mean(),y+lo[:,1].mean(),np.ptp(lo[:,0])/2,np.ptp(lo[:,1])/2))
    world()
    def plots(x0,x1,y0,y1,z=Z0,kind=0):
        for iy,y in enumerate(np.arange(y0+5,y1-3.8,9.2)):
            for ix,x in enumerate(np.arange(x0+5,x1-3.96,10.6)):
                if any(abs(a-x)<w+4.26 and abs(b-y)<d+3.63 for a,b,w,d in blocked):continue
                if abs(x)<12 and -7<y<45:continue
                if n==31 and abs(x)<29 and -14<y<40:continue
                pick=R(0,1)
                if kind==3 and pick<.41:field(x,y,z)
                elif pick<.28 or (kind==3 and pick<.65):garden(x,y,z)
                elif pick<.96:cottage(x,y+R(-.38,.38),z,pi*(iy%2)+R(-.08,.08),kind)
                else:continue
                blocked.append((x,y,4.28,3.6))
    def shore(cx,cy,w,d,z,sides='lrud'):
        # Perimeter follows the original quay and steps down to a natural margin.
        for code in sides:
            vertical=code in 'lr'
            s=1 if code in 'ru' else -1
            length=d if vertical else w
            for j in range(int(length/3.35)+1):
                u=j*3.35-length/2
                x=cx+(s*w/2 if vertical else u)
                y=cy+(u if vertical else s*d/2)
                size=R(1.4,3.52)
                oval(x,y,-.66,size*1.22,size*1.22,z+R(.26,.78),G if j%3==0 else 'grass',R(.68,1),7,4,.18)
                if j%4==0:
                    oval(x,y,z-.47,1.8,1.58,1.3,'leaves',R(.82,1.47),7,4,.27)
    if n in (1,2,3,4,5,16):
        shore(17 if n==4 else -31 if n==5 else 0,91 if n==5 else 82,68 if n==4 else 78 if n==5 else 148,44 if n==5 else 62,2.1,'lru')
        shore(0,-21,139,48,Z0,'lrd')
        plots(-68,68,-43,-4)
        if n==5:plots(-69,8,76,111,2.1)
        elif n!=4:
            plots(-72,72,75,111,2.1)
            plots(-73,-46,52,79,2.1)
            plots(45,72,52,77,2.1)
        else:plots(-17,49,75,111,2.1)
        if n==1:plots(-44,44,33,74,2.8)
        if n==2:
            plots(-58,-4,21,78,4.76)
            plots(16,58,41,71,3.92)
        if n==3:plots(-54,54,25,54,1.12,3)
        if n in (4,5):
            center=17 if n==4 else -12
            plots(center-27,center+27,49,94,5.01 if n==4 else 4.78)
            # A landward route joins the outer wharf to the fortified district.
            x=47 if n==4 else -52
            quay(x,27,16,51,Z0,'grass',1)
            shore(x,27,16,51,Z0,'lr')
            for j in range(12):tree(x+R(-5,4),j*4,Z0,R(3,7))
            if n==5:
                for j in range(4):boat(36+j*9,31+j*3,.95,.73,False)
        if n==16:plots(-36,36,34,78,3)
        if n in (1,2,3,16):
            for s in (-1,1):
                quay(s*59,26,23,48,Z0,'grass',1.1)
                shore(s*59,26,23,48,Z0,'lr')
                for t in range(13):tree(59*s+R(-8,8),R(5,49),Z0,R(2.86,7))
                plots(59*s-8,59*s+9,8,46,Z0,1)
    elif n in (6,7):
        s=1 if n==7 else -1
        shore(39*s,25,61,136,1.23,'u'+('r' if s>0 else 'l')+'d')
        plots(34 if s==1 else -68,68 if s==1 else -34,-36,89,1.23,3)
    elif n==13:
        for x in [-63,16]:
            plots(x,x+46,-35,85)
            shore(x+22,25,45,128,Z0,'ud')
        plots(-72,72,82,111,2.1)
    elif n in (21,23,26,24):
        s=1 if n in (21,24) else -1
        lo,hi=(-62,-13) if s==1 else (13,62)
        plots(lo,hi,-34,75,Z0,3 if n==24 else 0)
        shore(-31*s,19,68,116,Z0,'ud'+('l' if s==1 else 'r'))
        for j in range(12):
            x=-s*R(36,60);y=R(24,50)
            oval(x,y,-4,15,14,R(7,14),'leaves',.79,7,4,.21)
    elif n==36:
        shore(0,-17.,122.,39.,Z0,'lrd')
        shore(29.24,82.17,90.,19.412,Z0,'ru')
        plots(-57,-19,5,57)
        plots(-11,68,73,91)
        plots(-57,53,-35,-9)
    elif n in (22,28):
        plots(-58,58,-39,1)
        plots(-5 if n==22 else -60,60,49,83)
        shore(0,-18,123,48,Z0,'lrd')
        shore(23 if n==22 else 0,66,73 if n==22 else 126,36,Z0,'lru')
        plots(15 if n==22 else 24,43 if n==22 else 57,25 if n==22 else 7,47)
    elif n==32:
        shore(-24,13,14,41,Z0,'l')
        shore(0,-15,61,43,Z0,'lrd')
        plots(-28,28,-34,-3)
        for j in range(19):
            oval(-23,j*1.66,2,6.4,3.26,R(10,14),'grass',.82,7,5,.18)
    elif n==33:
        shore(-4,-13,24,23.5,9.107,'lrd')
        shore(18,63.41,36.417,46.524,9.291,'ru')
        for j in range(25):
            xx=R(29,46);yy=R(41,68)
            oval(xx,yy,-1,9,9,R(9,21),G,.68,7,5,.18)
    elif n==34:
        shore(-16,-18,51,42,Z0,'lrd')
        shore(24.413,85.971,67.737,37.826,1.19,'lru')
        plots(-39,7,-36,-16)
        plots(2,51,77,96,1.19)
    else:
        rural=n in (11,20,30,31,38)
        for s in [-1,1]:
            plots(15 if s==1 else -59,59 if s==1 else -15,-33,66,Z0,3 if rural else 0)
            for j in range(3):
                x=s*(55+j*4)
                for q in range(9):
                    oval(x,-14+q*10,-.24,6,6.23,R(2.4,7.35),'grass',.84,7,4,.32)
        plots(-24,24,-33,-6)
        if n!=30:plots(-18,18,46,62)
        for j in [-1,1]:
            wall((j*52,-29),(j*52,68),Z0,1.72,False)
            wall((j*52,71),(j*5,71),Z0,1.62,False)
            if not rural:keep(j*49,68,Z0,5.31,1,2.1)

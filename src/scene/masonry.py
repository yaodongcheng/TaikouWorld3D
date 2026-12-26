"""Random-bond facing stones. All relief is mesh geometry in wall space."""
from architecture import loft
from survey import interpolate
from random import Random
from math import hypot, sin, cos

def facing(bl,br,tr,tl,cols,rows,seed,tone=(.657,.581,.472)):
    rng=Random(seed)
    def site(i,j):
        return i+rng.uniform(.11,.89),j+rng.uniform(.17,.83)
    seeds=[site(i,j) for i in range(cols) for j in range(rows)]
    dx,dy=br[0]-bl[0],br[1]-bl[1]
    length=hypot(dx,dy)
    def point(i,j,depth):
        u,v=i/cols,j/rows
        x,y,z=interpolate(interpolate(bl,br,u),interpolate(tl,tr,u),v)
        return x+dy*depth/length,y-dx*depth/length,z
    for a,b in seeds:
        # Clip the rectangle to the half-planes of neighbouring stones.
        cell=[(0,0),(cols,0),(cols,rows),(0,rows)]
        for x,y in seeds:
            if (a,b)==(x,y) or abs(a-x)>3 or abs(b-y)>3:continue
            def dist(i,j):
                return (i-(a+x)/2)*(x-a)+(j-(b+y)/2)*(y-b)
            out=[]
            prev=cell[-1]
            s=dist(*prev)
            for cur in cell:
                t=dist(*cur)
                if (s>0)!=(t>0):out.append(interpolate(prev,cur,s/(s-t)))
                if t<=0:out.append(cur)
                prev,s=cur,t
            cell=out
        d=rng.uniform(.032,.073)
        k=rng.uniform(.91,1.085)
        shade=tuple(v*k+rng.uniform(-.006,.006) for v in tone)
        def ring(f,h):
            return [point(a+(i-a)*f,b+(j-b)*f,h) for i,j in cell]
        # Split longer edges into uneven chips, then cut a narrow, rough bevel.
        chipped=[]
        for start,end in zip(cell,cell[1:]+cell[:1]):
            chipped.append(start)
            if hypot(start[0]-end[0],start[1]-end[1])>.32:
                x,y=interpolate(start,end,rng.uniform(.28,.72))
                f=rng.uniform(.91,.99)
                chipped.append((a+(x-a)*f,b+(y-b)*f))
        cell=chipped
        base=ring(1.,-.018)
        rim=ring(.964,d-.028)
        face=[point(a+(i-a)*rng.uniform(.75,.96),b+(j-b)*rng.uniform(.75,.96),d+rng.uniform(-.014,.014)) for i,j in cell]
        loft(base,rim,'fieldstone',tuple(v*.52 for v in shade))
        loft(rim,face,'fieldstone',shade)


def courses(bl,br,tr,tl,cols,rows,seed,tone,*,rubble=False):
    """Coursed masonry with staggered joints and dressed corner blocks."""
    rng=Random(seed)
    dx,dy=br[0]-bl[0],br[1]-bl[1]
    length=hypot(dx,dy)
    def loc(u,v,out):
        x,y,z=interpolate(interpolate(bl,br,u/cols),interpolate(tl,tr,u/cols),v/rows)
        return x+dy*out/length,y-dx*out/length,z
    def level(y,x):
        if y==0 or y==rows:return y
        if rubble:
            return y+.163*sin(2.41*x+1.88*y)+.126*cos(x*5.63+y*.93)
        return y+.126*sin(x*1.83+y*7.81)+.082*cos(x*4.26+y*2.79)
    for j in range(rows):
        nodes=[0]+[i-(j%2)*.38+rng.uniform(-.19,.19) for i in range(1,cols)]+[cols]
        if rubble:
            # Short packing stones alternate with long through stones.
            nodes=[0]+[i+rng.uniform(-.268,.268) for i in range(1,cols) if rng.random()>.075]+[cols]
        for l,r in zip(nodes,nodes[1:]):
            w=r-l
            a=rng.uniform(-.083,.083)
            b=rng.uniform(-.12,.12)
            corners=[(u,level(j+z,u)) for u,z in [(l+a,0),(r+b,0),(r-b,1),(l-a,1)]]
            if l==0:corners[0]=(0,level(j,0));corners[3]=(0,level(j+1,0))
            if r==cols:corners[1]=(r,level(j,r));corners[2]=(r,level(j+1,r))
            points=[]
            for i,q in enumerate(corners):
                for k,t in enumerate([rng.uniform(.027,.29),rng.uniform(.39,.64),rng.uniform(.771,.969)]):
                    x,y=interpolate(q,corners[(i+1)%4],t)
                    points.append((x+rng.uniform(-.041,.041)*w,y+rng.uniform(-.037,.037)))
            h=rng.uniform(.036,.065)
            if rubble:h=rng.uniform(.037,.077)
            f=rng.uniform(.913,1.111) if rubble else rng.uniform(.923,1.092)
            shade=tuple(k*f+rng.uniform(-.016,.016) for k in tone)
            def section(depth,scale,wobble):
                ring=[]
                for u,v in points:
                    k=scale+rng.uniform(-wobble,wobble)
                    ring.append(loc((l+r)*.5*(1-k)+u*k,(j+.5)*(1-k)+v*k,depth+rng.uniform(-.009,.009)))
                return ring
            base=section(-.029,1.19,.011)
            rim=section(h-.016,.966,.027)
            top=section(h,.871,.082)
            if rubble:
                rim=section(h-.024,.961,.071)
                top=section(h,.798,.091)
            loft(base,rim,'fieldstone',tuple((.713 if rubble else .76)*k for k in shade))
            loft(rim,top,'fieldstone',shade)

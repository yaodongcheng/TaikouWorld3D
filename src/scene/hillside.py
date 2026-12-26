"""Stepped approach under a projecting storehouse. Survey at two thirds size."""
from structures import *
from masonry import facing,courses
from survey import Survey,interpolate,frame
from whitegate import tiled

cam=Survey(4.37,1224.,.074)
def p(u,v,d):return cam.point(u*1.5,v*1.5,d)
trim=rgb('604448')
pale=rgb('ae8063')

def stairs():
    # Breaks in the stair width occur at each return in the loophole wall.
    risers=[(792,1255),(753,1210),(712,1176),(668,1125),(631,1081),(598,1031),
            (568,987),(544,942),(522,901),(504,868),(486,823),(469,801),
            (459,777),(448,747),(439,713),(430,692),(423,682),(416,621),
            (410,607),(404,586),(399,573),(394,558),(389,544)]
    def front(j):
        v,u=risers[j]
        x,y,z=p(u,v,5.+.523*j)
        return x+.139,y,z
    for j in range(len(risers)):
        x,y,z=front(j)
        z0=front(j-1)[2] if j else z-.154
        width=x+min(2.51,.478+.049*j+.191*max(0,j-9))
        x0=x-width*.5
        box(x0,y+.263,1.175,width,.528,z-1.175,'earth',1.31)
        box(x0,y+.022,z0-.002,width,.052,max(.04,z-z0),'fieldstone',rgb('78504d'))
        for i in range(7):
            box(x0+(i-3)*width/7,y+.068,z-.035,width/7-.007,.138,.052,'fieldstone',rgb('c9bbaa',R(.879,1.27)))
    x,y,z=front(len(risers)-1)
    slab(-4.78,y+4.44,11.859,8.04,z,'earth',1.41)
    slab(0,1.,16.,8.1,front(0)[2]-.149,'earth',1.27)
    return z

def parapet(a,b,c,d,number):
    # Base corners, upper stone line and top edge of lime-stucco wall.
    low=[(a[0]-.17,a[1],1.195),(b[0]-.17,b[1],1.195)]
    high=[a,b]
    def rim(pts,dx):return list(pts)+[(x+dx,y,z) for x,y,z in pts[::-1]]
    loft(rim(low,1.66),rim(high,1.47),G,.65)
    facing(low[1],low[0],a,b,round(math.dist(a,b)/.411),round((a[2]-1.19)/.317),241+number,(.437,.383,.354))
    loft(rim(high,.496),rim([c,d],.496),L,.936)
    # Recessed square and triangular firing ports with projecting trim.
    for j in range(number):
        t=(j+.427)/number
        x,y,z=interpolate(a,b,t)
        z+=.31
        if j%2:
            q=[(x-.038,y-.219,z),(x-.038,y+.219,z),(x-.038,y,z+.372)]
            poly(q,I,rgb('191a21'))
            for u,v in zip(q,q[1:]+q[:1]):beam(u,v,.024,I,trim)
        else:
            box(x-.022,y,z,.061,.332,.347,I,trim)
            box(x-.061,y,z+.018,.023,.27,.293,I,rgb('22212e'))
    tiled(d,c,.445,.351,.061,.18)
    tiled((c[0]+.89,c[1],c[2]),(d[0]+.89,d[1],d[2]),.445,.351,.061,.18)

def storehouse():
    a,b=p(328,451,6.14),p(566,439,9.781)
    left=(a[0]-4.64,a[1],a[2])
    L0=(left[0],a[1]-.31,1.18)
    # The upper sill recedes at an angle; the toe flares into the flight.
    A=(a[0]+.813,a[1]-.509,1.18)
    B=(b[0]+1.417,b[1]-.583,1.18)
    loft([L0,A,B,(left[0],b[1],1.18)],[left,a,b,(left[0],b[1],b[2])],G)
    courses(L0,A,a,left,14,11,573,(.413,.319,.327))
    facing(A,B,b,a,13,11,574,(.653,.577,.479))
    w,r=frame(a,b)
    local(a[0],a[1],r)
    box(w*.5,2.57,a[2],w,4.96,3.058,L,1.26)
    for j in range(4):
        x=.097+j*(w-.334)/3
        box(x,.013,a[2],.162,.211,3.161,I,pale)
    for z in [a[2]+.038,a[2]+.951,a[2]+2.289,a[2]+3.014]:
        rim(w*.5,2.55,z,w+.14,5.17,.119,I,pale)
    box(-.061,2.59,a[2],.131,5.18,3.166,L,.642)
    for z in [a[2]+1.11,a[2]+2.23,a[2]+3.17]:
        box(-.142,2.58,z,.139,5.23,.149,I,trim)
    box(-.163,.136,a[2],.149,.228,3.817,I,trim)
    box(w*.49,-.037,a[2]+1.119,1.442,.102,1.114,I,rgb('332637'))
    for j in range(10):
        box(w*.49+(j-4.5)*.15,-.097,a[2]+1.124,.041,.052,1.174,I,trim)
    for u in [-.771,.771]:
        x=w*.49+u
        beam((x,-.817,a[2]+1.886),(x,-.086,a[2]+1.271),.046,I,trim)
    for j in range(13):
        x=w*.49+(j-6)*.14
        loft(rect(x,-.087,a[2]+2.191,.156,.099),rect(x,-.836,a[2]+1.858,.156,.088),C,.59)
    roof(w*.5,2.438,a[2]+3.038,w+1.34,6.191,1.71,False,1,True)
    world()
    # Nearer white fence with its low exposed stone sill.
    x,y,z=p(250,614,5.99)
    local(x,y,pi/2)
    rampart(-3.57,.26,7.23,.692,1.,z,.074)
    box(-3.57,.31,z,7.119,.576,2.482,L,1.341)
    roof(-3.57,.31,z+2.462,7.616,1.135,.59,False,0,True)
    world()

def build():
    world()
    high=stairs()
    storehouse()
    for front,rear,n in [((1290,393,268,5.11),(854,396,314,10.74),6),
                         ((836,348,288,10.73),(654,359,314,13.433),5),
                         ((646,336,283,13.52),(519,343,294,16.81),4)]:
        u,v,h,y=front; U,V,H,Y=rear
        parapet(p(u,v,y),p(U,V,Y),p(u,h,y),p(U,H,Y),n)
    rampart(0,35.31,46,31,1.19,high,.17)
    rampart(3.24,42.12,21.,17.,high,12.28,2.127)
    wall((-7.18,33.611),(13.74,33.611),12.3,1.712)
    rampart(3.531,34.662,8.34,11.18,high,9.11,1.41)
    wall((-.611,29.084),(7.647,29.084),9.11,1.15,False)
    rampart(.71,55.323,22.24,12.,8.21,19.62,2.544)
    wall((-10.34,49.37),(11.751,49.37),19.62,1.42)
    keep(1.054,56.12,19.62,6.11,5,1.761,False,-.524)
    for x,y,z in [(-6.43,37.21,12.3),(10.24,38.41,12.3),(5.761,33.6,9.142)]:
        home(x,y,z,4.16,4.11,-.37,1)
    tree(13.24,24.66,high,7.46)
    for j in [-1,1]:
        for y in [24.31,32.34]:
            home(j*17.38,y,high,6.54,5.93,0,1)
    return cam.lens(24)
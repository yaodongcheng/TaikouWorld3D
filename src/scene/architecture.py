import numpy as np, math, random, pickle
from math import sin,cos,pi,sqrt
from pathlib import Path
random.seed(516)
R=random.uniform
F=1460
H=5.25
def X(u,y):return (u-960)*y/F
def Z(v,y):return H+(540-v)*y/F
def P(u,v,y):return X(u,y),y,Z(v,y)
parts=[]
def start(section,name,cx=0,cy=0,angle=0):
 global vs,fs,ms,cs,tag,T
 vs=[];fs=[];ms=[];cs=[]
 tag=(section,name)
 T=(cx,cy,cos(angle),sin(angle))
def finish():
 if not fs:return
 a=np.array(vs,dtype='f')
 x,y,c,s=T
 a[:,0],a[:,1]=a[:,0]*c-a[:,1]*s+x,a[:,0]*s+a[:,1]*c+y
 parts.append((*tag,a,fs,ms,np.array(cs,dtype='f')))
def vadd(pts):
 n=len(vs);vs.extend(pts);return n
def face(ids,m,t=1):
 fs.append(ids);ms.append(m);cs.append(t if isinstance(t,tuple) else (t,t,t))
def poly(pts,m,t=1):
 face(tuple(range(len(vs),len(vs)+len(pts))),m,t);vs.extend(pts)
def loft(a,b,m,t=1,lid=True,base=True):
 n=vadd(a);vadd(b);l=len(a)
 if base:face(tuple(range(n+l-1,n-1,-1)),m,t)
 if lid:face(tuple(range(n+l,n+2*l)),m,t)
 for i in range(l):
  j=(i+1)%l;face((n+i,n+j,n+j+l,n+i+l),m,t)
def rect(x,y,z,w,d):
 return [(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z)]
def box(x,y,z,w,d,h,m='cedar',t=1):
 loft(rect(x,y,z,w,d),rect(x,y,z+h,w,d),m,t)
def beam(a,b,r,m='cedar',t=1,k=4,r2=None):
 dx,dy,dz=[j-i for i,j in zip(a,b)];f=math.hypot(dx,dy);l=math.hypot(f,dz)
 if l<.0001:return
 c,s=(dx/f,dy/f) if f else (1,0)
 def ring(p,w):
  return [(p[0]-w*(s*cos(phi)+c*dz/l*sin(phi)),p[1]+w*(c*cos(phi)-s*dz/l*sin(phi)),p[2]+w*f/l*sin(phi)) for phi in [(2*i+1)*pi/k for i in range(k)]]
 loft(ring(a,r),ring(b,r if r2 is None else r2),m,t)
def oval(x,y,z,w,d,h,m,t=1,n=8,q=5,rough=0):
 rings=[]
 for i in range(q):
  l=pi*((i+.25)/(q-.5)-.5);pts=[]
  for j in range(n):
   a=2*pi*(j+.23*(i%2))/n;r=cos(l)*(1+R(-rough,rough) if rough else 1)
   pts.append((x+w*r*cos(a),y+d*r*sin(a),z+h*sin(l)+h*(R(-rough,rough) if rough else 0)*.45))
  rings.append(pts)
 for i in range(q-1):loft(rings[i],rings[i+1],m,t,i==q-2,i==0)
def path(pts,r,m='cedar',t=1,k=4):
 for a,b in zip(pts,pts[1:]):beam(a,b,r,m,t,k)
G='granite';S='slate';L='lime';C='cedar';B='cloth';D=(.23,.26,.29)
def edge(a,b,z,r,m=S,t=1):beam((*a,z),(*b,z),r,m,t)
def rim(x,y,z,w,d,r,m=S,t=1):
 p=rect(x,y,z,w,d);path(p+[p[0]],r,m,t)
def rampart(x,y,w,d,z,h,batter=None):
 a=(h-z)*.32 if batter is None else batter
 loft(rect(x,y,z,w+2*a,d+2*a),rect(x,y,h,w,d),G,R(.88,1.03))
 box(x,y,h-.09,w+.12,d+.12,.14,'earth',1.11)
 rim(x,y,h,w,d,.114,'paving',1.16)
def wall(a,b,z,h,slots=True):
 x,y=a;u,v=b;l=math.dist(a,b);nx=(u-x)/l;ny=(v-y)/l
 def layer(bottom,top,w,d,m,t=1):
  def p(z,r):return [(xx+ny*r*j,yy-nx*r*j,z) for (xx,yy),j in [(a,1),(b,1),(b,-1),(a,-1)]]
  loft(p(bottom,w),p(top,d),m,t)
 layer(z,z+h,.38,.31,L)
 layer(z,z+.22,.415,.415,G,.73)
 layer(z+h-.14,z+h,.37,.37,C,.39)
 layer(z+h,z+h+.12,.65,.63,S,.55)
 layer(z+h+.12,z+h+.48,.65,.055,S,1)
 edge(a,b,z+h+.48,.105,S,.7)
 for j in (-1,1):edge((x-ny*j*.62,y+nx*j*.62),(u-ny*j*.62,v+nx*j*.62),z+h+.11,.063,S,1.36)
 if slots:
  for i in range(int(l/3)):
   f=(i+.5)/int(l/3);xx=x+f*(u-x);yy=y+f*(v-y)
   for j in (-1,1):
    pt=lambda e,o:(xx+e*nx-j*.378*ny,yy+e*ny+j*.378*nx,z+h*.57+o)
    poly([pt(-.32,0),pt(.32,0),pt(.32,.39),pt(-.32,.39)],B,D)
    for e in [-.2,0,.2]:beam(pt(e,0),pt(e,.39),.042,C,.52)
def roof(x,y,z,w,d,h,axis=False,gable=.32,fine=True,mat=S,tone=1):
 if axis:w,d=d,w
 def pt(u,v,k):return (x-v,y+u,z+k) if axis else (x+u,y+v,z+k)
 b=max(w*.21,w/2-d*.43);e=d*.5
 def p(s,t,k):
  return pt(s*(w/2*(1-k)+b*k),t*e*(1-k),h*(k*(.65+.35*k)+(.168*(abs(s*t)**5)+.035*abs(s)**4)*(1-k)**4))
 K=[0,.15,.39,.65,1];N=10 if fine else 6
 for side in (-1,1):
  for front in (True,False):
   def grid(j,k):return p(j,side,k) if front else p(side,j,k)
   for i in range(N):
    a=2*i/N-1;f=a+2/N
    for lo,hi in zip(K,K[1:]):
     if not front and lo>=.65:
      if not gable:poly([grid(a,lo),grid(f,lo),grid(f,hi)],mat,tone)
      continue
     poly([grid(a,lo),grid(f,lo),grid(f,hi),grid(a,hi)],mat,tone)
    pa,pb=grid(a,0),grid(f,0)
    down=lambda v:(v[0],v[1],v[2]-.18)
    poly([pa,pb,down(pb),down(pa)],mat,tone*.51)
    beam(pa,pb,.058,mat,tone*1.25)
    beam(down(pa),down(pb),.048,C,.48)
    poly([down(pb),down(pa),pt(0,0,-.21)],C,.4)
   if fine:
    count=max(4,round((w if front else d)/.32))
    for i in range(1,count):path([grid(i*2/count-1,k) for k in (K if front or not gable else K[:-1])],.037,mat,tone*1.23)
  for back in (-1,1):
   path([p(side,back,k) for k in K],.111,mat,tone*.85,6)
   beam(p(side,back,0),pt(side*(w/2+.13),back*(d/2+.09),h*.34),.108,mat,tone*.82,6,.071)
  if gable:
   k=.65;u=side*(w*.5*(1-k)+b*k);v=e*(1-k);k0=h*k*(.65+.35*k)
   for j in (-1,1):
    a=pt(u,v*j,k0);ap=pt(u+.22*side,0,h*1.18)
    poly([a,pt(u,0,k0),ap],C,.78);poly([a,ap,pt(side*b,0,h)],mat,tone)
    beam(a,ap,.11,L,.78);beam(pt(u,0,k0),a,.08,C,.48)
    beam(pt(u,v*j*1.25,k0-.05),pt(u+side*.25,0,h*1.24),.126,mat,tone*.82,6)
   beam(pt(side*b,0,h),ap,.11,mat,tone*.85)
 beam(pt(-b,0,h),pt(b,0,h),.15,mat,tone*.83,7)
 for j in (-1,1):beam(pt(j*b,0,h),pt(j*(b+.13),0,h+.32),.14,mat,tone*.69,6,.08)
def facade(x,y,z,w,d,h,n,wood=False):
 box(x,y,z,w,d,h,C if wood else L,.73 if wood else 1)
 for k in [0,.18,h*.38,h-.21,h-.03]:rim(x,y,z+k,w+.055,d+.055,.089,C,.62 if k else .38)
 for axis in [True,False]:
  W,E=(w,d) if axis else (d,w);count=max(2,round(n*W/w))
  for j in (-1,1):
   def sl(u,k,a,b,c,m,t,off=0):
    v=j*(E/2+off)
    box(x+u if axis else x+v,y+v if axis else y+u,z+k,a if axis else b,b if axis else a,c,m,t)
   for i in range(count+1):
    u=W*(i/count-.5);sl(u,.02,.095,.112,h-.04,C,.63)
    if i==count:continue
    u+=W/(2*count);a=W/count*(.47 if wood else .37)
    sl(u,h*.4,a,.07,h*.43,B,D,.036);sl(u,h*.385,a+.14,.18,.085,C,.51,.043)
    for l in [-.45,-.2,.04,.28,.46]:sl(u+a*l,h*.4,.038,.055,h*.43,C,.48,.095)
    if w>6:sl(u,h-.32,.18,.44,.18,C,.54,.11)
def dormer(x,y,z,w,h):
 for j in (-1,1):
  a=(x+j*w/2,y,z);b=(x,y,z+h)
  poly([a,(x,y,z),b],C,.5);poly([a,b,(x,y+h,z+h*.82),(x+j*w*.36,y+h,z+.35*h)],S)
  beam(a,b,.119,L,.94);beam((x+j*w*.36,y-.07,z),(x,y-.07,z+.71*h),.049,C,1.18)
  beam((x+j*w*.59,y-.1,z-.09),(x,y-.16,z+h+.18),.102,S,.71)
def balcony(x,y,z,w,d):
 box(x,y,z-.24,w,d,.23,C,.49)
 for side in (-1,1):
  for k in [0,.48,.91]:rim(x,y,z+k,w,d,.08,C,.71)
  for i in range(round(w/.5)+1):box(x+w*(i/round(w/.5)-.5),y+side*d/2,z,.076,.083,.94,C,.61)
  for i in range(round(d/.5)+1):box(x+side*w/2,y+d*(i/round(d/.5)-.5),z,.082,.082,.94,C,.61)
def turret(section,name,x,y,z,w,d,levels=2,height=2.65,fine=False,angle=0):
 start(section,name,x,y,angle)
 for i in range(levels):
  top=i==levels-1
  facade(0,0,z,w,d,height,max(3,round(w/1.9)),i==0 and levels==1)
  roof(0,0,z+height,w+1.54,d+1.55,w*(.245 if top else .157),False,top,fine)
  if not top and w>7:dormer(0,-d*.5-.48,z+height+.08,w*.22,1.14)
  z+=height+.91;w*=.8;d*=.81
 finish()


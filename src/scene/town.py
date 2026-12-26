from architecture import *
A='01  天守曲輪  |  Honmaru'
E='02  東郭  |  East ward'
W='03  西郭  |  West ward'
M='04  大手橋  |  Ote-bashi'
O='05  城下町  |  Outer town'
N='06  山河  |  Landscape'
J='07  行列  |  Retinue'
from hero import *
donjon(A)
start(A,'本丸石垣  •  upper terraces')
rampart(-13.78,108,15.26,15.01,9.25,Z(390,100.9))
rampart(-10,111,46,36,5.3,9.25)
rampart(-3,109,126,67,-1,5.3)
rampart(2.2,100,11,8,9.23,12.55)
for a,b in [((-65,76),(-39,76)),((-34,76),(1,76)),((7,76),(39,76)),((44,76),(59,76)),((-65,76),(-65,142)),((59,76),(59,142)),((-65,142),(59,142)),((-33,94),(-33,128)),((-33,128),(14,128)),((14,128),(14,94)),((-32,94),(-8.5,94)),((-3.5,94),(14,94))]:wall(a,b,5.32 if a[1] in [76,142] else 9.28,.75 if a[1]==94 else .28 if a==(7,76) else 1.92)
finish()

for x in [-60,58]:
 for y in [81,137]:turret(A,'隅櫓  •  north bailey',x,y,5.32,7,5,1,1.26)
def hall(section,name,x,y,z,w,d,h=3.1,angle=0,mat=S,fine=False):
 start(section,name,x,y,angle)
 box(0,0,z,w+.8,d+.65,.37,G)
 variant=int(abs(x)*7.5+abs(y)*1.74)%7
 facade(0,0,z+.33,w,d,h,max(3,int(w/2.3)),section!=A and variant!=5)
 e=z+.33+h
 if section==O and variant in [1,5,6]:
  roof(0,0,e,w+1.78,d+1.37,1.42,False,0,False,S)
  facade(.21,0,e+.61,w*.72,d*.78,1.86,4,variant==1)
  roof(.21,0,e+2.47,w*.72+1.72,d*.78+1.3,d*.33,False,1,False,mat)
 else:
  roof(0,0,e,w+1.85,d+1.98,min(d*.41,w*.29),False,variant!=2,fine,mat)
 if section==O:
  v=-d*.5;sz=min(w*.44,4.4)
  loft([(-sz,v-1.35,z+2.65),(sz,v-1.35,z+2.65),(sz,v,z+2.98),(-sz,v,z+2.98)],[(-sz,v-1.35,z+2.78),(sz,v-1.35,z+2.78),(sz,v,z+3.08),(-sz,v,z+3.08)],S,.81)
  tint=[(.13,.27,.39),(.57,.17,.12),(.8,.62,.34),(.21,.39,.32)][variant%4]
  for j in range(5):box((j-2)*.52,v-.52,z+1.93,.492,.041,.75,B,tint)
  for j in [-1,1]:
   box(j*(sz-.18),v-1.14,z,.12,.12,2.71,C,.52)
   oval(1.85*j,v-.67,z+2.25,.183,.183,.32,B,(.93,.42,.19))
 if section==A and w>11:
  dormer(0,-d*.5-.76,e+.11,3.25,1.45)
  box(0,-d*.5-.68,z+.22,w+.47,1.39,.21,C,.63)
 box(0,-d/2-.08,z+.3,2.05,.16,2.54,C,.46)
 for i in range(3):box(0,-d/2-.93+i*.25,z+i*.11,2.59,.36,.12,'paving')
 for j in [-1,1]:
  box(j*1.08,-d/2-.19,z+.3,.14,.14,2.52,C,.76)
 finish()
for x in [-46,32,47]:
 for y in [92,108,125]:hall(A,'御殿  •  palace residence',x,y,5.32,11,6,1.47 if x==47 and y==92 else 2.04,pi/2 if x<0 else 0)
hall(A,'奥御殿',-11,135,5.32,26,7,3)
hall(A,'渡櫓',-21,83,5.32,12,5,2.07)
hall(A,'長局',6,119,9.28,11,6,2.03)
# East bastion and gatehouse
start(E,'東石垣  •  river wall')
rampart(42.6,41.6,55,56,-.8,2.748,2.02)
rampart(18.29,58.4,8.16,10.44,-.41,5.44,1.24)
# sun-bleached sloped curb follows the stone edge, below the approach
for i in range(18):
 y=14+i
 def ledge(k,h):
  q=y+k
  z=2.804+max(0,32.4-q)*.013
  return [(15.019,q,z+h),(15.36,q,z+h)]
 loft(ledge(0,-.239)+ledge(1,-.239)[::-1],ledge(0,0)+ledge(1,0)[::-1],I,rgb('d4d6c8' if i%4 else 'c4ccc1'))
box(30.59,54.22,2.77,16.23,1.67,2.06,G,.91)
for a,b in [((22.6,54.2),(38.8,54.2)),((44.2,54.2),(69.7,54.2)),((15.6,63),(15.6,69)),((69.6,14),(69.6,69)),((15.7,14),(32.4,14)),((37.6,14),(69.6,14)),((16,69),(39,69)),((44,69),(69,69))]:wall(a,b,4.81 if a[1]==54.2 else 2.78,2.05 if a[1]==54.2 else 2.54,a[1]!=54.2)
finish()
east(E)
for x,y in [(21,19),(64,19),(63,63)]:turret(E,'防櫓',x,y,2.78,7,7,2)
for x in [35,49,62]:
 for y in [25,43]:hall(E,'武家屋敷',x+(3.1 if x==35 and y==43 else -3 if x==35 else 0),y,2.78,8 if x==35 else 10,7,2.87,0 if y==45 else pi, C if x==50 else S)
hall(E,'弓組番所',31,61,2.78,9,4,1.69)
hall(E,'東兵糧蔵',51,62,2.78,10,7)
# Western stonework and foreground angle, traced at the waterline
def bank(sec,name,outline,top,cover=0):
 start(sec,name)
 bottom=[(x,y,-.45) for x,y in outline]
 loft(bottom,top,G,.92)
 if cover:
  for a,b in zip(top,top[1:]):
   wall(a[:2],b[:2],a[2],cover,False)
 finish()
start(W,'西丸  •  gate court')
rampart(-41,42,45.6,55,-.62,3.13,1.22)
rampart(-14.5,53,9,33,-.65,3.13,1.1)
for a,b in [((-63,15),(-63,69)),((-63,15),(-37.6,15)),((-32.4,15),(-18.65,15)),((-63,69),(-39,69)),((-34,69),(-11,69)),((-10.6,45),(-10.6,69))]:wall(a,b,3.16,2.08)
finish()
west(W)
for x,y in [(-58,20),(-58,64),(-28,64)]:turret(W,'西櫓',x,y,3.16,7,7,2,2.24)
for x in [-50,-31]:
 for y in [28,48,61]:hall(W,'家老屋敷',x,y,3.16,9,7,3,pi if y==28 else 0)
hall(W,'厩',-23,51,3.16,11,6,2.15,0,S)
# Shore gate, low white corridor and side passages
start(A,'二の丸  •  lower enceinte')
rampart(1,72.03,21.3,7,-.41,3.21,.51)

rampart(-6.09,61.11,8.53,16.82,-.55,3.21,.65)
wall((-2.23,54.2),(-2.23,61.15),3.21,2.47)
finish()
lower(A)
# Timber bridge: slight plan skew, convex deck and paired cross-braced bents
start(M,'反橋  •  arched deck')
def deck(u,v,b=0):
 y=34-.52*u
 line=631-94.4*u+114.2*u*u+9.1*u**3
 return (-7.1+23.03*u,y+v,Z(line-4,y)+b)
for i in range(79):
 a=i/79;b=(i+.964)/79
 loft([deck(a,0,-.135),deck(b,0,-.135),deck(b,3.74,-.135),deck(a,3.74,-.135)],[deck(a,0),deck(b,0),deck(b,3.74),deck(a,3.74)],C,R(.86,1.22))
for i in range(38):
 a=i/38;b=(i+1)/38
 for v in [0,3.54]:
  def fascia(k):return [deck(a,v,k),deck(b,v,k),deck(b,v+.20,k),deck(a,v+.2,k)]
  loft(fascia(-.584),fascia(-.095),I,rgb(((['be9d6d','b99361','b79061','be9963','c6a677'][i%5] if a<.64 else 'b79660') if a>0.065 else 'be9d6d') if v==0 else 'ba9564'))
  beam(deck(a,v,-.593),deck(b,v,-.593),.063,I,rgb('242838'))
  beam(deck(a,v,-.174),deck(b,v,-.174),.084,I,rgb('2b2934'))
 if i>2:
  for n in range(3):
   u=a+(b-a)*(.13+.23*n)
   z=-.27-.09*n+.045*sin(i*11+n)
   seg(deck(u,-.016,z),deck(u+.004+.004*cos(i*3.1+n),-.016,z+.009),.012,'dfc793' if (i+n)%3 else '816340')
for v in [0,.82,1.89,2.92,3.74]:
 path([deck(i/30,v+(.112 if v==0 else 0),-.27) for i in range(31)],.099,I,rgb('684835'),4)
 if v in (0,3.74):
  for i in range(37):
   u=float(np.interp(i,[0,6,12,18,24,30,36],[0,.162,.335,.508,.681,.843,1]));r=.081 if i%6==0 else .041
   beam(deck(u,v),deck(u,v,.77),r,I,rgb('ad885d'))
   if (i-0)%6==0 and v==0:
    beam(deck(u,v,.78),deck(u,v,1.01),.078,C,.71,8,.052)
    oval(*deck(u,v,1.02),.081,.071,.092,I,rgb('b29166'))
  for h in ([.052,.333,.715] if v==0 else [.184,.583]):
   path([deck(i/35,v,h) for i in range(36)],.036 if h<.6 else .059,I,rgb('ae885e'))
finish()
start(M,'橋脚  •  cross bracing')
for u in [.164,.329,.505,.682,.844]:
 a=deck(u,.36,-.21);b=deck(u+(.022 if u<.5 else .018),3.68,-.21)
 seg(deck(u+.003,-.022,-.07),deck(u+.003,-.022,-.63),.061,'564b39')
 for x,y,z in [a,b]:
  beam((x,y,-.34),(x,y,.615),.246,I,rgb('c4c6bd'),5,.135)
  beam((x,y,.27),(x,y,z),.108,I,rgb('896748'))
 seg((a[0]-.112,a[1]-.21,.592),(a[0]+.118,a[1]-.21,.592),.054,'dddaca')
 for k in [.57,a[2]-.94]:edge(a[:2],b[:2],k,.094,I,rgb('1d3340'))
 for p,q in [(a,b),(b,a)]:beam((*p[:2],.48),(*q[:2],q[2]-.58),.061,I,rgb('1b2937'))
finish()

# Front quay and enclosing land
foreshore(O)
start(N,'水堀  •  moat')
poly([(-260,-189,0),(260,-189,0),(260,337,0),(-260,337,0)],'pond')
for x in [-165,165]:box(x,74,-1.2,170,454,3,'grass')
box(0,238,-1.19,480,168,3,'grass')
box(0,-113,-1.2,265,132,2.87,'grass')
box(0,40,-3.3,660,660,3.16,'grass')
finish()
def crossing(x,y,z,w,d,h):
 start(O,'木橋  •  crossing',x,y)
 for j in [-1,1]:
  for i in range(9):
   v=d*(i/8-.5);k=z+(h-z)*i/8
   beam((w/2*j,v,k-.2),(w/2*j,v,k+.81),.093)
   if i%2==1:beam((w/2*j,v,-.24),(w/2*j,v,k),.136)
  for u in [-.13,.43,.76]:beam((w/2*j,-d/2,z+u),(w/2*j,d/2,h+u),.104)
 loft([(-w/2,-d/2,z-.26),(w/2,-d/2,z-.26),(w/2,d/2,h-.26),(-w/2,d/2,h-.26)],[(-w/2,-d/2,z),(w/2,-d/2,z),(w/2,d/2,h),(-w/2,d/2,h)],C)
 finish()
crossing(-36.5,72.52,3.2,4.12,6.41,5.41)
crossing(41.5,72.38,2.85,4.22,6.54,5.43)
crossing(35,12.8,1.91,3.85,2.74,2.84)
crossing(-35,13.2,1.91,3.85,3.3,3.24)
crossing(4,72.9,3.32,4,5.9,5.42)
for x in [-71,-56,-41,-26,-11,11,26,41,56,71]:
 for y in [-8,-28,-44]:
  hall(O,'町家  •  machiya',x+R(-.89,.89),y+R(-.54,.54),1.5,R(7.3,11.62),R(4.9,6.45),R(2.27,4.66),pi if y!=-28 else 0,random.choice([S,S,C]))
for x in [-96,96]:
 for y in range(6,145,18):hall(O,'町屋敷',x,y,1.83,12,7,2.32,pi/2)
for x in [-49,49]:
 for y in [2,-35]:turret(O,'火の見櫓',x,y,1.54,6,6,2)
# Pines, outer mountains
def tree(x,y,z,size):
 h=size
 beam((x,y,z),(x+.19,y,z+h*.84),h*.043,C,.45,6,h*.015)
 for i in range(6):
  a=i*2.4;f=.45+.092*i;q=(1-f)*.62*h
  xx=x+cos(a)*q;yy=y+sin(a)*q
  beam((x,y,z+h*(f-.16)),(xx,yy,z+h*f),h*.021,C,.5,5,h*.01)
  r=h*(.22-.012*i)
  oval(xx,yy,z+h*f,r,r*.95,r*.87,'leaves',R(.68,1.22),9,5,.28)
  for j in [-1,1]:
   oval(xx+.52*r*j,yy-.33*r,z+h*f+.26*r,r*.71,r*.79,r*.63,'leaves',R(.64,1.39),7,4,.31)
start(N,'松林  •  gardens')
for x,y,z in [(-5,89,5.32),(9,91,5.32),(-24,41,3.18),(-10,56,3.2)]:
 for j in range(3):tree(x+R(-2,2),y+R(-2,2),z,R(2.75,4.52))
for z,x1,x2,ys in [(3.17,-52,-24,[18,41,55]),(2.8,24,67,[18,51,66]),(5.33,-58,55,[87,130]),(1.54,-75,78,[-17,-37]),(1.81,-84,84,[161,167])]:
 for y in ys:
  for x in np.arange(x1,x2,6.4):
   if abs(x)<7 or min(abs(x-v) for v in [-36,-26,-12,21,35,41])<2.5:continue
   if not (y>40 and abs(x/y)<.78):tree(x+R(-1,1),y+R(-.65,.65),z,R(3.6,7.51))
for s in [-1,1]:
 for y in range(-48,165,5):tree(s*R(81,87),y,1.8,R(4.6,9.2))
finish()
grove(N)
start(N,'遠山  •  foothills')
for i in range(85):
 a=i*2*pi/85;r=R(259,312)
 oval(cos(a)*r,73+sin(a)*r,-7,R(39,65),R(38,55),R(13,22),'mist',(.43,.61,.66),12,7,.14)
finish()
# Sky hemisphere beyond all terrain
start(N,'空  •  sky')
oval(0,65,0,670,670,630,'mist',1,64,36)
finish()
from march import march
march(J)
from details import details
details(A,W,E,O,N,tree)

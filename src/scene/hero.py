from architecture import *
# Survey of individual architectural landmarks. Local timber dimensions stored in metres.
I='paint'
def rgb(hexcode,mul=1):
 return tuple(min(1.15,int(hexcode[i:i+2],16)/255*mul) for i in [0,2,4])
def seg(a,b,r,col,k=4):beam(a,b,r,I,rgb(col),k)
def fill(v,col):poly(v,I,rgb(col))
def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def pr(u,v,d):return P(u,v,d)
def trace(a,b,r,c):
 seg(P(*a),P(*b),r,c)
def patch(points,col):
 fill([P(*p) for p in points],col)
def slip(a,b,low,high,col,r=.0):
 fill([(*p,z) for p,z in [(a,low),(b,low),(b,high),(a,high)]],col)
 if r:seg((*a,high),(*b,high),r,'647485')
def pf(x1,x2,v1,v2,y,c):
 depth=.085
 box(X((x1+x2)/2,y),y+depth/2,Z(v2,y),X(x2,y)-X(x1,y),depth,(v2-v1)*y/F,I,rgb(c))
def castleBody(l,r,t,b,y,d,slots,tw=False,shift=0):
 # front, two receding gables, rear
 p=[P(l,b,y),P(r,b,y)];z=Z(t,y)
 a=[*p,(p[1][0]+shift,y+d,p[1][2]),(p[0][0]+shift,y+d,p[0][2])]
 loft(a,[(x,v,z) for x,v,_ in a],I,rgb('dedbd0' if tw else 'dedbd0'))
 pf(l,r,t,b,y-.022,'dedbd0' if tw else 'dedbd0')
 for side in [0,1]:
  f=a[side];g=a[3-side]
  slip(f[:2],g[:2],f[2],z,'dedbd0' if tw else 'dedbd0')
  for k in range(4):
   h=mix(f,g,k/4);seg(h,(*h[:2],z),.06,'7e929a')
   q=mix(f,g,(k+.31)/4);w=mix(f,g,(k+.55)/4)
   for drawer in [-1,1]:
    qx=(q[0]+drawer*.02,q[1]);wx=(w[0]+drawer*.02,w[1])
    slip(qx,wx,f[2]*.64+z*.36,f[2]*.2+z*.8,'4f6574')
  for h in [.04,.22,.87,1]:
   h=f[2]+(z-f[2])*h
   seg((*f[:2],h),(*g[:2],h),.085,'586977' if not tw else '668794')
 for x,top,w,h in slots:
  pf(x-w/2,x+w/2,top,top+h,y-.068,'647e88' if tw else '788998')
  pf(x-w/2,x-w/2+1.2,top,top+h,y-.09,'475965')
  if w>12:
   for j in [0,.25,.5,.75]:pf(x-w/2+j*w,x-w/2+j*w+.8,top,top+h,y-.109,'778f8e')
 for u in [l,r]:pf(u-.86,u+1.28,t,b,y-.143,'889795')
 for h,thick,c in [(t,3,'667c87' if tw else '83929d'),(b-1,2,'928777' if not tw else '749299')]:
  pf(l,r,h,h+thick,y-.116,c)
 for i in range(round((r-l)*.22)):
  u=l+3+i*4.5;pf(u,u+1.8,t,t+4,y-.145,'657c86' if tw else '7d8b96')
 # timbers on the back
 for j in range(max(3,len(slots))):
  x=mix(a[3],a[2],(j+.5)/max(3,len(slots)))[0]
  box(x,y+d+.018,a[0][2]+.32*(z-a[0][2]),.46,.082,.43*(z-a[0][2]),I,rgb('657481'))
 for k in [.12,.81]:seg((*a[2][:2],a[0][2]+k*(z-a[0][2])),(*a[3][:2],a[0][2]+k*(z-a[0][2])),.078,'746452')
def hipped(left,right,v,y,d,rl,rr,top,tower=False,shift=0,flair=8,cl=None):
 # scroll along an offset hip, both long roof slopes and both returns
 c=cl or ('6289a0' if tower else '839aab')
 hi='9bb8c3' if tower else 'a2b5c4'
 lo='466377' if tower else '607589'
 z=Z(v,y);h=Z(top,y+d*.5)
 a,b=X(left,y),X(right,y)
 r1,r2=X(rl,y+d*.5),X(rr,y+d*.5)
 e=flair*y/F
 def ridge(u):return (r1+(r2-r1)*u,y+d*.5,h)
 def point(u,side,k):
  f=(abs(u-.5)*2)**8
  dz=({327:.477,390:.653,468:.732}.get(v,0) if side else 0)
  if tower and v in (327,390,468) and not side:
   dz+=.19*u*f
  g=mix((a+(b-a)*u+shift*side,y+side*d,z+e*f-dz),ridge(u),k)
  return (*g[:2],g[2]-.31*e*sin(pi*k))
 for side in [0,1]:
  n=max(18,round((b-a)/.27))
  for i in range(n):
   u=i/n;w=(i+1)/n
   p=lambda f,k:point(f,side,k)
   for k1,k2 in [(0,.18),(.18,.54),(.54,1)]:
    fill([p(u,k1),p(w,k1),p(w,k2),p(u,k2)],c)
    seg(p(u,k1),p(u,k2),.038,hi if i%4 else lo)
   q,m=p(u,0),p(w,0)
   down=lambda g,k:(g[0],g[1],g[2]-k*y/F)
   fill([q,m,down(m,6),down(q,6)],lo)
   fill([down(q,6),down(m,6),((a+b)/2,y+d*.5,z-.18)],lo)
   seg(q,m,1.9*y/F,lo)
   seg(down(q,3.9),down(m,3.9),.86*y/F,hi)
   if i%3==0:beam(q,down(q,3),.81*y/F,I,rgb(hi),5)
  for j in [0,1]:
   pt=point(j,side,0);seg(pt,(pt[0]+(2*j-1)*.17,pt[1],pt[2]+(.138 if tower else .34)),.109,lo)
 for j in [0,1]:
  a0=point(j,0,0);a1=point(j,1,0)
  for i in range(18):
   u=i/18;w=(i+1)/18
   def q(t):
    pt=mix(a0,a1,t);return (*pt[:2],pt[2]-e*(1-abs(t*2-1)**5))
   fill([q(u),q(w),ridge(j)],c)
   seg(q(u),q(w),.11,lo);seg(q(u),ridge(j),.029,c)
   fill([q(u),q(w),((a+b)/2,y+d*.5,z-.18)],lo)
  for k in [0,1]:seg(point(j,k,0),ridge(j),.105,lo)
 seg(ridge(0),ridge(1),.107,lo)
 for j in [0,1]:
  p=ridge(j)
  seg(p,(p[0]+(2*j-1)*.13,p[1],p[2]+(.142 if tower else .36)),.115,lo)
def triangle(x,b,hw,ht,y,tw=False):
 def v(u,t,dy=0):return P(x+u*hw,b-t*ht,y+dy)
 a=v(-1,0);p=v(0,1);e=v(1,0)
 fill([a,p,e],'657083' if tw else '6e7a84')
 for j in [-1,1]:
  q=v(j,0);r=v(0,.86,1.58)
  fill([q,p,r,v(j*.84,.06,1.58)],'52687b')
  for f,c,w in [(.71,'b9ad96',.075),(.91,'576a83',.109),(1,'3b546d' if tw else '70869c',.112)]:
   seg(v(j*f,0,-.09),v(0,f,-.11),w,c)
  seg(v(j*.73,.105,-.18),v(0,.105,-.18),.07,'907e62')
 seg(a,e,.097,'566981');seg(p,v(0,1.08),.103,'415e79')
def donjon(sec):
 start(sec,'五層天守 | Tenshu')
 layers=[
 (651,860,365,389,100.6,15,[(676+32*i,368,14,9) for i in range(6)]),
 (675,857,319,347,101.6,13,[(693+37*i,328,7,12) for i in range(5)]),
 (697,831,267,307,102.1,11,[(711+33*i,277,8,13) for i in range(4)]),
 (717,826,225,261,103,9,[(728+23*i,242,7,9) for i in range(5)]),
 (743,815,151,218,104,7,[(753+18*i,164,7,11) for i in range(4)])]
 for i,(l,r,t,b,y,d,windows) in enumerate(layers):
  castleBody(l,r,t,b,y,d,windows,False,2.73 if i<3 else 2.05)
  for k in ([376,385] if i==0 else [341] if i==1 else [238,250] if i==3 else [161,173,191] if i==4 else [271]):
   pf(l,r,k,k+2.1,y-.21,'ae9985')
 for args in [(625,884,361,99.92,16,674,852,339),(652,882,316,100.7,14.2,695,837,294),(677,858,265,101,13,724,846,248),(705,847,222,102.3,10.4,746,816,201),(720,839,149,103.35,6.7,762,819,119)]:
  hipped(*args,shift=1.07,flair=6)
 # East gable returns. Triangular end caps, enclosed soffit and fluted tile courses.
 for f,g,h,j in [((850,267,101.49),(873,246,106.6),(887,299,110.1),(905,311,112)),((862,320,101.15),(885,311,106.8),(898,333,108),(914,341,111))]:
  a,b,c,d=map(lambda p:P(*p),[f,g,h,j])
  def offset(pt,x):return(pt[0]+x,pt[1],pt[2])
  fill([a,b,c],'526678')
  fill([a,c,d],'536d83')
  for m,n in [(a,b),(b,c),(c,d)]:
   tileRun(offset(m,-3.9),m,n,offset(n,-3.9),13,'61768c','7a8da2','435970',.036)
  fill([offset(a,-3.9),a,d,offset(d,-3.9)],'495b71')
  for m in [a,c]:
   seg(offset(m,.04),offset(b,.04),.119,'8998a5')
   seg(offset(mix(m,b,.12),.075),offset(mix(b,mix(a,c,.5),.19),.075),.069,'ac9d8d')
  seg(a,d,.118,'8297aa')
  seg(b,offset(b,-4.3),.139,'576b7e')
 # upper irimoya and return ridge
 patch([(800,144,103.21),(818,113,104.4),(833,144,103.89)],'465978')
 trace((800,144,103.21),(818,113,104.4),.121,'8ca9b6')
 trace((818,113,104.4),(833,144,103.89),.18,'627d96')
 for u in range(0,12):
  trace((740+5*u,144,103.17),(761+5*u,119,104.33),.064,'99b5c3' if u%2 else '6c829a')
 triangle(720,311,19,30,100.22);triangle(802,311,20,29,100.24)
 triangle(768,217,23,25,101.93)
 for v1,v2 in [(169,172),(184,190)]:pf(721,815,v1,v2,102.75,'838998')
 for i in range(13):pf(721+7.6*i,723.73+7.6*i,171,187,102.7,'9399a4')
 for u in [746,762,781,803]:
  pf(u,u+8,166,171,102.91,'625c57')
  pf(u-1,u+1,165,175,102.88,'d4cbba')
 for u in [723,758,793]:
  pf(u,u+7,241,251,102.77,'63717c')
 # walk-around veranda
 z=Z(190,102.85)
 box(X(769,102.85)+.9,107,z-.11,7.1,8.45,.2,I,rgb('7a858d'))
 for j in range(15):
  q=mix(P(815,188,102.7),P(852,210,112),j/14)
  seg(q,(q[0],q[1],q[2]+.99),.104,'6b7a87')
 for k in [0,1]:trace((815,190-k*17,102.7),(852,211-k*15,112),.113,'607186')
 patch([(859,387,100.6),(904,401,106),(918,455,106),(879,458,100.6)],'989d9b')
 # two rear leaves
 for u in [731,738,747,757,769,781,794,806]:
  pf(u,u+2,173,186,102.53,'717784')
 # Continuous floor and a matching rear balustrade
 corners=[P(721,190,102.7),P(815,190,102.7),P(852,211,112),P(760,211,112)]
 loft([(x,y,z0-.2)for x,y,z0 in corners],corners,I,rgb('697987'))
 for a,b in [(corners[2],corners[3]),(corners[3],corners[0])]:
  for i in range(14):
   x,y,z0=mix(a,b,i/13);seg((x,y,z0),(x,y,z0+1.15),.092,'748997')
  seg((a[0],a[1],a[2]+1.15),(b[0],b[1],b[2]+1.15),.112,'748997')
 # seat the balustrade above the roof and close the side return
 for q in [P(741,188,102.7),P(815,188,102.7)]:
  seg(q,(q[0],q[1],z-.63),.084,'6b767b')
 seg(P(721,190,102.7),P(815,190,102.7),.16,'7d8791')
 seg(P(815,190,102.7),P(852,211,112),.185,'72818a')
 box(-15,115.87,15.63,2.42,.15,1.53,C,.46)
 finish()
 start(sec,'小天守 | East annex')
 castleBody(906,1052,399,429,96.2,7.6,[(925+i*52,406,20,10) for i in range(3)],False,2.75)
 hipped(888,1080,395,95.8,8.3,912,1042,355,shift=2.75)
 triangle(1039,385,17,34,95.52)
 finish()
def east(sec):
 start(sec,'東三重櫓 | East watch')
 for l,r,t,b,y,d,holes in [
 (1345,1564,470,533,53,9.7,[1365,1406,1531]),
 (1365,1549,391,436,54.2,8,[1387,1425,1473,1524]),
 (1381,1513,326,374,55,6.4,[1406,1448,1490])]:
  castleBody(l,r,t,b,y,d,[(x,t+16,16 if t!=470 else 21,15 if t!=470 else 25) for x in holes],True,1.35)
  for z in [t+13,b-14 if t!=470 else b-21]:pf(l,r,z,z+2.1,y-.16,'688490')
  pf(l,r,t+9,t+13,y-.18,'829da7')
  if t!=470:pf(l,r,t+31,t+34,y-.18,'708c9a')
 for args in [(1323,1594,468,52.2,11.7,1368,1532,437),(1337,1573,390,53.5,9.47,1379,1504,372),(1362,1525,327,54.4,7.9,1414,1463,310)]:hipped(*args,tower=True,shift=1.1,flair=6)
 triangle(1438,309,31,44,54.1,True)
 box(17.63,52.31,5.37,3.07,2.04,2.27,I,rgb('dedbd0'))
 castleBody(1443,1511,470,528,51.1,1.97,[(1456+i*19,487,10,14) for i in range(3)],True)
 pf(1442,1512,509,529,50.82,'55524b')
 patch([(1423,478,51.68),(1442,474,50.86),(1442,527,50.86),(1423,535,51.68)],'dedbd0')
 for u in [1592,1703,1808,1912]:
  t=513+(u-1592)*.022
  pf(u-26,u+26,t,t+14,53.68,'526977')
  for i in range(10):pf(u-24+i*5,u-22+i*5,t+1,t+13,53.59,'3b535e')
 for x in [1444,1465,1489,1509]:pf(x,x+2,511,530,50.73,'313e47')
 pf(1435,1518,529,539,50.69,'2a454f')
 hipped(1422,1524,467,50.6,3.4,1461,1490,449,True)
 triangle(1473,451,29,31,50.38,True)
 for u in (1444,1464,1490,1510):trace((u,538,50.7),(u,558,52.93),.115,'344d58')
 finish()


def board(a,b,delta,col):
 fill([a,b,tuple(np.array(b)+delta),tuple(np.array(a)+delta)],col)
def tileRun(a,b,c,d,n,base,high,dark,rad=.035):
 fill([a,b,c,d],base)
 for i in range(n+1):
  u=i/n;pt=mix(a,b,u);q=mix(d,c,u)
  seg(pt,q,rad,high if i%5 else dark,5)
  if i%2==0:seg(pt,(pt[0],pt[1],pt[2]-.042),rad*1.48,dark,6)
 seg(a,b,rad*2.27,dark);seg(c,d,rad*1.75,dark)
def west(sec):
 start(sec,'大手曲輪 | West rampart')
 def base(u,v):return P(u,v,F*H/(v-540))
 # closed stone battered walls, with a vertical end return behind the gate
 def stone(a,b,c,d,kind):
  poly([a,b,c,d],G)
  for p,q in ([(c,d)] if kind=='return' else [(b,c),(c,d),(d,a)]):
   poly([p,q,(-19.1,q[1]+.66,q[2]),(-19.1,p[1]+.66,p[2])],'granite',1)
  board(a,b,(0,0,-.73),'455057')
 def parapet(a,b,du,dv,y2,y3,c1,c2,c3,col,tiles=48):
  q=P(du,c1,y2);m=P(dv,c2,y3)
  fill([a,b,m,q],col);seg(a,b,.035,'a1b6bd')
  board(q,m,(0,0,.118),'334658')
  a1=(q[0]-.25,q[1]+.14,q[2]+.681);b1=(m[0]-.25,m[1]+.14,m[2]+.45)
  tileRun(q,m,b1,a1,tiles,'475466','59697e','344456',.031)
  board(a1,b1,(-.32,.06,-.42),'425263')
  board(q,m,(0,.24,0),c3)
 p=base(-300,913);a=base(468,770);b=base(593,774);c=base(793,721);d=base(925,678)
 p0=P(-300,311,20.52);a0=P(473,452,32.16)
 stone(p,a,a0,p0,'body')
 parapet(p0,a0,-300,475,20.4,32.16,251,419,'46576b','dedbd0',104)
 # inset inner wall
 patch([(450,447,33),(453,592,33),(480,591,33),(477,451,33)],'4d5960')
 # masonry return
 q=P(445,569,31.53);r=P(570,569,31.53)
 stone(base(468,770),b,r,q,'return')
 stone(b,c,P(758,577,39.6),r,'return')
 stone(c,d,P(904,574,54.3),P(758,577,39.6),'return')
 pf(448,570,518,567,31.5,'dedbd0')
 tileRun(P(443,516,31.31),P(567,516,31.31),P(563,493,31.75),P(455,493,31.75),18,'516976','8599a2','334350')
 trace((454,492,31.72),(566,492,31.72),.044,'a3b4bb')
 patch([(570,568,31.48),(648,573,33.85),(647,521,33.85),(570,516,31.48)],'dedbd0')
 tileRun(P(566,516,31.36),P(650,523,33.82),P(631,505,33.99),P(563,493,31.79),12,'424b54','52616d','313e48')
 for u in range(455,563,6):
  trace((u,493,31.27),(u-6,513,31.21),.027,'778a92')
 trace((455,497,31.24),(561,498,31.24),.025,'344652')
 trace((443,517,31.13),(569,517,31.13),.043,'354c56')
 trace((456,493,31.13),(563,493,31.13),.037,'a2b3b5')
 # Gate cheeks and the dark sloping curtain
 patch([(708,573,37.86),(908,578,54.55),(903,523,54.55),(706,483,37.86)],'858782')
 patch([(710,502,37.79),(906,543,54.35),(905,527,54.35),(710,483,37.79)],'dedbd0')
 tileRun(P(707,488,37.69),P(906,528,54.1),P(901,516,54.4),P(704,467,37.9),44,'4d5b61','6b7780','35424a')
 patch([(710,568,37.22),(757,574,39.1),(755,545,39.1),(710,535,37.22)],'dedbd0')
 tileRun(P(707,536,37.05),P(765,549,39.15),P(748,530,39.36),P(705,515,37.28),9,'443d3a','564d45','392e2c')
 # courtyard paving and gate platform
 loft([(-18,35,-.24),(-9.9,34.5,-.24),(-6.87,40,-.24),(-8.3,55,-.24),(-19.3,55,-.24)],[(-18,35,3.15),(-10.15,34.5,3.15),(-7.1,40,3.15),(-8.73,55,3.15),(-19.3,55,3.15)],G,.64)
 finish()
 start(sec,'大手門 | Gable gate')
 a=P(645,632,33.54);b=P(709,625,37.57)
 for i in range(15):
  p=mix(a,b,i/15);q=mix(a,b,(i+1)/15)
  board(p,q,(0,0,2.57),['635044','584b42','67554c'][i%3])
  seg(p,(p[0],p[1],p[2]+2.58),.018,'382f2f')
 for i in (0,.5,1):
  p=mix(a,b,i);seg(p,(p[0],p[1],p[2]+3.32),.136,'3b3131')
  if i==.5:
   for j in [-1,1]:oval(p[0]+.13,p[1]+.26*j,p[2]+1.24,.045,.071,.145,I,rgb('b7ad8a'))
 top=P(648,515,33.51);end=P(707,527,37.45)
 seg(top,end,.095,'312f33')
 for u in (.105,.455,.562,.938):
  p=mix(top,end,u);seg(p,(p[0]+.01,p[1],p[2]-2.09),.042,'846e55')
 board(top,end,(0,0,.68),'dedbd0')
 tileRun(P(653,487,33.57),P(729,498,37.93),P(692,464,38.4),P(632,444,33.84),12,'434851','71747c','363941')
 triangle(631,484,26,39,33.32)
 for u in [616,647]:pf(u-1,u+3,479,520,33.13,'765337')
 pf(615,647,484,508,33.23,'dedbd0')
 pf(622,646,479,485,33.16,'c3a57a')
 for u in (613,647):pf(u,u+5,481,518,33.29,'785c45')
 for t in [.125,.45,.61,.907]:
  p=mix(top,end,t);q=(p[0]+.103,p[1]-.083,p[2]-.245)
  seg(q,(q[0],q[1],q[2]-1.99),.054,'362e2f')
 for u in [.123,.601]:
  p=mix(top,end,u);q=mix(top,end,u+.31)
  seg((p[0]+.098,p[1]-.082,p[2]-.218),(q[0]+.093,q[1]-.08,q[2]-.218),.05,'322a2b')
 box(-8.1,35.53,5.87,1.5,4.34,.46,C,.57)
 finish()
 start(sec,'西長屋 | Ridged hall')
 # Eave blocking used to seat the ridge
 patch([(272,312,30.1),(324,338,30.82),(594,417,43.49),(599,407,43.4)],'445269')
 # End gable and the long sweeping tiled flank
 box(-16.92,38.28,3.17,8.62,9.65,4.65,L,.52)
 patch([(149,298,30.14),(204,219,30.14),(271,299,30.14)],'464e5f')
 for hw,tip,c0 in [(74,220,'56687c'),(64,230,'b6a480'),(57,242,'706969')]:
  for j in [-1,1]:trace((202+j*hw,297,29.83),(202,tip,29.85),.059,c0)
 trace((138,292,29.8),(270,292,29.8),.067,'aea287')
 ll=P(205,224,30.34);rr=P(475,330,43.51)
 ne=P(301,306,29.89);fe=P(594,416,43.13)
 tileRun(ne,fe,rr,ll,35,'77889f','4a5973','43536a',.022)
 seg(ll,rr,.13,'40506a')
 for j in range(12):
  p=mix(ll,rr,j/12);q=mix(ll,rr,(j+.5)/12)
  seg((p[0],p[1],p[2]+.11),(q[0],q[1],q[2]+.12),.071,'526171')
 for j in range(27):
  p=mix(ll,rr,j/27);q=mix(ne,fe,j/27)
  p=(p[0]+.036,p[1]-.031,p[2]+.041)
  q=(q[0]+.036,q[1]-.031,q[2]+.041)
  seg(p,q,.033,'3a4761')
  seg(mix(p,q,.42+.3*sin(3*j)),mix(p,q,.48+.3*sin(3*j)),.035,'88919d')
 for p in [ll,rr]:
  seg(p,(p[0]+.045,p[1]-.052,p[2]+.25),.091,'394b61')
  seg((p[0],p[1],p[2]+.235),(p[0]-.139,p[1],p[2]+.318),.065,'445363')
 tileRun(P(87,306,29.79),P(300,318,29.63),P(259,295,29.78),P(136,290,29.78),31,'697a88','94a1a6','424e61',.042)
 path([P(96,309,29.61),P(232,326,29.55),P(272,322,29.52),P(299,308,29.52)],.041,I,rgb('c3c8bd'))
 patch([(457,440,36.7),(582,469,40.88),(580,491,40.88),(472,456,36.7)],'dedbd0')
 tileRun(P(472,494,35.7),P(564,500,39),P(536,470,39.22),P(468,456,35.7),13,'354254','606b77','333c4b')
 patch([(452,433,37.13),(574,465,42.89),(580,430,42.71),(474,397,37.15)],'dedbd0')
 patch([(292,321,30.31),(583,414,43.39),(578,471,43.39),(283,440,30.31)],'dedbd0')
 for x in [480,491,503,515]:pf(x,x+8,418+(x-480)*.17,442+(x-480)*.17,36.71,'3b4251')
 for i in range(22):
  t=i/22;u=483+i*2.0
  trace((u,452+(u-480)*.216,36.49),(u+2,452+(u-480)*.216,36.52),.037,'827352')
 trace((476,415,36.41),(526,422,36.52),.042,'86724d')
 trace((526,422,36.52),(526,453,36.52),.036,'79663f')
 patch([(575,404,42.20),(598,408,42.80),(620,407,43.89),(599,422,42.98),(574,429,42.14)],'405068')
 for yoff,c0,r0 in [(0,'3c4963',.141),(7,'657984',.073),(13,'816d51',.059)]:
  path([P(290,311+yoff,29.63),P(318,332+yoff,30.7),P(564,408+yoff,42.1),P(603,414+yoff,43.21),P(620,407+yoff,43.89)],r0,I,rgb(c0))
 tileRun(P(48,369,31.03),P(315,444,45),rr,ll,27,'526478','708090','394e61')
 patch([(315,444,45),(475,330,43.51),(594,416,43.13)],'586879')
 finish()
def foreshore(sec):
 start(sec,'汀石 | Broken granite paving')
 rampart(1,-21,158,66,-1.7,1.49,.56)
 box(0,9.77,1.48,158,2.39,.233,'loam',1)
 for i in range(-48,48):
  if -5<=i<=4:continue
  box(i*1.81,11.43,1.46,1.795,1.43,.334,'paving')
 # irregular joints follow the cut faces of the dressed stones
 a=[-175,235,439,613,825,1009,1196,1324,1380,1579,1762,2020]
 b=[-379,62,309,525,751,958,1191,1348,1404,1643,1849,2181]
 for i in range(len(a)-1):
  za=1.842-.000064*a[i]+R(-.009,.009)
  u=F*(H-za)/(406+i*1.64);v=F*(H-za)/(465+i*1.87)
  A=(X(a[i]+1,u),u,za);B=(X(a[i+1]-1,u),u,za)
  C0=(X(b[i+1]-2,v),v,za-.014);D0=(X(b[i]+1,v),v,za-.014)
  pts=[]
  for p,q in [(D0,C0),(C0,B),(B,A),(A,D0)]:
   for j in range(6):
    x,y,z=mix(p,q,j/6)
    pts.append((x+R(-.014,.014),y+R(-.009,.009),z+R(-.005,.005)))
  loft([(x,y,1.49) for x,y,z in pts],pts,'cut',rgb('ffffff'))
  for j in range(3):
   x,y,z=pts[random.randint(1,5)]
   seg((x,y,z),(x+R(-.14,.14),y+.163,z+.01),.008,'707979')
 finish()


def lower(sec):
 start(sec,'白壁蔵 | Storehouse')
 box(.56,63,3.25,22,5.2,1.64,L)
 pf(1175,1339,540,548,65.92,'dedbd0')
 pf(1192,1325,545,621,65.83,'dedbd0')
 pf(1193,1331,551,563,65.71,'91a6b2')
 pf(862,1245,553,649,60.27,'dedbd0')
 box(.4,61.62,-.32,22.6,2.32,2.04,G)
 for u in [936,1030,1108,1192]:pf(u-18,u+18,562,574,60.12,'7c806f')
 trace((900,548,59.74),(1248,560,59.74),.09,'6d7d7e')
 trace((896,551,59.75),(1247,563,59.75),.094,'b7bcae')
 tileRun(P(856,544,59.85),P(1269,553,59.85),P(1237,522,61.31),P(872,513,61.31),52,'93aabb','adc1c9','637589',.049)
 tileRun(P(855,544,59.84),P(1190,519,64),P(1171,486,66),P(829,477,66),26,'c3c8bd','b4c0bc','829398',.063)
 box(-1.26,66.72,3.26,19.68,5.27,3.28,L,.94)
 for l,r,c in [(702,846,'948673'),(934,1092,'ab9c81')]:
  y=75
  tileRun(P(l,473,y),P(r-11,476,y),P(r,449,y+1.7),P(l+17,447,y+1.7),17,c,'baad96','685c57',.085)
  triangle(r-9,475,13,25,y+.34)
 finish()
def grove(sec):
 start(sec,'松枝 | Canopy')
 def limb(a,b,r,k,pal):
  seg(a,b,r,'506d64')
  if k==0:
   for i in range(12):
    q=tuple(w+R(-r*6.6,r*6.6) for w in b)
    oval(*q,r*R(2.1,4.25),r*3,r*R(2.5,5.2),I,rgb(random.choice(pal)),5,3,.41)
   return
  for j in range(3):
   g=(j-.96);p=(b[0]+g*r*R(4,12),b[1]+r*R(-8,8),b[2]+r*R(2,16))
   limb(b,p,r*.655,k-1,pal)
 for x,y,z,h in [(25.8,56.2,2.8,3.83),(28.1,57,2.8,4.52),(29.7,57,2.8,2.76),(32.4,56,2.8,2.69),(34.4,56.2,2.8,2.66),(15.28,78,4.32,.15),(16.77,78,4.23,.21),(17.65,78,4.28,.19),(-4,82,5.33,3.17),(9,79,5.38,2.27)]:
  limb((x,y,z),(x,y,z+h),.112,3,['517f91','72a4a9','588588','87af9a'] if y<75 else ['63926c','8bb18e','699474'])
 finish()












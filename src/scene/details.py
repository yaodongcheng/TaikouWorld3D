from architecture import *
def portal(sec,x,y,z,wide=4.65):
 start(sec,'櫓門  •  guardhouse',x,y)
 for j in (-1,1):
  box(j*wide/2,0,z,.41,2.23,3.53,C,.55)
  for v in [-1,1]:
   box(j*wide/2,v,z,.55,.56,.45,G)
   box(j*wide/2,v,z+.42,.4,.43,2.98,C,.86)
   beam((j*wide/2,v,z+2.14),(j*(wide/2-.98),v,z+3.21),.154,C,.66)
 box(0,0,z+3.15,wide+2.2,2.2,.29,C,.45)
 facade(0,0,z+3.42,wide+1.82,2.14,1.56,4)
 roof(0,0,z+4.98,wide+3.04,3.7,1.28,False,1,True)
 finish()
def avenue(x,y,z,w,d,m='earth',t=1.23):
 box(x,y,z-.085,w,d,.118,m,t)
def steps(sec,x,y,z,w,d,h,angle=0):
 start(sec,'登城坂  •  stairs',x,y,angle)
 n=round(h/.185)
 for i in range(n):
  box(0,(i+.5)*d/n,z,w,d/n+.008,h*(i+1)/n,'paving',R(.78,1.06))
 for j in [-1,1]:
  for k in range(7):box(j*w/2,k*d/6,z+h*k/6,.15,.15,.85,C,.63)
  for e in [.35,.83]:beam((j*w/2,0,z+e),(j*w/2,d,z+h+e),.081,C,.79)
 finish()
def fence(a,b,z):
 count=round(math.dist(a,b)/2)
 for i in range(count+1):
  x,y=[u+(v-u)*i/count for u,v in zip(a,b)];box(x,y,z,.113,.113,1.27,C,.51)
 for k in [.26,.65,1.12]:edge(a,b,z+k,.085,C,.77)
def lantern(x,y,z):
 box(x,y,z,.52,.52,.17,G)
 box(x,y,z+.16,.19,.19,.77,G)
 box(x,y,z+.91,.47,.47,.14,G,.7)
 box(x,y,z+1.05,.38,.38,.37,B,(.94,.74,.43))
 for j in (-1,1):
  for k in (-1,1):box(x+.174*j,y+.174*k,z+1.05,.054,.054,.37,C,.49)
 loft(rect(x,y,z+1.42,.71,.71),rect(x,y,z+1.69,.14,.14),S)
 oval(x,y,z+1.76,.093,.093,.128,S)
def standard(x,y,z,red):
 box(x,y,z,.27,.27,.31,G)
 beam((x,y,z),(x,y,z+4.3),.066,C,.52,6)
 edge((x-.08,y),(x+1.02,y),z+4.14,.054,C,.56)
 for i in range(7):
  def p(k,t):return (x+.06+k*.12,y+.054*sin(k*1.4),z+4.11-t-.08*k/7)
  poly([p(i,0),p(i+1,0),p(i+1,2.97),p(i,2.97)],B,(.55,.11,.071) if red else (.115,.23,.34))
 for j in range(3):
  for v in [-.071,.071]:
   a=2*j*pi/3;beam((x+.48+.172*cos(a),y+v,z+3.39+.172*sin(a)),(x+.48+.172*cos(a),y+v+.016,z+3.39+.172*sin(a)),.14,L,1,10)
def details(A,W,E,O,N,tree):
 for sec,x,y,z in [(W,-35,15,3.19),(E,35,14,2.81),(E,41.5,54,2.81),(A,-36.5,76,5.35),(A,41.5,76,5.35),(A,4,76,5.35),(A,-6,94,9.3)]:
  if x not in (4,-6,41.5) or sec!=A:portal(sec,x,y,z)
  elif x==41.5:
   start(sec,'小門',x,y);box(0,0,z+2.05,6,.78,.28,S);finish()
 if False:
  start(sec,'棟門  •  low gate',x,y)
  for j in (-1,1):box(2.49*j,0,z,.37,1.04,3.31,C,.62)
  box(0,0,z+2.98,5.76,1.44,.41,C,.56)
  roof(0,0,z+3.39,6.49,2.5,.97,False,1,True)
  finish()
 steps(A,-6,85.7,5.35,4.2,7.67,3.96)
 steps(A,-15,125.3,9.3,3.4,9.91,6.38,pi)
 steps(A,12.92,100.1,9.3,2.51,5.32,3.34,pi/2)
 steps(E,26.98,58,2.8,2.24,4.44,2.72,pi/2)
 start(A,'本丸路  •  processional way')
 for x in [-36.5,41.5,4]:avenue(x,79.2,5.35,4.15,8.47)
 avenue(1.77,83.46,5.352,84.2,3.65)
 avenue(-5.94,97.2,9.3,4.12,8.21)
 avenue(-4,112,9.306,3.3,23.1)
 avenue(-10.57,125.23,9.308,16,3.47)
 for x in [-37.5,18.35]:avenue(x,108,5.358,3.19,49)
 for y in [80,84,95,99]:
  for j in [-1,1]:lantern(-6+j*2.64,y,9.3 if y>90 else 5.35)
 for x in [-56,-36,18,36]:
  for y in [106,124]:standard(x+15.5 if x==18 else x,y,5.35,x<0)
 finish()
 start(E,'武者道  •  routes through the baileys')
 for x in [-35,35]:avenue(x,5,1.5,3.16,12)
 for x,z in [(-35,3.18),(35,2.8)]:
  avenue(x,18.7,z,3.63,8)
  for j in [-1,1]:standard(x+j*3.66,17.32,z,x>0)
 avenue(42,35,2.8,53.5,4.76)
 avenue(41.47,42,2.806,4.36,55)
 avenue(-40.7,40,3.18,3.7,37)
 avenue(-38,55.76,3.183,9,3.3)
 avenue(-36.5,62.5,3.18,3.49,13.75)
 avenue(-41,36,3.187,41,4.3)
 for x in [27,37,47,57,65]:
  for j in [-1,1]:lantern(x,j*3.21+35,2.83)
 for y in [30.32,39.51]:
  for a,c in [(26.7,32),(34,39),(45,58),(61,67)]:fence((a,y),(c,y),2.8)
 for x in [-57,-46,-27]:
  for y in [33,39]:standard(x,y,3.18,True)
 for x in [30,47,63]:
  for y in [30,40]:standard(x,y,2.8,False)
 finish()
 start(O,'商店街  •  market')
 for y in [2,-18.19,-36.71]:
  avenue(0,y,1.502,157,4.35)
  for x in range(-73,74,9):
   if abs(x)>4:lantern(x,y+2.76,1.5)
 for x in [0,-63,63]:avenue(x,-21,1.505,4,65)
 for x in [-72,-55,-31,-19,14,27,53,69]:
  for y in [-2.77,-22.84]:
   for j in [-1,1]:
    for k in [-1,1]:box(x+1.6*j,y+.74*k,1.51,.082,.082,2.11,C,.67)
   box(x,y,2.32,3.4,1.3,.14,C)
   for i in range(8):
    u=x-1.96+i*.49
    col=(.61,.24,.135) if x%3 else (.21,.34,.43)
    poly([(u,y+.98,3.86),(u+.49,y+.98,3.86),(u+.49,y-1.1,3.37),(u,y-1.1,3.37)],B,col if i%2 else (.94,.87,.68))
    oval(u+.22,y,2.62,.208,.244,.209,C,R(.54,1.57))
 finish()
 start(N,'田畑と林  •  fields and hedges')
 for j in [-1,1]:
  avenue(j*86,52,1.804,3.96,200)
  for i in range(9):
   for k in range(4):
    x=j*(114+18*k);y=-35+i*21.7
    avenue(x,y,1.803,17.14,20.7,'grass',random.choice([(.73,.88,.65),(1.61,1.29,.64),(.95,1.15,.75)]))
    for u in range(8):avenue(x-7+u*2,y,1.836,.18,20.7,'grass',.59)
  for i in range(9):
   avenue(j*(9+17*i),175,1.81,16.36,22,'grass',R(.6,1.24))
 for k in range(320):
  x,y=random.choice([((1 if k%2 else -1)*R(101,110),R(-45,152)),(R(-166,166),R(185,211)),(R(-167,167),R(-93,-63)),(R(-165,165),R(154,162))])
  h=R(3.7,9.1)
  oval(x,y,1.9+h*.44,h*.44,h*.43,h*.58,'leaves',R(.54,1.02),8,5,.27)
 finish()









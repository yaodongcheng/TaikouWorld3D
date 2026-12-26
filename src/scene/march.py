from hero import *
def march(sec):
 def man(x,y,z,k,rider=False):
  step=[-.143,.11,-.106,.13,.089][k%5]
  def p(i,j,l):return (x+i,y+j,z+l)
  def cone(a,b,r,r2,c):beam(p(*a),p(*b),r,I,rgb(c),9,r2)
  coat='296748' if rider else ['274252','2e4655','264757','314652'][k%4]
  hl='98c890' if rider else '5e8a9c'
  for side in [-1,1]:
   hip=(0,.094*side,.88)
   knee=(-.203,.363*side,.51) if rider else (step*side*.55-.047,.083*side,.443)
   foot=(-.131,.375*side,.23) if rider else (step*side,.094*side,.072)
   cone(hip,knee,.147,.108,'31383c')
   cone(knee,foot,.093,.051,'19262b')
   if not rider:
    cone((0,.104*side,.79),(step*side,.103*side,.16),.111,.114,'2e383e' if side>0 else '283541')
    cone((-.061,.094*side,.72),(step*side-.086,.114*side,.19),.038,.052,'41494b')
   oval(*p(foot[0]-.034,foot[1],foot[2]-.028),.139,.072,.055,I,rgb('24292c'),8,5)
  cone((.01,0,.755),(-.031,0,1.29),.152,.13,coat)
  cone((.005,0,.76),(0,0,.94),.185,.15,coat)
  cone((0,0,.882),(0,0,.966),.18,.188,'222a2c')
  cone((-.052,0,1.31),(-.057,0,1.43),.064,.067,'735736')
  for side in [-1,1]:
   shoulder=(-.05,.149*side,1.244)
   elbow=(-.083 if rider else -.012-step*side*.42,.173*side,1.03)
   palm=(-.343 if rider else elbow[0]-.113,.165*side,.995 if rider else .913)
   cone(shoulder,elbow,.091,.114,coat)
   cone(elbow,palm,.095,.059,coat)
   cone((-.113,.187*side,1.25),(elbow[0]-.076,elbow[1]*1.1,1.051),.046,.053,hl)
   oval(*p(*palm),.061,.047,.056,I,rgb('9a8361'),8,4)
  oval(*p(-.074,0,1.46),.106,.096,.129,I,rgb('82654c'),10,6)
  oval(*p(-.026,0,1.477),.103,.106,.121,I,rgb('262f32'),9,5)
  cone((-.067,0,1.532),(-.079,0,1.627),.243,.064,'776b57')
  cone((-.066,0,1.51),(-.067,0,1.534),.223,.245,'443d37')
  seg(p(-.308,-.05,1.527),p(-.084,-.05,1.627),.024,'ccba8e')
  for i in range(3):
   seg(p(-.132+i*.035,-.13,1.22),p(-.105+i*.041,-.168,.993),.013,hl)
   if not rider:seg(p(-.082+i*.041,-.184,.75),p(-step-.089+i*.053,-.208,.213),.014,'61615b')
  seg(p(-.214,-.087,1.526),p(-.104,-.087,1.38),.01,'c7ac82')
  seg(p(-.21,-.186,1.02),p(.321,-.19,.684),.021,'232427')
  seg(p(-.092,-.19,1.013),p(-.059,-.192,.927),.019,'aa9065')
  seg(p(-.152,-.127,1.219),p(-.13,-.189,.944),.012,hl)
 def steed(x,y,z,k):
  def p(i,j,l):return (x+i,y+j,z+l)
  def muscle(u,v,r,t,c):beam(p(*u),p(*v),r,I,rgb(c),10,t)
  bay='5f5233' if k==1 else '594d35'
  for j in [-1,1]:
   for side in [-1,1]:
    f=side*j
    q=.104*f*(1 if k==1 else -.71)
    hip=(.529*j,.178*side,1.229);knee=(.557*j+q-.092*j,.186*side,.805)
    hock=(.604*j+q,.185*side,.51)
    ankle=(.553*j+.112*f,.193*side,.154+(.12 if k==1 and f==1 else 0))
    foot=(ankle[0]-.044,ankle[1],ankle[2]-.123)
    muscle(hip,knee,.183,.106,bay)
    muscle(knee,hock,.117,.062,'57452a')
    muscle(hock,ankle,.066,.039,'3a3028')
    muscle(ankle,foot,.048,.077,'292729')
    seg(p(hip[0]-.116,hip[1]-.089,1.21),p(hock[0]-.05,hock[1]-.05,.506),.021,'86734c')
  oval(*p(.025,0,1.236),.829,.304,.325,I,rgb(bay),14,8)
  for j in [-1,1]:oval(*p(.507*j,0,1.23),.318,.288,.365,I,rgb(bay),12,7)
  for j in [-1,1]:
   for r in range(5):
    seg(p(j*.55-.16+.031*r,-.226-.014*r,1.46),p(j*.55-.22+.042*r,-.257-.012*r,1.24-.06*sin(r)),.022,'978456' if r%3 else 'b49961')
  muscle((-.463,0,1.157),(-.83,0,1.824),.286,.132,bay)
  muscle((-.758,0,1.79),(-1.083,0,1.438),.16,.094,bay)
  oval(*p(-1.067,0,1.441),.115,.116,.095,I,rgb('27271f'),10,5)
  path([p(-.478,0,1.51),p(-.63,0,1.76),p(-.816,0,1.856),p(-.926,0,1.77)],.071,I,rgb('292a20'))
  for side in [-1,1]:
   muscle((-.842,.088*side,1.796),(-.905,.109*side,1.982),.042,.011,'4d4028')
   for i in range(4):
    path([p(.735,.03*side,1.406),p(.88,.061*side,1.214),p(.963,.075*side,.832),p(1.13+.023*i,.064*side,.59),p(1.204+.021*i,.051*side,.545+.033*i)],.038,I,rgb('2b2e26'))
   oval(*p(-.94,.141*side,1.734),.032,.019,.028,I,rgb('151c1e'))
   path([p(-1.077,.115*side,1.478),p(-.828,.188*side,1.822),p(-.6,.201*side,1.591)],.018,I,rgb('b7a05b'))
   path([p(-1.035,.113*side,1.462),p(-.66,.217*side,1.564),p(-.236,.19*side,1.708)],.018,I,rgb('272a21'))
   seg(p(-.993,.138*side,1.632),p(-.818,.154*side,1.513),.023,'907647')
   seg(p(.327,.29*side,1.442),p(.572,.272*side,1.044),.025,'a07d3a')
   seg(p(-.691,.262*side,1.404),p(-.809,.134*side,1.73),.043,'a28649')
  box(x,y-.013,z+1.281,.691,.627,.21,I,rgb('263d3d'))
  oval(*p(0,0,1.481),.42,.33,.129,I,rgb('393126'))
  man(x,y,z+.833,k,True)
 for i,u in enumerate([1447,1530,1675,1768,1796,1828,1861]):
  y=35.46 if i==0 else (35.28 if i==1 else 30.94)
  z=2.806 if i>1 else 3.052 if i==0 else 2.906
  x=X(u,y)
  start(sec,('騎馬 | Mounted guard ' if i in [1,2] else '足軽 | Foot guard ')+str(i))
  if i in [1,2]:steed(x,y,z,i)
  else:man(x,y,z,i)
  finish()
  parts[-1][2][:,2]=z+(parts[-1][2][:,2]-z)*[.901,.959,.843,.821,.817,.814,.822][i]






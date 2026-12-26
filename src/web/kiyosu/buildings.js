const oak=0x97765b,dark=0x503c30,pine=0x76533a,rice=0xdaba78,ivory=0xdfcdaa
const wood=(x,y,z,w,h,d,c=oak,rx=0,ry=0,rz=0)=>box(x,y,z,w,h,d,c,'wood',rx,ry,rz)
function barrel(x,z,r=.28,y=0){
 const h=r*2.35
 round(x,y+h/2,z,2*r,h,2*r,0xb68850,'wood')
 for(const v of [.18,.78])round(x,y+v*h,z,2*r+.018,.037,2*r+.018,0x423223)
 round(x,y+h+.005,z,1.72*r,.02,1.72*r,0x372e23)
 shade(x,z,3*r,3*r)
}
function bale(x,y,z){
 round(x,y+.25,z,.5,.74,.5,0xc8a563,'flat',0,0,PI/2)
 for(const dx of [-.24,.24])round(x+dx,y+.25,z,.52,.045,.52,0x835e34,'flat',0,0,PI/2)
}
function lantern(x,y,z){
 round(x,y,z,.32,.48,.32,0xe0ac60)
 for(let i=-3;i<=3;i++)round(x,y+i*.077,z,.33,Math.abs(i)===3?.065:.009,.33,0x392319)
}
function awning(x,y,z,w,c){
 wood(x,y,z,w+.18,.06,.07,dark)
 for(let j=0;j<5;j++){
  const u=x+(j-2)*w/5
  box(u,y-.34,z,w/5-.023,.68,.032,c)
  box(u,y-.62,z+.022,w/5-.023,.019,.012,ivory)
  for(let k=0;k<5;k++)round(u+Math.cos(k*1.257)*.068,y-.31+Math.sin(k*1.257)*.068,z+.024,.063,.012,.063,ivory,'flat',PI/2)
 }
}
function roof(w,d,lo,hi,straw=false,tile=false){
 const dw=w/2+.48,depth=d/2+.53,rise=hi-lo,ang=Math.atan2(rise,depth),len=Math.hypot(depth,rise)
 const col=tile?0x50565a:straw?0xbaa16c:pick([0x847466,0x73665d,0x8c7761,0x716052])
 for(const side of [-1,1]){
  const a=side*ang
  wood(0,(lo+hi)/2,side*depth/2,dw*2,straw?.32:.14,len+.12,col,a)
  for(let i=0;i<=Math.floor(w/.38);i++){
   const x=(i/Math.floor(w/.38)-.5)*w
   wood(x,(lo+hi)/2-.13,side*depth/2,.083,.12,len+.16,dark,a)
  }
  for(let j=1;j<=5;j++){
   const y=hi-rise*j/5,z=side*depth*j/5
   wood(0,y+.105,z,2*dw,.063,.08,tile?0x494f54:pine)
   if(!tile&&!straw)for(let x=-dw+.45;x<dw;x+=1.15)ball(x,y+.18,z,.26,.155,.24,0x6d6861)
  }
  for(const i of [-1,1])wood(i*dw,(lo+hi)/2,side*depth/2,.13,.28,len+.25,dark,a)
  wood(0,lo-.04,depth*side,dw*2+.15,.17,.16,dark)
 }
 wood(0,hi+.1,0,dw*2+.4,.25,.28,tile?0x343e46:dark)
 // Closed gable ends, with a central king post and collar beams.
 for(const i of [-1,1]){
  for(let k=0;k<10;k++)box(i*w/2,lo+(k+.5)*rise/10,0,.095,rise/10+.02,depth*2*(1-k/10),0xb7a484)
  wood(i*(w/2+.04),lo+rise*.48,0,.16,rise,.14,dark)
  wood(i*(w/2+.05),lo+.48,0,.16,.14,depth*1.46,dark)
 }
}
function building(row,index){
 const [type,name,e,n,a,access]=row,[,m,l,hi]=town.kits[type]
 const w=m*town.bay,d=l*town.bay,f=d/2
 const h={A:3.58,B:4.42,C:2.87,D:3.71,E:2.47,F:5.12}[type]
 const id=index+1,open=access==='内',shed=access==='棚'
 origin(e,-n,-a*rad)
 const door=new V(0,0,f+1.05).applyMatrix4(world)
 sites.push({id,name,access,x:door.x,z:door.z,desc:row[6]})
 shade(0,0,w*1.7,d*1.7)
 if(id===12)return dyer(w,d,hi)
 const base=pick([0x775941,0x876549,0x725646,0x765443]),plaster=pick([ivory,0xc8b594,0xd1c7ac,0xb9af9a])
 const side=(x,z,b,t)=>{wall(x,z,b,t);wood(x,.69,z,b,1.36,t,base);box(x,(h+1.3)/2,z,b,h-1.28,t,plaster)}
 if(open||shed){
  side(0,-f,w,.14)
  for(const k of [-1,1]){
   side(k*w/2,0,.16,d)
   if(!shed)side(k*(w+2)/4,f,(w-2)/2,.16)
  }
  box(0,.025,0,w,.05,d,0x9a8066,'soil')
  if(open){
   for(const k of [-1,1]){
    const bw=w/2-1.2
    wood(k*(w/2-bw/2),.135,0,bw,.23,d-.38,0xbb9960)
    wall(k*(w/2-bw/2),0,bw,d-.38)
    for(let j=-2;j<=2;j++)wood(k*(w/2-bw/2),.26,j*1.23,bw,.024,.045,0x36372b)
    for(let j=0;j<3;j++)wood(k*(w/2-.45),.53+j*.65,-.2,.75,.08,d-.95)
    for(let j=0;j<5;j++)for(let t=0;t<3;t++){
     const color=pick([0xa37642,0x633a29,0xc3b59a,0x374458,0x617174])
     box(k*(w/2-.46),.7+t*.65,-2.3+j*1.05,.61,.23,.85,id===12?color:pine,'wood')
    }
   }
   lantern(0,2.04,-1.95)
   const light=new T.PointLight(0xffcc83,9,5)
   light.position.copy(new V(0,1.95,-1.8).applyMatrix4(world));scene.add(light)
  }
 }else{
  wall(0,0,w,d)
  wood(0,.72,0,w,1.46,d,base)
  box(0,(h+1.37)/2,0,w,h-1.34,d,plaster,'lime')
 }
 for(const k of [-1,1]){
  for(let j=0;j<=l;j++){
   const z=-f+1.8*j
   wood(k*w/2,h/2,z,.17,h+.15,.18,dark)
   box(k*w/2,.14,z,.28,.28,.32,0x9b907a,'rock')
  }
  for(const y of [.2,1.4,h-.21])wood(k*w/2,y,0,.2,.15,d+.22,dark)
  if(h>3.4){
   wood(k*w/2,2.73,0,.2,.2,d+.28,dark)
   for(let j=0;j<l*8;j++)wood(k*(w/2+.026),.81,-f+.1125+.225*j,.055,1.13,.215,j%3?base:pine)
   wood(0,2.74,k*f,w+.3,.21,.23,dark)
  }
  for(const y of [.18,1.18,h-.21]){
   if(k===1&&(open||shed)&&y<2)continue
   wood(0,y,k*f,w+.2,.14,.19,dark)
  }
 }
 for(let j=0;j<=m;j++){
  const x=-w/2+1.8*j
  if((!open&&!shed)||Math.abs(x)>=.9-.01)wood(x,h/2,f,.145,h,.16,dark)
  wood(x,h/2,-f,.14,h,.16,dark)
 }
 if(!shed){
  if(h>3.4){
   const top=h-.28,low=2.89
   for(let j=0;j<m;j++){
    const x=(j-(m-1)*.5)*town.bay
    const shutter=type==='D'||(j+id)%4===0
    wood(x,(top+low)/2,f+.035,1.71,top-low,.09,shutter?base:0x231d1a)
    const count=shutter?7:13
    for(let i=0;i<count;i++)wood(x+1.65*((i+.5)/count-.5),(top+low)/2,f+.11,
     shutter?.219:.057,top-low,.076,i%4?base:pine)
    for(const y of [low,top])wood(x,y,f+.15,1.81,.087,.099,dark)
    if(h>4)wood(x,(top+low)/2,f+.16,1.68,.072,.086,dark)
   }
  }
  for(let j=0;j<m;j++){
   const x=-w/2+1.8*(j+.5)
   if(Math.abs(x)<.98&&open)continue
   const door=Math.abs(x)<.1||j===1&&m%2===0
   const y=door?1.14:1.62
   wood(x,y,f+.1,1.65,door?2.18:1.08,.065,door?0x392d25:0x251f1a)
   for(let k=-5;k<=5;k++)wood(x+k*.146,y,f+.16,.054,door?2.18:1.08,.044,base)
   for(const dy of [-.53,.53])wood(x,y+dy,f+.17,1.7,.064,.07,oak)
  }
  const eave=h>3.4?2.67:2.32
  wood(0,eave+.14,f+.59,w+.6,.12,1.52,base,.19)
  wood(0,eave,f+1.32,w+.67,.12,.13,dark)
  wood(0,eave-.1,f+1.08,w+.15,.16,.15,dark)
  for(let x=-w/2;x<=w/2+.1;x+=.36)wood(x,eave+.03,f+.59,.083,.1,1.58,dark,.19)
  for(const k of [-1,1]){
   const x=k*(w/2-.13)
   wood(x,eave/2,f+1.09,.16,eave,.16,pine)
   wood(x,eave-.33,f+.82,.11,.127,.8,base,.83)
   wall(x,f+1.09,.14,.14);shade(x,f+1,.85,.85)
   box(x,.08,f+1.09,.26,.16,.26,0x847861,'rock')
  }
 }else for(const x of [-w/2,-1.8,1.8,w/2])wall(x,f,.2,.2)
 roof(w,d,h,hi,type==='C',type==='F'||id===30)
 if(access==='景')return
 if(open||[5,8,17,22,23,24].includes(id)){
  awning(0,2.56,f+1.19,Math.min(4.41,w*.73),id===1?0x763729:pick([0x705043,0x635c42,0x6c4940,0x405752]))
  lantern(-w/2+.51,2.16,f+.86)
 }
 if(shed){
  for(let j=0;j<3;j++){bale(-2.6,.04,-1+j*.65);barrel(2.5,-1+j*.74,.31)}
  return
 }
 if(access==='檐'||id===12){
  const u=id===12?1.67:0,b=id===12?1.16:w*.7
  wood(u,.38,f+.64,b,.66,.87,pine);wall(u,f+.64,b,.88)
  wood(u,.73,f+.64,b+.14,.085,1.03,oak)
  if(id===17){
   box(.5,1,f+.56,1.2,.35,.7,0x302923,'rock')
   for(let j=0;j<9;j++)ball(range(0,1),1.19,f+.6,.28,range(.13,.34),.31,0xff8d31,'glow')
  }else if(id===21||id===22){
   for(let j=-1;j<=1;j++)bale(j,.79,f+.67)
  }else for(let j=0;j<Math.floor(b/.31);j++){
   const x=u-b/2+.18+j*.31
   if(id===12||id===10)round(x,1.05,f+.66,.27,.89,.27,pick([0x486583,0x8f4837,ivory,0x82764e]),'flat',1.02)
   else round(x,.88,f+range(.38,.87),.26,range(.18,.39),.26,pick([rice,oak,pine]))
  }
 }
 if(id===21||id===1||id===8||id===12){
  barrel(-w/2+.55,f+.58,.32)
  wall(-w/2+.55,f+.58,.67,.67)
 }
}
town.rows.forEach(building)
origin()


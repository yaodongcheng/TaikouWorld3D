// A finite assault. Logic runs at the projectile clock rate, rendering samples it.
const ranks=geos.map(g=>batch(g,false,true)),arms=[0,1,2].map(kind=>batch(weapon(kind)))
const troops=[],guards=[],reserve=[],lanes=[],arrows=[],contacts=[],nocked=[]
const battle={started:false,volleys:0,released:0,landed:0,arrowHits:0,blocks:0,blows:0,shocked:0,down:0,retired:0,relief:0}
let nextVolley=0,nextClash=0,nextStep=0,nextSwing=0
function post(x,z,team,clip,hand=0,role='line'){
 const a={id:troops.length,x,z,team,role,hand,clip,hp:3,yaw:team?0:pi,
  since:-between(0,1.1),until:0,due:Infinity,next:0,speed:0,last:null,lod:undefined}
 troops.push(a);return a
}
for(const side of [-1,1])post(side*station,3.031,0,'ready',-1,'winch')
for(const [x,z] of [[-4.7,1.3],[4.45,3.97],[5.74,.64],[-4.8,-6.37],[2.97,-6.6],[6.87,-7.8],[-2.6,-4.7]]){
 const a=post(x,z,0,'pike',1,'escort');a.yaw+=between(-.26,.26)
}
for(let i=0;i<44;i++){
 const x=(i%2?-1:1)*(6.5+Math.floor(i%12/2)*1.62)+between(-.28,.28)
 const a=post(x,9-10*Math.floor(i/12)-between(0,8),0,'run',i%3?1:0,'infantry')
 a.speed=between(2.6,3.4);a.stop=-33.6+Math.floor(i/12)*-1.45+4.9
 reserve.push(a)
}
// Each pair holds a separate strip of the foreground outside the gate.
for(let i=0;i<16;i++){
 const x=-22.5+i*2.38,hand=i%3===0?1:0
 const blue=post(x,between(-34,-30.1),0,hand?'pike':'ready',hand)
 const red=post(x+between(-.3,.3),between(-39.56,-38.91),1,'ready',0)
 const secondBlue=post(x+.19,blue.z+2.74,0,hand?'ready':'pike',1-hand)
 const secondRed=post(x-.18,-41.35,1,'pike',1)
 lanes.push({blue,red,secondBlue,secondRed,reach:hand?1.93:1.49,turn:i%2,next:0,done:false})
}
for(const x of [-30,-28,-20.6,-18.3,-15.9,-13.4,-11,-8.5,-6.2,-3.8,-1.5,.91,3.2,5.55,7.9,10.27,19.65,22,24.3,26.5]){
 const a=post(x,-44.86,1,'bow',2,'archer')
 a.drawing=false;a.volley=Infinity;a.hp=1
 guards.push(a)
}
function frameFor(a){
 const c=clips[a.clip],f=(time-a.since)*60
 if(a.clip==='bow'&&!a.drawing)return 0
 return a.until||!a.hp?clamp(f,0,c.n-1):f%c.n
}
function play(a,name,duration=0){
 if(!duration&&a.clip===name&&!a.until)return
 a.last=strideRow(a,clips[a.clip])+Math.floor(frameFor(a))
 a.clip=name;a.since=time;a.lastContact=-1;a.until=duration?time+duration:0;a.due=Infinity
}
function startAssault(){
 if(battle.started)return
 battle.started=true;nextVolley=time+.24
 cue('charge',xyz(-2,1,-5),.78,.96)
}
// Loose snow covers the legs. Only solid ground and platforms support the skeleton.
const altitude=a=>a.role==='archer'?5.51:a.role==='winch'?0:height(a.x,a.z)
const placeOf=(a,lift=0)=>xyz(a.x,altitude(a)+lift,a.z)
function hurt(a,amount){
 if(!a.hp)return
 a.hp=Math.max(0,a.hp-amount)
 play(a,a.hp?'hurt':a.id%2?'fallBack':'fallSide',a.hp?.87:Infinity)
 a.drawing=false;a.volley=Infinity;a.speed=0
 if(!a.hp){
  battle.down++
  if(a.role==='archer')battle.retired++
 }
}
function shock(p){
 // Distance from the actual impact, including height. Low misses do not clear the wall.
 let sound=false
 for(const a of troops){
  if(!a.hp||a.z>-32)continue
  const d=placeOf(a,1).distanceTo(p)
  if(d>6.25)continue
  battle.shocked++
  if(a.role==='archer'&&d<=3.8){
   hurt(a,1);a.recoil=time
   if(!sound){cue('fall',placeOf(a),1.15,.94);sound=true}
  }else{
   play(a,'hurt',.92);a.volley=Infinity;a.drawing=false
  }
 }
}
function approach(a,b,dt,range){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
 a.yaw=Math.atan2(dx,dz)
 if(d>range+.04){
  play(a,a.hand?'charge':'run')
  traverse(a,dt,2.82,d-range,dx/d,dz/d)
 }else play(a,a.hand?'pike':'ready')
}
function fight(l,dt){
 for(const [front,back] of [['blue','secondBlue'],['red','secondRed']]){
  const a=l[front],b=l[back]
  if(!b)continue
  if(time>=b.until&&b.clip==='hurt')play(b,b.hand?'pike':'ready')
  if(!a.hp&&time-a.since>1.12){
   l[front]=b;l[back]=null;l.turn=b.team;l.done=false
   l.reach=l.blue.hand||l.red.hand?1.91:1.49
   battle.relief++
  }
 }
 const {blue,red}=l
 if(!blue.hp||!red.hp){
  const a=blue.hp?blue:red
  if(a.hp&&time>=a.until&&!(!blue.hp?l.secondBlue:l.secondRed)){
   if(!l.done){l.done=true;l.stop=a.z+(a.team?2.4:-2.4)}
   approach(a,{x:a.x,z:l.stop},dt,.1)
  }
  return
 }
 for(const a of [blue,red]){
  const b=a.team?blue:red
  if(a.due-time<=.19&&a.due-time>.18&&time>=nextSwing&&camera.position.distanceToSquared(placeOf(a))<24*24){
   cue('blade',placeOf(a,1.2),.5,a.hand?.89:.99);nextSwing=time+.19
  }
  if(time>=a.due){
   a.due=Infinity
   if(Math.hypot(a.x-b.x,a.z-b.z)<l.reach+.41){
    const block=b.clip==='guard'
    if(block){play(b,'parry',.43);battle.blocks++}
    else{hurt(b,1);battle.blows++}
    contacts.push({p:placeOf(b,1.18).lerp(placeOf(a,1.32),.34),born:time})
    if(time>=nextClash){
     cue(block?'parry':b.hp?'armor':'fall',placeOf(b,1),block?.54:.74,between(.91,1.04));nextClash=time+.135
    }
   }
  }
  if(!a.hp||!b.hp||time<a.until)continue
  approach(a,b,dt,l.reach)
 }
 if(!blue.hp||!red.hp||time<l.next||time<blue.until||time<red.until||
  Math.hypot(blue.x-red.x,blue.z-red.z)>l.reach+.06)return
 const a=l.turn?red:blue,b=l.turn?blue:red
 play(a,a.hand?'stab':'cut',1.44)
 a.due=time+(a.hand?36:28)/60
 if(rand()<.35)play(b,'guard',.79)
 l.turn=1-l.turn;l.next=time+between(1.59,2.16)
}
const arrowStick=new T.InstancedMesh(new T.CylinderGeometry(.019,.014,1,5),standard({color:0x422113}),96)
const arrowTip=new T.InstancedMesh(new T.ConeGeometry(.042,.17,5),standard({color:0xb2a386,metalness:.47}),96)
const arrowFeather=new T.InstancedMesh(new T.BoxGeometry(.078,.19,.025),standard({color:0xefe1bd}),96)
for(const obj of [arrowStick,arrowTip,arrowFeather]){obj.frustumCulled=false;scene.add(obj)}
function loose(a){
 const b=a.target,from=placeOf(a,1.37)
 from.x+=.84*Math.sin(a.yaw);from.z+=.84*Math.cos(a.yaw)
 const life=.56+Math.hypot(from.x-b.x,from.z-b.z)/31
 const tx=b.x+between(-1,1),tz=Math.max(b.stop,b.z-b.speed*(b.pace??1)*life)+between(-.9,.9)
 const to=xyz(tx,snowFloor(tx,tz)+.09,tz)
 arrows.push({from,to,b,born:time,life,rise:3.5+life*1.93,landed:false})
 if(battle.released%5===0)cue('loose',from,.74,.98)
 battle.released++
}
function archery(){
 if(time>=nextVolley&&targets.some(t=>!t.hits)){
  const targetsLeft=reserve.filter(a=>a.hp)
  if(targetsLeft.length){
   battle.volleys++
   for(const [i,a] of guards.entries()){
    if(!a.hp||time<a.until)continue
    a.target=targetsLeft[(i*7+11*battle.volleys)%targetsLeft.length]
    a.volley=time+between(.02,.49)
   }
  }
  nextVolley=time+6.2
 }
 for(const a of guards){
  if(!a.hp)continue
  if(time>=a.volley){
   a.volley=Infinity
   a.yaw=Math.atan2(a.target.x-a.x,a.target.z-a.z)
   if(a.id%7===0)cue('draw',placeOf(a,1.4),.45,1.06)
   play(a,'bow',3.67);a.drawing=true;a.due=time+62/60
  }
  if(time>=a.due){loose(a);a.due=Infinity}
  if(time>=a.until){play(a,'bow');a.drawing=false}
 }
 for(let i=arrows.length-1;i>=0;i--){
  const r=arrows[i],b=r.b,age=time-r.born
  if(!r.landed&&age>=r.life){
   r.landed=true;battle.landed++
   if(b.hp&&Math.hypot(b.x-r.to.x,b.z-r.to.z)<.71){
    battle.arrowHits++;hurt(b,3);cue('armor',r.to,.23,.84)
   }
  }
  if(age>r.life+8)arrows.splice(i,1)
 }
}
const strings=new T.InstancedMesh(new T.CylinderGeometry(.006,.006,1,4),standard({color:0xbf9966}),guards.length*2)
strings.frustumCulled=false;scene.add(strings)
// Reuse the exact matrix samples used by the bow mesh, including cross-fades.
function bowString(a,y,row,next,mix){
 const at=(k,x,z)=>{
  const v=xyz(x,0,z)
  const point=r=>v.clone().applyMatrix4(new M().fromArray(dataTarget,(58*r+k)*16))
  return point(row).lerp(point(next),mix).applyAxisAngle(up,a.yaw).add(xyz(a.x,y,a.z))
 }
 const left=at(56,.2,-.92),right=at(56,.2,.92),hand=at(57,0,0)
 const mid=left.clone().lerp(right,.5)
 const f=(time-a.since)*60
 if(a.drawing&&f>=12&&f<62){
  mid.lerp(hand,smooth(12,25,f))
  const arrow=at(56,0,0).sub(mid)
  arrow.y+=.036
  arrow.normalize()
  nocked.push({from:mid,to:mid.clone().add(arrow),born:time-1,life:1,rise:0})
 }
 for(const tip of [left,right]){
  const dir=tip.clone().sub(mid)
  o.position.lerpVectors(mid,tip,.5);o.scale.set(1,dir.length(),1)
  o.quaternion.setFromUnitVectors(up,dir.normalize());o.updateMatrix()
  strings.setMatrixAt(strings.count++,o.matrix)
 }
}
function drawArrows(){
 strings.instanceMatrix.needsUpdate=true
 for(const mesh of [arrowStick,arrowTip,arrowFeather]){mesh.count=arrows.length+nocked.length;mesh.instanceMatrix.needsUpdate=true}
 arrows.concat(nocked).forEach(({from,to,born,life,rise},i)=>{
  const t=clamp((time-born)/life),dir=to.clone().sub(from)
  dir.y+=4*rise*(1-2*t);dir.normalize()
  o.quaternion.setFromUnitVectors(up,dir);o.scale.setScalar(1)
  o.position.lerpVectors(from,to,t).addScaledVector(dir,-.5);o.position.y+=4*rise*t*(1-t)
  o.updateMatrix();arrowStick.setMatrixAt(i,o.matrix)
  o.position.addScaledVector(dir,.55);o.updateMatrix();arrowTip.setMatrixAt(i,o.matrix)
  o.position.addScaledVector(dir,-.92);o.updateMatrix();arrowFeather.setMatrixAt(i,o.matrix)
 })
}
function advanceBattle(dt){
 turnWinch()
 for(const a of reserve){
  if(!a.hp||time<a.until)continue
  if(!battle.started&&a.z<=a.stop+5.5){play(a,a.hand?'pike':'ready');continue}
  if(a.z>a.stop){
   if(a.clip!=='run')play(a,'run')
   traverse(a,dt,a.speed,a.z-a.stop,0,-1)
   if(time>nextStep&&a.z>-9){cue('step',placeOf(a),.37,.97);nextStep=time+.23}
  }else play(a,a.hand?'pike':'ready')
 }
 for(const a of troops)if(a.role==='escort'){
  if(phase==='swing'&&elapsed>.55)play(a,'guard')
  else if(phase!=='air'||flight>.53)play(a,'pike')
 }
 if(!battle.started)return
 archery()
 for(const lane of lanes)fight(lane,dt)
 while(contacts.length&&time-contacts[0].born>.29)contacts.shift()
}
function company(){
 strings.count=0;nocked.length=0
 for(const b of batches)b.g.instanceCount=0
 for(const a of troops){
  const y=altitude(a),d=camera.position.distanceTo(xyz(a.x,y,a.z))
  const k=animationLOD(1/Math.max(1,d),[.108,.042],a.lod,.08)
  a.lod=k
  if(a.role==='winch'){
   const f=winchTurns*crankFrames%crankFrames
   ranks[k].push(a,y,crankStart+Math.floor(f),crankStart+(Math.floor(f)+1)%crankFrames,f%1)
   continue
  }
  const clip=clips[a.clip],f=frameFor(a),offset=strideRow(a,clip),first=offset+Math.floor(f)
  let next=offset+(a.until?Math.min(clip.n-1,Math.floor(f)+1):(Math.floor(f)+1)%clip.n),w=f%1
  if(a.last!==null&&time-a.since<.135){next=a.last;w=1-smooth(0,.135,time-a.since)}
  ranks[k].push(a,y,first,next,w)
  if(a.hp||time-a.since<.39){
   arms[a.hand].push(a,y,first,next,w)
   if(a.hand===2)bowString(a,y,first,next,w)
  }
 }
 for(const b of batches)b.body.needsUpdate=b.motion.needsUpdate=true
 drawArrows()
}

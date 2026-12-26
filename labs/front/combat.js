const combatTrace=globalThis.location?.search?.includes("trace=1")?createEventTrace(1024):null
// Keep the legacy tolerance and iteration policy. Gameplay owns priority and damage.
const sweepQuery=createSweep(),contactOut={}
const sweepOptions={tolerance:.001,iterations:48,projected:false}
function sweep(old,blade,prev,zone,r){
 // Reject only when the full swept intervals are separated on a world axis.
 const margin=r+zone.r+sweepOptions.tolerance
 const a=old[0],b=old[1],c=blade[0],d=blade[1],p=zone.p
 if(Math.min(a.y,b.y,c.y,d.y)>Math.max(prev.y,p.y)+margin||
    Math.max(a.y,b.y,c.y,d.y)<Math.min(prev.y,p.y)-margin||
    Math.min(a.x,b.x,c.x,d.x)>Math.max(prev.x,p.x)+margin||
    Math.max(a.x,b.x,c.x,d.x)<Math.min(prev.x,p.x)-margin||
    Math.min(a.z,b.z,c.z,d.z)>Math.max(prev.z,p.z)+margin||
    Math.max(a.z,b.z,c.z,d.z)<Math.min(prev.z,p.z)-margin)return
 const hit=sweepQuery(contactOut,
  {a0:old[0],b0:old[1],a1:blade[0],b1:blade[1],radius:r},
  {a0:prev,b0:prev,a1:zone.p,b1:zone.p,radius:zone.r},sweepOptions)
 if(hit.status==='hit')return {t:hit.t,point:new V(hit.ax,hit.ay,hit.az),zone:zone.n}
}
function contact(a,b){
 if(!a.active||a.hit||b.safe||!b.hp||!a.hp)return
 let result
 a.blades.forEach((blade,i)=>b.zones.forEach((zone,j)=>{
  const h=sweep(a.old[i]||blade,blade,b.prevZones[j]?.p||zone.p,zone,a.arm.radius)
  if(h&&(!result||h.t<result.t))result=h
 }))
 if(!result)return
 const dir=b.at.clone().sub(a.at).normalize()
 const frontal=dir.dot(forward(b.yaw))<-.22
 const blocked=(b.kind==='guard'||b.kind==='block')&&frontal
 const big=a.heavy||a.s===0||a.w===3
 const damage=Math.round(a.arm.damage*a.form.power*(a.heavy?1.54:1)*(1+.41*a.level)*(result.zone==='头'?1.14:1))
 return {a,b,dir,blocked,big,damage,...result}
}
function resolve({a,b,dir,blocked,big,damage,point,zone}){
 if(combatTrace)combatTrace.record(Math.round(clock/step),"contact",{team:a.team,instance:a.anim.instance,zone,blocked,damage,point:point.toArray()})
 a.hit=true
 // A short guard entry window redirects one elite attack. Holding guard
 // beyond it still blocks, and ordinary soldiers cannot trigger a counter.
 const fresh=!b.guardUsed
 if(blocked)b.guardUsed=true
 if(blocked&&fresh&&a.hp&&b.kind==='guard'&&b.timer<.14&&b.ki>=4){
  drain(b,4);drain(a,big?34:23)
  enter(b,b.id(2064),1.8)
  if(a.ki>0)enter(a,a.id(2066),1.04);else breakGuard(a)
  feedback=a.ki?'弹开 · 反击':'弹开 · 破防'
  effect('parry',b,point);freeze=.094;shake=.08
  return
 }
 const cost=Math.round((damage*.81+9)*b.form.guard)
 if(blocked){
  drain(b,cost)
  if(!b.ki)breakGuard(b)
  else enter(b,b.id(big?2066:2064),1.28)
  if(!big&&a.hp&&a.kind==='attack'){
   enter(a,a.id(2064),1.06);a.push.addScaledVector(dir,-2)
  }
 }else{
  if(!(practice&&!b.team))b.hp=Math.max(0,b.hp-damage)
  drain(b,big?16:7)
  const side=Math.sin(angle(dir)-b.yaw)
  if(!b.hp)enter(b,'3661/'+(Math.abs(side)>.72?30333:Math.cos(angle(dir)-b.yaw)<0?30128:30132))
  else if(!b.ki)breakGuard(b)
  else enter(b,'3661/'+(big?30012:Math.abs(side)>.56?side>0?30014:30016:30002),1.18)
 }
 b.push.addScaledVector(dir,blocked?1:big?4.3:2.1)
 feedback=blocked?b.ki?'格挡  −'+cost:'破防':zone+'  −'+damage
 effect(blocked?'guard':zone==='胸'||zone==='头'?'armor':big?'crush':'cut',b,point)
 freeze=blocked?.048:big?.083:.044
 shake=big?.088:.045
}
function bounds(a){
 if(stage)return constrain(a)
 for(const axis of ['x','z'])a.at[axis]=clamp(a.at[axis],-7.6,7.6)
}
function separate(a,b){
 bounds(a);bounds(b)
 if(!a.hp||!b.hp)return
 const d=a.at.clone().sub(b.at),gap=.79-d.length()
 if(gap<=0)return
 if(!d.lengthSq())d.x=1
 d.normalize()
 a.at.addScaledVector(d,gap/2);b.at.addScaledVector(d,-gap/2)
 bounds(a);bounds(b)
 const extra=.79-a.at.distanceTo(b.at)
 if(extra>0){a.at.addScaledVector(d,extra);bounds(a);b.at.addScaledVector(d,-Math.max(0,.79-a.at.distanceTo(b.at)));bounds(b)}
}
function brain(a,b,dt){
 if(!b.hp||!a.hp||dummy){a.think=0;a.plan=null;a.ai='静止';a.queue.clear();return neutral()}
 const diff=b.at.clone().sub(a.at),dist=diff.length(),r=a.arm.engage
 // Delay both perception and selection. No access to the other command buffer.
 const sense=a.observed??=[]
 sense.push({time:clock,attack:b.kind==='attack',active:b.active,ki:b.ki})
 while(sense.length>1&&sense[1].time<clock-.19)sense.shift()
 const seen=sense[0]
 if(seen.active)a.counter=clock+.68
 if((a.think-=dt)<=0||!a.plan){
  const chance=Math.random()
  a.think=.15+Math.random()*.17
  if(!a.side||Math.random()<.14)a.side=Math.random()<.5?1:-1
  function plan(name,z=0,x=0,guard=false){
   a.ai=name;a.plan={z,x,guard}
  }
  if(a.ki<26){
   plan('退步调息',-1,a.side*.3,dist<1.75&&seen.attack)
  }else if(seen.attack&&dist<2.7&&chance<.63&&a.free){
   if(chance<.20){
    plan('侧闪',-.35,a.side);enqueue(a,'evade')
   }else{plan('架刀',0,0,true);a.think=.39}
  }else if(dist>r+.32)plan('迫近',1,dist>4?0:.14*a.side)
  else if(a.kind==='attack'){
   plan('追击')
   if(a.frame>clips[a.key].window[0]&&chance<.56&&a.ki>36&&!a.queue.length)enqueue(a,'light')
  }else if(a.free&&(clock<a.counter||chance<.43||seen.ki<20)){
   plan(clock<a.counter?'反击':'进攻')
   enqueue(a,Math.random()<.27?'heavy':'light')
   a.think=.32
  }else if(chance<.59)plan('拉开',-1,.26*a.side)
  else if(chance<.74)plan('守势',0,a.side,true)
  else{
   plan('游走',0,a.side)
   if(a.free&&Math.random()<.23)enqueue(a,'stance',Math.floor(Math.random()*3))
  }
 }
 const {z,x,guard}=a.plan
 return {lock:true,move:forward(angle(diff)+Math.atan2(x,z)).multiplyScalar(Math.min(1,Math.hypot(z,x))),guard,walk:dist<r+1.15}
}
const neutral=()=>({lock:true,move:new V()})
let clock=0,freeze=0,shake=0,practice=false,dummy=false,feedback='',player,enemy
const step=1/120
function tick(input){
 if(stage&&(cleared||defeat)){if(!enemy.hp){update(enemy,player,neutral(),step);pose(enemy)}return}
 if(freeze>0){freeze-=step;return}
 clock+=step
 const ai=brain(enemy,player,step)
 update(player,enemy,input,step);update(enemy,player,ai,step)
 separate(player,enemy)
 pose(player);pose(enemy)
 const hits=[contact(player,enemy),contact(enemy,player)].filter(Boolean)
 for(const h of hits)resolve(h)
 movementSound(player);movementSound(enemy)
 if(stage)progress()
}


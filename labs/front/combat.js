const combatTrace=globalThis.location?.search?.includes("trace=1")?createEventTrace(1024):null
// Elite spheres preserve the original trajectories. Infantry uses joint capsules.
function contact(a,b){
 if(!a.active||a.hit||b.safe||!b.hp||!a.hp)return
 const result=sweepEdges(a.blades,a.old,b.prevZones,b.zones,a.arm.radius)
 if(!result)return

 const dir=b.at.clone().sub(a.at).normalize()
 const blocked=guardFacing(b.kind==='guard'||b.kind==='block',-dir.dot(forward(b.yaw)),.22)
 const big=a.heavy||a.s===0||a.w===3
 const damage=Math.round(a.arm.damage*a.form.power*(a.heavy?1.54:1)*(1+.41*a.level)*(result.zone==='头'?1.14:1))
 return {a,b,dir,blocked,big,damage,...result}
}
function resolve({a,b,dir,blocked,big,damage,point,zone}){
 const tick=Math.round(clock/step),instance=a.anim?.instance??a.sequence,before=b.hp
 if(combatTrace)combatTrace.record(tick,"contact",{team:a.team,instance,zone,blocked,damage,point:point.toArray()})
 a.hit=true
 // A short guard entry window redirects one elite attack. Holding guard
 // beyond it still blocks, and ordinary soldiers cannot trigger a counter.
 const fresh=!b.guardUsed
 if(blocked)b.guardUsed=true
 if(defenseResult(blocked,b.timer,.14,fresh&&a.hp&&b.kind==='guard'&&b.ki>=4)==='deflect'){
  drain(b,4);drain(a,big?34:23)
  enter(b,b.id(2064),1.8)
  if(a.ki>0)enter(a,a.id(2066),1.04);else breakGuard(a)
  feedback=a.ki?'弹开 · 反击':'弹开 · 破防'
  effect('parry',b,point);freeze=.094;shake=.08
  if(combatTrace)recordExchange(combatTrace,tick,120,a.team,b.team,{instance},{part:zone,point},a.ki?'deflect':'break',0)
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
  if(!(practice&&!b.team))applyDamage(b,damage)
  drain(b,big?16:7)
  const side=Math.sin(angle(dir)-b.yaw)
  if(!b.hp)enter(b,'3661/'+(Math.abs(side)>.72?30333:Math.cos(angle(dir)-b.yaw)<0?30128:30132))
  else if(!b.ki)breakGuard(b)
  else enter(b,'3661/'+(big?30012:Math.abs(side)>.56?side>0?30014:30016:30002),1.18)
 }
 b.push.addScaledVector(dir,blocked?1:big?4.3:2.1)
 if(combatTrace)recordExchange(combatTrace,tick,120,a.soldier??a.team,b.team,{instance},{part:zone,point},blocked?(b.ki?'block':'break'):'hit',before-b.hp)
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
 eliteDecision(a,{attack:b.kind==='attack',active:b.active,ki:b.ki},dist,r,dt,clock,clips,enqueue)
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


// Close combat runs in 60 Hz ticks. Traces also carry the source time base.
export function recordExchange(trace,tick,hz,attacker,target,act,hit,result,damage){
  if(!trace)return
  trace.record(tick,'exchange',{hz,seconds:tick/hz,attacker,target,
    instance:act.instance,segment:hit?.segment??0,frame:hit?.frame??act.frame,
    part:hit?.part,point:hit?.point?.toArray?.(),result,damage})
}
// One slot per committed segment. Retargeting, a change of AI cadence or
// another contact scan must not grant a second impact.
export function consumeStrike(segment){
  if(segment.spent)return false
  segment.spent=true
  return true
}
// Launch data survives changes of focus and simulation cadence. Check the
// destination once at arrival, even if the shooter has fallen in transit.
export function landProjectile(shot,age,target,radius){
  if(shot.landed||age<shot.life)return null
  shot.landed=true
  if(!target?.hp||target.id!==shot.targetId)return false
  return Math.hypot(target.x-shot.tx,target.z-shot.tz)<radius
}
// Each caller owns its
// reaction animation, wound ledger and effects, never the exchange itself.
export function drain(actor,amount,delay=29){
  actor.stamina=Math.max(0,actor.stamina-amount)
  actor.rest=delay
}
export function recover(actor,broken,holding,attacking){
  if(broken){actor.stamina=0;return}
  if(actor.rest>0){actor.rest--;return}
  if(!holding&&!attacking)actor.stamina=Math.min(100,actor.stamina+.46)
}
// Keep direction and time units explicit. Legacy arenas can retain their
// calibrated cone, one-use guard window and energy costs.
export function guardFacing(held,forwardDot,limit=Math.cos(1.43)){
  return !!held&&forwardDot>limit
}
export function canGuard(held,angle){
  return guardFacing(held,Math.cos(angle))
}
export function defenseResult(blocked,age,duration,eligible=true){
  return !blocked?'hit':eligible&&age<duration?'deflect':'block'
}
// Commit health once after a confirmed contact. Corpses cannot be brought
// back by a nonlethal floor. Structure HP is separate from personal wounds.
export function applyDamage(target,amount,floor=0){
  if(!Number.isFinite(amount)||amount<0||!Number.isFinite(target.hp))throw RangeError('invalid combat damage')
  const before=target.hp
  if(before<=floor)return 0
  target.hp=Math.max(floor,before-amount)
  return before-target.hp
}
export function resolveContact(a,b,act,{guard,angle,guardTicks,exposed=false,passive=false,escape}){
  const defense=defenseResult(canGuard(guard,angle)&&b.stamina>0,guardTicks,9)
  if(defense!=='hit'){
    const perfect=defense==='deflect'
    drain(a,perfect?(act.heavy?56:42):(act.heavy?16:10),perfect?55:29)
    if(!perfect)drain(b,act.charged?36:act.heavy?23:12,0)
    const broken=[]
    for(const actor of [a,b])if(!actor.stamina){
      actor.rest=0
      actor.punished=false
      broken.push(actor)
    }
    return {guarded:true,perfect,broken,result:broken.length?'break':perfect?'deflect':'block',
      stop:broken.length?7:perfect?5:2}
  }
  if(escape?.())return {result:'escape'}
  const execution=!!(act.execute&&exposed&&!b.punished)
  if(exposed)b.punished=true
  applyDamage(b,act.damage+(execution?(act.executionBonus??42):0),passive?1:0)
  return {result:'hit',execution,charged:!!act.charged,
    stop:execution?9:act.charged?7:act.heavy?5:act.final?4:3}
}

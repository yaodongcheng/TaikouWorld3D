// All times in this module are 60 Hz combat ticks. Each caller owns its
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
export function canGuard(held,angle){
  return !!held&&Math.cos(angle)>Math.cos(1.43)
}
export function resolveContact(a,b,act,{guard,angle,guardTicks,exposed=false,passive=false,escape}){
  if(canGuard(guard,angle)&&b.stamina>0){
    const perfect=guardTicks<=8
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
  b.hp=Math.max(passive?1:0,b.hp-act.damage-(execution?42:0))
  return {result:'hit',execution,charged:!!act.charged,
    stop:execution?9:act.charged?7:act.heavy?5:act.final?4:3}
}

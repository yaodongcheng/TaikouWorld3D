// Single-opponent rules. The caller supplies the opponent, clock and scene effects.
import {resolveContact,recordExchange} from './exchange.mjs'
import {bearing,distance,wrap} from './spatial.mjs'

export function createSparring({p,duel,emit,line,broken,kill,scored,defense,escape,trace,
                                freeze,now,stopGuard,clearOrder,interrupt,observe}){
  function canExecute(enemy){
    return broken(enemy)&&!enemy.punished&&distance(p,enemy)<2.1&&
      Math.abs(wrap(bearing(p,enemy)-p.yaw))<.95&&line(p,enemy)
  }
  function contact(a,b,act,hit){
    const {guard,guardTime}=defense()
    const defender=b===p
    const before=b.hp
    const outcome=resolveContact(a,b,act,{
      guard:defender?guard:b.bracing,angle:bearing(b,a)-b.yaw,
      guardTicks:defender?guardTime:b.braceAge,exposed:broken(b),passive:p.kit?.passive,
      escape:()=>defender&&escape(a)
    })
    if(trace)recordExchange(trace,now(),60,a.id,b.id,act,hit,outcome.result,before-b.hp)
    if(outcome.result==='escape')return
    hit.result=outcome.result
    freeze(outcome.stop)
    if(outcome.guarded){
      const {perfect,broken:breaks}=outcome
      function breakGuard(actor,other){
        duel.recoil(actor,other,hit,true,'break')
        actor.breakUntil=now()+actor.action.duration
        if(actor!==p)actor.regroup=true
        if(actor===p){actor.guardPose=false;stopGuard()}
      }
      if(!a.stamina)breakGuard(a,b)
      else if(perfect){
        duel.recoil(a,b,hit,true)
        if(a===p)clearOrder()
      }
      else if(a===p){
        duel.recoil(a,b,hit,true,'block')
        clearOrder()
      }
      if(!b.stamina)breakGuard(b,a)
      else duel.recoil(b,a,hit,act.heavy&&!perfect,'block')
      if(defender)observe(a,perfect?'parried':'blocked',now())
      emit(perfect?'deflect':'block',b,hit)
      for(const actor of breaks)emit('guardBreak',actor,hit)
      return
    }
    const execute=hit.execution=outcome.execution
    hit.charged=outcome.charged
    if(defender){
      interrupt();stopGuard()
      observe(a,'landed',now())
      b.injury=10
    }else scored()
    if(!b.hp)kill(b)
    else if(!broken(b)||!b.action?.broken)duel.recoil(b,a,hit,act.heavy)
    else duel.impact(b,a,hit,act.heavy)
    if(b.hp&&b.team&&act.final&&!broken(b))b.delay=Math.max(b.delay,[34,23,13][b.rank])
    emit(defender?'hurt':'hit',b,hit)
    if(execute)emit('execute',b,hit)
  }
  function step(enemy,guard,age){
    duel.contacts(p,enemy,guard,line,contact,emit)
    for(const a of [p,enemy]){
      const act=a.action
      if(!act?.attack||act.preview||act.resolved||act.frame<act.off)continue
      act.resolved=true
      if(!act.spent){
        emit('miss',a)
        if(a.team)observe(a,'miss',age)
        else if(enemy.rank>0&&(enemy.turn||enemy.rank===2)&&enemy.delay<100&&!enemy.action&&distance(a,enemy)<2.5)
          observe(enemy,'punish',age)
      }
    }
  }
  return {canExecute,step}
}

import {nextCut} from './armory.mjs'
// Shared by the dojo and town. Takeoff and landing use the same 60 Hz clock.
// Jumping grants no dodge window. Each scene still resolves its own terrain.
export const jumpTicks=36,jumpCost=10
export function jumpLift(remaining){
  const t=remaining/jumpTicks
  return 3.24*t*(1-t)
}
export function jumpFrame(remaining){
  return 10+Math.floor(8*(1-remaining/jumpTicks))
}

export function evadeDirection(yaw,facing){
  const quadrant=(Math.round((yaw-facing)/(Math.PI/2))%4+4)%4
  return {name:['roll','stepLeft','stepBack','stepRight'][quadrant],
    id:[1090,1092,1091,1093][quadrant],yaw:yaw-quadrant*Math.PI/2}
}

export function chargeStep(act,tempo,bonus,onFull){
  const prev=act.frame
  if(!act.hold||prev<5||prev>=act.on-2||act.charged)return tempo
  act.charge=(act.charge??0)+1
  if(act.charge>=24){
    act.charged=true;act.damage+=bonus
    onFull()
  }
  return Math.min(.22,(act.on-2-prev)*.5)
}
export function branch(prev,type,count,compatible){
  const linked=!!(compatible&&prev?.attack&&!prev.final&&prev.frame<=prev.close)
  const index=linked&&prev.type===type?prev.index+1:0
  return {index,linked,final:index===count-1}
}

// Commands can outlive the input tick, but never the attack they came from.
export function queueCut(p,orders,age,buffer,broken,type,focus,valid){
  if(broken)return
  const act=p.action
  if(orders.first&&age>orders.first.until)orders.clear()
  if(orders.first?.type==='evade'&&type!=='evade')return
  if(act?.attack&&type==='evade'&&act.spent){
    buffer({type,focus,valid,from:act,until:age+Math.max(22,Math.ceil(act.dodge-act.frame)+2)})
    return
  }
  if(act?.attack&&(type==='light'||type==='heavy')){
    if(act.frame<act.buffer&&!act.spent)return
    if(p.stamina<(type==='heavy'?23:12)&&orders.first)return
    // A confirmed hit can precede the buffer (e.g. a long chain throw).
    // Retain the press only for this attack, even if hit stop intervenes.
    buffer({type,focus,valid,from:act,until:age+Math.max(16,Math.ceil(act.link-act.frame)+2)})
    return
  }
  return true
}

export function cutIntent(p,type,age,duel){
  const skill={iai:[25,51,2.58],riposte:[18,37,2.1],counter:[20,40,2.17],offhand:[9,19,1.72]}[type]
  const heavy=type==='heavy'||type==='iai'
  // A bumper can start its normal action immediately, before Y joins it.
  const opener=duel&&(type==='light'||type==='offhand')?
    {type,age,stamina:p.stamina,rest:p.rest}:null
  const cost=skill?.[0]??(heavy?23:12)
  return {skill,heavy,opener,cost}
}

export function beginCut(duel,p,type,skill,opener,at,executeTarget){
  const heavy=type==='heavy'||type==='iai'
  const prev=p.action,kit=p.kit,normal=type==='light'||type==='heavy'
  const count=normal?(kit?kit.table[kit.stance][Number(heavy)].length:heavy?1:3):1
  const {index,linked,final}=branch(prev,type,count,normal&&prev?.kit===kit&&
    prev?.stance===kit?.stance&&prev?.grip===p.gripMode)
  const clip=({iai:'drawCut',offhand:'quickCut',counter:'overheadCut',riposte:'quickCut',heavy:'strong'})[type]??'slash'+Math.min(3,index+1)
  // A high cleave reaches the lowered torso. Contact still requires a real sweep.
  const execute=!!executeTarget
  const motion=execute&&kit?kit.pack.get(3300):kit?nextCut(kit,type,index):null
  const act=duel.attack(p,execute?'overheadCut':clip,executeTarget??at,skill?.[1]??(heavy?44:normal&&final?35:26),heavy,motion)
  Object.assign(act,{type,index,final,linked,kit,stance:kit?.stance,grip:p.gripMode})
  act.execute=execute
  if(execute)act.final=true
  act.opener=opener
  act.leftHand=!!p.leftBlade&&(type==='offhand'||!!p.unarmed)
  return act
}

export function advanceCut(p,input,orders,age,buffer,castOrAttack,move,jump,casting){
  if(p.action?.type==='heavy')p.action.hold=!!input.charge&&!p.action.execute
  const evading=orders.first?.type==='evade'
  if(evading)castOrAttack(move)
  const act=p.action
  const defend=input.guard&&p.stamina>0&&!jump&&(!act||act.block||act.attack&&act.frame>=act.guardAt)
  if(defend){
    if(act?.attack)p.action=null
    if(orders.first?.type!=='evade')orders.clear()
  }else if(orders.first){
    if(!input.guard&&!evading)castOrAttack(move)
  }else if(!evading&&input.autoLight&&!input.guard&&!jump&&!casting&&p.stamina>=12&&
    (!act||act.attack&&act.chain&&!act.final)){
    // This intent lives only for the current tick. Release never leaves a tap.
    buffer({type:'light',focus:input.autoLight.focus,until:age})
    castOrAttack(move)
  }
  if((p.action?.attack||p.action?.roll)&&p.action.frame>=p.action.move&&Math.hypot(move.x,move.z)>.1)p.action=null
  // A lone odachi cut has a long follow-through in the source take.
  // Give the last legal press priority, then let the equipped stance take
  // over. Finishers still commit to their full recovery.
  const cut=p.action
  if(cut?.type==='light'&&cut.kit?.key==='odachi'&&!cut.final&&cut.frame>=cut.close)p.action=null
}

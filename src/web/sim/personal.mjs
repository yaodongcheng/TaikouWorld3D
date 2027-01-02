import {fieldEquipment} from '../../combat/armory.mjs'
import {fighter,melee} from '../../combat/melee.mjs'
import {commitWounds} from './battle.mjs'
// Only stable personal state crosses the scene boundary. No target handles,
// input queue, camera, animation graph or temporary invulnerability.
export function checkLoadout(s){
  if(s!==undefined&&(!s||![2000,3000,4000].includes(s.stance)||!Number.isInteger(s.medicine)||
     s.medicine<0||s.medicine>3||!Number.isFinite(s.stamina)||s.stamina<0||s.stamina>100||
     !Number.isInteger(s.hp)||s.hp<0||s.hp>8||s.weapon!=='katana'||fieldEquipment(s).melee!==s.weapon||
     s.max!=null&&(!Number.isInteger(s.max)||s.max<s.hp||s.max>8||s.max<=0)))throw Error('亲战状态损坏')
}
export function bodyState(a){
  const {hp,max,medicine,stamina,stance}=a,equipment=fieldEquipment(a)
  const state={hp,max,medicine,stamina,stance,weapon:equipment.melee,equipment}
  checkLoadout(state)
  return state
}
export function leader(w,y=-5){
  const id=w.control,actor=fighter(id,1,0,y,8)
  const state=w.people[id].personal
  checkLoadout(state)
  actor.equipment=fieldEquipment(state)
  if(state)for(const key of ['hp','medicine','stamina','stance'])actor[key]=state[key]
  return actor
}
export function stow(w,a){
  if(a.id!==w.control)throw Error('亲战身份已变')
  const {hp,medicine,stamina,stance}=a,equipment=fieldEquipment(a)
  const state={hp,medicine,stamina,stance,weapon:equipment.melee,equipment}
  checkLoadout(state)
  w.people[a.id].personal=state
}

export function deploy(w){
  const u=w.units[w.control],b=w.battles[u?.battle]
  if(!b||u.routed||w.people[u.id].wound||b.personal?.[u.id]||b.next-w.now<60||w.now>86340)return null
  const line=b.front[u.id]||[]
  const own=[...line,...u.roll.filter(id=>!line.includes(id))].filter(id=>id!==u.id&&!w.people[id].wound)
  const enemy=b.units.filter(id=>w.units[id].side!==u.side)
    .flatMap(id=>(b.front[id]||[]).filter(person=>person!==id))
  if(own.length<2||enemy.length<3)return null
  const actors=[leader(w,-4),fighter(own[0],1,-2.6,-1,4),fighter(own[1],1,2.6,-1,4),
    fighter(enemy[0],-1,0,6,4),fighter(enemy[1],-1,-3,7.5,3),fighter(enemy[2],-1,3,7.5,3)]
  for(const a of actors.slice(1)){
    const previous=w.people[a.id].personal
    a.equipment=fieldEquipment(previous)
    if(previous){
      checkLoadout(previous)
      for(const key of ['hp','medicine','stamina','stance'])a[key]=previous[key]
      a.max=previous.max??Math.max(a.max,a.hp)
    }
  }
  actors[3].pressLeader=true
  return {battle:b.id,round:b.round,start:w.now,roster:actors.map(a=>a.id),actors,
    bounds:{minX:-6,maxX:6,minY:-8,maxY:10},t:0,limit:55,outcome:null,parries:0,hits:0}
}
export function stepFront(f,input,combat,onContact){
  if(f.outcome)return
  // Hit stop freezes the shared poses and action clocks. Campaign time keeps
  // its existing conversion. Only a discrete command can survive the pause.
  if(f.stop>0){
    f.stop--
    combat.hold?.()
    if(input.roll||input.tap&&!f.deferred?.roll)
      f.deferred={tap:true,attack:input.attack,heavy:input.heavy,skill:input.skill,roll:input.roll}
  }else{
    if(f.deferred){input={...input,...f.deferred};delete f.deferred}
    melee(f,input,1/60,combat,onContact)
  }
  f.t+=1/60
  const [p,...others]=f.actors
  if(!p.hp)f.outcome='负伤'
  else if(!others.some(a=>a.side<0&&a.hp)&&!f.army?.ranks.some(a=>a.team===1&&!a.detail&&a.hp))f.outcome='击退'
  else if(input.leave||f.t>=f.limit)f.outcome='收队'
}
export function settle(ctx,f){
  const {w,event}=ctx,b=w.battles[f.battle],u=w.units[w.control]
  if(f.actors[0].id!==u.id)throw Error('亲战身份已变')
  if(!f.outcome||!b||b.round!==f.round||u.battle!==b.id||b.personal?.[u.id])throw Error('现场已变')
  if(f.actors.length!==f.roster.length||new Set(f.roster).size!==f.roster.length||
    f.actors.some((a,i)=>a.id!==f.roster[i]||!w.people[a.id]||w.people[a.id].wound))throw Error('现场名册冲突')
  for(const a of f.actors)bodyState(a)
  const losses=commitWounds(w,b,f.actors.filter(a=>!a.hp).map(a=>a.id))
  stow(w,f.actors[0])
  for(const a of f.actors.slice(1))w.people[a.id].personal=bodyState(a)
  for(const a of f.actors){
    if(a.hp)continue
    const owner=b.units.map(id=>w.units[id]).find(v=>v.roll.includes(a.id))
    owner.morale=Math.max(0,owner.morale-2)
  }
  if(!f.actors[0].hp)u.withdraw=true
  u.fatigue=Math.min(100,u.fatigue+Math.ceil(f.t/6))
  const result={outcome:f.outcome,at:w.now,start:f.start,losses,hits:f.hits,parries:f.parries,deflects:f.deflects||0,
    alliedBlocks:f.alliedBlocks??0,enemyBlocks:f.enemyBlocks??0,bodies:f.actors.map(a=>a.id)}
  b.personal??={}
  b.personal[u.id]=result
  u.last=event('亲战',u.id,null,u.last,[u.id],{outcome:f.outcome,losses})
  return structuredClone(result)
}

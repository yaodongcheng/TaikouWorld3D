// Angles and visibility belong to the observer. Only a committed, visible
// action can be read. Times are 60 Hz simulation ticks, not render frames.
// Apply to the opening strength of ONE interval. A failed commander
// costs the same 30 points on site and when the campaign takes over.
export function casualtyShock(losses,present,commanders=0){
  return Math.ceil(100*losses/Math.max(1,present))+30*commanders
}
// The muster is authoritative. Personal camera slots, actor order and
// render tiers must not decide who takes a fallen captain's place.
export function nextCaptain(row,fit,front=fit){
  return row.members.find(id=>fit.has(id)&&front.has(id))??
    row.members.find(id=>fit.has(id))??null
}
export const rivals=[
  {label:'足轻',hp:110,delay:74,pace:.86,guard:5,initiative:1.18,reserve:26},
  {label:'师范',hp:150,delay:58,pace:1,guard:3,initiative:1,reserve:37},
  {label:'馆主',hp:240,delay:46,pace:1.13,guard:2,initiative:.77,reserve:52}
]
export function defenseMemory(rank=0){
  return {rank,profile:rivals[rank],reads:0,lastRead:null,readAttack:null,evadeAt:0,guardAt:0}
}
// Exhaustion has hysteresis. The elite profile already uses one threshold
// for both transitions. A fighter never reads the opponent's command queue.
export function regrouping(low,energy,reserve,minimum=12){
  return energy<(low?reserve:minimum)
}
export function defenseIntent(visible,free,distance,reach,evade,guard){
  if(!visible||!free||distance>=reach)return
  if(evade)return 'sidestep'
  if(guard)return 'guard'
}
export function readWindup(a,p,d,age,clear,threshold=a.profile.guard){
  const act=p.action
  if(!act?.attack||act.frame<=(a.rank===2?5:7)||act.frame>=act.on||a.readAttack===act||d>=2.65||!clear)return
  a.readAttack=act
  if(a.lastRead==null||age-a.lastRead>150)a.reads=0
  a.lastRead=age
  a.reads+=act.heavy?2:1
  const intent=defenseIntent(clear,!a.regroup&&age>=a.guardAt,d,2.65,
    a.rank===2&&a.stamina>=34&&age>=a.evadeAt&&d<2.15&&act.heavy,
    a.reads>=threshold&&a.stamina>=12)
  if(intent==='sidestep'){
    a.evadeAt=age+180
    return 'sidestep'
  }
  if(intent==='guard'){
    a.reads=0
    a.guardAt=age+[192,156,82][a.rank]
    return 'guard'
  }
}


// Group pressure is per visible opponent. An ongoing windup keeps its
// reservation. Rank ties are broken by stable identity rather than array order.
export function attackRanks(active,target,range){
  return [...active].sort((a,b)=>range(a,target)-range(b,target) ||
    (a.id<b.id?-1:a.id>b.id?1:0)).map((actor,rank)=>({
      actor,rank,role:rank===0?'lead':rank<3?'flank':'reserve'
    }))
}
export function pressureWindow(slots,defender,age,winding=false){
  // In formation, keep the lane until the leading weapon has swung.
  // Training and standalone duels may deliberately overlap telegraphs.
  return !winding && slots.available && (!slots.used || defender.stamina<18 || age-(defender.lastThreat??0)>=18)
}

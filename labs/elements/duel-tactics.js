import {weightedChoice} from '@astra/engine/motion'
// Original sparring profiles. Distances are metres, clocks are 60 Hz simulation steps.
// The planner receives visible actions and resolved contacts, never pending input.
export const rivals=[
  {label:'足轻',hp:110,delay:74,pace:.86,guard:5,initiative:1.18,reserve:26},
  {label:'师范',hp:150,delay:58,pace:1,guard:3,initiative:1,reserve:37},
  {label:'馆主',hp:240,delay:46,pace:1.13,guard:2,initiative:.77,reserve:52}
]
export function assignRival(a,rank){
  const profile=rivals[rank]
  Object.assign(a,{rank,profile,hp:profile.hp,maxHp:profile.hp,delay:profile.delay,turn:0,
    reads:0,lastRead:null,readAttack:null,response:null,lastMove:null,plan:null,phase:1,
    counter:false,regroup:false,breath:0,recoveries:rank===1?1:0,evadeAt:0,guardAt:0,decision:0})
}
export function observe(a,result,age){
  a.response={result,age}
  if(result==='miss')a.delay=Math.max(a.delay,a.rank===0?48:25)
  if(result==='punish')a.delay=Math.min(a.delay,8)
}
export function chooseCut(a,p,d,angle,guard,age){
  const {rank,turn,lastMove}=a
  if(Math.abs(angle)>.6||a.regroup||a.delay)return null
  const recent=age-a.response?.age<100?a.response.result:null
  const tired=p.stamina<19||p.breakUntil>age
  if(a.counter&&a.stamina>=12&&d<1.95)return 'quickCut'
  if(!turn&&rank!==2)return a.stamina>=12&&d<2.1?'slash1':null
  const closing=Math.max(-.16,Math.min(.16,(a.closing||0)*5))
  const pressure=guard||recent==='blocked'||recent==='parried'
  const options=[]
  function offer(name,reach,cost,weight){
    if(weight<=0||a.stamina<cost||d>=reach+closing)return
    options.push({name,weight:weight*(name===lastMove?.16:1)})
  }
  offer('slash1',2.1,12,rank===0?6:2)
  offer('slash2',2.08,12,rank===0?3:4)
  offer('quickCut',1.95,12,recent==='punish'||p.breakUntil>age?14:rank===2?(tired?12:4):0)
  offer('strong',2.45,23,pressure?15:rank?4:1)
  offer('overheadCut',2.25,23,rank===2?(pressure?13:6):pressure?3:0)
  if(!options.length)return null
  // Commit to a measured thrust after the opening deflection if affordable.
  if(recent==='parried'&&rank===1&&options.some(o=>o.name==='strong'))return 'strong'
  // Deterministic weighted draw for replayable practice.
  const sample=(++a.decision*.61803398875+rank*.27+age*.013)%1
  return weightedChoice(options,sample)?.name??options[0].name
}
export function readWindup(a,p,d,age,clear){
  const act=p.action
  if(!act?.attack||act.frame<=(a.rank===2?5:7)||act.frame>=act.on||a.readAttack===act||d>=2.65||!clear)return
  a.readAttack=act
  if(a.lastRead==null||age-a.lastRead>150)a.reads=0
  a.lastRead=age
  a.reads+=act.heavy?2:1
  if(a.regroup||age<a.guardAt)return
  if(a.rank===2&&a.stamina>=34&&age>=a.evadeAt&&d<2.15&&act.heavy){
    a.evadeAt=age+180
    return 'sidestep'
  }
  if(a.reads>=a.profile.guard&&a.stamina>=12){
    a.reads=0
    a.guardAt=age+[192,156,82][a.rank]
    return 'guard'
  }
}

import {distance,bearing,wrap,direction,towards,advance,pose} from '../combat/spatial.mjs'
import {drain} from '../combat/exchange.mjs'
import {weightedChoice} from '@astra/engine/motion'
// Original sparring profiles. Distances are metres, clocks are 60 Hz simulation steps.
// The planner receives visible actions and resolved contacts, never pending input.
import {rivals,readWindup,defenseMemory,regrouping} from './tactics.mjs'
export {rivals,readWindup}
export function assignRival(a,rank){
  const profile=rivals[rank]
  Object.assign(a,defenseMemory(rank),{hp:profile.hp,maxHp:profile.hp,delay:profile.delay,turn:0,
    response:null,lastMove:null,plan:null,phase:1,counter:false,regroup:false,breath:0,
    recoveries:rank===1?1:0,decision:0})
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

export function partner(a,p,{broken,actionStep,duel,emit,line,age,guard,dt}){
  if(!a.hp)return
  if(broken(a)||a.action?.broken){actionStep(a);return}
  if(!a.status.allows('attack')){a.action=null;a.bracing=false;pose(a,'hurt',8);return}
  if(actionStep(a))return
  if(p.kit?.passive){a.bracing=false;a.yaw=bearing(a,p);a.hp=a.maxHp;pose(a,'ready',age);return}
  const d=distance(a,p),yaw=bearing(a,p),clear=line(a,p)
  a.closing=(a.lastDistance??d)-d;a.lastDistance=d
  const boss=a.rank===2
  a.phase=boss&&a.hp<=a.maxHp*.5?2:1
  if(a.breath){
    if(d<2.45||a.hp!==a.breathHp){a.breath=0;a.healAt=age+140}
    else{
      if(!--a.breath){a.hp=Math.min(a.maxHp,a.hp+28);a.recoveries--;emit('mend',a)}
      pose(a,'brace',12);return
    }
  }
  if(a.recoveries&&a.hp<a.maxHp*.35&&d>3.35&&age>=(a.healAt??0)){
    a.breath=44;a.breathHp=a.hp;emit('recovering',a);return
  }
  a.yaw=towards(a.yaw,yaw,.26)
  if(a.delay>0)a.delay--
  if(a.bracing){
    if(++a.braceAge<=23&&d<2.8){pose(a,'guard',age);return}
    a.bracing=false;a.delay=6
  }
  const response=readWindup(a,p,d,age,clear&&Math.abs(wrap(yaw-a.yaw))<1.2)
  if(response==='sidestep'){
    const side=yaw+(a.turn%2?1:-1)*Math.PI/2
    drain(a,18);duel.roll(a,direction(side));a.delay=2;emit('roll',a);return
  }
  if(response==='guard'){
    a.bracing=true;a.braceAge=1;pose(a,'guard',age);return
  }
  a.regroup=regrouping(a.regroup,a.stamina,a.profile.reserve)
  const exposed=broken(p)&&!p.punished
  if(exposed&&a.delay<100)a.delay=0
  const name=clear&&chooseCut(a,p,d,wrap(yaw-a.yaw),guard,age)
  const heavy=name==='strong'||name==='overheadCut'
  const cost=heavy?23:12
  if(name){
    drain(a,cost)
    duel.attack(a,name,p,heavy?28:19,heavy)
    a.lastMove=name
    a.turn++;a.delay=Math.round((a.counter?41:heavy?46:32)*a.profile.initiative/(a.phase===2?1.3:1));a.counter=false
    emit('warn',a);return
  }
  // A short retreat after a committed attack, then circle or re-enter reach.
  let dir=yaw,pace=0,clip='ready'
  if(!clear){dir+=1.22;pace=2.15;clip='run'}
  else if((a.regroup||a.response?.result==='miss'&&age-a.response.age<40)&&d<2.12){
    dir+=Math.PI;pace=1.65;clip='back'
  }
  else if(d>2.23||!a.regroup&&d>1.65&&a.delay<=8){pace=d>3||exposed?2.9:1.9;clip=d>3||exposed?'run':'walk'}
  else if(d<1.15||(a.delay>27||a.regroup)&&d<1.89){dir+=Math.PI;pace=1.52;clip='back'}
  else if(a.delay>9){
    const sign=a.turn%2?1:-1
    dir+=sign*1.53;pace=1.05;clip=sign>0?'left':'right'
  }
  if(pace)advance(a,dir,pace*a.profile.pace*dt*a.status.multiplier('speed'))
  pose(a,clip,age)
}

export function coordinateAttackers(foes,p,active,{attackers,actionStep,age,line,start,emit,dt}){
  attackers.clear()
  for(const a of foes)if(a.action?.name==='enemyCut')attackers.reserve(a.id)
  const ranked=active.sort((a,b)=>distance(a,p)-distance(b,p))
  for(const [rank,a] of ranked.entries()){
    if(!a.status.allows('attack')){a.action=null;pose(a,'hurt',9);continue}
    if(actionStep(a))continue
    let d=distance(p,a),yaw=bearing(a,p)
    a.yaw=towards(a.yaw,yaw,.24)
    if(a.delay>0)a.delay--
    a.role=rank===0?'lead':rank<3?'flank':'reserve'
    if(d<1.82&&rank<3&&attackers.available&&!a.delay&&line(a,p)&&p.hp&&
        (!attackers.used||p.stamina<18||age-(p.lastThreat??0)>=18)){
      p.lastThreat=age
      start(a,'enemyCut');a.delay=48+a.slot*3;attackers.reserve(a.id);emit('warn',a);continue
    }
    const limit=rank<3?1.39:2.6+rank*.22
    const sign=a.slot%2?1:-1
    const step=rank<3?1.96:1.35
    let motion=d>limit+.16?1:d<limit-.24?-.73:0
    if(motion&&age>20+a.slot*4){
      if(!line(a,p))yaw+=sign*1.2
      else if(rank>=1&&d>2.01)yaw+=sign*(rank<3?.56:.35)
      advance(a,yaw,step*motion*dt)
      pose(a,motion>0?'walk':'back',age+a.slot*9)
    }else{
      if(rank>=2)advance(a,yaw+sign*Math.PI/2,.009)
      pose(a,'ready',age+13*a.slot)
    }
  }
}

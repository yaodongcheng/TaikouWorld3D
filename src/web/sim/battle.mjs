import {createRandom} from '@astra/engine/simulation'
import {xy} from './scenario.mjs'

export const fielded=(w,u)=>u.roll.filter(id=>!w.people[id].wound)
// Validate the entire transfer before publishing the first loss. The
// strategic round and the physical encounter write the same named ledger.
export function commitWounds(w,b,ids,roster=null){
  const losses=roster?{}:{oda:0,ima:0},seen=new Set(),owners=new Map()
  for(const id of b.units){
    const unit=(roster||w.units)[id]
    if(roster)losses[unit.side]??=0
    for(const person of roster?unit.members:unit.roll){
      if(owners.has(person)||!Object.hasOwn(losses,unit.side))throw Error('重复伤亡或无效名册 '+person)
      owners.set(person,unit)
    }
  }
  for(const id of ids){
    const owner=owners.get(id),person=w.people[id]
    if(!owner||w.riders?.[id]||seen.has(id)||!person||person.wound||person.wounded||person.alive===false)
      throw Error('重复伤亡或无效名册 '+id)
    seen.add(id)
    losses[owner.side]++
  }
  for(const id of seen){
    w.people[id].wound=b.id
    if(roster)w.people[id].wounded=true
  }
  if(roster)(b.wounded??=[]).push(...seen)
  else for(const id of b.units)if(b.front[id])b.front[id]=b.front[id].filter(person=>!seen.has(person))
  b.losses??={}
  for(const [side,n] of Object.entries(losses))b.losses[side]=(b.losses[side]||0)+n
  return losses
}
export function strength(w,u){
  // The head is one file. The rest filter through the entrance in batches.
  const through=u.formed==null?Infinity:16+Math.floor(Math.max(0,w.now-u.formed)/60)*12
  return Math.min(fielded(w,u).length,through)
}
// One frontage budget per side. Both adapters supply only the IDs already
// present, excluding casualties, messengers and the tail still on the road.
export function deployRanks(units,width,round,sideOf,ready,relieved) {
  const available=new Map(),front={}
  const first=units.filter(id=>!relieved(id))
  for(const id of [...first,...units.filter(id=>relieved(id))]){
    const side=sideOf(id),free=available.get(side)??width
    const fit=ready(id), n=Math.min(free,fit.length)
    const shift=round*7%Math.max(1,fit.length-n+1)
    front[id]=fit.slice(shift,shift+n)
    available.set(side,free-n)
  }
  return front
}
function line(w,b){
  const ranks=deployRanks(b.units,b.width,b.round,id=>w.units[id].side,
    id=>fielded(w,w.units[id]).reverse().slice(0,strength(w,w.units[id])),id=>w.units[id].relieve)
  for(const id of b.units)w.units[id].relieve=false
  return ranks
}
export function engage(ctx,a,b){
  const {w,event,map}=ctx
  if(a.battle&&b.battle)return
  let fight=w.battles[a.battle||b.battle]
  const fresh=!fight
  if(fresh){
    const anchor=a.guard?a:b.guard?b:a
    const width=map.grid.at(anchor.x,anchor.y)===7?44:28
    const id='b'+(Object.keys(w.battles).length+1)
    fight=w.battles[id]={id,...xy(anchor),start:w.now,next:w.now+480,width,units:[],round:0,
      site:anchor.guard&&anchor.at===anchor.home?anchor.home:null,front:{},line:0,losses:{oda:0,ima:0},entries:[],
      support:['rear','wing'].map(key=>{
        const leader=w.units[key].boss,info=w.units[leader].known[key]
        return {leader,key,source:info?.source,seen:info?.seen,received:info?.received,
          location:info?xy(info):null,answer:info?.answer}
      }),
      pending:w.mail.filter(m=>m.active).map(m=>m.id),
      absent:Object.values(w.units).filter(u=>!u.guard&&u!==a&&u!==b).map(u=>({
        id:u.id,...xy(u),goal:u.path?.goal,eta:u.path?.end,at:w.now})),terrain:w.hash}
  }
  const added=[]
  for(const u of [a,b]){
    if(u.battle)continue
    if(u.path){
      u.formed=w.now
      u.tailPath=u.path
      u.stoppedAt=w.now
    }
    fight.entries.push({at:w.now,id:u.id,roster:[...u.roll],ready:strength(w,u),fatigue:u.fatigue,cause:u.last,
      heading:u.heading,tail:u.tail,position:xy(u),march:u.path,alert:u.alert})
    u.battle=fight.id
    if(u.executing){
      const order=w.orders[u.executing-1]
      order.state='接敌中止'
      order.last=event('接敌中止',u.id,order.goal,u.last,[u.id],{seq:order.seq})
      u.last=order.last
      u.executing=null
    }
    u.path=null
    u.revision++
    fight.units.push(u.id)
    added.push(u.id)
  }
  if(fresh){
    fight.front=line(w,fight)
    fight.first=structuredClone(fight.front)
  }
  const why=fresh?a.last:fight.entries.at(-1).cause
  fight.last=event(fresh?'接触':'增援',a.id,b.id,why,fight.units,{battle:fight.id,added})
  for(const id of fight.units)w.units[id].last=fight.last
  if(fight.units.includes(w.control))w.pause.decision=true
}

// Resolve the *previous* interval before assigning newly arrived reserves.
// RNG belongs to this stream and is serialized after each completed exchange.
export function exchange(ctx,b){
  const {w,event,retreat,report}=ctx
  const rng=createRandom(w.random.battle)
  const power={oda:0,ima:0},count={oda:0,ima:0}
  for(const [id,ids] of Object.entries(b.front)){
    const u=w.units[id]
    const drive=u.stance==='强攻'?1.45:u.stance==='坚守'?.88:1
    power[u.side]+=ids.length*(u.morale/100)*(1-u.fatigue/180)*drive
    count[u.side]+=ids.length
  }
  const hit=[]
  for(const [id,ids] of Object.entries(b.front)){
    if(!ids.length)continue
    const u=w.units[id],foe=u.side==='oda'?'ima':'oda'
    const pressure=power[foe]/Math.max(1,power[u.side])
    const exposure=u.stance==='强攻'?1.35:u.stance==='坚守'?.7:1
    const n=Math.min(ids.length,Math.floor(ids.length*.075*pressure*exposure+rng.next()))
    hit.push(...ids.slice(0,n))
    u.morale=Math.max(0,u.morale-Math.ceil(pressure*3+n))
    u.fatigue=Math.min(100,u.fatigue+(u.stance==='强攻'?10:u.stance==='坚守'?2:3))
  }
  commitWounds(w,b,hit)
  w.random.battle=rng.state
  b.line+=Math.round(power.oda-power.ima)
  b.round++
  b.last=event('交锋',b.units[0],b.units[1],b.last,b.units,{battle:b.id,round:b.round,hit,count})
  for(const id of [...b.units]){
    const u=w.units[id]
    u.stance=null
    if(id===w.control)w.pause.decision=true
    if(u.withdraw||u.morale<=28||fielded(w,u).length<5){
      b.units.splice(b.units.indexOf(id),1)
      u.battle=null
      u.withdraw=false
      u.routed=true
      u.relieve=false
      u.last=event('脱离',id,null,b.last,[id],{battle:b.id})
      retreat(u)
    }
  }
  const sides=new Set(b.units.map(id=>w.units[id].side))
  if(sides.size<2){
    b.end=w.now
    b.next=null
    b.last=event('停战',b.units[0]||b.entries[0].id,null,b.last,b.units,{battle:b.id})
    for(const id of b.units){
      const u=w.units[id]
      u.battle=null
      u.last=b.last
      if(b.site)u.holdings[b.site]=w.owners[b.site]=u.side
      if(u.boss)report(u,'战报',b.last)
    }
    b.front={}
  }else{
    b.front=line(w,b)
    b.next=w.now+480
  }
}

// A marching unit owns its complete roll. A field company indexes those same
// people, including its captain. Never derive a number from the surviving ranks.
export const companyName=n=>['','一','二','三','四','五'][n]+'备'
export function sealCompanies(sc,plans,saved){
  const rolls={}
  for(const [unit,commands] of Object.entries(plans)){
    const roster=sc.units[unit].members
    if(!commands.length||commands.length>5)throw Error('一方最多五备')
    const free=new Set(roster)
    const rows=commands.map(([arm,leader],i)=>{
      if(!['spear','bow','horse','gun'].includes(arm))throw Error('无效备队兵种')
      if(leader&&!free.delete(leader))throw Error('备队长重复或不在本队')
      return {number:i+1,arm,leader,members:leader?[leader]:[]}
    })
    for(const row of rows)if(!row.leader){
      const id=roster.find(id=>free.has(id)&&sc.people[id].arm===row.arm&&sc.people[id].role==='ashigaru')
      if(!id)throw Error('缺少备队长')
      free.delete(id);row.leader=id;row.members.push(id)
    }
    for(const id of free){
      const lines=rows.filter(r=>r.arm===sc.people[id].arm)
      if(!lines.length)throw Error('此兵种未编入备队')
      lines.reduce((a,b)=>a.members.length<=b.members.length?a:b).members.push(id)
    }
    rolls[unit]=rows
  }
  if(saved!==undefined&&JSON.stringify(saved)!==JSON.stringify(rolls))throw Error('出阵编成与名册冲突')
  return rolls
}

// Deployment is limited by time since formation, not time since the camera arrived.
export function formedCount(unit,at){
  return unit.formed==null?Infinity:16+12*Math.floor(Math.max(0,at-unit.formed)/60)
}

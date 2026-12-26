import {createGridPlanner} from '@astra/engine/navigation'
import {districtSpace} from '@astra/engine/settlement'
import {buildings,inValley,well,trunks,layoutRef} from '../towns/plan.mjs'
import {moat,moatBarriers} from '../towns/ground.mjs'
export {houses} from '../towns/plan.mjs'

export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const point=([x,y])=>({x,y})
const box=(x,y,w,d)=>({x,y,w,d})
export const solids=[...buildings,...trunks,box(well.x,well.y,1.8,1.8)]
if(!inValley)solids.push(...moatBarriers())
const space=districtSpace(solids,[{id:'gate',x:0,y:moat.gate,c:1,s:0,width:2*moat.deckHalf,depth:.6,approach:1.5}])
export const gatePortal=space.gates[0]
const opened={gate:true},closed={gate:false}
export function blocked(x,y,open,r=.39,sight=false){
  if(Math.abs(x)>18-r||y< -27+r||y>30-r&&(inValley||Math.abs(x)>6.3-r||y>35.3-r))return true
  return space.blocked(x,y,r,open||inValley?opened:closed,sight)
}
export function walkStep(a,dx,dy){
  if(!blocked(a.x+dx,a.y,true))a.x+=dx
  if(!blocked(a.x,a.y+dy,true))a.y+=dy
}
function clear(a,b,gate,sight=false){
  const n=Math.ceil(dist(a,b)*3)
  for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,gate,.31,sight))return false
  return true
}
// The residence extends beyond the original courtyard. At a stair, post or
// screen the closest grid centre can be inside solid geometry.
const grid=37,rows=63
function index(a,gate){
  const x=Math.round(a.x),y=Math.round(a.y)
  let best=-1,near=Infinity
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    const d=(a.x-i)**2+(a.y-j)**2
    if(d>=near||blocked(i,j,gate,.49)||!clear(a,{x:i,y:j},gate))continue
    best=(j+27)*grid+18+i;near=d
  }
  return best
}
const cells=Array.from({length:grid*rows},(_,i)=>({x:i%grid-18,y:Math.floor(i/grid)-27}))
const planners=[false,true].map(open=>createGridPlanner(grid,rows,cells.map(a=>blocked(a.x,a.y,open,.49)?0:1)))
function waypoint(w,a,b){
  // Route with shoulder clearance. A clear line of sight can still graze a corner.
  const reaches=p=>{
    if(layoutRef.id!=='lane')return clear(a,p,w.gate)
    const n=Math.ceil(dist(a,p)*10)
    for(let i=1;i<=n;i++)if(blocked(a.x+(p.x-a.x)*i/n,a.y+(p.y-a.y)*i/n,w.gate,.412))return false
    return true
  }
  if(reaches(b))return b
  const start=index(a,w.gate),end=index(b,w.gate)
  if(start<0||end<0)return b
  const route=planners[+w.gate](start,end,{bias:1})
  if(!route.path)return b
  for(const i of route.path.reverse())if(reaches(cells[i]))return cells[i]
  return b
}
const facts={
  approach:w=>w.units.some(a=>a.side<0&&a.hp&&a.y>2),
  called:w=>w.call,
  handed:w=>w.people.lord.hp>0&&w.people[w.owner]?.side===1&&
      dist(w.people[w.owner],w.people.lord)<=w.def.dispatch.range&&clear(w.people[w.owner],w.people.lord,w.gate),
  escaped:w=>w.people[w.owner]?.side===-1&&dist(w.people[w.owner],w.at.withdraw)<2.2,
  lordDown:w=>!w.people.lord.hp, expired:w=>w.t+1e-8>=w.def.limit
}
export function createBattle(def,role){
  const ids=new Set(def.actors.map(u=>u[0]))
  if(ids.size!==def.actors.length||!Object.hasOwn(def.roles,role)||!ids.has(def.dispatch.owner)||
    def.dispatch.receiver!=='lord'||!ids.has('lord')||!ids.has('warden'))throw Error('无效部署')
  const rules=new Set()
  const effects=new Set(def.rules.map(r=>r.effect))
  for(const [id,roleDef] of Object.entries(def.roles)){
    const goal=def.goals[roleDef.goal]
    if(!ids.has(id)||!Object.hasOwn(def.outcomes,goal?.outcome)||!goal.standing.includes(id)||
       goal.standing.some(actor=>!ids.has(actor))||goal.requires?.some(effect=>!effects.has(effect)))
      throw Error('无效职责 '+id)
  }
  for(const r of def.rules){
    if(!Object.hasOwn(facts,r.if)||rules.has(r.id)||!['all','blue','near'].includes(r.audience)||
      (r.finish&&!def.outcomes[r.effect]))throw Error('无效事件 '+r.id)
    rules.add(r.id)
  }
  const at=Object.fromEntries(Object.entries(def.anchors).map(([k,v])=>[k,{id:k,...point(v)}]))
  at.gate={id:gatePortal.id,x:gatePortal.x,y:gatePortal.y}
  at.well={id:'well',...well}
  const units=def.actors.map(([id,side,x,y,hp,speed])=>{
    if(def.spawns){
      const [key,u,v]=def.spawns[id]||[],anchor=at[key]
      if(!anchor||![u,v].every(Number.isFinite))throw Error('无效出生锚点 '+id)
      x=anchor.x+u;y=anchor.y+v
    }
    if(blocked(x,y,false))throw Error('出生点受阻 '+id)
    const start=index({x,y},true),end=index(at.rally,true)
    if(start<0||end<0||start!==end&&!planners[1](start,end,{bias:1}).path)throw Error('出生点不可达 '+id)
    return {id,side,x,y,hp,max:hp,speed,dir:side===1&&id==='runner'?0:Math.PI,
      cd:0,hit:0,stride:0,swing:0,nav:0}
  })
  const people=Object.fromEntries(units.map(a=>[a.id,a]))

  return {def,role,at,people,units,player:people[role],t:0,owner:def.dispatch.owner,gate:false,call:false,
    dropped:null,flags:{},seen:{},journal:[],result:null,notice:'',until:0}
}
// Store destinations by stable ID when an AI is following another actor.
export function saveBattle(w){
  const {def,at,people,player,units,...state}=w
  return JSON.stringify({layout:layoutRef,event:[def.id,def.version],doors:{gate:w.gate},
    state,units:units.map(({dest,...actor})=>({...actor,dest:dest?.side?{actor:dest.id}:dest}))})
}
export function loadBattle(def,raw){
  const data=JSON.parse(raw),{state,units,doors}=data
  if(JSON.stringify(data.layout)!==JSON.stringify(layoutRef)||data.event[0]!==def.id||
    data.event[1]!==def.version||typeof doors.gate!=='boolean'||doors.gate!==state.gate)
    throw Error('布局或事件版本不匹配')
  const w=createBattle(def,state.role)
  if(units.length!==w.units.length||!Number.isFinite(state.t)||state.t<0)throw Error('存档无效')
  for(const key of ['t','owner','gate','call','dropped','flags','seen','journal','result','notice','until'])w[key]=state[key]
  units.forEach((a,i)=>{
    const target=w.units[i]
    if(a.id!==target.id||a.side!==target.side||![a.hp,a.x,a.y].every(Number.isFinite)||blocked(a.x,a.y,w.gate))
      throw Error('存档位置无效')
    for(const key of ['hp','x','y','dir','cd','hit','stride','swing','nav','block','target'])
      if(Object.hasOwn(a,key))target[key]=a[key]
    if(a.dest)target.dest=a.dest.actor?w.people[a.dest.actor]:a.dest
  })
  return w
}
export function can(w,a,right){
  return a.hp>0&&!!w.def.roles[a.id]?.rights.includes(right)
}
export function visible(w,a,b){
  return !!a.hp&&dist(a,b)<16&&clear(a,b,w.gate,true)
}
function tell(w,origin,text,audience='near'){
  const witnesses=w.units.filter(a=>audience==='all'||(audience==='blue'?a.side===1:visible(w,a,origin))).map(a=>a.id)
  w.journal.push({time:+w.t.toFixed(2),text,witnesses})
  if(witnesses.includes(w.role)){w.notice=text;w.until=w.t+2.3}
}
export function evaluate(w){
  if(w.result)return
  for(const r of w.def.rules){
    if(w.seen[r.id]||!facts[r.if](w))continue
    w.seen[r.id]=true
    w.flags[r.effect]=true
    const source=r.if==='approach'?w.at.bridge:r.if==='escaped'?w.at.withdraw:w.people.lord
    tell(w,source,r.cue,r.audience)
    if(r.finish){
      const goal=w.def.goals[w.def.roles[w.role].goal]
      const achieved=goal.outcome===r.effect&&goal.standing.every(id=>w.people[id].hp>0)&&
        (!goal.gateOpen||w.gate)&&(goal.requires||[]).every(effect=>w.flags[effect])
      const site=gatePortal.beyond(w.player.x,w.player.y)?w.def.sites.keep:w.def.sites.town
      w.result={key:w.def.id+'@'+w.def.version,code:r.effect,role:w.role,site,
        achieved,seconds:Math.ceil(w.t-1e-8),
        standing:w.units.filter(a=>a.hp).map(a=>a.id),...w.def.outcomes[r.effect]}
      return
    }
  }
}
function move(w,a,dx,dy,step){
  const len=Math.hypot(dx,dy)
  if(len<.001)return
  const s=step/Math.max(len,1)
  const px=a.x,py=a.y
  if(!blocked(a.x+dx*s,a.y,w.gate))a.x+=dx*s
  if(!blocked(a.x,a.y+dy*s,w.gate))a.y+=dy*s
  a.stride+=Math.hypot(a.x-px,a.y-py)
  a.dir=Math.atan2(dx,dy)
}
function pickup(w,a){
  if(w.dropped&&can(w,a,'carry')&&dist(a,w.dropped)<1.55&&clear(a,w.dropped,w.gate)){
    w.owner=a.id;w.dropped=null;tell(w,a,'有人拾起了军报')
  }
}
function command(w,a){
  if(can(w,a,'gate')&&!w.gate&&dist(a,w.at.gate)<3){
    w.gate=true;tell(w,a,'南门已开')
  }else if(can(w,a,'muster')&&!w.call){
    w.call=true;tell(w,a,'号令传出','blue')
  }
}
function strike(w,a,enemy){
  if(a.cd>0||a.hit>.12)return
  const human=a===w.player
  a.swing=.36;a.cd=human?.52:1.15
  if(!enemy||dist(a,enemy)>2.35)return
  a.dir=Math.atan2(enemy.x-a.x,enemy.y-a.y)
  a.target=enemy.id
}
function contact(w,a){
  const b=w.people[a.target]
  a.target=null
  if(!b?.hp||dist(a,b)>2.65||!clear(a,b,w.gate))return
  const damage=b.block?0:a===w.player?3:1
  b.hp=Math.max(0,b.hp-damage)
  if(!damage)return
  b.hit=.22
  if(!b.hp){
    tell(w,b,(w.def.roles[b.id]?.name||'足轻')+' 倒下')
    if(b.id===w.owner){
      w.dropped={x:b.x,y:b.y};w.owner=null;tell(w,b,'军报落地')
    }
  }
}
function plan(w,a,enemy){
  const intent=w.def.roles[a.id]?.intent
  const holder=w.people[w.owner]
  if(intent==='receive'){
    if(w.t>7)command(w,a)
    return enemy&&dist(a,enemy)<4?enemy:null
  }
  if(intent==='guard'&&!w.gate){
    if(w.t>=4||w.flags.deploy)command(w,a)
    return w.at.gate
  }
  if(a.side===1&&a===holder)return w.gate?w.people.lord:gatePortal.outside
  if(a.side===-1&&a===holder)return w.at.withdraw
  if(w.dropped&&can(w,a,'carry'))return w.dropped
  if(a.side===1&&!w.gate)return null
  if(enemy&&dist(a,enemy)<5)return enemy
  if(a.side===1){
    if(intent==='guard'||w.flags.deploy)return holder||w.at.bridge
    return w.at.rally
  }
  return holder?.side===1?holder:w.dropped||w.at.bridge
}
export function step(w,dt,input={}){
  if(w.result)return
  w.t+=dt
  w.player.block=!!input.block
  for(const a of w.units){
    if(!a.hp)continue
    a.cd=Math.max(0,a.cd-dt);a.hit=Math.max(0,a.hit-dt)
    a.swing=Math.max(0,a.swing-dt)
    if(a.target&&a.swing<=.19)contact(w,a)
    const enemy=w.units.filter(b=>b.hp&&a.side!==b.side&&visible(w,a,b)).sort((b,c)=>dist(a,b)-dist(a,c))[0]
    if(a===w.player){
      if(input.use)command(w,a)
      if(input.attack&&!a.block)strike(w,a,enemy)
      if(!a.hit)move(w,a,input.x||0,input.y||0,dt*(a.block?2:input.run?6:4))
    }else{
      if(enemy&&dist(a,enemy)<2.1)strike(w,a,enemy)
      const aim=plan(w,a,enemy)
      if(aim&&!a.hit&&dist(a,aim)>(aim.side===-a.side?1.45:.4)){
        if(!a.dest||w.t>=a.nav){a.dest=waypoint(w,a,aim);a.nav=w.t+.24}
        move(w,a,a.dest.x-a.x,a.dest.y-a.y,dt*a.speed)
      }
    }
    pickup(w,a)
  }
  // Units retain their own space, including at choke points.
  for(let i=0;i<w.units.length;i++)for(let j=i+1;j<w.units.length;j++){
    const a=w.units[i],b=w.units[j]
    if(!a.hp||!b.hp)continue
    const d=dist(a,b)
    if(d>=.88)continue
    const s=(.88-d)*.5
    const dx=d?(a.x-b.x)*s/d:s,dy=d?(a.y-b.y)*s/d:0
    if(!blocked(a.x+dx,a.y+dy,w.gate)){a.x+=dx;a.y+=dy}
    if(!blocked(b.x-dx,b.y-dy,w.gate)){b.x-=dx;b.y-=dy}
  }
  evaluate(w)
}

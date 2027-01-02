import {createFixedClock} from '@astra/engine/simulation'
import {createSweep} from '@astra/engine/geometry'
import {version,day,leaders,ownership,troops,unitHouses,validate,xy,distance,position,route} from './scenario.mjs'
import {history,decide} from '../../ai/owari.mjs'
import {signals,remember} from './signals.mjs'
import {engage,exchange,fielded,strength} from './battle.mjs'
import {mobilize,validateCorps,staffActions,staffOrder,staffView} from './corps.mjs'
import {deploy,stepFront,settle,leader,stow,checkLoadout} from './personal.mjs'

// Both campaign adapters commit one second at a time. Inspection never
// skips a decision. Only the original day desk supports stepping a manual pause.
export function advanceWorld(w,commit,seconds,{budget=Infinity,stop='',stepManual=false}={}){
  if(!Number.isSafeInteger(seconds)||seconds<0||budget!==Infinity&&(!Number.isSafeInteger(budget)||budget<1))
    throw RangeError('time')
  const begin=w.now,limit=begin+Math.min(seconds,budget)
  while(w.now<limit&&!w.pause.dialogue&&!w.pause.decision&&(stepManual||!w.pause.manual)){
    const n=w.events.length
    w.now++
    commit()
    if(stop&&w.events.length>n&&(stop==='事项'||w.events.slice(n).some(e=>e.kind===stop)))break
  }
  return {elapsed:w.now-begin,remaining:seconds-(w.now-begin)}
}

export function priorReceipt(w,input){
  const id=input?.id
  if(!id||typeof id!=='string'||id==='__proto__')return {error:'缺少请求号'}
  if(Object.hasOwn(w.receipts,id))return structuredClone(w.receipts[id])
  if(input.epoch!==w.epoch||input.actor!==w.control||input.time!==w.now)return {error:'交接或时刻已变'}
  return null
}

export function transferControl(w,target){
  w.control=target
  w.epoch++
  w.speed=1
  delete w.pause.dialogue
  delete w.pause.decision
}

function seed(map,o){
  const w={version,hash:map.hash,now:0,branch:o.branch||'main',parent:o.parent||null,random:{battle:o.seed??1560},
    units:{},people:{},owners:{...ownership},orders:[],mail:[],events:[],battles:{},inputs:[],receipts:{},
    control:o.control??null,epoch:0,mode:o.mode||'free',play:'map',speed:1,pause:{},
    window:8*3600,preference:o.preference!==false,scoutAt:o.scoutAt??17900,queries:0}
  for(const [id,name,side,home,n,boss,goal,prep] of troops){
    const roll=Array.from({length:n},(_,i)=>i?id+'-'+i:id)
    for(const person of roll)w.people[person]={home:id,wound:null}
    const unit=w.units[id]={id,name,side,home,at:home,...map.sites[home],boss,roll,guard:home===goal,
      goal,prep:prep+(id==='rear'?(o.delay||0):0),known:{},morale:100,fatigue:0,revision:0,
      wake:home===goal||id==='oda'?null:0,path:null,tail:xy(map.sites[home]),battle:null,last:0,
      authority:boss||id,received:0,standing:goal}
    if(id==='rear')unit.wake=5200
    if(id==='washi')unit.wake=2700
  }
  for(const u of Object.values(w.units)){
    for(const v of Object.values(w.units))if(v.boss===u.id||v.id===u.boss)
      remember(u,{id:v.id,...xy(v),seen:0,goal:v.goal},0,'战前部署')
    u.holdings={...ownership}
  }
  mobilize(w)
  return w
}
export function check(w,map){
  if(w.version!==version||w.hash!==map.hash||!Number.isSafeInteger(w.now)||w.now<0||
    ![null,...leaders].includes(w.control)||!['free','career'].includes(w.mode)||
    ![1,2,4].includes(w.speed)||!['map','field'].includes(w.play))throw Error('剧本或路网版本不符')
  const persons=[],units=Object.values(w.units)
  if(!Number.isSafeInteger(w.random.battle)||!Number.isSafeInteger(w.epoch)||!Array.isArray(w.inputs)||
    !Array.isArray(w.orders)||!Array.isArray(w.mail)||!w.pause||!w.receipts)throw Error('日程损坏')
  for(const [id,,side,,n,boss] of troops){
    const u=w.units[id]
    if(!u||!Number.isFinite(u.x)||!Number.isFinite(u.y)||u.id!==id||
      u.battle&&(!w.battles[u.battle]?.units.includes(id)||u.path))throw Error('队伍状态异常')
    persons.push(...u.roll)
    if(!u.known||!u.holdings||u.boss!==boss||u.side!==side||!u.roll.includes(id))throw Error('名册损坏')
    for(let i=0;i<n;i++){
      const person=w.people[i?id+'-'+i:id]
      if(person?.home!==id)throw Error('身份记录损坏')
      checkLoadout(person.personal)
      if(person.personal?.hp===0&&!person.wound)throw Error('亲战状态损坏')
    }
  }
  for(const [i,m] of w.mail.entries()){
    if(m.id!=='m'+(i+1)||!w.units[m.to]||!w.units[m.from]||!m.path||
      m.type==='军令'&&w.orders[m.claim.seq-1]?.mail!==m.id)throw Error('传报记录损坏')
    if(m.active||m.stranded)persons.push(m.carrier)
  }
  for(const b of Object.values(w.battles))if(!b.end){
    const used=new Set()
    if(!Number.isInteger(b.next)||b.next<=w.now||b.units.some(id=>w.units[id]?.battle!==b.id))
      throw Error('交锋进度损坏')
    for(const [id,line] of Object.entries(b.front))for(const person of line){
      if(used.has(person)||!w.units[id].roll.includes(person)||w.people[person].wound)throw Error('战线名册损坏')
      used.add(person)
    }
  }
  for(const u of [...units,...w.mail])if(u.path){
    const p=u.path
    if(!p.legs.length||p.end!==p.start+p.time||p.legs.some((q,i)=>!Number.isFinite(q.x+q.y+q.t)||
      i>0&&q.t<=p.legs[i-1].t))throw Error('行程损坏')
  }
  if(units.length!==troops.length||persons.length!==troops.reduce((sum,t)=>sum+t[4],0)||
    new Set(persons).size!==persons.length||Object.keys(w.people).length!==persons.length||
    persons.some(id=>!Object.hasOwn(w.people,id)))throw Error('名册重复或缺失')
  if(w.events.some((e,i)=>e.id!==i+1||e.time>w.now||e.cause>=e.id))throw Error('事实链损坏')
  validateCorps(w)
  return true
}
export function world(map,options={},saved=null){
  validate(map)
  const w=saved===null?seed(map,options):JSON.parse(saved)
  check(w,map)
  const units=Object.values(w.units),{oda,ima,rear}=w.units
  const sweep=createSweep()
  const plan=(...args)=>{w.queries++;return route(map,...args)}
  function event(kind,actor,target,cause,eyes,detail={}){
    const id=w.events.length+1
    const where=w.units[actor]||w.mail.find(m=>m.carrier===actor&&m.active)
    w.events.push({id,time:w.now,kind,actor,target,cause:cause||0,eyes:[...eyes],detail,position:where?xy(where):null})
    return id
  }
  const ctx={w,map,event,plan,retreat}
  const mail=signals(ctx)
  let field=null,stepping=false
  function enterFront(){
    if(field||w.pause.dialogue)return null
    field=deploy(w)
    if(!field)return null
    w.play='field';w.speed=1
    delete w.pause.decision
    reset()
    return structuredClone(field)
  }
  function fight(input={},combat){
    if(!field||w.pause.dialogue)return null
    stepFront(field,input,combat)
    if(Math.floor(field.t+1e-8)>w.now-field.start){
      stepping=true
      try{advance(1,{inspect:true})}finally{stepping=false}
      if(w.pause.decision&&!field.outcome)field.outcome='军情有变'
    }
    const frame=structuredClone(field)
    if(field.outcome){
      frame.result=settle(ctx,field)
      field=null
      w.play='map';w.pause.decision=true
      reset()
    }
    return frame
  }
  ctx.report=mail.report
  function start(u,targets,cause,path=plan(u,targets,false,u.fatigue)){
    if(path.status!=='found')return path.status
    const goal=typeof targets.at(-1)==='string'?targets.at(-1):'野外'
    const prev=u.path
    if(prev||u.tailPath)u.oldTail={path:prev||u.tailPath,until:w.now+Math.ceil(u.roll.length/12)*60}
    u.tailPath=null
    u.stoppedAt=null
    u.path={...path,goal,start:w.now,end:w.now+path.time}
    u.revision++
    u.wake=null
    u.at=null
    u.formed=w.now
    u.last=event(prev||cause&&w.events[cause-1]?.kind==='受令'?'改道':'行军',u.id,goal,cause,[u.id],
      {end:u.path.end,revision:u.revision,from:xy(u)})
    return null
  }
  function retreat(u){
    const dest=u.guard?(u.side==='oda'?'kiy':'kutsu'):u.home
    const error=start(u,[dest],u.last)
    if(error)u.last=event('退路受阻',u.id,dest,u.last,[u.id],{error})
  }
  function evaluate(){
    if(w.opportunity?.reason)return
    const next=history(w,{
      oda:oda.path?.goal==='zen'?oda.path.end-w.now:w.costs.oda,
      report:w.mail.find(m=>m.type==='告急'&&m.active)?.path.end-w.now||w.costs.report,
      ima:Math.max(0,(ima.wake??w.now)-w.now)+w.costs.ima})
    if(next.status!==w.opportunity?.status)
      next.last=event('机会'+next.status,'oda','ima',w.opportunity?.last,[],next.reason?{reason:next.reason}:{missing:next.missing})
    else next.last=w.opportunity.last
    w.opportunity=next
  }
  function choose(u,cause,order=null,unreachable=false){
    const rearSeen=u.known.rear?.at==='zen'
    const basis={id:u.id,at:u.at,order,unreachable,alert:u.alert,refused:u.refused,free:u.roll.length>=3,
      morale:u.morale,battle:u.battle,rearSeen,waited:u.waited}
    basis.strategy=w.opportunity.strategy[u.id]
    basis.reason=order?'已收军令':u.alert?'军报送达':u.at==='zen'?'抵达会合处':'既有部署'
    const decision=decide(basis,w.preference&&!!basis.strategy)
    u.last=event('决策',u.id,decision.selected,cause,[u.id],decision)
    return decision.selected
  }
  function receive(m){
    const u=w.units[m.to],{seq,goal}=m.claim,order=w.orders[seq-1]
    const path=plan(u,[goal],false,u.fatigue)
    const obsolete=seq<=u.received
    const answer=obsolete?'旧令':choose(u,m.last,seq,path.status!=='found'||u.routed)
    u.received=Math.max(u.received,seq)
    order.last=event(answer,u.id,goal,obsolete?m.last:u.last,[u.id],{seq})
    if(answer==='受令'){
      if(m.claim.post)u.post={...m.claim.post,seq}
      if(u.executing)w.orders[u.executing-1].state='已改令'
      u.executing=seq
      u.goal=goal
      u.done=false
      u.ordered=true
      start(u,[goal],order.last,path)
      order.last=u.last
    }
    mail.receipt(m,u,answer)
  }
  function wake(u){
    u.wake=null
    if(u.battle||u.routed||u.diverted)return
    if(u.id===w.control&&(u===oda||u.alert&&!u.signed&&!u.refused||u.waited)){
      w.pause.decision=true
      return
    }
    if(u===ima&&u.alert&&!u.signed&&!u.refused){
      const action=choose(u,u.alert)
      if(action==='召回'){
        const error=mail.sign(u,'pass',u.last)
        if(error)u.last=event('受阻',u.id,'wing',u.last,[u.id],{error})
      }else u.refused=true
      if(u.readyAt>w.now){u.wake=u.readyAt;return}
      if(u.done||u.path)return
    }
    if(u.path||u.done)return
    if(u.holdUntil>w.now){u.wake=u.holdUntil;return}
    if(u===rear&&u.at==='zen'){
      u.goal='pass'
    }else if(u===oda&&u.at==='zen'){
      if(choose(u,u.last)==='等候'){
        u.waited=true
        u.wake=w.now+1200
        return
      }
      u.goal='pass'
    }else if(u.id==='washi'){
      if(!u.known.matsu)return
      u.goal='maru'
    }else if(!u.raised){
      if(u===oda&&!u.alert)return
      const action=choose(u,u.alert||u.last)
      if(action!=='整队')return
      u.raised=true
      u.readyAt=u.wake=w.now+u.prep
      u.last=event('整队',u.id,u.goal,u.last,[u.id],{end:u.wake})
      return
    }
    const path=u.goal==='zen'?['atsuta','zen']:u===ima?['east','pass']:u.goal==='pass'?['naka','pass']:[u.goal]
    const error=start(u,path,u.last)
    if(error){
      u.last=event('受阻',u.id,u.goal,u.last,[u.id],{error})
      if(error==='budgetExceeded')u.wake=w.now+600
    }
  }
  function move(u){
    const p=u.path,prev=xy(u)
    Object.assign(u,position(p,w.now))
    u.heading=Math.atan2(u.y-prev.y,u.x-prev.x)
    u.fatigue=Math.min(100,u.fatigue+1/540)
    const delay=Math.ceil(u.roll.length/12)*60
    const tail=w.now-delay
    u.tail=position(u.oldTail&&w.now<u.oldTail.until?u.oldTail.path:p,tail)
    if(w.now!==p.end)return
    u.at=p.goal
    u.path=null
    u.formed=w.now
    u.tailPath=p
    u.last=event('抵达',u.id,u.at,u.last,[u.id],{revision:u.revision})
    if(u.executing){
      const order=w.orders[u.executing-1]
      order.state='完成'
      order.last=u.last
      u.executing=null
    }
    if((u===oda||u===rear&&!u.ordered)&&u.at==='zen'&&!u.diverted)u.wake=w.now+(u===rear?120:0)
    else u.done=true
    if(u.id===w.control)w.pause.decision=true
  }
  function see(a,b){
    const old=a.known[b.id]
    if(old&&old.source==='目击'&&old.at===b.at&&distance(old,b)<.22)return
    remember(a,{id:b.id,...xy(b),seen:w.now,at:b.at},w.now,'目击')
    if(!old||old.source!=='目击'||old.at!==b.at){
      const seen=event('目击',a.id,b.id,a.last,[a.id],{position:xy(b)})
      if(a.id==='maru'&&b.id==='matsu'&&!a.warned&&b.path){
        a.warned=!!mail.report(a,'告急',seen)
      }
      if(a.id==='washi'&&b.id==='matsu'&&!a.warned&&!a.ordered){
        a.warned=true
        a.wake=Math.max(w.now,2700)
      }
      if(a===oda&&b===rear&&a.waited&&b.at==='zen'&&a.at==='zen')a.wake=w.now
    }
  }
  function detect(){
    return scanContacts(map.grid,sweep,units,w.now>=19800&&w.now<20700?.46:1,see,(a,b)=>a.side!==b.side)
  }
  function commit(){
    let moving=false
    for(const u of units){
      u.prev=null
      if(u.path){moving=true;u.prev=xy(u);move(u)}
      else if(u.tailPath){
        const t=w.now-Math.ceil(u.roll.length/12)*60
        const cutoff=Math.min(u.tailPath.end,u.stoppedAt??u.tailPath.end)
        u.tail=position(u.tailPath,Math.min(t,cutoff))
        if(t>=cutoff){u.tailPath=null;u.stoppedAt=null}
      }
    }
    mail.move()
    const pairs=moving||w.now===0||w.now%60===0?detect():[]
    const letters=mail.deliver()
    for(const b of Object.values(w.battles))if(b.next===w.now)exchange(ctx,b)
    for(const [a,b] of pairs)if(!a.routed&&!b.routed&&(!a.battle||!b.battle))engage(ctx,a,b)
    if(w.now===w.scoutAt&&!ima.routed&&!ima.battle&&!ima.diverted)mail.scout(ima)
    // Simultaneous amendments in the same chain are examined newest first.
    for(const m of letters.sort((a,b)=>b.claim.seq-a.claim.seq))receive(m)
    for(const u of units)if(u.wake!==null&&u.wake<=w.now)wake(u)
    if(w.now===w.window+1||w.now===0||w.events.length!==w.checked){
      evaluate()
      w.checked=w.events.length
    }
  }
  if(saved===null){
    w.costs={oda:plan(oda,['atsuta','zen']).time,ima:plan(ima,['east','pass']).time,
      report:plan(w.units.maru,['kiy'],true).time}
    for(const u of units)u.last=event('原令',u.id,u.goal,0,[u.id,u.authority],{issuer:u.authority,home:u.home})
    evaluate()
    commit()
  }
  function request(input){
    if(field)return {error:'亲战中'}
    const {id,epoch,actor,action,target,developer=false}=input
    const previous=priorReceipt(w,input)
    if(previous)return previous
    const u=w.units[actor]
    let error=null
    if(action==='接管'){
      if(!developer&&(w.mode!=='free'||!target)||![...leaders,null].includes(target)||
        target&&w.people[target].wound)return {error:'不能接管'}
      if(u&&!u.path&&!u.battle&&!u.done&&u.wake===null)u.wake=w.now+1
      transferControl(w,target)
      event('接管',target,actor,0,[])
    }else{
      if(!u||w.now>=day||w.pause.dialogue||u.routed||w.people[u.id].wound)return {error:'当前无法发令'}
      if(input.revision!==u.revision)return {error:'行程已变'}
      if(staffActions.includes(action))error=staffOrder(ctx,mail,u,action,target)
      else if(action==='召回'&&u===ima)error=mail.sign(u,target||'pass',u.alert||u.last)
      else if(action==='保留'&&u===ima){
        if(u.signed)error='已签令，须另发改令'
        else u.refused=true
      }
      else if(u.battle&&['强攻','坚守','轮替','撤退'].includes(action)){
        const b=w.battles[u.battle]
        const allies=b.units.map(id=>w.units[id]).filter(v=>v!==u&&v.side===u.side)
        if(action==='轮替'&&!allies.length)return {error:'尚无援军可接替'}
        const active=b.front[u.id]?.length
        if(!active&&['强攻','坚守'].includes(action))return {error:'本队在后阵，须先轮替上前'}
        if(action==='强攻'&&u.fatigue>85)return {error:'疲劳过重，无法强攻'}
        u.withdraw=action==='撤退'
        u.relieve=action==='轮替'&&!!active
        for(const v of allies)v.relieve=action==='轮替'&&!active
        u.stance=action
      }
      else if(u.battle)error='已接敌，可下令撤退'
      else if(action==='等候'){
        u.holdUntil=u.wake=w.now+1200
        u.waited=true
        if(u.path){u.tailPath=u.path;u.stoppedAt=w.now}
        u.path=null
        u.revision++
      }else if(action==='行军'||action==='先行'&&u===oda){
        const dest=action==='先行'?'pass':target
        const via=action==='先行'?(u.at==='kiy'?['atsuta','zen','naka','pass']:u.at==='zen'?['naka','pass']:['pass']):
          dest==='zen'&&u.at==='kiy'?['atsuta','zen']:[dest]
        error=start(u,via,u.last)
        if(!error){
          // A detour only invalidates the window if the committed march plus
          // a return to the intercept area no longer fits, even at fresh pace.
          const returnLeg=plan(u.path.legs.at(-1),['pass'])
          u.diverted=u.path.end+(returnLeg.time??Infinity)>w.window
          u.goal=u.path.goal
          u.done=false
          u.holdUntil=0
        }
      }else error='无权下令'
      if(!error){
        delete w.pause.decision
        if(!staffActions.includes(action))u.last=event('玩家'+action,actor,typeof target==='string'?target:null,u.last,[actor])
      }
    }
    if(error)return {error}
    evaluate()
    w.inputs.push(structuredClone(input))
    return {...(w.receipts[id]={ok:true,epoch:w.epoch})}
  }
  function act(action,target,developer=false){
    return request({action,target,developer,id:'i'+(w.inputs.length+1),actor:w.control,epoch:w.epoch,
      revision:w.units[w.control]?.revision,time:w.now})
  }
  function advance(seconds,{stop='',budget=day,inspect=false}={}){
    if(field&&!stepping)return {elapsed:0,remaining:seconds}
    return advanceWorld(w,commit,seconds,{budget,stop,stepManual:inspect})
  }
  function pause(reason,on){
    if(!['manual','dialogue','decision'].includes(reason)||reason==='manual'&&w.mode==='career'&&on)return false
    reset()
    if(on)w.pause[reason]=true
    else delete w.pause[reason]
    return true
  }
  const clock=createFixedClock({hz:1,maxSteps:7200,maxFrameSeconds:1,epsilon:1e-8})
  function reset(){clock.reset()}
  function rate(){return w.play==='field'?1:60*w.speed}
  function frame(seconds){
    if(Object.values(w.pause).some(Boolean)){reset();return 0}
    let steps=0
    clock.advance(seconds,rate(),()=>steps++)
    const {elapsed}=advance(steps)
    if(elapsed!==steps)reset()
    return elapsed
  }
  return {advance,act,request,pause,frame,rate,reset,enterFront,fight,
    fieldStatus(){return {identity:w.units[w.control].name+'　·　军团长'}},
    fieldHouse(id){
      const unit=w.people[id]?.home
      return unitHouses[unit]??w.units[unit]?.side
    },
    campActor(){return leader(w)},
    stow(a){
      if(field||w.play!=='field'||a.id!=='oda')throw Error('当前不在砦外')
      stow(w,a)
    },
    speed(v){if(![1,2,4].includes(v)||w.play==='field')return false;w.speed=v;reset();return true},
    play(mode){if(!['field','map'].includes(mode))throw Error('模式');w.play=mode;w.speed=1;reset()},
    save(){if(field)throw Error('请先结束亲战');check(w,map);return JSON.stringify(w)},
    view(id=w.control){return project(w,id)},
    get time(){return w.now},get control(){return w.control},get paused(){return Object.keys(w.pause).length>0}}
}

export function scanContacts(grid,sweep,units,range,see,isEnemy){
  const contacts=[]
  for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){
    const a=units[i],b=units[j]
    if(a.routed||b.routed||a.battle&&a.battle===b.battle)continue
    const dx=a.x-b.x,dy=a.y-b.y
    if(Math.abs(dx)>1.1||Math.abs(dy)>1.1)continue
    const d=dx*dx+dy*dy
    if(d>range*range||!grid.sight(a,b))continue
    see(a,b);see(b,a)
    if(!isEnemy(a,b)||d>.24*.24||a.battle&&b.battle)continue
    if(d<=.21*.21||swept(sweep,a.prev||a,a,b.prev||b,b,.21)){
      const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
      if(grid.at(mid.x,mid.y)&&!grid.afloat(mid.x,mid.y))contacts.push([a,b])
    }
  }
  return contacts
}

export function swept(sweep,a0,a1,b0,b1,radius){
  const body=(a,b)=>{
    const p={...xy(a),z:0},q={...xy(b),z:0}
    return {a0:p,a1:q,b0:p,b1:q,radius:radius/2}
  }
  return sweep({},body(a0,a1),body(b0,b1)).status==='hit'
}

function project(w,id){
  const all=id==='all',u=w.units[id]
  const view={now:w.now,control:w.control,epoch:w.epoch,mode:w.mode,play:w.play,speed:w.speed,pause:w.pause,
    units:[],events:[],owners:all?w.owners:u?.holdings||{},mail:[],battles:[],orders:[],
    houses:staffView(w,id,all)}
  if(all||u){
    for(const v of Object.values(w.units)){
      const {id,name,side,x,y,at,tail,path,battle,morale,fatigue,goal,wake}=v
      if(all||v===u){
        const b=w.battles[battle]
        const front=b&&{round:b.round,next:b.next,width:b.width,active:b.front[id]?.length||0,
          allies:b.units.filter(k=>w.units[k].side===side&&k!==id),enemies:b.units.filter(k=>w.units[k].side!==side)}
        view.units.push({id,name,side,x,y,at,tail,path,battle,morale,fatigue,goal,wake,front,
          heading:v.heading,delay:Math.ceil(v.roll.length/12)*60,personal:!!b?.personal?.[id],
          attached:v.roll.filter(k=>w.people[k].home!==id).length,
          incapacitated:!!w.people[id].wound,
          post:v.post,stance:v.stance,routed:v.routed,wounded:v.roll.filter(k=>w.people[k].wound).length,
          ready:strength(w,v),fit:fielded(w,v).length,source:'本队',seen:w.now})
      }
      else if(battle&&battle===u.battle)view.units.push({id,name,side,x,y,seen:w.now,source:'同阵'})
      else if(u.known[id])view.units.push({id,name,side,...u.known[id]})
    }
    if(all){
      view.opportunity=w.opportunity
      view.orders=w.orders
      view.mail=w.mail.filter(m=>m.active)
      view.battles=Object.values(w.battles)
    }
    const refs=new Map()
    for(const e of w.events){
      if(!all&&!e.eyes.includes(id))continue
      const seq=all?e.id:view.events.length+1
      refs.set(e.id,seq)
      const {time,actor,target,kind,detail}=e
      const safe=all?detail:kind==='交锋'?{round:detail.round,loss:detail.hit.filter(k=>w.people[k].home===id).length}:
        ['接触','增援','停战','脱离'].includes(kind)?{}:{...detail,mail:undefined}
      view.events.push({id:seq,time,actor,target,kind,cause:refs.get(e.cause)||0,detail:safe,
        position:all||e.actor===id?e.position:null})
    }
  }
  return structuredClone(view)
}

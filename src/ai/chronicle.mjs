// Chronicle agents turn scenario historical preferences into one local intent.
// They only consume a person's projection (view) and their own completion
// memory; the runtime still validates authority, roads and delivery through
// the same command/order path as the player. No hidden unit coordinates are
// inputs to these choices.

import {searchPlan,regressGoals} from './owari.mjs'
import {nextCaptain,casualtyShock} from './tactics.mjs'
export {casualtyShock}

// A local postwar duty. Each actor sees only their own sighting, orders
// or delivered message. Control, travel and authority are checked by the world.
export function courtDuty({duty,victory,atBattle,received,atCourt,offer,confirmed}){
  if(duty==='commander'&&victory&&atBattle)return 'return'
  if(duty==='herald'&&received&&atCourt)return 'announce'
  if(duty==='host'&&atCourt&&offer&&confirmed)return 'accept'
  return null
}

// Pay from the commander's own roll. A point is worth at most one kan,
// with a twentieth of the available purse reserved as the ceiling per win.
// Scale down together, leaving rounding remainders with the army.
export function planCompanyAwards({won,canPay,balance,rows}){
  if(!won||!canPay||!Number.isSafeInteger(balance)||balance<20)return {}
  const candidates=rows.filter(r=>r.eligible&&Number.isSafeInteger(r.score)&&r.score>0)
  const weight=candidates.reduce((sum,r)=>sum+r.score,0)
  if(!weight)return {}
  const limit=Math.min(weight,Math.floor(balance/20))
  return Object.fromEntries(candidates.map(r=>[r.leader,Math.floor(r.score*limit/weight)])
    .filter(([,amount])=>amount>0))
}

// Resolve the crew available at each handoff, not today's survivors.
// Legacy encounters have only a mutable leader and change count.
export function validateRelays(g,c,ranks,team,tick){
  const count=n=>Number.isSafeInteger(n)&&n>=0
  if(g.relays!==undefined){
    if(!Array.isArray(g.relays)||g.relays.length!==g.changes||g.changes>c.members.length)
      throw Error('备队接旗记录损坏')
    if(g.changes){
      const squad=new Map(ranks.filter(a=>a.team===team&&a.number===c.number).map(a=>[a.pid,a]))
      const fallen=new Set()
      let prior=c.leader,last=0
      for(const transfer of g.relays){
        fallen.add(prior)
        if(!count(transfer?.tick)||transfer.tick<=last||transfer.tick>tick||squad.get(prior)?.hp||
          typeof transfer.reserve!=='boolean'||!Array.isArray(transfer.eligible)||
          !transfer.eligible.length||transfer.eligible.length>squad.size||
          new Set(transfer.eligible).size!==transfer.eligible.length||
          transfer.eligible.some(pid=>fallen.has(pid)||!squad.has(pid)||
            !transfer.reserve&&!squad.get(pid).active))throw Error('备队接旗记录损坏')
        prior=nextCaptain(c,new Set(transfer.eligible))
        last=transfer.tick
      }
      if(g.leader!==prior&&(g.leader!==null||[...squad.values()].some(a=>a.hp)))
        throw Error('备队接旗记录损坏')
    }
  }
}

// Field coordinates expire when combat returns to campaign time. Reconcile
// casualties even on the last exchange, when no new front will be selected.
// The sealed muster stays intact. Survivors already at the front take priority.
export function relieveCompanies(command,rows,present,front=present){
  for(const row of rows){
    const g=command.companies.find(c=>c.number===row.number)
    const replaced=!present.has(g.leader)||!row.members.includes(g.leader)
    if(replaced){
      g.leader=nextCaptain(row,present,front)
      if(g.leader)g.changes++
    }
    if(!g.leader)g.order='withdraw'
    else if(g.manual||replaced)g.order=command.order==='withdraw'||g.order==='withdraw'?'withdraw':'regroup'
    delete g.manual
    delete g.pending
    delete g.reforming
    if(g.relays?.length)delete g.relays
    delete g.scattered
    delete g.rallyAt
  }
}

// The close fight and the next campaign exchange use the same company IDs.
// 'fit' includes reserves. Only 'ready' may take a place in this exchange.
export function companyFront({command,commander,rows,fit,ready,limit,round,stance,morale}){
  const present=new Set(fit),available=new Set(ready)
  relieveCompanies(command,rows,present,available)
  const total=rows.reduce((n,r)=>n+r.members.length,0)
  const pressure=Math.round(100*(total-fit.length)/Math.max(1,total))
  const broken=stance==='撤退'||morale<=20
  const order=broken?'withdraw':!commander||stance==='坚守'||morale<40||pressure>=35?'hold':
    stance==='强攻'?'assault':'advance'
  // A sighting in the close fight expires before this two-minute exchange.
  delete command.alarm
  Object.assign(command,{round,commander,order,morale,pressure,stance})
  const files=rows.map(row=>{
    const g=command.companies.find(c=>c.number===row.number)
    const alive=row.members.filter(id=>present.has(id))
    const lost=1-alive.length/row.members.length
    g.spirit=Math.max(0,Math.round(morale-45*lost-(g.changes?8:0)))
    const ranged=row.arm==='bow'||row.arm==='gun'
    const exhausted=g.spirit<20&&g.order!=='regroup'
    g.order=broken||!alive.length||!g.spirit?'withdraw':exhausted?'regroup':
      ranged?'cover':order==='hold'?'hold':row.arm==='horse'?
        ['flank','charge','regroup'][round%3]:'advance'
    const file=alive.filter(id=>available.has(id)&&id!==commander)
    const shift=(round*3)%Math.max(1,file.length)
    const weight=g.order==='withdraw'||g.order==='regroup'?0:g.order==='charge'?4:
      g.order==='hold'||g.order==='advance'?3:g.order==='cover'?2:1
    g.deployed=0
    return {g,weight,queue:file.slice(shift).concat(file.slice(0,shift))}
  })
  const line=[]
  if(files.length&&files.every(f=>f.g.order==='withdraw'))command.order='withdraw'
  while(line.length<limit){
    let next
    for(const f of files)if(f.weight&&f.queue.length&&
      (!next||(f.g.deployed+1)*next.weight<(next.g.deployed+1)*f.weight))next=f
    if(!next)break
    line.push(next.queue.shift())
    next.g.deployed++
  }
  return line
}

// Prepare public objectives from the scenario and terrain alone. Opportunity
// status, hidden enemy positions and other people's mail never enter this plan.
export function prepareObjectives(sc,travel) {
  const plans={}
  for (const [person,objective] of Object.entries(sc.objectives || {})) {
    const {unit,goal,legs,window}=objective
    const end=sc.opportunities.find(o=>o.id===window)?.window?.[1] ?? sc.endAt
    const actions=legs.map(([id,requires,gives,reason,bias=0])=>({
      id,requires,gives,reason,consumes:[requires],cost:travel(requires,gives),risk:0,bias
    })).filter(a=>Number.isFinite(a.cost))
    // Published preparations describe feasible origins only. The historical
    // deadline and the hidden opportunity state stay on the world side.
    const rules=actions.map(a=>[a.gives,a.requires,person,a.id,a.cost])
    const origins={}
    for(const from of new Set(actions.map(a=>a.requires))){
      const route=regressGoals([goal],new Set([from]),rules,end)
      origins[from]=route.paths[0]?.map(a=>a.action) || []
    }
    const lead=objective.lead || {}
    const signal=lead.from ? travel(lead.from,lead.to,true) : 0
    plans[person]={...objective,unit,goal,actions,origins,deadline:end,signal,detachment:sc.detachments?.[unit]}
  }
  return plans
}

// Only the inspector receives these estimates. The agent gets the public
// assignment and must reconstruct a feasible next action from its own view.
export function forecastObjectives(plans,w){
  const result={}
  for(const [person,p] of Object.entries(plans)){
    const u=w.units[p.unit], actor=w.people[person]
    const facts=new Set(),rules=[]
    const ready='ready', informed='informed'
    if (!p.requires || actor.knowledge.facts[p.requires]) facts.add(informed)
    else {
      const mail=w.mail.find(m=>m.to===person && m.topic===p.requires && m.status==='transit')
      if (mail || p.lead) rules.push([informed,null,mail?.from || p.lead.sender,
        mail?'在途传报':'等待前线传报',mail?Math.max(0,mail.path.end-w.now):p.signal])
    }
    const prep=Math.max(0,(p.after||0)-w.now)
    if (!prep && facts.has(informed)) facts.add(ready)
    else rules.push([ready,informed,person,'整队',prep])
    const at=u.at || u.path?.goal
    if(u.path)rules.push([at,null,person,'已在行军',Math.max(0,u.path.end-w.now)])
    else if(u.at && (u.at===p.goal || facts.has(ready))) facts.add(u.at)
    else if(u.at)rules.push([u.at,ready,person,'就地待命',0])
    for(const a of p.actions)rules.push([a.gives,a.requires,person,a.id,a.cost])
    const plan=regressGoals([p.goal],facts,rules,p.deadline)
    const reason=!actor.alive||actor.wounded?'人物失去行动能力':u.routed?'部队溃退':
      u.at===p.goal?'已到达':u.skirmish?'接战中':w.control===person?'玩家执掌':
      w.now>p.deadline?'窗口已过':plan.exhausted?'预算耗尽':plan.latest==null?'缺少条件或路线':
      plan.latest<w.now?'预计迟到':'准备'
    result[person]={...plan,asOf:w.now,goal:p.goal,reason,deadline:p.deadline}
  }
  return result
}

function localPlan(view,objective,done,alarm) {
  const {unit,goal,requires,after=0,actions,origins}=objective
  const u=ownUnit(view,unit)
  const rejected=[]
  const blocked = !u || !view.you.authority.includes(unit) ? '无权调动' :
    u.path || u.skirmish || u.routed ? '部队正在行动' :
    u.morale<40 ? '士气不足，等待整队' :
    view.now<after ? '尚未就绪' :
    requires && !(requires==='kyoto_news'?alarm:view.facts?.[requires]) ? '尚未获报' :
    u.at===goal?'已到达':!origins[u.at]?.length?'已偏离路线':null
  const options=actions.filter(a=>{
    const reason=blocked || (done[a.id]!=null?'已下令':null)
    if (reason) rejected.push({id:a.id,reason})
    return !reason
  })
  // No risk from unseen enemies. A witnessed formation costs a detour
  // only while the observation is fresh enough to act on.
  for(let i=0;i<options.length;i++){
    const a=options[i]
    const threat=view.units.some(v=>v.source==='sight' && v.side!==view.you.side &&
      v.at===a.gives && view.now-v.seen<=600 && objective.enemies?.includes(v.side))
    if(threat)options[i]={...a,risk:Math.max(1800,a.cost)}
  }
  const result=searchPlan([u?.at],options,goal,32,{basis:u?.at,rejected})
  const selected=options.find(a=>a.id===result.selected)
  const plan={goal,at:u?.at,steps:result.choices[0]?.steps||[],
    choices:result.choices,rejected,expanded:result.expanded,
    basis:requires ? view.facts?.[requires]?.source || requires : '本职',
    risks:options.filter(a=>a.risk).map(a=>a.id)}
  if (!selected) return {plan}
  return {plan,rule:selected.id,wait:30,
    action:{kind:'order',unit,to:selected.gives,reason:selected.reason}}
}

function ownUnit(view, id) {
  return view?.units?.find(u => u.id === id && (u.source === 'self' || u.source === 'command'))
}

export function agentDecision({scenarioId, personId, view, objective, alert, memory = {}}) {
  if (!view?.you?.alive || view?.you?.wounded) return {wait: 120}
  const done = memory.done || {}
  if(objective?.detachment){
    const u=ownUnit(view,objective.unit)
    const plan=objective.detachment
    // A returning column must reconnoitre before it can occupy a vacant seat.
    // The officer only sees reports brought to the column, never global ownership.
    if(plan.succession&&u?.at===plan.refuge&&!u.path&&!u.skirmish&&!u.routed&&u.leader===personId){
      const gate=view.you.inquiry
      if(gate==='ready'||gate==='vacant')return {wait:30,action:{kind:'gate',
        choice:gate==='ready'?'侦察城门':'接收空城'}}
      return {wait:120}
    }
    if(u?.at===plan.post&&!u.path&&!u.skirmish&&!u.routed&&view.you.authority.includes(u.id)){
      const reports=view.messages.filter(m=>m.to===personId&&m.status==='delivered'&&
        m.kind==='report'&&m.topic.startsWith('camp:')&&m.claims)
      for(const m of reports){
        if(done[m.topic]!=null||!['fallen','alive','wounded'].includes(m.claims.condition)||
          !m.claims.retreated&&m.claims.condition!=='fallen'||
          !reports.some(other=>other.topic===m.topic&&other.from!==m.from))continue
        const to=m.claims.condition==='fallen'?plan.refuge:u.home
        if(!to||to===u.at)continue
        return {rule:m.topic,wait:30,plan:{goal:to,steps:[m.topic],basis:m.id,rejected:[]},
          action:{kind:'order',unit:u.id,to,reason:m.claims.condition==='fallen'?'接报主将阵亡，收拢本队':'两路军报证实本阵已退，收拢本队'}}
      }
    }
  }
  const news = view.facts?.kyoto_news
  const alarm = news && (news.claims?.state === 'under_attack' && news.claims?.site ||
    news.claims?.nobunaga === 'seen_alive_at_exit')
  const vanguard = ownUnit(view, 'hashiba-vanguard')
  const route=objective && localPlan(view,objective,done,alarm)
  if (route?.action) return route
  if (objective?.follow && done[objective.follow.id] == null) {
    const {id,from,to,reason}=objective.follow
    const unit=ownUnit(view,objective.unit)
    const victory=view.aftermath?.findLast(r=>r.site===from && r.units.some(u=>u.id===unit?.id))
    if(victory?.winner===view.you.side && unit && !unit.path && !unit.skirmish && !unit.routed && unit.at===from)
      return {rule:id, wait:30,plan:{goal:to,steps:[id],rejected:[],basis:victory.id},
        action:{kind:'order',unit:unit.id,to,reason}}
  }
  if (scenarioId === 'honnoji1582' && (personId === 'nobunaga' || personId === 'mori_ran') &&
      done.alarmHeir == null) {
    const sk = view.skirmishes?.find(s => s.status === 'active' && s.units.includes(view.you.unit))
    const attacker = view.units.find(u=>u.source==='sight' && u.side!==view.you.side &&
      u.at===sk?.site && sk?.units.includes(u.id))
    if (sk && attacker) {
      return {rule:'alarmHeir', wait:30,
        action:{kind:'report', to:'nobutada', topic:'kyoto_news',
          claims:{site:sk.site, state:'under_attack', seenAt:view.now, attacker:attacker.side},
          observedAt:view.now}}
    }
  }
  if (scenarioId === 'honnoji1582' && personId === 'nobutada' &&
      done.tellWest == null && alarm) {
    return {rule:'tellWest', wait:30,
      action:{kind:'report', to:'hideyoshi', topic:'kyoto_news',
        claims:{...news.claims, relayedBy:'nobutada'}, observedAt:news.observedAt}}
  }
  if (scenarioId === 'honnoji1582' && personId === 'hideyoshi' &&
      (done.eastReturn != null || vanguard?.at === 'kyoto_streets') &&
      done.letterNakagawa == null) {
    return {rule:'letterNakagawa', wait:30,
      action:{kind:'letter', to:'nakagawa', topic:'request_passage',
        claims:{from:'hideyoshi', guarantee:'safe_passage', route:'yamazaki'}, observedAt:view.now}}
  }
  if (scenarioId === 'honnoji1582' && personId === 'hideyoshi' &&
      (done.eastReturn != null || vanguard?.at === 'kyoto_streets') &&
      done.mainEast == null) {
    const unit = ownUnit(view, 'hashiba-main')
    if (unit && !unit.path && !unit.skirmish && unit.at === 'takamatsu') {
      return {rule:'mainEast', wait:30,
        action:{kind:'order', unit:'hashiba-main', to:'kyoto_streets', reason:'先锋已东返，羽柴本队跟进'}}
    }
  }
  if (scenarioId === 'honnoji1582' && personId === 'nakagawa' && done.answerLetter == null) {
    const letter = view.messages?.find(m => m.kind === 'letter' && m.status === 'delivered' && m.from === 'hideyoshi')
    if (letter) {
      const unit = ownUnit(view, 'nakagawa-guard')
      if (letter.claims?.guarantee === 'safe_passage' && unit && !unit.path && !unit.skirmish) {
        return {rule:'answerLetter', wait:30,
          action:{kind:'order', unit:'nakagawa-guard', to:'yamazaki', reason:'秀吉来信担保，先移山口观望'}}
      }
      return {rule:'answerLetter', wait:30,
        action:{kind:'report', to:'hideyoshi', topic:'nakagawa_answer', claims:{answer:'hold'},
          observedAt:view.now}}
    }
  }
  const watch=alert??(scenarioId==='owari1560'&&['maru','washi'].includes(personId)?
    {unit:personId,to:'nobunaga',topic:'owari_alarm',rule:personId==='maru'?'reportMaru':'reportWashi'}:null)
  if(watch&&done[watch.rule]==null){
    const unit=ownUnit(view,watch.unit)
    if(unit?.at&&view.skirmishes?.some(s=>s.status==='active'&&s.units.includes(watch.unit))){
      return {rule:watch.rule,wait:30,action:{kind:'report',to:watch.to,topic:watch.topic,
        claims:{site:unit.at,state:'under_attack',seenAt:view.now},observedAt:view.now}}
    }
  }
  if (scenarioId === 'owari1560' && personId === 'nobunaga' && view.facts?.owari_alarm) {
    const oda = ownUnit(view, 'oda'), rear = ownUnit(view, 'rear')
    const reacted = done.reactAlarm != null || (oda && (oda.at === 'zen' || oda.at === 'pass'))
    const calledRear = done.callRear != null || (rear && (rear.at === 'zen' || rear.at === 'pass'))
    const advancedMain = done.advanceMain != null || (oda && oda.at === 'pass' && !oda.path)
    const followedMain = done.followMain != null || (rear && rear.at === 'pass' && !rear.path)
    if (reacted && !calledRear) {
      if (rear && !rear.path && !rear.skirmish) {
        return {rule:'callRear', wait:30,
          action:{kind:'order', unit:'rear', to:'zen', reason:'传令后队跟进善照寺'}}
      }
    }
    if (calledRear && !advancedMain &&
        [oda, rear].every(u => u && !u.path && !u.skirmish && u.at === 'zen')) {
      return {rule:'advanceMain', wait:30,
        action:{kind:'order', unit:'oda', to:'pass', reason:'后队已到，向中岛方向进兵'}}
    }
    if (advancedMain && !followedMain &&
        rear && !rear.path && !rear.skirmish && rear.at === 'zen') {
      return {rule:'followMain', wait:30,
        action:{kind:'order', unit:'rear', to:'pass', reason:'随本队向中岛方向进兵'}}
    }
  }
  if (view.you.commandsBattle) {
    // Battlefield judgement only uses the visible skirmish, own morale and
    // the arms of own visible units; no hidden enemy roster or unit position
    // enters this choice. A trait only changes stance, never movement/road.
    const sk = view.skirmishes?.find(s => s.status === 'active' && s.units.includes(view.you.unit))
    if (sk) {
      const mine = view.units.filter(u => sk.units.includes(u.id) && u.side === view.you.side)
      const total = mine.reduce((n, u) => n + (u.alive || 0), 0)
      const horse = total ? mine.reduce((n, u) => n + (u.alive || 0) * (u.arms?.horse || 0), 0) / total : 0
      const morale = sk.morale?.[view.you.side] ?? 100
      const gate=view.forts?.[sk.site]?.gate
      const stance = morale <= 20 ? '撤退' : gate>0 ?
        (sk.defender===view.you.side?'压制攻门':'攻门') : morale >= 70 && horse >= .14 ? '强攻' : morale < 35 ? '坚守' : '常'
      if (sk.stances?.[view.you.side] !== stance) {
        return {rule:'chooseStance', wait:30,
          action:{kind:'stance', stance, skirmish:sk.id}}
      }
    }
  }
  return {wait:60,plan:route?.plan}
}

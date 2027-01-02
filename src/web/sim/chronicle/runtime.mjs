import {fieldEquipment} from '../../../combat/armory.mjs'
// Versioned chronicle kernel. This is the scenario-agnostic state/command
// layer for historical events. It deliberately has no DOM, rendering, asset or
// pathfinding implementation of its own: travel uses the shared geography port.
import {position, route} from '../geography.mjs'
import {createSweep} from '@astra/engine/geometry'
import {scanContacts,advanceWorld, priorReceipt, transferControl} from '../world.mjs'
import {commitWounds,deployRanks,sealCompanies,formedCount,companyName} from '../battle.mjs'
import {bodyState} from '../personal.mjs'
import {withinReach} from '../signals.mjs'
import {mobilize, validateCorps, staffActions, staffOrder, staffView} from '../corps.mjs'
import {decide} from '../../../ai/owari.mjs'
import {courtDuty,agentDecision,prepareObjectives,forecastObjectives,companyFront,relieveCompanies,validateRelays,casualtyShock,planCompanyAwards} from '../../../ai/chronicle.mjs'
import {createRandom} from '@astra/engine/simulation'

const clone = value => structuredClone(value)
const isPerson = (sc, id) => Object.hasOwn(sc.people, id)
const isUnit = (sc, id) => Object.hasOwn(sc.units, id)
function muster(sc,w) {
  for (const [id,u] of Object.entries(w.units)) {
    const spec = sc.units[id]
    Object.assign(u,{name:spec.name,side:spec.side, boss:spec.boss, guard:spec.goal === spec.home, members:spec.members})
  }
  mobilize(w)
  for (const u of Object.values(w.units)) delete u.members
}
const weatherAt = (sc, now) => (sc.weather || []).find(w => now >= w.from && now <= w.to) || null

function initial(sc, map, options) {
  const people = {}
  for (const [id, spec] of Object.entries(sc.people)) {
    people[id] = {
      unit: spec.unit,
      alive: true,
      wounded: false,
      hp: spec.hp ?? 8,
      max: spec.max ?? spec.hp ?? 8,
      stamina: 100, medicine: 3, stance: 2000, weapon:'katana',
      merit: 0,
      honor: 0,
      rewarded: 0,
      deeds: [],
      knowledge: {units: {}, facts: structuredClone(sc.initialFacts?.[id] || {}), messages: {}},
    }
  }
  const units = {}
  for (const [id, spec] of Object.entries(sc.units)) {
    const at = spec.at ?? spec.home
    units[id] = {id, at, home: spec.home, path: null, order: null, goal: spec.goal, readyAt: spec.prep, received: 0,
      morale: 100, routed: false, skirmish: null, acting: null, restStart: null}
  }
  const control = options.control === undefined ? (sc.leaders?.[0] ?? null) : options.control
  const state = {
    schema: 1,
    scenario: sc.id,
    version: sc.version,
    mapHash: map.hash ?? sc.mapHash,
    now: 0,
    branch: options.branch || 'main',
    parent: options.parent || null,
    epoch: 0,
    control,
    mode: options.mode === 'career' ? 'career' : 'free',
    play: 'map',
    speed: 1,
    pause: {},
    random: {seed: options.seed ?? 1582000, state: options.seed ?? 1582000},
    inputs: [],
    receipts: {},
    events: [],
    orders: [],
    mail: [],
    riders: {},
    opportunities: {},
    agency: {},
    skirmishes: {},
    field: null,
    owners: Object.fromEntries(Object.entries(sc.sites).map(([id, site]) => [id, site.owner ?? null])),
    forts: Object.fromEntries(Object.entries(sc.forts || {}).map(([id, fort]) => [id, {gate:fort.gate, max:fort.max ?? fort.gate}])),
    aftermath: [],
    people,
    units,
  }
  if (sc.muster) muster(sc,state)
  evaluateOpportunities(sc, state, null, true)
  return state
}

export function checkChronicle(sc, map, state) {
  if (state.schema !== 1 || state.scenario !== sc.id || state.version !== sc.version ||
      state.mapHash !== (map.hash ?? sc.mapHash)) throw Error('剧本或路网版本不符')
  if (!Number.isSafeInteger(state.now) || state.now < 0 || !Number.isInteger(state.epoch) ||
      !['free', 'career'].includes(state.mode) || !Array.isArray(state.inputs) ||
      !Array.isArray(state.orders) || !Array.isArray(state.mail) || !Array.isArray(state.events) ||
      !state.people || !state.units || !state.pause || !state.receipts) throw Error('世界日程损坏')
  if (sc.muster && state.corps) validateCorps(state)
  if (state.control !== null && !isPerson(sc, state.control)) throw Error('受控人物不存在')
  for (const id of Object.keys(sc.people)) if (!state.people[id]) throw Error('人物缺失 ' + id)
  for (const id of Object.keys(sc.units)) if (!state.units[id]) throw Error('部队缺失 ' + id)
  for (const [id, unit] of Object.entries(state.units)) {
    if (!sc.units[id] || !sc.sites[unit.at ?? unit.home]) throw Error('部队位置损坏 ' + id)
    if (unit.camp && (unit.path || unit.at || !Number.isFinite(unit.camp.x+unit.camp.y) ||
        !map.grid.at(unit.camp.x,unit.camp.y))) throw Error('驻军位置损坏 '+id)
    if (unit.path) {
      const p = unit.path
      if (!p.legs?.length || !Number.isFinite(p.start + p.end) || !sc.sites[p.goal]) throw Error('行程损坏 ' + id)
    }
  }
  for (const [id,duty] of Object.entries(state.riders || {})) {
    if (!state.people[id]?.alive || state.people[id].wounded || id===state.control ||
        !state.mail.some(m=>m.id===duty.mail && m.carrier===id)) throw Error('信使名册冲突')
  }
  for (const m of state.mail) {
    if (!isPerson(sc, m.from) || !isPerson(sc, m.to) || !m.path) throw Error('传报损坏 ' + m.id)
  }
  const q=state.petition
  if(q){
    const camp=sc.sites[state.skirmishes?.[q.battle]?.site]?.headquarters
    const plan=camp?.petition,mail=state.mail.find(m=>m.id===q.mail)
    const transit=q.state==='travelling'||q.state==='returning'
    if(!plan||!['sent','travelling','waiting','returning','closed','cancelled'].includes(q.state)||
       ['unit','envoy','site','exit'].some(k=>q[k]!==plan[k])||
       sc.people[q.host]?.unit!==plan.hostUnit||sc.units[sc.people[q.host]?.unit]?.home!==q.home||!sc.sites[q.home]||
       !mail||mail.to!==q.envoy||mail.claims?.fallen!==camp.heirloom.holder||mail.claims.skirmish!==q.battle||
       !!q.away!==(transit||q.state==='waiting')||!!q.path!==transit||
       transit&&(!q.path.legs?.length||!Number.isFinite(q.path.start+q.path.end))||
       q.away&&mail.status!=='delivered'||
       q.received&&!state.events.some(e=>e.id===q.received&&e.kind==='visitor_arrived'&&
         e.actor===q.envoy&&e.target===plan.herald&&e.detail.skirmish===q.battle)||
       q.announced&&!state.events.some(e=>e.id===q.announced&&e.kind==='visitor_report'&&
         e.actor===plan.herald&&e.target===q.host&&e.detail.skirmish===q.battle)||
       q.granted&&!state.events.some(e=>e.id===q.granted&&e.kind==='cession'&&e.actor===q.envoy&&
         e.target===q.host&&e.detail.site===q.site&&e.detail.skirmish===q.battle))
      throw Error('来使与传报或行程不符')
  }
  return true
}

function pushEvent(state, kind, actor, target, witnesses, detail = {}, publicEvent = false) {
  const id = state.events.length + 1
  state.events.push({id, time: state.now, kind, actor, target, witnesses: [...new Set(witnesses)], detail, public: publicEvent})
  return id
}

function awayOnMission(w,id){
  return w.petition?.away&&w.petition.envoy===id
}

function unitMembers(sc, w, unitId) {
  const inquiry=w.inquiries?.[unitId]
  const away=inquiry?.state==='scouting'?inquiry.scout:null
  return sc.units[unitId].members.filter(id => id!==away&&!awayOnMission(w,id)&&w.people[id]?.alive && !w.people[id]?.wounded && !w.riders?.[id])
}

function battleWitnesses(sc,w,sk) {
  return [...new Set(sk.units.flatMap(id => sc.units[id].members.filter(pid => w.people[pid]?.alive && !w.riders[pid]&&!awayOnMission(w,pid))))]
}

function personUnit(sc, w, personId) {
  return w.people[personId]?.unit || sc.people[personId]?.unit
}

function pointOfSite(sc, site) {
  const p = sc.sites[site]
  return p ? {x: p.x, y: p.y} : null
}

function unitPoint(sc, w, unitId) {
  const unit = w.units[unitId]
  if (unit.path) return position(unit.path, w.now)
  return unit.camp || pointOfSite(sc, unit.at ?? unit.home)
}

function personPoint(sc, w, personId) {
  if(awayOnMission(w,personId)&&w.petition.path)return position(w.petition.path,w.now)
  const site=w.people[personId]?.careerSite
  if(w.mode==='career'&&site&&sc.sites[site])return pointOfSite(sc,site)
  return unitPoint(sc, w, personUnit(sc, w, personId))
}

function hostile(sc, a, b) {
  return (sc.hostile || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

function activeSide(sc, w, sk, side) {
  return sk.units.filter(id => sc.units[id].side === side && !w.units[id].routed)
    .flatMap(id => unitMembers(sc, w, id))
}

function pickWounded(sc, sk, candidates, rng) {
  // Commanders are protected by the officers around them while any ordinary
  // member remains; named people are still exposed once that protection is gone.
  const leaders = new Set(sk.units.map(id => sc.units[id].leader))
  const protectedPool = candidates.filter(id => !leaders.has(id))
  const pool = protectedPool.length ? protectedPool : candidates
  if (!pool.length) return null
  return pool[Math.floor(rng.next() * pool.length) % pool.length]
}

function startOrJoinSkirmish(sc, w, emitted, a, b, point=null) {
  let sk = point ? w.skirmishes[a.skirmish || b.skirmish] :
    Object.values(w.skirmishes).find(s => s.status === 'active' && s.site === a.at)
  const fresh = !sk
  if (!sk) {
    sk = {id:'s' + (Object.keys(w.skirmishes).length + 1), site:point ? null : a.at, point, started:w.now, next:w.now + 120,
      round:0, status:'active', units:[], stances:{}, morale:{}, entry:{}, wounded:[],
      width:point?.width ?? sc.sites[a.at]?.front ?? 24}
    w.skirmishes[sk.id] = sk
  }
  for (const u of [a, b]) {
    if (!sk.units.includes(u.id)) {
      if (sk.point) {
        if (u.path) u.formed=w.now
        u.camp=unitPoint(sc,w,u.id)
        u.path=null
        u.at=null
      }
      sk.units.push(u.id)
      sk.entry[u.id] = w.now
      if(w.mode==='career'&&w.companies?.[u.id])
        (sk.mustered??={})[u.id]=unitMembers(sc,w,u.id)
      const order = u.order && w.orders.find(o => o.id === u.order)
      if (order && order.state === 'accepted') { order.state = 'interrupted'; order.interruptedAt = w.now }
      u.order = null
      u.goal = null
      u.skirmish = sk.id
      const commander=leaderOf(sc,w,u.id)
      if(w.agency[commander]) w.agency[commander].next=w.now
      // Carry morale into the next battle. Fresh arrivals can bolster
      // their own side, but cannot reset an exhausted column to full.
      const side=sc.units[u.id].side
      const count=unitMembers(sc,w,u.id).length, total=activeSide(sc,w,sk,side).length
      const prior=sk.morale[side] ?? u.morale ?? 100
      sk.morale[side]=Math.round((prior*(total-count)+(u.morale??100)*count)/Math.max(1,total))
      sk.stances[sc.units[u.id].side] ??= '常'
    }
  }
  for (const id of sk.units) {
    const other = sc.units[id]
    for (const observerId of sk.units) {
      if (observerId === id || sc.units[observerId].side === other.side) continue
      witnessUnit(sc,w,observerId,id,unitPoint(sc,w,id))
    }
  }
  if (emitted && fresh) {
    const witnesses = battleWitnesses(sc,w,sk)
    pushEvent(w, 'skirmish_started', a.id, b.id, witnesses, {skirmish:sk.id, site:sk.site, point:sk.point, units:[...sk.units]})
  }
}

// Contact on a road interrupts the march at its measured position. A
// garrison defending the destination still fights at its gate, not in a field.
function encounterColumns(sc,map,w,sweep) {
  const units=Object.values(w.units)
  if (!units.some(u=>u.path) && w.now%60) return
  const columns=units.filter(u=>!u.routed).map(u=>({
    ...unitPoint(sc,w,u.id),id:u.id,side:sc.units[u.id].side,battle:u.skirmish,
    prev:u.path && position(u.path,w.now-1)
  }))
  const see=(a,b)=>{
    if (w.now%60 || a.battle || !w.units[a.id].path && !w.units[b.id].path) return
    witnessUnit(sc,w,a.id,b.id,{x:b.x,y:b.y})
  }
  const pairs=scanContacts(map.grid,sweep,columns,weatherAt(sc,w.now)?.kind==='rain'?.46:1,
    see,(a,b)=>hostile(sc,a.side,b.side))
  for (const [p,q] of pairs) {
    const a=w.units[p.id], b=w.units[q.id]
    if (a.skirmish && b.skirmish || a.at && b.at || a.path && a.goal===b.at || b.path && b.goal===a.at) continue
    const battle=w.skirmishes[a.skirmish || b.skirmish]
    if ((battle && !battle.point) || !unitMembers(sc,w,a.id).length || !unitMembers(sc,w,b.id).length) continue
    const x=(p.x+q.x)/2,y=(p.y+q.y)/2
    const ford=map.grid.ford(x,y)
    startOrJoinSkirmish(sc,w,true,a,b,battle?.point || {x,y,ford,width:ford?8:24})
  }
}

function detectSkirmishes(sc, w, emitted) {
  const list = Object.values(w.units).filter(u => !u.path && !u.routed && u.at &&
    !u.skirmish && unitMembers(sc, w, u.id).length)
  // Reinforcements arriving at a site already in contact join that same
  // skirmish; they are not left standing beside it as an unrelated unit.
  for (const u of list) {
    const sk = Object.values(w.skirmishes).find(s => s.status === 'active' && s.site === u.at)
    if (!sk) continue
    const other = sk.units.map(id => w.units[id])
      .find(v => hostile(sc, sc.units[v.id].side, sc.units[u.id].side))
    if (other) startOrJoinSkirmish(sc, w, emitted, other, u)
  }
  const free = list.filter(u => !u.skirmish)
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
    const a = free[i], b = free[j]
    if (a.at !== b.at || !hostile(sc, sc.units[a.id].side, sc.units[b.id].side)) continue
    startOrJoinSkirmish(sc, w, emitted, a, b)
  }
}

// A fighter who already fought in person may lead but cannot take a second
// casualty roll. Keep this separate from rankRoster's physical exclusion.
function refreshCaptains(sc,w,sk,front,final=false){
  for(const [id,command] of Object.entries(sk.fieldCommands??{})){
    const rows=w.companies[id],fit=new Set(unitMembers(sc,w,id))
    relieveCompanies(command,rows,fit,front)
    if(final)for(const g of command.companies){
      const row=rows.find(r=>r.number===g.number)
      g.fit=row.members.filter(pid=>fit.has(pid)).length
    }
  }
}

function endSkirmish(sc, w, emitted, sk, winner, broken, map = null) {
  refreshCaptains(sc,w,sk,undefined,true)
  const sides = [...new Set(sk.units.map(id => sc.units[id].side))]
  const witnesses = battleWitnesses(sc,w,sk)
  for (const id of sk.units) {
    const unit = w.units[id], side = sc.units[id].side
    unit.skirmish = null
    unit.morale = sk.morale[side] ?? 0
    unit.routed = broken.includes(side)
    if (unit.routed && map && (unit.at || unit.camp)) {
      const from=unitPoint(sc,w,id)
      const stations=Object.keys(sc.sites).filter(site=>site!==unit.at &&
        w.owners[site]===side && !Object.values(w.units).some(u=>u.at===site && u.skirmish))
      const range=id=>Math.hypot(sc.sites[id].x-from.x,sc.sites[id].y-from.y)
      stations.sort((a,b)=>range(a)-range(b))
      if (unit.home!==unit.at && !w.owners[unit.home]) stations.unshift(unit.home)
      else if (stations.includes(unit.home)) stations.unshift(stations.splice(stations.indexOf(unit.home),1)[0])
      for (const goal of stations) {
        const path=route(map,from,[pointOfSite(sc,goal)])
        if (path.status!=='found') continue
        delete unit.camp
        unit.path={...path,goal,start:w.now,end:w.now+path.time}
        unit.at=null
        unit.goal=goal
        unit.order=null
        break
      }
    }
  }
  sk.status = 'ended'; sk.endedAt = w.now; sk.winner = winner
  if (winner && sk.site && Object.hasOwn(w.owners, sk.site)) w.owners[sk.site] = winner
  const record = {
    id:'a' + ((w.aftermath?.length || 0) + 1), skirmish:sk.id, site:sk.site, point:sk.point,
    started:sk.started, at:w.now, rounds:sk.round, winner,
    broken:[...broken], units:sk.units.map(id => ({id, name:sc.units[id].name, side:sc.units[id].side,
      fit:unitMembers(sc, w, id).length, routed:!!w.units[id].routed})),
    wounded:[...new Set(sk.wounded || [])], witnesses,
  }
  w.aftermath ||= []
  w.aftermath.push(record)
  if(emitted&&map&&w.mode==='career')notifyDetachments(sc,map,w,record)
  if (winner) {
    for (const id of sk.units) if (sc.units[id].side === winner) for (const pid of unitMembers(sc, w, id)) {
      const person = w.people[pid]
      person.merit = (person.merit || 0) + 1
      ;(person.deeds ||= []).push({id:record.id + ':' + pid, record:record.id, skirmish:sk.id,
        site:sk.site, at:w.now, side:winner, kind:'survived_victory'})
    }
  }
  if (emitted) pushEvent(w, 'skirmish_ended', winner, sk.id, witnesses,
    {skirmish:sk.id, site:sk.site, winner, broken:[...broken], rounds:sk.round, record:record.id})
  return record
}

// A company on a separate front learns what happened only by contact.
// Use two survivors on different roads. Their accounts freeze at departure.
function notifyDetachments(sc,map,w,record){
  const hq=sc.sites[record.site]?.headquarters?.unit
  const company=record.units.find(row=>row.id===hq)
  if(!company)return
  const chief=sc.units[hq].leader
  const loss=w.events.find(e=>e.kind==='fallen'&&e.actor===chief&&e.detail.skirmish===record.skirmish)
  for(const [unit,plan] of Object.entries(sc.detachments??{})){
    if(sc.units[unit].boss!==hq||sc.units[unit].side!==company.side||
       record.units.some(row=>row.id===unit))continue
    const to=leaderOf(sc,w,unit)
    if(!w.people[to]?.alive)continue
    const point=pointOfSite(sc,plan.post)
    const start=unitPoint(sc,w,hq)
    const topic='camp:'+record.skirmish
    const claims={site:record.site,retreated:company.routed}
    const available=freeRunners(sc,w,hq).filter(pid=>record.witnesses.includes(pid))
    // Keep a surviving eyewitness for the second report. A courier who
    // only saw the column retreat cannot swear to the commander's fate.
    const witness=loss&&available.find(pid=>loss.witnesses.includes(pid))
    for(const reserve of [false,true]){
      if(reserve&&((!company.routed&&!loss)||!plan.via))continue
      const runners=available.filter(pid=>!w.riders[pid])
      const from=reserve&&witness&&!w.riders[witness]?witness:
        runners.findLast(pid=>pid!==witness)??runners.at(-1)
      if(!from)break
      const way=reserve?[pointOfSite(sc,plan.via),point]:[point]
      const prepared=route(map,start,way,true)
      const account={...claims}
      if(!reserve&&!company.routed&&loss)account.checking=true
      if(reserve){
        const fell=loss?.witnesses.includes(from)
        account.leader=sc.people[chief].name
        account.condition=fell?'fallen':record.witnesses.includes(chief)&&w.people[chief].alive?
          w.people[chief].wounded?'wounded':'alive':'unknown'
      }
      sendMail(sc,map,w,true,{from,to,kind:'report',topic,claims:account,prepared,inPerson:true})
    }
  }
}

// A reinforcement may join and be seen immediately. Its first full
// exchange starts at the next boundary, never before it reached this front.
function rankRoster(sc,w,sk,id,at) {
  if ((sk.entry[id]??sk.started)>at) return []
  const unit=w.units[id], excluded=new Set(sk.physical || [])
  const arrived=formedCount(unit,at)
  return unitMembers(sc,w,id).slice(0,arrived).filter(pid=>!excluded.has(pid))
}

// A front-line soldier can report a visible change of formation. Keep one
// dispatch per returning participant. Only deliverMail grants its contents.
function reportFront(sc,map,w,sk){
  if(!map||!sk.personal||!sk.fieldCommands)return
  const topic='front:'+sk.id
  for(const to of Object.keys(sk.personal)){
    const unit=personUnit(sc,w,to),own=sc.units[unit]?.side
    if(!w.people[to]?.alive||!sk.units.includes(unit)||w.mail.some(m=>m.to===to&&m.topic===topic))continue
    const from=sk.ranks[unit]?.find(pid=>pid!==to&&w.people[pid].alive&&!w.people[pid].wounded&&
      sc.people[pid].role==='ashigaru')
    if(!from)continue
    const holding=sk.units.filter(id=>{
      const line=sk.fieldCommands[id]
      return line?.order==='hold'&&line.morale<40&&sk.ranks[id]?.some(pid=>!w.people[pid].wounded)
    })
    // Do not identify an opposing unit or disclose its strength or morale.
    const ours=holding.includes(unit)
    if(!ours&&!holding.some(id=>sc.units[id].side!==own))continue
    sendMail(sc,map,w,true,{from,to,kind:'report',topic,claims:{ours,round:sk.round}})
  }
}

// Count occupied frontline rounds, not estimated kills from a side's losses.
// Company numbers alone are not unique across the opposing armies.
function serviceFor(sk,unit,number){
  const files=(sk.service??={})[unit]??={}
  return files[number]??={rounds:0,downs:0,firstRound:sk.round+1}
}

function resolveSkirmishes(sc, w, emitted, locked = null, map = null) {
  for (const sk of Object.values(w.skirmishes)) {
    if (sk.status !== 'active' || w.now < sk.next || sk.id === locked) continue
    if (!w.forts?.[sk.site]?.gate) {
      for(const side of Object.keys(sk.stances)) if(['攻门','压制攻门'].includes(sk.stances[side])) sk.stances[side]='常'
      delete sk.detail
    }
    const width = sk.width ??= sc.sites[sk.site]?.front ?? 24
    const sides = [...new Set(sk.units.map(id => sc.units[id].side))]
    const allWitnesses = battleWitnesses(sc,w,sk)
    const tally = {}, power = {}, composition = {}
    const began=sk.next-120
    const ranks=deployRanks(sk.units,width,sk.round,id=>sc.units[id].side,
      id=>rankRoster(sc,w,sk,id,began).reverse(),id=>sk.relieve?.includes(id))
    for(const id of sk.units){
      const command=sk.fieldCommands?.[id]
      if(!command||!w.companies?.[id]||w.forts?.[sk.site]?.gate)continue
      const side=sc.units[id].side,fit=unitMembers(sc,w,id)
      let commander=leaderOf(sc,w,id)
      if(!fit.includes(commander)){
        const previous=commander
        commander=command.companies.map(c=>c.leader).find(pid=>pid!==w.control&&fit.includes(pid))??
          fit.find(pid=>pid!==w.control)??null
        if(commander){
          w.units[id].acting=commander
          pushEvent(w,'acting_leader',commander,id,fit,{unit:id,previous})
        }
      }
      ranks[id]=companyFront({command,commander,rows:w.companies[id],fit,
        ready:rankRoster(sc,w,sk,id,began),limit:ranks[id].length,round:sk.round,
        stance:sk.stances[side],morale:sk.morale[side]})
    }
    // Crew already at the gate hold their places across routine rotations.
    for(const pid of sk.detail || []){
      const id=w.people[pid].unit, rank=ranks[id]
      if (!rank?.length || rank.includes(pid) || !rankRoster(sc,w,sk,id,began).includes(pid)) continue
      const slot=rank.findIndex(other=>!sk.detail.includes(other))
      if(slot>=0) rank[slot]=pid
    }
    sk.ranks=ranks
    sk.physical=[]
    sk.relieve=[]
    for (const side of sides) {
      tally[side] = sk.units.filter(id=>sc.units[id].side===side).flatMap(id=>ranks[id])
      let horse = 0, spear = 0, bow = 0, gun = 0
      for (const pid of tally[side]) {
        const arm=sc.people[pid].arm
        horse+=+(arm==='horse')
        spear+=+(arm==='spear')
        bow+=+(arm==='bow')
        gun+=+(arm==='gun')
      }
      const total = tally[side].length
      composition[side] = {total, horse:horse / Math.max(1, total), spear:spear / Math.max(1, total), bow, gun}
    }
    sk.composition=composition
    sk.front = Object.fromEntries(sides.map(side => [side, tally[side].length]))
    const charges = []
    for (const side of sides) {
      const other = sides.find(s => s !== side)
      const factor = sk.stances[side] === '强攻' ? 1.3 : sk.stances[side] === '坚守' ? .78 : sk.stances[side] === '撤退' ? .55 : 1
      let shock = 1
      if (sk.stances[side] === '强攻' && composition[side].horse >= .14) {
        const countered = (composition[other]?.spear || 0) >= .55
        shock = countered ? 1.04 : 1.16
        charges.push({side, other, horseShare:composition[side].horse, spearShare:composition[other]?.spear || 0,
          countered, shock})
      }
      power[side] = tally[side].length * (.5 + (sk.morale[side] ?? 100) / 200) * factor * shock
    }
    if (emitted) for (const charge of charges) pushEvent(w, 'cavalry_charge', charge.side, charge.other, allWitnesses,
      {...charge, skirmish:sk.id, site:sk.site})
    if (sides.length < 2) {
      endSkirmish(sc, w, emitted, sk, sides[0] ?? null, [])
      continue
    }
    const fort = w.forts?.[sk.site], owner = w.owners?.[sk.site]
    if (fort && fort.gate > 0 && owner && sides.includes(owner) && sides.some(s => s !== owner)) {
      const rng = createRandom(w.random.state)
      const attackers = sides.filter(s => s !== owner)
      const attacking = attackers.flatMap(s => tally[s]).slice(0, width)
      const defending = tally[owner]
      const crew=attacking.filter(id=>sc.people[id].arm==='spear')
        .sort((a,b)=>Number(!!sk.detail?.includes(b))-Number(!!sk.detail?.includes(a))).slice(0,6)
      const shooters=defending.filter(id=>['gun','bow'].includes(sc.people[id].arm))
      const breaching=sk.stances[attackers[0]]==='攻门' && crew.length>=3
      const covering=sk.stances[owner]==='压制攻门' && shooters.length>0
      const working=sk.stances[attackers[0]]!=='撤退' && attacking.length>0
      const attackerStance = sk.stances[attackers[0]] === '强攻' ? 1.35 : sk.stances[attackers[0]] === '坚守' ? .8 :
        sk.stances[attackers[0]] === '撤退' ? .55 : 1
      // An assault detail must assemble at the door before it can strike.
      // Abandoning the assault or losing the detail breaks its preparation.
      const prepared=breaching && (sk.detail || []).filter(id=>crew.includes(id)).length>=3
      sk.detail=breaching?crew:[]
      const base=Math.floor(attacking.length*.055*attackerStance+rng.next()*2)
      const damage=working ? Math.min(fort.gate,Math.max(1,base)+(prepared?Math.floor(crew.length*(covering?.5:1)):0)) : 0
      const beforeGate = fort.gate
      fort.gate = Math.max(0, fort.gate - damage)
      const shotsFactor = sk.stances[attackers[0]] === '撤退' ? 1.35 : attackerStance
      const exposed=covering && breaching ? crew.slice() : attacking.slice()
      const shots = Math.min(exposed.length, Math.floor(shooters.length * (covering?.17:.09) * shotsFactor + rng.next()))
      const wounded = []
      for (let i = 0; i < shots && exposed.length; i++) {
        const pid = pickWounded(sc, sk, exposed, rng)
        if (!pid) break
        exposed.splice(exposed.indexOf(pid), 1)
        if (w.people[pid].wounded) continue
        commitWounds(w,sk,[pid],sc.units)
        wounded.push(pid)
        if (emitted) pushEvent(w, 'wounded', pid, personUnit(sc, w, pid), allWitnesses,
          {skirmish:sk.id, site:sk.site, side:sc.people[pid].side})
      }
      w.random.state = rng.state
      sk.round += 1
      if(wounded.length)refreshCaptains(sc,w,sk,new Set(attacking))
      sk.next = w.now + 120
      if (emitted) pushEvent(w, 'gate_damaged', attackers[0], sk.id, allWitnesses,
        {skirmish:sk.id, site:sk.site, gate:fort.gate, max:fort.max, beforeGate, damage, prepared:!!prepared, crew:sk.detail, shooters, shots:wounded})
      if (beforeGate > 0 && fort.gate === 0 && emitted) pushEvent(w, 'gate_broken', attackers[0], sk.id, allWitnesses,
        {skirmish:sk.id, site:sk.site, gate:0, round:sk.round})
      const retreating = sides.filter(side => sk.stances[side] === '撤退' || !activeSide(sc,w,sk,side).length)
      if (retreating.length) {
        endSkirmish(sc, w, emitted, sk, retreating.length === 1 ? sides.find(s => s !== retreating[0]) : null,
          retreating, map)
      }
      continue
    }
    const rng = createRandom(w.random.state)
    const wounded = []
    const volleys = []
    if(w.mode==='career'&&sides.every(side=>tally[side].length)){
      for(const id of sk.units){
        if(!sk.fieldCommands?.[id])continue
        const front=new Set(ranks[id])
        for(const file of w.companies[id]){
          const service=serviceFor(sk,id,file.number)
          if(file.members.some(pid=>front.has(pid)))service.rounds++
        }
      }
    }
    // Commit both releases before resolving either side's impacts. The
    // casualty batch owns all targets once, regardless of roster iteration.
    for (const side of sides) {
      const other = sides.find(s => s !== side)
      const shooters=tally[side].filter(pid=>['bow','gun'].includes(sc.people[pid].arm))
      if (!shooters.length) continue
      const pool = tally[other].slice()
      const rain = weatherAt(sc, w.now)?.kind === 'rain'
      const hits = Math.min(pool.length, Math.floor(shooters.length * (rain ? .035 : .07) + rng.next()))
      const hitIds = []
      for (let i = 0; i < hits; i++) {
        const pid = pickWounded(sc, sk, pool, rng)
        if (!pid) break
        pool.splice(pool.indexOf(pid), 1)
        hitIds.push(pid)
      }
      volleys.push({side,other,archers:shooters.length,hits:hitIds,rain})
    }
    const arrows=volleys.flatMap(v=>v.hits)
    if(arrows.length)commitWounds(w,sk,arrows,sc.units)
    for(const volley of volleys){
      const {side,other,hits}=volley
      wounded.push(...hits)
      for (const pid of hits) if (emitted) pushEvent(w,'wounded',pid,personUnit(sc,w,pid),allWitnesses,
        {skirmish:sk.id,site:sk.site,side:sc.people[pid].side})
      tally[other]=tally[other].filter(pid=>!w.people[pid].wounded)
      if(emitted && hits.length)pushEvent(w,'volley',side,other,allWitnesses,{skirmish:sk.id,site:sk.site,...volley})
    }
    const losses = {}, before = {}
    for (const side of sides) {
      const other = sides.find(s => s !== side)
      before[side] = tally[side].length
      const stance = sk.stances[side] === '强攻' ? 1.22 : sk.stances[side] === '坚守' ? .72 : sk.stances[side] === '撤退' ? 1.35 : 1
      losses[side] = Math.min(tally[side].length,
        Math.floor(tally[side].length * .055 * (power[other] / Math.max(1, power[side])) * stance + rng.next()))
    }
    for (const side of sides) {
      const meleeLosses=losses[side]
      losses[side]+=volleys.filter(v=>v.other===side).reduce((total,v)=>total+v.hits.length,0)
      const candidates = tally[side].filter(pid => !w.people[pid].wounded)
      for (let i = 0; i < meleeLosses && candidates.length; i++) {
        const pid = pickWounded(sc, sk, candidates, rng)
        if (!pid) break
        candidates.splice(candidates.indexOf(pid), 1)
        commitWounds(w,sk,[pid],sc.units)
        wounded.push(pid)
        if (emitted) pushEvent(w, 'wounded', pid, personUnit(sc, w, pid), allWitnesses,
          {skirmish:sk.id, site:sk.site, side})
      }
      const other = sides.find(s => s !== side)
      // Count casualties proportionally to the troops who had reached
      // this side at the beginning of the exchange. Include both volleys.
      const present=sk.units.filter(id=>sc.units[id].side===side && sk.entry[id]<=began)
        .reduce((n,id)=>n+unitMembers(sc,w,id).length,0)
      const shock=casualtyShock(losses[side],present+losses[side])
      sk.morale[side] = Math.max(0, (sk.morale[side] ?? 100) -
        shock - (power[side] < power[other] ? 1 : 0) - (sk.stances[side] === '强攻' ? 1 : 0))
    }
    w.random.state = rng.state
    sk.round += 1
    const survivors = Object.fromEntries(sides.map(side => [side, activeSide(sc, w, sk, side).length]))
    const broken = sides.filter(side => survivors[side] === 0 || sk.morale[side] <= 20 || sk.stances[side] === '撤退' ||
      sk.units.filter(id=>sc.units[id].side===side).every(id=>{
        const command=sk.fieldCommands?.[id]
        return command?.round===sk.round-1&&command.order==='withdraw'
      }))
    if (broken.length) {
      const winner = broken.length === 1 ? sides.find(s => s !== broken[0]) : null
      endSkirmish(sc, w, emitted, sk, winner, broken, map)
    } else {
      if(wounded.length||arrows.length)refreshCaptains(sc,w,sk,new Set(Object.values(tally).flat()))
      reportFront(sc,map,w,sk)
      sk.next = w.now + 120
      if (emitted) pushEvent(w, 'skirmish_round', null, sk.id, allWitnesses,
        {skirmish:sk.id, site:sk.site, round:sk.round, losses, survivors, before, wounded, volleys})
    }
  }
}

function condition(sc, w, req) {
  switch (req.type) {
    case 'alive': return !!w.people[req.person]?.alive
    case 'personAt': {
      if (!w.people[req.person]?.alive) return false
      const unit = w.units[personUnit(sc, w, req.person)]
      return !unit.path && unit.at === req.site
    }
    case 'unitAt': {
      const unit = w.units[req.unit]
      return !!unit && !unit.path && unit.at === req.site
    }
    case 'knows': {
      const k = w.people[req.person]?.knowledge.facts[req.fact]
      return !!k && (req.value === undefined || JSON.stringify(k.claims) === JSON.stringify(req.value))
    }
    case 'orderState': return w.orders.find(o => o.id === req.order)?.state === req.state
    default: return false
  }
}

function evaluateOpportunities(sc, w, emitted, initial = false) {
  for (const opp of sc.opportunities || []) {
    const old = w.opportunities[opp.id]
    const [start, end] = opp.window || [0, Infinity]
    const missing = (opp.requires || []).filter(req => !condition(sc, w, req))
      .map(req => req.label || req.type + ':' + (req.person || req.unit || req.site || req.fact || ''))
    let status
    let reason = null
    if (w.now < start) status = 'pending'
    else if (w.now > end) { status = 'expired'; reason = 'window_expired' }
    else if (missing.length) status = old?.openedAt != null ? 'closed' : 'pending'
    else status = 'open'
    const next = {id: opp.id, title: opp.title, status, missing, openedAt: old?.openedAt ?? null,
      closedAt: old?.closedAt ?? null, reason}
    if (status === 'open' && next.openedAt === null) next.openedAt = w.now
    if ((status === 'closed' || status === 'expired') && next.closedAt === null) next.closedAt = w.now
    if (old && old.status === status && JSON.stringify(old.missing) === JSON.stringify(missing) &&
        old.openedAt === next.openedAt && old.closedAt === next.closedAt) continue
    w.opportunities[opp.id] = next
    if (!initial && emitted && old?.status !== status) {
      pushEvent(w, 'opportunity_' + status, null, opp.id, [], {missing, reason, title: opp.title})
    }
  }
}

function witnessUnit(sc,w,observer,id,point=null) {
  const at=w.units[id].at
  if (observer===id || !point && (!at || w.units[observer].at!==at)) return
  const spec=sc.units[id]
  for (const pid of unitMembers(sc,w,observer)) {
    w.people[pid].knowledge.units[id] = {id,side:spec.side,name:spec.name,
      ...(point || pointOfSite(sc,at)),at,seen:w.now,source:'sight'}
  }
}

function updateUnits(sc, w, emitted, arrived) {
  for (const [unitId, unit] of Object.entries(w.units)) {
    if (!unit.path || w.now < unit.path.end) continue
    const order = unit.order && w.orders.find(o => o.id === unit.order)
    unit.formed=w.now
    unit.at = unit.path.goal
    unit.goal = unit.path.goal
    unit.path = null
    unit.order = null
    const members = unitMembers(sc, w, unitId)
    pushEvent(w, 'arrival', unitId, unit.at, members, {order: order?.id || null})
    if (order && order.state === 'accepted') {
      order.state = 'completed'
      order.completedAt = w.now
    }
    // Arrival is a real sighting only for people in the same place. This is
    // deliberately coarse for W1; W2 replaces it with a visibility-aware pass.
    for (const otherId of Object.keys(w.units)) {
      const other = w.units[otherId]
      if (other === unit || other.path || other.at !== unit.at) continue
      witnessUnit(sc,w,otherId,unitId)
      witnessUnit(sc,w,unitId,otherId)
    }
    if (unit.routed) {
      unit.routed = false
      unit.morale = Math.max(unit.morale || 0, 25)
      if (emitted) pushEvent(w, 'rally', unitId, unit.at, members, {site:unit.at})
    }
    if (emitted) evaluateOpportunities(sc, w, emitted)
    if(unit.at===unit.home)arrived?.(unitId)
  }
}

function restUnits(sc, w, emitted) {
  for (const [id, unit] of Object.entries(w.units)) {
    const eligible = !unit.path && !unit.skirmish && !unit.routed && unit.at === unit.home && (unit.morale ?? 100) < 100
    if (!eligible) { unit.restStart = null; continue }
    if (unit.restStart == null) { unit.restStart = w.now; continue }
    if (w.now - unit.restStart < 3600) continue
    unit.morale = Math.min(100, (unit.morale || 0) + 10)
    unit.restStart = w.now
    if (emitted) pushEvent(w, 'rested', id, unit.at, unitMembers(sc, w, id), {unit:id, morale:unit.morale})
  }
}

function startMove(sc, map, w, emitted, unitId, to, orderId) {
  const unit = w.units[unitId]
  const from = unitPoint(sc, w, unitId)
  const destination = pointOfSite(sc, to)
  if (!destination) return {error: '未知地点'}
  const path = route(map, from, [destination], false, 0, 1)
  if (path.status !== 'found') return {error: path.status === 'budgetExceeded' ? '路程过长' : '无法抵达'}
  if (unit.at) for (const other of Object.values(w.units)) witnessUnit(sc,w,unitId,other.id)
  delete unit.camp
  delete unit.formed
  unit.path = {...path, goal: to, start: w.now, end: w.now + path.time}
  unit.at = null
  unit.goal = to
  unit.order = orderId || null
  return {ok: true, path: unit.path}
}

// Address the last known station, never a hidden recipient trajectory.
function dispatchPoint(sc,w,from,to,kind,orderId) {
  const sender = personUnit(sc,w,from), target = personUnit(sc,w,to)
  const here = w.units[sender]
  if (sender === target || here.at && here.at === w.units[target].at) return unitPoint(sc,w,sender)
  if (kind === 'receipt') {
    const order = w.orders.find(o => o.id === orderId)
    if (order?.reply) return order.reply
  }
  const alert=sc.alerts?.[from]
  if(kind==='report'&&alert?.to===to&&alert.post)return pointOfSite(sc,alert.post)
  const known = w.people[from].knowledge.units[target]
  if (known) return {x:known.x,y:known.y}
  const house=w.houses?.[sc.units[sender].side]
  const station = (house?.pending?.[target]?.answer==='受令' || sc.standing?.includes(target)) && house?.stations[target]
  return pointOfSite(sc,station || sc.units[target].at)
}

function freeRunners(sc,w,unit) {
  const busy = new Set(w.field?.front.army?.ranks.map(a=>a.pid) ?? w.field?.front.roster ?? [])
  return unitMembers(sc,w,unit).filter(id=>id!==w.control && id!==leaderOf(sc,w,unit) &&
    !busy.has(id) && sc.people[id].role==='ashigaru')
}

function sendMail(sc, map, w, emitted, {from, to, kind, topic, claims, observedAt, orderId, receiptFor, prepared, inPerson}) {
  const sender = w.people[from]
  const recipient = w.people[to]
  if (!sender?.alive || !recipient) return {error: '人物不在'}
  const start = personPoint(sc, w, from)
  const dest = dispatchPoint(sc,w,from,to,kind,orderId)
  const path = prepared || route(map, start, [dest], true)
  if (path.status !== 'found') return {error: '无使者或通路'}
  const unit=personUnit(sc,w,from)
  const original=receiptFor && w.mail.find(m=>m.kind==='order' && m.orderId===receiptFor)
  const carrier=unit===personUnit(sc,w,to)?null:original?.carrier ||
    (inPerson?freeRunners(sc,w,unit).find(pid=>pid===from):freeRunners(sc,w,unit).at(-1))
  if (carrier===undefined) return {error:'无可用信使'}
  const mail = {
    carrier,
    id: 'm' + (w.mail.length + 1),
    from, to, kind, topic: topic ?? kind, claims: claims ?? null,
    observedAt: observedAt ?? w.now, sent: w.now, orderId: orderId ?? null, receiptFor: receiptFor ?? null,
    path: {...path, start: w.now, end: w.now + path.time},
    status: 'transit', expires: w.now + path.time + 5400,
  }
  if (carrier) w.riders[carrier]={mail:mail.id}
  w.mail.push(mail)
  pushEvent(w, 'message_sent', from, to, [from], {mail: mail.id, kind: mail.kind, topic: mail.topic, order: mail.orderId})
  return {ok: true, mail}
}

function deliverMail(sc, map, w, emitted, mail) {
  mail.status = 'delivered'
  mail.arrived = w.now
  const recipient = w.people[mail.to]
  const knowledge = recipient.knowledge
  knowledge.messages[mail.id] = {
    from: mail.from, kind: mail.kind, topic: mail.topic, claims: mail.claims,
    observedAt: mail.observedAt, sentAt: mail.sent, arrivedAt: w.now, order: mail.orderId,
  }
  if (mail.claims !== null) {
    const next = {
      claims: mail.claims, source: mail.from, mail: mail.id,
      observedAt: mail.observedAt, sentAt: mail.sent, arrivedAt: w.now,
    }
    if (w.agency[mail.to]) w.agency[mail.to].next=w.now
    const prior = knowledge.facts[mail.topic]
    if (!prior) knowledge.facts[mail.topic] = next
    else if (mail.observedAt < (prior.observedAt ?? 0)) {
      prior.conflicts = [...(prior.conflicts || []), {...next, stale:true}]
    } else {
      const conflict = JSON.stringify(prior.claims) !== JSON.stringify(mail.claims)
      next.conflicts = [...(prior.conflicts || []), ...(conflict ? [{claims:prior.claims, source:prior.source,
        observedAt:prior.observedAt, mail:prior.mail, stale:true}] : [])]
      knowledge.facts[mail.topic] = next
    }
  }
  pushEvent(w, 'message_arrived', mail.from, mail.to, [mail.to], {
    mail: mail.id, kind: mail.kind, topic: mail.topic, order: mail.orderId,
    observedAt: mail.observedAt, sent: mail.sent, arrived: w.now,
  })
  if (mail.kind === 'order') receiveOrder(sc, map, w, emitted, mail)
  if (mail.kind === 'receipt') receiveReceipt(sc, w, mail)
  if (mail.carrier && mail.kind!=='order') returnRunner(sc,map,w,mail)
}

function sendReceipt(sc, map, w, emitted, order, answer, reason) {
  const result = sendMail(sc, map, w, emitted, {
    from: leaderOf(sc, w, order.unit), to: order.issuer, kind: 'receipt', topic: order.id,
    claims: {answer, reason: reason || null, unit: order.unit, to: order.to},
    orderId: order.id, receiptFor: order.id,
  })
  if (result.ok) order.receipt = result.mail.id
  else {
    order.receiptError = result.error
    const m=w.mail.find(m=>m.id===order.courier)
    if (m?.carrier) returnRunner(sc,map,w,m)
  }
}

function receiveOrder(sc,map,w,emitted,mail) {
  const order = w.orders.find(o => o.id === mail.orderId)
  if (!order || order.state !== 'in_transit') return
  const unit = w.units[order.unit]
  order.receivedAt = w.now
  order.recipient = mail.to
  order.state = 'pending'
  if (order.seq <= (unit.received || 0)) return answerOrder(sc,map,w,order,'obsolete')
  unit.received = order.seq
  for (const old of w.orders)
    if (old.unit === order.unit && old.state === 'pending' && old.seq < order.seq)
      answerOrder(sc,map,w,old,'obsolete')
  if (mail.to === w.control && mail.to !== order.issuer && w.people[mail.to].alive &&
      !w.people[mail.to].wounded && leaderOf(sc,w,order.unit) === mail.to) {
    w.pause.decision = true
    return
  }
  answerOrder(sc,map,w,order)
}

function answerOrder(sc,map,w,order,reason=null,player=false) {
  const unit = w.units[order.unit], leader = leaderOf(sc,w,order.unit)
  if (!reason) {
    if (leader !== order.recipient || !w.people[leader]?.alive || w.people[leader].wounded) reason='leader_unavailable'
    else if (order.seq !== unit.received) reason='obsolete'
    else if (unit.skirmish) reason='unit_engaged'
    else if (unit.routed) reason='unit_routed'
    else if (!player && order.issuer !== leader) {
      const plan = decide({order:order.seq,morale:unit.morale,reason:'已收军令'},true)
      if (plan.selected !== '受令') reason='declined'
    }
  }
  const prior = unit.order && w.orders.find(o=>o.id===unit.order)
  if (!reason) reason = startMove(sc,map,w,true,order.unit,order.to,order.id).error
  if (reason) {
    order.state='refused'
    order.refusedAt=w.now
    order.reason=reason
    pushEvent(w,'order_refused',leader,order.unit,[leader],{order:order.id,reason})
  } else {
    if (prior?.state === 'accepted') {
      prior.state='interrupted'
      prior.interruptedAt=w.now
    }
    if (order.post) unit.post={...order.post,seq:order.seq}
    order.state='accepted'
    order.acceptedAt=w.now
    order.arrival=unit.path.end
    pushEvent(w,'order_accepted',leader,order.unit,unitMembers(sc,w,order.unit),
      {order:order.id,to:order.to,arrival:unit.path.end})
  }
  sendReceipt(sc,map,w,true,order,order.state,reason)
  if (!w.orders.some(o=>o.state==='pending' && o.recipient===w.control)) delete w.pause.decision
}

function receiveReceipt(sc, w, mail) {
  const order = w.orders.find(o => o.id === mail.receiptFor)
  if (!order) return
  order.ackAt = w.now
  order.answer = mail.claims?.answer ?? 'unknown'
  const house = w.houses?.[sc.people[mail.to].side]
  const pending=house?.pending?.[order.unit]
  if (pending?.seq===order.seq) {
    pending.received=w.now
    pending.answer=order.answer==='accepted'?'受令':'拒令'
    if (order.answer==='accepted') house.stations[order.unit]=order.to
  }
  const knowledge = w.people[mail.to].knowledge
  knowledge.facts['order:' + order.id] = {
    claims: clone(mail.claims), source: mail.from, mail: mail.id,
    observedAt: mail.observedAt, sentAt: mail.sent, arrivedAt: w.now,
  }
  pushEvent(w, 'receipt_arrived', mail.from, mail.to, [mail.to, mail.from], {
    mail: mail.id, order: order.id, answer: order.answer, reason: mail.claims?.reason || null,
  })
}

function returnRunner(sc,map,w,m) {
  const unit=personUnit(sc,w,m.carrier), start=position(m.path,w.now)
  if (withinReach(map.grid,start,unitPoint(sc,w,unit))) {
    delete w.riders[m.carrier]
    return
  }
  // Retrace to the departure point. If the column moved, wait there until
  // actual contact rather than appearing in a distant formation.
  const duty=w.riders[m.carrier]
  if (m.kind==='receipt') { duty.stranded=start; return }
  const path=route(map,start,[m.path.legs[0]],true)
  if (path.status==='found') duty.homeward={...path,start:w.now,end:w.now+path.time}
  else duty.stranded=start
}

function updateMail(sc, map, w, emitted) {
  for (const [id,duty] of Object.entries(w.riders)) {
    const point=duty.homeward?position(duty.homeward,w.now):duty.stranded
    if (!point || !withinReach(map.grid,point,personPoint(sc,w,id))) continue
    delete w.riders[id]
    const mail=w.mail.find(m=>m.id===duty.mail)
    if (mail?.status==='missed' && mail.kind!=='receipt') {
      const o=w.orders.find(o=>o.courier===mail.id)
      if (o) {
        o.ackAt=w.now
        o.answer='missed'
        const pending=w.houses?.[sc.people[o.issuer].side]?.pending?.[o.unit]
        if (pending?.seq===o.seq) {pending.answer='未遇';pending.received=w.now}
      }
      pushEvent(w,'runner_returned',id,mail.from,[mail.from],{mail:mail.id,order:o?.id})
    }
  }
  for (const mail of w.mail) {
    if (mail.status !== 'transit' || w.now < mail.path.end) continue
    if (w.people[mail.to].alive && withinReach(map.grid,position(mail.path,w.now),personPoint(sc,w,mail.to))) {
      deliverMail(sc,map,w,emitted,mail)
    } else if (w.now >= (mail.expires ?? mail.path.end+5400)) {
      mail.status='missed'
      if (mail.carrier) returnRunner(sc,map,w,mail)
      const order=w.orders.find(o=>o.courier===mail.id)
      if (order) order.state='missed'
      pushEvent(w,'message_missed',mail.from,mail.to,[],{mail:mail.id})
    }
  }
}

function leaderOf(sc, w, unitId) {
  return w.units[unitId]?.acting || sc.units[unitId]?.leader
}

function canCommand(sc, w, personId, unitId) {
  if (!w.people[personId]?.alive || w.people[personId]?.wounded || !isUnit(sc, unitId)) return false
  const spec = sc.people[personId]
  return (spec.authority || []).includes(unitId) || (spec.authority || []).includes('*') ||
    w.units[unitId]?.acting === personId
}

function recognizeMerit(w,actor,target,detail={}){
  const p=w.people[target]
  p.rewarded=(p.rewarded||0)+1
  p.honor=(p.honor||0)+1
  return pushEvent(w,'rewarded',actor,target,[actor,target],{
    target,honor:p.honor,merit:p.merit,rewarded:p.rewarded,...detail})
}

// Receipts are already remitted. Never count gross sales, a retainer's
// purse, the face value of an order or an advance to another officer.
function campaignReceipts(w){
  const order=w.orders.find(o=>o.issuedAt===w.operationStart&&o.action==='move')
  if(!order)return null
  const sources=[]
  for(const session of [w.council?.previous,w.council]){
    for(const [id,a] of Object.entries(session?.accounts??{})){
      const m=session.assignments?.[id]
      if(!m||m.missionId!=='sell-rice'||m.status!=='completed'||m.actorId!==id||
         m.issuerId!==order.issuer||a.issuer!==order.issuer||!Number.isSafeInteger(m.completedAt)||
         m.completedAt>order.issuedAt||!Number.isSafeInteger(a.received)||a.received<=0||
         m.progress?.submitted!==a.received||sources.some(r=>r.session===session.id&&r.id===id))continue
      sources.push({session:session.id,id,amount:a.received})
    }
  }
  const capital=sources.reduce((sum,r)=>sum+r.amount,0)
  if(!Number.isSafeInteger(capital)||!capital)return null
  return {order:order.id,issuer:order.issuer,unit:order.unit,sources,capital}
}

function verifyChest(w){
  const fund=w.warChest
  if(!fund)return
  const source=campaignReceipts(w)
  if(!source||fund.order!==source.order||fund.issuer!==source.issuer||fund.unit!==source.unit||
     fund.capital!==source.capital||JSON.stringify(fund.sources)!==JSON.stringify(source.sources))
    throw Error('军费与主命实缴不符')
  let spent=0
  for(const [battle,payments] of Object.entries(fund.paid)){
    const record=w.aftermath.find(r=>r.skirmish===battle)
    if(!record?.winner||!record.units.some(u=>u.id===fund.unit&&u.side===record.winner))
      throw Error('行赏缺少胜报')
    for(const [id,amount] of Object.entries(payments)){
      if(!Number.isSafeInteger(amount)||amount<=0||id===fund.issuer||
         !w.events.some(e=>e.kind==='rewarded'&&e.actor===fund.issuer&&e.target===id&&
           e.detail.skirmish===battle&&e.detail.amount===amount))throw Error('行赏记录损坏')
      spent+=amount
    }
  }
  if(spent>fund.capital||fund.balance!==fund.capital-spent||
    w.events.some(e=>e.kind==='rewarded'&&e.detail.amount!=null&&
      fund.paid[e.detail.skirmish]?.[e.target]!==e.detail.amount))throw Error('军费收支不符')
}

// A stance affects an entire side. Select a single on-site commander by
// scope, with entry order breaking ties between equally ranked officers.
function fieldCommander(sc,w,sk,side) {
  const allies=sk.units.filter(id=>sc.units[id].side===side)
  let best=null, count=0
  for (const id of allies) {
    const leader=leaderOf(sc,w,id)
    if (!canCommand(sc,w,leader,id)) continue
    const scope=allies.filter(other=>canCommand(sc,w,leader,other)).length
    if (scope>count) { best=leader; count=scope }
  }
  return best
}

function changeStance(sc,w,actor,stance,ai=false) {
  const id=personUnit(sc,w,actor), side=sc.units[id].side
  const sk=w.skirmishes[w.units[id].skirmish]
  if (!sk || sk.status!=='active') return {error:'尚未接敌'}
  if (fieldCommander(sc,w,sk,side)!==actor) return {error:'无权指挥此战'}
  const defending=w.owners[sk.site]===side
  if (stance==='轮替') {
    const allies=sk.units.filter(k=>sc.units[k].side===side && unitMembers(sc,w,k).length)
    const front=allies.filter(k=>sk.ranks?.[k]?.length)
    if (!front.length || front.length===allies.length) return {error:'尚无后队可接替'}
    sk.relieve=[...new Set([...(sk.relieve||[]),...front])]
    pushEvent(w,'stance_changed',actor,id,[actor],{skirmish:sk.id,stance,side,ai})
    return {ok:true}
  }
  if (['攻门','压制攻门'].includes(stance)) {
    if (!w.forts?.[sk.site]?.gate || defending!==(stance==='压制攻门')) return {error:'不在相应攻守位置'}
  } else if (!['强攻','坚守','常','撤退'].includes(stance)) return {error:'未知战法'}
  if (ai && (sk.playerStance?.[side]===sk.round||sk.breakaway?.side===side&&sk.breakaway.round===sk.round)) return {ok:true}
  if (!ai) (sk.playerStance??={})[side]=sk.round
  if (sk.stances[side]!==stance) {
    sk.stances[side]=stance
    pushEvent(w,'stance_changed',actor,id,[actor],{skirmish:sk.id,stance,side,ai})
  }
  return {ok:true}
}

// The same staffOrder transaction used by the day desk owns commissions.
// Dispatches are preflighted before it mutates the headquarters register.
function commandStaff(sc,map,w,actor,action,params) {
  const chief=w.units[personUnit(sc,w,actor)]
  if (!w.houses || chief.id!==w.houses[chief.side]?.chief || actor!==leaderOf(sc,w,chief.id) ||
      chief.routed || !canCommand(sc,w,actor,params?.unit)) return '无权调遣此队'
  const roll=unitMembers(sc,w,chief.id)
  const event=(kind,id,target,cause,eyes,detail)=>pushEvent(w,kind,actor,target,[actor],detail)
  const mail={
    runners:()=>freeRunners(sc,w,chief.id),
    dispatchRoute(_,id){
      const target=w.units[id]
      if (!canCommand(sc,w,actor,id) || !target) return {status:'blocked'}
      const leader=sc.units[id].leader
      const destination=dispatchPoint(sc,w,actor,leader,'order')
      return route(map,personPoint(sc,w,actor),[destination],true)
    },
    issue(_,v,to,cause,path,post){
      const result=issueOrder(sc,map,w,true,actor,{unit:v.id,to,reason:action}, {path,post,cause})
      if (result.error) throw Error(result.error)
    },
  }
  return staffOrder({w,event},mail,{...chief,roll},action,params)
}

function issueOrder(sc, map, w, emitted, issuer, params, commission=null) {
  if (!params || typeof params !== 'object') return {error: '缺少军令'}
  const unitId = params.unit
  if (!canCommand(sc, w, issuer, unitId)) return {error: '无权调动此队'}
  const to = params.to
  if (!sc.sites[to]) return {error: '未知目的地'}
  const unit = w.units[unitId]
  const issuerUnit=w.units[personUnit(sc,w,issuer)]
  const local = !commission && (issuerUnit===unit || !!issuerUnit.at && issuerUnit.at===unit.at)
  if (local && unit.skirmish) return {error: '此队正在接敌'}
  if (local && unit.routed) return {error: '此队已溃退'}
  const recipient = local ? leaderOf(sc,w,unitId) : sc.units[unitId].leader
  if (local && (!w.people[recipient]?.alive || w.people[recipient]?.wounded)) return {error: '收令者不在'}
  const order = {
    id: 'o' + (w.orders.length + 1), seq: w.orders.length + 1,
    recipient, reply:personPoint(sc,w,issuer),post:commission?.post, cause:commission?.cause,
    issuer, unit: unitId, action: 'move', to, reason: params.reason || '军令',
    issuedAt: w.now, state: 'in_transit', receivedAt: null, acceptedAt: null,
    ackAt: null, completedAt: null, refusedAt: null, answer: null, receipt: null, arrival: null,
  }
  const sent = sendMail(sc, map, w, emitted, {
    from: issuer, to: recipient, prepared:commission?.path, kind: 'order', topic: order.id, orderId: order.id,
    claims: {action: 'move', to, unit: unitId, reason: order.reason, issuedAt: w.now},
  })
  if (sent.error) return {error: sent.error}
  order.courier = sent.mail.id
  const house=w.houses?.[sc.people[issuer].side]
  if (house && house.chief===personUnit(sc,w,issuer) && unitId!==house.chief)
    (house.pending??={})[unitId]={seq:order.seq,goal:to,sent:w.now,answer:'待回执'}
  w.orders.push(order)
  pushEvent(w, 'order_issued', issuer, recipient, [issuer], {order: order.id, unit: unitId, to, courier: sent.mail.id})
  return {ok: true, order, mail: sent.mail}
}

function directMove(sc, map, w, emitted, actor, params) {
  if (!params || !isUnit(sc, params.unit) || !sc.sites[params.to]) return {error: '军令不全'}
  if (!canCommand(sc, w, actor, params.unit)) return {error: '无权调动此队'}
  const unit = w.units[params.unit]
  if (unit.path) return {error: '此队正在行军'}
  if (unit.skirmish) return {error: '此队正在接敌'}
  if (unit.routed) return {error: '此队已溃退'}
  // Direct commands require presence with the unit. Remote commands go
  // through the courier-backed '军令' action above.
  if (personUnit(sc, w, actor) !== params.unit && (!unit.at || unit.at !== w.units[personUnit(sc, w, actor)].at)) {
    return {error: '不在此队近旁，须传令'}
  }
  const order = {id: 'o' + (w.orders.length + 1), seq: w.orders.length + 1, issuer: actor,
    unit: params.unit, action: 'move', to: params.to, reason: '亲令', issuedAt: w.now,
    receivedAt: w.now, state: 'accepted', ackAt: w.now, acceptedAt: w.now, answer: 'accepted',
    completedAt: null, receipt: null, arrival: null}
  const moved = startMove(sc, map, w, emitted, params.unit, params.to, order.id)
  if (moved.error) return {error: moved.error}
  order.arrival = w.units[params.unit].path.end
  unit.received = order.seq
  w.orders.push(order)
  pushEvent(w, 'order_issued', actor, params.unit, [actor, ...unitMembers(sc, w, params.unit)], {order: order.id, unit:params.unit, to:params.to, direct: true})
  pushEvent(w, 'order_accepted', actor, params.unit, [actor, ...unitMembers(sc, w, params.unit)], {order: order.id, unit:params.unit, to:params.to, direct: true})
  return {ok: true, order}
}

// The relief column brings its evidence to the castle. A rumour, a dead
// officer elsewhere in the world or an arrival order alone cannot open it.
function gateEvidence(sc,w,unit,actor){
  const boss=sc.units[unit].boss,chief=sc.units[boss]?.leader
  if(!chief||w.people[chief].alive)return
  const reports=w.mail.filter(m=>m.kind==='report'&&m.to===actor&&m.status==='delivered'&&
    m.topic.startsWith('camp:')&&m.arrived<=w.now)
  return reports.find(m=>m.claims?.condition==='fallen'&&m.from===m.carrier&&
    reports.some(n=>n.topic===m.topic&&n.from!==m.from)&&
    w.events.some(e=>e.kind==='fallen'&&e.actor===chief&&m.topic==='camp:'+e.detail.skirmish&&
      e.witnesses.includes(m.from)))
}
function atGate(sc,w,unit,actor){
  const u=w.units[unit],plan=sc.detachments?.[unit]
  return w.mode==='career'&&plan?.succession&&u.at===plan.refuge&&!u.path&&!u.routed&&!u.skirmish&&
    leaderOf(sc,w,unit)===actor&&w.people[actor].alive&&!w.people[actor].wounded&&
    w.orders.some(o=>o.unit===unit&&o.to===plan.refuge&&o.state==='completed')
}
function guarded(w,unit,site){
  return Object.values(w.units).some(u=>u.id!==unit&&u.at===site)
}
function resolveScout(sc,w,unit,q){
  if(q.state!=='scouting'||w.now<q.due)return
  const {actor,site,scout}=q
  const evidence=gateEvidence(sc,w,unit,actor)
  const arrived=atGate(sc,w,unit,actor)&&w.people[scout].alive&&!w.people[scout].wounded
  q.state=!arrived?'interrupted':guarded(w,unit,site)||w.owners[site]!==sc.units[unit].side?
    'guarded':evidence?'vacant':'loyal'
  if(q.state==='vacant'){
    q.mail=evidence.id
    w.owners[site]=null
    pushEvent(w,'steward_departed',null,site,[scout],{unit,mail:q.mail})
  }
  if(arrived)pushEvent(w,'gate_report',scout,actor,[actor,scout],{unit,site,state:q.state})
}
// Materialize the changed allegiance on this campaign's private scenario.
// Earlier battle records retain the side under which the column actually fought.
function restoreHouse(sc,unit,actor){
  const {house,name}=sc.detachments[unit].succession
  sc.factions={...sc.factions,[house]:{name}}
  sc.units={...sc.units,[unit]:{...sc.units[unit],side:house,boss:null}}
  sc.people={...sc.people}
  for(const [id,p] of Object.entries(sc.people)){
    if(p.unit===unit)sc.people[id]={...p,side:house,...(id===actor?{role:'daimyo',authority:[unit]}:{})}
    else if(p.authority?.includes(unit))sc.people[id]={...p,authority:p.authority.filter(x=>x!==unit)}
  }
}
function gateAction(sc,w,actor,choice){
  const unit=personUnit(sc,w,actor),plan=sc.detachments?.[unit]
  if(!atGate(sc,w,unit,actor))return {error:'须由驻城外的本队主将下令'}
  const site=plan.refuge,q=w.inquiries?.[unit]
  if(choice==='侦察城门'&&!q){
    const scout=freeRunners(sc,w,unit).at(-1)
    if(!scout)return {error:'无人可派'}
    const due=w.now+plan.succession.scoutSeconds
    ;(w.inquiries??={})[unit]={actor,site,scout,start:w.now,due,state:'scouting'}
    pushEvent(w,'gate_scout',actor,scout,[actor,scout],{site,unit,due})
  }else if(q?.actor===actor&&q.state==='vacant'&&choice==='城外待命'){
    q.state='held'
    pushEvent(w,'gate_held',actor,site,[actor],{unit})
  }else if(q?.actor===actor&&q.state==='vacant'&&choice==='接收空城'){
    if(w.owners[site]!==null||guarded(w,unit,site)||gateEvidence(sc,w,unit,actor)?.id!==q.mail)
      return {error:'城中情形有变'}
    q.state='accepted'
    const house=plan.succession.house
    w.owners[site]=house
    w.units[unit].home=site
    w.people[actor].seat=site
    restoreHouse(sc,unit,actor)
    pushEvent(w,'castle_received',actor,site,unitMembers(sc,w,unit),{unit,house,mail:q.mail})
  }else return {error:'城门尚未查明或已经处置'}
  return {ok:true}
}

function request(sc, map, w, input) {
  const previous = priorReceipt(w,input)
  if (previous) return previous
  const action = input.action
  const actor = input.actor
  let error = null
  if (action === '接管') {
    const target = input.target ?? null
    const allowed = input.developer || w.mode === 'free'
    if (!allowed || w.pause.dialogue) error = '不能接管'
    else if (target !== null && (!isPerson(sc, target) || !w.people[target].alive || w.people[target].wounded || w.riders[target]||
      Object.values(w.inquiries??{}).some(q=>q.state==='scouting'&&q.scout===target))) error = '不能接管'
    else {
      const before = w.control
      transferControl(w,target)
      for (const o of w.orders) if (o.state==='pending') {
        if (o.recipient === target) w.pause.decision=true
        else answerOrder(sc,map,w,o)
      }
      pushEvent(w, 'takeover', target, before, [...new Set([before, target].filter(Boolean))], {epoch: w.epoch})
    }
  } else {
    if (!w.control || actor !== w.control) error = '当前无法发令'
    else if (!w.people[actor]?.alive || w.people[actor]?.wounded) error = '人物已失去行动能力'
    else if (w.pause.dialogue) error = '对话中不能下令'
    else if (action === '受令' || action === '拒令') {
      const order = w.orders.find(o=>o.id===input.target && o.recipient===actor && o.state==='pending')
      if (!order) error='没有待决军令'
      else answerOrder(sc,map,w,order,action==='拒令'?'declined':null,true)
    } else if (w.pause.decision) error='请先答复军令'
    else if (staffActions.includes(action)) error=commandStaff(sc,map,w,actor,action,input.params)
    else if (action === '军令') {
      const result = issueOrder(sc, map, w, true, actor, input.params || {})
      if (result.error) error = result.error
    } else if (action === '行军') {
      const result = directMove(sc, map, w, true, actor, input.params || {})
      if (result.error) error = result.error
    } else if (action === '传报' || action === '报告' || action === '书信') {
      const params = input.params || {}
      if (!isPerson(sc, params.to)) error = '收报人不在'
      else if (!params.topic) error = '缺少主题'
      else {
        const result = sendMail(sc, map, w, true, {
          from: actor, to: params.to, kind: action === '书信' ? 'letter' : 'report', topic: params.topic,
          claims: params.claims ?? null, observedAt: params.observedAt ?? w.now,
        })
        if (result.error) error = result.error
      }
    } else if (action === '战法') {
      error=changeStance(sc,w,actor,input.target).error
    } else if (['侦察城门','接收空城','城外待命'].includes(action)) {
      error=gateAction(sc,w,actor,action).error
    } else if (action === '赏功') {
      const target = input.target
      if (!isPerson(sc, target) || !w.people[target]?.alive) error = '无人可赏'
      else if (actor === target || !canCommand(sc, w, actor, sc.people[target].unit)) error = '无权赏功'
      else if ((w.people[target].merit || 0) <= (w.people[target].rewarded || 0)) error = '此人已无未赏之功'
      else recognizeMerit(w,actor,target)
    } else if (action === '代理指挥') {
      const unitId = personUnit(sc, w, actor)
      const current = isUnit(sc, unitId) ? leaderOf(sc, w, unitId) : null
      if (!isUnit(sc, unitId)) error = '所在队伍不存在'
      else if (current === actor) error = '你已在指挥此队'
      else if (w.people[current]?.alive && !w.people[current]?.wounded) error = '主将尚能指挥'
      else {
        w.units[unitId].acting = actor
        pushEvent(w, 'acting_leader', actor, unitId, [...unitMembers(sc, w, unitId)], {unit:unitId, previous:current})
      }
    } else error = '无权下令'
  }
  if (error) return {error}
  const record = {...clone(input)}
  w.inputs.push(record)
  w.receipts[input.id] = {ok: true, epoch: w.epoch, time: w.now}
  return clone(w.receipts[input.id])
}

function validateCover(aids,ticks,eligible,team){
  if(!Array.isArray(aids)||!Number.isSafeInteger(ticks)||ticks<0||aids.length>ticks*3)
    throw Error('亲战掩护记录损坏')
  const seen=new Set()
  for(const [i,e] of aids.entries()){
    const key=e?.tick+'/'+e?.enemy
    if(!e||!eligible(e.by)||team(e.by)!==0||team(e.ally)!==0||team(e.enemy)!==1||
      e.by===e.ally||!Number.isSafeInteger(e.tick)||e.tick<1||e.tick>ticks||
      e.tick<(aids[i-1]?.tick??0)||!['interrupt','block'].includes(e.kind)||seen.has(key))
      throw Error('亲战掩护记录损坏')
    seen.add(key)
  }
}
function validateArmy(sc,w,sk,front){
  const {ranks,shots,tick,loss}=front.army
  const own=w.people[w.control].unit
  const units=[own,sk.units.find(id=>sc.units[id].side!==sc.units[own].side)]
  if(loss){
    const victim=front.actors.find(a=>a.id===loss.victim)
    if(!victim?.leader||victim.side>=0||victim.hp!==0||loss.by!==victim.downedBy||
       loss.by!=null&&!ranks.some(a=>a.team===0&&a.active&&a.pid===loss.by)||
       !Number.isSafeInteger(loss.tick)||loss.tick<0||loss.tick>tick||
       !Array.isArray(loss.witnesses)||new Set(loss.witnesses).size!==loss.witnesses.length||
       loss.witnesses.some(pid=>pid===loss.victim||!ranks.some(a=>a.pid===pid&&a.active)))
      throw Error('主将阵亡见证记录损坏')
  }
  const index=new Map()
  units.forEach((u,team)=>{
    for(const c of w.companies[u])for(const pid of c.members){
      if(w.people[pid].alive&&!w.people[pid].wounded&&!w.riders[pid]&&!sk.physical?.includes(pid))
        index.set(pid,{team,u,c})
    }
  })
  const {sides,decisions,behaviour}=front.army
  if(behaviour!=null&&(!Array.isArray(behaviour)||behaviour.length!==units.length||
      behaviour.some(row=>!row||Array.isArray(row)||typeof row!=='object'||
        Object.values(row).some(v=>!Number.isSafeInteger(v)||v<0))))throw Error('备队行动记录损坏')
  // Earlier saves have neither a command ledger nor cadence counters.
  if(sides!=null||decisions!=null){
    const percent=n=>Number.isFinite(n)&&n>=0&&n<=100
    const count=n=>Number.isSafeInteger(n)&&n>=0
    const phase=(s,orders)=>count(s?.since)&&s.since<=tick&&orders.includes(s.order)
    if(!Array.isArray(sides)||sides.length!==units.length||
        !['commands','targets','candidates','reliefs','withdrawals','charges'].every(k=>count(decisions?.[k])))
      throw Error('备队决策记录损坏')
    for(const [team,u] of units.entries()){
      const side=sides[team],rows=w.companies[u]
      const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=27&&Math.abs(p.z)<=27
      if(side?.unit!==u||!percent(side.morale)||!percent(side.pressure)||
          side.breakoutAt!=null&&(team!==1||sc.sites[sk.site]?.headquarters?.unit!==u||
            !count(side.breakoutAt)||side.breakoutAt>tick||side.order!=='withdraw')||
          side.post!=null&&!point(side.post)||
          side.lostAt!=null&&(!count(side.lostAt)||side.lostAt>tick)||
          side.alarm!=null&&(!point(side.alarm)||!count(side.alarm.tick)||side.alarm.tick>tick)||
          !phase(side,['advance','assault','hold','withdraw'])||side.companies?.length!==rows.length)
        throw Error('备队军令损坏')
      for(const [n,c] of rows.entries()){
        const g=side.companies[n]
        const post=sc.sites[sk.site]?.headquarters
        const commander=team===0&&!!post&&leaderOf(sc,w,u)===w.control
        if(g?.reforming!=null&&(g.reforming!==true||!g.changes||g.manual||g.order!=='regroup'||g.scattered))
          throw Error('备队接旗记录损坏')
        if(g?.rallyAt!=null&&(!g.scattered&&!g.reforming||!count(g.rallyAt)||g.rallyAt>tick))throw Error('备队整队时刻损坏')
        if(g?.scattered!=null&&(post?.unit!==u||typeof g.scattered!=='boolean'||c.members.includes(leaderOf(sc,w,u))))
          throw Error('备队整队状态损坏')
        for(const [m,pending] of [[g?.manual,false],[g?.pending,true]]){
          if(m==null)continue
          const relay=commander&&m.issuer===w.control&&m.by!==w.control&&count(m.arrival)&&
            m.arrival>m.tick&&m.arrival<=m.tick+400&&(pending||m.arrival<=tick)
          if(team!==0||(!relay&&(pending||m.issuer!=null||m.by!==w.control||commander))||
              !m.by||m.by!==g.leader||!point(m)||Math.abs(m.x)>25||Math.abs(m.z)>26||
              !count(m.tick)||m.tick>tick||!count(m.width)||m.width<1||m.width>12||!count(m.angle)||m.angle>7||
              !['move','follow','charge','hold','withdraw'].includes(m.kind)&&!(pending&&m.kind==='auto')||
              !pending&&({move:'advance',follow:'escort',charge:'charge',hold:'hold',withdraw:'withdraw'})[m.kind]!==g.order)
            throw Error('备队口令损坏')
        }
        if(g?.number!==c.number||g.arm!==c.arm||!count(g.changes)||!percent(g.spirit)||
            !phase(g,['form','advance','hold','withdraw','escort','cover','flank','charge','regroup','rescue'])||
            (g.leader!==null&&!c.members.includes(g.leader))||(!g.changes&&g.leader!==null&&g.leader!==c.leader)||
            (g.leader!==c.leader&&ranks.some(a=>a.pid===c.leader&&a.hp>0)))
          throw Error('备队指挥记录损坏')
        validateRelays(g,c,ranks,team,tick)
      }
    }
  }
  const near=new Map(front.actors.map(a=>[a.id,a]))
  const {calls=[],heard}=front.army,spoken=new Set()
  if(front.army.interventions!=null){
    const teams=new Map(ranks.filter(a=>a.active).map(a=>[a.pid,a.team]))
    validateCover(front.army.interventions,front.combatTick,id=>front.drivers?.includes(id),id=>teams.get(id))
  }
  if(!Array.isArray(calls)||calls.length>units.length*5+ranks.length)throw Error('备队喊话记录损坏')
  for(const [i,e] of calls.entries()){
    const who=ranks[e?.speaker],pressure=e?.kind==='pressed'
    const key=e?.team+'/'+e?.kind+(pressure?'/'+e.speaker:'')
    const down=e?.kind==='loss',chief=ranks[e?.commander]
    if(!who||!Number.isInteger(e.speaker)||who.team!==e.team||!who.active||
      !Number.isSafeInteger(e.tick)||e.tick<(calls[i-1]?.tick??0)||e.tick>tick||
      !['rally','guard','resist','withdraw','loss','pressed'].includes(e.kind)||spoken.has(key)||
      (down?(!Number.isInteger(e.commander)||!chief?.active||chief.hp!==0||chief===who||
        chief.unit!==who.unit||chief.pid!==leaderOf(sc,w,who.unit)||sides?.[who.team]?.lostAt!==e.tick||
        typeof e.retreat!=='boolean'):
        pressure?who.command||who.team!==0:e.kind==='guard'?!who.guard:who.pid!==leaderOf(sc,w,who.unit))||
      (down||e.kind==='withdraw'?e.intruder!==null:!Number.isInteger(e.intruder)||
        !ranks[e.intruder]?.active||ranks[e.intruder].team===e.team))throw Error('备队喊话记录损坏')
    if(e.recipient!=null&&(!Number.isInteger(e.recipient)||e.recipient===e.speaker||
      !front.drivers?.includes(ranks[e.recipient]?.pid)))throw Error('备队听者记录损坏')
    spoken.add(key)
  }
  if(heard!=null){
    const {index,listener,others=[]}=heard
    if(!Number.isInteger(listener)||ranks[listener]?.pid!==w.control||
      !Array.isArray(others)||others.length>=calls.length)throw Error('备队听者记录损坏')
    const speakers=new Set()
    for(const i of [index,...others]){
      const event=calls[i]
      if(!Number.isInteger(i)||event?.recipient!==listener||speakers.has(event.speaker))
        throw Error('备队听者记录损坏')
      speakers.add(event.speaker)
    }
  }
  if(!Number.isSafeInteger(tick)||tick<0||ranks.length!==index.size||shots.some(s=>!ranks[s.source]||!ranks[s.target]))throw Error('军阵存档损坏')
  for(const [i,a] of ranks.entries()){
    const spec=index.get(a.pid)
    if(a.struckAt!=null&&(!a.command||!Number.isSafeInteger(a.struckAt)||a.struckAt<0||a.struckAt>tick)||
        a.guard!=null&&![0,-1,1].includes(a.guard)||
        [a.evadeAfter,a.evadeUntil,a.fallBackUntil,a.rejoinUntil,a.lastThreat,a.readyAt,
          a.body?.defense?.evadeAt,a.body?.defense?.guardAt].some(t=>t!=null&&(!Number.isSafeInteger(t)||t<0))||
        a.fallBackUntil!=null&&![a.coverX,a.coverZ].every(Number.isFinite)||
        [a.impact,a.muzzle].some(p=>p!=null&&(!Number.isInteger(p.tick)||p.tick<0||p.tick>tick||![p.x,p.z].every(Number.isFinite)))||
        a.impact!=null&&![a.impact.dx,a.impact.dz].every(Number.isFinite)||
        a.aim!=null&&(!Number.isInteger(a.aim)||!ranks[a.aim]||ranks[a.aim].team===a.team||
          !['stab','cut','bow','volley'].includes(a.clip)))throw Error('备队动作记录损坏')
    if(!spec||a.id!==i||a.unit!==spec.u||a.team!==spec.team||a.number!==spec.c.number||
        a.role!==({spear:1,bow:2,horse:3,gun:4})[spec.c.arm]||a.captain!==(spec.c.leader===a.pid)||
        !Number.isInteger(a.hp)||a.hp<0||a.hp>w.people[a.pid].max||![a.x,a.z,a.frame,a.yaw].every(Number.isFinite)||
        typeof a.active!=='boolean'||!a.active&&a.hp!==w.people[a.pid].hp||
        a.detail!==near.has(a.pid)||a.detail&&(!a.active||near.get(a.pid).hp!==a.hp||near.get(a.pid).side!==(a.team?-1:1)))
      throw Error('备队成员或亲战记录冲突')
    index.delete(a.pid)
  }
}

export function chronicle(sc, map, options = {}, saved = null) {
  if (!sc?.id || !sc.version || !map?.grid) throw Error('缺少剧本或地图')
  const w = saved === null ? initial(sc, map, options) : (typeof saved === 'string' ? JSON.parse(saved) : clone(saved))
  // Only an explicitly added civilian may be absent from an earlier career save.
  // Validate all original people (including the lord and the controlled actor).
  if(saved && w.mode==='career' && w.people){
    for(const id of sc.addedResidents??[]){
      if(sc.people[id]?.role==='civilian' && !Object.hasOwn(w.people,id))
        w.people[id]=initial(sc,map,options).people[id]
    }
  }
  checkChronicle(sc, map, w)
  if (sc.muster && !w.corps) muster(sc,w)
  w.riders ||= {}
  w.skirmishes ||= {}
  // Legacy campaign copies retained local coordinates. Never touch orders
  // in the live field, or infer historical survivors from today's roster.
  if(saved)for(const sk of Object.values(w.skirmishes))
    for(const side of Object.values(sk.fieldCommands??{}))
      for(const file of side.companies)delete file.manual
  w.aftermath ||= []
  w.owners ||= Object.fromEntries(Object.entries(sc.sites).map(([id, site]) => [id, site.owner ?? null]))
  w.forts ||= Object.fromEntries(Object.entries(sc.forts || {}).map(([id, fort]) => [id, {gate:fort.gate, max:fort.max ?? fort.gate}]))
  for (const [id, unit] of Object.entries(w.units)) { unit.id ??= id; unit.acting ??= null; unit.restStart ??= null }
  for (const person of Object.values(w.people)) {
    person.medicine ??= 3
    person.stance ??= 2000
    person.equipment=fieldEquipment(person)
    person.weapon=person.equipment.melee
    person.merit ??= 0; person.honor ??= 0; person.rewarded ??= 0; person.deeds ||= []
  }
  const travelTime=(from,to,runner)=>route(map,sc.sites[from],[sc.sites[to]],runner).time
  let objectives=prepareObjectives(sc,travelTime)
  function mobilizeCareer(){
    if(!sc.operation||w.mode!=='career')return
    const op=sc.operation
    const start=w.operationStart??=w.now
    // Reconcile pre-ledger campaign saves once from the original departure.
    const source=campaignReceipts(w)
    if(!w.warChest&&source)w.warChest={...source,balance:source.capital,paid:{}}
    verifyChest(w)
    if(sc.companyPlans)w.companies=sealCompanies(sc,sc.companyPlans,w.companies)
    const goals=Object.fromEntries(Object.entries(op.objectives).map(([id,o])=>
      [id,{...o,after:start+(o.after??0)}]))
    sc={...sc,...op,operation:null,objectives:goals,
      weather:op.weather.map(x=>({...x,from:start+x.from,to:start+x.to}))}
    objectives=prepareObjectives(sc,travelTime)
  }
  // Legacy halted columns start at the saved clock. Never simulate a missing past.
  if(w.orders.length)mobilizeCareer()
  for(const [unit,q] of Object.entries(w.inquiries??{})){
    const plan=sc.detachments?.[unit],spec=plan?.succession
    if(!spec||!q||q.site!==plan.refuge||!sc.units[unit].members.includes(q.actor)||
      !sc.units[unit].members.includes(q.scout)||q.scout===q.actor||
      !Number.isSafeInteger(q.start)||q.start<0||q.start>w.now||q.due!==q.start+spec.scoutSeconds||
      !['scouting','interrupted','loyal','guarded','vacant','held','accepted'].includes(q.state)||
      (q.state==='scouting')!==(w.now<q.due)||
      !w.events.some(e=>e.kind==='gate_scout'&&e.actor===q.actor&&e.target===q.scout&&e.time===q.start)||
      ['vacant','held','accepted'].includes(q.state)&&(!q.mail||gateEvidence(sc,w,unit,q.actor)?.id!==q.mail))
      throw Error('城外侦察记录损坏')
    if(q.state==='accepted'){
      if(w.people[q.actor].seat!==q.site||!w.events.some(e=>e.kind==='castle_received'&&
        e.actor===q.actor&&e.target===q.site&&e.detail.house===spec.house&&e.detail.mail===q.mail))
        throw Error('接城记录损坏')
      restoreHouse(sc,unit,q.actor)
    }
  }
  if(saved)for(const sk of Object.values(w.skirmishes)){
    for(const [pid,record] of Object.entries(sk.personal??{})){
      if(record.interventions==null)continue
      // physical excludes this round's fighters only. It is emptied on
      // rotation. The closing driver's roster survives for all co-drivers.
      const roster=Object.values(sk.personal).find(p=>p.start===record.start&&p.at===record.at&&
        Array.isArray(p.bodies)&&p.bodies.includes(pid))
      const muster=new Set(Object.values(sk.mustered??{}).flat())
      const present=new Set(roster?.bodies.filter(id=>muster.has(id))),side=sc.people[pid]?.side
      validateCover(record.interventions,record.combatTicks,
        id=>id===pid&&sk.participated?.includes(id),
        id=>present.has(id)&&sc.people[id]?(sc.people[id].side===side?0:1):null)
    }
  }
  let forecastAt=-1, forecastCount=-1, forecast
  function projection(){
    if(forecastAt!==w.now || forecastCount!==w.events.length) {
      forecast=forecastObjectives(objectives,w)
      forecastAt=w.now
      forecastCount=w.events.length
    }
    return forecast
  }
  const sweep=createSweep()
  let stepping = false
  let fieldStepping = false
  let fieldLock = null
  if (w.field?.skirmish) {
    const front=w.field.front
    if (!front || front.actors?.length!==6 || w.field.controlId!==w.control ||
        front.actors[0].id!==w.control || new Set(front.actors.map(a=>a.id)).size!==6 ||
        front.actors.some(a=>!front.roster.includes(a.id) || !w.people[a.id]))
      throw Error('亲战存档身份不一致')
    if(w.mode==='career'&&front.drivers?.length>1){
      const row=w.companies?.[personUnit(sc,w,w.control)]?.find(c=>c.members.includes(w.control))
      if(!row||!Array.isArray(front.drivers)||!front.drivers.includes(w.control)||
         new Set(front.drivers).size!==front.drivers.length||front.drivers.some(id=>
           !row.members.includes(id)||id===row.leader||!front.army?.ranks.some(a=>a.pid===id)||
           Object.entries(front.byDriver?.[id]??{}).some(([key,n])=>
             !['hits','parries','deflects'].includes(key)||!Number.isSafeInteger(n)||n<0)))
        throw Error('同备交接记录损坏')
    }
    for(const actor of front.actors){
      actor.equipment??=fieldEquipment(w.people[actor.id])
      bodyState(actor)
    }
    fieldLock = w.skirmishes[w.field.skirmish]?.status === 'active' ? w.field.skirmish : null
    if (!fieldLock) w.field = null
    else if(front.army)validateArmy(sc,w,w.skirmishes[fieldLock],front)
  }

  function view(observer = w.control) {
    const all = observer === 'all' || observer == null
    const viewer = all || observer==='observer' ? null : observer
    const ownUnitId = viewer ? personUnit(sc, w, viewer) : null
    const commanded = new Set([...(viewer ? sc.people[viewer]?.authority || [] : []), ownUnitId].filter(Boolean))
    const local = id => id===ownUnitId || !!w.units[ownUnitId]?.at && w.units[id].at===w.units[ownUnitId].at
    const visibleAfter = (w.aftermath || []).filter(r => all || r.witnesses.includes(viewer))
    const knownForts = all ? clone(w.forts || {}) : Object.fromEntries(Object.entries(w.forts || {})
      .filter(([site]) => Object.entries(w.units).some(([id, unit]) =>
        id === ownUnitId && unit.at === site)))
    let summary = null
    if (w.summary) {
      if (all) summary = clone(w.summary)
      else {
        const seen = new Set(visibleAfter.map(r => r.id))
        summary = {
          id:w.summary.id, at:w.summary.at, title:w.summary.title, private:true,
          controlled:w.summary.controlled===viewer?viewer:null,
          controlledName:w.summary.controlled === viewer ? w.summary.controlledName : null,
          owned:[], records:(w.summary.records || []).filter(r => seen.has(r.id)),
          notables:(w.summary.notables || []).filter(p => p.id === viewer ||
            visibleAfter.some(r => r.witnesses.includes(viewer) && r.wounded.includes(p.id))),
          counts:null,
        }
      }
      if (summary.notables) summary.notables = summary.notables.map(p => ({
        ...p, merit:w.people[p.id]?.merit ?? p.merit, honor:w.people[p.id]?.honor ?? 0,
        rewarded:w.people[p.id]?.rewarded ?? 0, alive:w.people[p.id]?.alive, wounded:w.people[p.id]?.wounded,
      }))
      if (summary.ranked) summary.ranked = summary.ranked.map(p => ({
        ...p, merit:w.people[p.id]?.merit ?? p.merit, honor:w.people[p.id]?.honor ?? p.honor ?? 0,
      }))
    }
    const base = {now: w.now, epoch: w.epoch, control: all || viewer === w.control ? w.control : null,
      viewer, mode: w.mode, play: w.play,
      speed: w.speed, pause: clone(w.pause), map: {hash: map.hash, sites: clone(sc.sites)},
      owners: all ? clone(w.owners || {}) : {}, forts: knownForts, summary,
      endAt: sc.endAt ?? null, weather: clone(weatherAt(sc, w.now)),
      field: w.field ? {skirmish:w.field.skirmish, controlId:w.field.controlId} : null}
    const units = []
    const known = viewer ? w.people[viewer]?.knowledge?.units || {} : {}
    for (const [id, unit] of Object.entries(w.units)) {
      const s = sc.units[id]
      if (all || commanded.has(id) && local(id)) {
        const point = unitPoint(sc, w, id)
        const tail = unit.path ? position(unit.path, Math.max(unit.path.start, w.now - 120)) : point
        let heading = 0
        if (unit.path) {
          const a = position(unit.path, Math.max(unit.path.start, w.now - 60))
          heading = Math.atan2(point.y - a.y, point.x - a.x)
        }
        const alive = unitMembers(sc, w, id).length
        const ready=unit.formed==null?alive:Math.min(alive,16+12*Math.floor(Math.max(0,w.now-unit.formed)/60))
        units.push({id, name: s.name, side: s.side, leader: leaderOf(sc, w, id), acting: w.units[id].acting || null,
          size: s.members.length, available:all || id===ownUnitId ? unitMembers(sc,w,id) : undefined,
          alive, fit: alive, ready, delay: Math.ceil(Math.max(0,alive-ready)/12)*60, at: unit.at, home: unit.home, path: clone(unit.path),
          goal: unit.goal, x: point.x, y: point.y, tail, heading,
          source: all || ownUnitId === id ? 'self' : 'command', seen: w.now,
          skirmish: unit.skirmish || null, morale: unit.morale ?? 100, routed: !!unit.routed,
          arms: clone(s.arms || {spear:1})})
      } else if (commanded.has(id)) {
        const sight = known[id]
        const at = sight ? sight.at : s.at
        units.push({id,name:s.name,side:s.side,leader:s.leader,at,...(sight ? {x:sight.x,y:sight.y} : pointOfSite(sc,at)),
          path:null,seen:sight?.seen ?? 0,source:'command',stale:true})
      } else if (known[id]) units.push({...known[id], source: known[id].source || 'report'})
    }
    const events = w.events.filter(e => all || e.public || e.witnesses.includes(viewer)).map(e => {
      const event=clone(e)
      if(!all && e.kind==='gate_damaged') {
        delete event.detail.crew
        delete event.detail.shooters
      }
      return event
    })
    const orders = []
    for (const o of w.orders) {
      const recipient = o.recipient ?? sc.units[o.unit].leader
      if (all || recipient===viewer && (o.receivedAt!=null || o.issuer===viewer)) {
        const own = clone(o)
        if (!all && o.issuer!==viewer) {
          delete own.reply
          own.ackAt=null
          own.answer=null
        }
        orders.push(own)
      } else if (o.issuer===viewer) {
        const ack = o.ackAt!=null
        orders.push({id:o.id,issuer:o.issuer,unit:o.unit,to:o.to,issuedAt:o.issuedAt,
          state:ack?o.answer:'in_transit',ackAt:o.ackAt,answer:ack?o.answer:null,arrival:null})
      }
    }
    const messages = w.mail.filter(m=>all || m.from===viewer || m.to===viewer && m.status!=='missed').map(m=>{
      const p=position(m.path,w.now)
      if (!all && m.from!==viewer && m.status==='transit')
        return {id:m.id,from:m.from,to:m.to,kind:m.kind,status:'transit',sealed:true,eta:m.path.end}
      const shown={...clone(m),x:p.x,y:p.y}
      if (!all && m.from===viewer && m.to!==viewer) {
        delete shown.arrived
        shown.status = w.now >= m.path.end ? 'sent' : 'transit'
      }
      return shown
    })
    const facts = viewer ? clone(w.people[viewer]?.knowledge?.facts || {}) : {}
    const unitKnowledge = viewer ? clone(known) : {}
    const people = all ? Object.keys(sc.people).map(id => ({id, name: sc.people[id].name, side: sc.people[id].side,
      role: sc.people[id].role, unit: sc.people[id].unit, alive: w.people[id].alive, wounded: w.people[id].wounded,
      hp: w.people[id].hp, max: w.people[id].max, merit: w.people[id].merit || 0,
      honor: w.people[id].honor || 0, rewarded: w.people[id].rewarded || 0})) : undefined
    const skirmishes = Object.values(w.skirmishes)
      .filter(sk => all || sk.units.includes(ownUnitId)).map(sk => {
        const result=clone(sk)
        if(!all){
          delete result.physical
          delete result.fieldCommands
          delete result.mustered
          delete result.service
          delete result.detail
          delete result.composition
          if(result.ranks) for(const id of sk.units) if(sc.units[id].side!==sc.units[ownUnitId].side) delete result.ranks[id]
        }
        result.defender=w.owners[sk.site]
        return result
      })
    return clone({...base, units, events, orders, messages, facts, knowledge: {units: unitKnowledge},
      houses:w.houses ? staffView(w,viewer===sc.units[ownUnitId]?.leader?ownUnitId:null,all) : [],
      skirmishes, opportunities: all ? Object.values(w.opportunities) : [],
      forecasts:all?projection():undefined,
      agency: all ? clone(w.agency || {}) : undefined,
      aftermath: visibleAfter,
      leaders: all ? sc.leaders : undefined, people: people || undefined,
      you: viewer ? {id: viewer,
        inquiry:inquiryFor(viewer)?.state,
        commandsBattle:skirmishes.some(sk=>sk.status==='active' && fieldCommander(sc,w,sk,sc.people[viewer].side)===viewer), ...sc.people[viewer], alive: w.people[viewer]?.alive,
        wounded: w.people[viewer]?.wounded, merit: w.people[viewer]?.merit || 0,
        honor: w.people[viewer]?.honor || 0, unit: personUnit(sc, w, viewer)} : null})
  }

  function act(action, target, developer = false) {
    if (fieldLock) return {error:'请先结束亲战'}
    const params = typeof target === 'object' && target !== null ? target : undefined
    const input = {id: 'i' + (w.inputs.length + 1), actor: w.control, epoch: w.epoch, time: w.now,
      action, developer, target: params ? undefined : target, params}
    return request(sc, map, w, input)
  }

  function finishChronicle() {
    if (w.summary || !sc.endAt || w.now < sc.endAt) return
    const owned = Object.entries(w.owners || {}).map(([id, owner]) => ({id, name:sc.sites[id]?.name || id, owner}))
    const records = (w.aftermath || []).map(r => ({id:r.id, site:r.site, at:r.at, winner:r.winner, rounds:r.rounds, wounded:r.wounded.length}))
    const notables = Object.entries(sc.people)
      .map(([id, p]) => ({id, name:p.name, role:p.role, side:p.side, alive:w.people[id].alive,
        wounded:w.people[id].wounded, merit:w.people[id].merit || 0, honor:w.people[id].honor || 0}))
      .filter(p => p.id === w.control || p.wounded || p.merit > 0)
    const ranked = notables.filter(p => p.merit > 0)
      .sort((a, b) => b.merit - a.merit || b.honor - a.honor).slice(0, 5)
    w.summary = {
      id:'sum-1', at:w.now, title:sc.endLabel || '合卷',
      controlled:w.control, controlledName:w.control ? sc.people[w.control]?.name || w.control : null,
      owned, records, notables, ranked,
      counts:{alive:Object.values(w.people).filter(p => p.alive && !p.wounded).length,
        wounded:Object.values(w.people).filter(p => p.alive && p.wounded).length,
        dead:Object.values(w.people).filter(p => !p.alive).length,
        merit:Object.values(w.people).reduce((n, p) => n + (p.merit || 0), 0)},
    }
    pushEvent(w, 'chronicle_ended', w.control, 'summary', [], {summary:w.summary.id, title:w.summary.title}, true)
  }

  function commit() {
    updateUnits(sc,w,true,returnToCourt)
    restUnits(sc,w,true)
    detectSkirmishes(sc,w,true)
    encounterColumns(sc,map,w,sweep)
    const before=w.aftermath.length
    resolveSkirmishes(sc,w,true,fieldLock,map)
    // Distribute news on the world clock, independent of the current seat.
    if(w.mode==='career')for(let i=before;i<w.aftermath.length;i++)notifyGarrison(w.aftermath[i])
    // Only a newly closed battle can prompt the autonomous lord. Reading
    // the roll, loading a save or handing back control cannot replay it.
    const issuer=w.warChest?.issuer
    if(issuer&&issuer!==w.control&&w.aftermath.length>before){
      for(const record of w.aftermath.slice(before)){
        const roll=companyRollFor(record.skirmish,issuer,true)
        if(roll?.canPay)settleCompanies(record.skirmish,planCompanyAwards(roll),issuer,true)
      }
    }
    updateMail(sc,map,w,true)
    if(w.petition)updatePetition()
    if(w.inquiries)for(const [unit,q] of Object.entries(w.inquiries))resolveScout(sc,w,unit,q)
    evaluateOpportunities(sc,w,true)
    runAgency()
    finishChronicle()
  }

  function advance(seconds,{budget=Infinity,stop=''}={}) {
    if (stepping || fieldLock && !fieldStepping) return {elapsed:0,remaining:seconds}
    stepping = true
    try {
      // Empty career intervals have no scheduled work except opportunity boundaries.
      // Never coalesce an army, courier, AI decision, recovery, pause or inspection.
      if (sc.quietCalendar && w.mode==='career' && Number.isSafeInteger(seconds) && seconds>1 &&
          budget===Infinity && !stop && !fieldLock && !Object.keys(w.pause).length &&
          !sc.endAt && !sc.hostile?.length && !sc.standing?.length && !sc.autonomy?.length &&
          !w.orders.length && !w.mail.length && !Object.keys(w.skirmishes??{}).length &&
          Object.values(w.units).every(u=>!u.path&&!u.skirmish&&!u.routed&&u.morale===100&&u.restStart==null)) {
        const end=w.now+seconds
        const boundaries=(sc.opportunities??[]).flatMap(o=>[o.window?.[0],o.window?.[1]+1])
        for(const at of [w.now+1,...boundaries,end].sort((a,b)=>a-b)){
          if(!Number.isSafeInteger(at)||at<=w.now||at>end)continue
          w.now=at-1
          advanceWorld(w,commit,1)
        }
        return {elapsed:seconds,remaining:0}
      }
      return advanceWorld(w,commit,seconds,{budget,stop})
    }
    finally { stepping = false }
  }

  function fieldAdvance(seconds) {
    fieldStepping = true
    try { return advance(seconds, {inspect:true}) } finally { fieldStepping = false }
  }

  // Town and chronicle share one inventory per resident. Bind only when
  // starting or restoring a career, never while a battle owns the record.
  function depart(issuer,to,after){
    const unit=personUnit(sc,w,w.control)
    // A commander taken over at contact travels with the unit, without
    // a separate town location. Only the witnessed return may use this.
    const homeward=after&&w.control===issuer&&w.people[issuer].careerSite==null&&
      w.units[unit]?.home===to&&w.skirmishes[after]?.site===w.units[unit].at&&battleReport(after)?.won
    if(w.mode!=='career'||fieldLock||!unit||!w.units[unit]?.at||
        leaderOf(sc,w,unit)!==issuer||(!homeward&&w.people[w.control].careerSite!==w.units[unit].at)||
        !w.people[w.control].alive||Object.keys(w.pause).length)return {error:'未在本队集结'}
    const result=directMove(sc,map,w,true,issuer,{unit,to})
    if(result.ok){
      // Town coordinates must not pin a former player or the commander
      // at the last halt. Couriers locate marching people via their unit.
      for(const id of unitMembers(sc,w,unit))w.people[id].careerSite=null
      mobilizeCareer()
    }
    return result
  }
  // Membership comes from the sealed campaign roll. No recruitment or
  // equipment changes are allowed when the player changes seats.
  function marchSeat(orderId,pid){
    if(w.mode!=='career'||!pid)return null
    const unit=personUnit(sc,w,pid),u=w.units[unit]
    const order=w.orders.find(o=>o.id===orderId&&o.unit===unit)
    const row=w.companies?.[unit]?.find(c=>c.members.includes(pid))
    if(!order||!row||!u||!unitMembers(sc,w,unit).includes(pid)||
       leaderOf(sc,w,unit)===pid||w.people[pid].hp<=0)return null
    const {hp,max,stamina,medicine,equipment}=w.people[pid]
    return {unit,site:u.at,number:row.number,arm:row.arm,captain:row.leader===pid,
      name:memberName(pid,row),hp,max,stamina,medicine,equipment:fieldEquipment(w.people[pid])}
  }
  function column(orderId){
    const unit=personUnit(sc,w,w.control),u=w.units[unit]
    const order=w.orders.find(o=>o.id===orderId&&o.unit===unit)
    if(!order||!u||w.mode!=='career')return null
    const point=unitPoint(sc,w,unit)
    const next=u.path?position(u.path,Math.min(u.path.end,w.now+1)):point
    const squad=w.companies?.[unit]?.find(c=>c.members.includes(w.control))
    // A rout has a real path but no new order. Never mistake completion
    // of the outbound order for arrival back at the garrison.
    const target=u.path?.goal??order.to
    const side=sc.units[unit].side,commander=leaderOf(sc,w,unit)
    const enemy=w.skirmishes[u.skirmish]?.units.find(id=>sc.units[id].side!==side)
    return {company:squad?companyName(squad.number):null,commander,side,
      commanderName:sc.people[commander]?.name??'本队',enemySide:enemy&&sc.units[enemy].side,
      x:point.x,y:point.y,heading:Math.atan2(next.y-point.y,next.x-point.x),
      unit,issuedAt:u.path?.start??order.issuedAt,arrival:u.path?.end??order.arrival,now:w.now,site:u.at,
      target,siteName:sc.sites[u.at]?.name,goalName:sc.sites[target]?.name,contact:u.skirmish,
      moving:!!u.path,round:w.skirmishes[u.skirmish]?.round,
      weather:weatherAt(sc,w.now)?.kind,count:unitMembers(sc,w,unit).length,
      arrived:!u.path&&(order.state==='completed'||!!u.skirmish)}
  }
  function memberName(pid,row){
    const name=flagBearer(pid)
    return name==='同备的足轻'&&row?companyName(row.number)+'足轻':name
  }
  function flagBearer(pid){
    const person=sc.people[pid]
    if(!person)return null
    return person.role==='ashigaru'&&/兵 \d+$/.test(person.name)?'同备的足轻':person.name
  }
  function inquiryFor(actor=w.control){
    const unit=personUnit(sc,w,actor)
    if(!atGate(sc,w,unit,actor))return null
    const q=w.inquiries?.[unit]
    return {state:q?.state??'ready',due:q?.due,house:sc.detachments[unit].succession.name}
  }
  function detachmentReports(id){
    if(w.mode!=='career'||!sc.detachments?.[personUnit(sc,w,w.control)])return []
    return Object.entries(w.people[w.control].knowledge.messages)
      .filter(([,m])=>m.kind==='report'&&m.topic==='camp:'+id)
      .map(([mail,m])=>({mail,from:m.from,at:m.arrivedAt,site:sc.sites[m.claims.site].name,
        retreated:m.claims.retreated,checking:m.claims.checking,leader:m.claims.leader,condition:m.claims.condition}))
  }
  function holdDetachment(id){
    const unit=personUnit(sc,w,w.control),post=sc.detachments?.[unit]?.post
    if(!post||w.units[unit].at!==post||leaderOf(sc,w,unit)!==w.control||
       w.skirmishes[id]?.status!=='ended')return false
    const memory=w.agency[w.control]??={next:w.now,done:{}}
    // Releasing control must not let the planner undo an explicit order
    // on the same news. A later battle has a different topic.
    memory.done['camp:'+id]=w.now
    pushEvent(w,'hold_position',w.control,unit,unitMembers(sc,w,unit),{site:post})
    return true
  }
  function frontReport(id){
    const sk=w.skirmishes[id]
    if(sk?.status!=='active'||!sk.personal?.[w.control])return null
    const fact=w.people[w.control].knowledge.facts['front:'+id]
    if(!fact?.mail||!Number.isInteger(fact.claims?.round)||typeof fact.claims.ours!=='boolean')return null
    return {mail:fact.mail,round:fact.claims.round,ours:fact.claims.ours}
  }
  // N11 shows the caller's own five files. Read the closed battle's muster
  // and casualty ledger, never the current strength after a later recovery.
  function companyRoll(id){
    return companyRollFor(id,w.control,false)
  }
  function companyRollFor(id,viewer,automatic){
    const report=battleReportFor(id,viewer)
    if(!report)return null
    const sk=w.skirmishes[id],unit=personUnit(sc,w,viewer)
    const roster=w.companies?.[unit],command=sk.fieldCommands?.[unit]
    if(!roster||!command)return null
    const hurt=new Set(sk.wounded),present=sk.mustered?.[unit]&&new Set(sk.mustered[unit])
    const rows=roster.map(c=>{
      const file=command.companies.find(r=>r.number===c.number)
      const members=c.members.filter(pid=>!present||present.has(pid))
      const losses=members.filter(pid=>hurt.has(pid)).length
      const fit=present?members.length-losses:file?.fit
      const leader=c.leader
      const deeds=w.people[leader].deeds.filter(d=>d.skirmish===id)
      const strikes=deeds.filter(d=>d.kind==='defeated_commander')
      const victory=deeds.some(d=>d.kind==='survived_victory'&&d.record===report.id)
      const service=sk.service?.[unit]?.[c.number]
      // A commander's fall is excluded from ordinary downs. Keep the
      // named deed with the actual fighter even when a retainer struck.
      const trophies=members.reduce((count,pid)=>count+w.people[pid].deeds.filter(d=>
        d.skirmish===id&&d.kind==='defeated_commander').length,0)
      const rounds=service?.rounds??0,downs=service?.downs??0
      const successor=file?.leader&&file.leader!==leader&&members.includes(file.leader)&&!hurt.has(file.leader)?
        (file.leader===viewer?'本人':memberName(file.leader,c)):null
      return {number:c.number,label:companyName(c.number),leader,name:flagBearer(leader),successor,
        own:members.includes(viewer),losses,fit,mustered:fit+losses,
        rounds,downs,trophies,firstRound:service?.firstRound,
        score:service||trophies?rounds+downs+4*trophies:null,
        relieved:file?.leader!==leader&&hurt.has(leader),wounded:hurt.has(leader),
        merit:Number(victory),defeated:strikes.map(d=>sc.people[d.target].name)}
    })
    if(rows.some(r=>!Number.isInteger(r.fit)||r.fit<0))return null
    for(const r of rows)if(r.score>0)r.place=1+rows.filter(other=>other.score>r.score).length
    const fund=w.warChest
    const ourFund=fund?.unit===unit&&report.won
    const paid=ourFund&&fund.paid[id]
    const inCommand=ourFund&&fund.issuer===viewer&&leaderOf(sc,w,unit)===viewer&&
      canCommand(sc,w,viewer,unit)
    const authorized=automatic?viewer!==w.control&&sk.endedAt===w.now:
      !fieldLock&&w.council.dispatch?.battle===id&&w.council.dispatch.stage==='reportBattle'
    const canPay=!!inCommand&&!paid&&fund.balance>0&&authorized&&!w.units[unit].skirmish
    for(const r of rows){
      const p=w.people[r.leader]
      r.eligible=canPay&&r.leader!==viewer&&p.alive&&!!r.merit&&p.merit>p.rewarded
      if(paid&&(inCommand||r.leader===viewer))r.paid=paid[r.leader]??0
    }
    const seat=rows.find(r=>r.own&&r.leader!==viewer)
    if(seat){
      const personal=sk.personal?.[viewer],aid=personal?.interventions?.at(-1)
      const acting=command.companies.find(c=>c.number===seat.number)?.leader===viewer&&!hurt.has(viewer)
      const former=!acting&&personal?.ledCompany===seat.number
      seat.member={hits:personal?.hits??0,credit:!!report.credit,acting,former,
        wounded:report.wounded,defeated:report.defeated}
      if(aid?.by===viewer){
        const file=roster.find(c=>c.members.includes(aid.ally))
        if(file)seat.member.cover={name:memberName(aid.ally,file),kind:aid.kind}
      }
    }
    return {site:sc.sites[sk.site]?.name,won:report.won,draw:report.draw,rows,
      canPay,balance:inCommand?fund.balance:null,settled:!!paid}
  }
  function payCompanies(id,grants){
    return settleCompanies(id,grants,w.control,false)
  }
  function settleCompanies(id,grants,issuer,automatic){
    const roll=companyRollFor(id,issuer,automatic)
    if(!roll?.canPay||!grants||typeof grants!=='object')return false
    const items=Object.entries(grants)
    let total=0
    for(const [target,amount] of items){
      if(!roll.rows.some(r=>r.eligible&&r.leader===target)||!Number.isSafeInteger(amount)||
         amount<=0||!Number.isSafeInteger((w.people[target].money??0)+amount))return false
      total+=amount
    }
    // Validate the entire order before applying the first transfer.
    if(!items.length||total>roll.balance)return false
    w.warChest.balance-=total
    w.warChest.paid[id]=Object.fromEntries(items)
    for(const [target,amount] of items){
      const p=w.people[target]
      p.money=(p.money??0)+amount
      recognizeMerit(w,issuer,target,{amount,skirmish:id,automatic})
    }
    return true
  }
  function battleReport(id){
    return battleReportFor(id,w.control)
  }
  function battleReportFor(id,viewer){
    const record=w.aftermath?.find(r=>r.skirmish===id)
    const unit=personUnit(sc,w,viewer),a=w.people[viewer]
    const own=record?.units.find(row=>row.id===unit)
    if(w.mode!=='career'||!own||!record.witnesses.includes(viewer))return null
    const deed=a.deeds?.find(d=>d.record===record.id&&d.kind==='survived_victory')
    const row=w.companies?.[unit]?.find(r=>r.members.includes(viewer))
    const file=w.skirmishes[id].fieldCommands?.[unit]?.companies.find(c=>c.number===row?.number)
    const personal=w.skirmishes[id].personal?.[viewer]
    const first=personal?.relief
    const strikes=(a.deeds??[]).filter(d=>d.skirmish===id&&d.kind==='defeated_commander')
    const company=Number.isInteger(file?.fit)?{label:companyName(file.number),fit:file.fit,
      leader:file.leader,name:flagBearer(file.leader),
      reliefWounded:!!first&&first.leader!==file.leader&&record.wounded.includes(first.leader)}:null
    const camp=sc.sites[record.site]?.headquarters,heirloom=camp?.heirloom
    const recovered=heirloom&&own.side===record.winner&&camp.unit!==unit&&leaderOf(sc,w,unit)===viewer&&
      knowsLoss(id,viewer,heirloom.holder)
    return {id:record.id,skirmish:id,rounds:record.rounds,won:own.side===record.winner,company,
      heirloom:recovered?{item:heirloom.item,owner:sc.people[heirloom.holder].name}:null,
      escapeReported:!!personal?.escaped?.witness,
      defeated:strikes.map(d=>sc.people[d.target].name),
      draw:!record.winner,fit:own.fit,wounded:a.wound===id,credit:deed?.id??null,
      fallen:(personal?.fallen??[]).map(pid=>sc.people[pid].name)}
  }
  // A witness carries news to the garrison. The captain then travels
  // separately, and cannot defend the fort or witness battles while away.
  function holdsFort(q){
    const u=w.units[q.unit]
    return u?.at===q.site&&!u.path&&!u.skirmish&&!u.routed&&
      w.owners[q.site]===sc.units[q.unit].side&&leaderOf(sc,w,q.unit)===q.envoy&&
      canCommand(sc,w,q.envoy,q.unit)&&!w.riders[q.envoy]
  }
  function knowsLoss(id,viewer,holder){
    if(w.people[holder]?.alive!==false)return false
    const fact=w.people[viewer]?.knowledge.facts['fallen:'+id]
    const witness=fact?.claims?.fallen===holder&&fact.claims.skirmish===id?fact.source:null
    return w.events.some(e=>e.kind==='fallen'&&e.actor===holder&&e.detail.skirmish===id&&
      (e.witnesses.includes(viewer)||e.witnesses.includes(witness)))
  }
  function notifyGarrison(record){
    const id=record.skirmish,camp=sc.sites[record.site]?.headquarters,plan=camp?.petition
    if(w.petition||!plan||!record.units.some(u=>u.id===camp.unit&&u.side!==record.winner)||
       !record.units.some(u=>u.id===plan.hostUnit&&u.side===record.winner))return
    const host=leaderOf(sc,w,plan.hostUnit),home=sc.units[plan.hostUnit].home
    if(!w.people[host]?.alive||!record.witnesses.includes(host))return
    const loss=w.events.find(e=>e.kind==='fallen'&&e.actor===camp.heirloom.holder&&e.detail.skirmish===id)
    if(!loss)return
    // A commander outside the melee needs a real eyewitness from their own
    // company. The report is not acquired by rendering the battle summary.
    if(!knowsLoss(id,host,loss.actor)){
      const observer=unitMembers(sc,w,plan.hostUnit).find(pid=>pid!==w.control&&loss.witnesses.includes(pid))
      if(observer)sendMail(sc,map,w,true,{from:observer,to:host,kind:'report',topic:'fallen:'+id,
        claims:{fallen:loss.actor,skirmish:id},observedAt:loss.time})
    }
    if(!holdsFort(plan))return
    const from=freeRunners(sc,w,camp.unit).find(pid=>loss.witnesses.includes(pid))
    if(!from)return
    const result=sendMail(sc,map,w,true,{from,to:plan.envoy,kind:'report',inPerson:true,
      topic:'fallen:'+id,claims:{fallen:loss.actor,skirmish:id},observedAt:loss.time})
    if(result.ok)w.petition={unit:plan.unit,envoy:plan.envoy,site:plan.site,exit:plan.exit,
      battle:id,host,home,mail:result.mail.id,state:'sent',regroupAt:w.now+300}
  }
  function returnToCourt(unit){
    if(w.mode!=='career')return
    // Mid-march saves predate the dispatch. Resume only on a real arrival,
    // never on load, taking control or opening the town screen.
    const last=w.aftermath.findLast(r=>r.units.some(u=>u.id===unit))
    if(!last||sc.sites[last.site]?.headquarters?.petition?.hostUnit!==unit)return
    const host=leaderOf(sc,w,unit),u=w.units[unit]
    if(!w.people[host]?.alive)return
    w.people[host].careerSite=u.home
    if(!w.petition)notifyGarrison(last)
    if(host!==w.control)takeHeirloom(last.skirmish,host)
    const q=w.petition
    if(!q||q.battle!==last.skirmish||q.host!==host)return
    const day=sc.sites[last.site].headquarters.petition.audienceDay
    q.openAt=(Math.floor(w.now/day)+1)*day
  }
  function takeHeirloom(id,host){
    const item=battleReportFor(id,host)?.heirloom?.item
    if(!item)return false
    if(!w.people[host].valuables?.includes(item))(w.people[host].valuables??=[]).push(item)
    return true
  }
  function shareHomecoming(id,host,listener){
    const report=battleReportFor(id,host),a=w.people[host],b=w.people[listener]
    if(!report||!a.alive||!b?.alive||!a.careerSite||a.careerSite!==b.careerSite||
       sc.people[listener]?.role!=='civilian')return null
    const facts=b.knowledge.facts,key='homecoming:'+id+':'+host
    if(!facts[key]){
      const claims={returned:true}
      if(report.heirloom)claims.fallen=report.heirloom.owner
      else if(report.escapeReported)claims.escaped=true
      facts[key]={claims,source:host,observedAt:w.now,arrivedAt:w.now}
      pushEvent(w,'homecoming',host,listener,[host,listener],{skirmish:id,site:a.careerSite})
    }
    return {...facts[key].claims}
  }
  function travelEnvoy(q,to,state){
    const path=route(map,personPoint(sc,w,q.envoy),[pointOfSite(sc,to)],true)
    if(path.status!=='found')return false
    q.path={...path,start:w.now,end:w.now+path.time}
    q.state=state
    q.away=true
    w.people[q.envoy].careerSite=null
    return true
  }
  function updatePetition(){
    const q=w.petition
    if(!q||['closed','cancelled'].includes(q.state))return
    const plan=petitionPlan(q),army=w.units[plan.hostUnit]
    if(q.host!==w.control&&q.regroupAt&&w.now>=q.regroupAt&&army.at===w.skirmishes[q.battle].site&&
       !army.skirmish&&!army.path&&!army.order&&!army.routed&&leaderOf(sc,w,plan.hostUnit)===q.host){
      const action=courtDuty({duty:'commander',victory:battleReportFor(q.battle,q.host)?.won,atBattle:true})
      if(action==='return'&&directMove(sc,map,w,true,q.host,{unit:plan.hostUnit,to:q.home}).ok)delete q.regroupAt
      else q.regroupAt=w.now+300
    }
    if(q.state==='sent'){
      const mail=w.mail.find(m=>m.id===q.mail)
      if(mail?.status==='transit')return
      if(mail?.status!=='delivered'||!holdsFort(q)||!travelEnvoy(q,q.home,'travelling'))q.state='cancelled'
      return
    }
    if(q.state==='waiting'){
      if(!holdsFort(q)||w.owners[q.home]!==sc.people[q.host].side||!w.people[q.host].alive){
        travelEnvoy(q,q.site,'returning')
        return
      }
      if(!audienceOpen(q)||w.control===q.envoy)return
      const since=w.now-Math.max(q.openAt??0,q.arrival)
      if(!q.received&&w.control!==plan.herald&&since>=12)receive(q)
      if(w.control===q.host)return
      if(!q.announced){
        if(w.control===plan.herald||since<30)return
        if(courtDuty({duty:'herald',received:!!q.received,atCourt:true})==='announce')announce(q)
      }else if(w.now>=q.answerAt&&courtDuty({duty:'host',atCourt:true,offer:true,
          confirmed:knowsLoss(q.battle,q.host,sc.sites[w.skirmishes[q.battle].site].headquarters.heirloom.holder)})==='accept'){
        settlePetition(q)
      }
      return
    }
    if(w.now<q.path.end)return
    delete q.path
    if(q.state==='travelling'){
      w.people[q.envoy].careerSite=q.home
      q.state='waiting'
      q.arrival=w.now
      return
    }
    q.away=false
    q.state='cancelled'
    const unit=w.units[q.unit]
    if(!q.granted||unit.at!==q.site||unit.skirmish||unit.path||unit.routed||
       leaderOf(sc,w,q.unit)!==q.envoy||w.owners[q.site]!==sc.people[q.host].side)return
    const result=directMove(sc,map,w,true,q.envoy,{unit:q.unit,to:q.exit})
    if(result.ok){
      unit.home=q.exit
      q.withdrawal=result.order.id
      q.state='closed'
    }
  }
  function petitionPlan(q){
    return sc.sites[w.skirmishes[q.battle].site].headquarters.petition
  }
  function audienceOpen(q){
    const plan=petitionPlan(q),u=w.units[plan.hostUnit]
    return q.state==='waiting'&&w.now>=(q.openAt??0)&&u.at===q.home&&!u.path&&!u.skirmish&&
      (q.announced||unitMembers(sc,w,u.id).includes(plan.herald))&&
      leaderOf(sc,w,u.id)===q.host&&w.people[q.host].alive&&w.people[q.host].careerSite===q.home&&
      w.people[q.envoy].careerSite===q.home&&w.owners[q.home]===sc.people[q.host].side&&holdsFort(q)
  }
  function announce(q){
    const {herald,hostUnit}=petitionPlan(q)
    if(q.announced||!audienceOpen(q)||!unitMembers(sc,w,hostUnit).includes(herald))return false
    if(!q.received&&!receive(q))return false
    q.announced=pushEvent(w,'visitor_report',herald,q.host,[herald,q.host,q.envoy],
      {skirmish:q.battle,envoy:q.envoy})
    q.answerAt=w.now+45
    w.people[q.host].knowledge.facts['envoy:'+q.battle]={
      claims:{envoy:q.envoy},source:herald,observedAt:q.arrival,arrivedAt:w.now}
    return true
  }
  function announceEnvoy(id){
    const q=w.petition
    return q?.battle===id&&(w.control===q.host||w.control===petitionPlan(q).herald&&!!q.received)&&announce(q)
  }
  function petitionView(id){
    const q=w.petition
    if(!q||q.battle!==id)return null
    const {herald}=petitionPlan(q)
    if(w.control===q.host&&q.granted)return 'granted'
    if(!audienceOpen(q))return null
    if(w.control===q.host)return q.announced?'audience':'notice'
    if(w.control===herald&&!q.announced)return q.received?'report':'receive'
    return null
  }
  function receiveEnvoy(id){
    const q=w.petition
    if(petitionView(id)!=='receive')return false
    return receive(q)
  }
  function receive(q){
    const {herald}=petitionPlan(q)
    if(q.received||!audienceOpen(q))return false
    q.received=pushEvent(w,'visitor_arrived',q.envoy,herald,[q.envoy,herald],{skirmish:q.battle})
    w.people[herald].knowledge.facts['envoy:'+q.battle]={
      claims:{envoy:q.envoy},source:q.envoy,observedAt:w.now,arrivedAt:w.now}
    return true
  }
  // For staging the participants. Never return negotiations or their
  // outcome to uninvolved people through the quest projection.
  function courtScene(id){
    const q=w.petition
    if(!q||q.battle!==id)return null
    if(q.granted)return 'departed'
    if(audienceOpen(q))return q.announced?'hall':'gate'
    return null
  }
  function hearSettlement(id,source){
    const q=w.petition
    if(!q?.granted||q.battle!==id||q.host!==source||!w.people[source].alive||
       w.control===source||w.people[source].careerSite!==q.home||
       sc.people[source].side!==sc.people[w.control].side||
       w.units[personUnit(sc,w,w.control)]?.at!==q.home)return false
    const fact=w.people[w.control].knowledge.facts
    const key='cession:'+id
    if(!fact[key]){
      fact[key]={claims:{site:q.site,owner:sc.people[source].side},source,observedAt:w.events[q.granted-1].time,arrivedAt:w.now}
      pushEvent(w,'settlement_report',source,w.control,[source,w.control],{skirmish:id,site:q.site})
    }
    return true
  }
  function grantPetition(id){
    return petitionView(id)==='audience'&&settlePetition(w.petition)
  }
  function settlePetition(q){
    const id=q.battle
    if(!q.announced||!audienceOpen(q)||!battleReportFor(id,q.host)?.heirloom||
       !travelEnvoy(q,q.site,'returning'))return false
    w.owners[q.site]=sc.people[q.host].side
    q.granted=pushEvent(w,'cession',q.envoy,q.host,[q.host,q.envoy],{site:q.site,skirmish:id})
    for(const pid of [q.host,q.envoy])w.people[pid].knowledge.facts['cession:'+id]={
      claims:{site:q.site,owner:w.owners[q.site]},source:q.host,observedAt:w.now,arrivedAt:w.now}
    return true
  }
  function disbandAtHome(id,member=w.control){
    const report=battleReport(id),unit=w.units[personUnit(sc,w,w.control)]
    if(!report||fieldLock||unit.skirmish||unit.path||unit.at!==unit.home||
       !w.people[member]||personUnit(sc,w,member)!==unit.id)return null
    const a=w.people[member]
    a.careerSite=unit.at
    // First aid permits walking in town. Keep the wound and its battle ID
    // on the roll, so the casualty cannot fight again or collect a deed.
    if(a.alive&&a.wounded&&a.hp===0)a.hp=1
    return {hp:a.hp,stamina:a.stamina,medicine:a.medicine}
  }
  function musterReport(orderId,reinforcement,topic){
    const point=column(orderId)
    if(!point?.arrived||!point.site)return null
    const issuer=leaderOf(sc,w,point.unit),ally=w.units[reinforcement]
    const report=w.people[issuer]?.knowledge.facts[topic]
    return {joined:!!ally&&ally.at===point.site&&!ally.routed&&
      sc.units[reinforcement].side===sc.units[point.unit].side,
      report:report&&{site:sc.sites[report.claims.site]?.name,state:report.claims.state,
        mail:report.mail,at:report.arrivedAt}}
  }

  function bindResident(a){
    const person=w.people[a.id]
    if(!person||w.mode!=='career')throw Error('不能绑定现场装备')
    // A restored field already owns the loadout. Only relink the town projection.
    if(!fieldLock)person.equipment=fieldEquipment(a)
    person.weapon=person.equipment.melee
    a.equipment=person.equipment
    // Live projections keep the scene, the commander's records and the save in sync.
    for(const key of ['money','rice','merit','publicFunds','careerSite','assignment','condition','skills','valuables']){
      if(!person.careerBound && a[key]!=null && key!=='assignment')person[key]=key==='merit'?Math.max(person.merit,a[key]):a[key]
      Object.defineProperty(a,key,{enumerable:true,configurable:true,
        get:()=>person[key],set:value=>{person[key]=value}})
    }
    person.careerBound=true
  }

  function bindCouncil(local){
    if(w.mode!=='career')throw Error('非生涯世界')
    w.council??=local
    const c=w.council
    c.accounts??={}
    c.assignments??={}
    for(const [id,order] of Object.entries(c.assignments)){
      if(!w.people[id]||order.actorId!==id)throw Error('主命归属异常')
      w.people[id].assignment=order
    }
    return c
  }

  function save() {
    for(const person of Object.values(w.people))person.weapon=person.equipment.melee
    checkChronicle(sc, map, w)
    return JSON.stringify(w)
  }

  function lockField(skirmishId) {
    if (fieldLock === skirmishId) return true
    if (fieldLock) throw Error('已在现场')
    if (w.skirmishes[skirmishId]?.status !== 'active') throw Error('接战已结束')
    fieldLock = skirmishId
    w.play='field'
    return true
  }

  function unlockField(skirmishId = null) {
    if (skirmishId === null || fieldLock === skirmishId) {
      fieldLock = null
      w.play='map'
      if (skirmishId === null || w.field?.skirmish === skirmishId) w.field = null
    }
  }

  function syncField(snapshot,army) {
    if (!snapshot || snapshot.skirmish !== fieldLock || snapshot.controlId!==w.control || snapshot.front.actors[0].id!==w.control) throw Error('现场状态不属于当前接战')
    w.field = clone(snapshot)
    // The live army is owned by this locked field. save() and state() still
    // detach it, without serializing all reserves sixty times a second.
    if(army)w.field.front.army=army
    return true
  }

  function switchField(target,crew=false) {
    const front=w.field?.front
    if(w.mode!=='free'){
      const row=w.companies?.[personUnit(sc,w,w.control)]?.find(c=>c.members.includes(w.control))
      if(!crew||w.mode!=='career'||!row?.members.includes(target)||
         row.leader===target||row.leader===w.control)return false
    }
    if (!fieldLock || !front || w.pause.decision ||
        !front.actors.slice(1,3).some(a=>a.id===target && a.hp>0) ||
        w.skirmishes[fieldLock].personal?.[target] || w.skirmishes[fieldLock].participated?.includes(target)) return false
    const before=w.control
    transferControl(w,target)
    pushEvent(w,'takeover',target,before,[target,before],{epoch:w.epoch,skirmish:fieldLock})
    return true
  }

  function commitPersonal(skirmishId, actors, result, drivers) {
    const sk = w.skirmishes[skirmishId]
    if (!sk || sk.status!=='active' || fieldLock!==skirmishId || !w.field) throw Error('接战已结束')
    const members = new Set(w.field.front.roster)
    if (actors.length!==6 || new Set(actors.map(a=>a.id)).size!==6 || actors[0].id!==w.control ||
        actors.some(a=>!members.has(a.id) || !w.people[a.id]?.alive || w.people[a.id].wounded ||
          !sk.units.includes(w.people[a.id].unit))) throw Error('现场名册冲突')
    const states=actors.map(bodyState)
    const ranks=w.field.front.army?.ranks
    if(ranks){
      validateArmy(sc,w,sk,w.field.front)
      actors=actors.slice()
      for(const a of ranks)if(a.active&&!a.detail){
        members.add(a.pid)
        // Rank combat owns health, never swaps anyone's personal weapon.
        // Only a former detailed fighter carries medicine and stamina out.
        actors.push({id:a.pid,hp:a.hp,downedBy:a.downedBy})
        const state={hp:a.hp}
        if(a.body){
          const body=bodyState({...w.people[a.pid],...a.body,hp:a.hp})
          Object.assign(state,{stance:body.stance,medicine:body.medicine,stamina:body.stamina})
        }
        states.push(state)
      }
    }
    const woundedIds=actors.filter(a=>!a.hp).map(a=>a.id)
    const fallenIds=result.fallen
    if(!Array.isArray(fallenIds)||new Set(fallenIds).size!==fallenIds.length||
       fallenIds.some(pid=>!actors.some(a=>a.id===pid&&a.leader&&a.side<0&&!a.hp)||
         !sk.units.some(id=>sc.units[id].leader===pid)))throw Error('主将阵亡与亲战不符')
    if(result.outcome==='突围'){
      const camp=sc.sites[sk.site]?.headquarters,p=actors[0]
      if(!camp||!ranks||!p.hp||camp.unit!==personUnit(sc,w,p.id)||-p.y>camp.rear||
        Math.abs(p.x-camp.x)>camp.width/2||!changeStance(sc,w,p.id,'撤退').ok)
        throw Error('主将尚未脱离本阵')
    }
    const defense=w.field.front.army?.sides[1]
    if(defense?.breakoutAt!=null){
      const unit=defense.unit,leader=leaderOf(sc,w,unit),side=sc.units[unit].side
      const chief=ranks.find(a=>a.pid===leader)
      if(result.escaped){
        const post=sc.sites[sk.site].headquarters
        if(!chief?.hp||result.escaped.leader!==leader||chief.z>post.rear||Math.abs(chief.x-post.x)>post.width/2)
          throw Error('敌将尚未脱离本阵')
      }
      if(changeStance(sc,w,leader,'撤退',true).ok&&sk.stances[side]==='撤退')
        sk.breakaway={unit,side,round:sk.round}
    }
    // Campaign morale stayed frozen during personal control. Derive its
    // one debit from the same casualties, never debit the preview as well.
    if(ranks)for(const side of w.field.front.army.sides){
      const faction=sc.units[side.unit].side
      const present=activeSide(sc,w,sk,faction).length
      const losses=woundedIds.filter(pid=>personUnit(sc,w,pid)===side.unit).length
      const commander=leaderOf(sc,w,side.unit)
      const shock=casualtyShock(losses,present,Number(woundedIds.includes(commander)))
      side.morale=sk.morale[faction]=Math.max(0,(sk.morale[faction]??100)-shock)
    }
    commitWounds(w,sk,woundedIds,sc.units)
    actors.forEach((actor,i)=>Object.assign(w.people[actor.id],states[i]))
    const witnesses = battleWitnesses(sc,w,sk)
    for (const id of woundedIds) {
      pushEvent(w, 'wounded', id, personUnit(sc, w, id), witnesses,
        {skirmish:sk.id, site:sk.site, side:sc.people[id].side, personal:true})
    }
    for (const id of fallenIds) {
      if (!w.people[id]?.alive) continue
      w.people[id].alive = false
      const side = sc.people[id].side
      sk.morale ||= {}
      if(!ranks)sk.morale[side] = Math.max(0, (sk.morale[side] ?? 100) - casualtyShock(0,0,1))
      const loss=w.field.front.army?.loss
      const by=actors.find(a=>a.id===id).downedBy
      const present=loss?.victim===id?loss.witnesses:witnesses
      const event=pushEvent(w, 'fallen', id, personUnit(sc, w, id), present,
        {skirmish:sk.id, site:sk.site, side, personal:true, by, morale:sk.morale[side]})
      if(by&&members.has(by)&&sc.people[by].side!==side){
        // Record the actual final blow separately from the existing
        // victory award. The postwar council still decides any reward.
        w.people[by].deeds.push({id:'fallen:'+event,kind:'defeated_commander',
          target:id,skirmish:sk.id,site:sk.site,at:w.now,event})
      }
    }
    // Personal actors have already consumed this interval, including
    // survivors. A second camera switch must not expose them to a second roll.
    sk.physical=[...new Set([...(sk.physical||[]),...members])]
    if(w.field?.front?.army?.sides){
      sk.fieldCommands??={}
      for(const side of w.field.front.army.sides)sk.fieldCommands[side.unit]=clone(side)
      if(w.mode==='career'){
        // The personal field can conclude before the first strategic
        // exchange. A witnessed zero is distinct from a missing old roll.
        for(const {unit} of w.field.front.army.sides)
          for(const file of w.companies[unit])serviceFor(sk,unit,file.number)
        for(const actor of actors){
          const by=actor.downedBy
          if(actor.hp||!by||!members.has(by)||fallenIds.includes(actor.id)||
             sc.people[by].side===sc.people[actor.id].side)continue
          const unit=personUnit(sc,w,by)
          const file=w.companies[unit]?.find(c=>c.members.includes(by))
          if(file)serviceFor(sk,unit,file.number).downs++
        }
      }
      refreshCaptains(sc,w,sk,members)
      // The rescuers can identify the officer who took the flag here. Do not
      // stream later changes to a wounded player waiting for the report.
      const unit=personUnit(sc,w,w.control)
      const row=w.companies[unit]?.find(r=>r.leader===w.control||
        r.number===result.ledCompany&&r.members.includes(w.control))
      const file=sk.fieldCommands[unit]?.companies.find(c=>c.number===row?.number)
      if(woundedIds.includes(w.control)&&file?.leader&&members.has(file.leader))
        result={...result,relief:{label:companyName(file.number),leader:file.leader,name:flagBearer(file.leader)}}
    }
    sk.personal ||= {}
    const front=w.field.front
    const row=w.companies?.[personUnit(sc,w,w.control)]?.find(c=>c.members.includes(w.control))
    if(w.mode==='career'&&row&&row.leader!==w.control){
      // Resolve the fight once. Returning participants retain only their own
      // counters, blows and sightings, even if a different person stood down.
      for(const id of drivers){
        const downed=fallenIds.filter(pid=>actors.find(a=>a.id===pid)?.downedBy===id)
        const fallen=fallenIds.filter(pid=>downed.includes(pid)||knowsLoss(sk.id,id,pid))
        const record=id===w.control?clone(result):{
          start:result.start,at:result.at,title:result.title,outcome:woundedIds.includes(id)?'负伤':'归队',
          hits:0,parries:0,deflects:0,...front.byDriver?.[id]}
        const aids=front.army.interventions?.filter(e=>e.by===id)
        if(aids?.length){
          record.interventions=clone(aids)
          record.combatTicks=front.combatTick
        }
        record.downed=downed
        record.fallen=fallen
        if(result.escaped?.witnesses?.includes(id))record.escaped={leader:result.escaped.leader,witness:id}
        else delete record.escaped
        sk.personal[id]=record
      }
      result=sk.personal[w.control]
    }else sk.personal[w.control] = clone(result)
    sk.participated = [...new Set([...(sk.participated||[]),...drivers])]
    unlockField(skirmishId)
    return clone(result)
  }

  function runAgency() {
    for (const id of sc.standing || []) {
      const u = w.units[id], spec = sc.units[id]
      if (u.readyAt > w.now || u.path || u.routed || u.skirmish || u.order || u.received ||
          u.at !== spec.home || u.goal !== spec.goal || w.control === leaderOf(sc,w,id)) continue
      if (startMove(sc,map,w,true,id,spec.goal,null).ok)
        pushEvent(w,'march',id,spec.goal,unitMembers(sc,w,id),{standing:true})
    }
    w.agency ||= {}
    // Campaign commanders share the same stance policy as autonomous units,
    // including a relief officer. No new march objective is granted here.
    const agents=new Set(sc.autonomy||[])
    if(w.mode==='career'&&w.companies)for(const unit of Object.keys(w.companies)){
      if(w.units[unit]?.skirmish)agents.add(leaderOf(sc,w,unit))
    }
    for (const id of agents) {
      if (id === w.control || !w.people[id]?.alive || w.people[id].wounded) continue
      const memory = w.agency[id] ||= {next: 0, done: {}}
      memory.done ||= {}
      if (w.now < (memory.next || 0)) continue
      const decision = agentDecision({scenarioId: sc.id, personId: id, view: view(id), objective:objectives[id], alert:sc.alerts?.[id], memory})
      if (decision.plan) memory.plan={...decision.plan,atTime:w.now}
      memory.next = w.now + (decision?.wait ?? 60)
      if (!decision?.action) continue
      let result = null
      if (decision.action.kind === 'gate') result=gateAction(sc,w,id,decision.action.choice)
      else if (decision.action.kind === 'order') result = issueOrder(sc, map, w, true, id, decision.action)
      else if (decision.action.kind === 'stance') result=changeStance(sc,w,id,decision.action.stance,true)
      else if (decision.action.kind === 'report' && decision.action.to) {
        result = sendMail(sc, map, w, true, {from:id, to:decision.action.to, kind:'report',
          topic:decision.action.topic || '军情', claims:decision.action.claims ?? null,
          observedAt:decision.action.observedAt ?? w.now})
      } else if (decision.action.kind === 'letter' && decision.action.to) {
        result = sendMail(sc, map, w, true, {from:id, to:decision.action.to, kind:'letter',
          topic:decision.action.topic || '书信', claims:decision.action.claims ?? null,
          observedAt:decision.action.observedAt ?? w.now})
      }
      if (result?.error) {
        memory.lastError = result.error
        memory.next = w.now + 180
        continue
      }
      delete memory.lastError
      if (decision.rule) memory.done[decision.rule] = w.now
    }
  }

  return {advance, act, request: input => fieldLock ? {error:'请先结束亲战'} : request(sc, map, w, input), pause(reason, on) {
      if (reason==='decision' && !on && w.orders.some(o=>o.state==='pending')) return false
      if (!['manual', 'dialogue', 'decision'].includes(reason) || (reason === 'manual' && w.mode === 'career' && on)) return false
      if (on) w.pause[reason] = true
      else delete w.pause[reason]
      return true
    }, view, save, bindResident, bindCouncil, depart, column, marchSeat, memberName, musterReport, inquiryFor, detachmentReports, holdDetachment, frontReport, battleReport, companyRoll, payCompanies, disbandAtHome, shareHomecoming, acceptHeirloom:id=>takeHeirloom(id,w.control), petitionView, courtScene, receiveEnvoy, announceEnvoy, grantPetition, hearSettlement, get time() { return w.now }, get control() { return w.control }, get epoch() { return w.epoch },
    get paused() { return Object.keys(w.pause).length > 0 }, state() { return clone(w) },
    lockField, unlockField, syncField, switchField, commitPersonal, fieldAdvance}
}

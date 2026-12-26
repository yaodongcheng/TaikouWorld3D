import test from 'node:test'
import assert from 'node:assert/strict'
import {createSweep} from '@astra/engine/geometry'
import travel from '../src/web/world/travel.js'
import {world,swept} from '../src/web/sim/world.mjs'
import {day,validate,troops} from '../src/web/sim/scenario.mjs'
import {decide,history} from '../src/web/sim/plans.mjs'
import {remember} from '../src/web/sim/signals.mjs'

function grid(width=22,height=16){
  return travel.travelRoutes(new Uint8Array(width*height*243),new Uint8Array(width*height*75),
    [],new Uint8Array(width*height*81).fill(1),width,height)
}
// Deliberately synthetic: two isolated detachments meet at a postal station.
// No annual atlas, graphics, or hard-coded delivery minute.
const sites=Object.fromEntries(Object.entries({
  kiy:[1,1],town:[1,3],atsuta:[3,2],zen:[6,3],naka:[8,3],pass:[12,4],
  east:[14,4],kutsu:[16,4],north:[14,2],look:[10,3],oka:[20,10],
  maru:[3,12],washi:[5,12],odaka:[6,13],narumi:[10,9]
}).map(([k,[x,y]])=>[k,{x:x+.5,y:y+.5}]))
const map={sites,grid:grid(),hash:'synthetic-1'}
const state=g=>JSON.parse(g.save())
const events=(g,kind)=>g.view('all').events.filter(e=>e.kind===kind)
const restored=s=>world(map,{},JSON.stringify(s))
function post(){
  const s=state(world(map,{control:'ima'}))
  for(const u of Object.values(s.units))if(u.id!=='wing'){u.wake=null;u.done=true}
  s.scoutAt=null
  return restored(s)
}
test('one isolated recall: split roll, old task, handover, in-flight save, receipt, actual arrival',()=>{
  const g=post()
  g.advance(440)
  const before=state(g),size=before.units.ima.roll.length
  assert.ok(g.act('召回').ok)
  assert.equal(state(g).units.ima.roll.length,size-1)
  assert.ok(g.act('接管','oda').ok)
  g.advance(300)
  assert.equal(state(g).units.wing.path.goal,'north')
  assert.equal(g.view('oda').events.some(e=>e.kind==='签发'),false)
  const copy=world(map,{},g.save())
  for(const run of [g,copy])run.advance(15000)
  assert.deepEqual(state(copy),state(g))
  const s=state(g)
  assert.equal(s.orders[0].state,'完成')
  assert.equal(s.units.wing.at,'pass')
  assert.equal(s.units.ima.roll.length,size)
  assert.equal(events(g,'收到').filter(e=>e.detail.type==='军令').length,1)
  assert.ok(events(g,'收到').some(e=>e.detail.type==='回执'))
  assert.equal(events(g,'接触').length,0)
  assert.ok(events(g,'改道').find(e=>e.actor==='wing').time>740)
  assert.ok(s.units.wing.fatigue>0)
  g.advance(day-g.time)
  assert.equal(g.time,day)
})
test('out-of-order commands, retries, authority and refusal are independent',()=>{
  const g=post()
  g.advance(3500)
  g.act('召回','pass')
  const input=state(g).inputs[0]
  assert.ok(g.request(input).ok)
  assert.equal(state(g).orders.length,1)
  g.act('召回','north')
  const s=state(g),first=s.mail[0]
  first.path.start+=80;first.path.end+=80
  const loaded=restored(s)
  loaded.advance(4300)
  assert.equal(state(loaded).orders[0].state,'旧令')
  assert.equal(state(loaded).units.wing.received,2)
  assert.equal(loaded.act('接管','oda').ok,true)
  assert.ok(loaded.request({...input,id:'late',time:loaded.time}).error)
  assert.ok(loaded.act('召回').error)
  assert.equal(decide({order:1,battle:'b1',morale:100},true).selected,'拒令')
  assert.equal(decide({id:'ima',alert:1,refused:true,free:true},true).selected,'保留')
})
test('failed search never follows invisible recipient, stale claims cannot overwrite sightings',()=>{
  const g=post()
  g.act('召回')
  const s=state(g)
  Object.assign(s.units.wing,sites.oka,{wake:null,path:null})
  const lost=restored(s)
  lost.advance(11000)
  assert.equal(state(lost).orders[0].state,'未遇')
  assert.equal(state(lost).units.wing.received,0)
  const u={known:{}}
  remember(u,{id:'wing',seen:21,x:4},21,'目击')
  remember(u,{id:'wing',seen:12,x:3},22,'来报')
  assert.equal(u.known.wing.x,4)
})
test('delivery at contact changes knowledge before contact, then the engaged recipient refuses',()=>{
  const g=post()
  g.advance(3500)
  g.act('召回')
  const run=world(map,{},g.save())
  run.advance(5000,{stop:'收到'})
  const arrival=run.time
  g.advance(arrival-g.time-1)
  const s=state(g)
  // Synthetic collision on the last second of the runner's approach.
  const {x,y}=s.units.wing
  Object.assign(s.units.oda,{x:x+.212,y,at:null,path:{start:s.now,end:arrival,time:1,goal:'north',
    legs:[{x:x+.212,y,t:0},{x:x+.208,y,t:1}]}})
  const duel=restored(s)
  duel.advance(1)
  const at=duel.view('all').events.filter(e=>e.time===arrival).map(e=>e.kind)
  assert.ok(at.indexOf('收到')>=0&&at.indexOf('接触')>at.indexOf('收到'))
  assert.ok(at.indexOf('拒令')>at.indexOf('接触'))
  assert.equal(state(duel).orders[0].state,'拒令')
  assert.equal(state(duel).units.wing.at,'north')
})
test('projection is detached and reads do not wake AI or advance RNG',()=>{
  const g=post(),before=g.save()
  for(const id of ['all','oda','ima','wing','matsu']){
    const v=g.view(id)
    v.units[0].x=100
    v.events.pop()
    v.owners.narumi='oda'
  }
  assert.equal(g.save(),before)
  assert.equal(g.view('oda').units.some(v=>v.id==='ima'),false)
  const other=JSON.parse(before)
  other.units.oda.x+=1
  assert.deepEqual(restored(other).view('ima'),g.view('ima'))
  assert.equal(g.view('ima').owners.narumi,'ima')
})
test('mode, formal dialogue, independent pause owners and strategic/field conversion',()=>{
  const g=world(map,{mode:'career',control:'oda'})
  assert.equal(g.pause('manual',true),false)
  assert.ok(g.act('接管','ima').error)
  assert.ok(g.act('接管','ima',true).ok)
  const a=post()
  for(let i=0;i<10;i++)a.frame(1)
  a.play('field')
  for(let i=0;i<120;i++)a.frame(1)
  a.pause('manual',true);a.pause('dialogue',true)
  const b=world(map,{},a.save())
  for(let i=0;i<300;i++)a.frame(1)
  for(let i=0;i<5;i++)b.frame(1)
  assert.equal(a.save(),b.save())
  assert.ok(a.act('召回').error)
  assert.equal(a.advance(500,{inspect:true}).elapsed,0)
  a.pause('dialogue',false)
  assert.equal(a.frame(1),0)
  a.play('map');a.pause('manual',false)
  assert.equal(1200-a.time,480)
  assert.deepEqual(a.advance(500,{budget:200}),{elapsed:200,remaining:300})
})
test('plan budgets and command graph validation',()=>{
  const s=state(post())
  assert.equal(history(s,{oda:2400,ima:30,report:600}).latest,s.window-3900)
  assert.equal(history(s,{oda:1,ima:1,report:1},0).status,'预算耗尽')
  assert.equal(decide(s.units.oda,true,0).selected,'等待复查')
  assert.throws(()=>validate({...map,sites:{}}))
  const cycle=structuredClone(troops)
  cycle[0][5]='rear'
  assert.throws(()=>validate(map,cycle))
  assert.throws(()=>restored({...s,hash:'mismatch'}))
  s.units.oda.roll.push('ima')
  assert.throws(()=>restored(s))
})
test('ground policy shares Astra search, blocks water corners, height occlusion, swept crossing',()=>{
  const terrain=new Uint8Array(243),road=new Uint8Array(75),main=new Uint8Array(81)
  const from={x:.05,y:.05},to={x:.95,y:.95}
  terrain[5]=terrain[29]=85
  const survey=()=>travel.travelRoutes(terrain,road,[],main,1,1)
  assert.equal(survey().march(from,to).status,'unreachable')
  assert.equal(survey().march(from,{x:.15,y:.05}).status,'blocked')
  main[1]=1
  assert.equal(survey().march(from,to).status,'found')
  assert.equal(survey().march(from,to,{budget:1}).status,'budgetExceeded')
  assert.equal(survey().march(from,to,{closed:p=>p.x>.4&&p.x<.6}).status,'unreachable')
  terrain[40*3]=255
  assert.equal(survey().sight(from,to),false)
  assert.ok(swept(createSweep(),from,to,to,from,.03))
  assert.ok(!swept(createSweep(),from,to,{x:1,y:0},{x:1,y:0},.03))
})

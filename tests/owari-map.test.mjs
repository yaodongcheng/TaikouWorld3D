import {fixtureContact} from './fixture-contact.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import survey from './world-grid.cjs'
import {day,opening,links,route,minute} from '../src/web/sim/scenario.mjs'
import {world} from '../src/web/sim/world.mjs'
const {grid,roster}=survey
const map=opening(grid,roster,survey.hash)
const save=g=>JSON.parse(g.save())
const resume=data=>world(map,{},JSON.stringify(data))
const get=(s,kind,actor)=>s.events.find(e=>e.kind===kind&&e.actor===actor)
test('20 corridors, both directions, no automatic ferries, unchanged annual atlas',()=>{
  assert.equal(roster[81].owner,'织田家')
  for(const [from,to] of links)for(const [a,b] of [[from,to],[to,from]]){
    const p=map.sites[a],path=route(map,p,[b])
    assert.equal(path.status,'found')
    assert.ok(path.time>route(map,p,[b],true).time)
    let last=p
    for(const {x,y} of path.legs){
      for(const [i,j] of [[x,y],[x,last.y],[last.x,y]])assert.ok(grid.at(i,j)&&!grid.afloat(i,j))
      last={x,y}
    }
    assert.deepEqual(last,map.sites[b])
  }
  assert.equal(world(map).view('all').owners.narumi,'ima')
  assert.equal(roster[81].owner,'织田家')
})
function dayRun(options={},divert=false){
  const begin=performance.now()
  const g=world(map,options)
  if(divert){
    g.advance(day,{stop:'机会成立'})
    assert.equal(save(g).units.oda.at,'zen')
    assert.ok(g.act('接管','oda',true).ok)
    assert.ok(g.act('行军','town').ok)
    assert.ok(g.act('接管',null,true).ok)
  }
  g.advance(day-g.time)
  const s=save(g)
  assert.equal(s.now,day)
  assert.equal(get(s,'接触','matsu').target,'maru')
  assert.ok(s.battles.b1.round>1)
  const stats={msPerHour:((performance.now()-begin)/24).toFixed(2),queries:s.queries,
    size:Buffer.byteLength(g.save()),pending:s.mail.filter(m=>m.active).length,
    wake:s.events.filter(e=>e.kind==='决策').map(e=>e.actor+' '+e.detail.expanded),
    reports:s.events.filter(e=>e.kind==='收到').map(e=>minute(e.time)+' '+e.actor+' '+e.detail.type),
    first:s.events.filter(e=>e.kind==='接触').map(e=>minute(e.time)+' '+e.actor+' '+e.target),
    battles:Object.values(s.battles).map(b=>[b.id,b.round,b.losses,b.end,b.entries.map(e=>[e.id,e.ready,e.at])]),
    opportunity:s.opportunity.status,units:Object.values(s.units).filter(u=>!u.guard).map(u=>[u.id,u.at,u.battle,u.morale])}
  console.log(JSON.stringify({options,divert,...stats}))
  return s
}
function difference(a,b,kind){
  const select=s=>s.events.filter(e=>kind?e.kind===kind:!['决策','接管'].includes(e.kind))
    .map(({kind,actor,target,time,detail})=>JSON.stringify([kind,actor,target,time,detail]))
  const x=select(a),y=select(b)
  const i=x.findIndex((e,i)=>e!==y[i])
  return i<0?null:[x[i],y[i]].map(v=>v?.slice(0,115))
}
test('whole-day A/B/C/D, no history bias and causal first difference',()=>{
  const a=dayRun(),b=dayRun({delay:6000}),c=dayRun({scoutAt:13800}),d=dayRun({},true),free=dayRun({preference:false})
  for(const s of [b,c,d,free])console.log('first decision',difference(a,s,'决策'),'first fact',difference(a,s))
  assert.ok(get(b,'接触','oda').time>get(a,'接触','oda').time)
  assert.ok(get(c,'收到','ima').time<get(a,'收到','ima').time)
  assert.ok(get(c,'收到','wing').time<get(a,'收到','wing').time)
  assert.ok(get(a,'收到','wing').time>get(a,'接触','oda').time)
  assert.equal(d.opportunity.reason,'主力转向')
  assert.equal(get(d,'接触','oda'),undefined)
  assert.deepEqual(d.battles.b1,a.battles.b1)
  for(const s of [a,b,c,d,free]){
    for(const o of s.orders)assert.ok(o.sent<o.answer)
    for(const battle of Object.values(s.battles)){
      for(const [id,ids] of Object.entries(battle.first)){
        assert.ok(ids.length<=battle.width)
        assert.equal(battle.entries.find(e=>e.id===id).at,battle.start)
      }
      const prior=s.events.filter(e=>e.kind==='交锋'&&e.detail.battle===battle.id)
      for(const e of battle.entries)for(const round of prior.filter(v=>v.time<=e.at))
        assert.ok(!round.detail.hit.some(id=>e.roster.includes(id)))
    }
  }
})
test('same day at 1/2/4x, independent observations, active-battle and courier checkpoints',()=>{
  const base=world(map)
  base.advance(day)
  const reference=save(base)
  for(const speed of [1,2,4]){
    let g=world(map)
    g.speed(speed)
    for(let n=0;n<day/(60*speed);n++){
      g.frame(1)
      if(n%100===0){g.view('all');g.view('oda');g.view('wing')}
      if([3600,18000].includes(g.time)){
        const s=save(g)
        if(g.time===3600)assert.ok(s.battles.b1.next>g.time)
        else assert.ok(s.mail.some(m=>m.active&&m.type==='军令'))
        g=resume(s)
      }
    }
    g.speed(1)
    assert.deepEqual(save(g),reference)
  }
})
test('player can keep the original deployment and AI cannot reverse it on handover',()=>{
  const g=world(map)
  g.advance(17500)
  g.act('接管','ima',true)
  assert.ok(g.act('保留').ok)
  assert.ok(g.act('接管',null,true).ok)
  g.advance(day-g.time)
  assert.equal(save(g).orders.length,0)
})

function atZen(){
  const g=world(map)
  g.advance(day,{stop:'机会成立'})
  assert.equal(save(g).units.oda.at,'zen')
  assert.ok(g.act('接管','oda').ok)
  return g
}
function next(g,seconds=day){
  g.pause('decision',false)
  g.advance(Math.min(day-g.time,seconds))
}
test('headquarters and field commissions change separately, whole formations return to their own posts',()=>{
  let g=atZen()
  const issue=(a,unit,into)=>g.act(a,{unit,goal:'zen',into})
  const before=g.save()
  assert.ok(issue('组建','wing').error)
  assert.ok(issue('解散','rear').error)
  assert.ok(issue('分兵','oda').error)
  assert.equal(g.save(),before)
  assert.ok(issue('组建','zen').ok)
  assert.ok(issue('组建','naka').ok)
  assert.ok(issue('合军','naka','corps-1').ok)
  const sealed=save(g)
  assert.deepEqual(sealed.corps['corps-1'].members,['zen','naka'])
  assert.equal(sealed.units.naka.post.id,null)
  assert.equal(g.view().houses.length,1)
  const local=()=>g.view().houses[0].roster.find(r=>r.id==='naka')
  assert.equal(local().post,undefined)
  assert.equal(local().order.answer,'待回执')
  const invalid=save(g)
  invalid.houses.oda.reserve.push('zen')
  assert.throws(()=>resume(invalid),/重复/)
  g=resume(sealed)
  while(g.time<sealed.now+2600)next(g,300)
  assert.equal(save(g).units.naka.post.captain,'zen')
  assert.equal(local().order.answer,'受令')
  assert.equal(save(g).orders[1].state,'旧令')
  assert.ok(issue('解散','zen').ok)
  assert.equal(save(g).corps['corps-1'],undefined)
  assert.equal(save(g).units.naka.post.captain,'zen')
  const end=g.time+3000
  while(g.time<end)next(g,300)
  const s=save(g)
  for(const id of ['zen','naka']){
    assert.equal(s.units[id].post.id,null)
    assert.equal(s.units[id].post.captain,'oda')
    assert.equal(s.units[id].at,id)
  }
  assert.ok(issue('征调','zen').ok)
  assert.ok(issue('分兵','zen').ok)
  assert.ok(issue('合军','zen','oda-main').ok)
  assert.deepEqual(save(g).corps['oda-main'].members,['oda','rear','zen'])
})
test('vanguard can arrive first, player can relieve it, fight, withdraw and finish the day',()=>{
  const g=atZen()
  assert.ok(g.act('组建',{unit:'zen',goal:'pass'}).ok)
  assert.ok(g.act('先行').ok)
  const me=game=>game.view().units.find(u=>u.id==='oda')
  while(!me(g).front&&g.time<22000)next(g)
  const f=me(g).front
  assert.equal(f.active,0)
  assert.deepEqual(f.allies,['zen'])
  assert.ok(g.act('强攻').error)
  assert.ok(g.act('轮替').ok)
  next(g)
  assert.equal(me(g).front.active,f.width)
  const hold=resume(save(g)),attack=resume(save(g))
  for(const [branch,action] of [[hold,'坚守'],[attack,'强攻'],[g,'撤退']]){
    assert.ok(branch.act(action).ok)
    const until=me(branch).front.next
    while(branch.time<until)next(branch,until-branch.time)
  }
  assert.ok(me(attack).fatigue>me(hold).fatigue)
  assert.ok(me(g).routed)
  assert.ok(g.act('行军','pass').error)
  while(g.time<day)next(g)
  assert.equal(me(g).at,'kiy')
  assert.deepEqual(save(resume(save(g))),save(g))
})

test('one leader keeps stance, supplies and wounds across camp, deployment and save',()=>{
  const g=atZen()
  g.play('field')
  const actor=g.campActor()
  Object.assign(actor,{stance:4000,hp:6,stamina:64,medicine:1})
  assert.throws(()=>g.stow({...actor,id:'ima'}))
  g.stow(actor)
  g.play('map')
  const saved=save(g)
  const corrupt=structuredClone(saved)
  const invalid=structuredClone(saved)
  invalid.people['oda-1'].personal={...invalid.people.oda.personal,hp:0}
  assert.throws(()=>resume(invalid),/亲战状态/)
  corrupt.people.oda.personal.medicine=99
  assert.throws(()=>resume(corrupt),/亲战状态/)
  const resumed=resume(saved)
  resumed.act('先行');next(resumed)
  const initial=resumed.enterFront().actors[0]
  assert.deepEqual([initial.stance,initial.hp,initial.stamina,initial.medicine],[4000,6,64,1])
  const result=resumed.fight({leave:true,use:true},fixtureContact)
  assert.equal(result.result.outcome,'收队')
  assert.equal(resume(save(resumed)).campActor().medicine,0)
  assert.equal(resume(save(resumed)).campActor().hp,8)
})
test('personal combat keeps the active front, elapsed seconds, specific wounds and one settlement across reload',()=>{
  const before=atZen()
  before.act('先行')
  next(before)
  const snapshot=save(before)
  const b=snapshot.units.oda.battle
  assert.ok(b)
  for(const stand of [true,false]){
    const g=resume(snapshot)
    const initial=g.enterFront()
    assert.equal(initial.battle,b)
    assert.equal(initial.actors[0].id,'oda')
    assert.equal(new Set(initial.actors.map(a=>a.id)).size,6)
    for(const a of initial.actors.slice(1))assert.ok(Object.values(snapshot.battles[b].front).flat().includes(a.id))
    assert.equal(g.advance(600).elapsed,0)
    assert.ok(g.act('接管','ima').error)
    assert.throws(()=>g.save(),/亲战/)
    let frame,tick=0
    while(!frame?.result&&tick<3400){
      frame=g.fight(stand?{}:{y:tick<55?1:0,attack:tick>=55},fixtureContact)
      tick++
    }
    assert.equal(g.time-snapshot.now,Math.floor(tick/60))
    assert.equal(frame.outcome,stand?'负伤':'击退')
    assert.equal(g.enterFront(),null)
    const s=save(g)
    const injured=frame.actors.filter(a=>!a.hp)
    for(const a of injured){
      assert.equal(s.people[a.id].wound,b)
      assert.ok(!Object.values(s.battles[b].front).flat().includes(a.id))
    }
    const restored=resume(s)
    assert.equal(restored.enterFront(),null)
    next(restored)
    assert.equal(save(restored).events.filter(e=>e.kind==='亲战').length,1)
  }
})

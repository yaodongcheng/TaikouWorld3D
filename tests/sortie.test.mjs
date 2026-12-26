import test from 'node:test'
import assert from 'node:assert/strict'
import {createFixedClock} from '@astra/engine/simulation'
import {createBattle,step,visible,can,evaluate,blocked} from '../src/web/sortie/rules.mjs'
import d from '../src/web/sortie/kiyosu.json' with {type:'json'}

function play(role,input){
  const w=createBattle(d,role)
  for(let i=0;i<60*d.limit&&!w.result;i++)step(w,1/60,input(w))
  assert.ok(w.result)
  return w
}

test('one deployment, one controlled person and explicit rights',()=>{
  const ref=createBattle(d,'runner')
  for(const role in d.roles){
    const w=createBattle(d,role)
    assert.deepEqual(w.units,ref.units)
    assert.equal(w.player,w.people[role])
    assert.equal(can(w,w.player,'gate'),role==='warden')
    assert.equal(can(w,w.player,'muster'),role==='lord')
  }
})

test('closed gate occludes and blocks both directions, moat is impassable off bridge',()=>{
  const w=createBattle(d,'warden'),a={x:0,y:13,hp:1},b={x:0,y:17,hp:1}
  assert.equal(visible(w,a,b),false)
  assert.equal(visible(w,b,a),false)
  assert.ok(blocked(0,15,false))
  assert.ok(blocked(4,10,true))
  step(w,1/60,{use:true})
  assert.equal(visible(w,a,b),true)
  assert.equal(blocked(0,15,w.gate),false)
  assert.ok(!w.journal[0].witnesses.includes('runner'))
})

test('courier can run from the town to the lord without dialogue or kills',()=>{
  const w=play('runner',()=>({run:true,y:1}))
  assert.equal(w.result.code,'delivered')
  assert.equal(w.result.site,81)
  assert.equal(w.result.achieved,true)
  assert.ok(w.player.y>=15)
})

test('delayed and immediate orders produce distinct battle outcomes',()=>{
  const a=play('lord',()=>({use:true})),b=play('lord',()=>({}))
  assert.equal(a.result.code,'delivered')
  assert.equal(b.result.code,'stolen')
  assert.ok(!b.flags.deploy)
  assert.equal(a.journal.filter(x=>x.text==='近卫奉命接应').length,1)
})

test('warden needs a real sortie, not just a key press',()=>{
  const w=play('warden',w=>({use:true,run:true,y:w.t<3.6?-1:0,attack:true}))
  assert.equal(w.result.achieved,true)
  assert.equal(play('warden',()=>({use:true})).result.achieved,false)
})

test('enemy must recover the unique report and withdraw alive',()=>{
  const w=play('hunter',w=>({x:w.t<.72?-1:0,y:w.owner==='hunter'?-1:0,attack:true,run:true}))
  assert.equal(w.result.code,'stolen')
  assert.equal(w.result.achieved,true)
  assert.equal(w.owner,'hunter')
  assert.equal(w.dropped,null)
  assert.ok(w.journal.some(j=>j.text==='军报落地'))
  assert.equal(w.result.site,206)
  assert.equal(w.result.ready,false)
})

test('expiry and incapacitation settle once, cannot be overwritten by cues',()=>{
  for(const end of ['late','broken']){
    const w=createBattle(d,'runner')
    if(end==='late')w.t=d.limit
    else w.people.lord.hp=0
    evaluate(w)
    const copy=structuredClone(w.result),count=w.journal.length
    w.owner='lord';step(w,1/60,{use:true});evaluate(w)
    assert.deepEqual(w.result,copy)
    assert.equal(w.result.code,end)
    assert.equal(w.journal.length,count)
  }
})

test('same command per tick gives same result with 30 or 60 rendered frames per second',()=>{
  function replay(fps){
    const clock=createFixedClock({hz:60}),w=createBattle(d,'runner')
    for(let n=0;n<fps*20;n++)clock.advance(1/fps,1,dt=>step(w,dt,{run:true,y:1}))
    return [w.result,w.journal]
  }
  assert.deepEqual(replay(30),replay(60))
})
test('same delivery, different duty and witnesses on either side of a closed gate',()=>{
  for(const [role,achieved] of [['runner',true],['warden',false],['lord',false],['hunter',false]]){
    const w=createBattle(d,role)
    Object.assign(w.people.runner,{x:0,y:24})
    Object.assign(w.people.hunter,{x:0,y:13})
    evaluate(w)
    assert.equal(w.result.code,'delivered')
    assert.equal(w.result.achieved,achieved)
    const observed=w.journal.at(-1).witnesses
    assert.ok(observed.includes('runner')&&!observed.includes('hunter'))
  }
})

test('delivery beats deadline on the exact tick, no transfer through a wall',()=>{
  const w=createBattle(d,'runner')
  Object.assign(w.people.runner,{x:0,y:14})
  Object.assign(w.people.lord,{x:0,y:16})
  evaluate(w)
  assert.equal(w.result,null)
  w.gate=true;w.t=d.limit;evaluate(w)
  assert.equal(w.result.code,'delivered')
  const bad=structuredClone(d)
  bad.goals.rally.requires=['invisibleOrder']
  assert.throws(()=>createBattle(bad,'lord'),/无效职责/)
})

test('invalid rule references and duplicate people are rejected',()=>{
  const bad=structuredClone(d)
  bad.rules[0].if='unknown'
  assert.throws(()=>createBattle(bad,'runner'))
  const dup=structuredClone(d)
  dup.actors.push(dup.actors[0])
  assert.throws(()=>createBattle(dup,'runner'))
})

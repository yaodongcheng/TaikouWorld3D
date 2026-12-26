import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSlots} from '@astra/engine/motion'
import {chooseThreat,formationStep} from '../src/ai/army.mjs'
import {eliteDecision} from '../src/ai/elite.mjs'
import {fightLane,orderVolley,advanceReserve,escortGuard} from '../src/ai/assault.mjs'
import {coordinateAttackers} from '../src/ai/training.mjs'
import {defenseMemory,readWindup} from '../src/ai/tactics.mjs'

test('training profiles share perception, not tactics or actor memory',()=>{
  const basic=defenseMemory(0),master=defenseMemory(2)
  const seen={action:{attack:true,heavy:true,on:22,frame:10}}
  for(const a of [basic,master]){
    a.stamina=100
    assert.equal(readWindup(a,seen,1.5,10,false),undefined)
    assert.equal(a.reads,0)
  }
  assert.equal(readWindup(master,seen,1.5,11,true),'sidestep')
  assert.equal(readWindup(basic,seen,1.5,11,true),undefined)
  assert.equal(basic.evadeAt,0)
  assert.equal(readWindup(master,seen,1.5,12,true),undefined)
})

test('group pressure keeps two attack slots and assigns distinct roles independently of scene',()=>{
  const p={hp:1,x:0,z:0,stamina:10}
  const foes=Array.from({length:5},(_,i)=>({id:i,slot:i,x:0,z:1+i*.1,yaw:0,delay:0,
    status:{allows:()=>true}}))
  const picked=[]
  coordinateAttackers(foes,p,[...foes].reverse(),{attackers:createSlots(2),age:120,dt:1/60,
    line:()=>true,actionStep:()=>false,start:a=>picked.push(a.id),emit:()=>{}})
  assert.deepEqual(picked,[0,1])
  assert.deepEqual(foes.map(a=>a.role),['lead','flank','flank','reserve','reserve'])
})

test('elite awareness is delayed and cannot borrow the next opponent command',()=>{
  const a={think:0,side:1,free:true,ki:80}
  const actions=[]
  function step(time,attack){
    a.think=0
    return eliteDecision(a,{attack,active:false,ki:100},1.6,2,1/120,time,{},
      (_,cmd)=>actions.push(cmd),()=>.5)
  }
  step(0,false)
  step(.02,true)
  assert.equal(a.ai,'拉开')
  assert.ok(step(.22,true).guard)
  assert.equal(a.ai,'架刀')
  a.ki=10
  step(.25,true)
  assert.equal(a.ai,'退步调息')
  assert.deepEqual(actions,[])
})

test('field and siege run the same soldier planner against supplied actors and gate',()=>{
  for(const [role,action] of ['cut','stab','bow','stab','volley'].entries()){
    const a={id:1,hp:1,x:0,z:2,team:0,role,cool:0}
    const b={id:2,hp:1,x:0,z:1,team:1}
    const orders=[],record=(actor,target,key)=>orders.push([actor.id,target.id,key])
    const ports={locked:()=>false,commit:record,engage:record}
    const run=formationStep({mode:1,roster:[a,b],tick:5,time:6,champion:{hp:0}},ports)
    run(a,1/30)
    assert.deepEqual(orders,[[1,2,action]])
    if(role>1)continue
    const gateTarget={id:'gate',gate:true},lane={...a,route:'gate'}
    formationStep({mode:2,roster:[lane,b],gateTarget,gateHP:1000,time:7},ports)(lane,1/30)
    assert.deepEqual(orders[1],[1,'gate',action])
    assert.equal(a.target,b)
  }
})
test('a committed challenger keeps the slot even when another soldier gets closer',()=>{
  const a={hp:1,x:0,z:2,team:1,role:1},b={...a,z:1}
  const ports={locked:p=>p===a,free:()=>true,canReach:()=>true}
  assert.equal(chooseThreat([a,b],{x:0,z:0},a,true,true,ports),a)
  assert.equal(chooseThreat([a,b],{x:0,z:0},null,true,true,ports),b)
  assert.equal(chooseThreat([a,b],{x:0,z:0},null,false,true,ports),null)
})
test('relief, reserve timing, guard intent and volley order require no renderer or clock globals',()=>{
  const replacement={hp:1,team:0,until:20}
  const lane={blue:{hp:0,since:0},red:{hp:1,until:20},secondBlue:replacement}
  let count=0
  const ports={windup(){},relieve(){count++}}
  fightLane(lane,1/30,1,ports)
  assert.equal(count,0)
  fightLane(lane,1/30,2,ports)
  fightLane(lane,1/30,3,ports)
  assert.equal(count,1)
  assert.equal(lane.blue,replacement)
  assert.equal(advanceReserve({z:4,stop:0},false),false)
  assert.equal(escortGuard('swing',.56,0),'guard')
  const guards=[{hp:1,until:0},{hp:1,until:10}]
  assert.equal(orderVolley(guards,[{hp:0},replacement],0,4,()=>.2),1)
  assert.equal(guards[0].target,replacement)
  assert.equal(guards[0].volley,4.2)
  assert.equal(guards[1].target,undefined)
})

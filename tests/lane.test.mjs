import test from 'node:test'
import assert from 'node:assert/strict'
import d from '../src/web/sortie/kiyosu.json' with {type:'json'}

globalThis.location={search:'?layout=lane'}
const rules=await import('../src/web/sortie/rules.mjs')
const {plans,houses,layoutRef,fitParts}=await import('../src/web/towns/plan.mjs')
delete globalThis.location
const {createBattle,step,blocked,visible,saveBattle,loadBattle,gatePortal,walkStep}=rules

test('second layout changes the path and the sightline, moves the whole gate',()=>{
  const w=createBattle(d,'warden'),p={x:0,y:14,hp:1},q={x:0,y:17,hp:1}
  assert.equal(houses,plans.lane)
  assert.equal(layoutRef.gate,16)
  assert.equal(w.at.gate.y,16)
  assert.equal(w.player.y,17)
  assert.ok(!blocked(0,15,false))
  assert.ok(blocked(0,16,false))
  assert.ok(!visible(w,p,q))
  assert.ok(!visible(w,q,p))
  assert.ok(!gatePortal.beyond(0,15.5))
  step(w,1/60,{use:true})
  assert.ok(visible(w,p,q))
  assert.ok(!blocked(0,16,w.gate))
  assert.ok(blocked(0,-5,true))
  assert.ok(!visible(w,{x:0,y:-9,hp:1},{x:0,y:1}))
})
test('walk through the workshop and alley then reach the moved gate by the bridge',()=>{
  const p={x:0,y:-23}
  for(const [x,y] of [[0,-14.81],[12.93,-14.81],[12.93,-5.02],[4.12,-5.02],[4.12,1],[0,1],[0,18]]){
    for(let k=0;k<500&&Math.hypot(x-p.x,y-p.y)>.025;k++){
      const cap=n=>Math.max(-.05,Math.min(.05,n))
      walkStep(p,cap(x-p.x),cap(y-p.y))
    }
    assert.ok(Math.hypot(x-p.x,y-p.y)<.03,JSON.stringify(p))
  }
})
test('shop bay and eave are interchangeable, noren and exits keep their locations',()=>{
  const shop=houses.find(h=>h.id==='indigo')
  const swapped=fitParts(shop,{panel1:'lattice',lower:'shingle'})
  for(const id of ['panel1','lower']){
    assert.notEqual(swapped[id].ref,shop.parts[id].ref)
    assert.deepEqual(swapped[id].foot,shop.parts[id].foot)
    assert.equal(swapped[id].id,shop.parts[id].id)
  }
  assert.deepEqual(swapped.cloth,shop.parts.cloth)
  assert.throws(()=>fitParts(shop,{cloth:'slats'}),/Part indigo/)
  assert.throws(()=>fitParts(shop,{bad:'banner'}),/Missing socket/)
})
test('save validates layout, event, spawn and door state',()=>{
  const w=createBattle(d,'warden')
  step(w,1/60,{use:true})
  const data=JSON.parse(saveBattle(w))
  data.layout.hash='old'
  assert.throws(()=>loadBattle(d,JSON.stringify(data)),/布局/)
  const bad=structuredClone(d)
  bad.spawns.runner=['gate',0,0]
  assert.throws(()=>createBattle(bad,'runner'),/出生点/)
})
const controls={
  runner:w=>({run:true,x:w.player.y<-2?(w.player.x<4?1:0):w.player.x>.2?-1:0,y:1}),
  hunter:w=>({x:w.t<.23||w.owner==='hunter'&&w.player.x>.5?-1:0,y:w.owner==='hunter'?-1:0,attack:true,run:true}),
  warden:w=>({use:true,run:true,x:w.player.y<6&&w.player.x<4?1:0,y:w.player.y>-8?-1:0,attack:true}),
  lord:()=>({use:true})
}
for(const [role,drive] of Object.entries(controls))test('lane full battle, replay after load: '+role,()=>{
  let w=createBattle(d,role),copy
  for(let i=0;i<60*d.limit&&!w.result;i++){
    step(w,1/60,drive(w))
    if(copy)step(copy,1/60,drive(copy))
    if(i===130)copy=loadBattle(d,saveBattle(w))
  }
  assert.equal(w.result?.code,role==='hunter'?'stolen':'delivered')
  assert.ok(w.result.achieved)
  assert.deepEqual(copy.result,w.result)
  assert.deepEqual(copy.journal,w.journal)
  assert.equal(copy.gate,w.gate)
  const snapshot=saveBattle(w)
  step(w,1/60,{use:true})
  assert.equal(saveBattle(w),snapshot)
})

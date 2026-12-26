import test from 'node:test'
import assert from 'node:assert/strict'
import {parcel,assemble,localBox,plans,inside,styles,floorHeight} from '../src/web/towns/plan.mjs'
import {blocked,walkStep,visible,createBattle,step} from '../src/web/sortie/rules.mjs'
import battle from '../src/web/sortie/kiyosu.json' with {type:'json'}

test('same kit builds two different street plans without copying the layout',()=>{
  const frontages=lots=>new Set(lots.map(l=>l.type))
  assert.deepEqual(frontages(plans.kiyosu),new Set(Object.keys(styles)))
  assert.deepEqual(frontages(plans.valley),frontages(plans.kiyosu))
  assert.ok(plans.valley.some(l=>l.c===1)&&plans.valley.some(l=>l.c===-1))
  assert.ok(!plans.kiyosu.some(l=>inside(l,0,-2)))
  assert.ok(plans.valley.some(l=>inside(l,0,-2)))
})
test('authoring validation catches missing styles, overlaps and blocked entries',()=>{
  const a=['a','dyer',0,0,'S',4,6]
  for(const bad of [['a','stone',0,0,'S',4,6],['q','store',0,0,'Y',3,6],['q','store',0,0,'N',2,6]])
    assert.throws(()=>parcel(bad),/参数/)
  assert.throws(()=>assemble([a,a]),/重复/)
  assert.throws(()=>assemble([a,['b','inn',3,0,'N',3,5]]),/相交/)
  assert.throws(()=>assemble([a,['b','inn',0,-6.1,'N',3,6]]),/入口/)
})
test('all passages fit a person along their whole length, including fixtures and thresholds',()=>{
  for(const lots of Object.values(plans)){
    const solids=lots.flatMap(l=>l.walls.concat(l.fittings.map(f=>f.foot)))
    for(const lot of lots.filter(l=>l.passage)){
      for(let t=-lot.depth/2-1;t<=lot.depth/2+1;t+=.1){
        const a=localBox(lot,lot.offset,t,0,0)
        assert.ok(!solids.some(b=>inside(b,a.x,a.y,.49)),lot.id)
      }
    }
  }
})
test('the real walking collision and sight check agree along the indigo shop passage',()=>{
  const w=createBattle(battle,'runner')
  const [street,lane]=plans.kiyosu.find(l=>l.id==='indigo').entries
  const p={...street,hp:1}
  assert.ok(visible(w,p,lane))
  for(let i=0;i<70;i++)walkStep(p,.1,0)
  assert.ok(p.x>=lane.x)
  assert.ok(blocked(7.8,p.y-2,true))
  assert.ok(!visible(w,{...street,y:street.y-2,hp:1},{...lane,y:lane.y-2}))
  for(let i=0;i<70;i++)walkStep(p,-.1,0)
  assert.ok(Math.abs(p.x-street.x)<1e-6)
})
test('the clear path over the bridge depends on the gate, including in walking mode',()=>{
  const p={x:0,y:-23}
  for(let i=0;i<495;i++)walkStep(p,0,.1)
  assert.ok(p.y>26)
  assert.ok(blocked(0,15,false))
  assert.ok(!blocked(0,15,true))
})

test('steps, gallery, hall and rear wall share the correct elevation and collision',()=>{
  const p={x:0,y:26}
  let high=0
  for(let i=0;i<120;i++){
    walkStep(p,0,.1)
    const level=floorHeight(p.x,p.y)
    assert.ok(level>=high&&level-high<=.146)
    high=level
  }
  assert.equal(high,.87)
  assert.ok(p.y>34&&p.y<35)
  assert.ok(blocked(2,28.8,true))
  assert.equal(floorHeight(2,28),0)
  assert.equal(floorHeight(0,10),.12)
  for(let i=0;i<100;i++)walkStep(p,0,-.1)
  assert.equal(floorHeight(p.x,p.y),0)
})
test('a messenger can follow a lord behind the screens at the north end of the hall',()=>{
  const w=createBattle(battle,'lord')
  w.gate=true
  Object.assign(w.people.runner,{x:4,y:23})
  Object.assign(w.people.lord,{x:4,y:34.6})
  w.units=[w.people.runner,w.people.lord]
  assert.equal(visible(w,w.people.runner,w.people.lord),false)
  for(let i=0;i<600&&!w.result;i++)step(w,1/60)
  assert.equal(w.result?.code,'delivered')
})

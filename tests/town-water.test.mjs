import test from 'node:test'
import assert from 'node:assert/strict'
import {landscape,moat,moatBarriers} from '../src/web/towns/ground.mjs'
import {land,plans,floorHeight} from '../src/web/towns/plan.mjs'
import {blocked,visible,walkStep,createBattle,step} from '../src/web/sortie/rules.mjs'
import d from '../src/web/sortie/kiyosu.json' with {type:'json'}

const valley=landscape(true)
test('corners and thresholds of each parcel sit on the correct terrace',()=>{
  for(const [town,surface] of [['kiyosu',land],['valley',valley]]){
    for(const p of plans[town]){
      const level=surface.groundAt(p.x,p.y)
      for(const s of [-1,1])for(const t of [-1,1]){
        const h=surface.groundAt(p.x+s*p.w/2,p.y+t*p.d/2)
        assert.ok(Math.abs(h-level)<.001,p.id+' foundation gap '+(h-level))
      }
      for(const entry of p.entries)assert.ok(Math.abs(surface.groundAt(entry.x,entry.y)-level)<.02,p.id)
    }
  }
  assert.ok(valley.surfaceAt(-1,23)-valley.surfaceAt(0,-23)>2)
})
test('a different route around the valley crossroads climbs terraces without a step discontinuity',()=>{
  const pts=[[0,-23],[0,-10.5],[3.55,-10.5],[3.55,5.6],[6.45,5.6],[6.45,16],[-1,16],[-1,19]]
  let h=0
  for(let i=1;i<pts.length;i++){
    const [u,v]=pts[i-1],[x,y]=pts[i]
    const n=Math.ceil(Math.hypot(x-u,y-v)/.09)
    for(let j=0;j<=n;j++){
      const next=valley.surfaceAt(u+(x-u)*j/n,v+(y-v)*j/n)
      assert.ok(Math.abs(next-h)<.048)
      h=next
    }
  }
})
test('there is a bed below the deck and no dry crossing beyond the handrails',()=>{
  assert.equal(moatBarriers().filter(b=>b.low).length,2)
  for(let x=-17;x<=17;x+=.1){
    assert.ok(land.groundAt(x,10)<moat.level-.6)
    if(Math.abs(x)>moat.railX-moat.postHalf-.39)assert.ok(blocked(x,10,true))
    else{
      assert.ok(!blocked(x,10,true))
      assert.equal(floorHeight(x,10),moat.deckTop)
    }
  }
  for(const x of [-1.6,0,1.6]){
    const a={x,y:5.8}
    let h=0
    for(let j=0;j<125;j++){
      walkStep(a,0,.1)
      const next=floorHeight(x,a.y)
      assert.ok(Math.abs(h-next)<=.121)
      h=next
    }
    assert.ok(a.y>18)
  }
})
test('low rail stops feet but lets a guard see across the moat, closed door still hides the courtyard',()=>{
  const w=createBattle(d,'runner'),a={x:-4.31,y:5.71,hp:1},b={x:1,y:10,hp:1}
  assert.equal(visible(w,a,b),true)
  assert.equal(visible(w,b,{x:0,y:19}),false)
  for(let j=0;j<70;j++)walkStep(a,0,.1)
  assert.ok(a.y<6.5)
  for(let j=0;j<70;j++)walkStep(b,.1,0)
  assert.ok(b.x<=moat.railX-moat.postHalf-.39)
})
test('AI courier reaches the bridge from the bank and cannot take a shortcut through the ditch',()=>{
  const w=createBattle(d,'lord')
  w.gate=true
  Object.assign(w.people.runner,{x:4.5,y:6.22})
  w.units=[w.people.runner,w.people.lord]
  let deck=false
  for(let i=0;i<600&&!w.result;i++){
    step(w,1/60)
    const {x,y}=w.people.runner
    if(y>7&&y<13){
      assert.ok(Math.abs(x)<moat.railX-.39)
      assert.equal(floorHeight(x,y),moat.deckTop)
      deck=true
    }
  }
  assert.ok(deck)
  assert.equal(w.result?.code,'delivered')
})

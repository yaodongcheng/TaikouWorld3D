const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const settlementGrowth=require('../src/web/world/growth.js')
const places=require('../assets/world/world.json').places
const atlas=require('../assets/world/settlements-1560.json')
const source=readFileSync(require.resolve('../src/web/career/road-ink.js'),'utf8')
const plates=runInNewContext(source+'\ncareerRoadInk()', {settlementGrowth,careerMarks:{}})

test('Campaign name boards use the same growth tiers as all 274 settlements',()=>{
 assert.equal(atlas.length,274)
 for(const original of atlas){
  const site={...original,type:places[original.id-1][2]}
  const {tier,next}=settlementGrowth.resolve(site)
  assert.equal(plates.tier(site),tier,site.name)
  if(next){
   site.pending=next
   assert.equal(plates.tier(site),tier)
   site.size=next
   assert.equal(plates.tier(site),tier+1)
   site.size=original.size
   assert.equal(plates.tier(site),tier)
  }
 }
})

test('At the same zoom each expansion increases board height without losing small text',()=>{
 for(const base of [14,16,18,20,34]){
  let height=0
  for(const tier of [1,2,3,4]){
   const px=plates.letterSize(base,tier)
   const [w,h]=plates.measure(4*px,px,tier)
   assert.ok(px>=14)
   assert.ok(h>height)
   assert.ok(w>=4*px+1.5*h)
   height=h
  }
 }
})

test('Hover, expansion and crest changes cannot reuse a stale cached name sprite',()=>{
 const script=readFileSync(require.resolve('../src/web/world/standards.js'),'utf8')
 const ctx={scale(){},translate(){}}
 const get=runInNewContext(script+'\nnameSprite',{
  mapHud:{paper:{caption(){}}},
  document:{createElement:()=>({getContext:()=>ctx})}
 })
 const s={id:206,name:'清洲町',type:3,size:7,emblem:{mark:'shop'}}
 const render=(active=false)=>get(s,'16px KaiTi',96,25,28,false,active,1)
 const small=render()
 assert.equal(render(),small)
 assert.notEqual(render(true),small)
 s.size=8
 const medium=render()
 assert.notEqual(medium,small)
 s.emblem.mark='flower'
 assert.notEqual(render(),medium)
})

const test=require('node:test')
const assert=require('node:assert/strict')
const {resolve,preview}=require('../src/web/world/growth.js')
const world=require('../assets/world/world.json')
test('all domestic sites use one of four gameplay families',()=>{
  const counts={}
  for(const [id,,type] of world.places){
    if(id>=243 && id<=246)continue
    const {family}=resolve({type,size:7})
    counts[family]=(counts[family]??0)+1
  }
  assert.deepEqual(counts,{'城':180,'町':62,'忍者里':12,'海贼砦':16})
})
test('every size has a stable stage and the next expansion retains the core',()=>{
  for(let type=0;type<6;type++){
    const max=type<4?30:22
    for(let size=1;size<=max;size++){
      const site=Object.freeze({type,size})
      const now=resolve(site)
      assert.equal(now.tier,1+(size>=8)+(size>=15)+(size>=23))
      assert.equal(now.limit,max)
      assert.ok(size>=now.first&&size<=now.last)
      if(size===max){
        assert.throws(()=>preview(site,size+1),RangeError)
        continue
      }
      const {current,target,extra}=preview(site,size+1)
      assert.deepEqual(current,now)
      assert.deepEqual(target.stages.slice(0,current.tier),current.stages)
      assert.equal(target.tier>current.tier,[7,14,22].includes(size))
      assert.equal(extra.length,1)
      assert.deepEqual(resolve(JSON.parse(JSON.stringify(site))),now)
    }
  }
})
test('special styles, repair, ownership and unbuilt sites are separate from size',()=>{
  const temple={type:1,size:26,style:'temple'}
  assert.deepEqual(resolve(temple),resolve({...temple,defense:20,owner:3}))
  assert.equal(preview(temple,30).target.style,'temple')
  assert.equal(resolve({...temple,size:30,style:'osaka'}).family,'城')
  assert.equal(resolve({type:2,size:17,style:'residence'}).family,'城')
  const empty=preview({type:0,exists:false,size:5},5)
  assert.equal(empty.current.tier,0)
  assert.equal(empty.target.tier,1)
  assert.throws(()=>resolve({type:0,size:0}),RangeError)
  assert.throws(()=>resolve({type:3,size:4.5}),RangeError)
  assert.throws(()=>resolve({type:6,size:5}),RangeError)
  assert.throws(()=>preview(temple,26),RangeError)
})

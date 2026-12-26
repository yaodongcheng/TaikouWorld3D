const test=require('node:test')
const assert=require('node:assert/strict')
const {preview}=require('../src/web/world/town-link.js')
const catalog=require('../assets/town/catalog.json')
const world=require('../assets/world/world.json')
const site=(id,size)=>({id,size,type:world.places.find(p=>p[0]===id)[2]})

test('all four study sites have valid catalog references at all tiers and in all palettes',()=>{
  for(const [id,views] of [[81,[3,2,1,0]],[206,[20,19,18,17]],[269,[34,33,32]],[247,[31,30,29]]]){
    views.forEach((view,i)=>{
      for(let look=0;look<4;look++){
        const {inside}=preview(site(id,[7,8,15,23][i]),undefined,look)
        assert.equal(inside.siteId,id)
        assert.equal(inside.view,view)
        assert.equal(inside.status,'candidate')
        assert.equal(catalog[inside.id].view,view)
        assert.equal(catalog[inside.id].edition,look)
        assert.equal(inside.hash,'#town='+inside.id)
      }
    })
  }
})
test('construction keeps current room until completion, independent of ownership or damage',()=>{
  const base=site(81,14)
  const {inside,after}=preview(base,15)
  assert.equal(inside.view,2)
  assert.equal(after.view,1)
  assert.deepEqual(preview({...base,owner:99,defense:10}).inside,inside)
  assert.deepEqual(preview(site(81,15)).inside,after)
  assert.equal(preview(site(81,13),14).after.view,inside.view)
  assert.equal(preview(site(206,7)).inside.view,20)
  assert.equal(preview({...base,exists:false},14).inside,null)
  assert.equal(preview({...base,exists:false},14).after.view,2)
})
test('do not take site ID as TOWN ID, invent a special view or link an unknown form',()=>{
  assert.equal(preview(site(114,24)).inside,null)
  assert.equal(preview({...site(114,30),style:'osaka'}).inside,null)
  assert.equal(preview({...site(81,14),style:'unknown'}).inside,null)
  assert.equal(preview({...site(81,14),type:3}).inside,null)
  assert.equal(preview(site(85,19)).inside.view,9)
  assert.throws(()=>preview(site(81,14),undefined,4),RangeError)
})

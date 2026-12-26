const test=require('node:test')
const assert=require('node:assert/strict')
const {places}=require('../assets/world/world.json')
const atlas=require('../assets/world/settlements-1560.json')
const sites=require('../src/web/world/settlements.js')(places,atlas)
const miniature=require('../src/web/world/miniatures.js')
const {preview}=require('../src/web/world/town-link.js')

test('garden anchors stay local, finite and repeatable across reconstruction',()=>{
  for(const id of [81,85,205,206,247]){
    const s=sites[id-1],a=[],b=[]
    miniature(s,preview(s),a)
    miniature(s,preview(s),b)
    assert.deepEqual(a,b)
    assert.ok(a.length>0,s.name)
    for(const {x,y,z,h,k,rgb} of a){
      assert.ok([x,y,z,h,...rgb].every(Number.isFinite))
      assert.ok([0,1,4].includes(k)&&h>0)
      assert.ok(Math.max(Math.abs(x),Math.abs(y))<=(s.type<3?84:68))
    }
  }
})

test('Kiyosu bridge and street stay within the reserved travel envelope at every tier',()=>{
  const initial=sites[80]
  for(let size=initial.size;size<=preview(initial).current.limit;size++){
    const s={...initial,size}
    for(const distant of [false,true]){
      const data=miniature({...s,distant},preview(s))
      let left=0,right=0
      for(let i=0;i<data.length;i+=9){
        const [x,y,z]=data.subarray(i,i+3)
        assert.ok(Math.max(Math.abs(x),Math.abs(y))<=84)
        if(y>55&&z>6&&data[i+6]===2){
          assert.ok(Math.abs(x)>5,'roof intrudes into approach')
          if(x<0)left++
          else right++
        }
      }
      assert.ok(left&&right)
    }
  }
})

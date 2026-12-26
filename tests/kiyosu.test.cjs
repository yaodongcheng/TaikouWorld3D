const test=require('node:test')
const assert=require('node:assert/strict')
const {places,edges}=require('../assets/world/world.json')
const sites=require('../src/web/world/settlements.js')(places,require('../assets/world/settlements-1560.json'))
const miniature=require('../src/web/world/miniatures.js')
const {preview}=require('../src/web/world/town-link.js')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')

test('Kiyosu road and separate destinations survive growth and staging',()=>{
  const [castle,town]=[sites[80],sites[205]]
  assert.deepEqual([castle.turn,town.turn,castle.x,town.x,town.y-castle.y],[0,2,240.5,240.5,2.75])
  assert.deepEqual(edges.find(([a,b])=>a===81&&b===206).slice(2),[3,[[240,184],[240,185],[240,186],[240,187]]])
  for(const [base,r] of [[castle,84],[town,68]]){
    for(let size=base.size;size<=30;size++)for(const distant of [true,false]){
      const s={...base,size,distant}
      const garden=[]
      const mesh=miniature(s,preview(s,size===30?undefined:size+1),garden)
      const kinds=new Set()
      for(let i=0;i<mesh.length;i+=9){
        assert.ok(Math.max(Math.abs(mesh[i]),Math.abs(mesh[i+1]))<=r)
        kinds.add(mesh[i+6])
      }
      assert.equal(kinds.has(4),s.id===81)
      assert.ok(kinds.has(2)&&kinds.has(10))
      if(distant){
        assert.equal(garden.length,0)
        assert.ok(mesh.length/27<850)
      }else{
        assert.ok(garden.length>0)
        assert.ok(kinds.has(8)&&kinds.has(9)&&kinds.has(12))
        assert.ok(mesh.length/27<18000)
      }
    }
  }
})

test('the split preview carries the same authenticated survey as the offline preview',
  {skip:!fs.existsSync(path.join(__dirname,'../dist/world-split.html'))},()=>{
  const dist=path.join(__dirname,'../dist')
  const html=fs.readFileSync(path.join(dist,'world-split.html'),'utf8')
  const files=require('../assets/world/surface/manifest.json').files
  assert.equal(Object.keys(files).length,78)
  assert.ok(!html.includes('id="data-far"'))
  for(const [name,hash] of Object.entries(files)){
    const blob=fs.readFileSync(path.join(dist,'world-tiles',hash+'.bin'))
    assert.equal(createHash('sha256').update(blob).digest('hex'),hash,name)
    assert.ok(html.includes(Buffer.from(hash,'hex').toString('base64')),name)
  }
})

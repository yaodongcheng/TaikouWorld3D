const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {places,edges}=require('../assets/world/world.json')
const mapSites=require('../src/web/world/settlements.js')
const atlas=require('../assets/world/settlements-1560.json')
const miniature=require('../src/web/world/miniatures.js')
const {preview}=require('../src/web/world/town-link.js')
const all=mapSites(places,atlas)
const roster=[81,206,82,205,78,85,269,247].map(i=>all[i-1])

test('all 274 settlements have a selectable name, geometry, valid size and a Town candidate',()=>{
  const rows=fs.readFileSync(__dirname+'/../docs/worldmap/settlements-1560.csv','utf8')
    .trim().split(/\r?\n/).slice(1).map(r=>r.split(','))
  assert.equal(all.length,274)
  assert.equal(all.filter(s=>s.chart).length,4)
  assert.equal(new Set(all.map(s=>s.id)).size,274)
  for(const s of all){
    const r=rows.find(row=>+row[0]===s.id)
    assert.ok(!/[\ue000-\uf8ff]/.test(s.name+s.owner+s.province))
    assert.ok(s.scale>0&&s.scale<=1&&s.turn>=0&&s.turn<=3)
    if(s.chart){
      assert.ok(s.id>=243&&s.id<=246&&s.x*72<1920&&s.y*72<2928)
      assert.equal(s.size,15)
    }else{
      assert.equal(s.size,+r[7])
      assert.equal(Math.round((s.x-r[5]-.5)*36),s.dx)
      assert.equal(Math.round((s.y-r[6]-.5)*36),s.dy)
      if(s.type!==5)assert.ok(r[13].includes('南西北东'[s.turn]+'→'))
    }
    for(const distant of [true,false]){
      const data=miniature({...s,distant},preview(s))
      assert.ok(data.length>0&&data.length%27===0&&data.every(Number.isFinite))
    }
    for(let size=s.size;size<=preview(s).current.limit;size++){
      const {inside}=preview({...s,size})
      assert.ok(inside&&inside.id>=0&&inside.id<39&&inside.siteId===s.id)
    }
  }
})

test('pilot uses 1560 sizes, original grid IDs and the facing travel edge',()=>{
  const rows=fs.readFileSync(__dirname+'/../docs/worldmap/settlements-1560.csv','utf8')
    .trim().split(/\r?\n/).slice(1).map(r=>r.split(','))
  assert.deepEqual(roster.map(s=>s.id),[81,206,82,205,78,85,269,247])
  for(const s of roster){
    const row=rows.find(r=>+r[0]===s.id)
    assert.equal(+row[7],s.size)
    assert.equal(Math.floor(s.x),+row[5])
    assert.equal(Math.floor(s.y),+row[6])
    const targets={81:206,206:81,82:206,205:78,78:205,85:88,269:226,247:11}
    const [, , ,points]=edges.find(([a,b])=>(a===s.id&&b===targets[s.id])||(b===s.id&&a===targets[s.id]))
    const [p,q]=points[0][0]===+row[5]&&points[0][1]===+row[6]?points:points.toReversed()
    assert.deepEqual([q[0]-p[0],q[1]-p[1]],[[0,1],[-1,0],[0,-1],[1,0]][s.turn])
  }
})

test('all reachable sizes have finite triangles and separate, additive works',()=>{
  for(const initial of roster){
    let previous
    const limit=preview(initial).current.limit
    for(let size=initial.size;size<=limit;size++){
      const s=Object.freeze({...initial,size})
      const plan=preview(s), data=miniature(s,plan)
      assert.ok(plan.inside && data.length>0)
      assert.equal(data.length%27,0)
      assert.ok(data.every(Number.isFinite))
      if(previous)assert.ok(data.length!==previous.length||!data.every((v,i)=>v===previous[i]))
      previous=data
      if(size<limit){
        const pending=preview(s,size+1)
        const work=miniature(s,pending)
        assert.equal(pending.inside.id,plan.inside.id)
        assert.ok(work.length>data.length && data.every((v,i)=>v===work[i]))
      }
    }
  }
})

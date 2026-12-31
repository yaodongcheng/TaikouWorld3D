// Local-only. Exercise the actual offline module map and interleaved meshes.
// Run after npm run build -- --life. No texture decode or GPU is needed.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'

const bytes=readFileSync('dist/life.html')
function payload(marker){
  const k=bytes.indexOf(marker)
  assert.ok(k>=0,marker)
  return JSON.parse(bytes.toString('utf8',k+marker.length,bytes.indexOf('</script>',k)))
}
const {imports}=payload('type="importmap">')
const {actors}=payload('id="data">')
registerHooks({resolve(id,ctx,next){
  return Object.hasOwn(imports,id)?{url:imports[id],shortCircuit:true}:next(id,ctx)
}})
const T=await import('three')
const {fitSleeves}=await import('src/web/life/sleeves.mjs')
const {model}=await import('src/web/sim/actors.mjs')
const {unpackTokichiro}=await import('src/web/career/traveller.js')
const {decodeSheet:decode}=await import('src/web/shared/character-render.mjs')
const {createPoseWriter,samplePose}=await import('@astra/engine/animation')
const writer=createPoseWriter(actors.parents,decode(actors.bind))
const clip=actors.clips[30],walk=decode(clip.data)
const {hero}=actors
const traveller={rows:unpackTokichiro(hero.mesh),stride:24,
  groups:[{faces:Uint32Array.from(decode(hero.mesh.indices,Uint16Array))}]}

for(const id of ['hero','0806','0808','0810','0840','0868','foot','oda']){
  test('life sleeves '+id,async()=>{
    const {geom}=await model(id==='hero'?traveller:actors[id],async()=>({}))
    const mesh=new T.SkinnedMesh(geom)
    mesh.skeleton=new T.Skeleton(actors.parents.map(()=>new T.Bone()))
    if(id==='0868')mesh.scale.setScalar(1/1.08)
    const update=fitSleeves(mesh,id)
    if(id==='foot'||id==='oda'){
      assert.equal(update,null)
      assert.equal(mesh.geometry,geom)
      return
    }
    const original=geom.attributes.position,attr=mesh.geometry.attributes
    const pose=new Float32Array(56*7)
    const moving=new Set()
    let start
    for(let i=0;i<=30;i++){
      samplePose(pose,walk,clip.n,i%30*clip.n/30,true)
      writer.write(mesh.skeleton.boneMatrices,0,pose)
      mesh.rotation.y=i===30?0:Math.min(i/8,1)*1.57
      mesh.position.x=i===30?0:Math.min(i/20,1)
      update(1/30,i%30===0)
      const p=attr.position.array
      if(i===0)start=p.slice()
      if(i===10)assert.notDeepEqual(p,start)
      if(i===30)assert.deepEqual(p,start,'reset must clear history')
      if(i%5)continue
      assert.ok(attr.normal.array.every(Number.isFinite))
      for(let j=0;j<original.count;j++){
        const x=original.getX(j),y=original.getY(j),z=original.getZ(j)
        const d=Math.hypot(p[3*j]-x,p[3*j+1]-y,p[3*j+2]-z)
        assert.ok(d<(id==='hero'?.041:.36),'displacement bounds '+j)
        if(d<1e-6)continue
        assert.ok(y>.8&&y<1.61&&Math.abs(x)>.1)
        moving.add(j)
      }
    }
    assert.equal(geom.attributes.position,original)
    assert.equal(attr.skinWeight,geom.attributes.skinWeight)
    assert.equal(attr.uv,geom.attributes.uv)
    for(const sign of [-1,1])assert.ok([...moving].some(j=>sign*original.getX(j)>0))
    if(id==='hero'){
      // Only the connected yellow jacket should move. UV overlap used
      // to catch vertices from the black lining underneath it.
      const triangles=geom.index.array,parents=Int32Array.from({length:original.count},(_,i)=>i)
      const root=i=>parents[i]===i?i:(parents[i]=root(parents[i]))
      for(let i=0;i<triangles.length;i+=3){
        const a=root(triangles[i])
        parents[root(triangles[i+1])]=a;parents[root(triangles[i+2])]=a
      }
      assert.equal(new Set([...moving].map(root)).size,1)
      assert.ok(moving.size>=240&&moving.size<=270)
    }
  })
}


const {townWind}=await import('src/web/life/breeze.mjs')
test('life wind crosses the bridge and clears roofs, but not interiors',()=>{
  const wind=townWind(5,-3,0)
  assert.deepEqual(wind.sample(0,[0,1.2,-9]),[5,0,3])
  for(const point of [[-7.45,1,-2.8],[0,1.5,-33]]){
    assert.equal(wind.exposure(point),0)
    assert.equal(wind.exposure([point[0],20,point[2]]),1)
  }
  assert.ok(wind.exposure([-4.7,3.8,-24])<.5)
  assert.equal(wind.exposure([4.7,3.8,-24]),1)
})

for(const id of ['hero','0806','0808','0810','0840','0868']){
  test('life fixed pose, opposite winds '+id,async t=>{
    const {geom}=await model(id==='hero'?traveller:actors[id],async()=>({}))
    const mesh=new T.SkinnedMesh(geom)
    mesh.skeleton=new T.Skeleton(actors.parents.map(()=>new T.Bone()))
    mesh.position.set(0,0,-9)
    if(id==='0868')mesh.scale.setScalar(1/1.08)
    const pose=new Float32Array(56*7)
    samplePose(pose,walk,clip.n,0,true)
    writer.write(mesh.skeleton.boneMatrices,0,pose)
    let wind
    const update=fitSleeves(mesh,id,(point,out)=>wind.sample(0,point,out),true)
    function settle(speed,reset){
      wind=townWind(speed,-speed*.6,0)
      for(let i=0;i<36;i++)update(1/30,reset&&i===0)
      const {position,normal}=mesh.geometry.attributes
      assert.ok(normal.array.every(Number.isFinite))
      assert.ok(position.array.every(Number.isFinite))
      return position.array.slice()
    }
    const calm=settle(0,true),east=settle(5,false),west=settle(-5,false)
    assert.deepEqual(settle(0,true),calm)
    const max=[0,0,0],base=geom.attributes.position
    for(let i=0;i<base.count;i++){
      const k=i*3,y=base.getY(i)
      const diff=Math.hypot(east[k]-west[k],east[k+1]-west[k+1],east[k+2]-west[k+2])
      if(diff<1e-6)continue
      assert.ok(y<.59||y>.8&&y<1.61)
      const part=y<.59?2:base.getX(i)<0?0:1
      max[part]=Math.max(max[part],diff)
    }
    t.diagnostic('peak left/right/hem wind difference (mm) '+max.map(x=>Math.round(x*1000)))
    for(const d of max.slice(0,2))assert.ok(d>.002&&d<.36)
    if(id==='hero')assert.equal(max[2],0)
    else assert.ok(max[2]>.005&&max[2]<.18)
  })
}

// Exercise the deployed field module and its real skeletons without GPU textures.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const bytes=readFileSync('dist/太阁世界.html')
function load(marker){
  const at=bytes.indexOf(marker)
  assert.ok(at>=0,marker)
  const result=bytes.toString('utf8',at+marker.length,bytes.indexOf('</script>',at))
  return JSON.parse(result)
}
const {imports}=load('type="importmap">')
const {field}=load('id="owari-materials">')
registerHooks({resolve(id,ctx,next){
  return Object.hasOwn(imports,id)?{url:imports[id],shortCircuit:true}:next(id,ctx)
}})
const T=await import('three')
const {fieldFigures}=await import('@owari/actors')
const scene=new T.Scene()
assert.equal(field.parents.length,56)
const {fig}=await fieldFigures(scene,field,async()=>({}),()=>true)
const sources={...field.people,nobunaga:field.oda,mori_shinsuke:field.foot,nobutada:field.foot}
Object.assign(sources,{oda:field.oda,matsu:field.people.ieyasu,ima:field.people.yoshimoto,'matsu-1':field.foot})
const expected={oda:'a01_1936',matsu:'0858',ima:'J2-a01_0577','matsu-1':'a10_0802',nobunaga:'a01_1936',hideyoshi:'a01_1996',ieyasu:'0858',shibata:'J2-a01_0562',maeda_toshiie:'J2-a01_0574',mitsuhide:'J2-a01_0565',yoshimoto:'J2-a01_0577',mori_shinsuke:'a10_0802',nobutada:'a10_0802'}
for(const id of [...Object.keys(expected),'maeda_toshiie','nobunaga']){
 const a=sources[id]
 assert.equal(a.name,expected[id])
 const pose=field.clips.stand.data.subarray(0,392)
 fig[0]({id,hp:1},{x:0,y:0,yaw:0,pose},false)
 const active=scene.children.filter(s=>s.visible)
 assert.equal(active.length,1)
 const mesh=active[0].children.find(c=>c.isSkinnedMesh)
 assert.equal(mesh.geometry.attributes.position.count,Buffer.from(a.vertices,'base64').length/64)
 assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
 console.log(id,a.name,mesh.geometry.attributes.position.count)
}
fig[0](null)
assert.ok(!scene.children.some(s=>s.visible))

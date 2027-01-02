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
const {field,actionAudio}=load('id="owari-materials">')
registerHooks({resolve(id,ctx,next){
  return Object.hasOwn(imports,id)?{url:imports[id],shortCircuit:true}:next(id,ctx)
}})
const T=await import('three')
const {fieldFigures}=await import('@owari/actors')
const scene=new T.Scene()
assert.equal(field.parents.length,56)
const {fig,combat,officers}=await fieldFigures(scene,field,async()=>({}),()=>true)
const sources={...field.people,nobunaga:field.oda,mori_shinsuke:field.foot,nobutada:field.foot}
Object.assign(sources,{oda:field.oda,matsu:field.people.ieyasu,ima:field.people.yoshimoto,'matsu-1':field.foot})
const expected={oda:'a01_1936',matsu:'0858',ima:'J2-a01_0577','matsu-1':'a10_0802',nobunaga:'a01_1936',hideyoshi:'a01_1996',ieyasu:'0858',shibata:'J2-a01_0562',maeda_toshiie:'J2-a01_0574',mitsuhide:'J2-a01_0565',yoshimoto:'J2-a01_0577',mori_shinsuke:'a10_0802',nobutada:'a10_0802'}
for(const id of [...Object.keys(expected),'maeda_toshiie','nobunaga']){
 const a=sources[id]
 assert.equal(a.name,expected[id])
 const pose=field.clips.stand.data.subarray(0,392)
 fig[0]({id,hp:1},{x:0,y:0,yaw:0,pose},false)
 const seat=officers(null).backs.get(id)
 assert.ok(seat.y>.6&&seat.y<1.5&&Math.hypot(seat.x,seat.z)<.55,id+' back mount '+seat.toArray())
 const active=scene.children.filter(s=>s.visible)
 assert.equal(active.length,1)
 const mesh=active[0].children.find(c=>c.isSkinnedMesh)
 assert.equal(mesh.geometry.attributes.position.count,Buffer.from(a.vertices,'base64').length/64)
 assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
 console.log(id,a.name,mesh.geometry.attributes.position.count)
}
// Seven mounted templates. Ranges partition every material exactly, even
// where a single atlas covers a whole person. Check actual assembled geometry.
const tailors=['nobunaga','maeda_toshiie','shibata','mitsuhide','yoshimoto','ieyasu','hideyoshi']
const stand=field.clips.stand.data.subarray(0,392)
function costume(id,clothes){
 fig[0]({id,hp:1,equipment:{melee:'katana',clothes}},{x:0,y:0,yaw:0,pose:stand},false)
 const active=scene.children.filter(c=>c.visible)
 assert.equal(active.length,1)
 const mesh=active[0].children.find(m=>m.isSkinnedMesh)
 assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
 return mesh
}
const size=pieces=>pieces?.reduce((n,r)=>n+r[2],0)??0
let pieces=0,swaps=0
for(const id of tailors){
 const source=sources[id],slots=source.pieces
 for(const slot of ['body','torso','arms','legs','feet'])assert.ok(size(slots[slot])>0)
 const original=costume(id),base=original.geometry
 pieces+=Object.keys(slots).length-1
 for(const [i,group] of base.groups.entries()){
  let cursor=0
  for(const [,start,count] of Object.values(slots).flat().filter(r=>r[0]===i).sort((a,b)=>a[1]-b[1])){
   assert.equal(start,cursor)
   assert.equal(count%3,0)
   cursor+=count
  }
  assert.equal(cursor,group.count)
 }
 for(const donor of tailors){
  if(donor===id)continue
  const other=sources[donor]
  for(const [slot,ranges] of Object.entries(other.pieces)){
   if(slot==='body')continue
   const mesh=costume(id,{[slot]:other.name}),geom=mesh.geometry
   assert.equal(geom.index.count,base.index.count-size(slots[slot])+size(ranges))
   for(const [index] of slots.body)assert.ok(mesh.material.includes(original.material[index]))
   assert.ok(geom.attributes.skinWeight.count>0)
   assert.equal(geom.attributes.skinWeight.count,geom.attributes.position.count)
   assert.ok(Number.isFinite(mesh.parent.position.y))
   swaps++
  }
 }
 for(const slot of ['head','back'])if(slots[slot]){
  assert.equal(costume(id,{[slot]:null}).geometry.index.count,base.index.count-size(slots[slot]))
 }
 assert.equal(costume(id).geometry.index.count,base.index.count)
 assert.throws(()=>costume(id,{body:'0858'}),/Unknown garment/)
 assert.throws(()=>costume(id,{feet:null}),/Missing garment/)
}
console.log('JP56 garments',pieces,'single swaps',swaps)
// The same roster position can also change its kit without changing skin.
for(const melee of ['katana',null,'katana']){
 const pose=field.clips.stand.data.subarray(0,392)
 fig[0]({id:'nobunaga',hp:1,equipment:{melee}},{x:0,y:0,yaw:0,pose},false)
 const active=scene.children.filter(s=>s.visible)
 assert.equal(active.length,1)
 assert.equal(active[0].children.filter(c=>!c.isSkinnedMesh&&c.visible).length,melee?1:0)
}
fig[0](null)
assert.ok(!scene.children.some(s=>s.visible))

// Use the actual packaged painter and solver. Record drawing commands here,
// leaving the appearance and legibility check to the playable encounter.
{
 const {fieldStandards,fieldDye,houseMarks}=await import('@owari/standards')
 const pose=field.clips.stand.data.subarray(0,392)
 const commands=[]
 const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
   get:(target,key)=>target[key]??((...args)=>commands.push([key,...args]))
 })
 const old=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>context})}
 try{
   const field=new T.Scene(),flags=fieldStandards(field),oda={yaw:0},ima={yaw:1}
   const show=(house,a,t)=>flags.show(house,a,t,0,3,0,1)
   show('oda',oda,0)
   assert.ok(commands.some(([name])=>name==='bezierCurveTo'))
   commands.length=0
   show('ima',ima,0)
   assert.equal(commands.filter(([name,x])=>name==='fillRect'&&x===-8).length,2)
   const [first,second]=field.children
   const fabric=first.material
   assert.notEqual(fabric,second.material)
   const pos=second.geometry.attributes.position.array,start=pos.slice()
   for(let tick=1;tick<=12;tick++){flags.reset();show('ima',ima,tick)}
   assert.equal(first.visible,false)
   assert.equal(second.visible,true)
   assert.ok(pos.every(Number.isFinite))
   assert.deepEqual(pos.slice(0,21),start.slice(0,21))
   assert.notDeepEqual(pos,start)
   const frozen=pos.slice()
   flags.reset();show('ima',ima,12);show('oda',oda,12)
   assert.deepEqual(pos,frozen)
   assert.equal(first.material,fabric)
   flags.reset();show('oda',{yaw:0},13)
   assert.deepEqual(pos,start)
   assert.equal(second.material,fabric)
   assert.equal(field.children.length,2)
   // No dependence on ally/enemy slot or the last costume rendered there.
   const uid='ranker-41',markTex=houseMarks()
   assert.equal(fieldDye(new T.Vector4(),'matsudaira',uid).w,3)
   assert.deepEqual(fieldDye(new T.Vector4(),'unknown',uid).toArray(),[0,0,0,0])
   for(const [index,house] of [[1,'ima'],[3,'ima'],[1,'oda'],[3,'matsudaira'],[1,undefined]]){
     fig[index]({id:uid,hp:4},{x:0,y:0,yaw:0,pose},false,house)
     const mesh=scene.children.find(o=>o.visible).children.find(o=>o.isSkinnedMesh)
     const affected=[]
     for(const [j,mat] of mesh.material.entries()){
       const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'}
       mat.onBeforeCompile(shader)
       if(!shader.uniforms.liveryKit)continue
       affected.push(shader.uniforms.garment.value)
       assert.equal(shader.uniforms.garment.value,sources.mori_shinsuke.groups[j].slot)
       assert.equal(shader.uniforms.houseMarks.value,markTex)
       assert.deepEqual(shader.uniforms.liveryKit.value,fieldDye(new T.Vector4(),house,uid))
       assert.ok(shader.fragmentShader.includes('diffuseColor.rgb=livery('))
     }
     assert.deepEqual(affected,[4,7,9])
     fig[index](null)
   }
 }finally{
   if(old===undefined)delete globalThis.document
   else globalThis.document=old
 }
}

// Same decoded field and commands, one with the actual scene's presentation
// and one with only authoritative sweep poses. Compare all contacts and health.
const {fighter,melee}=await import('@combat/melee')
const {fieldCombat}=await import('@combat/pose')
const {characterAudio}=await import('@combat/character-audio')
function run(rig,display){
  const actors=[fighter('oda',1,0,-4,8),fighter('a',1,-2.6,-1,4),fighter('b',1,2.6,-1,4),
    fighter('v',-1,0,6,4),fighter('e',-1,-3,7.5,3),fighter('f',-1,3,7.5,3)]
  actors[3].pressLeader=true
  const f={actors,limit:55,t:0,parries:0,hits:0},events=[]
  const heard=[]
  if(display){
    const player=characterAudio(actionAudio,(cue,options,e)=>{
      assert.ok(actionAudio.cues[cue]&&options.position.every(Number.isFinite))
      heard.push(e)
    })
    rig.feedback.step=(body,motion)=>player.fixed(body,motion,body)
  }
  rig.reset(actors,false)
  rig.trace={record(tick,kind,data){
    if(kind==='exchange')events.push([tick,structuredClone(data)])
  }}
  let recovery=false
  for(let i=0;i<850&&actors[0].hp&&actors.some(a=>a.side<0&&a.hp);i++){
    melee(f,{stance:3000,attack:true},1/60,rig)
    if(display)for(let j=0;j<actors.length;j++){
      const {motion,pose}=rig.read(j,1)
      assert.ok(motion.base&&pose.every(Number.isFinite))
      const at=motion.recovery?.ticks
      if(at)recovery=true
      assert.equal(rig.read(j,.45).motion.recovery?.ticks,at)
    }
  }
  delete rig.trace
  assert.ok(events.length>0)
  if(display){
    delete rig.feedback.step
    assert.ok(recovery)
    for(const group of ['step','cloth','swing','effort'])assert.ok(heard.some(e=>e.group===group),group)
    assert.ok(!heard.some(e=>e.group==='contact'))
    assert.ok(new Set(heard.map(e=>e.actor)).size>1)
    console.log('field markers',heard.length,new Set(heard.map(e=>e.actor)).size,'actors')
  }
  return {events,hp:actors.map(a=>a.hp)}
}
const reference=run(fieldCombat({...field.clips},field.parents),false)
assert.deepEqual(run(combat,true),reference)
console.log('display / contacts match',reference.events.length,reference.hp)
const pair=[fighter('first',1,0,0,5),fighter('next',1,1,1,5)]
combat.reset(pair,false)
pair[0].cut={id:2100,frame:18}
combat.sample(pair)
pair[0].cut=null
combat.sample(pair)
const tail=combat.read(0,1).motion.recovery
assert.equal(tail.id,2100)
combat.hold()
assert.deepEqual(combat.read(0,1).motion.recovery,tail)
assert.equal(combat.read(1,1).motion.recovery,null)
combat.sample(pair)
assert.equal(combat.read(0,1).motion.recovery.ticks,tail.ticks+1)
// The parallel roster migration also moves the entire display slot when present.
if(combat.reseat){
  combat.reseat(pair.reverse())
  assert.equal(combat.read(0,1).motion.recovery,null)
  assert.equal(combat.read(1,1).motion.recovery.ticks,tail.ticks+1)
  combat.sample(pair)
  assert.equal(combat.read(1,1).motion.recovery.ticks,tail.ticks+2)
}

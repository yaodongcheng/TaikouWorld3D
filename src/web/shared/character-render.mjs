// Taikou 58-bone palette, 24-float vertex format and packed ARMH materials.
import {createPoseWriter} from '@astra/engine/animation'
import {compileAssembly} from '@astra/engine/assembly'

// Wearable slots are independent of the action using the hands. A two-handed
// katana can coexist with a bow. Only visible grips reserve the hand sockets.
const joints=Object.freeze({waist:1,head:11,left:20,right:21})
const slots=['mount','head','hair','face','torso','sleeves','arms','waist','legs','feet','back','body','melee','ranged','offhand','tool']
export function characterWardrobe(catalog,{rig='JP56',sockets=joints}={}){
  const items=[]
  // Source meshes can share a material or atlas. Register their index ranges,
  // keeping the identity geometry inseparable from its owner's body.
  const templates=new Map(),donors=new Set()
  catalog={...catalog}
  for(const [body,entry] of Object.entries(catalog.body??{})){
    const skin=entry[0]
    if(!skin?.pieces)continue
    const {name,pieces}=skin
    if(!pieces.body||!name)throw Error('Missing costume identity '+body)
    const native={}
    for(const [slot,ranges] of Object.entries(pieces)){
      if(slot==='body')continue
      if(!['head','torso','back','arms','legs','feet'].includes(slot))throw Error('Unknown garment '+slot)
      native[slot]=name
      if(donors.has(name))continue
      catalog[slot]={...catalog[slot],[name]:[{skin,ranges}]}
    }
    templates.set(body,native)
    donors.add(name)
  }
  for(const [slot,entries] of Object.entries(catalog)){
    for(const [key,value] of Object.entries(entries)){
      const item=Array.isArray(value)?{parts:value}:value
      items.push({...item,slot,id:slot+'/'+key})
    }
  }
  const dress=compileAssembly({rig,slots,required:['body'],sockets,items})
  return function resolve(selection){
    const ids={},outfitSelection={...selection}
    const {clothes,...base}=selection
    const original=templates.get(base.body)
    if(clothes){
      if(!original)throw Error('No garment template for '+base.body)
      if(typeof clothes!=='object'||Array.isArray(clothes))throw Error('Expected garment selections')
      for(const [slot,value] of Object.entries(clothes)){
        if(!['head','back','torso','arms','legs','feet'].includes(slot))throw Error('Unknown garment '+slot)
        if(value==null&&!['head','back'].includes(slot))throw Error('Missing garment '+slot)
      }
    }
    for(const [slot,id] of Object.entries({...original,...clothes,...base})){
      if(!slots.includes(slot))throw Error('Unknown character slot '+slot)
      if(id!=null)ids[slot]=slot+'/'+id
    }
    const outfit=dress(ids)
    const bySlot=Object.fromEntries(outfit.visible.map(item=>[item.slot,item.parts]))
    const changes=clothes&&Object.keys(clothes).some(k=>clothes[k]!== (original[k]??null))
    return Object.freeze({...outfit,changedClothes:!!changes,bySlot:Object.freeze(bySlot),selection:Object.freeze(outfitSelection),
      change:patch=>resolve({...outfitSelection,...patch})})
  }
}

// Retain the same catalog when changing LOD. Compile each body / weapon
// combination once, so a crowd does not allocate assemblies per render.
export function infantryLoadouts(bodies,weapons){
  const body={},melee={},ranged={}
  for(const [key,levels] of Object.entries(bodies))body[key]=[levels]
  for(const [key,parts] of Object.entries(weapons)){
    if(['bow','gun','cannon'].includes(key))ranged[key]={parts,uses:['left','right']}
    else if(['leftSword','leftKnife'].includes(key))melee[key]={parts,uses:['left']}
    else melee[key]={parts,uses:['sword','knife'].includes(key)?['right']:['left','right']}
  }
  const dress=characterWardrobe({body,melee,ranged})
  return Object.fromEntries(Object.keys(body).map(key=>{
    const variants={}
    for(const weapon of ['empty',...Object.keys(weapons)]){
      const suit=dress({body:key,...(weapon==='empty'?{}:{[Object.hasOwn(ranged,weapon)?'ranged':'melee']:weapon})})
      const levels=suit.bySlot.body[0]
      variants[weapon]=levels.map(level=>[...level,...suit.parts.slice(1)])
    }
    return [key,variants]
  }))
}

export function skinnedCharacter(T,parents,bind,skin){
  if(parents.length!==56)throw Error('Expected JP56 skeleton')
  const {geom,materials}=skin
  const mesh=new T.SkinnedMesh(geom,materials),rig=new T.Skeleton(parents.map(()=>new T.Bone()))
  mesh.bind(rig,new T.Matrix4())
  mesh.bindMode=T.DetachedBindMode
  mesh.frustumCulled=false
  mesh.receiveShadow=mesh.castShadow=true
  rig.update=()=>{if(rig.boneTexture)rig.boneTexture.needsUpdate=true}
  return {mesh,rig,writer:createPoseWriter(parents,bind)}
}

export const decodeSheet=(s,type=Float32Array)=>new type((Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))).buffer)

// The last two rows are equipment sockets, not additional skeleton joints.
export function bindInfantry(pack,Matrix){
  const bind=decodeSheet(pack.bind),bones=pack.parents.map(()=>new Matrix())
  const poseWriter=createPoseWriter(pack.parents,bind,[joints.left,joints.right],bones.map(m=>m.elements))
  if(poseWriter.stride!==58*16)throw Error('Unexpected infantry palette layout')
  return {bind,bones,poseWriter}
}

export function bakeInfantry(writer,rows,clips){
  for(const c of Object.values(clips))for(let i=0;i<c.n;i++)
    writer.write(rows,c.first+i,c.data,i*392)
}

export async function makeAtlas(T,renderer,list,height,mime){
 const atlas=document.createElement('canvas');atlas.width=4096;atlas.height=height
 const ctx=atlas.getContext('2d',{alpha:true})
 for(let k=0;k<list.length;k++){
  const i=new Image();i.src='data:image/'+mime(k)+';base64,'+list[k];await i.decode()
  ctx.drawImage(i,k%4*1024,(k>>2)*1024,1024,1024)
 }
 const t=new T.CanvasTexture(atlas);t.flipY=false;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t
}

export function poseTexture(T,data,n){const t=new T.DataTexture(data,232,n,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t}

export function characterBatch(T,scene,geometry,hero,full,uniforms,vertexShader,fragmentShader,getSun){
 const {shadeMap,lightMatrix}=uniforms
 const g=new T.InstancedBufferGeometry(),[data,index]=geometry
 const buf=new T.InterleavedBuffer(data,24)
 for(const [name,size,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['joints',4,8],['weights',4,12],['sheet',1,16],['dye',3,17],['basis',4,20]])
  g.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset))
 g.setIndex(new T.BufferAttribute(index,1))
 const attr=()=>new T.InstancedBufferAttribute(new Float32Array((hero?2:1000)*4),4).setUsage(T.DynamicDrawUsage)
 const body=attr(),motion=attr();g.setAttribute('body',body);g.setAttribute('motion',motion)
 const mat=new T.ShaderMaterial({uniforms,
  defines:{...(hero?{HERO:1}:{}),...(full?{FULL:1}:{})},side:T.DoubleSide,vertexShader,fragmentShader})
 const obj=new T.Mesh(g,mat);obj.frustumCulled=false;scene.add(obj)
 {
  obj.onBeforeRender=()=>{const sun=getSun();shadeMap.value=sun.shadow.map?.depthTexture??null;lightMatrix.value=sun.shadow.matrix}
  obj.castShadow=true
  obj.customDepthMaterial=new T.ShaderMaterial({uniforms:mat.uniforms,defines:mat.defines,vertexShader,
   fragmentShader:`#include <packing>
   void main(){gl_FragColor=vec4(1.);}`})
 }
 const b={g,mat,body,motion,push(a,y,x1,x2,t,ride=false){
  const i=g.instanceCount++
  body.setXYZW(i,a.x,y,a.z,a.yaw);motion.setXYZW(i,x1,x2,t,a.team+(ride?2:0))
 }}
 return b
}

export async function prepareMaterials(T,renderer,library){
 await Promise.all(Object.values(library).map(async set=>{
  for(const key of ['color','armh','normal']){
   const img=new Image()
   img.src=set[key];await img.decode()
   const t=new T.Texture(img)
   t.wrapS=t.wrapT=T.RepeatWrapping
   if(key==='color')t.colorSpace=T.SRGBColorSpace
   t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
   t.needsUpdate=true
   set[key]=t
  }
 }))
 return function finishMaterial(set,options={}){
  const {color,normal,armh}=library[set]
  const m=new T.MeshStandardMaterial({map:color,normalMap:normal,roughnessMap:armh,metalnessMap:armh,metalness:1,roughness:1,...options})
  m.normalScale.setScalar(.78)
  return m
 }
}

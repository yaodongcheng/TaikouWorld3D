// Shared 68-joint rig. JP56+2 is a compact material and equipment palette.
import {createPoseWriter} from '@astra/engine/animation'
import {compileAssembly} from '@astra/engine/assembly'
import {humanMotion,humanCalibration} from '#astra-human'
export const standardHuman=humanMotion(createPoseWriter,humanCalibration)
// The two grip and two finger base channels are auxiliary socket data.
// They have no independent entry in the human deformation skeleton.
const jpNames=['root','pelvis',...['thigh','calf','foot'].flatMap(pair),
  'spine_01','spine_03','neck_01','head',...['clavicle','upperarm','lowerarm','hand'].flatMap(pair),
  null,null,...['ball','thumb_01','index_01','middle_01'].flatMap(pair),null,null,
  ...['thumb_02','index_02','middle_02','ring_01','pinky_01','thumb_03','index_03',
      'middle_03','ring_02','pinky_02','ring_03','pinky_03'].flatMap(pair)]
function pair(k){return [k+'_l',k+'_r']}
export function humanWriter(parents,bind,sockets=[],matrices,fk){
  if(parents.length!==56||parents[20]!==18||parents[21]!==19||parents[30]!==18||parents[31]!==19)
    throw Error('Expected JP56 source joints and sockets')
  const motion=fk?humanMotion(()=>fk,humanCalibration):standardHuman
  if(fk&&fk.stride!==motion.rig.n*16)throw Error('Incompatible human writer')
  return motion.adapter({parents,bind},jpNames,true,sockets,matrices)
}

// Cross-costume playback keeps the destination segment lengths. The authoring
// markers provide the palm and arm directions of the fitted garment. No extra
// joint tree is evaluated. Source-native actions retain their own exact fit.
export function fitHumanClip(T,writer,parents,bind,centres){
  if(!Array.isArray(centres)||centres.length!==writer.rig.n||
    !centres.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))throw Error('Invalid motion landmarks')
  const {map}=writer,rest=parents.map((_,i)=>new T.Matrix4().fromArray(bind,i*16).invert())
  const points=rest.map(m=>new T.Vector3().setFromMatrixPosition(m))
  const goals=map.map(j=>{
    if(j<0)return null
    const [x,y,z]=centres[j]
    return new T.Vector3(-x,z,y)
  })
  const corrections=parents.map(()=>new T.Matrix4())
  const dir=(p,i,j)=>p[j].clone().sub(p[i]).normalize()
  for(const side of [0,1]){
    for(const [a,b] of [[14,16],[16,18],[18,28]]){
      const i=a+side,j=b+side
      const q=new T.Quaternion().setFromUnitVectors(dir(points,i,j),dir(goals,i,j))
      corrections[i].makeRotationFromQuaternion(q)
    }
    for(let j=20+side;j<parents.length;j+=2)if(j!==22+side)corrections[j].copy(corrections[18+side])
  }
  const delta=parents.map(()=>new T.Matrix4()),origin=new T.Vector3(),position=new T.Vector3()
  return function fit(rows){
    for(let j=0;j<parents.length;j++){
      const p=parents[j],m=delta[j]
      if(map[j]<0)m.copy(delta[p])
      else{
        m.fromArray(rows,j*16)
        if(j>1){
          position.copy(points[j]).applyMatrix4(delta[p])
          m.multiply(corrections[j]).setPosition(0,0,0)
          origin.copy(points[j]).applyMatrix4(m)
          m.setPosition(position.sub(origin))
        }
      }
      m.toArray(rows,16*j)
      m.multiplyMatrices(m,rest[j]).toArray(writer.matrices[j])
      m.fromArray(rows,j*16)
    }
  }
}

// Wearable slots are independent of the action using the hands. A two-handed
// katana can coexist with a bow. Only visible grips reserve the hand sockets.
const joints=Object.freeze({waist:1,head:11,left:20,right:21})
const slots=['mount','head','hair','face','torso','sleeves','arms','waist','legs','feet','back','body','melee','ranged','offhand','tool']
export function characterWardrobe(catalog,{rig=standardHuman.rig.hash,sockets=joints}={}){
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
  const h=standardHuman.rig
  const bones=h.names.map((name,i)=>{
    const b=new T.Bone()
    b.name=name
    b.matrixAutoUpdate=false
    b.matrixWorldAutoUpdate=false
    return b
  })
  h.parents.forEach((p,j)=>{if(p>=0)bones[p].add(bones[j])})
  const rig=new T.Skeleton(bones,h.parents.map((_,i)=>new T.Matrix4().fromArray(h.bind,i*16)))
  const mesh=new T.SkinnedMesh(geom,materials)
  mesh.bind(rig,new T.Matrix4())
  mesh.bindMode=T.DetachedBindMode
  mesh.frustumCulled=false
  mesh.receiveShadow=mesh.castShadow=true
  rig.update=()=>{if(rig.boneTexture)rig.boneTexture.needsUpdate=true}
  // The detached mesh addresses compressed slots. The live hierarchy
  // and its inverse matrices always use the complete shared reference.
  const fk=createPoseWriter(h.parents,h.bind,[],bones.map(b=>b.matrixWorld.elements))
  const writer=humanWriter(parents,bind,[],undefined,fk)
  mesh.userData.humanRig=writer.rig.hash
  return {mesh,rig,writer,human:writer.rig}
}

export const decodeSheet=(s,type=Float32Array)=>new type((Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))).buffer)

// The last two rows are equipment sockets, not additional skeleton joints.
export function bindInfantry(pack,Matrix){
  const bind=decodeSheet(pack.bind),bones=pack.parents.map(()=>new Matrix())
  const outputs=bones.map(m=>m.elements)
  // A disconnected collection of matrices has no skeletal topology.
  const poseWriter=pack.parents.every(p=>p===-1)
    ?createPoseWriter(pack.parents,bind,[joints.left,joints.right],outputs)
    :humanWriter(pack.parents,bind,[joints.left,joints.right],outputs,
       createPoseWriter(standardHuman.rig.parents,standardHuman.rig.bind))
  if(poseWriter.stride!==58*16)throw Error('Unexpected infantry palette layout')
  return {bind,bones,poseWriter,human:poseWriter.rig}
}

export function bakeInfantry(writer,rows,clips){
  for(const c of Object.values(clips)){
    const native=c.human!=null
    if(native&&(c.human!==writer.rig?.hash||c.data.length!==c.n*476))throw Error('Incompatible human clip')
    const write=native?writer.writeHuman:writer.write
    for(let i=0;i<c.n;i++)write(rows,c.first+i,c.data,i*(native?476:392))
  }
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

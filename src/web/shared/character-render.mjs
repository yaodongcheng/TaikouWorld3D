// Taikou 58-bone palette, 24-float vertex format and packed ARMH materials.
import {createPoseWriter} from '@astra/engine/animation'
export const decodeSheet=(s,type=Float32Array)=>new type((Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))).buffer)

// The last two rows are equipment sockets, not additional skeleton joints.
export function bindInfantry(pack,Matrix){
  const bind=decodeSheet(pack.bind),bones=pack.parents.map(()=>new Matrix())
  const poseWriter=createPoseWriter(pack.parents,bind,[20,21],bones.map(m=>m.elements))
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

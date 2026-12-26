import * as T from 'three'
import {animationGraph,animationLOD,deformationThresholds,mixPose,createPoseWriter,samplePose,rootDelta} from 'ANIM_URL'
const D=ASSETS_JSON
const $=id=>document.getElementById(id), V=T.Vector3, M=T.Matrix4, pi=Math.PI
const renderer=new T.WebGLRenderer({antialias:true,canvas:$('world'),powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.06,480)
const dec=(s,type=Float32Array)=>new type((Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))).buffer)
async function makeAtlas(list){
 const atlas=document.createElement('canvas');atlas.width=4096;atlas.height=5120
 const ctx=atlas.getContext('2d',{alpha:true})
 for(let k=0;k<list.length;k++){
  const i=new Image();i.src='data:image/png;base64,'+list[k];await i.decode()
  ctx.drawImage(i,k%4*1024,(k>>2)*1024,1024,1024)
 }
 const t=new T.CanvasTexture(atlas);t.flipY=false;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t
}
const [fabric,relief]=await Promise.all([makeAtlas(D.textures),makeAtlas(D.normals)])
const shadeMap={value:null},lightMatrix={value:new M()}
const clips=D.clips,bind=dec(D.bind),bones=D.parents.map(()=>new M())
const poseWriter=createPoseWriter(D.parents,bind,[20,21],bones.map(m=>m.elements))
function evaluatePose(data,row,offset=0){
 poseWriter.write(dataTarget,row,data,offset)
}
function tex(data,n){const t=new T.DataTexture(data,232,n,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t}
const duo=new Float32Array(2*58*16),duoTex=tex(duo,2),dataTarget=duo
for(const c of Object.values(clips))c.data=dec(c.data)
function sample(name,t,out){
 const c=clips[name]
 samplePose(out,c.data,c.n,t*60)
}
const vertexShader=`
attribute vec4 joints,weights,body,motion;
attribute vec3 dye;
attribute vec4 basis;
varying vec4 tangentW;
varying vec3 local;
attribute float sheet;
uniform highp sampler2D frames;
varying vec3 N,C,world;
varying vec2 coord;
varying float tile,team;
mat4 bone(float idx,int row){
 int j=int(idx)*4;
 return mat4(texelFetch(frames,ivec2(j,row),0),texelFetch(frames,ivec2(j+1,row),0),
 texelFetch(frames,ivec2(j+2,row),0),texelFetch(frames,ivec2(j+3,row),0));
}
mat4 skin(int row){
 mat4 b=bone(joints.x,row);
 #ifdef FULL
 b=b*weights.x+bone(joints.y,row)*weights.y+bone(joints.z,row)*weights.z+bone(joints.w,row)*weights.w;
 #endif
 return b;
}
void main(){
 mat4 b=skin(int(motion.x));
 #ifndef HERO
 if(motion.z>0.) b=b*(1.-motion.z)+skin(int(motion.y))*motion.z;
 #endif
 vec3 p=(b*vec4(position,1.)).xyz;
 local=position;
 if(motion.w>1.5 && position.y<1.13 && p.y<.96 && sheet> -1.5 && sheet<15.5){
  float h=clamp((.91-p.y)*3.,0.,1.);
  p.x=mix(p.x,sign(position.x)*(.50+(abs(position.x)-.11)*.95),h);p.z=mix(p.z,.05+.27*sin(3.*p.y)+position.z*.88,h);
  p.y+=h*.095;
 }
 float c=cos(body.w),s=sin(body.w);
 mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 world=r*p+body.xyz; N=r*mat3(b)*normal;C=dye;coord=uv;tile=sheet;team=mod(motion.w,2.);
 tangentW=vec4(r*mat3(b)*basis.xyz,basis.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragmentShader=`
#include <packing>
varying vec3 N,C,world,local;
varying vec4 tangentW;
varying vec2 coord;
varying float tile,team;
uniform sampler2D fabric,relief;
uniform highp sampler2DShadow shadeMap;
uniform mat4 lightMatrix;
uniform vec3 mist;
uniform float haze,fieldMode;
float shadow(vec3 n){
 vec3 st=(lightMatrix*vec4(world+n*.009,1.)).xyz;
 if(any(greaterThan(abs(st.xy-.5),vec2(.499))))return 0.;
 float f=0.;
 // Explicit taps keep hardware depth comparisons out of divergent loops on ANGLE.
 vec2 texel=1./vec2(textureSize(shadeMap,0));
 #pragma unroll_loop_start
 for ( int i = 0; i < 9; i ++ ) {
  f+=1.-textureLod(shadeMap,vec3(st.xy+(vec2(UNROLLED_LOOP_INDEX%3,UNROLLED_LOOP_INDEX/3)-1.)*texel,st.z-.00021),0.);
 }
 #pragma unroll_loop_end
 return f/9.;
}
${surfaceModel}`
const batches=[],geos=D.meshes.map(m=>[dec(m.data),dec(m.indices,Uint16Array)])
function batch(geometry,hero=true,full=true){
 const g=new T.InstancedBufferGeometry(),[data,index]=geometry
 const buf=new T.InterleavedBuffer(data,24)
 for(const [name,size,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['joints',4,8],['weights',4,12],['sheet',1,16],['dye',3,17],['basis',4,20]])
  g.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset))
 g.setIndex(new T.BufferAttribute(index,1))
 const attr=()=>new T.InstancedBufferAttribute(new Float32Array((hero?2:1000)*4),4).setUsage(T.DynamicDrawUsage)
 const body=attr(),motion=attr();g.setAttribute('body',body);g.setAttribute('motion',motion)
 const mat=new T.ShaderMaterial({uniforms:{frames:{value:duoTex},fabric:{value:fabric},relief:{value:relief},shadeMap,lightMatrix,mist:{value:atmosphere},ink,keyDirection:{value:keyDirection},fieldMode:{value:0},haze:{value:.01}},
  defines:{...(hero?{HERO:1}:{}),...(full?{FULL:1}:{})},side:T.DoubleSide,vertexShader,fragmentShader})
 const obj=new T.Mesh(g,mat);obj.frustumCulled=false;scene.add(obj)
 {
  obj.onBeforeRender=()=>{shadeMap.value=sun.shadow.map?.depthTexture??null;lightMatrix.value=sun.shadow.matrix}
  obj.castShadow=true
  obj.customDepthMaterial=new T.ShaderMaterial({uniforms:mat.uniforms,defines:mat.defines,vertexShader,
   fragmentShader:`#include <packing>
   void main(){gl_FragColor=vec4(1.);}`})
 }
 const b={g,mat,body,motion,push(a,y,x1,x2,t,ride=false){
  const i=g.instanceCount++
  body.setXYZW(i,a.x,y,a.z,a.yaw);motion.setXYZW(i,x1,x2,t,a.team+(ride?2:0))
 }}
 batches.push(b);return b
}

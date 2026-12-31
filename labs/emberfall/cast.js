import * as T from 'three'
import {animationLOD,createPosePipeline,compileAnimationController,samplePoseRows} from 'ANIM_URL'
const D=ASSETS_JSON
const $=id=>document.getElementById(id), V=T.Vector3, M=T.Matrix4, pi=Math.PI
const renderer=new T.WebGLRenderer({antialias:true,canvas:$('world'),powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.06,480)
import {characterWardrobe,infantryLoadouts,bindInfantry,bakeInfantry,decodeSheet as dec,makeAtlas,poseTexture,characterBatch} from '@shared/character-render'
const sheet=list=>makeAtlas(T,renderer,list,3072,k=>k===10?'png':'webp')
const [fabric,relief]=await Promise.all([sheet(D.textures),sheet(D.normals)])
const shadeMap={value:null},lightMatrix={value:new M()}
const {bind,bones,poseWriter}=bindInfantry(D,M)

function evaluatePose(data,row,offset=0){
 poseWriter.write(dataTarget,row,data,offset)
}
const tex=(data,n)=>poseTexture(T,data,n)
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
const clips=D.army
let rows=0
for(const c of Object.values(clips)){c.first=rows;rows+=c.n;c.data=dec(c.data)}
const crankStart=rows,crankFrames=96
rows+=crankFrames
const strideLevels=4
for(const c of [clips.run,clips.charge]){
 c.highStep=rows
 rows+=strideLevels*c.n
}
const dataTarget=new Float32Array(58*16*rows)
bakeInfantry(poseWriter,dataTarget,clips)
const crowdTex=tex(dataTarget,rows)

function batch(geometry,hero=false,full=false){
 const uniforms={frames:{value:crowdTex},fabric:{value:fabric},relief:{value:relief},shadeMap,lightMatrix,mist:{value:atmosphere},ink,keyDirection:{value:keyDirection},firePos:climate.flare,layerSnow:climate.snow,layerWet:climate.rain,seconds:season,lightTint:climate.key,skyTint:climate.fill,fieldMode:{value:1},haze:climate.mistDensity}
 const b=characterBatch(T,scene,geometry,hero,full,uniforms,vertexShader,fragmentShader,()=>sun)
 batches.push(b);return b
}

import {placeCharacterCamera} from '@shared/character-control'
import * as T from 'three'
import {createViewRig} from '@astra/engine/controls'
import {characterWardrobe,skinnedCharacter} from '@shared/character-render'
import {samplePose} from '@astra/engine/animation'
const $=id=>document.getElementById(id),PI=Math.PI,rad=PI/180,V=T.Vector3
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.045,280)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
const canvas=renderer.domElement
document.body.prepend(canvas)
const lite=innerWidth<800||navigator.hardwareConcurrency<6
function resize(){
 document.body.style.setProperty('--ui',Math.max(.68,Math.min(1.35,innerWidth/1780,innerHeight/1000)))
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.35,Math.sqrt(2300000/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize',resize)
scene.background=new T.Color(0xc8dbdc)
scene.fog=new T.FogExp2(0xd7d9c8,.012)
const sky=new T.Mesh(new T.SphereGeometry(220,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 ray;
 void main(){
  vec3 r=normalize(ray);
  float s=pow(max(dot(r,normalize(vec3(-.65,.64,.4))),0.),9.);
  gl_FragColor=vec4(mix(vec3(.86,.87,.76),vec3(.17,.44,.73),smoothstep(-.08,.62,r.y))+vec3(.5,.4,.21)*s,1.);
  #include <colorspace_fragment>
 }`}))
scene.add(sky)
const sun=new T.DirectionalLight(0xffdda4,2.46)
scene.add(new T.HemisphereLight(0xd5e6ff,0xd5b189,1.48),sun,sun.target)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
sun.castShadow=true
sun.shadow.mapSize.setScalar(lite?1024:2048)
Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:125})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.00022;sun.shadow.normalBias=.024;sun.shadow.radius=2
let seed=206
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)]
const assets=window.streetAssets
delete window.streetAssets
const mats={},loader=new T.TextureLoader()
async function tex(src,color=true){
 const m=await loader.loadAsync(src)
 if(color)m.colorSpace=T.SRGBColorSpace
 m.wrapS=m.wrapT=T.RepeatWrapping
 m.anisotropy=4
 return m
}
await Promise.all(['wood','rock','soil','moss'].map(async k=>{
 const [map,normalMap]=await Promise.all([tex(assets[k][0]),tex(assets[k][1],false)])
 const mat=mats[k]=new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.6,.6),roughness:.92})
 // Scale UVs by the actual dimensions of each timber / stone instance.
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   #ifdef USE_INSTANCING
    vec3 spans=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec2 tiling=max(vec2(.17),vec2(abs(normal.x)>.9?spans.z:spans.x,abs(normal.y)>.9?spans.z:spans.y)/2.7);
    vMapUv=vMapUv*tiling+fract(instanceMatrix[3].xz*.71);
    vNormalMapUv=vMapUv;
   #endif`)
  if(k==='wood')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor.rgb*=min(vec3(1.15),texture2D(map,vMapUv).rgb*2.5+.14);')
 }
}))
mats.flat=new T.MeshStandardMaterial({roughness:.89})
mats.lime=new T.MeshStandardMaterial({roughness:1,map:canvasMap(192,(ctx,n)=>{
 ctx.fillStyle='#eceade';ctx.fillRect(0,0,n,n)
 for(let j=0;j<9000;j++){
  ctx.fillStyle=pick(['#a79b8222','#726a5710','#fff8eb28'])
  ctx.fillRect(rand()*n,rand()*n,range(.7,4.8),range(.7,3))
 }
})})
mats.glow=new T.MeshBasicMaterial()
const geo={box:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,12),
 taper:new T.CylinderGeometry(.32,.5,1,9),cone:new T.ConeGeometry(.5,1,12),
 ball:new T.IcosahedronGeometry(.5,0),leaf:new T.PlaneGeometry()}
const batches=new Map(),frame=new T.Object3D(),world=new T.Matrix4(),scratch=new T.Object3D()
const walls=[],sites=[]
// Model space is Y-up, with +Z out of a facade. North on the plan points to -Z.
function origin(x=0,z=0,a=0,y=0){
 frame.position.set(x,y,z);frame.rotation.set(0,a,0);frame.updateMatrix()
 world.copy(frame.matrix)
}
function shape(g,x,y,z,w,h,d,c,m='flat',rx=0,ry=0,rz=0){
 scratch.position.set(x,y,z);scratch.rotation.set(rx,ry,rz,'YXZ');scratch.scale.set(w,h,d);scratch.updateMatrix()
 const key=g+'/'+m
 if(!batches.has(key))batches.set(key,[])
 batches.get(key).push([scratch.matrix.clone().premultiply(world),new T.Color(c)])
}
const box=(...a)=>shape('box',...a),round=(...a)=>shape('round',...a),ball=(...a)=>shape('ball',...a)
function pole(a,b,r,c,m='flat'){
 const [x,y,z]=a,[u,v,w]=b,l=Math.hypot(x-u,y-v,z-w)
 round((x+u)/2,(y+v)/2,(z+w)/2,r,l,r,c,m,Math.acos((v-y)/l),Math.atan2(u-x,w-z))
}
function wall(x,z,w,d,a=0){
 const p=new V(x,0,z).applyMatrix4(world),yaw=frame.rotation.y+a
 walls.push({x:p.x,z:p.z,w:w/2,d:d/2,c:Math.cos(yaw),s:Math.sin(yaw)})
}
function flush(){
 for(const [key,items] of batches){
  const [g,m]=key.split('/'),mesh=new T.InstancedMesh(geo[g],mats[m],items.length)
  items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
  mesh.receiveShadow=m!=='glow'
  mesh.castShadow=!['glow','soil','moss','shade','blade'].includes(m)
  scene.add(mesh)
 }
 batches.clear()
}
function canvasMap(size,paint){
 const el=document.createElement('canvas')
 el.width=el.height=size;paint(el.getContext('2d'),size)
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
mats.shade=new T.MeshBasicMaterial({map:canvasMap(64,(ctx,n)=>{
 const g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#180e0499');g.addColorStop(1,'#1d100000');ctx.fillStyle=g;ctx.fillRect(0,0,n,n)
}),transparent:true,depthWrite:false})
function shade(x,z,w,d){shape('leaf',x,.026,z,w,d,1,0xffffff,'shade',-PI/2)}


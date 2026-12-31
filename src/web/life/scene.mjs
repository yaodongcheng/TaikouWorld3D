import * as T from 'three'
import {createViewRig} from '@astra/engine/controls'
import {createPoseWriter,samplePose,mixPose} from '@astra/engine/animation'
import {decodeSheet as decode} from '../shared/character-render.mjs'
import {placeCharacterCamera} from '../shared/character-control.mjs'
import {model} from '../sim/actors.mjs'
import {unpackTokichiro} from '../career/traveller.js'
import {districtWind} from './breeze.mjs'
import {fitSleeves} from './sleeves.mjs'
import {quarter} from '../sortie/quarter.mjs'
import {floorHeight} from '../towns/plan.mjs'
import {blocked} from '../towns/walk.mjs'

function obstruction([x,y],[u,v],d){
  for(let t=.32;t<d;t+=.08)if(blocked(x+t*u,y+t*v,true,.12,true))return Math.max(.65,t-.18)
  return d
}
const groundAt=a=>floorHeight(a.x,a.y)+(a.y>30?.037:a.x< -5&&Math.abs(a.y-2.8)<1.56?.055:0)
// A lived-in rear room behind the open street front. The mattress stays to the side of the door axis.
function furnish(scene,atlas){
  const grain=atlas.clone()
  grain.repeat.set(.42,.41);grain.offset.set(.01,.52);grain.needsUpdate=true
  const wood=new T.MeshStandardMaterial({color:0x875b43,roughness:.88,map:grain})
  const straw=new T.MeshStandardMaterial({color:0xf6d79c,roughness:.96,map:grain})
  const quilt=new T.MeshStandardMaterial({color:0x426684,roughness:.92,map:grain})
  function box(x,y,z,w,h,d,material){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),typeof material==='number'?new T.MeshStandardMaterial({color:material}):material)
    mesh.position.set(x,y,-z);mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh)
  }
  for(let j=0;j<6;j++){
    box(-9.64+j*.87,.015,2.8,.859,.06,3.16,straw)
    box(-10.064+j*.87,.048,2.8,.04,.012,3.16,0x39352b)
  }
  for(const side of [-1,1]){
    const z=2.8+side*1.12
    box(-9.98,1.39,z,.09,2.85,.94,0xe4d0a6)
    for(let j=-2;j<3;j++)box(-9.91,1.38,z+j*.216,.06,2.7,.032,wood)
    for(let j=0;j<7;j++)box(-9.89,.22+j*.39,z,.064,.034,.95,wood)
  }
  box(-7.87,.095,3.84,2.34,.12,1.09,0xc8bfa1)
  box(-7.62,.186,3.84,1.8,.12,1.15,quilt)
  for(let i=0;i<4;i++)box(-8.4+.485*i,.25,3.84,.018,.009,1.1,0x9b917b)
  box(-8.82,.21,3.84,.31,.13,.63,0xe6dcc3)
  box(-7.14,.32,1.66,1.38,.11,.65,wood)
  for(const dx of [-.59,.59])box(-7.14+dx,.16,1.66,.07,.32,.57,wood)
  for(let i=0;i<3;i++)box(-7.4+i*.03,.4+i*.047,1.65,.39,.044,.29,i===1?0xb39969:0x22354c)
}
async function residents(scene,pack,texture,breeze){
  const {hero,clips,parents}=pack,bind=decode(pack.bind)
  const meshes=new Map()
  const traveller={rows:unpackTokichiro(hero.mesh),stride:24,alpha:.38,
    groups:[{map:hero.color,faces:Uint32Array.from(decode(hero.mesh.indices,Uint16Array))}]}
  for(const clip of Object.values(clips))clip.data=decode(clip.data)
  const skins={}
  await Promise.all(['hero','oda','foot','0840','0806','0808','0810','0868'].map(async id=>{
    const source=id==='hero'?traveller:pack[id]
    skins[id]=await model(source,texture)
  }))
  function create(a){
    const {geom,materials,floor}=skins[a.model]
    const mesh=new T.SkinnedMesh(geom,materials),rig=new T.Skeleton(parents.map(()=>new T.Bone()))
    mesh.bind(rig,new T.Matrix4());mesh.bindMode=T.DetachedBindMode
    mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=true
    if(a.model==='0868')mesh.scale.setScalar(1/1.08)
    const sleeves=fitSleeves(mesh,a.model,breeze.wind,true)
    let fresh=true
    scene.add(mesh)
    rig.update=()=>{if(rig.boneTexture)rig.boneTexture.needsUpdate=true}
    const writer=createPoseWriter(parents,bind)
    const idle=new Float32Array(56*7),stride=idle.slice(),pose=idle.slice()
    let phase=a.x*.23+12,blend=0,travel=0,x=a.x,y=a.y,yaw=a.heading
    return (dt,visible,speaking)=>{
      mesh.visible=visible
      if(!visible){fresh=true;x=a.x;y=a.y;return}
      const step=Math.hypot(a.x-x,a.y-y)
      travel+=step
      x=a.x;y=a.y
      const delta=a.heading-yaw
      yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*13))
      phase+=dt
      blend=T.MathUtils.damp(blend,step>.0005?1:0,16,dt)
      samplePose(idle,clips[0].data,clips[0].n,phase*30,true)
      samplePose(stride,clips[30].data,clips[30].n,travel/1.55*clips[30].n,true)
      mixPose(pose,idle,stride,blend)
      writer.write(rig.boneMatrices,0,pose)
      mesh.position.set(a.x,groundAt(a)+floor(rig.boneMatrices),-a.y)
      mesh.rotation.y=yaw
      mesh.rotation.x=speaking?.012*Math.sin(phase*5):0
      sleeves?.(dt,fresh||step>.65)
      fresh=false
    }
  }
  return (game,dt)=>{
    for(const a of Object.values(game.area.people)){
      if(!meshes.has(a.id))meshes.set(a.id,create(a))
      const dx=a.x-game.player.x,dy=a.y-game.player.y
      meshes.get(a.id)(dt,dx*dx+dy*dy<365,a.role===game.area.text?.role&&game.area.phase==='dialogue')
    }
  }
}
export async function townScene(canvas,{craft,ground,actors}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:false})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,16/9,.045,140)
  const loader=new T.TextureLoader(),texture=async url=>{
    const map=await loader.loadAsync(url);map.colorSpace=T.SRGBColorSpace;return map
  }
  const breeze=districtWind(scene)
  const [draw,atlas,...materials]=await Promise.all([residents(scene,actors,texture,breeze),...[craft,...ground].map(url=>loader.loadAsync(url))])
  const {gate,cutaway,water}=quarter(scene,atlas,materials,renderer,'instanced',breeze)
  gate.visible=false;furnish(scene,atlas)
  const keyLight=new T.DirectionalLight(0xffe5cb,1.1)
  scene.add(keyLight,keyLight.target)
  function resize(){
    const width=Math.min(1920,Math.round(canvas.clientWidth*devicePixelRatio))
    renderer.setSize(width,Math.round(width*9/16),false)
  }
  resize();addEventListener('resize',resize)
  let rig,mode,character,enteringHome=false
  function reset(yaw,a,indoor){
    const shoulder=indoor?.12:.38,distance=indoor?2.15:3.45
    if(a){
      let best=-Infinity,chosen=yaw
      for(const offset of [0,.45,-.45,.9,-.9,1.4,-1.4,Math.PI]){
        const angle=yaw+offset,c=Math.cos(angle),s=Math.sin(angle)
        const room=obstruction([a.x+shoulder*s,a.y-shoulder*c],[-c,-s],distance)
        const score=room-.65*Math.abs(offset)
        if(score>best){chosen=angle;best=score}
      }
      yaw=chosen
    }
    rig=createViewRig({yaw,pitch:indoor?.21:.17,height:indoor?1.12:1.33,distance,shoulder,obstruction})
  }
  reset(Math.PI/2)
  function direct(game,dt){
    const a=game.player,b=game.partner,s=game.area
    const h=groundAt(a),which=s.phase
    if(character!==a.id){
      character=a.id
      reset(game.place==='自宅'?Math.PI:Math.atan2(-Math.cos(a.heading),Math.sin(a.heading)),a,game.place==='自宅'||game.place==='御殿')
    }
    // Keep movement camera-relative until the stick is released. A wall can compress
    // the outdoor boom to a near-vertical view in this narrow room.
    if(game.place!=='自宅')enteringHome=false
    else if(!enteringHome&&!a.moving&&which==='free'){
      enteringHome=true
      if(obstruction([a.x,a.y],[-Math.cos(rig.yaw),-Math.sin(rig.yaw)],2.15)<1.65)
        reset(Math.PI,a,true)
    }
    if(mode!==which)rig.reset()
    mode=which
    let fov=49
    if(which==='dialogue'&&game.frame>=30&&game.frame<=35){
      camera.position.set(-.05,h+1.93,-6.85)
      camera.lookAt(.12,h+1.06,-10.82);fov=35
    }else if(which==='dialogue'&&game.frame===14){
      camera.position.set(1.31,h+1.85,-29.03)
      camera.lookAt(-1.05,h+1.02,-32.39);fov=38
    }else if(which==='reminder'||which==='awake'){
      camera.position.set(-5.15,1.52,-2.21)
      camera.lookAt(-7.85,1.14,-3.03);fov=49
    }else if(b){
      const d=Math.hypot(b.x-a.x,b.y-a.y)||1
      const u=(b.x-a.x)/d,v=(b.y-a.y)/d
      const gap=Math.max(1.05,Math.min(2.35,3.45-d))
      const side=game.place==='自宅'?.56:1.06
      camera.position.set(a.x-u*gap+v*side,h+1.64,-a.y+v*gap+u*side)
      camera.lookAt(b.x-v*.73,groundAt(b)+1.22,-b.y-u*.73)
      fov=40
    }else if(which==='dialogue'){
      camera.position.set(a.x+.91,h+1.53,-a.y-2.15)
      camera.lookAt(a.x,h+1.28,-a.y);fov=39
    }else{
      const view=rig.step(dt,[a.x,a.y,h])
      view.eye[2]=Math.min(view.eye[2],h+2.48)
      placeCharacterCamera(camera,view)
    }
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    keyLight.position.copy(camera.position);keyLight.position.y+=1.6
    keyLight.target.position.set(a.x,h+1,-a.y)
    camera.updateMatrixWorld()
    cutaway(a,camera.position,false,game.place==='御殿')
  }
  function bearing(target,height=2.14){
    const point=new T.Vector3(target.x,groundAt(target)+height,-target.y)
    const local=point.clone().applyMatrix4(camera.matrixWorldInverse)
    point.project(camera)
    if(local.z<0&&Math.abs(point.x)<.79&&Math.abs(point.y)<.58)
      return {x:50+50*point.x,y:50-50*point.y,angle:0}
    // A point behind the camera must not mirror horizontally on projection.
    const theta=Math.atan2(local.x,local.z)
    return {x:50+33*Math.sin(theta),y:50+25*Math.cos(theta),angle:-theta}
  }
  return {breeze,bearing,move:(x,y)=>rig.move(x,y),look:(x,y)=>rig.look(x,y),zoom:k=>rig.zoom(k),
    async render(game,dt){
      breeze.step(dt)
      draw(game,dt);direct(game,dt)
      await cutaway.pages.update(camera,canvas.height)
      water?.(dt,camera)
      renderer.render(scene,camera)
    }}
}

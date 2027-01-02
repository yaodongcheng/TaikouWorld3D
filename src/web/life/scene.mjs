import * as T from 'three'
import {createViewRig} from '@astra/engine/controls'
import {createFocusTracker} from '@astra/engine/focus'
import {samplePose} from '@astra/engine/animation'
import {fitHumanClip,standardHuman,skinnedCharacter,decodeSheet as decode} from '../shared/character-render.mjs'
import {placeCharacterCamera,shoulderCamera} from '../shared/character-control.mjs'
import {districtWind} from './breeze.mjs'
import {fitSleeves} from './sleeves.mjs'
import {model,fittedModel} from '../sim/actors.mjs'
import {characterPose,characterOverlay,checkCharacterClips} from '../../combat/character-pose.mjs'
import {characterAudio} from '../../combat/character-audio.mjs'
import {characterLayers,characterClips} from '../../combat/character-motion.mjs'
import {fieldCombat} from '../../combat/pose.mjs'
import {fieldControl} from './field-control.mjs'
import {fieldGear} from './field-gear.mjs'
import {unpackTokichiro} from '../career/traveller.js'
import {quarter} from '../sortie/quarter.mjs'
import {floorHeight,houses} from '../towns/plan.mjs'
import {townscape} from '../towns/machiya.mjs'
import {createDistrict} from 'kiyosu-district'
import {bridgeMarket} from './district.mjs'
import {blocked} from '../towns/walk.mjs'

function classicObstruction([x,y],[u,v],d){
  for(let t=.32;t<d;t+=.08)if(blocked(x+t*u,y+t*v,true,.12,true))return Math.max(.65,t-.18)
  return d
}
const classicGround=a=>floorHeight(a.x,a.y)+(a.y>30?.037:a.x< -5&&Math.abs(a.y-2.8)<1.56?.055:0)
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
// Street-facing rice counter at the existing west-facing store. Keep the
// merchant behind the counter and the weighing station beside the passage.
function riceCounter(scene,atlas){
  const lot=houses.find(l=>l.id==='rice-store')
  if(!lot)return
  const root=new T.Group()
  root.position.set(lot.x-lot.depth/2,floorHeight(lot.x-lot.depth/2,lot.y),-lot.y)
  root.rotation.y=-Math.PI/2
  scene.add(root)
  const wood=new T.MeshStandardMaterial({color:0x895738,roughness:.94})
  const trim=new T.MeshStandardMaterial({color:0x4c3023})
  const rope=new T.MeshStandardMaterial({color:0x79512e})
  const mat=atlas.clone()
  mat.wrapS=mat.wrapT=T.RepeatWrapping;mat.repeat.set(.19,.16);mat.needsUpdate=true
  const straw=new T.MeshStandardMaterial({color:0xf4ce84,map:mat,roughness:.96})
  const add=(geom,m,x,y,z)=>{
    const a=new T.Mesh(geom,m);root.add(a);a.position.set(x,y,z)
    a.castShadow=a.receiveShadow=true
    return a
  }
  const board=(x,y,z,w,h,d,m=wood)=>add(new T.BoxGeometry(w,h,d),m,x,y,z)
  const bale=new T.CylinderGeometry(.235,.235,.68,20)
  const cord=new T.TorusGeometry(.237,.016,5,24)
  for(const side of [-1,1]){
    board(side*1.73,.14,1.18,1.58,.26,1.16,trim)
    for(let row=0;row<3;row++)for(let i=0;i<3-row;i++)for(const z of [.94,1.46]){
      const x=side*1.73+(i-(2-row)/2)*.52,y=.52+row*.435
      add(bale,straw,x,y,z).rotation.x=Math.PI/2
      for(const offset of [-.19,.19])add(cord,rope,x,y,z+offset)
    }
  }
  board(0,.46,1.63,1.92,.92,.54,trim)
  for(let i=-5;i<=5;i++)board(.17*i,.48,1.91,.157,.8,.04)
  board(0,.97,1.63,2.03,.11,.72)
  board(-.59,1.15,1.65,.39,.25,.35)
  board(-.59,1.28,1.65,.34,.015,.30,new T.MeshStandardMaterial({color:0xffedc8}))
  for(const x of [-2.5,2.5])board(x,1.28,1.66,.085,2.56,.085,trim)
  const cloth=document.createElement('canvas');cloth.width=1024;cloth.height=160
  const ctx=cloth.getContext('2d')
  ctx.fillStyle='#293d49';ctx.fillRect(0,0,1024,160)
  ctx.fillStyle='#ecdcb2';ctx.fillRect(0,139,1024,4)
  ctx.font='bold 104px KaiTi,serif';ctx.textAlign='center'
  for(const [i,c] of ['米','屋','米','屋'].entries())ctx.fillText(c,128+i*256,108)
  for(const x of [256,512,768])ctx.clearRect(x-4,24,8,136)
  const sign=new T.CanvasTexture(cloth);sign.colorSpace=T.SRGBColorSpace
  board(0,2.60,1.64,5.24,.09,.09,trim)
  add(new T.PlaneGeometry(5.04,.71),new T.MeshStandardMaterial({map:sign,side:T.DoubleSide,alphaTest:.5}),0,2.24,1.67)
}
async function residents(scene,pack,groundAt,texture,breeze,gear,play){
  const audio=characterAudio(pack.audio,play)
  const {hero,clips,parents}=pack,bind=decode(pack.bind)
  const meshes=new Map()
  const traveller={name:hero.model,pieces:hero.pieces,headFit:hero.headFit,rows:unpackTokichiro(hero.mesh),stride:24,alpha:.38,
    groups:[{map:hero.color,faces:Uint32Array.from(decode(hero.mesh.indices,Uint16Array))}]}
  for(const clip of Object.values(clips))clip.data=decode(clip.data)
  checkCharacterClips(clips,parents)
  const events=[],states=new Map(),preview=new Map()
  const control=fieldControl(fieldCombat({...clips},parents),(id,event)=>{
    events.push({...event,actor:id})
    if(events.length>24)events.shift()
  },audio)
  const skins={}
  await Promise.all(['hero','oda','foot','0840','0810','0868','0806','0808',...Object.keys(pack.people)].map(async id=>{
    const source=id==='hero'?traveller:pack.people[id]??pack[id]
    skins[id]=await model(source,texture)
  }))
  const dress=gear.wardrobe(skins)
  const skinOf=a=>Object.hasOwn(pack.people,a.id)?a.id:a.model
  function create(a){
    // Rebind by person even for saves that still carry a generic costume id.
    const skin=skinOf(a)
    let suit=dress({...a.equipment,body:skin})
    let body=fittedModel(suit)
    const {mesh,rig,writer}=skinnedCharacter(T,parents,bind,body)
    if(skin==='0868')mesh.scale.setScalar(1/1.08)
    const humanPose=writer.rig.rest.slice()
    const cloth=()=>fitSleeves(mesh,suit.bySlot.torso?
      suit.bySlot.torso[0].skin.name==='a01_1996'?'hero':null:skin,breeze.wind,true)
    let sleeves=cloth()
    let fresh=true
    scene.add(mesh)
    const animate=characterPose(clips,a.x*.23+12)
    const overlay=characterOverlay(parents),focus=createFocusTracker({eyes:[0,0],head:[.83,.38]})
    let lastOwner=null,tracking=false
    let phase=a.x*.23+12,x=a.x,y=a.y,yaw=a.heading
    return (dt,visible,speaking,controlled,pitch,request,listener)=>{
      if(suit.selection.clothes!==a.equipment.clothes){
        const next=dress({...a.equipment,body:skin}),replacement=fittedModel(next)
        if(mesh.geometry!==body.geom)mesh.geometry.dispose()
        if(suit.changedClothes)body.geom.dispose()
        suit=next
        body=replacement
        mesh.geometry=body.geom
        mesh.material=body.materials
        sleeves=cloth()
        fresh=true
      }else if(suit.selection.melee!==a.equipment.melee||suit.selection.ranged!==a.equipment.ranged)
        suit=dress({...a.equipment,body:skin})
      mesh.visible=visible
      if(!visible){audio.reset(a);preview.delete(a.id);fresh=true;x=a.x;y=a.y;return}
      const step=Math.hypot(a.x-x,a.y-y)
      x=a.x;y=a.y
      const delta=a.heading-yaw
      yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*13))
      phase+=dt
      const view=animate(dt,step,controlled?control:null,pitch)
      audio.stride(a,step>.75?null:view.stride)
      if(view.controlled)gear.attach(mesh,writer,view,suit)
      else{
        if(controlled)gear.hide()
        writer.write(rig.boneMatrices,0,view.pose)
      }
      const lift=view.state.lift??0
      mesh.position.set(a.x,groundAt(a)+body.floor(rig.boneMatrices)+lift,-a.y)
      mesh.rotation.y=yaw
      mesh.rotation.x=speaking?.012*Math.sin(phase*5):0
      const {base,weapon,recovery}=view.state.motion
      const busy=weapon!=='empty'||!base.startsWith('ground/')||!!recovery||view.lowering
      if(fresh||lastOwner!==controlled||busy||step>.75){
        overlay.reset();focus.reset();tracking=false
        preview.delete(a.id)
      }
      request??=preview.get(a.id)
      lastOwner=controlled
      let detail=null
      let humanFrame=null
      if(!busy&&request?.human){
        const clip=request.human
        humanFrame=Math.min(clip.n-1,clip.cursor)
        samplePose(humanPose,clip.data,clip.n,humanFrame)
        writer.writeHuman(rig.boneMatrices,0,humanPose)
        if(clip.centres){
          clip.fit??=fitHumanClip(T,writer,parents,bind,clip.centres)
          clip.fit(rig.boneMatrices)
        }
        mesh.position.y=groundAt(a)+body.floor(rig.boneMatrices)+lift
        clip.cursor+=dt*clip.fps
        if(clip.cursor>=clip.n)preview.delete(a.id)
      }else if(!busy){
        // Only a speaking NPC automatically looks at the listener. Explicit
        // staging requests are transient, in Three's Y-up world coordinates.
        const target=request?.lookAt??(speaking&&!controlled?
          [listener.x,groundAt(listener)+1.57,-listener.y]:null)
        let gaze
        if(target||tracking){
          const p=mesh.position
          const dx=target?.[0]-p.x,dz=target?.[2]-p.z
          const front=target&&(dx*Math.sin(yaw)+dz*Math.cos(yaw))>-.25*Math.hypot(dx,dz)
          const follow=focus.step(dt,[p.z,p.x,p.y+1.57*mesh.scale.x],yaw,
            front?[target[2],target[0],target[1]]:null,'head')
          tracking=follow.weight>.001||Math.abs(follow.head.yaw)+Math.abs(follow.head.pitch)>.001
          if(tracking)gaze={...follow.head,weight:follow.weight}
        }
        if(request||gaze||overlay.active){
          detail=overlay.apply(view.pose,dt,{
            position:mesh.position.toArray(),rotation:mesh.quaternion.toArray(),scale:mesh.scale.x
          },{...request,gaze})
          if(detail)writer.write(rig.boneMatrices,0,view.pose)
        }
      }
      gear.atRest(mesh,writer,suit,controlled)
      states.set(a.id,{rig:writer.rig.hash,bones:rig.bones.length,humanFrame,equipment:suit.selection,controlled:view.controlled,...view.state.motion,overlay:detail,
        origin:mesh.position.toArray(),yaw,scale:mesh.scale.x})
      sleeves?.(dt,fresh||step>.65)
      fresh=false
    }
  }
  function draw(game,dt,pitch,requests){
    states.clear()
    for(const a of Object.values(game.area.people)){
      if(a.outside&&!meshes.has(a.id))continue
      if(!meshes.has(a.id))meshes.set(a.id,create(a))
      const dx=a.x-game.player.x,dy=a.y-game.player.y
      meshes.get(a.id)(dt,!a.outside&&dx*dx+dy*dy<(createDistrict?10000:365),a.role===game.area.text?.role&&['dialogue','dispatch'].includes(game.area.phase),
        game.player===a,pitch,requests?.get(a.id),game.player)
    }
    for(const id of preview.keys())if(!states.has(id))preview.delete(id)
  }
  // Local inspector only. Resolve all parts before touching the person.
  draw.outfit=(a,selection)=>{
    const body=skinOf(a)
    if(!skins[body]?.pieces)return false
    const clothes=selection===null?undefined:Object.freeze({...a.equipment.clothes,...selection})
    try{dress({...a.equipment,body,clothes})}catch{return false}
    if(clothes)a.equipment.clothes=clothes
    else delete a.equipment.clothes
    return true
  }
  draw.preview=(id,request)=>{
    if(request==null)return preview.delete(id)
    if(!states.has(id))return false
    // The existing local inspector can now audition a calibrated motion
    // directly. Playback ends on a combat interruption, teleport or handoff.
    if(request.human){
      const {hash,data,fps,centres}=request.human
      if(centres&&(!Array.isArray(centres)||centres.length!==68||!centres.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))))return false
      if(hash!==standardHuman.rig.hash||!Number.isFinite(fps)||fps<=0||fps>240||
         !Array.isArray(data)||!data.length||data.length%476||data.length>476*3600||
         !data.every(Number.isFinite))return false
      const keys=Float32Array.from(data)
      if(!keys.every(Number.isFinite))return false
      for(let i=3;i<keys.length;i+=7)if(Math.abs(Math.hypot(...keys.subarray(i,i+4))-1)>.0001)return false
      preview.set(id,{human:{data:keys,fps,centres:structuredClone(centres),n:keys.length/476,cursor:0}})
      return true
    }
    const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
    const {lookAt,left,right}=request
    if(lookAt&&!vector(lookAt))return false
    for(const hand of [left,right])if(hand&&(!vector(hand.point)||
      hand.normal&&(!vector(hand.normal)||!Math.hypot(...hand.normal))))return false
    const hand=r=>r?{point:r.point,normal:r.normal}:null
    preview.set(id,structuredClone({lookAt,left:hand(left),right:hand(right)}))
    return true
  }
  draw.inspect=()=>structuredClone({layers:characterLayers,events,actors:Object.fromEntries(states),
    clips:Object.fromEntries(Object.entries(characterClips).map(([key,id])=>[key,{id,frames:clips[id].n}]))})
  draw.control=control
  return draw
}
// Feed real skinned character silhouettes and the dwelling into the study's
// personDepth pass. Query the bound attachment through WebGL, not Three internals.
function districtShadows(renderer,scene,toLocal,native){
  const gl=renderer.getContext()
  const depth=new T.DepthTexture(1024,1024,T.UnsignedIntType)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const target=new T.WebGLRenderTarget(1024,1024,{depthTexture:depth})
  const shadow=new T.OrthographicCamera(-11,11,11,-11,.1,60)
  const material=new T.MeshDepthMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2})
  const matrix=new T.Matrix4()
  const [east,north,up]=native.light
  return a=>{
    shadow.position.set(a.x+east*28,up*28,-a.y-north*28)
    shadow.lookAt(a.x,0,-a.y)
    renderer.setRenderTarget(target)
    renderer.clear()
    scene.overrideMaterial=material
    renderer.render(scene,shadow)
    scene.overrideMaterial=null
    const texture=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
    renderer.setRenderTarget(null)
    matrix.multiplyMatrices(shadow.projectionMatrix,shadow.matrixWorldInverse).multiply(toLocal)
    return {matrix:matrix.elements,texture}
  }
}

export async function townScene(canvas,{craft,ground,actors},play){
  const native=createDistrict?await createDistrict(canvas):null
  const renderer=new T.WebGLRenderer({canvas,antialias:!native,preserveDrawingBuffer:false})
  const dwelling=houses.find(l=>l.id===document.documentElement.dataset.dwelling)
  const district=native&&bridgeMarket(native,dwelling)
  const groundAt=district?.ground??classicGround,obstruction=district?.obstruction??classicObstruction
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,16/9,native?.08:.045,native?670:140)
  // Study coordinates are east, north, up. Characters are east, up, south.
  const toLocal=new T.Matrix4().makeRotationX(-Math.PI/2)
  const vp=new T.Matrix4(),dir=new T.Vector3()
  if(native){
    toLocal.setPosition(-district.east,0,district.north)
    renderer.autoClear=false
    scene.add(new T.HemisphereLight(0xfff3df,0x99806a,2.05))
  }
  const shadows=native&&districtShadows(renderer,scene,toLocal,native)
  const loader=new T.TextureLoader(),texture=async url=>{
    const map=await loader.loadAsync(url);map.colorSpace=T.SRGBColorSpace;return map
  }
  const breeze=districtWind(scene)
  const gear=fieldGear(scene,actors.clips,groundAt,obstruction,actors.parents)
  const [draw,atlas,...materials]=await Promise.all([residents(scene,actors,groundAt,texture,breeze,gear,play),...[craft,...ground].map(url=>loader.loadAsync(url))])
  const {gate,cutaway,water}=native?{cutaway:townscape(scene,atlas,'full',[dwelling])}:quarter(scene,atlas,materials,renderer,'instanced',breeze)
  if(gate){
    gate.visible=false
    furnish(scene,atlas)
    riceCounter(scene,atlas)
  }else{
    const room=scene.getObjectByName(dwelling.id)
    room.position.y+=district.rise
    const interior=new T.Group()
    interior.position.y=district.rise
    const base=new T.Mesh(new T.BoxGeometry(dwelling.depth,district.rise,dwelling.width),
      new T.MeshStandardMaterial({color:0x564434,roughness:1}))
    base.position.set(dwelling.x,district.rise/2,-dwelling.y)
    scene.add(base,interior)
    furnish(interior,atlas)
  }
  const keyLight=new T.DirectionalLight(0xffe5cb,1.1)
  scene.add(keyLight,keyLight.target)
  function resize(){
    const width=Math.min(1920,Math.round(canvas.clientWidth*devicePixelRatio))
    renderer.setSize(width,Math.round(width*9/16),false)
  }
  resize();addEventListener('resize',resize)
  const control=draw.control
  const shoulderView=shoulderCamera(obstruction)
  let rig,mode,character,site,enteringHome=false,speedZoom=0,shoulderShift=0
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
    shoulderView.reset()
    speedZoom=shoulderShift=0
    rig=createViewRig({yaw,pitch:indoor?.21:.17,height:indoor?1.12:1.33,distance,shoulder,obstruction})
  }
  reset(Math.PI/2)
  function direct(game,dt){
    const a=game.player,b=game.partner,s=game.area
    const h=groundAt(a),which=s.phase
    const dais=district?91.65:31.35
    const deep=game.place==='御殿'&&a.y>dais+1.25
    if(character!==a.id||site!==a.careerSite){
      site=a.careerSite
      character=a.id
      const facing=site==='town'?(district?-.8:-Math.PI/2):
        game.place==='自宅'?Math.PI:game.place==='御殿'?Math.PI/2:Math.atan2(-Math.cos(a.heading),Math.sin(a.heading))
      const partner=deep&&game.context?.target
      // A seated commander may be at the rear wall when control changes.
      // Frame the nearby visitor on entry, then leave the stick in control.
      const offset=partner?Math.sign(a.x-partner.x)*.86:0
      reset(facing+offset,a,game.place==='自宅'||game.place==='御殿')
    }
    // Keep movement camera-relative until the stick is released. A wall can compress
    // the outdoor boom to a near-vertical view in this narrow room.
    if(game.place!=='自宅')enteringHome=false
    else if(!enteringHome&&!a.moving&&which==='free'){
      enteringHome=true
      if(obstruction([a.x,a.y],[-Math.cos(rig.yaw),-Math.sin(rig.yaw)],2.15)<1.65)
        reset(Math.PI,a,true)
    }
    if(mode!==which){rig.reset();shoulderView.reset()}
    mode=which
    let fov=49
    if(which==='dialogue'&&game.frame>=30&&game.frame<=35){
      camera.position.set(-.05,h+1.93,-6.85)
      camera.lookAt(.12,h+1.06,-10.82);fov=35
    }else if(which==='dialogue'&&game.frame===14){
      if(native){
        camera.position.set(2.94,h+1.84,-91.48)
        camera.lookAt(-.38,h+1.15,-92.92)
      }else{
        camera.position.set(1.31,h+1.85,-29.03)
        camera.lookAt(-1.05,h+1.02,-32.39)
      }
      fov=38
    }else if(which==='reminder'||which==='awake'){
      const rise=district?.rise??0
      camera.position.set(-5.15,1.52+rise,-2.21)
      camera.lookAt(-7.85,1.14+rise,-3.03);fov=49
    }else if(b&&which==='dispatch'&&deep&&b.y>dais-.2){
      // The usual reverse shot can be outside the room when the two
      // positions are swapped. Use the open side of the dais for both.
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2
      const speaker=s.text?.role===a.role?a:b
      camera.position.set(x,h+1.66,-Math.min(a.y,b.y)+2.55)
      camera.lookAt(x+(speaker.x-x)*.17,h+1.21,-y)
      fov=39
    }else if(b&&which==='dispatch'&&s.text?.role===a.role&&game.place==='御殿'){
      // Reverse angle from the same side of the conversation. Stay inside
      // the shallow dais even when the visitor is against the back wall.
      const d=Math.hypot(b.x-a.x,b.y-a.y)||1
      const u=(b.x-a.x)/d,v=(b.y-a.y)/d
      const gap=Math.max(.56,2.5-d)
      camera.position.set(b.x+u*gap+v*1.05,h+1.62,-Math.min(b.y+v*gap-u*1.05,dais+2.35))
      camera.lookAt(a.x+v*.34,h+1.29,-a.y+u*.34)
      fov=39
    }else if(b){
      const d=Math.hypot(b.x-a.x,b.y-a.y)||1
      const u=(b.x-a.x)/d,v=(b.y-a.y)/d
      // At arm's length, shoot across the pair so a shoulder cannot
      // hide the listener. Leave free look and confined interiors alone.
      const close=which==='dispatch'&&game.place!=='御殿'&&game.place!=='自宅'&&d<1.5
      const gap=close?.24:Math.max(1.05,Math.min(2.35,3.45-d))
      const side=close?2.24:game.place==='自宅'?.56:1.06
      const eyeY=a.y-v*gap-u*side
      camera.position.set(a.x-u*gap+v*side,h+1.64,game.place==='御殿'?-Math.min(eyeY,dais+2.35):-eyeY)
      if(close)camera.lookAt((a.x+b.x)/2,groundAt(b)+1.23,-(a.y+b.y)/2)
      else camera.lookAt(b.x-v*.73,groundAt(b)+1.22,-b.y-u*.73)
      fov=40
    }else if(which==='dialogue'){
      camera.position.set(a.x+.91,h+1.53,-a.y-2.15)
      camera.lookAt(a.x,h+1.28,-a.y);fov=39
    }else{
      const view=rig.step(dt,[a.x,a.y,h+.32*(control.state()?.lift??0)])
      view.eye[2]=Math.min(view.eye[2],h+2.48)
      const dir=[Math.cos(rig.yaw),Math.sin(rig.yaw)]
      shoulderView.step(dt,control.aiming,control.close)
      const side=.48+.04*shoulderView.scope
      const point=k=>[a.x+k*dir[1],a.y-k*dir[0]]
      const room=(k,d)=>obstruction(point(k),[-dir[0],-dir[1]],d)
      // The shoulder can end up inside a pillar even when the actor is clear.
      // Find the nearest free sightline without rotating the movement axes.
      const span=3.45-1.56*shoulderView.scope
      let offset=side
      if(room(side,span)<1.3){
        for(const k of [.17,-.18,-.48,.68,-.68]){
          if(room(k,span)>room(offset,span)+.28)offset=k
          if(room(offset,span)>1.5)break
        }
      }
      shoulderShift=T.MathUtils.damp(shoulderShift,offset-side,19,dt)
      const [x,y]=point(side+shoulderShift)
      const distance=room(side+shoulderShift,span)
      if(view.shortening>1.1){
        const [x,y]=point(.38+shoulderShift),distance=room(.38+shoulderShift,2.25)
        const t=Math.min(1,(view.shortening-1.1)/.65)
        const eye=[x-dir[0]*distance,y-dir[1]*distance,h+1.61+distance*.15]
        const center=[x+dir[0],y+dir[1],h+1.45]
        view.eye=view.eye.map((v,i)=>T.MathUtils.lerp(v,eye[i],t))
        view.center=view.center.map((v,i)=>T.MathUtils.lerp(v,center[i],t))
      }
      const gait=control.state()
      speedZoom=T.MathUtils.damp(speedZoom,gait?.sprint?5:gait?.jog?3.5:0,9,dt)
      fov=shoulderView.compose(view,[x,y,h+1.52],rig.yaw,distance,fov+speedZoom)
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
  function look(x,y){
    if(!control.aiming)return rig.look(x,y)
    shoulderView.look(y)
    rig.look(x*.48,0)
  }
  return {breeze,bearing,district,control,gear,inspectAnimation:draw.inspect,previewPose:draw.preview,outfit:draw.outfit,move:(x,y)=>rig.move(x,y),look,zoom:k=>rig.zoom(k),
    // Street rendering sleeps while the map is open. A round trip can
    // return to the same site without rendering any intermediate position.
    leaveSite(){site=null},
    get heading(){return Math.PI/2+rig.yaw},
    get returning(){return shoulderView.weight>0&&!control.aiming},
    shot:()=>({eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),fov:camera.fov,weight:shoulderView.weight}),
    async render(game,dt,requests){
      breeze.step(dt)
      draw(game,dt,shoulderView.pitch,requests);direct(game,dt)
      if(control.aiming)gear.path(game,camera)
      if(game.area.phase==='free')gear.update(dt)
      await cutaway.pages?.update(camera,canvas.height)
      water?.(dt,camera)
      if(native){
        const p=camera.position
        camera.getWorldDirection(dir)
        vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(toLocal)
        const cast=shadows(game.player)
        renderer.resetState()
        native.render(performance.now(),[p.x+district.east,district.north-p.z,p.y],
          Math.atan2(-dir.z,dir.x),Math.asin(dir.y),18/(camera.aspect*Math.tan(camera.fov*Math.PI/360)),vp.elements,cast)
        renderer.resetState()
      }
      renderer.render(scene,camera)
    }}
}

const inverses=bones.map((_,i)=>new M().fromArray(bind,16*i))
import {buildHall} from './hall.js'
import {makeRipples} from './puddles.js'
import {createFX,emitterConfig} from '@astra/engine/fx'
import {makeWorld,dt,W,H,cell,dojoExtent,center,names,types,iceCover,scorch,scorchLife,fireHeat} from './world.js'
const season={value:0},sun=new T.DirectionalLight(0x92c6ff,1.08)
sun.position.copy(keyDirection).multiplyScalar(17)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.1,far:54})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.00028
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
scene.background=new T.Color(0x223855)
scene.fog=new T.FogExp2(0x223855,.033)
const hemisphere=new T.HemisphereLight(0x9bbcf3,0x514552,.61)
scene.add(sun,hemisphere)
climate.key.value.setRGB(.49,.72,1.07)
climate.fill.value.setRGB(.65,.82,1.06)
climate.mistDensity.value=.012
// Keep Emberfall's pose atlas, skin weights and weapon matrices. Per-instance channels
// follow the same push order as body and motion, including after LOD changes.
const fireLamps={value:Array.from({length:4},()=>new T.Vector4())}
const ranks=geos.map(g=>batch(g,false,true)),swords=batch(weapon(0))
const studyGear=studyWeapons(armoryCatalog),drawTether=studyTether()
const grippingBody=armoryCatalog?gripBody():null
let poseAtlasReady=false
crowdTex.onUpdate=()=>{poseAtlasReady=true}
function practiceBlade(joint,length){
  const geometry=weapon(0),data=geometry[0]
  for(let i=0;i<data.length;i+=24){data[i+8]=joint;data[i+2]*=length}
  return batch(geometry)
}
const leftSword=practiceBlade(56,1),leftKnife=practiceBlade(56,.76),rightKnife=practiceBlade(57,.76)
// Keep the masked costume intact. The heavier alternatives share JP56
// skin weights, atlas coordinates and animated depth pass with infantry.
function hallArmor(){
  const [source,triangles]=geos[0]
  const cloth=source.slice()
  for(let i=0;i<cloth.length;i+=24){
    const sheet=cloth[i+16]
    if(sheet===4){
      // Round the infantry jingasa into a lower, wider kabuto bowl.
      const t=Math.max(0,Math.min(1,(cloth[i+1]-1.67)/.22))
      cloth[i]*=1-.19*t
      cloth[i+1]+=.042+.05*t*(1-t)
    }
    if(sheet===7||sheet===6||sheet===8||sheet===4){
      for(let k=0;k<3;k++)cloth[i+k]+=.012*source[i+3+k]
    }
  }
  function layer(slot){
    const faces=[]
    for(let i=0;i<triangles.length;i+=3){
      if(source[triangles[i]*24+16]!==slot)continue
      for(let k=0;k<3;k++){
        const id=triangles[i+k]
        if(source[id*24+16]!==slot)throw Error('Mixed armour material')
        faces.push(id)
      }
    }
    if(!faces.length)throw Error('Missing armour '+slot)
    if(slot!==4)return batch([cloth,new Uint16Array(faces)],false,true)
    const rows=Array.from(cloth)
    const start=rows.length/24
    for(let i=0;i<=40;i++){
      const a=(i/40-.5)*Math.PI
      for(const r of [.225,.225-.043*Math.cos(a)]){
        rows.push(r*Math.sin(a),1.993-r*Math.cos(a),.183+.03*Math.cos(a),
          0,0,1,0,0,11,0,0,0,1,0,0,0,-2,.93,.58,.13,1,0,0,1)
      }
      const k=start+i*2
      if(i)faces.push(k-2,k,k-1,k-1,k,k+1)
    }
    return batch([new Float32Array(rows),new Uint16Array(faces)],false,true)
  }
  // Overlapping rush panels. The same pose texture deforms the upper
  // attachment and lower rows, including in the depth pass.
  function strawCape(){
    const rows=[],faces=[]
    for(let tier=0;tier<3;tier++)for(let i=0;i<86;i++){
      const tone=.77+.15*Math.cos(i*41+tier*9)
      const first=rows.length/24
      for(let j=0;j<=4;j++)for(const side of [-.63,.63]){
        const t=j*.25,v=(tier+1.35*t)/3.35
        const u=((i+side)/85-.5)*2.9
        const y=1.5-.55*v-.046*t*Math.sin(i*57+tier)
        const w=Math.min(1,2*v)
        const x=(.19+.22*Math.min(1,v*2))*Math.sin(u)
        const z=-.05-(.15+.135*v+.044*t)*Math.cos(u)
        rows.push(x,y,z,Math.sin(u),.34,-Math.cos(u),0,0,9,8,0,0,1-w,w,0,0,-2,
          .43*tone,.304*tone,.158*tone,1,0,0,1)
        if(j&&side>0){
          const k=first+j*2
          faces.push(k-2,k,k-1,k-1,k,k+1)
        }
      }
    }
    return batch([new Float32Array(rows),new Uint16Array(faces)],false,true)
  }
  // Five equipment zones in the existing dojo save. Preserve the built-in
  // cloth layers as a single base skin. No inferred meshes from item icons.
  // Tag geometry for inspection in the normal renderer, never the HUD.
  const zones=['head','torso','back','arms','feet']
  const overlays={17:layer(4),19:strawCape(),21:layer(7),23:layer(6),25:layer(8)}
  for(const [id,part] of Object.entries(overlays))part.g.name='armor/'+id
  let dress
  return function fitArmor(armor,worn){
    if(!dress){
      const catalog={body:{base:['base']}}
      for(const [i,ids] of armor.entries())
        catalog[zones[i]]=Object.fromEntries(ids.map(id=>[id,[overlays[id]??id]]))
      dress=characterWardrobe(catalog)
    }
    const selection={body:'base'}
    for(const [i,slot] of zones.entries())if(worn[i]!==-1)selection[slot]=worn[i]
    const suit=dress(selection)
    return {selection:suit.selection,pieces:suit.parts.filter(p=>typeof p==='object')}
  }
}
const equipArmor=hallArmor(),wornPieces=new WeakMap()
for(const b of batches){
  b.states=new T.InstancedBufferAttribute(new Float32Array(4000),4)
  b.burning=new T.InstancedBufferAttribute(new Float32Array(1000),1)
  b.g.setAttribute('heat',b.burning)
  b.g.setAttribute('effects',b.states)
  b.mat.vertexShader='attribute float heat; varying float hot; attribute vec4 effects; varying vec4 mask;\n'+vertexShader.replace('void main(){','void main(){ hot=heat;mask=effects;')
  b.mat.uniforms.fireLamps=fireLamps
  b.mat.fragmentShader='varying float hot; varying vec4 mask; uniform vec4 fireLamps[4];\n'+fragmentShader
    .replace('uniform float layerSnow,layerWet,seconds;','uniform float layerSnow,seconds;')
    .replaceAll('layerWet','mask.x')
    .replace('float d=max(0.,length(cameraPosition',`
      for(int j=0;j<4;j++){
        vec3 lpos=fireLamps[j].xyz-world;
        float radiance=fireLamps[j].w/(1.+dot(lpos,lpos));
        vec3 lampDir=normalize(lpos);
        float spec=pow(max(dot(n,normalize(lampDir+v)),0.),21.);
        rgb+=radiance*vec3(1.,.245,.039)*((base+.034)*(.18+.82*max(0.,dot(n,lampDir)))+(.09+.36*steel)*spec);
      }
      if(mask.y>.001){
        vec2 plane=(local.xy+local.z*vec2(.45,.39))*15.;
        float frost=smoothstep(-.07,.16,mask.y*1.33-.47*world.y+.29*(wear-.52));
        float ice=mottling(plane*.6)*.66+.34*mottling(plane*2.);
        float vein=1.-smoothstep(.0,.037,abs(ice-.53));
        float rim=pow(clamp(1.-nv,0.,1.),2.4);
        vec3 fin=normalize(n+.26*(vec3(mottling(plane),mottling(plane+2.),mottling(plane+5.))-.5));
        float glaze=pow(max(dot(fin,h),0.),48.);
        vec3 crystal=rgb*vec3(.18,.39,.55)+vec3(.029,.16,.31)*(.25+ice)+
          vec3(.43,.9,1.23)*(.83*rim+.44*pow(ice,3.)+.38*vein+.22*max(fin.y,0.))+glaze*3.;
        rgb=mix(rgb,crystal,frost*.94);
      }
      if(hot>.0){
        // The animated surface drives short streaks between the plate edges.
        vec2 seed=vec2(local.x+.68*local.z,local.y-.36*local.z);
        float bed=mottling(seed*5.3);
        vec2 plume=vec2(seed.x*15.,world.y*5.7-4.9*seconds);
        plume.x+=1.35*mottling(plume*.86+bed);
        float eddy=mottling(plume);
        float fine=mottling(plume*3.81+vec2(eddy*2.,seconds*.82));
        float pulse=.47*eddy+.24*fine+.19*bed+.10*wear;
        float flame=smoothstep(.49,.71,pulse);
        float falloff=pow(clamp(1.-nv,0.,1.),2.1);
        rgb*=mix(1.,.28+.53*flame,hot);
        rgb+=hot*(vec3(1.46,.18,.004)*flame+vec3(2.85,1.24,.026)*pow(flame,4.)*cavity+
          vec3(1.73,.34,.006)*falloff*(.24+.7*bed));
      }
      rgb+=mask.z*vec3(.48,.71,1.25)*(.027+1.82*pow(1.-clamp(dot(n,v),0.,1.),3.))*(.73+.23*sin(seconds*34.));
      rgb+=max(0.,mask.w)*vec3(.31,.49,.027)*(.04+.47*pow(1.-clamp(dot(n,v),0.,1.),2.));
      float d=max(0.,length(cameraPosition`)
    .replace(/}\s*$/,'\n#include <colorspace_fragment>\n}')
}
const hallSuits=infantryLoadouts({
  guard:[[ranks[0]],[ranks[1]]],ninja:[[ranks[3]]],...(grippingBody?{grip:[grippingBody]}:{})
},{
  sword:[swords],knife:[rightKnife],leftSword:[leftSword],leftKnife:[leftKnife],
  twoSwords:[swords,leftSword],twoKnives:[rightKnife,leftKnife],
  longShort:[swords,leftKnife],shortLong:[rightKnife,leftSword],...studyGear
})
function hallWeapon(a,w,kamaGrip){
  const key=a.studyGear??a.kit?.key
  if(key)return ['unarmed','common','hit','none'].includes(key)||key==='kama'&&!kamaGrip?'empty':key
  if(!a.ninja)return a.civilian?'empty':'sword'
  if(!battle||battle.camp||w.magic.size&&!w.magic.values().next().value.started)return 'empty'
  if(!a.leftBlade)return a.unarmed?'empty':a.rightKnife?'knife':'sword'
  if(a.unarmed)return a.leftKnife?'leftKnife':'leftSword'
  return a.rightKnife?(a.leftKnife?'twoKnives':'shortLong'):(a.leftKnife?'longShort':'twoSwords')
}
function bodies(w,present=null){
  const displayRows={}
  for(const b of batches)b.g.instanceCount=0
  if(w.study)crate.visible=false
  for(const source of w.study?[w.study]:w.visitors?[...w.people,...w.visitors]:w.people){
    if(source.hidden)continue
    const a=present?present(source):source
    const s=a.status
    if(a.material==='wood'){
      crate.visible=!!a.hp
      crate.position.set(a.x,0,a.z)
      contacts.value[6].set(a.x,a.z,a.hp?1:0)
      wood.emissive.setHex(s.get('burn')?0xaf3307:0)
      continue
    }
    let row
    if(a.duelPose){
      // Keep fixed-step sockets intact for effects. The interpolated draw
      // uses two separate rows of the reserved dynamic pose atlas.
      row=crankStart+(a===source?1:3)+a.team
      if(a.uploaded!==a.poseVersion){
        let pose=a.duelPose
        if(a.studyGear==='kama'&&a.studyClip)
          pose=previewKama(a.kamaRig??=createKamaRig(D.parents,a.kamaPack),pose,a.studyClip,a.studyFrame).pose
        evaluatePose(pose,row)
        if(a.kamaRig&&(a.studyGear??a.kit?.key)==='kama'){
          a.kamaRig.weight.toArray(dataTarget,(row*58+56)*16)
          a.kamaRig.blade.toArray(dataTarget,(row*58+57)*16)
        }
        if(poseAtlasReady)crowdTex.addUpdateRange(row*58*16,58*16)
        crowdTex.needsUpdate=true
        a.uploaded=a.poseVersion
      }
    }else{
      const clip=clips[a.clip]
      row=samplePoseRows(displayRows,clip,a.pose,{loop:true,interpolate:false}).row
      if(a.ninja)row=ninjaPose(a,w,row)
    }
    const poseFrame=battle?.camp?battle.age:w.frame
    if(battle&&a.renderClip!==a.clip){
      a.fromRow=a.row;a.changedAt=poseFrame;a.renderClip=a.clip
    }
    const blend=battle&&!a.duelPose&&a.fromRow!=null?Math.min(1,(poseFrame-a.changedAt+1)/5):1
    a.row=row
    for(let i=0;i<2&&a.id<=3;i++){
      const [x,y,z]=socket(a,6+i)
      contacts.value[(a.id-1)*2+i].set(x,-y,Math.max(.24,1.06-z*1.75))
    }
    const kamaGrip=a.kamaRig?.joints&&(a.studyGear??a.kit?.key)==='kama'
    const grip=kamaGrip||(a.studyGear??a.kit?.key)==='odachi'
    const skin=a.ninja?(grip?'grip':'ninja'):'guard'
    const level=!a.ninja&&camera.position.distanceTo(xyz(a.x,1,a.z))>20?1:0
    const draw=hallSuits[skin][hallWeapon(a,w,kamaGrip)][level]
    const armor=wornPieces.get(source)
    for(const b of armor?.length?[...draw,...armor]:draw){
      const i=b.g.instanceCount
      b.push(a,a.air?.78*Math.sin(pi*a.air/23):a.lift||0,blend<1?a.fromRow:row,row,blend<1?blend:0)
      const wet=s.get('wet'),ice=s.get('ice')
      b.burning.setX(i,$('coat').checked&&s.get('burn')?(b===swords ? .26 : 1):0)
      b.states.setXYZW(i,...($('coat').checked?[wet?Math.min(1,wet.remaining/4):0,
        ice?Math.min(1,(s.time-ice.start)*2+.1):0,s.get('shock')?1:0,s.get('poison')?1:0]:[0,0,0,0]))
    }
  }
  drawTether(w.study??(present?present(w.player):w.player))
  for(const c of w.study?[]:w.copies){
    const b=hallSuits.ninja.empty[0][0],i=b.g.instanceCount,clip=clips[c.clip]
    const {row}=samplePoseRows(displayRows,clip,c.pose,{loop:true,interpolate:false})
    b.push(c,0,row,row,0)
    b.states.setXYZW(i,0,0,0,0);b.burning.setX(i,0)
  }
  for(const b of batches)b.burning.needsUpdate=b.states.needsUpdate=b.body.needsUpdate=b.motion.needsUpdate=true
}
const rest=inverses.map(m=>m.clone().invert()),joint=new M()
function socket(a,i){
  joint.fromArray(dataTarget,(a.row*58+i)*16).multiply(rest[i])
  const p=xyz().setFromMatrixPosition(joint).applyAxisAngle(up,a.yaw)
  return [a.x+p.x,-a.z-p.z,p.y]
}
const xyz=(...v)=>new T.Vector3(...v),up=xyz(0,1,0)
let rand=321
const rnd=()=>((rand=Math.imul(rand,1664525)+1013904223>>>0)/4294967296)
const solid=color=>new T.MeshStandardMaterial({color,roughness:.86})
// Same local material sets as Emberfall, decoded once with the correct color spaces.
const maps=[],surfaces=MATERIALS_JSON
await Promise.all(surfaces.flatMap(set=>['color','normal','armh'].map(async key=>{
  const img=new Image()
  img.src=set[key];await img.decode()
  const texture=new T.Texture(img)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  if(key==='color')texture.colorSpace=T.SRGBColorSpace
  texture.needsUpdate=true
  set[key]=texture
  maps.push(texture)
})))
function pbr(index,color){
  const set=surfaces[index]
  const mat=new T.MeshStandardMaterial({color,map:set.color,normalMap:set.normal,roughnessMap:set.armh})
  mat.normalScale.setScalar(.76)
  return mat
}
const wood=pbr(1,0xffcea1),iron=solid(0x5e5450)
iron.metalness=.78;iron.roughness=.41
const crate=new T.Group()
crate.position.set(1.2,0,-1.22)
scene.add(crate)
const boxGeo=new T.BoxGeometry()
function box(parent,material,x,y,z,w,h,d){
  const mesh=new T.Mesh(boxGeo,material)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
for(let i=0;i<6;i++)box(crate,wood,0,.078+i*.157,0,1,.15,1)
for(const side of [-1,1]){
  box(crate,iron,side*.35,.48,0,.08,.98,1.04)
  box(crate,wood,0,.46,side*.52,1.24,.1,.06).rotation.z=side*.68
}
// Static scenery is batched by primitive. Use a separate random stream for set dressing.
const yard=new T.Group()
scene.add(yard)
const scenery=new Map(),rock=new T.DodecahedronGeometry(1),pine=new T.ConeGeometry(1,1,9)
function place(shape,color,x,y,z,w,h,d,angle=0){
  const list=scenery.get(shape)??[]
  scenery.set(shape,list)
  const matrix=new M().makeRotationY(angle).scale(xyz(w,h,d)).setPosition(x,y,z)
  list.push([matrix,new T.Color(color)])
}
const block=(...args)=>place(boxGeo,...args)
for(let i=-16;i<=16;i++){
  block(0xe4dbcf,i*1.34,.64,-7.2,1.34,1.7,.42)
  block(0x393237,i*1.34,1.55,-7.2,1.34,.16,.67)
  block(0x332833,i*1.34,.8,-6.93,.1,1.66,.12)
  for(let j=0;j<8;j++)block(0x253039,i*1.34+j*.167-.55,1.66,-7.16,.144,.1,.88)
}
for(const s of [-1,1]){
  block(0xff5531,s*2,2.36,-6.36,.36,4.8,.36)
  block(0x272125,s*2,.51,-6.36,.46,1.02,.46)
  block(0x231a21,s*2,4.42,-6.36,.45,.24,.56)
}
block(0xff5531,0,3.67,-6.36,5.9,.24,.28)
block(0xff5531,0,4.64,-6.36,6.58,.34,.46)
block(0x211c24,0,4.89,-6.36,6.92,.18,.66)
block(0x342324,0,4.1,-6.14,.6,.82,.14)
block(0x282f37,0,.1,-16,68,3.5,3)
for(let i=0;i<160;i++){
  const x=rnd()*50-25,z=-9-rnd()*19,h=3+rnd()*10
  block(0x2a2021,x,h*.31,z,.2,h*.68,.2)
  for(let j=0;j<4;j++)place(pine,i%2?0x183c3b:0x193337,x,h*(.36+j*.16),z,h*(.22-j*.035),h*.43,h*(.22-j*.035),i)
}
for(let i=0;i<450;i++){
  const x=rnd()*31-15,z=rnd()*16-8
  if(Math.abs(x)<9.35&&Math.abs(z)<5.75)continue
  const r=.12+rnd()*.65
  place(rock,i%2?0x878f80:0xadaba3,x,.01,z,r,r*.72,r*.89,i)
}
for(const x of [-8.1,-5.6,5.6,8.1]){
  const z=-5.35
  block(0x514c45,x,.42,z,.24,.88,.24)
  block(0x49413a,x,.86,z,.66,.14,.66)
  block(0x28252a,x,1.55,z,.8,.12,.8)
  place(pine,0x333137,x,1.77,z,.54,.4,.54)
  const lantern=box(yard,new T.MeshBasicMaterial({color:new T.Color(5,1.7,.26)}),x,1.18,z,.42,.52,.42)
  lantern.castShadow=false
  const lamp=new T.PointLight(0xff9138,7.5,4.8,1.7)
  lamp.position.set(x,1.16,z+.31);yard.add(lamp)
  for(let k=0;k<3;k++)block(0x422c21,x,1+k*.16,z+.223,.46,.018,.018)
  for(const side of [-1,1])block(0x392927,x+side*.23,1.18,z+.22,.04,.55,.04)
}
for(let i=0;i<740;i++){
  const x=rnd()*23-11.5,z=rnd()*13-6.5
  if(Math.abs(x)<5&&Math.abs(z)<3&&rnd()<.85)continue
  place(rock,[0xff7921,0xffbe4a,0xd94420,0x847336][i%4],x,.006,z,.041,.011,.097,i)
}
for(const [geo,list] of scenery){
  const mesh=new T.InstancedMesh(geo,geo===rock?pbr(2,0xffffff):geo===boxGeo?pbr(1,0xffffff):solid(0xffffff),list.length)
  list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  mesh.castShadow=mesh.receiveShadow=true;yard.add(mesh)
}
const indoors={value:0}
let hall
function setHall(active){
  if(active&&!hall)hall=buildHall(scene,dojoExtent,surfaces[1],season)
  if(hall)hall.root.visible=active
  yard.visible=!active
  indoors.value=active?1:0
  scene.background.set(active?0xb1c6cb:0x223855)
  scene.fog.color.set(active?0x86929e:0x223855)
  scene.fog.density=active?.018:.033
  sun.color.set(active?0xffe4b9:0x92c6ff)
  sun.intensity=active?1.36:1.08
  hemisphere.color.set(active?0xd6e2fb:0x9bbcf3)
  hemisphere.groundColor.set(active?0xbe8160:0x514552)
  hemisphere.intensity=active?1.06:.61
  climate.key.value.setRGB(...(active?[1.2,1.01,.86]:[.49,.72,1.07]))
  climate.fill.value.setRGB(...(active?[.48,.51,.61]:[.65,.82,1.06]))
  sun.position.copy(keyDirection).multiplyScalar(active?28:17)
  const cam=sun.shadow.camera
  const x=active?21:13,y=active?21:12
  Object.assign(cam,{left:-x,right:x,bottom:-y,top:y});cam.updateProjectionMatrix()
}
const bytes=new Uint8Array(W*H*4),field=new T.DataTexture(bytes,W,H)
field.magFilter=field.minFilter=T.LinearFilter
const dischargeBytes=new Uint8Array(W*H)
const dischargeMap=new T.DataTexture(dischargeBytes,W,H,T.RedFormat)
dischargeMap.magFilter=dischargeMap.minFilter=T.LinearFilter
const toxinBytes=new Uint8Array(W*H)
const toxinMap=new T.DataTexture(toxinBytes,W,H,T.RedFormat)
toxinMap.magFilter=toxinMap.minFilter=T.LinearFilter
const liquidBytes=new Uint8Array(W*H*4),filmMap=new T.DataTexture(liquidBytes,W,H)
filmMap.magFilter=filmMap.minFilter=T.LinearFilter
const ripples=makeRipples(W,H,cell)
const waveMap=new T.DataTexture(ripples.slopes,ripples.width,ripples.height,T.RGFormat)
waveMap.minFilter=waveMap.magFilter=T.LinearFilter
waveMap.needsUpdate=true
const groundMat=solid(0xffffff)
const contacts={value:Array.from({length:7},()=>new T.Vector3())}
const mirrorVP={value:new M()},mirrorMap={value:null},impact={value:new T.Vector4(0,0,99,0)}
const showGrid={value:0}
groundMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{indoors,grainMap:{value:surfaces[1].color},field:{value:field},dischargeMap:{value:dischargeMap},toxinMap:{value:toxinMap},filmMap:{value:filmMap},waveMap:{value:waveMap},puddleWind:weatherWind,clock:season,debugGrid:showGrid,mirrorVP,mirrorMap,impact,fireLamps,contacts,slate:{value:surfaces[0].color},rockN:{value:surfaces[0].normal},rockARM:{value:surfaces[0].armh}})
  shader.vertexShader='varying vec2 floorXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloorXZ=vec2(position.x,-position.y);')
  shader.fragmentShader=`
  uniform float indoors;
  uniform sampler2D grainMap,field,dischargeMap,toxinMap,filmMap,waveMap,mirrorMap,slate,rockN,rockARM;
  uniform vec3 contacts[7];
  uniform mat4 mirrorVP;
  uniform vec4 impact,fireLamps[4];
  uniform float clock,debugGrid,puddleWind;
  varying vec2 floorXZ;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float n(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  ${plateShader}
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    vec2 p=floorXZ,uv=p/vec2(${(W*cell).toFixed(2)},${(H*cell).toFixed(2)})+.5;
    vec2 rockUV=p*.245;
    vec3 natural=texture2D(slate,rockUV).rgb;
    vec4 arm=texture2D(rockARM,rockUV);
    vec3 rockNorm=texture2D(rockN,rockUV).xyz*2.-1.;
    float grit=arm.g,stone=clamp(arm.a*.6+n(p*.86)*.4,.1,.95);
    float joint=1.-arm.r;
    vec3 c=natural*vec3(.66,.76,.87)*(.65+.58*stone)*arm.r;
    float wax=0.;
    if(indoors>.5){
      // Offset each board's end grain and wear, with filtered recessed joints.
      float lane=floor(p.x/.268),seed=hash(vec2(lane,67.));
      vec2 board=vec2(p.x/.268,p.y/4.9+seed*3.);
      vec2 gap=min(fract(board),1.-fract(board));
      vec2 edgeFade=smoothstep(vec2(.001),vec2(.015,.001)+fwidth(board)*.52,gap);
      float seam=edgeFade.x*edgeFade.y;
      float stain=hash(floor(board)+13.);
      vec2 grainUV=vec2(p.x*.27+seed,p.y*.09+stain);
      vec3 fibre=texture2D(grainMap,grainUV).rgb;
      float whorl=n(vec2(p.x*4.,p.y*.35));
      float streak=n(vec2(p.x*129.+whorl*3.,p.y*1.03));
      float tone=(.7+seed*.24+stain*.14)*(.81+.32*streak)*(.65+.65*whorl);
      float wear=smoothstep(.08,.6,n(p*vec2(11.,.85)))*n(p*vec2(77.,2.));
      vec3 chestnut=vec3(.125,.059,.032)+vec3(.37,.21,.14)*dot(fibre,vec3(.33));
      float perimeter=max(abs(p.x)-${dojoExtent.x.toFixed(1)},abs(p.y)-${dojoExtent.z.toFixed(1)});
      float shade=mix(1.,.38,smoothstep(-2.8,.4,perimeter));
      // Long shafts of light through the pillars on the garden side.
      float bands=abs(fract((p.y+p.x*.36)/4.)-.5);
      float light=(1.-smoothstep(.42,.5,bands))*(1.-smoothstep(-10.,3.,p.x));
      c=chestnut*tone*(.26+.74*seam)*shade*(.75+.27*wear);
      c+=light*vec3(.13,.115,.084)*tone*seam;
      rockNorm.xy=(rockNorm.xy*.048+vec2(streak-.5,wear-.4)*.06)*seam;
      joint=1.-seam;grit=.18+.26*wear;stone=whorl;
      wax=(.074+.056*seed+.055*wear)*shade;
    }
    // Break up the grid contour at three scales. Low spots fill before dry tile crowns.
    vec2 contour=vec2(n(p*2.4),n(p*2.6+4.))-.5;
    vec2 fine=vec2(n(p*9.1),n(p*8.7+11.))-.5;
    vec2 uvField=mix(uv+(contour*.34+fine*.12+rockNorm.xy*.044)/vec2(${(W*cell).toFixed(2)},${(H*cell).toFixed(2)}),uv,debugGrid);
    float inside=step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
    vec4 f=texture2D(field,uvField)*inside,fluid=texture2D(filmMap,uvField)*inside;
    float grains=n(p*27.3)*.58+n(p*49.)*.42;
    float hollow=.22*(arm.r-.8)+.28*(stone-.46)+.19*(grains-.5)+.21*(n(p*6.4)-.5);
    float threshold=.46+hollow*(1.-debugGrid);
    vec2 drips=p*7.;
    vec2 seed=floor(drips);
    vec2 centre=.22+.56*vec2(hash(seed),hash(seed+76.));
    float bead=1.-smoothstep(.112,.166,length(fract(drips)-centre));
    float spatter=bead*step(.59,hash(seed+13.))*(1.-debugGrid);
    float volume=clamp(fluid.g*1.75,.07,1.);
    float fill=max(max(f.r,f.g),fluid.r);
    float fringe=smoothstep(.025,.47,fill)*.42;
    vec3 liquid=vec3(f.r,f.g,fluid.r);
    vec3 coverage=smoothstep(vec3(threshold-.046),vec3(threshold+.046),
       liquid+step(vec3(.009),liquid)*spatter*.56);
    vec4 k=vec4(coverage.rg,smoothstep(.25,.66,f.b),smoothstep(.29,.67,f.a));
    float blood=coverage.b;
    float deep=clamp((fill-threshold)*1.52+.2*volume-hollow*.73,.04,1.);
    float dist=length(p-impact.xy);
    float pulse=exp(-pow(abs(dist-impact.z*3.3)*8.,2.))*max(0.,1.-impact.z*1.4);
    vec2 wave=vec2(n(p*vec2(4.,11.)-clock*.67),n(p*vec2(7.,17.)+clock*.56))-.5;

    float rings=0.;
    for(int i=0;i<6;i++){
      float d=length(p-contacts[i].xy);
      rings+=sin(d*42.-clock*5.8+wave.x)*exp(-2.8*d)*contacts[i].z;
    }
    wave+=rings*.58;
    vec4 reflected=mirrorVP*vec4(p.x,0.,p.y,1.);
    vec2 rc=reflected.xy/reflected.w*.5+.5;
    vec2 slope=rockNorm.xy*.41;
    vec3 env=texture2D(mirrorMap,rc+wave*(.003+.027*k.g)+slope*mix(.047,.009,k.g)+wave*pulse*.018).rgb;
    float wet=smoothstep(.34,.8,n(p*1.5)+.76*(stone-.51))*.19;
    float rim=pow(1.-normalize(cameraPosition-vec3(p.x,0,p.y)).y,2.);
    float gloss=wet+rim*.38;
    vec3 reflection=env*gloss*(1.-joint)*.54;
    if(indoors>.5){
      vec2 smear=vec2(0.,.009+.01*grit);
      vec3 glossImage=(env*2.+texture2D(mirrorMap,rc+smear).rgb+texture2D(mirrorMap,rc-smear).rgb)*.25;
      reflection=min(glossImage,vec3(2.))*wax*(.42+rim*2.)*(1.-joint);
    }
    float film=n(p*1.56+.16*wave+stone*.39);
    vec3 spectrum=.5+.5*cos(film*14.+vec3(.6,2.3,4.2));
    float oilFilm=pow(1.-deep,.77)*.016+.003;
    // Fresnel reflections retain both the paving and the reflected scene.
    float sheen=.053+.47*rim;
    vec3 thin=c*(.56-.31*deep);
    c*=1.-fringe*.6;
    c=mix(c,thin*vec3(1.,.64,.33)+vec3(.018,.009,.003),k.r);
    reflection=mix(reflection,env*vec3(1.,.77,.53)*(.18+rim*.37)+spectrum*oilFilm+
      vec3(.024,.008,.001)*(.26+stone)*(.62+volume),k.r);
    // A thin clear film above wet paving. Disturbances steer reflected light and the
    // refracted view of the stone, never add white noise or paint the water blue.
    vec2 waterSlope=vec2(0.);
    float waterDepth=0.;
    vec2 curb=vec2(dFdx(f.g),dFdy(f.g));
    vec2 wetDirection=vec2(dot(vec2(dFdx(p.x),dFdy(p.x)),curb),dot(vec2(dFdx(p.y),dFdy(p.y)),curb));
    if(f.g>.001){
      vec3 eye=normalize(cameraPosition-vec3(p.x,0.,p.y));
      vec2 waveStep=1./vec2(textureSize(waveMap,0));
      vec2 disturb=(texture2D(waveMap,uv).rg*255.-128.)/480.;
      vec2 curve=vec2(
        texture2D(waveMap,uv+vec2(waveStep.x,0.)).r-texture2D(waveMap,uv-vec2(waveStep.x,0.)).r,
        texture2D(waveMap,uv+vec2(0.,waveStep.y)).g-texture2D(waveMap,uv-vec2(0.,waveStep.y)).g);
      float focusing=clamp(dot(curve,vec2(1.)), -.58,.58);
      float windForce=min(1.6,abs(puddleWind));
      vec2 windPhase=vec2(clock*sign(puddleWind),clock);
      float swell=n(p*.96+windPhase*vec2(-.42,.16));
      vec2 breeze=vec2(sin(dot(p,vec2(9.7,6.1))-windPhase.x*2.8+contour.y*1.8),
                       cos(dot(p,vec2(17.6,-3.4))-windPhase.x*3.9+contour.x*1.7));
      breeze+=vec2(n(p*vec2(21.,9.)-windPhase),n(p*vec2(14.,31.)+windPhase*1.2))-.5;
      breeze*=windForce*(.28+1.37*swell);
      float level=f.g-threshold+.16*(volume-.7)-.23*(stone-.49);
      waterDepth=smoothstep(-.08,.59,level);
      float lip=1.-smoothstep(.008,.115,abs(level));
      float pool=smoothstep(-.026,.052,level+spatter*.42);
      float edgeWet=smoothstep(.018,.52,f.g);
      float thinLayer=mix(.001,.037,waterDepth)*(.48+.59*volume);
      vec2 meniscus=-wetDirection/(length(wetDirection)+.000001)*lip*.16;
      waterSlope=meniscus+disturb*(.48+.52*waterDepth)+breeze*.0085+.001*wave
        +rockNorm.xy*(.006+.07*lip+.025*(1.-waterDepth));
      vec3 upW=normalize(vec3(waterSlope.x,1.,waterSlope.y));
      vec3 through=refract(-eye,upW,1./1.333);
      vec2 offset=thinLayer*(eye.xz/max(.24,eye.y)+through.xz/max(.25,-through.y));
      vec3 bottom=texture2D(slate,rockUV+offset*.245).rgb*
        vec3(.66,.76,.87)*(.65+.58*stone)*arm.r;
      vec3 transmittance=exp(-vec3(4.8,2.65,1.95)*thinLayer/max(.35,-through.y));
      float fresnel=.0204+.9796*pow(1.-clamp(dot(eye,upW),0.,1.),5.);
      vec3 bounce=reflect(-eye,upW);
      vec4 skyClip=mirrorVP*vec4(vec3(p.x,0.,p.y)+bounce*5.,1.);
      vec2 skyUV=skyClip.xy/skyClip.w*.5+.5;
      vec2 fade=smoothstep(vec2(.0),vec2(.045),min(skyUV,1.-skyUV));
      skyUV=mix(rc,skyUV,fade.x*fade.y);
      vec3 image=texture2D(mirrorMap,skyUV).rgb;
      vec3 transmitted=bottom*transmittance*(.88-.15*waterDepth+.18*(swell-.5))*(1.-fresnel)*(1.-focusing*.7);
      // Broad dusk sky and narrow light on a tilted wave face.
      float skyFacing=clamp(bounce.y,0.,1.);
      float scatter=.46+.54*smoothstep(.22,.84,skyFacing);
      float facing=pow(1.-abs(dot(upW,eye)),3.);
      float roll=clamp(dot(disturb+breeze*.004,normalize(eye.xz+vec2(.0001))),-.24,.24);
      float crest=smoothstep(.007,.092,abs(roll)+.13*abs(focusing));
      vec3 skySpec=vec3(.098,.155,.187)*(.046+facing*.62)*scatter*(.64+.48*waterDepth);
      vec3 waveLight=vec3(.55,.72,.8)*max(0.,-roll+.14*focusing)*(.33+crest*1.17);
      vec3 rimLight=vec3(.31,.47,.57)*lip*max(0.,dot(meniscus,eye.xz))*.59;
      vec3 reflectedWater=image*(1.-.33*crest);
      float filmWeight=clamp(fresnel*1.73+.08,.0,.96);
      c=mix(c,c*.57,edgeWet);
      c=mix(c,transmitted,pool);
      reflection=mix(reflection,reflectedWater*filmWeight+skySpec*.57+waveLight*.76+rimLight*.66,pool);
      k.g=pool;
    }
    vec3 pigment=mix(vec3(.21,.003,.001),vec3(.049,.0003,.0004),deep);
    c=mix(c,(c*vec3(.36,.026,.018)+pigment)*(.42+.58*arm.r),blood);
    reflection=mix(reflection,env*(sheen*.34+.008*grit)+vec3(.014,.0002,.0004)*(.48+grains),blood);
    ${toxinFilm}
    ${frozenFilm}
    // Broken charcoal, cooling crust and small moving hot seams below the volume.
    float edgeNoise=.54*n(p*5.3)+.29*n(p*13.7)+.17*n(p*33.);
    // Residue is independent of live heat. Let the edges and raised stones clear first.
    float trace=fluid.a;
    float fade=clamp(trace/(${scorch.fade/scorchLife}),0.,1.);
    float decay=fade+4.*fade*(1.-fade)*(.48*(edgeNoise-.5)+.34*(.52-stone)+.25*(grains-.5));
    float burnt=smoothstep(.005,.91,decay);
    float afterglow=smoothstep(${scorch.fade/scorchLife},1.,trace);
    float fleck=n(p*63.)*.63+.37*n(p*35.);
    float sparkle=smoothstep(.704,.854,fleck)*smoothstep(.37,.64,edgeNoise);
    float twinkle=.68+.32*sin(clock*6.+grains*56.);
    float live=smoothstep(.50,.98,f.b);
    vec2 flow=p*3.1+vec2(.28,-.41)*clock;
    vec2 warp=vec2(n(flow),n(flow+17.1))-.5;
    vec2 u=p*5.7+warp*1.82+wave*.35;
    float vein=n(u)*.5+n(u*2.1+warp*2.)*.27+n(u*4.83)*.16+n(u*11.2)*.07;
    float fissure=1.-smoothstep(.006,.089,abs(vein-.51));
    float charred=n(p*12.+stone)*.56+.44*n(p*36.);
    float bedHeat=n(p*1.67+warp*.39);
    float hot=live*live*(.05+.95*smoothstep(.39,.78,bedHeat+.38*(vein-.5)));
    float sparks=smoothstep(.35,.8,vein+.28*charred);
    vec3 crust=c*(.048+.27*charred)+vec3(.009,.008,.007)*charred*charred;
    reflection*=1.-burnt*.89;
    c=mix(c,crust,burnt);
    vec3 coal=mix(vec3(.116,.006,.0003),vec3(1.52,.095,.0008),sparks);
    coal+=vec3(3.8,1.23,.012)*fissure*sparks+vec3(7.,2.8,.08)*pow(sparks,8.);
    coal*=hot*mix(.17,1.25,arm.r)*(.28+.72*charred);
    coal+=afterglow*twinkle*sparkle*vec3(8.8,2.15,.21)*(1.-.84*live);
    float charge=fluid.b*(.009+.025*n(p*4.+wave+clock*.67))+
      texture2D(dischargeMap,uv).r*inside*fluid.b*(.19+grains*.26);
    for(int i=0;i<4;i++){
      vec3 d=fireLamps[i].xyz-vec3(p.x,0.,p.y);
      float shine=pow(max(dot(normalize(cameraPosition-vec3(p.x,0.,p.y)),reflect(-normalize(d),normalize(vec3(slope.x*.89,1.,slope.y*.89)))),0.),16.);
      reflection+=vec3(1.,.2,.018)*fireLamps[i].w*(c*.185+shine*(gloss+.05))/(1.+dot(d,d));
    }
    float contactAO=1.;
    for(int i=0;i<7;i++){
      vec2 diff=p-contacts[i].xy;
      float d2=dot(diff,diff);
      float scale=i==6?4.:32.;
      contactAO*=1.-contacts[i].z*(.75*exp(-d2*scale)+.21*exp(-d2*scale*.13));
    }
    reflection*=contactAO;
    diffuseColor.rgb=c*contactAO;
    totalEmissiveRadiance+=reflection+coal+charge*vec3(.17,.51,1.2)+
      vec3(1.,.21,.018)*impact.w*exp(-3.4*dist*dist)*max(0.,1.-impact.z*2.6)*(.13+stone*stone)*(.55+grit);
    vec2 edge=abs(fract(uv*vec2(${W}.,${H}.))-.5);
    totalEmissiveRadiance+=vec3(.04,.24,.23)*debugGrid*step(.46,max(edge.x,edge.y));
    float coating=max(max(k.r,k.g),max(blood,max(k.a,venom)));
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(clamp(.22+grit*.63,.25,.86),mix(.29,.13,deep),coating);
    roughnessFactor=mix(roughnessFactor,mix(.29,.107,waterDepth),k.g);
    roughnessFactor=mix(roughnessFactor,.15+.26*hoar,k.a);
    roughnessFactor=mix(roughnessFactor,.93,burnt);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 tilt=mix(rockNorm.xy*mix(.79,.19,coating),waterSlope,k.g);
    tilt=mix(mix(tilt,iceTilt,k.a),oozeTilt,venom);
    normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.,-tilt.y));
  `)
}
const ground=new T.Mesh(new T.PlaneGeometry(60,60),groundMat)
ground.rotation.x=-pi/2;ground.receiveShadow=true;scene.add(ground)
const channels=[[0,0,0,0],[255,0,0,0],[0,255,0,0],[0,0,255,0],[0,0,0,0],[0,0,0,255],[0,255,0,0],[0,0,0,0],[0,0,0,255],[0,0,0,0],[0,0,0,0]]
function updateField(g){
  if(ripples.consume())waveMap.needsUpdate=true
  if(g.dirty.size){
    for(const i of g.dirty){
      const k=g.kind[i]
      bytes.set(channels[k],4*i)
      toxinBytes[i]=k===10?255:0
      liquidBytes[i*4]=k>=7&&k<=9?255:0
      liquidBytes[i*4+1]=Math.min(255,g.amount[i]*127)
      liquidBytes[i*4+2]=k===6||k===9?255:0
      liquidBytes[i*4+3]=k===3||k===4?255:0
    }
    toxinMap.needsUpdate=filmMap.needsUpdate=field.needsUpdate=true;g.dirty.clear()
  }
  let fieldChanged=false,ashChanged=false
  for(const i of g.active){
    if(g.kind[i]===3){
      // Retain visible tongues while contact can still ignite the character.
      const heat=Math.round(255*(.54+.46*fireHeat(g.ttl[i])))
      if(bytes[i*4+2]!==heat){bytes[i*4+2]=heat;fieldChanged=true}
    }else if(g.kind[i]===5||g.kind[i]===8){
      // Only the appearance interpolates. Collision and reaction use the actual kind.
      const frost=g.ttl[i]>0?Math.round(255*iceCover(g.ttl[i])):255
      if(bytes[i*4+3]!==frost){
        bytes[i*4+3]=frost
        if(g.kind[i]===5)bytes[i*4+1]=255-frost
        fieldChanged=true
      }
    }else if(g.kind[i]===4){
      const ash=Math.round(255*Math.min(1,g.ttl[i]/scorchLife))
      if(liquidBytes[i*4+3]!==ash){liquidBytes[i*4+3]=ash;ashChanged=true}
    }
  }
  if(fieldChanged)field.needsUpdate=true
  if(ashChanged)filmMap.needsUpdate=true
}
function ring(color){
  const mesh=new T.Mesh(new T.RingGeometry(.96,1,80),new T.MeshBasicMaterial({color,transparent:true,opacity:.88,side:T.DoubleSide}))
  mesh.rotation.x=-pi/2
  scene.add(mesh)
  return mesh
}
const cursor=ring(0xffcd79),marker=ring(0x94f4ee),destination=ring(0xffefcd)
const light=new T.PointLight(0xff6b1a,0,6,1.6)
scene.add(light)
const spriteGeo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2)
spriteGeo.index=quad.index
spriteGeo.setAttribute('position',quad.attributes.position)
const styleAttr=new T.InstancedBufferAttribute(new Uint8Array(8192),1).setUsage(T.DynamicDrawUsage)
spriteGeo.setAttribute('spriteStyle',styleAttr)
const spriteBuf=new T.InstancedInterleavedBuffer(new Float32Array(8192*8),8).setUsage(T.DynamicDrawUsage)
for(const [key,offset] of [['posSize',0],['tint',4]])spriteGeo.setAttribute(key,new T.InterleavedBufferAttribute(spriteBuf,4,offset))
const sprites=new T.Mesh(spriteGeo,new T.ShaderMaterial({
  uniforms:{seconds:season,opaqueDepth:{value:null},clipRange:{value:new T.Vector2(camera.near,camera.far)}},
  transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`
    attribute vec4 posSize,tint;
    attribute float spriteStyle;
    flat varying float styleId;
    varying vec2 v;
    varying vec4 color;
    varying vec3 at;
    varying float size;
    void main(){
      vec4 p=modelViewMatrix*vec4(posSize.x,posSize.z,-posSize.y,1.);
      v=position.xy;color=tint;
      styleId=spriteStyle;
      if(spriteStyle==2.){
        p.xy+=vec2((position.y*sin(4.*posSize.z+posSize.x*2.)*.65-position.x*.34)*posSize.w,position.y*posSize.w*.41);
      }
      p.xy+=v*posSize.w*vec2(1.,spriteStyle==1.?1.55:1.);
      size=posSize.w;
      at=(vec4(p.xyz,0.)*viewMatrix).xyz+cameraPosition;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec2 v; varying vec4 color;
    flat varying float styleId;
    varying vec3 at;
    varying float size;
    uniform float seconds;
    uniform highp sampler2D opaqueDepth;
    uniform vec2 clipRange;
    float hash(vec2 x){
      vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec2 pixel=gl_FragCoord.xy/vec2(textureSize(opaqueDepth,0));
      float z=texture2D(opaqueDepth,pixel).r;
      float behind=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
      float gap=behind-1./gl_FragCoord.w;
      if(gap<=0.)discard;
      vec2 q=v;
      bool flame=styleId==1.;
      vec2 p=vec2(at.x+.53*at.z,at.y-.54*at.z);
      vec3 rgb=color.rgb;
      float alpha=color.a*smoothstep(0.,clamp(size*.64,.01,.41),gap);
      if(flame){
        p=p*vec2(6.8,3.85)-vec2(seconds*.7,seconds*5.9);
        float flow=noise(p*.68+noise(p*1.43+seconds));
        float t=.55*noise(p+flow*1.72)+.31*noise(p*2.4+flow)+.14*noise(p*5.2);
        q.x=q.x*(1.24+.48*q.y)+(flow-.5)*.97;
        float fractal=noise(p*8.4+flow*2.+seconds);
        float curl=noise(p*3.7+vec2(flow*3.,-seconds*4.));
        float heat=.8*t+.2*curl-.2*q.y+.085*alpha-.33*dot(q,q)+.28*(fractal-.5);
        rgb=mix(vec3(.74,.054,.003),vec3(1.,.38,.008),smoothstep(.41,.72,heat));
        rgb=mix(rgb,vec3(1.,.968,.60),smoothstep(.71,.96,heat));
        alpha*=.018+smoothstep(.395,.59,heat)*(.44+.56*smoothstep(.16,.77,curl));
      }else if(styleId==3. || (styleId==0.&&size>.18)){
        float density=noise(p*3.-seconds*1.4)*.67+.33*noise(p*8.-seconds*2.1);
        alpha*=smoothstep(.18,.82,density)*.72;
        rgb*=.59+.49*density;
      }
      float f=max(0.,1.-dot(q,q));
      if(flame){rgb*=vec3(2.82,1.25,.53);f=sqrt(f);}
      else if(styleId==4.){
        float r=length(q);
        rgb*=1.5+5.*exp(-13.*r);
        f*=exp(-1.8*r);
      }
      else if(styleId==2. || (styleId==0.&&size<.095))rgb*=vec3(3.1,2.5,2.2);
      else rgb*=vec3(.46,.52,.61);
      gl_FragColor=vec4(rgb,alpha*f*f*smoothstep(.005,.23,at.y));
    }`
}))
const air=new T.Scene()
sprites.frustumCulled=false;air.add(sprites)

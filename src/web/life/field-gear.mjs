import * as T from 'three'
import {strideSpeed} from '../../combat/locomotion.mjs'
import {fieldWeapon} from '../sim/actors.mjs'
import {createLimbIK,mixPose,samplePose} from '@astra/engine/animation'

const upper=Float32Array.from({length:56},(_,i)=>+(i>=8&&i!==22&&i!==23))
const pelvis=Float32Array.from(upper,(_,i)=>+(i<2))
const lower=Float32Array.from(upper,(x,i)=>1-x-pelvis[i])
const aimMask=Float32Array.from(upper,(x,i)=>i<2?1:x)
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)
function rod(parent,radius,color){
  const part=new T.Mesh(new T.CylinderGeometry(radius,radius,1,8),new T.MeshStandardMaterial({color}))
  part.castShadow=true
  parent.add(part)
  return (a,b)=>{
    const line=b.clone().sub(a)
    part.position.lerpVectors(a,b,.5)
    part.scale.y=line.length()
    part.quaternion.setFromUnitVectors(up,line.normalize())
  }
}
function arrow(){
  const item=new T.Group()
  rod(item,.007,0xd4ae72)(vec(0,0,0),vec(0,0,1))
  rod(item,.015,0x434544)(vec(0,0,.97),vec(0,0,1.035))
  for(const side of [-1,1])rod(item,.009,0xeee4cc)(vec(0,.018*side,.04),vec(0,0,.18))
  return item
}

// One equipment rig travels with control. Both weapons use the live pose sockets.
export function fieldGear(scene,clips,ground,obstruction,parents){
  const solve=[18,19].map(bone=>createLimbIK(parents,bone))
  let sockets
  // Preserve the authored striking wrist and the edge path. Correct only the
  // supporting hand, using the two wrist offsets in the ready pose.
  function grasp(pose,writer,side,blade,weight){
    const goal=blade.clone().multiply(sockets[side])
    const elbow=writer.matrices[16+side].slice(12,15)
    const orientation=new T.Quaternion().setFromRotationMatrix(goal).normalize().toArray()
    solve[side](pose,vec().setFromMatrixPosition(goal).toArray(),elbow,{weight,orientation})
    const ready=clips[2000].data
    for(let i=24+side;i<56;i+=2){
      const k=i*7+3
      new T.Quaternion().fromArray(pose,k).slerp(target.fromArray(ready,k),weight).toArray(pose,k)
    }
  }
  const gear=new T.Group(),sword=fieldWeapon(),bow=fieldWeapon(true),nock=arrow()
  const ranged=new T.Group()
  ranged.name='handBow'
  const string=[rod(ranged,.003,0xf3dec0),rod(ranged,.003,0xf3dec0)]
  const mouth=vec(.22,.94,.18),heel=vec(.41,.78,-.78)
  const rest=mouth.clone().lerp(heel,-.075)
  // Centre the curved blade inside the scabbard along its chord, accounting
  // for the offset between the guard and the tip of the shared mesh.
  const chord=vec(.029,0,1).normalize()
  const stowed=new T.Quaternion().setFromUnitVectors(chord,heel.clone().sub(mouth).normalize())
  const sheath=new T.Group()
  gear.add(sheath)
  rod(sheath,.034,0x2e201b)(mouth,heel)
  rod(sheath,.038,0xc6a157)(mouth,mouth.clone().lerp(heel,.026))
  // The guard finishes before the first blade segment in the shared katana mesh.
  const shape=sword.geometry
  const hilt=shape.index.array.findIndex(i=>shape.attributes.position.getZ(i)>.08)
  const gripCount=hilt-hilt%3
  gear.add(sword,ranged)
  ranged.add(bow,nock)
  sword.castShadow=bow.castShadow=true
  const hand=new T.Matrix4(),wrist=new T.Matrix4(),target=new T.Quaternion()
  const layer=new Float32Array(392),last=layer.slice(),from=layer.slice()
  let previousBase,previousWeapon
  let bearer,visible=false,blocked=false,shot=null
  const flights=[]
  function animate(mesh,pose,writer,control,dt,travel,phase,pitch){
    const state=control.state()
    if(!state){gear.visible=false;visible=false;return}
    if(bearer!==mesh){mesh.add(gear);bearer=mesh;visible=false}
    gear.visible=true
    const {aim,sheathe,charge,raise,recoil,guard,cut}=state
    const {base,weapon,frame,baseWeight,weaponWeight,recovery}=state.motion
    let support=cut||guard?1:0
    const lowering=state.motion.lowering&&weaponWeight<.65
    const armed=state.armed&&!lowering
    const draw=state.draw||(!lowering&&state.motion.redraw)
    if(base.startsWith('combat/')||weapon==='blade/ready')pose.set(control.pose.pose)
    else if(base==='ground/run'||base==='ground/jog'){
      const gait=clips[base==='ground/run'?10:20]
      samplePose(pose,gait.data,gait.n,travel*60/strideSpeed(gait),true)
    }
    if(recovery){
      const clip=clips[recovery.id]
      const {ticks}=recovery
      samplePose(layer,clip.data,clip.n,Math.min(clip.n-1,recovery.frame))
      // Root travel was stripped in fieldProfile. The feet take the weight
      // first while the striking hand finishes its arc.
      support=1-T.MathUtils.smoothstep(ticks,8,32)
      mixPose(pose,pose,layer,1-T.MathUtils.smoothstep(recovery.feet,0,1),lower)
      mixPose(pose,pose,layer,1-T.MathUtils.smoothstep(ticks,2,22),pelvis)
      mixPose(pose,pose,layer,support,upper)
    }
    if(frame!==null){
      const clip=clips[150]
      samplePose(layer,clip.data,clip.n,frame)
      // Strip the source retreat. The controller already supplies the vertical
      // arc, leaving authored compression, leg tuck and hip height in the pose.
      layer[0]=layer[2]=0
      layer[1]-=state.lift
      if(armed)mixPose(layer,layer,pose,1,upper)
      pose.set(layer)
    }
    if(draw||sheathe){
      const t=draw||29-sheathe
      samplePose(layer,clips[1006].data,clips[1006].n,Math.max(0,(t-3)*2))
      mixPose(pose,pose,layer,Math.min(1,(29-t)/6),upper)
    }
    if(weapon.startsWith('bow/')){
      const id=weapon==='bow/release'?20002:weapon==='bow/hold'?20001:20000
      const frame=recoil?12-recoil:charge>=1?phase*60:raise*33+charge*6
      samplePose(layer,clips[id].data,clips[id].n,frame,id===20001)
      // The clip turns the pelvis as well as the shoulders. Preserve both,
      // then apply camera pitch in the parent's local frame, not the bow arm.
      const spine=8*7+3
      const parent=new T.Quaternion().fromArray(layer,3).multiply(target.fromArray(layer,10))
      const tilt=new T.Quaternion().setFromAxisAngle(vec(1,0,0),pitch)
      tilt.multiply(new T.Quaternion().setFromAxisAngle(up,-.1))
      tilt.multiply(parent).premultiply(parent.invert())
      target.fromArray(layer,spine).premultiply(tilt).toArray(layer,spine)
      mixPose(pose,pose,layer,1,aimMask)
    }
    if(visible){
      if(base!==previousBase||weapon!==previousWeapon)from.set(last)
      const weight=recovery?1:base.startsWith('combat/')?baseWeight:Math.min(baseWeight,weaponWeight)
      if(weight<1)mixPose(pose,from,pose,weight)
    }
    previousBase=base;previousWeapon=weapon
    if(!sockets){
      writer.write(mesh.skeleton.boneMatrices,0,clips[2000].data.subarray(0,392))
      const inverse=wrist.fromArray(writer.matrices[21]).invert()
      sockets=[18,19].map(i=>inverse.clone().multiply(hand.fromArray(writer.matrices[i])))
    }
    writer.write(mesh.skeleton.boneMatrices,0,pose)
    hand.fromArray(writer.matrices[20]);wrist.fromArray(writer.matrices[21])
    sheath.position.setFromMatrixPosition(new T.Matrix4().fromArray(writer.matrices[1]))
    sheath.position.y-=.94
    sword.position.copy(rest).add(sheath.position)
    const t=draw?(29-draw)/29:sheathe?sheathe/29:+armed
    shape.setDrawRange(0,t>.1?Infinity:gripCount)
    sword.quaternion.copy(stowed)
    if(armed){
      // The off hand draws the scabbard back. Keep the edge on its axis
      // until the point has cleared the mouth, then turn the striking wrist.
      const out=T.MathUtils.smoothstep(t,.61,.97)
      const slide=T.MathUtils.smoothstep(t,.08,.61)
      const line=mouth.clone().sub(heel).normalize()
      sheath.position.addScaledVector(line,-.38*slide*(1-out))
      sword.position.addScaledVector(line,.59*slide)
      sword.position.lerp(vec().setFromMatrixPosition(wrist),out)
      sword.quaternion.slerp(target.setFromRotationMatrix(wrist),out)
      if(draw||sheathe){
        sword.updateMatrix()
        grasp(pose,writer,1,sword.matrix,T.MathUtils.smoothstep(t,0,.13))
      }else if(support)grasp(pose,writer,0,wrist,support)
      if(draw||sheathe||support)writer.write(mesh.skeleton.boneMatrices,0,pose)
    }
    last.set(pose);visible=true
    // Three skips a subtree only for literal false. Keep the two strings,
    // nocked arrow and bow on the same gate, independent of arrows in flight.
    ranged.visible=!!(aim||lowering)
    nock.visible=!!aim&&!recoil&&!state.motion.renocking&&state.arrows>0
    if(!ranged.visible)return
    const grip=vec().setFromMatrixPosition(hand)
    const pull=vec().setFromMatrixPosition(wrist)
    const axis=vec(0,0,1).transformDirection(hand)
    const back=vec().subVectors(pull,grip).normalize()
    if(!nock.visible)back.set(0,0,-1)
    const side=axis.clone().cross(back).normalize()
    const normal=side.clone().cross(axis).normalize()
    bow.position.copy(grip)
    bow.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(normal,side,axis))
    const notch=!nock.visible?grip.clone().addScaledVector(normal,.2):pull
    for(let i=0;i<2;i++){
      const tip=grip.clone().addScaledVector(axis,i?.92:-.92).addScaledVector(normal,.2)
      string[i](tip,notch)
    }
    if(nock.visible){
      nock.position.copy(notch)
      nock.quaternion.setFromUnitVectors(vec(0,0,1),grip.clone().sub(notch).normalize())
    }
  }
  // Keep the line of fire independent of UI projection and use the actual population.
  function path(game,camera){
    blocked=false;shot=null
    if(!nock.visible||!gear.visible)return
    const origin=nock.getWorldPosition(vec())
    const line=camera.getWorldDirection(vec())
    const focus=camera.position.clone().addScaledVector(line,24)
    const dir=focus.sub(origin).normalize()
    const ray=new T.Ray(origin,dir)
    const range=Math.hypot(dir.x,dir.z)||1
    const wall=obstruction([origin.x,-origin.z],[dir.x/range,-dir.z/range],55*range)/range
    for(const a of Object.values(game.area.people)){
      if(a===game.player)continue
      const y=ground(a)
      const point=vec(a.x,y,-a.y)
      const dist=point.clone().sub(origin).dot(dir)
      if(dist<0||dist>wall)continue
      const h=ray.at(dist,vec()).y
      point.y=Math.max(y+.2,Math.min(y+1.65,h))
      if(ray.distanceToPoint(point)<.43){blocked=true;return}
    }
    shot={origin,dir,wall}
  }
  function fire(charge){
    if(!shot||blocked)return false
    const item=arrow()
    scene.add(item)
    item.position.copy(shot.origin)
    flights.push({item,velocity:shot.dir.clone().multiplyScalar(24+26*charge),left:shot.wall,age:0})
    shot=null
    return true
  }
  function update(dt){
    for(const f of flights){
      f.age+=dt
      if(f.left<=0)continue
      const d=Math.min(f.left,dt*f.velocity.length())
      f.velocity.y-=9.81*dt
      const dir=f.velocity.clone().normalize()
      f.item.position.addScaledVector(dir,d)
      f.item.quaternion.setFromUnitVectors(vec(0,0,1),dir)
      f.left-=d
      const p=f.item.position
      if(p.y<ground({x:p.x,y:-p.z}))f.left=0
    }
    while(flights[0]?.age>6){
      const {item}=flights.shift()
      scene.remove(item)
      item.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    }
  }
  return {animate,path,fire,update,get blocked(){return blocked}}
}

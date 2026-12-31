import * as T from 'three'
import {strideSpeed} from './locomotion.mjs'
import {characterMotion,characterClips,drawTicks,recoveryTicks,landTicks} from './character-motion.mjs'
import {createLimbIK,mixPose,samplePose} from '@astra/engine/animation'

const upper=Float32Array.from({length:56},(_,i)=>+(i>=8&&i!==22&&i!==23))
const pelvis=Float32Array.from(upper,(_,i)=>+(i<2))
const lower=Float32Array.from(upper,(x,i)=>1-x-pelvis[i])
const aimMask=Float32Array.from(upper,(x,i)=>i<2?1:x)
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)

// All fields share the jp56 ABI. A crowd skin needs only idle / walk, not
// the player's bow or jump bank. Validate one decoded pack at load time.
export function checkCharacterClips(clips,parents,profile='field',ids=characterClips){
  if(parents.length!==56)throw Error('角色骨架需要 56 根骨骼')
  if(!['field','resident'].includes(profile))throw Error('未知动作配置 '+profile)
  const required=profile==='resident'?['idle','walk']:Object.keys(characterClips)
  for(const key of required){
    const c=clips[ids[key]]
    if(!c||!Number.isInteger(c.n)||c.n<(key==='jump'?137:1)||c.data?.length!==392*c.n)
      throw Error('角色动作缺失或不兼容 '+key+' / '+ids[key])
  }
}

// Display only. Never mutate the pose used by blade sweeps or copy its
// displacement a second time. Both field and battle use this same exit.
function finishCut(pose,layer,clip,recovery){
  const {ticks}=recovery
  samplePose(layer,clip.data,clip.n,Math.min(clip.n-1,recovery.frame))
  // Root travel was stripped in fieldProfile. The feet take the weight
  // first while the striking hand finishes its arc.
  const support=1-T.MathUtils.smoothstep(ticks,recoveryTicks.armsStart,recoveryTicks.end)
  // Keep the 14/22 tick contact windows. Transfer weight earlier on the move.
  const feet=Math.min(1,recovery.feet)
  const stride=recovery.moving?feet*(1.6-.6*feet):feet
  mixPose(pose,pose,layer,1-T.MathUtils.smoothstep(stride,0,1),lower)
  mixPose(pose,pose,layer,1-T.MathUtils.smoothstep(ticks,recoveryTicks.pelvisStart,recoveryTicks.pelvisEnd),pelvis)
  mixPose(pose,pose,layer,support,upper)
  return support
}

// A separate presenter per combat slot follows the fixed sample clock,
// including off-screen updates. Hold / read never advance the graph.
export function battlePresentation(clips){
  const animate=characterMotion(),pose=new Float32Array(392),layer=pose.slice()
  return function present(actor,body,initial,camp,cut,frame){
    const moving=Math.hypot(actor.dx,actor.dy)>.00001
    const motion=animate(initial?0:1/60,{
      down:!actor.hp,broken:actor.broken,hurt:!actor.roll&&!cut&&(actor.hit||body.action?.reaction),
      wind:actor.wind,roll:actor.roll,guard:actor.block,armed:(!camp||body.slot===0)&&!!actor.hp,
      sprint:actor.sprinting,jog:body.gait?.kind==='run',moving,
      cut,frame
    })
    pose.set(body.duelPose)
    if(motion.recovery){
      const id=motion.recovery.id
      finishCut(pose,layer,clips[id===5003?'iai':id],motion.recovery)
    }
    return {pose,motion}
  }
}

// One pose history per wearer. Sharing mesh data does not share a blend,
// a weapon handoff or a gait clock. An NPC can be promoted in place.
export function characterPose(clips,phase=0,ids=characterClips){
  const pose=new Float32Array(392),layer=pose.slice(),from=pose.slice()
  const target=new T.Quaternion()
  let previousBase,previousWeapon,controlled=false,travel=0
  let resident=characterMotion()
  function sample(dt,step,control,pitch=0){
    const active=control?.state()
    if(controlled!==!!active){
      controlled=!!active
      previousBase=previousWeapon=null
      if(!controlled)resident=characterMotion()
    }
    const state=active??{motion:resident(dt,{moving:step>.0005})}
    const {sheathe,guard,cut}=state
    const {base,weapon,frame,baseWeight,weaponWeight,recovery}=state.motion
    const gait=state.motion.landingGait??base
    const lowering=state.motion.lowering&&weaponWeight<.65
    const armed=!!state.armed&&!lowering
    const draw=state.draw||(!lowering&&state.motion.redraw)
    let stride=null,support=cut||guard?1:0
    phase+=dt
    travel+=step
    const change=base!==previousBase||weapon!==previousWeapon
    if(change&&previousBase)from.set(pose)
    const idle=clips[ids.idle],walk=clips[ids.walk]
    if(base.startsWith('combat/')||weapon==='blade/ready')pose.set(control.pose.pose)
    else if(gait==='ground/run'||gait==='ground/jog'){
      const id=gait==='ground/run'?ids.run:ids.jog,clip=clips[id]
      stride={id,frame:travel*60/strideSpeed(clip)}
      samplePose(pose,clip.data,clip.n,stride.frame,true)
    }else if(gait==='ground/walk'){
      stride={id:ids.walk,frame:travel/1.55*walk.n}
      samplePose(pose,walk.data,walk.n,stride.frame,true)
    }
    else samplePose(pose,idle.data,idle.n,phase*30,true)
    if(recovery)support=finishCut(pose,layer,clips[recovery.id],recovery)
    if(frame!==null){
      const clip=clips[ids.jump]
      samplePose(layer,clip.data,clip.n,frame)
      // Strip the source retreat. The controller already supplies the vertical
      // arc, leaving authored compression, leg tuck and hip height in the pose.
      layer[0]=layer[2]=0
      layer[1]-=state.lift
      if(armed)mixPose(layer,layer,pose,1,upper)
      // Keep the authored contact, then transfer weight to the live stride
      // while the controller is already carrying the body forward.
      if(state.motion.landingGait){
        const elapsed=landTicks-state.landing
        const feet=T.MathUtils.smoothstep(elapsed,0,gait==='ground/idle'?landTicks:6)
        mixPose(layer,layer,pose,feet,lower)
        mixPose(layer,layer,pose,T.MathUtils.smoothstep(elapsed,0,landTicks),aimMask)
      }
      pose.set(layer)
    }
    if(draw||sheathe){
      const t=draw||drawTicks-sheathe
      samplePose(layer,clips[ids.draw].data,clips[ids.draw].n,state.motion.item.frame)
      // Hand the wrist back before the last draw tick. Otherwise the tip
      // snaps from the extended extraction pose to the ready guard.
      const drawWeight=Math.min(1,(drawTicks-t)/6)*T.MathUtils.smoothstep(t,0,12)
      mixPose(pose,pose,layer,drawWeight,upper)
    }
    if(weapon.startsWith('bow/')){
      const id=weapon==='bow/release'?ids.release:weapon==='bow/hold'?ids.hold:ids.bow
      const frame=id===ids.hold?phase*60:state.motion.item.frame
      samplePose(layer,clips[id].data,clips[id].n,frame,id===ids.hold)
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
    if(!previousBase)from.set(pose)
    else{
      const weight=recovery?1:base.startsWith('combat/')?baseWeight:Math.min(baseWeight,weaponWeight)
      if(weight<1)mixPose(pose,from,pose,weight)
    }
    previousBase=base;previousWeapon=weapon
    return {pose,state,controlled,lowering,armed,draw,support,stride:frame==null?stride:null}
  }
  return sample
}

// The two wrists are calibrated once for this skeleton, independently of
// the scene and the visible sword mesh.
export function characterGrip(parents,clips,ids=characterClips){
  const target=new T.Quaternion(),wrist=new T.Matrix4(),hand=new T.Matrix4()
  const solve=[18,19].map(bone=>createLimbIK(parents,bone))
  let sockets
  // Preserve the authored striking wrist and the edge path. Correct only the
  // supporting hand, using the two wrist offsets in the ready pose.
  function grasp(pose,writer,side,blade,weight){
    const goal=blade.clone().multiply(sockets[side])
    const elbow=writer.matrices[16+side].slice(12,15)
    const orientation=new T.Quaternion().setFromRotationMatrix(goal).normalize().toArray()
    solve[side](pose,vec().setFromMatrixPosition(goal).toArray(),elbow,{weight,orientation})
    const ready=clips[ids.ready].data
    for(let i=24+side;i<56;i+=2){
      const k=i*7+3
      new T.Quaternion().fromArray(pose,k).slerp(target.fromArray(ready,k),weight).toArray(pose,k)
    }
  }
  return function solveGrip(writer,bones){
    if(!sockets){
      writer.write(bones,0,clips[ids.ready].data.subarray(0,392))
      const inverse=wrist.fromArray(writer.matrices[21]).invert()
      sockets=[18,19].map(i=>inverse.clone().multiply(hand.fromArray(writer.matrices[i])))
    }
    return grasp
  }
}

import * as T from 'three'
import {strideSpeed} from './locomotion.mjs'
import {characterMotion,characterClips,drawTicks,recoveryTicks,landTicks} from './character-motion.mjs'
import {compilePoseLayers,compilePoseTransitions,createPosePipeline,createPoseSampler,createContactIK,samplePose} from '@astra/engine/animation'

// JP56: validate topology, not just the size of the palette. Masks follow the
// tree, so the weapon sockets and all finger joints follow their own arm.
const jp56=[-1,0,1,1,2,3,4,5,1,8,9,10,9,9,12,13,14,15,16,17,18,19,6,7,
  18,19,18,19,18,19,18,19,24,25,26,27,28,29,30,31,30,31,32,33,34,35,36,37,38,39,40,41,48,49,50,51]
const upper={branches:[8]}
const bodyLayers=compilePoseLayers(jp56,{
  legs:{branches:[2,3]},pelvis:{bones:[0,1]},upper,aim:{branches:[8],bones:[0,1]}
})
const transitionPlan=compilePoseTransitions(jp56,{
  legs:{branches:[2,3]},pelvis:{bones:[0,1]},upper
})
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)

// All fields share the jp56 ABI. A crowd skin needs only idle / walk, not
// the player's bow or jump bank. Validate one decoded pack at load time.
export function checkCharacterClips(clips,parents,profile='field',ids=characterClips){
  if(parents.length!==56||jp56.some((p,i)=>p!==parents[i]))throw Error('角色骨架需要 JP56 父子关系')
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
function finishCut(pose,layer,clip,recovery,mixer){
  const {ticks}=recovery
  samplePose(layer,clip.data,clip.n,Math.min(clip.n-1,recovery.frame))
  // Root travel was stripped in fieldProfile. The feet take the weight
  // first while the striking hand finishes its arc.
  const support=1-T.MathUtils.smoothstep(ticks,recoveryTicks.armsStart,recoveryTicks.end)
  // Keep the 14/22 tick contact windows. Transfer weight earlier on the move.
  const feet=Math.min(1,recovery.feet)
  const stride=recovery.moving?feet*(1.6-.6*feet):feet
  mixer.step(pose,0,{
    legs:{pose:layer,weight:1-T.MathUtils.smoothstep(stride,0,1)},
    pelvis:{pose:layer,weight:1-T.MathUtils.smoothstep(ticks,recoveryTicks.pelvisStart,recoveryTicks.pelvisEnd)},
    upper:{pose:layer,weight:support}
  })
  return support
}

// A separate presenter per combat slot follows the fixed sample clock,
// including off-screen updates. Hold / read never advance the graph.
export function battlePresentation(clips){
  const mixer=bodyLayers()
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
      finishCut(pose,layer,clips[id===5003?'iai':id],motion.recovery,mixer)
    }
    return {pose,motion}
  }
}

// One pose history per wearer. Sharing mesh data does not share a blend,
// a weapon handoff or a gait clock. An NPC can be promoted in place.
export function characterPose(clips,phase=0,ids=characterClips){
  const mixer=bodyLayers()
  const pose=new Float32Array(392),layer=pose.slice()
  const transitions=transitionPlan(),sampler=createPoseSampler(clips,56)
  const target=new T.Quaternion()
  let controlled=false,travel=0
  let resident=characterMotion()
  function sample(dt,step,control,pitch=0){
    const active=control?.state()
    if(controlled!==!!active){
      controlled=!!active
      transitions.reset()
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
    const walk=clips[ids.walk]
    if(base.startsWith('combat/')||weapon==='blade/ready')pose.set(control.pose.pose)
    else if(gait==='ground/run'||gait==='ground/jog'){
      const id=gait==='ground/run'?ids.run:ids.jog,clip=clips[id]
      stride={id,frame:travel*60/strideSpeed(clip)}
      sampler.sample(pose,id,{frame:stride.frame,loop:true})
    }else if(gait==='ground/walk'){
      stride={id:ids.walk,frame:travel/1.55*walk.n}
      sampler.sample(pose,ids.walk,{frame:stride.frame,loop:true})
    }
    else sampler.sample(pose,ids.idle,{time:phase,fps:30,loop:true})
    if(recovery)support=finishCut(pose,layer,clips[recovery.id],recovery,mixer)
    if(frame!==null){
      sampler.sample(layer,ids.jump,{frame})
      // Strip the source retreat. The controller already supplies the vertical
      // arc, leaving authored compression, leg tuck and hip height in the pose.
      layer[0]=layer[2]=0
      layer[1]-=state.lift
      if(armed)mixer.step(layer,0,{upper:{pose}})
      // Keep the authored contact, then transfer weight to the live stride
      // while the controller is already carrying the body forward.
      if(state.motion.landingGait){
        const elapsed=landTicks-state.landing
        const feet=T.MathUtils.smoothstep(elapsed,0,gait==='ground/idle'?landTicks:6)
        mixer.step(layer,0,{legs:{pose,weight:feet},aim:{pose,weight:T.MathUtils.smoothstep(elapsed,0,landTicks)}})
      }
      pose.set(layer)
    }
    if(draw||sheathe){
      const t=draw||drawTicks-sheathe
      sampler.sample(layer,ids.draw,{frame:state.motion.item.frame})
      // Hand the wrist back before the last draw tick. Otherwise the tip
      // snaps from the extended extraction pose to the ready guard.
      const drawWeight=Math.min(1,(drawTicks-t)/6)*T.MathUtils.smoothstep(t,0,12)
      mixer.step(pose,0,{upper:{pose:layer,weight:drawWeight}})
    }
    if(weapon.startsWith('bow/')){
      const id=weapon==='bow/release'?ids.release:weapon==='bow/hold'?ids.hold:ids.bow
      const frame=id===ids.hold?phase*60:state.motion.item.frame
      sampler.sample(layer,id,{frame,loop:id===ids.hold})
      // The clip turns the pelvis as well as the shoulders. Preserve both,
      // then apply camera pitch in the parent's local frame, not the bow arm.
      const spine=8*7+3
      const parent=new T.Quaternion().fromArray(layer,3).multiply(target.fromArray(layer,10))
      const tilt=new T.Quaternion().setFromAxisAngle(vec(1,0,0),pitch)
      tilt.multiply(new T.Quaternion().setFromAxisAngle(up,-.1))
      tilt.multiply(parent).premultiply(parent.invert())
      target.fromArray(layer,spine).premultiply(tilt).toArray(layer,spine)
      mixer.step(pose,0,{aim:{pose:layer}})
    }
    // Legs always follow locomotion. A bow can rotate the pelvis, but an
    // arm-only transition must not restart the stride or its clock.
    const body={state:base,weight:recovery?1:baseWeight}
    const overrides=!recovery&&!base.startsWith('combat/')
    const bow=weapon.startsWith('bow/')||state.motion.graph?.weapon.previous?.state.startsWith('bow/')
    const item={state:weapon,weight:weaponWeight}
    const arms=overrides&&(weapon!=='empty'||weaponWeight<1)?item:body
    transitions.step(pose,{legs:body,pelvis:overrides&&bow?item:body,upper:arms})
    return {pose,state,controlled,lowering,armed,draw,support,stride:frame==null?stride:null}
  }
  return sample
}

const gestureLayers=compilePoseLayers(jp56,{
  upper:{...upper,fadeIn:.16,fadeOut:.18},
  left:{branches:[12],priority:1,fadeIn:.12,fadeOut:.16},
  right:{branches:[13],priority:1,fadeIn:.12,fadeOut:.16}
})
const lookLayer=compilePoseLayers(jp56,{look:{bones:[10,11],mode:'additive'}})

// JP56 faces +Z. A tracked rotation is in model axes, whereas an additive
// clip is applied in joint-local axes. Split it across neck and head.
function gazeDelta(pose,delta,{yaw,pitch,weight=1}){
  const joint=new T.Quaternion(),world=new T.Quaternion()
  for(const i of [0,1,8,9,10])world.multiply(joint.fromArray(pose,i*7+3))
  const head=world.clone().multiply(joint.fromArray(pose,11*7+3))
  // Local X follows the face. Compensate for the downcast idle and for
  // head sway in the source clip, fading that correction with attention.
  const face=vec(1,0,0).applyQuaternion(head)
  const sourceYaw=Math.atan2(face.x,face.z),sourcePitch=Math.atan2(face.y,Math.hypot(face.x,face.z))
  const turn=new T.Quaternion().setFromEuler(new T.Euler(
    -T.MathUtils.clamp(pitch-sourcePitch*weight,-.55,.55),
    T.MathUtils.clamp(yaw-sourceYaw*weight,-1,1),0,'YXZ'))
  for(const i of [10,11]){
    if(i===11)world.copy(head)
    const part=new T.Quaternion().slerp(turn,i===10?.35:.65)
    joint.copy(world).invert().multiply(part).multiply(world).toArray(delta,i*7+3)
  }
}

// Per person. Call after base sampling, never on the authoritative duel pose.
// The scene supplies already filtered gaze and world-space hand contacts.
export function characterOverlay(parents){
  const look=lookLayer()
  const delta=new Float32Array(392)
  for(let i=6;i<392;i+=7)delta[i]=1
  const hand=tip=>({tip,offset:[.06,0,0],axis:[0,0,tip===18?1:-1],
    maxTurnRate:12,extensionAxis:[1,0,0]})
  const pipeline=createPosePipeline(parents,{layers:gestureLayers,contacts:{left:hand(18),right:hand(19)}})
  let active=false
  function reset(){
    pipeline.reset();look.reset()
    active=false
  }
  function apply(pose,dt,model,{layers,gaze,left,right}={}){
    if(!active&&!layers&&!gaze&&!left&&!right)return null
    const targets=[left,right].map((request,i)=>{
      // On a surface keep the fingers along its tangent, independent of
      // how the source run swings and twists the wrist.
      if(request?.normal&&!request.orientation){
        const z=vec(...request.normal).normalize().multiplyScalar(i?1:-1)
        const along=vec(0,0,1).applyQuaternion(new T.Quaternion().fromArray(model.rotation))
        if(Math.abs(along.dot(z))>.9)along.copy(up).applyQuaternion(new T.Quaternion().fromArray(model.rotation))
        const y=vec().crossVectors(z,along).normalize()
        const x=vec().crossVectors(y,z)
        const orientation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
        request={...request,normal:null,orientation:orientation.toArray()}
      }
      if(request&&!request.pole){
        const pole=vec(i?-.58:.58,.88,-.18).multiplyScalar(model.scale)
          .applyQuaternion(new T.Quaternion().fromArray(model.rotation)).add(vec(...model.position))
        request={...request,pole:pole.toArray()}
      }
      return request
    })
    const {weights,hits}=pipeline.step(pose,dt,{
      inputs:layers,targets:{left:targets[0],right:targets[1]},model,
      adjust:gaze?current=>{
        gazeDelta(current,delta,gaze)
        look.step(current,dt,{look:{pose:delta}})
      }:null
    })
    active=!!(hits.left||hits.right||Object.values(weights).some(Boolean))
    return active||gaze?{weights,left:hits.left,right:hits.right,gaze}:null
  }
  return {apply,reset,get active(){return active}}
}

// The two wrists are calibrated once for this skeleton, independently of
// the scene and the visible sword mesh.
export function characterGrip(parents,clips,ids=characterClips){
  const target=new T.Quaternion(),wrist=new T.Matrix4(),hand=new T.Matrix4()
  // The item graph already supplies the contact envelope.
  const solve=[]
  for(const bone of [18,19])solve.push(createContactIK(parents,bone,{fadeIn:0,fadeOut:0}))
  let sockets
  // Preserve the authored striking wrist and the edge path. Correct only the
  // supporting hand, using the two wrist offsets in the ready pose.
  function grasp(pose,writer,side,blade,weight){
    const goal=blade.clone().multiply(sockets[side])
    const elbow=writer.matrices[16+side].slice(12,15)
    const orientation=new T.Quaternion().setFromRotationMatrix(goal).normalize().toArray()
    const contact=solve[side].step(pose,0,{point:vec().setFromMatrixPosition(goal).toArray(),pole:elbow,weight,orientation})
    const ready=clips[ids.ready].data
    for(let i=24+side;i<56;i+=2){
      const k=i*7+3
      new T.Quaternion().fromArray(pose,k).slerp(target.fromArray(ready,k),weight).toArray(pose,k)
    }
    return contact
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

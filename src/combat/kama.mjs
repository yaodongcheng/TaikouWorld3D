import {Matrix4,Quaternion,Vector3} from 'three'
import {mixPose,samplePose as sampleClip} from '@astra/engine/animation'

function samplePose(out,data,count,frame,loop){
  sampleClip(out,data,count,frame,loop)
  if(Number.isInteger(frame))mixPose(out,out,out,0)
}

const vec=()=>new Vector3()
const one=new Vector3(1,1,1)
const matrices=n=>Array.from({length:n},()=>new Matrix4())
const toBlade=new Matrix4().makeRotationY(-Math.PI/2)
const toWeight=new Matrix4().makeRotationY(Math.PI/2)
// The rendered tether starts at the haft eye and ends at the weight.
export const kamaChain={first:2,last:32,minLength:.005,radius:.014}

// The authored pose already includes sag and deliberate swings. Integrate
// only the response to acceleration, in world space at the duel's 60 Hz.
// Joint numbers here are zero-based. Both grips and the folded links stay
// on P1400. The free end has more mass than the intervening links.
function carryDynamics(joints,bones){
  const points=()=>Array.from({length:33},vec)
  const target=points(),pos=points(),offset=points(),velocity=points()
  const previous=points(),speed=points(),length=new Float64Array(33)
  const root=vec(),lastRoot=vec(),travel=vec(),lastTravel=vec(),accel=vec()
  const delta=vec(),v=vec(),axis=vec(),start=vec(),nearest=vec(),up=vec().set(0,1,0)
  const rotation=new Quaternion(),inverse=new Quaternion()
  const spans=[[2,10],[29,32]]
  const body=[[1,9,.19],[2,4,.106],[3,5,.106],[4,6,.078],[5,7,.078]]
  let initialized=false,active=false,loose=false
  function clear(a,b){
    for(let i=a+1;i<=b;i++){
      offset[i].setScalar(0)
      velocity[i].setScalar(0)
      speed[i].setScalar(0)
    }
  }
  function collide(a,b,r,hanging){
    start.setFromMatrixPosition(bones[a])
    axis.setFromMatrixPosition(bones[b]).sub(start)
    const n=axis.lengthSq()
    for(const [lo,hi] of spans){
      if(lo===29&&!hanging)continue
      for(let i=lo+1;i<=hi&&i!==10;i++){
        const t=Math.max(0,Math.min(1,v.subVectors(pos[i],start).dot(axis)/(n||1)))
        nearest.copy(start).addScaledVector(axis,t)
        const radius=r+(i===32?.05:.014)
        if(delta.subVectors(pos[i],nearest).lengthSq()<radius*radius)
          pos[i].copy(nearest).add(delta.setLength(radius))
      }
    }
  }
  return (actor,gait,blend)=>{
    root.set(actor.x,actor.lift||0,actor.z)
    travel.subVectors(root,lastRoot)
    if(!initialized||travel.lengthSq()>.25){
      active=false
      loose=false
      lastTravel.setScalar(0)
      travel.setScalar(0)
    }
    initialized=true
    lastRoot.copy(root)
    accel.subVectors(travel,lastTravel)
    lastTravel.copy(travel)
    const moving=gait&&(gait.moving||gait.kind==='stop'||gait.kind==='turn')
    if(!moving&&!active)return
    rotation.setFromAxisAngle(up,actor.yaw)
    inverse.copy(rotation).invert()
    // Upper and middle walks, turns and brakes deliberately spin the weight.
    const hanging=moving&&(gait.stance===4000||['run','sprint','guardWalk'].includes(gait.kind))
    if(!active)clear(2,10)
    if(!active||!loose)clear(29,32)
    for(const [a,b] of spans){
      if(a===29&&!hanging)continue
      const fresh=!active||a===29&&!loose
      for(let i=a;i<=b;i++){
        const goal=target[i].setFromMatrixPosition(joints[i])
        pos[i].copy(goal)
        if(i===a)continue
        length[i]=goal.distanceTo(target[i-1])
        if(i===10)continue
        // Track hand acceleration separately from travel. A clip fade can
        // rotate the entire skeleton in five ticks and isn't a real impulse.
        v.copy(goal).applyQuaternion(rotation)
        delta.subVectors(v,previous[i])
        previous[i].copy(v)
        if(fresh||blend)delta.setScalar(0)
        v.subVectors(speed[i],delta).clampLength(0,.014)
        speed[i].copy(delta)
        const heavy=i===32
        velocity[i].multiplyScalar(heavy?.953:.933)
          .addScaledVector(offset[i],-(heavy?38:66)/3600)
          .addScaledVector(v,blend?0:.68).addScaledVector(accel,-.83)
          .clampLength(0,.092)
        v.addVectors(offset[i],velocity[i]).clampLength(0,heavy?.39:.29)
        pos[i].add(v.applyQuaternion(inverse))
      }
    }
    // Match this frame's actual paid-out lengths. Alternating direction
    // keeps the two ends of the bight equally tight during a reversal.
    const reach=hanging?target[29].distanceTo(target[32]):0
    for(let pass=0;pass<12&&moving;pass++){
      // A little bending resistance keeps the loose loop from kinking
      // into an inverted V. Preserve the bend already present in the take.
      if(pass<4)for(let i=3;i<10;i++){
        const t=length[i]/(length[i]+length[i+1]||1)
        delta.lerpVectors(pos[i-1],pos[i+1],t).sub(pos[i])
        v.lerpVectors(target[i-1],target[i+1],t).sub(target[i])
        pos[i].addScaledVector(delta.sub(v),.09)
      }
      if(hanging){
        // A weighted drop stays under tension. Do not let its last few
        // joints fold back on themselves when the player reverses.
        delta.subVectors(pos[32],pos[29])
        if(delta.length()<reach*.96)pos[32].copy(pos[29]).add(delta.setLength(reach*.96))
      }
      for(const [a,b] of spans){
        if(a===29&&!hanging)continue
        for(let j=a+1;j<=b;j++){
          const i=pass%2?j:b+a+1-j
          const d=delta.subVectors(pos[i],pos[i-1]).length()
          if(d<1e-7)continue
          const w=i===a+1?0:1,u=i===10?0:i===32?.24:1
          delta.multiplyScalar((d-length[i])/(d*(u+w)))
          pos[i-1].addScaledVector(delta,w)
          pos[i].addScaledVector(delta,-u)
        }
      }
      if(pass%3===2)for(const [a,b,r] of body)collide(a,b,r,hanging)
    }
    const fading=blend>0&&blend<1&&(!actor.action||actor.action.on>5)
    for(const [a,b] of spans){
      const solve=a===29?hanging:moving
      if(a===29&&!solve&&!loose)continue
      for(let i=a+1;i<=b;i++){
        if(i===10)continue
        if(solve){
          pos[i].y=Math.max(i===32?.055:.012,pos[i].y)
          v.subVectors(pos[i],target[i]).applyQuaternion(rotation)
          velocity[i].subVectors(v,offset[i]).clampLength(0,.085)
          offset[i].copy(v)
          joints[i].setPosition(pos[i])
        }else if(fading){
          v.setFromMatrixPosition(joints[i]).addScaledVector(delta.copy(offset[i]).applyQuaternion(inverse),1-blend)
          v.y=Math.max(i===32?.055:.012,v.y)
          joints[i].setPosition(v)
        }
      }
    }
    active=!!moving||fading
    loose=!!hanging||loose&&fading
  }
}

export function createKamaRig(parents,pack){
  const pose=new Float32Array(392),weapon=new Float32Array(33*7)
  const bones=matrices(22),joints=matrices(33),local=matrices(33),from=matrices(33),next=matrices(33)
  const blade=new Matrix4(),weight=new Matrix4()
  const left=vec(),right=vec(),eye=vec(),ball=vec()
  const p=vec(),old=vec(),shift=vec(),rot=new Quaternion(),q=new Quaternion()
  const grip=vec(),tip=vec(),edge=vec(),pivot=new Matrix4()
  const fingers=pack.get(5211).data
  let ready=false
  function accumulate(out,data,base){
    for(let i=0;i<33;i++){
      const k=base+i*7
      out[i].compose(p.fromArray(data,k),rot.fromArray(data,k+3).normalize(),one)
      if(i)out[i].premultiply(out[i-1])
    }
  }
  function interpolate(m,other,t){
    p.setFromMatrixPosition(m).lerp(old.setFromMatrixPosition(other),t)
    rot.setFromRotationMatrix(m).slerp(q.setFromRotationMatrix(other),t)
    m.compose(p,rot,one)
  }
  function sample(body,clip,frame,blend=0,start=false,carry=false){
    if(!clip?.weapon)throw Error('锁镰缺少 P1400 轨道')
    rig.midIdle=clip.id===2000&&!blend
    if(body!==pose)pose.set(body)
    // The two aerial follow-ups continue falling in the source.
    if(clip.id===5012||clip.id===5002)pose[1]=Math.max(.61,pose[1])
    // Retain the approved right-hand grip during the three stance loops.
    if(clip.row[5]==='待机'){
      for(let k=25*7;k<392;k+=14)pose.set(fingers.subarray(k,k+7),k)
    }
    for(let i=0;i<bones.length;i++){
      const k=i*7,m=bones[i]
      m.compose(p.fromArray(pose,k),rot.fromArray(pose,k+3).normalize(),one)
      if(parents[i]>=0)m.premultiply(bones[parents[i]])
    }
    left.setFromMatrixPosition(bones[20])
    right.setFromMatrixPosition(bones[21])
    if(start&&ready)for(let i=0;i<33;i++)from[i].copy(local[i])
    // Nearly coincident folded joints counter-rotate. Interpolating each
    // local rotation first can fling the weight 60 cm between adjacent
    // sprint frames. Interpolate the two accumulated poses for locomotion.
    const locomotion=clip.row[5]==='移动'||clip.row[5]==='防御'
    const loop=clip.row[5]==='待机'||clip.row[5]==='移动'
    if(locomotion&&frame%1){
      const i=Math.floor(frame)%clip.n,j=i+1<clip.n?i+1:loop?0:i
      accumulate(local,clip.weapon,i*231)
      accumulate(next,clip.weapon,j*231)
      for(let k=0;k<33;k++)interpolate(local[k],next[k],frame%1)
    }else{
      samplePose(weapon,clip.weapon,clip.n,frame,loop)
      accumulate(local,weapon,0)
    }
    for(let i=0;i<33;i++){
      const m=local[i]
      if(blend&&ready)interpolate(m,from[i],1-blend)
      joints[i].multiplyMatrices(bones[20],m)
    }
    // During a crossfade the two independently blended arm chains need
    // not still meet at joint 11. Pin the grip and move its free end with it.
    if(blend||carry||locomotion&&frame%1){
      shift.subVectors(right,p.setFromMatrixPosition(joints[10]))
      for(let i=3;i<33;i++){
        p.setFromMatrixPosition(joints[i]).addScaledVector(shift,Math.min(1,(i-2)/8))
        joints[i].setPosition(p)
      }
    }
    ready=true
    // Joint 2 also keys the draw/stow transform. Its local +X points down
    // the haft to joint 3. Joint 33 is the counterweight, even on blade casts.
    blade.multiplyMatrices(joints[1],toBlade)
    if(!locomotion&&clip.id!==5210&&clip.id!==5211&&clip.id!==5212){
      const scale=weapon[14]/.14224945
      if(Math.abs(scale-1)>.001)blade.scale(p.setScalar(scale))
    }
    // The source also contains plunges and aerial follow-ups. Resolve the
    // flat practice floor after sampling, identically for rendering and hits.
    grip.setFromMatrixPosition(blade)
    tip.set(-.265,0,.36).applyMatrix4(blade)
    edge.set(0,0,.447).applyMatrix4(blade)
    eye.setFromMatrixPosition(joints[2])
    // A held weapon can pivot about the palm. Detached casts may instead
    // have an animated socket well below the mat while the wrist is high.
    if(grip.distanceTo(p.setFromMatrixPosition(bones[18]))<.12){
      for(let pass=0;pass<3;pass++){
        const low=tip.y<edge.y?tip:edge
        const point=low.y<eye.y?low:eye
        if(point.y>=.024)break
        old.subVectors(point,grip)
        const y=.024-grip.y
        const horizontal=Math.hypot(old.x,old.z)
        if(horizontal<1e-6||Math.abs(y)>=old.length())break
        shift.copy(old).multiplyScalar(Math.sqrt(old.lengthSq()-y*y)/horizontal)
        shift.y=y
        rot.setFromUnitVectors(old.normalize(),shift.normalize())
        pivot.makeRotationFromQuaternion(rot)
        blade.premultiply(pivot).setPosition(grip)
        joints[1].premultiply(pivot).setPosition(grip)
        eye.sub(grip).applyQuaternion(rot).add(grip)
        joints[2].premultiply(pivot).setPosition(eye)
        tip.set(-.265,0,.36).applyMatrix4(blade)
        edge.set(0,0,.447).applyMatrix4(blade)
      }
    }
    const lift=.024-Math.min(tip.y,edge.y,eye.y)
    if(lift>0){
      grip.y+=lift
      blade.setPosition(grip)
      joints[1].setPosition(grip)
      eye.y+=lift
      joints[2].setPosition(eye)
    }
    for(let i=3;i<33;i++){
      const e=joints[i].elements
      e[13]=Math.max(i===32?.055:.012,e[13])
    }
    weight.multiplyMatrices(joints[32],toWeight)
    ball.setFromMatrixPosition(weight)
    return rig
  }
  const dynamics=carryDynamics(joints,bones)
  function move(actor,gait,blend){
    dynamics(actor,gait,blend)
    weight.multiplyMatrices(joints[32],toWeight)
    ball.setFromMatrixPosition(weight)
  }
  const rig={sample,move,pose,blade,weight,eye,right,left,ball,joints}
  return rig
}

export function previewKama(rig,pose,clip,frame){
  samplePose(rig.pose,clip.data,clip.n,frame,clip.row[5]==='待机'||clip.row[5]==='移动')
  return rig.sample(rig.pose,clip,frame)
}

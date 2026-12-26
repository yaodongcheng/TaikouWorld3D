import {canGuard} from './exchange.mjs'
import {closestSegments} from '@astra/engine/geometry'
import {crossed,overlapsWindow} from '@astra/engine/timeline'
import {samplePose as sampleClip,rootDelta} from '@astra/engine/animation'
import {rotatePlanar} from '@astra/engine/motion'
import {readyMotion,strikeTiming} from './armory.mjs'
import {createKamaRig,kamaChain} from './kama.mjs'
import {Matrix4,Vector3,Quaternion} from 'three'
import {mixPose,createLimbIK} from '@astra/engine/animation'

export const duelClips={slash1:2100,slash2:2110,slash3:2120,strong:2300,roll:1090,
    back:2024,left:2026,right:2028,sprint:1020,broken:2063,
    stepBack:1091,stepLeft:1092,stepRight:1093,drawCut:2130,quickCut:4100,overheadCut:3100,
    brace:2066,flinch:30002,stagger:30012,reelLeft:30014,reelRight:30016}

// Timings are source-clip samples at 60 Hz. Active windows only allow a physical
// sweep; they never deal damage on their own. The fast part plays at 1x.
// on, off, dodge, next attack, walk, end, windup/recovery speed, stride
const moves={
  slash1:     [15,25,26,28,31,41,1.16,.83],
  slash2:     [16,26,27,29,32,42,1.15,.85],
  slash3:     [23,31,34,36,39,49,1.16,.73],
  quickCut:   [10,21,22,24,27,36,1.15,.87],
  drawCut:    [19,32,34,37,40,53,1.34,.98],
  strong:     [29,41,44,46,49,61,1.19,.9],
  overheadCut:[23,35,37,39,42,55,1.05,.77]
}
const singleAngle={slash1:0,slash2:.6,slash3:.46,strong:.34}
const leftAngle={slash1:-.37,slash2:-.74,slash3:-.38,strong:-.28}
const capsules=[
  [10,11,.155,'head'],[9,10,.216,'chest'],[1,9,.213,'body'],
  [14,16,.102,'arm'],[15,17,.102,'arm'],[16,18,.088,'arm'],[17,19,.088,'arm'],
  [2,4,.126,'leg'],[3,5,.126,'leg'],[4,6,.097,'leg'],[5,7,.097,'leg']
]
const V=()=>new Vector3(),one=new Vector3(1,1,1)
const clamp=t=>Math.max(0,Math.min(t,1))
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
// Keep the shared defender subdivision grid, guard tie order and authored folded-link cutoff.
const r=V(),nearest={}
const edgeA=V(),edgeB=V(),capA=V(),capB=V()
const speed=(a,b)=>Math.max(a.base.distanceTo(b.base),a.tip.distanceTo(b.tip))
function defenderTravel(body0,body1,guard){
  let travel=0
  for(let k=1;k<20;k++)travel=Math.max(travel,body0.j[k].distanceTo(body1.j[k]))
  if(guard)travel=Math.max(travel,speed(body0,body1))
  return travel
}
export function sweepBlade(old,now,body0,body1,guard=false){
  return sweepSegment(old.base,old.tip,now.base,now.tip,body0,body1,guard,defenderTravel(body0,body1,guard))
}
// Subdivide relative motion including the defender, not elapsed render frames.
function sweepSegment(a0,b0,a1,b1,body0,body1,guard,travel,chainJoint=0,until=1){
  const radiusEdge=chainJoint?kamaChain.radius:.024
  const steps=Math.max(1,Math.ceil((travel+Math.max(a0.distanceTo(a1),b0.distanceTo(b1)))/.035))
  for(let step=0;step<=steps*until;step++){
    const t=step/steps
    edgeA.lerpVectors(a0,a1,t);edgeB.lerpVectors(b0,b1,t)
    if(chainJoint&&edgeA.distanceToSquared(edgeB)<kamaChain.minLength**2)continue
    for(let i=guard?-1:0;i<capsules.length;i++){
      let part='blade',radius=.042+radiusEdge
      if(i<0){
        capA.lerpVectors(body0.base,body1.base,t);capB.lerpVectors(body0.tip,body1.tip,t)
      }else{
        const [j,k,radiusBody,label]=capsules[i]
        part=label;radius=radiusBody+radiusEdge
        capA.lerpVectors(body0.j[j],body1.j[j],t);capB.lerpVectors(body0.j[k],body1.j[k],t)
      }
      if(closestSegments(nearest,edgeA,edgeB,capA,capB).distanceSq>radius*radius)continue
      const point=new Vector3(nearest.ax,nearest.ay,nearest.az)
      const velocity=b1.clone().sub(b0)
      if(chainJoint){
        // The two ends can move in opposite directions. Use the speed of
        // the contact point for recoil and impact effects.
        const fraction=edgeA.distanceTo(point)/edgeA.distanceTo(edgeB)
        velocity.lerp(r.subVectors(a1,a0),1-fraction)
        return {point,part,t,velocity,chainJoint}
      }
      return {point,part,t,velocity}
    }
  }
  return null
}
export function sweepChain(old,now,body0,body1,guard=false,hit=null){
  const travel=defenderTravel(body0,body1,guard)
  for(let i=1;i<now.length&&hit?.t!==0;i++){
    const a=old[i-1],b=old[i],c=now[i-1],d=now[i]
    // Folded bones coincide inside the grip. Only visible lengths can hit.
    if(a.distanceToSquared(b)<kamaChain.minLength**2&&c.distanceToSquared(d)<kamaChain.minLength**2)continue
    const touch=sweepSegment(a,b,c,d,body0,body1,guard,travel,kamaChain.first+i,hit?.t??1)
    if(touch&&(!hit||touch.t<hit.t))hit=touch
  }
  return hit
}
const snapshot=()=>({j:Array.from({length:22},V),base:V(),tip:V(),off:{base:V(),tip:V()}})
function makeRig(){
  return {current:snapshot(),last:snapshot(),ready:false,pose:new Float32Array(392),from:new Float32Array(392),fade:0}
}
export function createDuel(clips,parents,adjust=null,study=false,tracks=null){
  function strike(mode,clip){
    if(!study&&mode==='single'&&clips['cat_single_'+clip])return clips['cat_single_'+clip]
    return mode&&clips['kk_'+mode+'_'+clip]
  }
  const rigs=new WeakMap()
  const matrices=Array.from({length:22},()=>new Matrix4()),pos=V(),q=new Quaternion(),world=new Matrix4()
  const samples=new Float32Array(392)
  const upper=Array.from({length:56},(_,i)=>i>=8&&i!==22&&i!==23?1:0)
  // Keep the attacker's blade, torso and footwork intact. Only the free arm,
  // including its weapon socket and fingers, follows the balancing motion.
  const arms=[12,13].map(root=>parents.map((_,i)=>{
    while(i>=0&&i!==root)i=parents[i]
    return Number(i===root)
  }))
  const armPose=new Float32Array(392)
  const solve=[18,19].map(wrist=>createLimbIK(parents,wrist))
  const ankles=[6,7].map(ankle=>createLimbIK(parents,ankle))
  const up=new Vector3(0,1,0),bend=V(),tilt=new Quaternion()
  // The two one-handed cuts start on opposite lead feet. Let the trailing
  // ankle push off later, then release both constraints before blade contact.
  function changeLead(state,a,t){
    for(let i=0;i<8;i++){
      const k=i*7,m=matrices[i]
      m.compose(pos.fromArray(state.pose,k),q.fromArray(state.pose,k+3).normalize(),one)
      if(parents[i]>=0)m.premultiply(matrices[parents[i]])
    }
    for(let i=0;i<2;i++){
      const planted=i===state.support
      const phase=clamp(planted?(t-.29)/.71:t/.72)
      const ease=phase*phase*(3-2*phase)
      goal.copy(state.feet[i]).sub(pos.set(a.x,0,a.z)).applyAxisAngle(up,-a.yaw)
      const foot=pos.setFromMatrixPosition(matrices[6+i])
      goal.lerp(foot,ease)
      goal.y+=.064*Math.sin(Math.PI*phase)
      pole.setFromMatrixPosition(matrices[4+i])
      ankles[i](state.pose,goal.toArray(),pole.toArray())
    }
  }
  const shoulder=V(),outward=V(),forward=V(),goal=V(),pole=V()
  function balanceArm(arm,motion,frame,duration){
    samplePose(armPose,motion,frame)
    mixPose(samples,samples,armPose,1,arms[arm])
    // Follow chest rotation through each cut, keeping the free wrist outside
    // the ribs. The elbow trails the hand instead of seeking the hilt.
    for(let i=0;i<=15;i++){
      const k=i*7,m=matrices[i]
      m.compose(pos.fromArray(samples,k),q.fromArray(samples,k+3).normalize(),one)
      if(parents[i]>=0)m.premultiply(matrices[parents[i]])
    }
    shoulder.setFromMatrixPosition(matrices[14+arm])
    outward.setFromMatrixPosition(matrices[15-arm]).sub(shoulder).negate()
    outward.y=0;outward.normalize()
    forward.set(-outward.z,0,outward.x).multiplyScalar(arm?-1:1)
    const wind=duration?Math.sin(Math.PI*clamp(frame/duration)):0
    goal.copy(shoulder).addScaledVector(outward,.18+.16*wind)
      .addScaledVector(forward,.18-.28*wind+.035*Math.sin(frame*.16))
    goal.y-=.39-.09*wind
    pole.copy(shoulder).addScaledVector(outward,.29).addScaledVector(forward,-.39)
    pole.y-=.48
    solve[arm](samples,goal.toArray(),pole.toArray())
    // Let the wrist follow the new forearm, retaining the authored local bend.
    const hand=(18+arm)*7+3
    samples.set(armPose.subarray(hand,hand+4),hand)
  }
  const displacement=new Float64Array(2)
  function samplePose(dst,clip,frame){
    sampleClip(dst,clip.data,clip.n,frame,true)
    // Local authoring packs need unit rotations even at exact integer frames.
    if(Number.isInteger(frame))mixPose(dst,dst,dst,0)
  }
  function bake(a){
    if(!rigs.has(a))rigs.set(a,makeRig())
    const state=rigs.get(a),mode=a.gripMode
    const idle=a.clip==='ready'&&mode==='both'?'idle':a.clip==='ready'&&mode==='dual'?'pairedReady':a.clip
    const grip=a.action?.leftHand?'left':mode
    const gait=!a.action&&a.hp?a.gait:null
    // step clears the action before baking its final frame.
    const finishing=a.kit&&!a.action&&state.clip===a.clip&&state.native===a.kit.pack.get(state.native?.id)
    const native=gait?.motion??(a.kit&&(a.action?.motion??readyMotion(a.kit,a.clip)??(finishing?state.native:null)))
    const cut=native??(a.kit?null:strike(grip,a.clip))
    samplePose(samples,cut??clips[idle],gait?.frame??a.pose)
    if(gait){
      const {motion,frame,profile,layer}=gait
      if(layer){
        samplePose(armPose,layer,frame*layer.n/motion.n)
        mixPose(samples,samples,armPose,1,upper)
      }
      if(profile.freeArm>=0){
        samplePose(armPose,profile.common.get(0),frame)
        mixPose(samples,samples,armPose,1,arms[profile.freeArm])
      }
      if(profile.sealPose){
        samplePose(armPose,profile.sealPose,frame)
        mixPose(samples,samples,armPose,1,arms[profile.seal])
      }
    }
    if(!a.kit&&!cut&&mode&&mode!=='both'&&!a.guardPose&&!a.action?.roll&&!a.action?.reaction&&a.hp&&
       !['ready','drawCut','guard','hurt','fallBack'].includes(a.clip)){
      const freeRight=a.action?.leftHand??(a.unarmed&&a.leftBlade)
      const arm=freeRight?1:0
      const motion=freeRight||mode==='dual'?clips.pairedReady:clips.ready
      balanceArm(arm,motion,a.pose,moves[a.clip]?.[5])
    }
    const guarding=a.guardPose&&!a.action&&a.clip!=='guard'&&gait?.kind!=='guardWalk'
    if(guarding){
      const c=a.kit?.pack.get(2061)??clips.guard,k=392*(Math.floor(a.pose)%c.n)
      mixPose(samples,samples,c.data.subarray(k,k+392),1,upper)
    }
    if(adjust)adjust(samples,a)
    const attack=a.action?.attack?a.action:null
    if(state.impact||state.clip!==a.clip||state.mode!==mode||state.native!==native||state.profile!==gait?.profile||attack&&state.attack!==attack){
      state.profile=gait?.profile
      state.native=native
      state.mode=mode;state.clip=a.clip;state.from.set(state.impact??state.pose);state.fade=state.ready?1:0
      state.impact=null
      if(gait?.kind==='turn'&&state.ready){
        // Blend from the previous world orientation in the new facing space.
        q.fromArray(state.from,3).premultiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),state.yaw-a.yaw))
        q.toArray(state.from,3)
      }
      state.changeLead=attack?.linked&&mode==='single'&&!a.kit&&cut?.fullBody&&!study&&state.ready
      if(state.changeLead){
        const feet=state.feet??=[V(),V()]
        feet[0].copy(state.current.j[6]);feet[1].copy(state.current.j[7])
        state.support=feet[0].y<feet[1].y?0:1
      }
      // Bring the long blade back across the body over several samples.
      // This blends only the pose. Movement and the next input remain live.
      const returnBlade=gait&&gait.profile.key==='odachi'&&state.attack?.type==='light'&&!gait.guard
      state.duration=a.action?.reaction||gait?.kind==='turn'?3:
        returnBlade?(gait.moving?10:14):
        state.changeLead?Math.min(14,Math.floor((attack.on-1)/attack.rate)):
        attack?.linked&&!a.kit?8:5
    }
    state.attack=attack
    state.yaw=a.yaw
    const blend=state.fade?state.fade/state.duration:0,start=state.fade===1
    if(state.fade){
      mixPose(state.pose,state.from,samples,blend)
      if(state.changeLead&&blend<1)changeLead(state,a,blend)
      if(++state.fade>state.duration)state.fade=0
    }else state.pose.set(samples)
    if(a.kit?.key==='kama'){
      const rig=a.kamaRig??=createKamaRig(parents,a.kit.pack)
      const motion=guarding?a.kit.pack.get(2061):gait?.layer??native
      const frame=guarding?Math.floor(a.pose):gait?.layer?gait.frame*motion.n/gait.motion.n:gait?.frame??a.pose
      rig.sample(state.pose,motion?.weapon?motion:a.kit.pack.get(2061),frame,blend,start,!motion?.weapon)
      rig.move(a,gait,blend)
    }else a.kamaRig=null
    a.duelPose=a.kamaRig?.pose??state.pose;a.poseVersion=(a.poseVersion??0)+1
    world.makeRotationY(a.yaw).setPosition(a.x,a.air?.78*Math.sin(Math.PI*a.air/23):a.lift||0,a.z)
    const prev=state.current,out=state.last
    for(let i=0;i<22;i++){
      const k=i*7,m=matrices[i]
      m.compose(pos.fromArray(a.duelPose,k),q.fromArray(a.duelPose,k+3).normalize(),one)
      m.premultiply(parents[i]<0?world:matrices[parents[i]])
      out.j[i].setFromMatrixPosition(m)
    }
    if(a.kamaRig){
      matrices[21].multiplyMatrices(world,a.kamaRig.blade)
      matrices[20].multiplyMatrices(world,a.kamaRig.weight)
      // Snapshot after inertia, floor constraints, turning and root motion.
      // Never keep references to the live matrices across simulation ticks.
      const chain=out.chain??=Array.from({length:kamaChain.last-kamaChain.first+1},V)
      for(let i=0;i<chain.length;i++)
        chain[i].setFromMatrixPosition(a.kamaRig.joints[kamaChain.first+i]).applyMatrix4(world)
    }else out.chain=null
    // Match the two rendered weapon sockets, including the shorter knife mesh.
    const left=!!a.action?.leftHand
    const socket=matrices[left?20:21],scale=(left?a.leftKnife:a.rightKnife)?.76:1
    if(a.kit){
      const {edge,paired,other,shaft}=a.kit
      out.base.fromArray(edge[0]).applyMatrix4(matrices[21])
      out.tip.fromArray(edge[1]).applyMatrix4(matrices[21])
      if(shaft){
        out.off.base.fromArray(shaft[0]).applyMatrix4(matrices[21])
        out.off.tip.fromArray(shaft[1]).applyMatrix4(matrices[21])
      }else if(paired){
        out.off.base.fromArray(other[0]).applyMatrix4(matrices[20])
        out.off.tip.fromArray(other[1]).applyMatrix4(matrices[20])
      }
    }else{
      out.base.set(0,0,.068*scale).applyMatrix4(socket)
      out.tip.set(.029,0,scale).applyMatrix4(socket)
      if(mode==='dual'&&!left){
        const size=a.leftKnife?.76:1
        out.off.base.set(0,0,.068*size).applyMatrix4(matrices[20])
        out.off.tip.set(.029,0,size).applyMatrix4(matrices[20])
      }
    }
    state.current=out;state.last=prev
    state.ready=true
    return state
  }
  function attack(a,clip,focus,damage,heavy=false,motion=null){
    const [on,off,dodge,chain,move,end,rate,stride]=moves[clip]
    a.action={name:clip,frame:0,attack:true,focus,damage,heavy,on,off,dodge,link:chain,move,end,
      rate:a.team?(clip==='quickCut'?1.03:clip==='strong'?.89:.73):rate,stride,spent:false,chain:false,open:false}
    if(motion){
      Object.assign(a.action,strikeTiming(motion),{motion})
      a.action.preview=!['普攻','强攻击','移动攻击','武技'].includes(motion.row[5])
      const key=motion.row[2]+'/'+motion.id
      // The draw release is classified as 蓄力. Its audio never opens a hit window.
      if(key==='3664/5003')a.action.preview=false
      if(!a.action.preview)a.action.sounds=tracks?.[key]
    }
    const act=a.action
    act.guardAt??=Math.min(act.link,act.dodge+1)
    act.buffer=Math.max(6,act.link-15)
    act.close=Math.min(act.end,act.link+14)
    a.bracing=false
    return a.action
  }
  function roll(a,dir){
    const yaw=Math.hypot(dir.x,dir.z)>.1?Math.atan2(dir.x,dir.z):a.yaw+Math.PI
    const quadrant=(Math.round(wrap(yaw-a.yaw)/(Math.PI/2))+4)%4
    const name=['roll','stepLeft','stepBack','stepRight'][quadrant]
    a.action={name,roll:true,frame:0,rate:1.32,end:51,move:39,dodge:41,link:34,stride:.71,safe:false}
    a.yaw=yaw-quadrant*Math.PI/2
  }
  function recoil(a,source,hit,heavy=false,kind='hit'){
    const forward=angle(source,a)
    const lateral=hit?Math.sin(Math.atan2(hit.velocity.x,hit.velocity.z)-a.yaw):0
    const side=Math.abs(lateral)>.56
    const name=kind==='break'?'broken':kind==='block'?heavy?'brace':'parry':
      heavy?'stagger':side?lateral>0?'reelLeft':'reelRight':'flinch'
    const end={flinch:21,reelLeft:24,reelRight:24,stagger:36,broken:61,parry:13,brace:22}[name]
    a.action={name,frame:0,reaction:true,broken:kind==='break',block:kind==='block',end,link:end,dodge:kind==='block'?5:end-4,
      rate:1.09,move:end,stride:kind==='block'?.27:.48}
    if(a.action.broken)a.action.duration=end+17
    impact(a,source,hit,heavy,kind)
    a.bracing=false
    a.direction=forward
    a.push=kind==='block'?.8:heavy?3.2:1.65
    if(a.team){a.delay=kind==='break'?24:kind==='block'?1:9;a.counter=kind==='block'}
  }
  function impact(a,source,hit,heavy,kind='hit'){
    // Display the load on the contact tick, without advancing either clip or
    // rewriting the collision snapshots. The next blend starts right here.
    const state=rigs.get(a)
    if(state?.ready&&hit){
      const forward=angle(source,a)
      const lateral=Math.sin(Math.atan2(hit.velocity.x,hit.velocity.z)-a.yaw)
      const pose=state.impact=state.pose.slice()
      const amount=kind==='break'?.18:kind==='block'?.045:heavy?.14:.078
      // Keep both chain sockets and the parrying blade fixed at impact.
      const bone=a.kamaRig||kind==='block'?10:8,k=bone*7+3
      const side=hit.attacker===a.id?-lateral:lateral
      const dir=forward+side*.8
      // Exported bone axes vary with the pose. Compute the bend in world
      // space, then express it in the actual parent frame of this joint.
      const joints=state.current.j
      bend.subVectors(joints[11],joints[bone]).cross(pos.set(Math.sin(dir),0,Math.cos(dir))).normalize()
      tilt.identity()
      for(let i=parents[bone];i>=0;i=parents[i])tilt.premultiply(q.fromArray(pose,7*i+3))
      tilt.premultiply(q.setFromAxisAngle(up,a.yaw)).normalize().invert()
      bend.applyQuaternion(tilt)
      tilt.setFromAxisAngle(bend,amount)
      q.fromArray(pose,k).premultiply(tilt).normalize().toArray(pose,k)
      a.duelPose=pose
      a.uploaded=-1
    }
  }
  function step(a,b,emit){
    const act=a.action,prev=act.frame
    let tempo=act.attack&&prev>=act.on-1&&prev<=act.off?1:act.rate
    if(act.broken){
      // Keep the initial loss of balance sharp. Spend the extra time on
      // regaining footing, without looping the source or reapplying root travel.
      const t=act.elapsed=(act.elapsed??0)+1
      tempo=(t<=16?t:t<=50?16+(t-16)*.5:t-17)-prev
    }
    if(act.hold&&prev>=5&&prev<act.on-2&&!act.charged){
      act.charge=(act.charge??0)+1
      tempo=Math.min(.22,(act.on-2-prev)*.5)
      if(act.charge>=24){
        act.charged=true;act.damage+=16
        emit('charged',a)
      }
    }
    const f=act.frame=Math.min(prev+tempo,act.end)
    const root=(act.motion??(a.kit&&readyMotion(a.kit,act.name))??clips[act.name]).root
    if(act.attack){
      if(act.focus&&f<act.on-2){
        // Aim the actor, never the animated weapon socket. The full-body
        // KayKit cleave and thrust pass beside the shoulder, off the centreline.
        const cut=!a.kit&&a.gripMode==='single'&&strike(act.leftHand?'left':'single',act.name)
        const aimOffset=act.aimOffset??(cut?.source?.startsWith('1H_')?(act.leftHand?leftAngle:singleAngle)[act.name]:
          cut?.fullBody&&(act.name==='slash1'||act.name==='slash2')?.1:0)
        const bias=act.name==='strong'&&!a.gripMode?.145:aimOffset
        act.stepAngle=aimOffset
        const delta=wrap(angle(a,act.focus)+bias-a.yaw)
        a.yaw+=Math.sign(delta)*Math.min(Math.abs(delta),a.team?.043:.08)
      }
      if(act.sounds){
        for(const [frame,cue] of act.sounds){
          // Allow a grip chord to undo its opening light attack in the first five ticks.
          const at=act.opener?Math.max(6,frame):frame
          if(crossed(prev,f,at,prev===0))emit('swing',a,{cue,heavy:act.heavy})
        }
      }else if(!act.preview&&prev<act.on-2&&f>=act.on-2)emit('swing',a,act.heavy)
      act.open=!act.preview&&overlapsWindow(prev,f,act.on,act.off)
    }
    if(act.roll)act.safe=f>=2&&f<25
    act.chain=f>=act.link
    if(root&&!act.preview){
      rootDelta(displacement,root,prev,f)
      const dx=displacement[0]*act.stride
      let dz=displacement[1]*act.stride
      if(act.attack&&dz>0&&Math.abs(wrap(angle(a,b)-a.yaw))<1.2)
        dz=Math.min(dz,Math.max(0,dist(a,b)-(act.stopAt??1.08)))
      rotatePlanar(displacement,dx,dz,(act.stepAngle??0)-a.yaw)
      a.x+=displacement[0];a.z+=displacement[1]
    }
    a.clip=act.name;a.pose=f
    if(f>=act.end)a.action=null
    return true
  }
  // Multi-combatant scenes bake each body once, then compare pairs against
  // the same two snapshots. Rebaking per pair destroys the swept interval.
  function contacts(p,e,guard,line,resolve,emit,poses=null){
    if(!p.hp||!e.hp)return
    const A=poses?poses.get(p):bake(p),B=poses?poses.get(e):bake(e)
    // FX marks are independent of sound and collision. Contacts keep their
    // complete swept interval even when the short blade highlight has faded.
    function trail(a,state){
      const act=a.action
      if(!emit||!act?.attack||act.preview)return
      const range=act.motion?.row[2]===3664?bladeMarks[act.motion.id]:null
      const on=range?.[0]??act.on,off=range?.[1]??act.off
      const glow=act.hold&&act.charge>0&&act.frame<act.on
      if(glow||act.frame>=on&&act.frame<=off)
        emit('blade',a,{from:state.last,to:state.current,glow,act})
    }
    trail(p,A);trail(e,B)
    const check=(a,b,src,dst,defend)=>{
      const act=a.action
      if(!act?.attack||!act.open||act.spent||b.action?.safe||dist(a,b)>(a.kit?.key==='kama'?12:a.kit?4.8:3.4)||!line(a,b))return
      const guardFacing=canGuard(defend,angle(b,a)-b.yaw)
      let hit=sweepBlade(src.last,src.current,dst.last,dst.current,guardFacing)
      if(a.kit?.shaft||a.kit?.paired||a.gripMode==='dual'&&a.leftBlade&&!act.leftHand&&clips['kk_dual_'+act.name]){
        const other=sweepBlade(src.last.off,src.current.off,dst.last,dst.current,guardFacing)
        if(other&&(!hit||other.t<hit.t)){hit=other;hit.secondary=true}
      }
      if(src.current.chain)
        hit=sweepChain(src.last.chain??src.current.chain,src.current.chain,dst.last,dst.current,guardFacing,hit)
      if(!hit||!line(a,hit.point))return
      return {a,b,act,hit}
    }
    const x=check(p,e,A,B,e.bracing),y=check(e,p,B,A,guard)
    const first=x&&y?x.hit.t<=y.hit.t?x:y:x||y
    if(!first)return
    const {act,a,b,hit}=first
    act.spent=true
    hit.attacker=a.id;hit.defender=b.id;hit.frame=act.frame;hit.segment=act.index??0
    hit.heavy=act.heavy;hit.thrust=act.name==='strong'&&(!a.kit||a.kit.key==='yari')
    hit.weapon=a.kit?.key??'katana'
    if(act.sounds){
      // Classify an existing contact only. The physical sweep above owns its timing.
      const closest=act.sounds.reduce((x,y)=>Math.abs(y[0]-act.frame)<Math.abs(x[0]-act.frame)?y:x)
      hit.thrust=closest[1].endsWith('_STAB')
    }
    resolve(a,b,act,hit)
  }
  return {attack,roll,recoil,impact,step,contacts,bake}
}
const bladeMarks={2100:[16,24],3100:[26,31],4100:[12,18]}

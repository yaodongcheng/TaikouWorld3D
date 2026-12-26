import {presentationAlpha} from '@astra/engine/motion'
import {Matrix4,Quaternion,Vector3} from 'three'
import {mixPose} from '@astra/engine/animation'

const height=a=>a.air?.78*Math.sin(Math.PI*a.air/23):a.lift||0
const lerp=(a,b,t)=>a+(b-a)*t
const weapon=rig=>({blade:new Matrix4(),weight:new Matrix4(),joints:rig.joints.map(()=>new Matrix4())})
const p=new Vector3(),q=new Quaternion(),scale=new Vector3()
const end=new Vector3(),rotation=new Quaternion(),size=new Vector3()
const up=new Vector3(0,1,0),turn=new Matrix4()
function matrix(out,a,b,t){
  a.decompose(p,q,scale)
  b.decompose(end,rotation,size)
  out.compose(p.lerp(end,t),q.slerp(rotation,t),scale.lerp(size,t))
}
// A pivot can flip the controller by pi while the root bone counter-rotates.
// Put both endpoints in the new facing space before blending that step.
function rebase(s,yaw){
  rotation.setFromAxisAngle(up,s.yaw-yaw)
  p.fromArray(s.pose).applyQuaternion(rotation).toArray(s.pose)
  q.fromArray(s.pose,3).premultiply(rotation).toArray(s.pose,3)
  if(s.rig){
    turn.makeRotationFromQuaternion(rotation)
    s.from.blade.premultiply(turn)
    s.from.weight.premultiply(turn)
    for(const m of s.from.joints)m.premultiply(turn)
  }
  s.yaw=yaw
}

// Snapshot only the last fixed step. The sampler never advances a clip, a
// contact sweep or the chain dynamics, even with several draws per step.
export function createDojoView(){
  let states=new WeakMap()
  function capture(people){
    for(const a of people){
      if(!a.duelPose||a.hidden)continue
      let s=states.get(a)
      if(!s){
        const draw=Object.create(a)
        draw.duelPose=new Float32Array(a.duelPose.length)
        s={draw,pose:new Float32Array(a.duelPose.length)}
        states.set(a,s)
      }
      s.x=a.x;s.z=a.z;s.y=height(a);s.yaw=a.yaw
      s.version=a.poseVersion;s.kit=a.kit;s.rig=a.kamaRig
      s.pose.set(a.duelPose)
      if(s.rig){
        const from=s.from??=weapon(s.rig)
        s.chain??=weapon(s.rig)
        from.blade.copy(s.rig.blade);from.weight.copy(s.rig.weight)
        for(let i=0;i<from.joints.length;i++)from.joints[i].copy(s.rig.joints[i])
      }
    }
  }
  function present(people,alpha){
    for(const a of people){
      const s=states.get(a)
      if(!s)continue
      s.active=false
      // Hit stops, equipment changes, arena resets and substitution teleports
      // must show the authoritative state immediately.
      if(a.hidden||s.kit!==a.kit||s.rig!==a.kamaRig)continue
      const t=presentationAlpha(alpha,s.version,a.poseVersion,Math.hypot(a.x-s.x,a.z-s.z),.65)
      if(t===null)continue
      const d=s.draw,angle=a.yaw-s.yaw
      if(Math.cos(angle)<0)rebase(s,a.yaw)
      d.x=lerp(s.x,a.x,t);d.z=lerp(s.z,a.z,t)
      d.air=0;d.lift=lerp(s.y,height(a),t)
      d.yaw=s.yaw===a.yaw?a.yaw:s.yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*t
      mixPose(d.duelPose,s.pose,a.duelPose,t)
      d.uploaded=-1
      d.kamaRig=null
      if(s.rig){
        const {chain,from,rig}=s
        matrix(chain.blade,from.blade,rig.blade,t)
        matrix(chain.weight,from.weight,rig.weight,t)
        for(let i=0;i<chain.joints.length;i++)matrix(chain.joints[i],from.joints[i],rig.joints[i],t)
        chain.midIdle=rig.midIdle
        d.kamaRig=chain
      }
      s.active=true
    }
  }
  function actor(a){
    const s=states.get(a)
    return s?.active?s.draw:a
  }
  return {capture,present,actor,reset(){states=new WeakMap()}}
}

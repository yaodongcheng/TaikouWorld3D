import {locomotion} from './locomotion.mjs'
import {createDuel} from './duel.mjs'
import {mixPose} from '@astra/engine/animation'
import {angleDelta,turnTowards} from '@astra/engine/motion'

const buffer=()=>new Float32Array(392)
export function fieldProfile(clips){
  const pack=new Map()
  for(const [key,c] of Object.entries(clips)){
    if(c.data.length!==c.n*392)throw Error('尾张骨架不匹配 '+key)
    // The controller moves the character. Keep vertical travel and joint motion.
    for(let k=0;k<c.data.length;k+=392)c.data[k]=c.data[k+2]=0
    if(Number.isInteger(+key))pack.set(+key,c)
  }
  return {key:'katana',pack,stance:2000,clips}
}

// A battle owns its rigs, while roster and wounds stay in the simulation.
// The same pose feeds the socket in Three and the swept blade in createDuel.
export function fieldCombat(clips,parents){
  const profile=fieldProfile(clips)
  let duel,slots
  const poses=new Map()
  function reset(actors,camp){
    duel=createDuel(clips,parents)
    poses.clear()
    slots=actors.map((a,i)=>({
      body:{id:a.id,team:a.side<0?1:0,gripMode:'both',yaw:Math.PI-a.dir,x:a.x,z:-a.y},
      profile:{...profile},last:buffer(),out:{pose:buffer()},age:i*11,fall:0
    }))
    sample(actors,camp,true)
  }
  function sample(actors,camp=false,initial=false){
    for(const [i,a] of actors.entries()){
      const s=slots[i],b=s.body
      if(b.duelPose)s.last.set(b.duelPose)
      s.px=b.x;s.py=-b.z;s.prev=b.yaw
      b.x=a.x;b.z=-a.y;b.hp=a.hp
      const desired=Math.PI-a.dir,turn=angleDelta(b.yaw,desired)
      b.yaw=turnTowards(b.yaw,desired,(a.cut||a.roll) ? .65 : .43)
      b.guardPose=b.bracing=a.block
      let clip,frame,cut
      if(!a.hp){clip='fallBack';frame=Math.min(clips.fallBack.n-1,s.fall++)}
      else if(a.broken){clip='hurt';frame=23}
      else if(a.roll){clip='1090';frame=(.42-a.roll)*60}
      else if(a.hit){clip='hurt';frame=6+Math.max(0,.24-a.hit)*90}
      else if(a.cut){cut=a.cut.id;frame=a.cut.frame}
      else if(a.swing){cut=2100;frame=12+(.36-a.swing)*60}
      else if(a.wind){clip='2100';frame=2+(1-Math.min(1,a.wind/(a.side<0?.68:.86)))*9}
      else if(camp&&i){clip='stand';frame=s.age%clips.stand.n}
      if(cut){
        clip=cut===5003?'iai':String(cut)
        if(!b.action?.attack||b.action.motion.id!==cut||frame<b.action.frame-.5){
          const heavy=cut%1000===300||cut===5003
          const motion={...clips[clip],id:cut,row:[,,3664,,,cut===5003?'蓄力':heavy?'强攻击':'普攻']}
          duel.attack(b,heavy?'strong':'slash1',null,a.cut?.damage??1,heavy,motion)
          b.action.frame=Math.max(0,frame-1)
        }
        // The field controller already moves the root and resolves spacing.
        // Use the original attack timeline, including its one-contact budget.
        duel.step(b,null,()=>{})
        b.clip=clip
        b.gait=null
      }else{
        b.action=a.roll?{safe:a.roll>.12}:null
        if(clip){b.clip=clip;b.pose=Math.max(0,frame);b.gait=null}
        else{
          s.profile.stance=a.stance
          const speed=60*Math.hypot(a.dx,a.dy)
          const angle=speed>.04?angleDelta(b.yaw,Math.atan2(a.dx,-a.dy)):0
          const stick=speed<.04?0:speed<2.23?.32:1
          b.gait=locomotion(s.profile,b.gait,stick,angle,a.sprinting,a.block,turn,speed)
          b.clip=b.gait.kind;b.pose=b.gait.frame
        }
      }
      s.age++
      poses.set(b,duel.bake(b))
      if(initial)s.last.set(b.duelPose)
    }
  }
  function contacts(actors,resolve){
    sample(actors)
    for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
      if(actors[i].side===actors[j].side||!actors[i].hp||!actors[j].hp)continue
      const left=slots[i].body,right=slots[j].body
      duel.contacts(left,right,left.bracing,()=>true,(source,target,act,hit)=>{
        const from=source===left?i:j,to=from===i?j:i
        resolve(actors[from],actors[to],act,hit)
        if(actors[to].hit||actors[to].broken)target.action=null
      },null,poses)
    }
  }
  function read(i,alpha){
    const s=slots[i],b=s.body,out=s.out
    out.x=s.px+(b.x-s.px)*alpha
    out.y=s.py+(-b.z-s.py)*alpha
    out.yaw=s.prev+(b.yaw-s.prev)*alpha
    mixPose(out.pose,s.last,b.duelPose,alpha)
    out.action=b.clip;out.frame=b.pose
    return out
  }
  return {reset,sample,contacts,read}
}

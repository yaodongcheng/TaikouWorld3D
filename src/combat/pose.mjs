import {locomotion} from './locomotion.mjs'
import {createDuel,duelClips} from './duel.mjs'
import {katanaBranches} from './armory.mjs'
import {mixPose} from '@astra/engine/animation'
import {angleDelta,turnTowards} from '@astra/engine/motion'

const buffer=()=>new Float32Array(392)
export function fieldProfile(clips){
  const pack=new Map()
  for(const [key,c] of Object.entries(clips)){
    if(c.data.length!==c.n*392)throw Error('尾张骨架不匹配 '+key)
    // The controller moves the character. Keep vertical travel and joint motion.
    for(let k=0;k<c.data.length;k+=392)c.data[k]=c.data[k+2]=0
    if(Number.isInteger(+key))pack.set(+key,{...c,id:+key,row:[,,3664]})
  }
  if(!pack.get(2061)?.n)throw Error('尾张缺少移动格挡上身动作 2061')
  for(const id of Object.values(katanaBranches).flat(2))if(!pack.has(id))throw Error('缺少刀法 '+id)
  for(const [key,id] of Object.entries({...duelClips,guard:2061,parry:2064})){
    if(!clips[id])throw Error('缺少动作 '+id)
    clips[key]=clips[id]
  }
  return {key:'katana',pack,stance:2000,clips}
}

// A battle owns its rigs, while roster and wounds stay in the simulation.
// createDuel always sweeps its own committed pose. A presenter may continue
// the visible blade after contact authority ends, without moving that sweep.
export function fieldCombat(clips,parents,line=()=>true,makePresentation){
  const profile=fieldProfile(clips)
  let duel,slots
  const poses=new Map()
  const feedback={emit:()=>{}}
  const slot=(a,i)=>({
      body:{id:a.id,slot:i,team:a.side<0?1:0,gripMode:'both',yaw:Math.PI-a.dir,x:a.x,z:-a.y},
      present:makePresentation?.(clips),profile:{...profile},last:buffer(),out:{pose:buffer()},age:i*11,fall:0
    })
  // A fresh arrival has no blade trail. Preserve everybody else's live action.
  function replace(actors,i){
    poses.delete(slots[i].body)
    slots[i]=slot(actors[i],i)
    sample(actors,false,true,i)
  }
  function reset(actors,camp){
    duel=createDuel(clips,parents,null,false,feedback.tracks)
    poses.clear()
    slots=actors.map(slot)
    sample(actors,camp,true)
  }
  // Move each existing rig and its swept-blade history with the person.
  // Resetting combat here would also rewind attacks by the other side.
  function reseat(actors){
    const byId=new Map(slots.map(s=>[s.body.id,s]))
    const next=actors.map(a=>byId.get(a.id))
    if(next.length!==slots.length||next.includes(undefined)||new Set(next).size!==slots.length)
      throw Error('换人名册冲突')
    slots=next
    slots.forEach((s,i)=>{s.body.slot=i})
  }
  function sample(actors,camp=false,initial=false,only=-1){
    for(const [i,a] of actors.entries()){
      if(only>=0&&only!==i)continue
      const s=slots[i],b=s.body
      if(b.duelPose)s.last.set(s.display?.pose??b.duelPose)
      s.px=b.x;s.py=-b.z;s.prev=b.yaw
      b.x=a.x;b.z=-a.y;b.hp=a.hp
      b.lift=feedback.height?.(b.x,b.z)??0
      const desired=Math.PI-a.dir,turn=angleDelta(b.yaw,desired)
      b.yaw=turnTowards(b.yaw,desired,(a.cut||a.roll) ? .65 : .43)
      b.guardPose=b.bracing=a.block
      let clip,frame,cut
      if(!a.hp){clip='fallBack';frame=Math.min(clips.fallBack.n-1,s.fall++)}
      else if(a.broken){clip='2063';frame=Math.min(clips[2063].n-1,(1.15-a.broken)*60)}
      else if(a.roll){clip=String(a.rollClip??1090);frame=(.42-a.roll)*60*1.32}
      else if(a.hit){clip='hurt';frame=6+Math.max(0,.24-a.hit)*90}
      else if(a.cut){cut=a.cut.id;frame=a.cut.frame}
      else if(a.swing){cut=2100;frame=12+(.36-a.swing)*60}
      else if(a.wind){clip='2100';frame=2+(1-Math.min(1,a.wind/(a.side<0?.68:.86)))*9}
      else if(camp&&i){clip='stand';frame=s.age%clips.stand.n}
      if(b.action?.reaction&&a.hp&&!cut&&!a.wind&&!a.roll){
        b.gait=null
        duel.step(b,null,feedback.emit)
      }else if(cut){
        clip=cut===5003?'iai':String(cut)
        if(!b.action?.attack||b.action.motion.id!==cut||frame<b.action.frame-.5){
          const heavy=a.cut?.heavy??(cut%1000===300||cut===5003)
          const motion={...clips[clip],id:cut,row:[,,3664,,,cut===5003?'蓄力':heavy?'强攻击':'普攻']}
          duel.attack(b,heavy?'strong':'slash1',null,a.cut?.damage??1,heavy,motion)
          b.action.frame=Math.max(0,frame-1)
        }
        // The field controller already moves the root and resolves spacing.
        // Use the original attack timeline, including its one-contact budget.
        if(a.cut)for(const key of ['damage','index','linked','final','execute','executionBonus','hold','charge','charged']){
          if(a.cut[key]!=null)b.action[key]=a.cut[key]
        }
        duel.step(b,null,feedback.emit,frame)
        b.clip=clip
        b.gait=null
      }else{
        b.action=a.roll?{safe:frame>=2&&frame<25}:null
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
      if(s.present)s.display=s.present(a,b,initial,camp,cut,frame)
      b.sourceClip=duelClips[b.clip]??b.clip
      if(!initial)feedback.step?.(b,s.display?.motion)
      if(initial)s.last.set(s.display?.pose??b.duelPose)
    }
  }
  function contacts(actors,resolve){
    sample(actors)
    const candidates=[],drawn=new Set()
    function trail(event,b,data){
      if(drawn.has(b))return
      drawn.add(b)
      feedback.emit(event,b,data)
    }
    for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
      if(actors[i].side===actors[j].side||!actors[i].hp||!actors[j].hp)continue
      const left=slots[i].body,right=slots[j].body
      duel.contacts(left,right,left.bracing,line,null,trail,poses,candidates)
    }
    // Compare identifiers by code unit, independent of the browser locale.
    const byId=(a,b)=>a.id===b.id?0:String(a.id)<String(b.id)?-1:1
    candidates.sort((x,y)=>x.hit.t-y.hit.t||byId(x.a,y.a)||byId(x.b,y.b))
    for(const candidate of candidates){
      duel.commit(candidate,(source,target,act,hit)=>{
        const a=actors[source.slot],b=actors[target.slot]
        const outcome=resolve(a,b,act,hit)
        target.hp=b.hp
        if(!outcome?.result)return
        if(outcome.guarded){
          if(a.broken||outcome.perfect)duel.recoil(source,target,hit,true,a.broken?'break':'hit')
          duel.recoil(target,source,hit,act.heavy&&!outcome.perfect,b.broken?'break':'block')
        }else if(b.hp){
          if(target.action?.broken)duel.impact(target,source,hit,act.heavy)
          else duel.recoil(target,source,hit,act.heavy,b.broken?'break':'hit')
        }else target.action=null
      })
    }
  }
  function hold(){
    for(const s of slots){
      const b=s.body
      s.last.set(s.display?.pose??b.duelPose);s.px=b.x;s.py=-b.z;s.prev=b.yaw
    }
  }
  function read(i,alpha){
    const s=slots[i],b=s.body,out=s.out
    out.x=s.px+(b.x-s.px)*alpha
    out.y=s.py+(-b.z-s.py)*alpha
    out.yaw=s.prev+(b.yaw-s.prev)*alpha
    mixPose(out.pose,s.last,s.display?.pose??b.duelPose,alpha)
    if(s.display)out.motion=s.display.motion
    out.gaitId=b.gait?.motion.id;out.gaitLoop=!['turn','stop'].includes(b.gait?.kind)
    out.sourceClip=b.sourceClip;out.poseFrame=b.pose
    out.action=b.clip;out.frame=b.pose
    return out
  }
  function visible(a,b){
    return line({x:a.x,z:-a.y},{x:b.x,z:-b.y})
  }
  return {reset,reseat,replace,sample,contacts,read,visible,feedback,hold}
}

import {compileTrack} from '@astra/engine/timeline'

// These are presentation events, never combat commands. A contact is resolved
// by the sweep, including block, guard break and deflection, not by an AV cue.
const mix={
  '脚步与落地':['step',.46,1,6], '衣甲与移动':['cloth',.16,0,5],
  '武器':['swing',.52,2,5], '居合破风':['swing',.26,2,5],
  '发力与语音':['effort',.23,1,3]
}
const levels={
  FT_GROUND_LAND:.65,FT_GROUND_RELEASE:.33,WPN_GIRD_KATANA:.2,
  WPN_BATTOU:.42,WPN_NOUTOU:.34,WPN_BOW_DRAW:.75,WPN_BOW_SHOOT:.26
}
function allowed(event,lane,moving){
  if(!mix[event.kind])return false
  if(lane==='upper'){
    // JP56 1006 contains both directions and another move past frame 52.
    if(event.kind==='脚步与落地')return false
    if(event.event==='WPN_SLASH_BACK_KATANA')return false
  }
  if(lane==='tail'&&moving&&event.kind==='脚步与落地')return false
  return true
}

export function characterAudio(bank,play){
  const programs=new Map(),wearers=new WeakMap()
  function program(key,reverse){
    const def=bank.tracks[key]
    if(!def?.events.length)return
    const name=key+(reverse?'-':'+')
    if(!programs.has(name)){
      const markers=def.events.map(e=>({id:e,at:reverse?def.n-1-e.frame:e.frame}))
      programs.set(name,{def,track:compileTrack({duration:def.n,markers})})
    }
    return programs.get(name)
  }
  function state(actor){
    if(!wearers.has(actor))wearers.set(actor,{})
    return wearers.get(actor)
  }
  // The player and battle advance at 60 Hz. Residents use the same unwrapped
  // stride coordinate as the displayed pose. Reading the graph never emits.
  function visit(actor,lane,key,frame,{loop=false,reverse=false,start=0,serial=0,tail=false,moving=false,absolute=false}={}){
    const slots=state(actor),p=program(key,reverse)
    if(!p){delete slots[lane];return}
    const {def,track}=p,n=def.n
    const source=reverse?n-1-frame:frame
    const to=loop?source%n:Math.min(n-1,Math.max(0,source))
    const last=slots[lane]
    const enter=last?.p!==p||last.serial!==serial
    const from=enter?(loop?to:Math.min(start,to)):last.to
    const cycles=enter||!loop?0:absolute?Math.floor(source/n)-Math.floor(last.source/n):Number(to<from)
    slots[lane]={p,serial,to,source}
    if(cycles<0||cycles>2||(!cycles&&to<from))return
    track.visit({from,to,cycles,entering:enter},e=>{
      if(!allowed(e,tail?'tail':lane,moving))return
      if(lane==='upper'&&(reverse&&e.event==='WPN_NOUTOU'||!reverse&&e.event==='WPN_BATTOU'))return
      const [group,gain,priority,limit]=mix[e.kind]
      const volume=levels[e.event]??gain
      const variation=group==='step'?.034:e.event.startsWith('WPN_KATANA_')?.027:0
      const position=[actor.x,actor.y??-actor.z,group==='step'?.08:1.15]
      play(e.cue,{group,priority,limit,volume,position,range:group==='step'?12:20,variation},
        {actor:actor.id,clip:key,id:def.id,event:e.event,frame:e.frame,group})
    })
  }
  function stride(actor,source){
    if(source)visit(actor,'stride',source.id,source.frame,{loop:true,absolute:true})
    else delete state(actor).stride
  }
  function fixed(actor,m,body){
    const lanes=state(actor),gait=body.gaitId??body.gait?.motion.id
    const frame=body.poseFrame??body.pose
    const source=body.sourceClip
    if(m.frame!=null)visit(actor,'action',150,m.frame,{start:60})
    else if(m.cut||m.recovery){
      const id=m.cut||m.recovery.id
      visit(actor,'action',id===5003?'iai':id,m.sample??m.recovery.frame,
        {serial:m.sequence,tail:!!m.recovery,moving:m.recovery?.moving})
    // The windup already consumes the opening frames of the upcoming swing.
    }else if(m.base==='combat/wind')visit(actor,'action',source,frame,{serial:m.sequence+1})
    else if(m.base.startsWith('combat/')&&gait==null)visit(actor,'action',source,frame)
    else delete lanes.action
    if(gait!=null&&m.frame==null&&(m.weapon==='blade/ready'||m.base==='combat/guard'))
      visit(actor,'gait',gait,frame,{loop:body.gaitLoop??!['turn','stop'].includes(body.gait?.kind)})
    else delete lanes.gait
    const item=m.item
    if(item)visit(actor,'upper',item.id,item.frame,{reverse:item.reverse,start:item.start})
    else delete lanes.upper
  }
  return {fixed,stride,reset:actor=>wearers.delete(actor)}
}

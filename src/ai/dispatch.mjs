// Archived courier and gate policy. Command authority and navigation stay with the host.
export function dispatchGoal(w,a,enemy,{dist,command,can,gatePortal}){
  const intent=w.def.roles[a.id]?.intent
  const holder=w.people[w.owner]
  if(intent==='receive'){
    if(w.t>7)command(w,a)
    return enemy&&dist(a,enemy)<4?enemy:null
  }
  if(intent==='guard'&&!w.gate){
    if(w.t>=4||w.flags.deploy)command(w,a)
    return w.at.gate
  }
  if(a.side===1&&a===holder)return w.gate?w.people.lord:gatePortal.outside
  if(a.side===-1&&a===holder)return w.at.withdraw
  if(w.dropped&&can(w,a,'carry'))return w.dropped
  if(a.side===1&&!w.gate)return null
  if(enemy&&dist(a,enemy)<5)return enemy
  if(a.side===1){
    if(intent==='guard'||w.flags.deploy)return holder||w.at.bridge
    return w.at.rally
  }
  return holder?.side===1?holder:w.dropped||w.at.bridge
}

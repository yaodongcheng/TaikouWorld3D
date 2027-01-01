export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
// Simulation relevance is independent of camera and projected mesh size.
export function proximity(previous,d){
  return d<(previous===0?7:5)?0:d<(previous<=1?16:13)?1:2
}
// Only the target search changes cadence. An action, its markers and
// collision sampling continue on the original clock, even across a tier.
export function searchDue(a,focus,tick,period){
  const d=focus?.hp?distance(a,focus):Infinity
  const prior=a.searchTier
  const tier=proximity(prior,d)
  a.searchTier=tier
  const interval=tier===0?3:tier===1?7:period
  return !a.target?.hp||tier<prior||tick%interval===a.id%interval
}
// Combat spaces use X/Z on the ground. The view rig looks along X/-Z.
export function fieldSight(blocked){
  return (a,b)=>{
    const n=Math.ceil(distance(a,b)*6)
    for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.05))return false
    return true
  }
}
export function viewClearance(blocked,limits=[]){
  return (o,d,max)=>{
    for(const [i,min,high] of limits){
      if(Math.abs(d[i])>.0001)max=Math.min(max,((d[i]>0?high:min)-o[i])/d[i])
    }
    // Astra's follow boom supplies a horizontal direction, even on a slope.
    for(let t=.05;t<max;t+=.08)if(blocked(o[0]+t*d[0],-o[1]-t*d[1],.28,o[2]+t*(d[2]??0)))return t
    return Math.max(.04,max)
  }
}
// A stable nearest valid target. The caller supplies faction, visibility,
// weapon range and the appropriate coordinate system through its score.
export function selectOpponent(actor,roster,score){
  let best=null,cost=Infinity
  for(const candidate of roster){
    if(candidate===actor||candidate.hp<=0)continue
    const value=score(actor,candidate)
    if(value<cost){best=candidate;cost=value}
  }
  return best
}
export const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
export const direction=yaw=>({x:Math.sin(yaw),z:Math.cos(yaw)})
export const towards=(a,b,k)=>a+wrap(b-a)*k
export const advance=(a,yaw,d)=>{a.x+=Math.sin(yaw)*d;a.z+=Math.cos(yaw)*d}
export function pose(a,clip,index){
  a.clip=clip;a.pose=Math.max(0,index)
}

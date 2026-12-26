import {Vector3} from 'three'
import {closestSegments,createSweep} from '@astra/engine/geometry'
const V=()=>new Vector3()
const capsules=[
  [10,11,.155,'head'],[9,10,.216,'chest'],[1,9,.213,'body'],
  [14,16,.102,'arm'],[15,17,.102,'arm'],[16,18,.088,'arm'],[17,19,.088,'arm'],
  [2,4,.126,'leg'],[3,5,.126,'leg'],[4,6,.097,'leg'],[5,7,.097,'leg']
]
// Keep the shared defender subdivision grid, guard tie order and authored folded-link cutoff.
const r=V(),nearest={}
const edgeA=V(),edgeB=V(),capA=V(),capB=V()
const speed=(a,b)=>Math.max(a.base.distanceTo(b.base),a.tip.distanceTo(b.tip))
export function defenderTravel(body0,body1,guard){
  let travel=0
  for(let k=1;k<20;k++)travel=Math.max(travel,body0.j[k].distanceTo(body1.j[k]))
  if(guard)travel=Math.max(travel,speed(body0,body1))
  return travel
}
export function sweepBlade(old,now,body0,body1,guard=false,radius=.024){
  return sweepSegment(old.base,old.tip,now.base,now.tip,body0,body1,guard,defenderTravel(body0,body1,guard),0,1,null,radius)
}
// Keep the legacy tolerance and iteration policy. Gameplay owns priority and damage.
const sweepQuery=createSweep(),contactOut={}
const sweepOptions={tolerance:.001,iterations:48,projected:false}
export function sweepSphere(old,blade,prev,zone,r){
 // Reject only when the full swept intervals are separated on a world axis.
 const margin=r+zone.r+sweepOptions.tolerance
 const a=old[0],b=old[1],c=blade[0],d=blade[1],p=zone.p
 if(Math.min(a.y,b.y,c.y,d.y)>Math.max(prev.y,p.y)+margin||
    Math.max(a.y,b.y,c.y,d.y)<Math.min(prev.y,p.y)-margin||
    Math.min(a.x,b.x,c.x,d.x)>Math.max(prev.x,p.x)+margin||
    Math.max(a.x,b.x,c.x,d.x)<Math.min(prev.x,p.x)-margin||
    Math.min(a.z,b.z,c.z,d.z)>Math.max(prev.z,p.z)+margin||
    Math.max(a.z,b.z,c.z,d.z)<Math.min(prev.z,p.z)-margin)return
 const hit=sweepQuery(contactOut,
  {a0:old[0],b0:old[1],a1:blade[0],b1:blade[1],radius:r},
  {a0:prev,b0:prev,a1:zone.p,b1:zone.p,radius:zone.r},sweepOptions)
 if(hit.status==='hit')return {t:hit.t,point:new Vector3(hit.ax,hit.ay,hit.az),zone:zone.n}
}
// Each equipped edge competes for the same earliest contact.
export function sweepEdges(edges,previous,body0,body1,radius){
  let first=null
  for(let i=0;i<edges.length;i++){
    if(Array.isArray(body1)){
      for(const [j,zone] of body1.entries()){
        const h=sweepSphere(previous[i]??edges[i],edges[i],body0?.[j]?.p??zone.p,zone,radius)
        if(h&&(!first||h.t<first.t))first=h
      }
      continue
    }
    const [base,tip]=edges[i],[a,b]=previous[i]??edges[i]
    const h=sweepBlade({base:a,tip:b},{base,tip},body0??body1,body1,false,radius)
    if(h&&(!first||h.t<first.t))first=h
  }
  return first
}
// Subdivide relative motion including the defender, not elapsed render frames.
export function sweepSegment(a0,b0,a1,b1,body0,body1,guard,travel,chainJoint=0,until=1,kamaChain=null,radius=.024){
  const radiusEdge=chainJoint?kamaChain.radius:radius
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

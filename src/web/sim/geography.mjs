// Scenario-independent travel helpers shared by the legacy Owari day and the
// versioned chronicle runtime. Coordinates are travel cells, never screen pixels.
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const xy=({x,y})=>({x,y})
export const minute=t=>String(Math.floor(t/3600)).padStart(2,'0')+'∶'+String(Math.floor(t/60)%60).padStart(2,'0')

export function route(map,start,targets,runner=false,fatigue=0,pace=1){
  let p=xy(start),time=0,visited=0
  const legs=[{...p,t:0}]
  for(const target of targets){
    const q=typeof target==='string'?map.sites[target]:target
    if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))return {status:'blocked'}
    let result=map.grid.march(p,q)
    if(result.status==='budgetExceeded')result=map.grid.march(p,q,{bias:15,budget:220000})
    if(result.status!=='found')return result
    visited+=result.visited
    for(const next of result.path){
      const d=distance(p,next)
      if(d<1e-9)continue
      const cost=map.grid.at(next.x,next.y)
      const kind=map.grid.ford(next.x,next.y)?'ford':cost===7?'road':cost===15?'trail':'field'
      const factor={ford:1.7,road:1,trail:1.12,field:1.28}[kind]
      time+=Math.ceil(d*(runner?435:1360)*factor*(1+fatigue/250)*pace)
      legs.push({...xy(next),t:time,kind})
      p=next
    }
  }
  return {status:'found',legs,time:Math.max(1,time),visited}
}

export function position(path,now){
  const t=now-path.start,legs=path.legs
  let lo=0,hi=legs.length-1
  if(t<=0)return xy(legs[0])
  if(t>=legs[hi].t)return xy(legs[hi])
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(legs[m].t<=t)lo=m
    else hi=m
  }
  const a=legs[lo],b=legs[hi],f=(t-a.t)/(b.t-a.t)
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
}

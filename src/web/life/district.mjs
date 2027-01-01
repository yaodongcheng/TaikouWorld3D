import {districtSpace} from '@astra/engine/settlement'
import {createGridPlanner} from '@astra/engine/navigation'

// One translation for the render pass, footprint, collision grid and actor movement.
// The study has no occupants. Bind the existing furnished dwelling on the south bank.
export function bridgeMarket(native,lot){
  const east=85,north=72
  const house=districtSpace([...lot.walls,...lot.fittings.map(f=>f.foot)],[])
  const inHouse=a=>a.x< -4.8&&a.x> -10.15&&Math.abs(a.y-2.8)<1.6
  // Sample the entire east-facing plot before setting the sill and tatami level.
  let rise=0
  for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
    const x=east+lot.x+lot.depth*(i/16-.5),y=north+lot.y+lot.width*(j/16-.5)
    rise=Math.max(rise,native.ground(x,y)+.018)
  }
  const ground=a=>inHouse(a)?rise+.055:native.ground(east+a.x,north+a.y)
  const free=(x,y,r=.16)=>{
    if(house.blocked(x,y,r+.12,{}))return false
    const u=east+x,v=north+y
    return native.free(u,v)&&native.free(u+r,v)&&native.free(u-r,v)&&native.free(u,v+r)&&native.free(u,v-r)
  }
  function obstruction([x,y],[u,v],d){
    for(let t=.16;t<d;t+=.07)if(!free(x+t*u,y+t*v,.06))return Math.max(.42,t-.16)
    return d
  }
  function walk(a,x,y){
    const n=Math.ceil(Math.hypot(x,y)/.06)
    for(let i=0;i<n;i++){
      if(free(a.x+x/n,a.y))a.x+=x/n
      if(free(a.x,a.y+y/n))a.y+=y/n
    }
  }
  // Cache paths for autonomous residents only. The player always supplies movement.
  const routes=new WeakMap(),width=81,height=245
  const index=a=>Math.round((a.y+20)*2)*width+Math.round((a.x+20)*2)
  const cell=i=>({x:i%width/2-20,y:Math.floor(i/width)/2-20})
  let planner
  function clear(a,b){
    const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*16)
    for(let i=1;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false
    return true
  }
  function next(a,b){
    // Turn into the east-facing entrance from the street, clear of the eaves.
    if(inHouse(b)&&a.x> -2.4&&!clear(a,b))b={x:-2,y:2.8}
    const prior=routes.get(a)
    if(prior?.x===b.x&&prior.y===b.y&&Math.hypot(prior.p.x-a.x,prior.p.y-a.y)>.1&&clear(a,prior.p))return prior.p
    if(clear(a,b))return b
    planner??=createGridPlanner(width,height,Array.from({length:width*height},(_,i)=>{
      const {x,y}=cell(i)
      return free(x,y,.21)?1:0
    }))
    const path=planner(index(a),index(b),{bias:1}).path
    if(path)for(const i of path.reverse()){
      const p=cell(i)
      if(Math.hypot(p.x-a.x,p.y-a.y)>.1&&clear(a,p)){
        routes.set(a,{x:b.x,y:b.y,p})
        return p
      }
    }
    return b
  }
  function stage(people){
    const positions={
      lord:[0,94.25,[[0,94.25]]],friend:[-1.05,92.8,[[1.1,14],[1.1,19]]],
      guard:[-1.22,16,[[-1.22,16],[-1.22,22]]],courier:[.52,14,[[1.2,27]]],
      elder:[1.15,25,[[2.8,28]]],rival:[-1.1,27,[[-2.8,28]]]
    }
    for(const a of Object.values(people)){
      const p=positions[a.role]
      if(p)[a.x,a.y,a.duty.stations]=p
    }
  }
  const place=a=>inHouse(a)?'自宅':a.y>86&&a.y<100&&Math.abs(a.x)<11?'御殿':
    Math.abs(a.x)<52&&a.y>26&&a.y<128?'清洲城内':Math.abs(a.x)<6&&a.y>=7&&a.y<=26?'清洲城门':'清洲町'
  const stops={elder:[1.37,12.2],rival:[-1.37,12.5]}
  // 井西米铺, from the existing bridge-market vendor view. Choose clear
  // standing points along its approach, outside the central castle AI grid.
  const front={x:-87,y:-52}
  const counter={x:-83.5,y:-55.7}
  function approach(start,end){
    let p=start
    for(let i=1;i<=40;i++){
      const q={x:start.x+(end.x-start.x)*i/40,y:start.y+(end.y-start.y)*i/40}
      if(!clear(p,q))break
      p=q
    }
    return p
  }
  const riceShop=approach(front,counter)
  const townGate=approach(front,{x:front.x-5,y:front.y+5})
  return {east,north,rise,ground,obstruction,walk,next,stage,place,stops,riceShop,townGate,street:front}
}

import {createGridPlanner} from '@astra/engine/navigation'
import {districtSpace} from '@astra/engine/settlement'
import {buildings,inValley,well,trunks,layoutRef} from './plan.mjs'
import {moat,moatBarriers} from './ground.mjs'
const box=(x,y,w,d)=>({x,y,w,d})
export const solids=[...buildings,...trunks,box(well.x,well.y,1.8,1.8)]
if(!inValley)solids.push(...moatBarriers())
const space=districtSpace(solids,[{id:'gate',x:0,y:moat.gate,c:1,s:0,width:2*moat.deckHalf,depth:.6,approach:1.5}])
export const gatePortal=space.gates[0]
const opened={gate:true},closed={gate:false}
export function blocked(x,y,open,r=.39,sight=false){
  if(Math.abs(x)>18-r||y< -27+r||y>30-r&&(inValley||Math.abs(x)>6.3-r||y>35.3-r))return true
  return space.blocked(x,y,r,open||inValley?opened:closed,sight)
}
export function walkStep(a,dx,dy){
  if(!blocked(a.x+dx,a.y,true))a.x+=dx
  if(!blocked(a.x,a.y+dy,true))a.y+=dy
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function clear(a,b,gate,sight=false){
  const n=Math.ceil(dist(a,b)*3)
  for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,gate,.31,sight))return false
  return true
}
// The residence extends beyond the original courtyard. At a stair, post or
// screen the closest grid centre can be inside solid geometry.
const grid=37,rows=63
function index(a,gate){
  const x=Math.round(a.x),y=Math.round(a.y)
  let best=-1,near=Infinity
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    const d=(a.x-i)**2+(a.y-j)**2
    if(d>=near||blocked(i,j,gate,.49)||!clear(a,{x:i,y:j},gate))continue
    best=(j+27)*grid+18+i;near=d
  }
  return best
}
const cells=Array.from({length:grid*rows},(_,i)=>({x:i%grid-18,y:Math.floor(i/grid)-27}))
const planners=[false,true].map(open=>createGridPlanner(grid,rows,cells.map(a=>blocked(a.x,a.y,open,.49)?0:1)))
export function reachable(a,b,open){
  const start=index(a,open),end=index(b,open)
  return start>=0&&end>=0&&(start===end||!!planners[+open](start,end,{bias:1}).path)
}
export function waypoint(w,a,b){
  // Route with shoulder clearance. A clear line of sight can still graze a corner.
  const reaches=p=>{
    if(layoutRef.id!=='lane')return clear(a,p,w.gate)
    const n=Math.ceil(dist(a,p)*10)
    for(let i=1;i<=n;i++)if(blocked(a.x+(p.x-a.x)*i/n,a.y+(p.y-a.y)*i/n,w.gate,.412))return false
    return true
  }
  if(reaches(b))return b
  const start=index(a,w.gate),end=index(b,w.gate)
  if(start<0||end<0)return b
  const route=planners[+w.gate](start,end,{bias:1})
  if(!route.path)return b
  for(const i of route.path.reverse())if(reaches(cells[i]))return cells[i]
  return b
}

export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
export const direction=yaw=>({x:Math.sin(yaw),z:Math.cos(yaw)})
export const towards=(a,b,k)=>a+wrap(b-a)*k
export const advance=(a,yaw,d)=>{a.x+=Math.sin(yaw)*d;a.z+=Math.cos(yaw)*d}
export function pose(a,clip,index){
  a.clip=clip;a.pose=Math.max(0,index)
}

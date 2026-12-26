function hit(x,z,r){
 for(const b of walls){
  const dx=x-b.x,dz=z-b.z
  if(Math.abs(dx)>b.w+b.d+r||Math.abs(dz)>b.w+b.d+r)continue
  const u=Math.max(0,Math.abs(dx*b.c-dz*b.s)-b.w),v=Math.max(0,Math.abs(dx*b.s+dz*b.c)-b.d)
  if(u*u+v*v<r*r)return true
 }
 return false
}

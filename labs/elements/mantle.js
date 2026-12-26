// Build a small density field from deformed triangles, independently of the particle budget.
// Coordinates match the column-major pose atlas in cast.js. Reuse one pose for identical rows.
const mantleSide=44,mantleH=60,mantleStride=mantleSide*mantleH,voxel=.048
const mantleSlots=4,slab=mantleStride*mantleSide
const fuelData=new Uint8Array(slab*mantleSlots)
const mantleTex=new T.Data3DTexture(fuelData,mantleSide,mantleH,mantleSide*mantleSlots)
mantleTex.format=T.RedFormat
mantleTex.minFilter=mantleTex.magFilter=T.LinearFilter
mantleTex.needsUpdate=true
const mantleOrigins={value:Array.from({length:mantleSlots},()=>new T.Vector4(0,0,0,0))}
const mantleDrift={value:Array.from({length:mantleSlots},()=>new T.Vector2())}
function sampleCloth([data,indices]){
  // Deterministic stratified area sampling in bind space. Keep vertex IDs and barycentric weights.
  const u=xyz(),v=xyz(),o=xyz(),cdf=[]
  let area=0
  for(let j=0;j<indices.length;j+=3){
    o.fromArray(data,indices[j]*24)
    u.fromArray(data,indices[j+1]*24).sub(o)
    v.fromArray(data,indices[j+2]*24).sub(o)
    area+=u.cross(v).length()
    cdf.push(area)
  }
  const count=2304,samples=new Float32Array(count*6)
  let k=0
  for(let j=0;j<count;j++){
    while(k<cdf.length-1&&cdf[k]<(j+.5)*area/count)k++
    const r=Math.sqrt((.5+j*.754877666)%1),b=(.77+j*.56984029)%1
    samples.set([indices[k*3],indices[k*3+1],indices[k*3+2],1-r,r*b,r*(1-b)],j*6)
  }
  const points=new Float32Array(data.length/8),seen=new Uint32Array(data.length/24)
  const cache=new Map()
  let pass=0
  return row=>{
    if(cache.has(row))return cache.get(row)
    if(cache.size>=128)cache.delete(cache.keys().next().value)
    const out=new Float32Array(count*3)
    pass++
    for(let j=0;j<count;j++){
      for(let k=0;k<3;k++){
        const id=samples[j*6+k],p=id*24,i=id*3
        if(seen[id]!==pass){
          const x=data[p],y=data[p+1],z=data[p+2]
          let X=0,Y=0,Z=0
          for(let s=0;s<4;s++){
            const weight=data[p+12+s]
            if(!weight)continue
            const m=(row*58+data[p+8+s])*16
            X+=(dataTarget[m]*x+dataTarget[m+4]*y+dataTarget[m+8]*z+dataTarget[m+12])*weight
            Y+=(dataTarget[m+1]*x+dataTarget[m+5]*y+dataTarget[m+9]*z+dataTarget[m+13])*weight
            Z+=(dataTarget[m+2]*x+dataTarget[m+6]*y+dataTarget[m+10]*z+dataTarget[m+14])*weight
          }
          seen[id]=pass;points[i]=X;points[i+1]=Y;points[i+2]=Z
        }
        const w=samples[j*6+3+k]
        out[j*3]+=points[i]*w;out[j*3+1]+=points[i+1]*w;out[j*3+2]+=points[i+2]*w
      }
    }
    cache.set(row,out)
    return out
  }
}
const posedCloth=sampleCloth(geos[0])
function scatterHeat(x,y,z,slot){
  const X=x/voxel+mantleSide*.5-.5,Y=y/voxel+.5,Z=z/voxel+mantleSide*.5-.5
  const i=Math.round(X),j=Math.round(Y),k=Math.round(Z)
  if(i<2||i>=mantleSide-2||k<2||k>=mantleSide-2||j<1||j>=mantleH-2)return
  for(let c=k-1;c<=k+1;c++)for(let b=j-1;b<=j+1;b++){
    const offset=slot*slab+c*mantleStride+b*mantleSide
    const r=1.06-((c-Z)**2+(b-Y)**2)*.27
    for(let a=i-1;a<=i+1;a++){
      const f=Math.min(255,255*(r-(a-X)**2*.27))
      if(f>fuelData[offset+a])fuelData[offset+a]=f
    }
  }
}
const mantleStamp=new Float64Array(mantleSlots).fill(Infinity)
function updateMantles(){
  let changed=false
  for(let slot=0;slot<mantleSlots;slot++){
    const a=w.people[slot],burn=a?.status.get('burn'),origin=mantleOrigins.value[slot]
    origin.w=0
    if(!capacity||!burn||!a.hp)continue
    origin.set(a.x,0,a.z,Math.min(1,burn.remaining*4))
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw),speed=a.clip==='run' ? .74 : 0
    mantleDrift.value[slot].set(w.wind*.14-s*speed,-c*speed)
    const stamp=a.material==='wood'?-2:a.row*10+a.yaw
    if(mantleStamp[slot]===stamp)continue
    mantleStamp[slot]=stamp
    changed=true
    const start=slot*slab
    fuelData.fill(0,start,start+slab)
    if(a.material==='wood'){
      for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
        scatterHeat(i*voxel,.94,j*voxel,slot)
        if(Math.max(Math.abs(i),Math.abs(j))===10)
          for(let y=2;y<20;y++)scatterHeat(i*.051,y*voxel,j*.051,slot)
      }
    }else{
      const points=posedCloth(a.row)
      for(let i=0;i<points.length;i+=3){
        const x=points[i],z=points[i+2]
        scatterHeat(c*x+s*z,points[i+1],c*z-s*x,slot)
      }
    }
    // Propagate heat upwards, cooling over about half a metre.
    for(let z=start;z<start+slab;z+=mantleStride)
      for(let i=z+mantleSide;i<z+mantleStride;i++)
        if(fuelData[i]<fuelData[i-mantleSide]-19)fuelData[i]=fuelData[i-mantleSide]-19
  }
  if(changed)mantleTex.needsUpdate=true
}

import * as T from 'three'
import {createCloth,clothGrid} from '@astra/engine/cloth'

const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const tau=Math.PI*2

// 1996 has a short yellow over-sleeve. The other cuts have a hanging
// panel below the forearm. Keep both faces of a fold on the same cage.
function panel(id,side,geom){
  const short=id==='hero',long=id==='0868'
  const cols=short?12:8,rows=short?4:6
  const depth=long?.47:.34
  const rest=[],cut=[],limits=[],points=[]
  const index=(i,j)=>j*cols+(i+cols)%cols
  const {position,uv,skinIndex,skinWeight}=geom.attributes
  const group=geom.groups[short?0:3],seen=new Set()
  for(let k=group.start;k<group.start+group.count;k++){
    const v=geom.index.getX(k)
    if(seen.has(v))continue
    seen.add(v)
    const x=side*position.getX(v),y=position.getY(v),z=position.getZ(v)+.031
    if(x<.105||y<.8)continue
    // Axial and transverse coordinates in the 56-joint A pose.
    const t=(x-.192+1.476-y)*Math.SQRT1_2,u=(x-.192+y-1.476)*Math.SQRT1_2
    let col,row,gain
    if(short){
      // Exclude the black layer, cords, shoulder seam and the back staff.
      const s=uv.getX(v),h=uv.getY(v)
      if(s>.28||h<.072||h>.32||(s>.254&&h<.118))continue
      col=((Math.atan2(z,u)/tau+1)%1)*cols
      row=clamp((t-.02)/.125)*(rows-1)
      gain=smooth((x-.207)/.064)*smooth((u+.1)/.105)
    }else{
      let arm=0
      for(let q=0;q<4;q++){
        const joint=skinIndex.getComponent(v,q)
        if(joint>=14&&joint<=19)arm+=skinWeight.getComponent(v,q)
      }
      const drop=Math.hypot(Math.min(0,u),Math.min(0,z))
      col=clamp((t-.15)/.4)*(cols-1)
      row=clamp((drop-.066)/(depth-.066))*(rows-1)
      gain=smooth((arm-.1)/.75)*smooth((t-.065)/.13)
    }
    if(!gain||!row)continue
    const i=Math.floor(col),j=Math.min(rows-2,Math.floor(row)),a=col-i,b=row-j
    points.push({v,a,b,gain,u,z,base:index(i,j)*3,next:index(i+1,j)*3})
  }
  if(!points.length)throw Error('Missing sleeve surface '+id)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const f=j/(rows-1),angle=i*tau/cols,r=.066+f*(depth-.066)
    const t=short?.02+.125*f:.15+.4*i/(cols-1)
    const u=short?.115*Math.cos(angle):-.8*r
    const z=short?.115*Math.sin(angle):-.6*r
    rest.push(side*(.192+(t+u)*Math.SQRT1_2),1.476+(u-t)*Math.SQRT1_2,z-.031)
    // The A-pose flattens the hanging bag away from the wrist. Gather
    // the excess width into two folds, leaving the arm seam in place.
    const gather=(r-.066)*(long?.31:.39)
    const fold=.022*Math.sin(1.48*i+.7*f)*f
    const across=u+.8*gather-.6*fold
    cut.push(side*(.192+(t+across)*Math.SQRT1_2),1.476+(across-t)*Math.SQRT1_2,z-.031+.6*gather+.8*fold)
    limits.push((short?.039:long?.16:.128)*f)
  }
  const grid=clothGrid(short?rest:cut,cols,{wrap:short,cross:.000014,
    stretch:short?.00018:.000009,shear:.00022,bend:.0012})
  const shape=short?rest:cut
  const cloth=createCloth({...grid,limits,gravity:[0,-9.81,0],drag:short?19:11,
    follow:short?148:61,airDrag:short?1.16:.92})
  const point=[0,0,0],air=[0,0,0]
  const targets=new Float64Array(rest.length),offsets=targets.slice(),cap=new Float64Array(short?7:14)
  const bone=new T.Matrix4(),world=new T.Matrix4(),inv=new T.Matrix4(),v=new T.Vector3()
  const joint=(short?14:16)+(side<0?1:0)
  function update(mesh,dt,reset,out,wind){
    bone.fromArray(mesh.skeleton.boneMatrices,joint*16)
    world.multiplyMatrices(mesh.matrix,bone)
    inv.copy(world).invert()
    for(let k=0;k<rest.length;k+=3)v.fromArray(shape,k).applyMatrix4(world).toArray(targets,k)
    for(let i=0;i<2;i++){
      const t=short?i*.26:.22+i*.34
      v.set(side*(.192+t*Math.SQRT1_2),1.476-t*Math.SQRT1_2,-.031).applyMatrix4(world).toArray(cap,i*3)
    }
    cap[6]=(short?.091:.057)*mesh.scale.x
    if(!short){
      bone.fromArray(mesh.skeleton.boneMatrices,8*16).premultiply(mesh.matrix)
      v.set(0,.96,0).applyMatrix4(bone).toArray(cap,7)
      v.set(0,1.37,0).applyMatrix4(bone).toArray(cap,10)
      cap[13]=.178*mesh.scale.x
    }
    for(let k=0;k<3;k++)point[k]=(cap[k]+cap[k+3])*.5
    wind(point,air)
    if(reset){
      cloth.reset(targets,cap)
      for(let n=0;n<6;n++)cloth.step(1/30,targets,cap,air)
    }
    const p=cloth.step(dt,targets,cap,air)
    for(let k=0;k<p.length;k+=3){
      v.fromArray(p,k).applyMatrix4(inv)
      offsets[k]=v.x-rest[k];offsets[k+1]=v.y-rest[k+1];offsets[k+2]=v.z-rest[k+2]
    }
    interpolate(points,cols,offsets,out,short,side)
  }
  return {points,update}
}

function interpolate(points,cols,offsets,out,short,side){
  const delta=new Float64Array(3)
  for(const {v,a,b,gain,u,z,base,next} of points){
    const dst=3*v
    for(let k=0;k<3;k++){
      const l=base+k,r=next+k,s=3*cols
      delta[k]=gain*((1-b)*((1-a)*offsets[l]+a*offsets[r])+b*((1-a)*offsets[l+s]+a*offsets[r+s]))
    }
    if(short){
      // The lining is closer than the ideal cylinder around the shoulder.
      // Limit inward movement in the radial direction, retaining tangential slip.
      const radius=Math.hypot(u,z)||1
      const nx=side*u*Math.SQRT1_2/radius,ny=side*nx,nz=z/radius
      const dot=nx*delta[0]+ny*delta[1]+nz*delta[2]
      const correction=Math.max(0,-dot-.48*Math.max(0,radius-.102))
      delta[0]+=nx*correction;delta[1]+=ny*correction;delta[2]+=nz*correction
    }
    for(let k=0;k<3;k++)out[dst+k]+=delta[k]
  }
}

// A low-resolution loop adds secondary motion to the existing leg skin.
// The broad train and its edging share coordinates. Keep feet and armour out.
function hem(id,geom){
  const train=id==='0868',cols=12,rows=5
  const shape=[],limits=[],points=[],seen=new Set()
  const {position}=geom.attributes
  for(const g of train?[1,2,3]:[2]){
    const {start,count}=geom.groups[g]
    for(let k=start;k<start+count;k++){
      const v=geom.index.getX(k)
      if(seen.has(v))continue
      seen.add(v)
      const x=position.getX(v),y=position.getY(v),z=position.getZ(v)
      if(y>=.59)continue
      const col=((Math.atan2(z,x)/tau+1)%1)*cols
      const row=clamp((.59-y)/.52)*(rows-1)
      const i=Math.floor(col),j=Math.min(rows-2,Math.floor(row))
      points.push({v,a:col-i,b:row-j,base:3*(j*cols+i),next:3*(j*cols+(i+1)%cols),
        gain:train?.5+.5*smooth((Math.hypot(x,z)-.14)/.26):.65})
    }
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const angle=tau*i/cols,t=j/(rows-1)
    shape.push(.24*Math.cos(angle),.59-.52*t,.19*Math.sin(angle))
    limits.push((train?.086:.052)*t)
  }
  const cloth=createCloth({...clothGrid(shape,cols,{wrap:true,stretch:.00012,cross:.00009}),
    limits,gravity:[0,-9.81,0],airDrag:train?1.05:.74,drag:13,follow:95})
  const inv=new T.Matrix4(),v=new T.Vector3(),air=[0,0,0],point=[0,0,0]
  const targets=new Float64Array(shape.length),offsets=targets.slice()
  function update(mesh,dt,reset,out,wind){
    const world=mesh.matrix
    inv.copy(world).invert()
    v.set(0,.3,0).applyMatrix4(world).toArray(point)
    wind(point,air)
    for(let k=0;k<shape.length;k+=3)v.fromArray(shape,k).applyMatrix4(world).toArray(targets,k)
    if(reset)cloth.reset(targets)
    const p=cloth.step(dt,targets,[],air)
    for(let k=0;k<p.length;k+=3){
      v.fromArray(p,k).applyMatrix4(inv)
      offsets[k]=v.x-shape[k];offsets[k+2]=v.z-shape[k+2]
    }
    interpolate(points,cols,offsets,out,false,0)
  }
  return {points,update}
}

const still=(_,out)=>out.fill(0)
// Rotate the authored smooth normals by the local change in surface direction.
// Only triangles touching a moving vertex participate. Never edit shared data.
export function fitSleeves(mesh,id,wind=still,includeHem=false){
  if(!['hero','0806','0808','0810','0840','0868'].includes(id))return null
  const source=mesh.geometry
  const panels=[panel(id,1,source),panel(id,-1,source)]
  if(includeHem&&id!=='hero')panels.push(hem(id,source))
  const ids=panels.flatMap(p=>p.points.map(q=>q.v)),moving=new Set(ids)
  const faces=[],index=source.index.array
  for(let k=0;k<index.length;k+=3){
    const a=index[k],b=index[k+1],c=index[k+2]
    if(moving.has(a)||moving.has(b)||moving.has(c))faces.push(a,b,c)
  }
  const geom=new T.BufferGeometry()
  geom.setIndex(source.index)
  for(const g of source.groups)geom.addGroup(g.start,g.count,g.materialIndex)
  for(const [name,attr] of Object.entries(source.attributes))geom.setAttribute(name,attr)
  mesh.geometry=geom
  const {position,normal}=source.attributes
  const xyz=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const normals=new T.BufferAttribute(new Float32Array(position.count*3),3)
  for(let i=0;i<position.count;i++){
    xyz.setXYZ(i,position.getX(i),position.getY(i),position.getZ(i))
    normals.setXYZ(i,normal.getX(i),normal.getY(i),normal.getZ(i))
  }
  geom.setAttribute('position',xyz.setUsage(T.DynamicDrawUsage))
  geom.setAttribute('normal',normals.setUsage(T.DynamicDrawUsage))
  const original=xyz.array.slice(),base=new Float32Array(original.length),area=base.slice()
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),q=new T.Quaternion()
  function accumulate(buffer){
    buffer.fill(0,start,end)
    for(let k=0;k<faces.length;k+=3){
      a.fromArray(xyz.array,3*faces[k])
      b.fromArray(xyz.array,3*faces[k+1]).sub(a)
      c.fromArray(xyz.array,3*faces[k+2]).sub(a)
      b.cross(c)
      for(let j=k;j<k+3;j++){
        const u=3*faces[j]
        buffer[u]+=b.x;buffer[u+1]+=b.y;buffer[u+2]+=b.z
      }
    }
  }
  const start=3*Math.min(...ids),end=3*(Math.max(...ids)+1)
  accumulate(base)
  return (dt,fresh)=>{
    mesh.updateMatrix()
    xyz.array.set(original.subarray(start,end),start)
    for(const p of panels)p.update(mesh,dt,fresh,xyz.array,wind)
    accumulate(area)
    for(const i of ids){
      a.fromArray(base,3*i).normalize()
      b.fromArray(area,3*i).normalize()
      q.setFromUnitVectors(a,b)
      c.fromBufferAttribute(normal,i).applyQuaternion(q).toArray(normals.array,3*i)
    }
    for(const attr of [xyz,normals]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(start,end-start)
      attr.needsUpdate=true
    }
  }
}

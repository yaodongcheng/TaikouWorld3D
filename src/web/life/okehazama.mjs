import {createHeightField} from '@astra/engine/terrain'
import {createGridPlanner} from '@astra/engine/navigation'

const decode=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
export function approach(data){
  const {size,span,radius,pitch}=data
  const elevations=decode(data.heights,Float32Array),masks=decode(data.masks,Uint32Array)
  const grid=createHeightField({columns:size,rows:size,origin:[-span,-span],
    height:(x,z)=>elevations[(z+span)*size+x+span]})
  const height=grid.heightAt
  const cell=x=>Math.floor((x+radius)*pitch),stride=radius*2*pitch
  function blocked(x,z,r=.32,bands=0xfe){
    const left=cell(x-r),right=cell(x+r),top=cell(z-r),end=cell(z+r)
    if(left<0||top<0||right>=stride||end>=stride)return true
    for(let j=top;j<=end;j++)for(let i=left;i<=right;i++)if(masks[j*stride+i]&bands)return true
    return false
  }
  function occluded(x,z,y,r=.08){
    const above=y-height(x,z)
    return above<r||above<8&&blocked(x,z,r,1<<Math.floor(4*above))
  }
  function clear(a,b,arc=0){
    const dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)*7)
    const y=height(a.x,a.z)+1.35,rise=height(b.x,b.z)+1.35-y
    for(let i=1;i<steps;i++){
      const t=i/steps
      if(occluded(a.x+t*dx,a.z+t*dz,y+t*(rise+(1-t)*arc)))return false
    }
    return true
  }
  const limit=27,n=4*limit+1,walk=new Uint8Array(n*n)
  const at=i=>({x:(i%n)/2-limit,z:Math.floor(i/n)/2-limit})
  for(let i=0;i<walk.length;i++){
    const {x,z}=at(i)
    walk[i]=blocked(x,z,.44)?0:1
  }
  const plan=createGridPlanner(n,n,walk)
  function nearest(x,z){
    const u=Math.round(2*(limit+Math.max(-limit,Math.min(limit,x))))
    const v=Math.round(2*(limit+Math.max(-limit,Math.min(limit,z))))
    for(let r=0;r<n;r++){
      let best=-1,cost=Infinity
      for(let j=Math.max(0,v-r);j<=Math.min(n-1,v+r);j++)
        for(let i=Math.max(0,u-r);i<=Math.min(n-1,u+r);i++){
          const d=(i-u)**2+(j-v)**2
          if(d<cost&&walk[j*n+i]){best=j*n+i;cost=d}
        }
      if(best>=0)return best
    }
    throw Error('营区无通行点')
  }
  function place(x,z){
    return blocked(x,z)||Math.abs(z)>limit||Math.abs(x)>limit?at(nearest(x,z)):{x,z}
  }
  const routes=new WeakMap()
  function segment(x,z,u,v){
    const steps=Math.ceil(Math.hypot(u-x,v-z)*7)
    for(let i=1;i<=steps;i++)if(blocked(x+(u-x)*i/steps,z+(v-z)*i/steps))return false
    return true
  }
  function steer(actor,x,z,u,v,tick){
    let route=routes.get(actor)
    if(!route||tick>=route.until||Math.hypot(u-route.u,v-route.v)>1.8){
      const path=segment(x,z,u,v)?[]:plan(nearest(x,z),nearest(u,v),{bias:1.1}).path??[]
      route={path:path.map(at),u,v,until:tick+16}
      routes.set(actor,route)
    }
    const p=route.path
    while(p.length>1&&Math.hypot(p[0].x-x,p[0].z-z)<.34)p.shift()
    for(let i=Math.min(p.length-1,5);i>0;i--)if(segment(x,z,p[i].x,p[i].z)){
      p.splice(0,i);break
    }
    return p[0]??{x:u,z:v}
  }
  function slide(x,z,u,v){
    if(segment(x,z,u,v))return {x:u,z:v}
    if(segment(x,z,u,z))return {x:u,z}
    if(segment(x,z,x,v))return {x,z:v}
    return {x,z}
  }
  // Local coordinates of the standard behind the central curtain opening.
  return {height,grid,blocked,occluded,clear,place,steer,slide,data,standard:{x:0,z:-23},frameView}
}

// A compressed follow boom normally rises over the obstacle. Inside a roofed
// enclosure keep the player in front of the lens and cut only foreground cloth.
function frameView(view,origin,overhead){
  const {eye,center,yaw,shortening}=view
  if(!overhead&&shortening>0){
    const flat=Math.hypot(center[0]-eye[0],center[1]-eye[1])
    const restore=Math.min(shortening,Math.max(0,3.6-flat))
    eye[0]-=restore*Math.cos(yaw)
    eye[1]-=restore*Math.sin(yaw)
    eye[2]-=restore*.82
    eye[2]=Math.min(eye[2],center[2]+Math.max(1.85,(flat+restore)*.59))
  }
  this.foreground?.set(origin[0],origin[2]+1.16,-origin[1])
}

export function dressApproach(T,scene,mats,site,rain){
  const {grid,data}=site
  const floor=new T.BufferGeometry(),uv=[],colors=[]
  const mud=decode(data.mud,Uint8Array)
  const earth=new T.Color(0xd5b98e),green=new T.Color(0x81905b)
  for(let i=0;i<mud.length;i++){
    const [x,z]=grid.positions.subarray(3*i,3*i+2)
    uv.push(x/3,z/3)
    const tint=green.clone().lerp(earth,Math.min(1,mud[i]/175))
    colors.push(tint.r,tint.g,tint.b)
  }
  floor.setAttribute('position',new T.BufferAttribute(grid.positions.slice(),3))
  floor.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  floor.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const order=grid.indices.slice()
  for(let i=0;i<order.length;i+=3){
    const k=order[i];order[i]=order[i+1];order[i+1]=k
  }
  floor.setIndex(new T.BufferAttribute(order,1))
  floor.rotateX(-Math.PI/2).scale(1,1,-1)
  floor.computeVertexNormals()
  const soil=mats.soil.clone()
  soil.vertexColors=true
  if(rain){
    soil.roughness=.44
    soil.normalScale.set(.3,.3)
    soil.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float wet=smoothstep(.16,.61,vColor.r)*smoothstep(.25,.57,texture2D(map,vMapUv*.28).g);
        roughnessFactor=mix(.71,.21,wet);
        diffuseColor.rgb*=1.-wet*.22;`)
    }
  }
  site.surface=new T.Mesh(floor,soil)
  site.surface.receiveShadow=true
  scene.add(site.surface)

  const rows=decode(data.vertices,Float32Array),indices=decode(data.indices,Uint32Array)
  const buffer=new T.InterleavedBuffer(rows,9)
  const timber=[0x52392a,0x88603e,0xc09d69,0x494b52,0xd1bb92,0x79776d,0x777777,
    0xb09054,0xceb489,0xffdea1,0x966e42,0xf2cf8e,0x854727,0x263043,0x566334,0x878849,
    0x363238,0xaca184,0xfacc70,0x706048].map(c=>new T.Color(c))
  const color=new Float32Array(rows.length/3)
  for(let i=0;i<rows.length/9;i++){
    const k=rows[9*i+8]
    const id=k>=7168?Math.floor((k-7168)/32):k
    ;(timber[id]??timber[1]).toArray(color,3*i)
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
  site.foreground=new T.Vector3()
  material.onBeforeCompile=shader=>{
    shader.uniforms.focusPoint={value:site.foreground}
    shader.uniforms.noiseMap={value:mats.wood.map}
    shader.vertexShader='attribute float fabric; varying vec3 woven; varying vec3 sitePos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        woven=vec3(uv,fabric-8192.);
        sitePos=(instanceMatrix*vec4(position,1.)).xzy;`)
    shader.fragmentShader='uniform sampler2D noiseMap; uniform vec3 focusPoint; varying vec3 woven; varying vec3 sitePos;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 arm=focusPoint-cameraPosition, delta=sitePos.xzy-cameraPosition;
        float along=dot(delta,arm)/max(.01,dot(arm,arm));
        if(along>0.&&along<.98&&distance(delta,arm*along)<mix(.9,1.45,along))discard;
        if(woven.z>=0.){
          vec3 world=sitePos,albedo=vec3(1.);
          int slot=int(woven.z+.5);
          float rough=1.;
          vec2 tex=woven.xy;
          ${data.cloth}
          diffuseColor.rgb=slot==18?vec3(2.1,.91,.21):albedo;
        }else diffuseColor.rgb*=.65+.6*texture2D(noiseMap,woven.xy*.52).rgb;`)
  }
  const matrix=new T.Object3D()
  for(const [key,[first,length]] of Object.entries(data.groups)){
    const list=data.items.filter(row=>row[0]===key)
    if(!list.length)continue
    const mesh=new T.BufferGeometry()
    for(const [name,n,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['fabric',1,8]])
      mesh.setAttribute(name,new T.InterleavedBufferAttribute(buffer,n,offset))
    mesh.setAttribute('color',new T.BufferAttribute(color,3))
    mesh.setIndex(new T.BufferAttribute(indices.subarray(first,first+length),1))
    const group=new T.InstancedMesh(mesh,material,list.length)
    group.name=key
    group.castShadow=group.receiveShadow=true
    for(const [i,[,x,y,z,a,s]] of list.entries()){
      if(key==='jinLight'&&rain){
        const lamp=new T.PointLight(0xffac52,6,4)
        lamp.position.set(x,y+1.35,z)
        scene.add(lamp)
      }
      matrix.position.set(x,y,z)
      matrix.rotation.set(-Math.PI/2,Math.PI+a,0,'YXZ')
      matrix.scale.setScalar(s);matrix.updateMatrix()
      group.setMatrixAt(i,matrix.matrix)
    }
    scene.add(group)
  }
}

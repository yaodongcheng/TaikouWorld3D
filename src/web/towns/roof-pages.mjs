import * as T from 'three'
import {clusterInstances,reduceProfile,detailLevel,createDetailPages} from '@astra/engine/detail'
import {createResourcePool} from '@astra/engine/resources'

export const lip=[[1,0],[1.22,.008],[1.24,.035],[1.04,.042],[.93,.033],[.65,.034],[.49,.045],[.01,.049]]
export const detailModes=['full','instanced','building','paged']
const bytes=geo=>geo.index.array.byteLength+Object.values(geo.attributes).reduce((n,a)=>n+a.array.byteLength,0)

// Instance the common barrel and its lip together. The barrel is identical at
// every level. Reductions only affect the independent relief at its free end.
export function roofPages(mode,material,build){
  if(!detailModes.includes(mode))throw Error('Unknown geometry mode')
  const cache=new Map(),defs=new Map(),groups=[],batches=[],jobs=[],full=mode==='full'
  let loads=0,releases=0,switches=0,misses=0,faults=0,peak=0
  const pool=createResourcePool({load:key=>{
    const {params,profile}=defs.get(key)
    loads++
    return build(...params,profile)
  },bytes,budget:0,dispose:g=>{g.dispose();releases++}})
  const pages=createDetailPages({acquire:key=>{
    const lease=pool.acquire(key)
    jobs.push(lease.promise)
    return lease
  },onError:e=>{faults++;console.error(e)}})
  function attach(lot,root,cover,tiles){
    root.updateMatrixWorld(true)
    const bands=new Map()
    for(const [index,[x,y,z,a,length,radius,tone]] of tiles.entries()){
      const params=[length,radius,tone],id=JSON.stringify(params)
      if(!cache.has(id)){
        const levels=[.05,.015,0].map((tol,level)=>{
          const {indices,error}=reduceProfile(lip.map(([r,d])=>[r*radius,d]),tol)
          const profile=indices.map(i=>lip[i]),key=id+'/'+level
          const ref={params,profile,key,error,indices}
          defs.set(key,ref)
          // Keep one low-resolution fallback for paging; baseline modes hold their static levels.
          if(mode==='instanced'?level===2:mode==='building'||level===0)ref.geometry=build(...params,profile)
          return ref
        })
        cache.set(id,levels)
      }
      const band=id
      if(!bands.has(band))bands.set(band,[])
      const m=new T.Matrix4().makeRotationX(a).setPosition(x,y,z)
      const center=new T.Vector3(0,0,length*.5).applyMatrix4(m).applyMatrix4(root.matrixWorld)
      bands.get(band).push({id:lot.id+'/'+index,center:center.toArray(),radius:.105,m,levels:cache.get(id)})
    }
    for(const band of bands.values()){
      const batch={meshes:[],groups:[],cover,size:band.length,signature:''}
      batches.push(batch)
      for(const c of clusterInstances(band,mode==='paged'?10:band.length)){
        const levels=c.items[0].levels,l=mode==='instanced'?2:0
        const center=new T.Vector3(...c.center)
        const sphere=new T.Sphere(center,c.radius)
        const bounds=new T.Sphere(new T.Vector3(root.position.x,root.position.y+lot.height,root.position.z),
          Math.hypot(lot.width/2+.7,lot.depth/2+lot.apron+.5,3))
        const group={items:c.items,levels,errors:levels.map(v=>v.error),sphere,bounds,cover,level:l,selected:l,lot:lot.id}
        groups.push(group)
        batch.groups.push(group)
      }
    }
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),scratch=new T.Vector3(),ahead=new T.Sphere()
  let stats={}
  function drawBatch(batch){
    const signature=batch.groups.map(g=>g.level).join('')
    const changed=signature!==batch.signature
    batch.signature=signature
    for(let l=0;l<3;l++){
      const selected=batch.groups.filter(g=>g.level===l)
      let mesh=batch.meshes[l]
      if(!selected.length){
        if(mesh)mesh.visible=false
        continue
      }
      const geometry=selected[0].geometry
      if(!mesh){
        mesh=new T.InstancedMesh(geometry,material,batch.size)
        mesh.name=selected[0].lot+'/tiles/'+l
        mesh.castShadow=mesh.receiveShadow=true
        batch.cover.add(mesh)
        batch.meshes[l]=mesh
      }
      mesh.visible=true
      mesh.geometry=geometry
      if(changed){
        let i=0
        for(const g of selected)for(const item of g.items)mesh.setMatrixAt(i++,item.m)
        mesh.count=i
        mesh.instanceMatrix.needsUpdate=true
        mesh.computeBoundingSphere()
        mesh.boundingSphere.radius+=.11
      }
    }
  }
  async function update(camera,height){
    if(full)return
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    const scale=camera.projectionMatrix.elements[5]*height/2
    const wanted=new Set(),counts=[0,0,0]
    let visible=0,triangles=0,maxProjected=0,live=0
    const buildings=new Map()
    for(const g of groups){
      const {sphere,bounds,errors,levels}=g
      const box=mode==='building'?bounds:sphere
      g.visible=g.cover.visible&&frustum.intersectsSphere(box)
      const depth=-scratch.copy(box.center).applyMatrix4(camera.matrixWorldInverse).z-box.radius
      g.depth=depth
      if(mode==='instanced')continue
      if(mode==='building'){
        if(!buildings.has(g.lot))buildings.set(g.lot,detailLevel([.038,.01,0],depth,scale,1.25,g.selected))
        g.selected=buildings.get(g.lot)
        continue
      }
      g.selected=g.visible?detailLevel(errors,depth,scale,1.25,g.selected):0
      if(g.selected)wanted.add(levels[g.selected].key)
      // About half a second of running, including around a corner.
      ahead.copy(sphere);ahead.radius+=3
      if(g.cover.visible&&frustum.intersectsSphere(ahead)){
        const next=detailLevel(errors,depth-3,scale,1.25,g.selected)
        if(next)wanted.add(levels[next].key)
      }
    }
    if(mode==='paged'){
      pages.update(wanted)
      // Pages are generated locally. Complete the current microtask batch
      // before rendering to avoid one frame of coarse detail after a turn.
      if(jobs.length)await Promise.allSettled(jobs.splice(0))
    }
    for(const g of groups){
      const {levels}=g
      let n=g.selected
      const ready=i=>levels[i].geometry||pages.get(levels[i].key)
      if(n&&!ready(n)){
        if(g.visible)misses++
        while(n&&!ready(n))n--
      }
      if(g.level!==n){switches++;g.level=n}
      g.geometry=ready(n)
      if(g.visible){
        visible++;counts[n]++
        triangles+=g.items.length*g.geometry.index.count/3
        maxProjected=Math.max(maxProjected,g.errors[n]*scale/Math.max(.001,g.depth))
      }
    }
    for(const batch of batches)drawBatch(batch)
    for(const def of defs.values())if(def.geometry)live+=bytes(def.geometry)
    live+=pool.stats().bytes
    peak=Math.max(peak,live)
    stats={mode,clusters:groups.length,visible,counts,triangles,switches,misses,loads,releases,faults,
      peakPageBytes:peak,livePageBytes:live,maxProjected}
  }
  function inventory(){
    // Exact recipe for each unique page + local instance transforms and hierarchy.
    return {levels:[...defs.values()].map(({params,indices,error})=>[params,indices,error]),
      groups:groups.map(({lot,items,sphere,levels})=>[lot,levels[0].key,sphere.center.toArray(),sphere.radius,
        items.flatMap(t=>t.m.elements.map(Math.fround))])}
  }
  return {attach,update,inventory,stats:()=>stats,close(){
    pages.close();pool.close()
    for(const d of defs.values())d.geometry?.dispose()
    for(const batch of batches)for(const mesh of batch.meshes)if(mesh){mesh.removeFromParent();mesh.dispose()}
  }}
}
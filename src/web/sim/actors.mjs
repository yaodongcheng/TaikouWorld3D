import * as T from 'three'
import {battlePresentation} from '@combat/character-pose'
import {fieldCombat} from '@combat/pose'
import {createPoseWriter} from '@astra/engine/animation'
import {weapon,siegeWeapon} from '@combat/weapon-mesh'

import {decodeSheet as decode} from '@shared/character-render'
function attribute(geometry,data,name,size,start){
  geometry.setAttribute(name,new T.InterleavedBufferAttribute(data,size,start))
}
export function fieldWeapon(bow=false){
  const [vertices,indices]=bow?siegeWeapon(2):weapon(0)
  const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(vertices,24)
  attribute(g,data,'position',3,0)
  attribute(g,data,'normal',3,3)
  attribute(g,data,'color',3,17)
  g.setIndex(new T.BufferAttribute(indices,1))
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.25,roughness:.34}))
}
export async function model(source,tex){
  const geom=new T.BufferGeometry(),buffer=new T.InterleavedBuffer(source.rows ?? decode(source.vertices),source.stride ?? 16)
  for(const args of [['position',3,0],['normal',3,3],['uv',2,6],['skinIndex',4,8],['skinWeight',4,12]])
    attribute(geom,buffer,...args)
  const lists=source.groups.map(g=>g.faces ?? decode(g.indices,Uint32Array))
  const indices=new Uint32Array(lists.reduce((n,x)=>n+x.length,0))
  let offset=0
  for(const [i,a] of lists.entries()){
    indices.set(a,offset)
    geom.addGroup(offset,a.length,i)
    offset+=a.length
  }
  geom.setIndex(new T.BufferAttribute(indices,1))
  const materials=await Promise.all(source.groups.map(async g=>{
    const map=await tex(g.map)
    map.flipY=false
    return new T.MeshStandardMaterial({map,roughness:.84,side:T.DoubleSide,alphaTest:source.alpha ?? (source.name==='a01_1936'?.36:0)})
  }))
  const soles=[]
  for(let j=0;j<buffer.array.length;j+=buffer.stride)if(buffer.array[j+1]<.07)soles.push(j)
  // Project the bind-pose boot soles through the same palette as the GPU.
  function floor(matrices){
    let min=Infinity
    const v=buffer.array
    for(const j of soles){
      let y=0
      for(let k=0;k<4;k++){
        const w=v[j+12+k]
        if(!w)continue
        const b=v[j+8+k]*16
        y+=w*(matrices[b+1]*v[j]+matrices[b+5]*v[j+1]+matrices[b+9]*v[j+2]+matrices[b+13])
      }
      min=Math.min(min,y)
    }
    return Math.max(-.04,Math.min(.18,.005-min))
  }
  return {geom,materials,floor}
}
export async function fieldFigures(scene,pack,tex,line){
  const [oda,foot]=await Promise.all([model(pack.oda,tex),model(pack.foot,tex)])
  const bind=decode(pack.bind)
  for(const clip of Object.values(pack.clips))clip.data=decode(clip.data)
  const combat=fieldCombat(pack.clips,pack.parents,line,bank=>battlePresentation(bank))
  const sword=fieldWeapon()
  const opposing=foot.materials.map((m,i)=>{
    const mat=m.clone()
    if(i>=6)mat.color.setRGB(1.95,.75,.61)
    return mat
  })
  for(const m of foot.materials.slice(6))m.color.setRGB(.82,1.25,1.95)
  const build=({geom,materials,floor},i)=>{
    const root=new T.Group()
    scene.add(root)
    const mesh=new T.SkinnedMesh(geom,i>2&&geom===foot.geom?opposing:materials)
    const rig=new T.Skeleton(pack.parents.map(()=>new T.Bone()))
    mesh.bind(rig,new T.Matrix4())
    mesh.bindMode=T.DetachedBindMode
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=true
    const hand=sword.clone()
    hand.matrixAutoUpdate=false
    root.add(mesh,hand)
    const writer=createPoseWriter(pack.parents,bind)
    rig.update=()=>{if(rig.boneTexture)rig.boneTexture.needsUpdate=true}
    return {
      hide(){root.visible=false},
      draw(a,display,camp){
        root.visible=!!a
        if(!a)return
        root.position.set(display.x,0,-display.y)
        root.rotation.y=display.yaw
        writer.write(rig.boneMatrices,0,display.pose)
        if(a.hp)root.position.y=floor(rig.boneMatrices)
        hand.visible=!!a.hp&&(!camp||i===0)
        hand.matrix.fromArray(writer.matrices[21])
        hand.matrixWorldNeedsUpdate=true
      },
    }
  }
  const named=new Map([['nobunaga',oda],['oda',oda]])
  for(const [id,body] of Object.entries(pack.people??{}))named.set(id,await model(body,tex))
  // In the original campaign a unit's first soldier uses its leader's short id.
  // Numbered members of that unit still use the rank-and-file skin.
  if(named.has('ieyasu'))named.set('matsu',named.get('ieyasu'))
  if(named.has('yoshimoto'))named.set('ima',named.get('yoshimoto'))
  const fig=Array.from({length:6},(_,i)=>{
    // Resolve the wearer on every roster handoff. Camp, reinforcements and
    // returning from a save can reuse an existing slot with a different person.
    const rigs=new Map()
    let active=null
    return (a,display,camp)=>{
      if(!a){active?.hide();active=null;return}
      const skin=named.get(a.id)??foot
      if(!rigs.has(skin))rigs.set(skin,build(skin,i))
      const next=rigs.get(skin)
      if(next!==active){active?.hide();active=next}
      active.draw(a,display,camp)
    }
  })
  return {fig,combat}
}

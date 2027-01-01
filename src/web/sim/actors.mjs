import * as T from 'three'
import {battlePresentation} from '@combat/character-pose'
import {fieldCombat} from '@combat/pose'
import {weapon,siegeWeapon} from '@combat/weapon-mesh'

import {characterWardrobe,skinnedCharacter,decodeSheet as decode} from '@shared/character-render'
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
  const buffer=new T.InterleavedBuffer(source.rows ?? decode(source.vertices),source.stride ?? 16)
  const geom=skinGeometry(buffer)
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
  return {...grounded(geom,materials),pieces:source.pieces,name:source.name,headFit:source.headFit}
}

function skinGeometry(buffer){
  const geom=new T.BufferGeometry()
  for(const args of [['position',3,0],['normal',3,3],['uv',2,6],['skinIndex',4,8],['skinWeight',4,12]])
    attribute(geom,buffer,...args)
  return geom
}

// Preserve the original buffers on the native path. For a changed costume
// compact just the referenced vertices, keeping normals, UVs and JP56 weights.
// Different pieces may use the very same material and different vertex strides.
export function fittedModel(suit){
  const [owner]=suit.bySlot.body
  if(!suit.changedClothes)return owner
  const bins=new Map()
  function include(skin,ranges){
    for(const [index,start,count] of ranges){
      const material=skin.materials[index]
      if(!bins.has(material))bins.set(material,{skin,spans:[]})
      bins.get(material).spans.push([skin.geom.groups[index].start+start,count])
    }
  }
  // The short-sleeve cage expects the 1996 torso atlas in the first group.
  for(const slot of ['torso','arms','legs','feet','head','back']){
    const piece=suit.bySlot[slot]?.[0]
    if(piece)include(piece.skin,piece.ranges)
  }
  include(owner,owner.pieces.body)
  let n=0
  for(const {spans} of bins.values())for(const [,size] of spans)n+=size
  const indices=new Uint32Array(n),materials=[],groups=[]
  const sources=new Map()
  let cursor=0,vertices=0
  for(const [material,{skin,spans}] of bins){
    const {geom}=skin,src=geom.index.array
    if(!sources.has(skin))sources.set(skin,new Uint32Array(geom.attributes.position.count))
    const remap=sources.get(skin),first=cursor
    for(const [start,size] of spans)for(let i=start;i<start+size;i++){
      const v=src[i]
      if(!remap[v])remap[v]=++vertices
      indices[cursor++]=remap[v]-1
    }
    groups.push([first,cursor-first,materials.length])
    materials.push(material)
  }
  const data=new Float32Array(vertices*16)
  for(const [skin,remap] of sources){
    const {array,stride}=skin.geom.attributes.position.data
    for(let i=0;i<remap.length;i++)if(remap[i]){
      data.set(array.subarray(i*stride,i*stride+16),(remap[i]-1)*16)
    }
  }
  const hat=suit.bySlot.head?.[0]
  if(hat&&hat.skin!==owner){
    // A shared bone index alone does not align the eyes of two faces. Move
    // only the donor headpiece, once per vertex even across shared seams.
    const [eye,z,hair]=owner.headFit,[from,depth]=hat.skin.headFit
    const visit=(skin,ranges,fn)=>{
      const remap=sources.get(skin),done=new Set(),g=skin.geom
      for(const [group,start,count] of ranges){
        const at=g.groups[group].start+start
        for(let i=at;i<at+count;i++){
          const v=remap[g.index.array[i]]-1
          if(!done.has(v)){done.add(v);fn(v*16)}
        }
      }
    }
    visit(hat.skin,hat.ranges,i=>{
      data[i+1]+=(eye-from+12)/1000
      data[i+2]+=(z-depth)/1000
    })
    if(hat.skin.name!=='a01_1996'){
      const line=(eye+58)/1000
      visit(owner,owner.pieces.body.filter(r=>hair.includes(r[3])),i=>{
        if(data[i+1]>line)data[i+1]=line+(data[i+1]-line)*.24
      })
    }
  }
  const geom=skinGeometry(new T.InterleavedBuffer(data,16))
  geom.setIndex(new T.BufferAttribute(indices,1))
  for(const args of groups)geom.addGroup(...args)
  return grounded(geom,materials)
}

function grounded(geom,materials){
  const buffer=geom.attributes.position.data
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
  for(const clip of Object.values(pack.clips))if(typeof clip.data==='string')clip.data=decode(clip.data)
  const combat=fieldCombat(pack.clips,pack.parents,line,bank=>battlePresentation(bank))
  const sword=fieldWeapon()
  const opposing=foot.materials.map((m,i)=>{
    const mat=m.clone()
    if(i>=6)mat.color.setRGB(1.95,.75,.61)
    return mat
  })
  for(const m of foot.materials.slice(6))m.color.setRGB(.82,1.25,1.95)
  const build=(suit,i)=>{
    const {geom,materials,floor}=fittedModel(suit)
    const root=new T.Group()
    scene.add(root)
    const {mesh,rig,writer}=skinnedCharacter(T,pack.parents,bind,{
      geom,materials:i>2&&geom===foot.geom?opposing:materials
    })
    const hand=suit.bySlot.melee?.[0].clone()
    root.add(mesh)
    if(hand){hand.matrixAutoUpdate=false;root.add(hand)}
    return {
      hide(){root.visible=false},
      dispose(){
        scene.remove(root)
        rig.dispose()
        if(suit.changedClothes)geom.dispose()
      },
      draw(a,display,camp){
        root.visible=!!a
        if(!a)return
        root.position.set(display.x,0,-display.y)
        root.rotation.y=display.yaw
        writer.write(rig.boneMatrices,0,display.pose)
        if(a.hp)root.position.y=floor(rig.boneMatrices)
        if(!hand)return
        hand.visible=!!a.hp&&(!camp||i===0)
        hand.matrix.fromArray(writer.matrices[suit.sockets.right])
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
  const dress=characterWardrobe({
    body:Object.fromEntries([['foot',[foot]],...[...named].map(([id,skin])=>[id,[skin]])]),
    melee:{katana:{parts:[sword],uses:['left','right']}}
  })
  const suits=new Map()
  const fig=Array.from({length:6},(_,i)=>{
    // Resolve the wearer on every roster handoff. Camp, reinforcements and
    // returning from a save can reuse an existing slot with a different person.
    const rigs=new Map()
    let active=null
    return (a,display,camp)=>{
      if(!a){active?.hide();active=null;return}
      const body=named.has(a.id)?a.id:'foot'
      const melee=a.equipment?a.equipment.melee:'katana'
      const clothes=a.equipment?.clothes
      const key=body+'/'+(melee??'')+'/'+(clothes?JSON.stringify(clothes):'')
      if(!suits.has(key))suits.set(key,dress({body,melee,clothes}))
      const suit=suits.get(key)
      if(suits.size>72)suits.delete(suits.keys().next().value)
      if(!rigs.has(suit)){
        if(rigs.size>=12){
          const [old,model]=rigs.entries().next().value
          model.dispose()
          rigs.delete(old)
        }
        rigs.set(suit,build(suit,i))
      }
      const next=rigs.get(suit)
      if(next!==active){active?.hide();active=next}
      active.draw(a,display,camp)
    }
  })
  return {fig,combat}
}

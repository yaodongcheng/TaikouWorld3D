import * as T from 'three'
import {fieldStandards,fieldDye,houseMarks,dressInfantry,liveryShader} from '@owari/standards'
import {battlePresentation} from '@combat/character-pose'
import {fieldCombat} from '@combat/pose'
import {animationLOD,deformationThresholds,samplePoseRows,samplePose} from '@astra/engine/animation'
import {bindInfantry,bakeInfantry,makeAtlas,poseTexture,characterBatch,infantryLoadouts} from '@shared/character-render'
import {weapon,siegeWeapon,armyWeapon} from '@combat/weapon-mesh'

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
export async function fieldFigures(scene,pack,tex,line,height=()=>0,normals){
  const [oda,foot]=await Promise.all([model(pack.oda,tex),model(pack.foot,tex)])
  const bind=decode(pack.bind)
  for(const clip of Object.values(pack.clips))if(typeof clip.data==='string')clip.data=decode(clip.data)
  const combat=fieldCombat(pack.clips,pack.parents,line,bank=>battlePresentation(bank))
  combat.feedback.height=height
  const sword=fieldWeapon()
  const backs=new Map()
  const panels=new Map()
  await Promise.all(foot.materials.map(async(mat,i)=>{
    const slot=pack.foot.groups[i].slot
    if(![4,7,9].includes(slot))return
    panels.set(mat,slot)
    // The rank atlas already carries these normal maps. Reuse its weave,
    // lacing and plate relief when this soldier enters close combat.
    if(normals?.[slot]){
      mat.normalMap=await tex('data:image/png;base64,'+normals[slot],false)
      mat.normalMap.flipY=false
      mat.normalScale.set(.78,-.78)
    }
  }))
  const build=(suit,i)=>{
    const {geom,materials,floor}=fittedModel(suit)
    const root=new T.Group()
    scene.add(root)
    const {mesh,rig,writer}=skinnedCharacter(T,pack.parents,bind,{geom,materials})
    const kit=new T.Vector4(0,0,0,0)
    // Reuse the camp's player sightline. Only fade pixels in front of the
    // player, after the original hair/cloth alpha test. Blades stay solid.
    const focus=i&&combat.site?.foreground
    const grip=focus&&new T.Vector3(0,-1000,0)
    if(focus)mesh.material=mesh.material.map(source=>{
      const mat=source.clone()
      mat.onBeforeCompile=shader=>{
        shader.uniforms.playerCenter={value:focus}
        shader.uniforms.gripCenter={value:grip}
        shader.fragmentShader='uniform vec3 playerCenter,gripCenter;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          vec3 axis=(viewMatrix*vec4(playerCenter,1.)).xyz;
          float depth=dot(-vViewPosition,axis)/max(.01,dot(axis,axis));
          if(depth>0.&&depth<.97){
            float gap=length(vViewPosition+axis*depth);
            float fade=(1.-smoothstep(.36,.85,gap))*(1.-smoothstep(.88,.97,depth));
            vec3 hilt=(viewMatrix*vec4(gripCenter,1.)).xyz;
            fade*=smoothstep(.22,.38,length(vViewPosition+hilt));
            float pattern=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
            if(pattern<.76*fade)discard;
          }`)
      }
      return mat
    })
    // Patch only the foot soldier's own panels. Keep borrowed pieces and
    // individual armour untouched, and compose with the foreground fade.
    mesh.material=mesh.material.map((mat,index)=>{
      const slot=panels.get(materials[index])
      if(slot==null)return mat
      if(!focus)mat=mat.clone()
      dressInfantry(mat,slot,kit)
      return mat
    })
    // As with the hand, take the projected Y-up socket, not the Z-up reference.
    const spine=writer.matrices[writer.map.indexOf(writer.rig.names.indexOf('spine_01'))]
    const back=new T.Vector3()
    const hand=suit.bySlot.melee?.[0].clone()
    root.add(mesh)
    if(hand){hand.matrixAutoUpdate=false;root.add(hand)}
    return {
      hide(){root.visible=false},
      dispose(){
        scene.remove(root)
        rig.dispose()
        mesh.material.forEach((mat,j)=>{if(mat!==materials[j])mat.dispose()})
        if(suit.changedClothes)geom.dispose()
      },
      draw(a,display,camp,house){
        root.visible=!!a
        if(!a)return
        fieldDye(kit,house,a.id)
        root.position.set(display.x,height(display.x,-display.y),-display.y)
        root.rotation.y=display.yaw
        writer.write(rig.boneMatrices,0,display.pose)
        if(a.hp)root.position.y+=floor(rig.boneMatrices)
        if(!camp&&a.hp){
          // Use the animated waist, including recoil and interpolation. Keep
          // the upright pole clear of the spine while the wearer leans.
          back.fromArray(spine,12)
          back.z-=.18
          root.localToWorld(back)
          back.yaw=display.yaw
          backs.set(a.id,back)
        }
        if(!hand)return
        hand.visible=!!a.hp&&(!camp||i===0)
        hand.matrix.fromArray(writer.matrices[suit.sockets.right])
        if(grip){
          if(hand.visible)root.localToWorld(grip.setFromMatrixPosition(hand.matrix))
          else grip.set(0,-1000,0)
        }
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
  function wearer(i){
    // Resolve the wearer on every roster handoff. Camp, reinforcements and
    // returning from a save can reuse an existing slot with a different person.
    const rigs=new Map()
    let active=null
    return (a,display,camp,house)=>{
      if(i===0)backs.clear()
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
      active.draw(a,display,camp,house)
    }
  }
  const fig=Array.from({length:6},(_,i)=>wearer(i))
  // The command post uses the same wardrobe as the duel. It owns no
  // collision rig and yields its model in the very frame of handoff.
  const posts=[wearer(1),wearer(3)],pose=new Float32Array(392)
  function officers(army){
    for(const [team,draw] of posts.entries()){
      const a=army?.ranks.find(r=>r.team===team&&r.command&&r.active&&!r.detail)
      if(!a||!named.has(a.pid)){draw(null);continue}
      const clip=!a.hp?pack.clips.fallBack:a.clip==='hurt'?pack.clips.hurt:
        a.clip==='charge'?pack.clips.sprint:pack.clips.stand
      samplePose(pose,clip.data,clip.n,a.frame,!!a.hp)
      draw({id:a.pid,hp:a.hp},{x:a.x,y:-a.z,yaw:a.yaw,pose},false)
    }
    return {named,backs}
  }
  return {fig,combat,officers}
}

// Ranks share the same 68-joint writer, infantry atlas and instancing path
// as the field lab. Their simulation never reads the camera or mesh tier.
export async function formationFigures(scene,renderer,sun,pack,height=()=>0,officers){
  const sheet=list=>makeAtlas(T,renderer,list,5120,()=>'png')
  const [fabric,relief]=await Promise.all([sheet(pack.textures),sheet(pack.normals)])
  const clips=pack.army
  let rows=0
  for(const c of Object.values(clips)){c.first=rows;rows+=c.n;c.data=decode(c.data)}
  const mounted=rows
  rows+=pack.horse.height.length
  const palette=new Float32Array(58*16*rows)
  palette.set(decode(pack.horse.palette),mounted*58*16)
  bakeInfantry(bindInfantry(pack,T.Matrix4).poseWriter,palette,clips)
  const uniforms={frames:{value:poseTexture(T,palette,rows)},fabric:{value:fabric},relief:{value:relief},
    houseMarks:{value:houseMarks()},
    lightMatrix:{value:new T.Matrix4()},shadeMap:{value:null},mist:{value:scene.fog.color},
    ink:{value:0},keyDirection:{value:sun.position.clone().normalize()},fieldMode:{value:0},haze:{value:.023}}
  const batches=[]
  function batch(geometry){
    const b=characterBatch(T,scene,geometry,false,true,uniforms,pack.vertex,liveryShader+pack.fragment,()=>sun)
    b.kit=new T.InstancedBufferAttribute(new Float32Array(b.body.count*4),4).setUsage(T.DynamicDrawUsage)
    b.g.setAttribute('fieldKit',b.kit)
    b.g.instanceCount=0
    batches.push(b)
    return b
  }
  const modelBatch=m=>batch([decode(m.data),decode(m.indices,Uint16Array)])
  const levels=[pack.meshes[0],...pack.meshes.slice(2)].map(m=>[modelBatch(m)])
  const clothes=infantryLoadouts({line:levels},{yari:[batch(armyWeapon(1))],
    bow:[batch(armyWeapon(2))],gun:[batch(armyWeapon(4))]}).line
  const horses=modelBatch(pack.horse),limits=deformationThresholds(pack.meshes.slice(2).map(m=>m.error),2.45)
  const lod=new Map(),sample={},point=new T.Vector3(),obj=new T.Object3D()
  function instances(geometry,material,n){
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.count=0;mesh.frustumCulled=false;scene.add(mesh)
    return mesh
  }
  const shaft=new T.MeshLambertMaterial({color:0x54391e})
  const bolts=instances(new T.BoxGeometry(.034,.034,.88),shaft,1000)
  const particles=(fragmentShader,blending)=>instances(new T.PlaneGeometry(1,1),
    new T.ShaderMaterial({vertexShader:pack.billboard,fragmentShader,transparent:true,depthWrite:false,blending}),4000)
  const smoke=particles(pack.dust,T.NormalBlending),flash=particles(pack.spark,T.AdditiveBlending)
  const trace=instances(new T.BoxGeometry(.035,.035,1.6),
    new T.MeshBasicMaterial({color:0xffdfa1,transparent:true,opacity:.68,depthWrite:false}),1000)
  function puff(mesh,x,y,z,size,alpha){
    if(mesh.count>=mesh.instanceMatrix.count)return
    obj.matrix.makeScale(size,size,alpha).setPosition(x,y+height(x,z),z)
    mesh.setMatrixAt(mesh.count++,obj.matrix)
  }
  function missileEffects(a,tick){
    const m=a.muzzle
    if(m&&tick-m.tick<36){
      const t=(tick-m.tick)/30
      if(t<.14)puff(flash,m.x,1.33,m.z,.85,1.5-t*10)
      for(let j=0;j<3;j++)
        puff(smoke,m.x+t*(.6-j*.32),1.32+t*(.6+j*.37),m.z,.56+1.1*t,.72*(1-t/1.2))
    }
    const p=a.impact
    if(p&&tick-p.tick<13){
      const t=(tick-p.tick)/30
      const x=p.x-p.dx*.28,z=p.z-p.dz*.28
      if(t<.11)puff(flash,x,1.3,z,.42,.85-t*6)
      puff(smoke,x+t*p.dx,1.25+t*.43,z+t*p.dz,.44+t*1.5,.8-t*1.8)
    }
  }
  const flags=fieldStandards(scene)
  const poles=instances(new T.CylinderGeometry(.019,.024,1,7),shaft,16)
  const rods=instances(new T.CylinderGeometry(.014,.014,.72,6).rotateZ(Math.PI/2),shaft,16)
  const caps=instances(new T.SphereGeometry(.042,7,5),new T.MeshLambertMaterial({color:0xe4ae55}),16)
  const shadows=instances(new T.CircleGeometry(.55,10).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:0x231708,transparent:true,opacity:.32,depthWrite:false}),1000)
  function put(mesh,x,y,z,yaw,pitch=0,scale=1){
    obj.scale.setScalar(scale)
    obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,0,'YXZ');obj.updateMatrix()
    mesh.setMatrixAt(mesh.count++,obj.matrix)
  }
  const kit=new T.Vector4()
  return (army,camera,speakers,houses,fieldHouse)=>{
    const house=a=>fieldHouse?.(a.pid)??houses?.[a.team]
    function standard(a,y,scale=1){
      const mount=(a.detail||a.command)&&backs?.get(a.pid)
      const x=mount?mount.x:a.x-.22*Math.sin(a.yaw),z=mount?mount.z:a.z-.22*Math.cos(a.yaw)
      // A fixed oblique crossbar clears the sword shoulder. No camera facing.
      const yaw=mount?mount.yaw-.44:a.yaw
      const u=x+.31*scale*Math.cos(yaw),v=z-.31*scale*Math.sin(yaw)
      const foot=mount?mount.y-.09:y+.89,top=y+3.7*scale
      obj.matrix.makeScale(scale,top-foot,scale).setPosition(x,(top+foot)*.5,z)
      poles.setMatrixAt(poles.count++,obj.matrix)
      put(rods,u,y+3.60*scale,v,yaw,0,scale)
      put(caps,x,top,z,yaw,0,scale)
      flags.show(house(a),a,army.tick,u,y+3*scale,v,scale,yaw)
    }
    const {named:leaders,backs}=officers?.(army)??{}
    for(const b of batches)b.g.instanceCount=0
    flags.reset()
    for(const mesh of [poles,rods,caps,bolts,shadows,flash,smoke,trace])mesh.count=0
    if(!army)return
    const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360))
    let full=0
    const leading=a=>{
      const file=army.sides?.[a.team]?.companies.find(c=>c.number===a.number)
      return file?file.leader===a.pid:a.captain
    }
    const commander=army.ranks.find(a=>a.detail&&a.team===0&&a.hp&&leading(a))
    const bearer=commander&&army.ranks.find(a=>a.team===0&&a.standard&&a.hp)
    // The standard stays with its actual bearer. Short back pennants
    // identify the other files even when the main standard leaves the view.
    const pennants=commander?army.ranks.filter(a=>a.team===0&&a.hp&&a.active&&
      a.number===commander.number&&a!==bearer&&a!==commander).slice(0,3):[]
    for(const a of army.ranks){
      // Reserve slots have no battlefield presence until the formation
      // admits them. Keep casualties in place after the active line moves.
      if(!a.active)continue
      missileEffects(a,army.tick)
      const ground=height(a.x,a.z)
      if(pennants.includes(a)&&!leading(a)&&point.set(a.x,ground+1,a.z).distanceToSquared(camera.position)>10){
        standard(a,ground+.56,.52)
      }
      if(a.detail){
        // All promoted close fighters skip the instanced pass, on both sides.
        if(a.hp&&leading(a)&&point.set(a.x,ground+1,a.z).distanceToSquared(camera.position)>10)
          standard(a,ground,a.command ? .90 : .82)
        continue
      }
      if(a.command&&leaders?.has(a.pid)){
        if(a.hp&&point.set(a.x,ground+1,a.z).distanceToSquared(camera.position)>10)standard(a,ground,1.12)
        if(speakers?.has(a.id))speakers.set(a.id,ground)
        continue
      }
      point.set(a.x,ground+1,a.z).applyMatrix4(camera.matrixWorldInverse)
      const depth=-point.z
      if(depth<.3||Math.abs(point.x)>depth*camera.aspect*.62+2||Math.abs(point.y)>depth*.62+2)continue
      if(depth<4.4&&Math.abs(point.x)<1.1&&Math.abs(point.y)<1.65)continue
      let level=animationLOD(focal*.67/depth,limits,lod.get(a.pid),.058)
      if(!level&&full++>=10)level=1
      lod.set(a.pid,level)
      const riding=a.role===3
      let y=ground
      if(riding){
        const running=a.clip==='pike'
        const walk=a.hp?(running?24:0):38
        const pose=samplePoseRows(sample,{first:walk,n:a.hp?(running?14:24):58},a.frame*.5,{loop:!!a.hp})
        horses.push(a,ground,mounted+pose.row,mounted+pose.next,pose.weight)
        y+=(pack.horse.height[pose.row]-.5)*(a.hp?1:Math.max(0,1-a.frame/51))
      }
      if(speakers?.has(a.id))speakers.set(a.id,y)
      const clip=clips[a.clip]
      const {row,next,weight}=samplePoseRows(sample,clip,a.frame,{loop:!!a.hp&&a.aim==null,
        stride:level===levels.length-1?4:1,interpolate:level<2})
      const weapon=!a.hp?'empty':a.role===4?'gun':a.role===2?'bow':'yari'
      const pieces=clothes[weapon][level]
      fieldDye(kit,house(a),a.pid)
      kit.toArray(pieces[0].kit.array,pieces[0].g.instanceCount*4)
      for(const b of pieces)b.push(a,y,row,next,weight,b===pieces[0]&&riding&&!!a.hp)
      put(shadows,a.x,ground+.024,a.z,a.yaw)
      if((a.standard||leading(a))&&a.hp)standard(a,y,a.command ? 1.12 : a.standard ? .84 : 1)
    }
    for(const s of army.shots){
      const gun=army.ranks[s.source].role===4
      const d=s.age/s.life,x=s.tx-s.x,z=s.tz-s.z,h=gun?0:s.life/12
      const y=height(s.x,s.z),rise=height(s.tx,s.tz)-y
      put(gun?trace:bolts,s.x+x*d,y+1.35+d*(rise+(1-d)*h),s.z+z*d,Math.atan2(x,z),-Math.atan2(rise+h*(1-2*d),Math.hypot(x,z)))
    }
    for(const b of batches)b.body.needsUpdate=b.motion.needsUpdate=b.kit.needsUpdate=true
    for(const mesh of [poles,rods,caps,bolts,shadows,flash,smoke,trace])mesh.instanceMatrix.needsUpdate=true
  }
}

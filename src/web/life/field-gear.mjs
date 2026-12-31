import * as T from 'three'
import {characterWardrobe} from '../shared/character-render.mjs'
import {fieldWeapon} from '../sim/actors.mjs'
import {characterGrip} from '../../combat/character-pose.mjs'
import {drawTicks} from '../../combat/character-motion.mjs'

const vec=(x,y,z)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)
function rod(parent,radius,color){
  const part=new T.Mesh(new T.CylinderGeometry(radius,radius,1,8),new T.MeshStandardMaterial({color}))
  part.castShadow=true
  parent.add(part)
  return (a,b)=>{
    const line=b.clone().sub(a)
    part.position.lerpVectors(a,b,.5)
    part.scale.y=line.length()
    part.quaternion.setFromUnitVectors(up,line.normalize())
  }
}
function arrow(){
  const item=new T.Group()
  rod(item,.007,0xd4ae72)(vec(0,0,0),vec(0,0,1))
  rod(item,.015,0x434544)(vec(0,0,.97),vec(0,0,1.035))
  for(const side of [-1,1])rod(item,.009,0xeee4cc)(vec(0,.018*side,.04),vec(0,0,.18))
  return item
}

// This pooled display never owns inventory. Rebind the selected person's
// visible weapons, and leave launched arrows in world space.
export function fieldGear(scene,clips,ground,obstruction,parents){
  const gripSolver=characterGrip(parents,clips)
  const gear=new T.Group(),sword=fieldWeapon(),bow=fieldWeapon(true),nock=arrow()
  const ranged=new T.Group()
  ranged.name='handBow'
  const string=[rod(ranged,.003,0xf3dec0),rod(ranged,.003,0xf3dec0)]
  const mouth=vec(.22,.94,.18),heel=vec(.41,.78,-.78)
  const rest=mouth.clone().lerp(heel,-.075)
  // Centre the curved blade inside the scabbard along its chord, accounting
  // for the offset between the guard and the tip of the shared mesh.
  const chord=vec(.029,0,1).normalize()
  const stowed=new T.Quaternion().setFromUnitVectors(chord,heel.clone().sub(mouth).normalize())
  const sheath=new T.Group()
  gear.add(sheath)
  rod(sheath,.034,0x2e201b)(mouth,heel)
  rod(sheath,.038,0xc6a157)(mouth,mouth.clone().lerp(heel,.026))
  // The guard finishes before the first blade segment in the shared katana mesh.
  const shape=sword.geometry
  const hilt=shape.index.array.findIndex(i=>shape.attributes.position.getZ(i)>.08)
  const gripCount=hilt-hilt%3
  gear.add(sword,ranged)
  ranged.add(bow,nock)
  sword.castShadow=bow.castShadow=true
  const hand=new T.Matrix4(),wrist=new T.Matrix4(),target=new T.Quaternion()
  let bearer,blocked=false,shot=null
  const flights=[]
  // The carried hilt needs a separate draw range from the active blade.
  // Share it across residents, never the mutable transform or pose.
  const carried=shape.clone(),belts=new WeakMap()
  carried.setDrawRange(0,gripCount)
  function atRest(mesh,writer,suit,controlled){
    let belt=belts.get(mesh)
    const worn=!controlled&&!!suit.bySlot.melee
    if(!belt&&worn){
      const [blade,caseMesh]=suit.bySlot.melee
      belt=caseMesh.clone()
      const handle=blade.clone()
      handle.geometry=carried
      handle.visible=true
      handle.position.copy(rest)
      handle.quaternion.copy(stowed)
      belt.add(handle)
      mesh.add(belt)
      belts.set(mesh,belt)
    }
    if(!belt)return
    belt.visible=worn
    if(worn)belt.position.fromArray(writer.matrices[suit.sockets.waist],12).y-=.94
  }
  function attach(mesh,writer,view,suit){
    const {pose,state,draw,support,armed,lowering}=view
    const {aim,sheathe,recoil}=state
    if(bearer!==mesh){ranged.visible=false;mesh.add(gear);bearer=mesh;shot=null;blocked=false}
    const {left,right,waist}=suit.sockets
    sword.visible=sheath.visible=!!suit.bySlot.melee
    gear.visible=true
    const grasp=gripSolver(writer,mesh.skeleton.boneMatrices)
    writer.write(mesh.skeleton.boneMatrices,0,pose)
    hand.fromArray(writer.matrices[left]);wrist.fromArray(writer.matrices[right])
    sheath.position.setFromMatrixPosition(new T.Matrix4().fromArray(writer.matrices[waist]))
    sheath.position.y-=.94
    sword.position.copy(rest).add(sheath.position)
    const t=draw?(drawTicks-draw)/drawTicks:sheathe?sheathe/drawTicks:+armed
    shape.setDrawRange(0,t>.1?Infinity:gripCount)
    sword.quaternion.copy(stowed)
    if(armed){
      // The off hand draws the scabbard back. Keep the edge on its axis
      // until the point has cleared the mouth, then turn the striking wrist.
      const out=T.MathUtils.smoothstep(t,.61,.97)
      const slide=T.MathUtils.smoothstep(t,.08,.61)
      const line=mouth.clone().sub(heel).normalize()
      sheath.position.addScaledVector(line,-.38*slide*(1-out))
      sword.position.addScaledVector(line,.59*slide)
      sword.position.lerp(vec().setFromMatrixPosition(wrist),out)
      sword.quaternion.slerp(target.setFromRotationMatrix(wrist),out)
      if(draw||sheathe){
        sword.updateMatrix()
        grasp(pose,writer,1,sword.matrix,T.MathUtils.smoothstep(t,0,.13))
      }else if(support)grasp(pose,writer,0,wrist,support)
      if(draw||sheathe||support)writer.write(mesh.skeleton.boneMatrices,0,pose)
    }
    // Three skips a subtree only for literal false. Keep the two strings,
    // nocked arrow and bow on the same gate, independent of arrows in flight.
    // On handoff to the sword, the wrist rolls inwards through the chest.
    // Carry the last bow orientation with the grip until the weapon is stowed.
    const carry=lowering&&ranged.visible
    ranged.visible=!!suit.bySlot.ranged&&!!(aim||lowering)
    nock.visible=ranged.visible&&!!aim&&!recoil&&!state.motion.renocking&&state.arrows>0
    if(!ranged.visible)return
    const grip=vec().setFromMatrixPosition(hand)
    const pull=vec().setFromMatrixPosition(wrist)
    const axis=vec(0,0,1).transformDirection(hand)
    const back=vec().subVectors(pull,grip).normalize()
    if(!nock.visible)back.set(0,0,-1)
    const side=axis.clone().cross(back).normalize()
    const normal=side.clone().cross(axis).normalize()
    bow.position.copy(grip)
    if(carry){
      axis.set(0,0,1).applyQuaternion(bow.quaternion)
      normal.set(1,0,0).applyQuaternion(bow.quaternion)
    }else bow.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(normal,side,axis))
    const notch=!nock.visible?grip.clone().addScaledVector(normal,.2):pull
    for(let i=0;i<2;i++){
      const tip=grip.clone().addScaledVector(axis,i?.92:-.92).addScaledVector(normal,.2)
      string[i](tip,notch)
    }
    if(nock.visible){
      nock.position.copy(notch)
      nock.quaternion.setFromUnitVectors(vec(0,0,1),grip.clone().sub(notch).normalize())
    }
  }
  // Keep the line of fire independent of UI projection and use the actual population.
  function path(game,camera){
    blocked=false;shot=null
    if(!nock.visible||!gear.visible)return
    const origin=nock.getWorldPosition(vec())
    const line=camera.getWorldDirection(vec())
    const focus=camera.position.clone().addScaledVector(line,24)
    const dir=focus.sub(origin).normalize()
    const ray=new T.Ray(origin,dir)
    const range=Math.hypot(dir.x,dir.z)||1
    const wall=obstruction([origin.x,-origin.z],[dir.x/range,-dir.z/range],55*range)/range
    for(const a of Object.values(game.area.people)){
      if(a===game.player)continue
      const y=ground(a)
      const point=vec(a.x,y,-a.y)
      const dist=point.clone().sub(origin).dot(dir)
      if(dist<0||dist>wall)continue
      const h=ray.at(dist,vec()).y
      point.y=Math.max(y+.2,Math.min(y+1.65,h))
      if(ray.distanceToPoint(point)<.43){blocked=true;return}
    }
    shot={origin,dir,wall}
  }
  function fire(charge){
    if(!shot||blocked)return false
    const item=arrow()
    scene.add(item)
    item.position.copy(shot.origin)
    flights.push({item,velocity:shot.dir.clone().multiplyScalar(24+26*charge),left:shot.wall,age:0})
    shot=null
    return true
  }
  function update(dt){
    for(const f of flights){
      f.age+=dt
      if(f.left<=0)continue
      const d=Math.min(f.left,dt*f.velocity.length())
      f.velocity.y-=9.81*dt
      const dir=f.velocity.clone().normalize()
      f.item.position.addScaledVector(dir,d)
      f.item.quaternion.setFromUnitVectors(vec(0,0,1),dir)
      f.left-=d
      const p=f.item.position
      if(p.y<ground({x:p.x,y:-p.z}))f.left=0
    }
    while(flights[0]?.age>6){
      const {item}=flights.shift()
      scene.remove(item)
      item.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    }
  }
  function wardrobe(skins){
    return characterWardrobe({
      body:Object.fromEntries(Object.entries(skins).map(([id,skin])=>[id,[skin]])),
      melee:{katana:[sword,sheath]},ranged:{bow:[ranged]}
    })
  }
  return {attach,wardrobe,atRest,hide(){gear.visible=false;shot=null;blocked=false},path,fire,update,get blocked(){return blocked}}
}

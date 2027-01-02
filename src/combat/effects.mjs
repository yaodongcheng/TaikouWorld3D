import {createTrail} from '@astra/engine/effects'
import {AdditiveBlending,NormalBlending,DoubleSide,Mesh,MeshBasicMaterial,BufferGeometry,
  BufferAttribute,DynamicDrawUsage,Vector3} from 'three'

// Two transparent batches, in the same Y-up world as the swept weapon sockets.
// Effects own their snapshots. Neither a redraw nor an interrupted attack can move an old edge.
function batch(parent,light){
  // Six simultaneous seven-sample swings can occupy 4032 vertices on
  // their own. Keep space for the sparks and flashes of actual contact.
  const geo=new BufferGeometry(),limit=light?8192:4096
  const data=n=>new BufferAttribute(new Float32Array(limit*n),n).setUsage(DynamicDrawUsage)
  const pos=data(3),color=data(4)
  geo.setAttribute('position',pos);geo.setAttribute('color',color)
  const mesh=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:DoubleSide,blending:light?AdditiveBlending:NormalBlending,toneMapped:false,forceSinglePass:true}))
  mesh.renderOrder=light?12:11;mesh.visible=false;mesh.frustumCulled=false
  mesh.name=light?'dojo-edge':'dojo-ink'
  parent.add(mesh)
  let i=0
  function vertex(v,c,a){
    pos.setXYZ(i,v.x,v.y,v.z);color.setXYZW(i++,c[0],c[1],c[2],a)
  }
  return {
    tri(a,b,c,tint,x,y,z){
      if(i+3>limit)return
      vertex(a,tint,x);vertex(b,tint,y);vertex(c,tint,z)
    },
    finish(){
      geo.setDrawRange(0,i);mesh.visible=i>0
      if(i)for(const a of [pos,color]){
        a.clearUpdateRanges();a.addUpdateRange(0,i*a.itemSize);a.needsUpdate=true
      }
      i=0
    },
    dispose(){mesh.removeFromParent();geo.dispose();mesh.material.dispose()}
  }
}
const cool=[.34,.72,1],gold=[1,.55,.12],hot=[1,.16,.027],white=[1,.98,.88],red=[.52,.009,.015]
const element={fire:hot,bolt:[.56,.42,1],water:cool}
const v=()=>new Vector3()
export function createDuelEffects(parent){
  const light=batch(parent,true),ink=batch(parent,false)
  const edges=createTrail(128,e=>e),bursts=[],right=v(),up=v(),eye=v(),a=v(),b=v(),c=v(),d=v(),side=v(),tip=v(),tail=v()
  let clock=0
  // Only adjacent samples of the same swing and hand can share a tangent.
  // Store points, never a chain of historical attacks or mutable sockets.
  const hands=[new WeakMap(),new WeakMap()]
  function edge(actor,act,old,now,tint,glow,hand=0){
    const travel=old.tip.distanceToSquared(now.tip)
    if(!glow&&(travel<.00001||travel>2.25))return
    const subtle=actor.slot>0&&!act.charged
    const life=glow?2:act.charged?7:subtle?3:5
    const e={time:clock,p:old.base.clone(),q:old.tip.clone(),r:now.base.clone(),s:now.tip.clone(),
      tint,glow,life,gain:subtle?.37:act.charged?1.25:1}
    const prev=hands[hand].get(actor)
    if(!glow&&prev?.act===act&&prev.e.time===clock-1&&!prev.e.glow&&
      prev.e.s.distanceToSquared(e.q)<.0001&&prev.e.r.distanceToSquared(e.p)<.0001){
      e.before=prev.e.p;e.beforeTip=prev.e.q
      prev.e.after=e.r;prev.e.afterTip=e.s
    }
    hands[hand].set(actor,{act,e})
    edges.push(clock,e,life)
  }
  function feedback(event,actor,value){
    if(event==='blade'){
      const {from,to,glow,act}=value,tint=act.heavy?gold:actor.team?[1,.46,.23]:cool
      edge(actor,act,from,to,tint,glow)
      if(actor.kit?.paired||actor.gripMode==='dual'&&actor.leftBlade&&!act.leftHand)
        edge(actor,act,from.off,to.off,tint,glow,1)
      return
    }
    const spell=event==='element'
    if(!spell&&(!value?.point||!['hit','hurt','deflect','block'].includes(event)))return
    const flesh=event==='hit'||event==='hurt',shatter=value.result==='break'
    const clash=event==='deflect'||value.part==='blade'
    const tint=spell?element[value]??cool:shatter?hot:clash?white:gold
    const origin=spell?new Vector3(actor.x,1,actor.z):value.point.clone()
    const axis=spell?new Vector3(0,1,0):value.velocity.clone().normalize()
    const scale=shatter?1.44:value.execution?1.38:value.charged?1.26:value.heavy?1.08:.9
    bursts.push({time:clock,origin,axis,tint,flesh,shatter,clash,scale,life:shatter?27:18})
  }
  function tick(){
    clock++
    edges.expire(clock)
    for(let i=bursts.length-1;i>=0;i--)
      if(clock-bursts[i].time>=bursts[i].life)bursts.splice(i,1)
  }
  function stroke(layer,start,end,width,tint,alpha){
    side.subVectors(end,start).cross(eye).normalize().multiplyScalar(width)
    a.copy(end).add(side);b.copy(end).sub(side)
    layer.tri(start,a,b,tint,0,alpha,alpha)
  }
  const base0=v(),tip0=v(),base1=v(),tip1=v()
  function curve(out,prev,start,end,next,t){
    const u=1-t
    // Catmull-Rom, one-sided at the beginning and end of a stroke.
    out.lerpVectors(start,end,t*t*(3-2*t))
    const s=t*u*u*(prev ? .5 : 1),k=t*t*u*(next ? .5 : 1)
    return out.addScaledVector(end,s).addScaledVector(prev??start,-s)
      .addScaledVector(next??end,-k).addScaledVector(start,k)
  }
  function ribbon(e){
    const fade=(1-(clock-e.time)/e.life)**1.5
    if(e.glow){
      stroke(light,e.r,e.s,.046,e.tint,.68*fade)
      stroke(light,e.r,e.s,.009,white,fade)
      for(let i=0;i<5;i++){
        const f=(clock*.05+i*.2)%1,t=i*4+clock*.23
        tip.lerpVectors(e.r,e.s,f).addScaledVector(right,.09*Math.cos(t)).addScaledVector(up,.09*Math.sin(t))
        tail.copy(tip).addScaledVector(up,-.085)
        stroke(light,tail,tip,.009,gold,fade)
      }
      return
    }
    const alpha=t=>e.gain*(1-(clock-e.time+1-t)/e.life)**1.6
    let old=e.before?alpha(0):0,now
    function band(lo,hi,tint,x,y){
      a.lerpVectors(base0,tip0,lo);b.lerpVectors(base0,tip0,hi)
      c.lerpVectors(base1,tip1,lo);d.lerpVectors(base1,tip1,hi)
      light.tri(a,c,b,tint,x*old,x*now,y*old)
      light.tri(b,c,d,tint,y*old,x*now,y*now)
    }
    base0.copy(e.p);tip0.copy(e.q)
    const steps=e.before||e.after?4:1
    for(let i=1;i<=steps;i++){
      const t=i/steps
      curve(base1,e.before,e.p,e.r,e.after,t)
      curve(tip1,e.beforeTip,e.q,e.s,e.afterTip,t)
      now=alpha(t)
      band(.47,.925,e.tint,0,.20)
      band(.925,1,e.tint,.20,0)
      band(.90,.956,white,0,.36)
      band(.956,1,white,.36,0)
      base0.copy(base1);tip0.copy(tip1);old=now
    }
  }
  function burst(o){
    const t=clock-o.time+1,fade=1-t/(o.life+1),size=o.scale
    const count=o.shatter?44:o.flesh?20:o.clash?32:24
    for(let i=0;i<count;i++){
      const angle=i*2.39996+o.time*.47,k=(i*37%19)/19
      const blood=o.flesh&&i%4!==0
      const speed=size*(.022+.071*k)*(blood?.82:1)
      const fly=Math.min(t,10)+(t>10?(t-10)*.42:0)
      const ray=c.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
        .addScaledVector(eye,Math.sin(i*7.1)*.48).addScaledVector(o.axis,blood?1.16:.24)
      tip.copy(o.origin).addScaledVector(ray,speed*fly)
      tip.y+=.012*t-(blood?.0024:.00135)*t*t
      tail.copy(tip).addScaledVector(ray,-speed*Math.min(fly,1.25+k*2.2)*fade)
      const hue=blood?red:i%3===0?white:o.clash&&!o.shatter?gold:o.tint
      stroke(blood?ink:light,tail,tip,(blood?.017:.009)*(.5+k)*size*fade,hue,fade)
    }
    if(t>8)return
    const f=1-t/9
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2+.28
      tail.copy(o.origin).addScaledVector(right,Math.cos(angle)*.37*f*size).addScaledVector(up,Math.sin(angle)*.37*f*size)
      stroke(light,tail,o.origin,.047*f*size,white,f)
    }
    if(!o.shatter&&!o.clash)return
    const radius=(.08+t*.051)*size
    for(let i=0;i<40;i++){
      if(i%10>=7)continue
      const arc=(point,j)=>point.copy(o.origin).addScaledVector(right,radius*Math.cos(j*Math.PI/20))
        .addScaledVector(up,radius*Math.sin(j*Math.PI/20))
      stroke(light,arc(tail,i),arc(tip,i+1.4),.012*size*f,o.tint,f)
    }
  }
  function draw(camera,show=true){
    if(show&&(edges.size||bursts.length)){
      right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1)
      eye.setFromMatrixColumn(camera.matrixWorld,2)
      edges.visit(ribbon)
      for(const o of bursts)burst(o)
    }
    light.finish();ink.finish()
  }
  function clear(){
    edges.clear();hands[0]=new WeakMap();hands[1]=new WeakMap()
    bursts.length=clock=0;draw(null,false)
  }
  return {feedback,tick,draw,clear,dispose(){light.dispose();ink.dispose()}}
}

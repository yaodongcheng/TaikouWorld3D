// Assembled after the existing Kiyosu street and vegetation helpers.
const dark=0x45372d,pine=0x725334
const clock=createFixedClock({hz:60,maxSteps:10})
let fort,forest
const campBarriers=[],battleBarriers=[]
function barrierTest(objects){
  return (x,z,r)=>objects.some(([cx,cz,w,h])=>Math.abs(x-cx)<w+r&&Math.abs(z-cz)<h+r)
}
const openField=!!assets.formations
const site=assets.site
const elevation=site?.height??(()=>0)
const terrainGeneration=()=>{
  if(site){
    assets.dressApproach(T,scene,mats,site,assets.weather==='rain')
    canvas.dataset.terrain=site.data.sha
    fort=[];forest=[]
    // Only dress the distant perimeter. The navigable field uses the
    // original measured camp placements and their baked collision masks.
    for(let j=0;j<126;j++){
      const a=range(0,2*PI),r=range(43,63)
      const x=r*Math.cos(a),z=r*Math.sin(a)
      tree(x,z,range(8,16),false,elevation(x,z))
    }
    flush()
    return
  }
  origin()
  box(0,-.16,0,94,.25,100,0xa7a26b,'moss')
  box(0,-.085,0,openField?58:13,.17,67,0xc7ae8a,'soil')
  if(!openField)for(const s of [-1,1]){
    for(let i=0;i<48;i++){
      const z=i-19,x=s*range(7,8.6)
      box(x,-.16,z,range(1,3),.38,1.7,0xab995d,'moss',0,range(0,.3))
      for(let j=0;j<18;j++){
        const h=range(.2,.74)
        shape('leaf',s*range(6.4,10),h*.44,z+rand(),h*1.35,h,1,pick([0xc4b257,0x869052,0x727b38]),'blade',0,range(0,PI))
      }
      if(i%3===0)tree(s*range(9,14),z,range(6,11))
    }
    for(let j=0;j<30;j++){
      const x=range(13,33)*s,z=range(-36,27)
      origin(x,z);ball(0,0,0,range(8,17),range(4,16),range(8,17),0x89915a,'moss')
    }
  }
  if(openField)for(const side of [-1,1])for(let j=0;j<45;j++)tree(side*range(28,37),range(-37,37),range(8,15))
  for(let j=0;j<30;j++)tree(range(-26,26),range(-40,openField?-30:-23),range(7,18))
  if(!openField)for(let j=0;j<32;j++){
    const x=range(-30,30)
    tree(x,range(19,30),range(6,15))
    origin(x,range(29,42))
    ball(0,-2,0,range(13,25),range(9,21),18,0x6b834f,'moss')
  }
  if(!openField)for(const s of [-1,1])for(let j=0;j<11;j++)tree(s*range(7,9),range(5,19),range(6,11))
  flush()
  const base=scene.children.length
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      origin(s*5.6,-j*6+5,s*.06)
      campBarriers.push([s*5.6,-j*6+5,.095,.095])
      round(0,2,0,.095,4.5,.095,dark,'wood')
      box(.48,3.1,0,.98,2,.065,0x1b3b50)
      box(.48,3.35,0,.41,.41,.085,0xeecb78,'flat',0,0,.785)
      box(.48,2.33,0,.98,.09,.076,0xedce8e)
      shade(0,0,1,1)
    }
    origin(s*10,-14)
    campBarriers.push([s*10,-14,7.4,.38])
    for(let j=0;j<35;j++)round(j*.42-7,1.1,0,.37,range(2.2,2.6),.36,0x796044,'wood')
    box(0,1.8,.24,14,.25,.2,dark,'wood')
  }
  origin(0,-14)
  for(const s of [-1,1])box(s*3,2,0,.54,4,.56,dark,'wood')
  box(0,3.7,0,7.7,.55,.62,dark,'wood')
  for(const s of [-1,1])box(0,4.35,s*.8,8.8,.27,1.98,0x394044,'flat',.42*s)
  flush()
  fort=scene.children.slice(base)
  if(!openField)for(const side of [-1,1]){
    for(let j=0;j<7;j++){
      const z=-j*5+10
      const x=side*range(6.9,8.3)
      tree(x,z,range(8,14))
      battleBarriers.push([x,z,.26,.26])
      origin(side*range(7.5,9),z)
      ball(0,.1,0,range(2,4),range(1.7,3.5),4,0xa99074,'rock')
    }
  }
  if(!openField)for(let i=0;i<12;i++)tree(range(-10,10),range(-28,-16),range(8,14))
  flush()
  forest=scene.children.slice(base+fort.length)
}
terrainGeneration()
sun.position.set(-19,24,10)
scene.add(new T.HemisphereLight(0xfff5e2,0xf3e6d8,1.15))
if(assets.weather==='rain'){
  sky.visible=false
  scene.background.setHex(0xa6b6bd)
  scene.fog.color.copy(scene.background)
  sun.intensity=1.25
  sun.color.setHex(0xdce8f4)
  // Short world-space streaks fall behind people and trees as well as in front.
  const lines=new T.BufferGeometry(),coords=new Float32Array(6*1800)
  const attr=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage)
  lines.setAttribute('position',attr)
  const shower=new T.LineSegments(lines,new T.LineBasicMaterial({
    color:0xd1e2f1,opacity:site?.16:.28,transparent:true,depthWrite:false}))
  shower.frustumCulled=false
  shower.onBeforeRender=()=>{
    const t=performance.now()*.001
    for(let i=0;i<coords.length;i+=6){
      const h=12-(i*.617+t*13)%12
      const x=camera.position.x+(i*.791%28)-14-h*.19,z=camera.position.z+(i*1.337%32)-16
      coords[i]=x;coords[i+1]=h+camera.position.y-4;coords[i+2]=z
      coords[i+3]=x+.065;coords[i+4]=h+camera.position.y-4.34;coords[i+5]=z
    }
    attr.needsUpdate=true
  }
  scene.add(shower)
}
const blocked=barrierTest(battleBarriers)
const {fig,combat,officers}=await fieldFigures(scene,assets.field,tex,site?.clear??fieldSight(blocked),elevation,assets.formations?.normals)
combat.site=site
const clearance=[viewClearance(site?((x,z,r,y)=>site.occluded(x,z,y,r)):blocked),viewClearance(barrierTest(campBarriers))]
canvas.dataset.cast=[assets.field.oda.name,assets.field.foot.name].join(',')
delete assets.field
const ranks=openField?await formationFigures(scene,renderer,sun,assets.formations,elevation,officers):null
return bindField({ranks,host,renderer,canvas,camera,resize,fig,combat,fort,forest,sun,scene,assets,clock,clearance})
}
import {createFixedClock} from '@astra/engine/simulation'
import {fieldFigures,formationFigures} from '@owari/actors'
import {bindField} from '@owari/interaction'
import {fieldSight,viewClearance} from '@combat/spatial'

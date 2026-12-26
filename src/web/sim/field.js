// Assembled after the existing Kiyosu street and vegetation helpers.
const dark=0x45372d,pine=0x725334
const clock=createFixedClock({hz:60,maxSteps:10})
let fort,forest
const campBarriers=[],battleBarriers=[]
function barrierTest(objects){
  return (x,z,r)=>objects.some(([cx,cz,w,h])=>Math.abs(x-cx)<w+r&&Math.abs(z-cz)<h+r)
}
const terrainGeneration=()=>{
  origin()
  box(0,-.16,0,94,.25,100,0xa7a26b,'moss')
  box(0,-.085,0,13,.17,67,0xc7ae8a,'soil')
  for(const s of [-1,1]){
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
  for(let j=0;j<30;j++)tree(range(-26,26),range(-40,-23),range(7,18))
  for(let j=0;j<32;j++){
    const x=range(-30,30)
    tree(x,range(19,30),range(6,15))
    origin(x,range(29,42))
    ball(0,-2,0,range(13,25),range(9,21),18,0x6b834f,'moss')
  }
  for(const s of [-1,1])for(let j=0;j<11;j++)tree(s*range(7,9),range(5,19),range(6,11))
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
  for(const side of [-1,1]){
    for(let j=0;j<7;j++){
      const z=-j*5+10
      const x=side*range(6.9,8.3)
      tree(x,z,range(8,14))
      battleBarriers.push([x,z,.26,.26])
      origin(side*range(7.5,9),z)
      ball(0,.1,0,range(2,4),range(1.7,3.5),4,0xa99074,'rock')
    }
  }
  for(let i=0;i<12;i++)tree(range(-10,10),range(-28,-16),range(8,14))
  flush()
  forest=scene.children.slice(base+fort.length)
}
terrainGeneration()
sun.position.set(-19,24,10)
scene.add(new T.HemisphereLight(0xfff5e2,0xf3e6d8,1.15))
const blocked=barrierTest(battleBarriers)
const {fig,combat}=await fieldFigures(scene,assets.field,tex,fieldSight(blocked))
const clearance=[viewClearance(blocked),viewClearance(barrierTest(campBarriers))]
canvas.dataset.cast=[assets.field.oda.name,assets.field.foot.name].join(',')
delete assets.field
return bindField({host,renderer,canvas,camera,resize,fig,combat,fort,forest,sun,scene,assets,clock,clearance})
}
import {createFixedClock} from '@astra/engine/simulation'
import {fieldFigures} from '@owari/actors'
import {bindField} from '@owari/interaction'
import {fieldSight,viewClearance} from '@combat/spatial'

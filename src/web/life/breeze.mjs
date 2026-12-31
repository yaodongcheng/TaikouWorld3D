import * as T from 'three'
import {createWindField} from '@astra/engine/wind'
import {clothGrid,createCloth} from '@astra/engine/cloth'
import {createFX} from '@astra/engine/fx'
import {houses} from '../towns/plan.mjs'
import {moat} from '../towns/ground.mjs'

// Rendering uses metres, +Y up, -Z north. Preserve north/east conventions
// at the parcel boundary. The passage between the gate walls stays open.
export function townWind(east=3.8,north=-2.65,gust=.72){
  const obstacles=houses.map(lot=>({
    min:[lot.x-lot.w/2,lot.base.level-1,-lot.y-lot.d/2],
    max:[lot.x+lot.w/2,lot.base.level+lot.height+.4,-lot.y+lot.d/2]
  }))
  for(const sign of [-1,1])obstacles.push({
    min:[sign<0?-24:moat.gateHalf,-1,-moat.wallBack],
    max:[sign<0?-moat.gateHalf:24,3.4,-moat.wallFront]
  })
  return createWindField({velocity:[east,0,-north],up:1,gust,period:4.5,
    wavelength:20,phase:.18,feather:.66,obstacles,wake:7})
}

// Keep the gate's indigo and double diamond on the same deforming surface.
function standard(parent,x,z,top,hue,ink,register){
  const cols=7,rows=16,w=.62,h=1.98
  const geo=new T.PlaneGeometry(w,h,cols-1,rows-1)
  geo.translate(x,top-h/2,z)
  const rest=geo.attributes.position.array.slice()
  const canvas=document.createElement('canvas')
  canvas.width=128;canvas.height=408
  const ctx=canvas.getContext('2d'),blue='#'+new T.Color(hue).getHexString()
  ctx.fillStyle=blue;ctx.fillRect(0,0,128,408)
  ctx.translate(64,126);ctx.rotate(Math.PI/4)
  ctx.fillStyle='#'+new T.Color(ink).getHexString();ctx.fillRect(-35,-35,70,70)
  ctx.fillStyle=blue;ctx.fillRect(-16.5,-16.5,33,33)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map,side:T.DoubleSide}))
  mesh.name='gate-standard';mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  geo.attributes.position.setUsage(T.DynamicDrawUsage)
  const limits=Array.from({length:cols*rows},(_,k)=>(Math.floor(k/cols)/(rows-1))**1.28*1.46)
  const cloth=createCloth({...clothGrid(rest,cols,{stretch:.000003,cross:.000005,bend:.00034}),
    gravity:[0,-9.81,0],airDrag:1.08,drag:2.6,follow:4.5,limits})
  const sample=[x,top-.82,z+parent.position.z],air=[0,0,0]
  const pole=[x-.37,top-h-.1,z,x-.37,top,z,.068]
  cloth.reset(rest,pole)
  register((dt,wind)=>{
    wind(sample,air)
    const p=cloth.step(dt,rest,pole,air)
    geo.attributes.position.array.set(p)
    geo.attributes.position.needsUpdate=true
    geo.computeVertexNormals()
  })
  mesh.frustumCulled=false
}

// Shear cards about the rooted edge. Keep the original instancing, shading,
// reflection and depth path. Willow strips hang from the opposite end.
function vegetation(mesh,grass,register){
  const attr=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const saved=attr.array.slice(),out=attr.array,items=[]
  for(let i=0;i<saved.length;i+=16){
    const h=Math.hypot(saved[i+4],saved[i+5],saved[i+6])
    const w=Math.hypot(saved[i],saved[i+1],saved[i+2])
    const willow=!grass&&h>2*w
    items.push({point:[saved[i+12],saved[i+13],saved[i+14]],pivot:willow?-.5:grass?.5:.18,
      scale:Math.min(h,2.6)*(grass?.061:willow?.045:.014)})
  }
  const air=[0,0,0]
  register((dt,wind,field)=>{
    let i=0
    for(const item of items){
      if(item.field!==field){item.open=field.exposure(item.point);item.field=field}
      wind(item.point,air,item.open)
      const x=air[0]*item.scale,z=air[2]*item.scale,sign=item.pivot<0?-1:1
      out[i+4]=saved[i+4]+x*sign;out[i+6]=saved[i+6]+z*sign
      out[i+12]=saved[i+12]+x*Math.abs(item.pivot);out[i+14]=saved[i+14]+z*Math.abs(item.pivot)
      i+=16
    }
    attr.needsUpdate=true
  })
}

function sedges(mesh,register){
  const attr=mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const saved=attr.array.slice(),air=[0,0,0],point=[0,0,0]
  register((dt,wind)=>{
    // Each blade has two vertices at each of five heights.
    for(let i=0;i<saved.length;i+=30){
      point[0]=saved[i];point[1]=saved[i+25];point[2]=saved[i+2]
      wind(point,air)
      for(let j=2;j<10;j++){
        const k=i+3*j,lean=.056*(saved[k+1]-saved[i+1])*Math.floor(j/2)/4
        attr.array[k]=saved[k]+lean*air[0]
        attr.array[k+2]=saved[k+2]+lean*air[2]
      }
    }
    attr.needsUpdate=true
  })
}

// Use the existing particle clock. The kitchen's warm plume mixes into the
// moving air above the ridge. The emitter is attached to the original lot.
function plume(scene,register){
  const home=houses.find(l=>l.id==='east-kitchen')
  if(!home)return
  const point=[home.x,home.base.level+home.height+home.slope*home.depth*.5+.16,-home.y]
  const capacity=36,fx=createFX({capacity,seed:1560}),air=[0,0,0]
  fx.spawn({rate:9,life:3.6,speed:[0,.91,0],spread:.14,size:[.44,2.9],
    start:[.82,.81,.77,.22],end:[.89,.88,.83,0]},point)
  const mask=document.createElement('canvas')
  mask.width=mask.height=64
  const ctx=mask.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff75');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(mask)
  const sprites=Array.from({length:capacity},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
    s.name='kitchen-smoke';s.visible=false;scene.add(s);return s
  })
  register((dt,wind)=>{
    wind(point,air)
    fx.update(dt,[air[0]*.46,0,air[2]*.46])
    const data=fx.instances()
    for(let i=0;i<sprites.length;i++){
      const s=sprites[i],k=i*8
      s.visible=k<data.length
      if(!s.visible)continue
      s.position.fromArray(data,k);s.scale.setScalar(data[k+3])
      s.material.color.fromArray(data,k+4);s.material.opacity=data[k+7]
    }
  })
}

export function districtWind(scene){
  let field=townWind(),time=0
  const ticks=[],register=fn=>ticks.push(fn)
  const wind=(point,out,open)=>field.sample(time,point,out,open)
  plume(scene,register)
  return {
    wind,
    set:(east,north,gust)=>{field=townWind(east,north,gust)},
    standard:(parent,x,z,y,hue,ink)=>standard(parent,x,z,y,hue,ink,register),
    foliage:(mesh,grass)=>vegetation(mesh,grass,register),
    reeds:mesh=>sedges(mesh,register),
    step(dt){
      if(!dt)return
      time+=dt
      for(const tick of ticks)tick(dt,wind,field)
    }
  }
}

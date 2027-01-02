import * as T from 'three'
import {createWindField} from '@astra/engine/wind'
import {clothGrid,createCloth} from '@astra/engine/cloth'
import {paintCrest} from '@owari/crests'

// Battle dyes stay with the house. Unassigned houses wear plain linen.
const heraldry=new Map([
  ['oda',['#173c62','#fff0cc','mokko']],
  ['ima',['#882427','#ffefcf','bars']]
])
function dyedSilk(house){
  const [dye,ink,mark]=heraldry.get(house)??['#72634c','#ead3a4']
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=512
  const p=canvas.getContext('2d')
  p.fillStyle=dye;p.fillRect(0,0,256,512)
  p.fillStyle=ink
  if(mark){
    p.save();p.translate(128,171);p.scale(9,9)
    paintCrest(p,mark,ink)
    p.restore()
  }
  p.fillStyle=ink
  p.fillRect(0,436,256,13);p.fillRect(0,457,256,4)
  p.strokeStyle='#e9c181a0';p.lineWidth=3;p.strokeRect(6,6,244,500)
  const fold=p.createLinearGradient(0,0,256,9)
  for(const [x,c] of [[0,'#14091673'],[.09,'#fffadb28'],[.28,'#17081126'],[.49,'#f9deb208'],
    [.68,'#0e071228'],[.85,'#ffe5bb1e'],[1,'#12090a42']])fold.addColorStop(x,c)
  p.fillStyle=fold;p.fillRect(0,0,256,512)
  p.fillStyle='#170e0a18'
  for(let y=0;y<512;y+=3)p.fillRect(0,y,256,1)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshLambertMaterial({map,side:T.DoubleSide})
}

function hangingCloth(scene,material){
  const cols=7,rows=12
  const g=new T.PlaneGeometry(.60,1.20,cols-1,rows-1)
  const pos=g.attributes.position.setUsage(T.DynamicDrawUsage)
  const rest=pos.array.slice()
  // The top sleeve and hoist are lashed to the bamboo frame.
  const limits=Array.from({length:rows*cols},(_,k)=>{
    const u=k%cols/(cols-1),v=Math.floor(k/cols)/(rows-1)
    // A little slack between the top sleeve and bottom hem lets the
    // edge lift under a gust instead of stretching a taut rectangular sheet.
    rest[k*3+2]=u&&v?Math.sin(u*10+v*3)*.049*Math.sqrt(u*v):0
    return u*v*(.13+.21*v)
  })
  const cloth=createCloth({...clothGrid(rest,cols,{stretch:.000006,cross:.000007,bend:.0016}),
    gravity:[0,-9.81,0],airDrag:1.48,drag:2.8,follow:5,limits})
  const mesh=new T.Mesh(g,material)
  mesh.name='field-standard';mesh.frustumCulled=false
  scene.add(mesh)
  return {mesh,cloth,rest,pos}
}

export function fieldStandards(scene){
  const materials=new Map(),pool=[],point=[0,0,0],air=[0,0,0]
  const wind=createWindField({velocity:[3.9,0,2.8],up:1,gust:.68,period:3.4,wavelength:14})
  let used=0
  function reset(){
    for(let i=0;i<used;i++)pool[i].mesh.visible=false
    used=0
  }
  function show(house,a,tick,x,y,z,scale,yaw=a.yaw){
    if(!materials.has(house))materials.set(house,dyedSilk(house))
    const material=materials.get(house)
    // A different flag leaving the frustum must not reset this cloth.
    const match=pool.findIndex((s,i)=>i>=used&&s.actor===a)
    if(match>used)[pool[used],pool[match]]=[pool[match],pool[used]]
    const slot=pool[used++]??=hangingCloth(scene,material)
    const {mesh,cloth,rest,pos}=slot
    mesh.visible=true;mesh.material=material
    mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.scale.setScalar(scale)
    // Never inherit another bearer's motion after culling or promotion.
    // Pause, slow motion and redraws use the same 30 Hz army clock.
    if(slot.actor!==a||tick<slot.tick||tick-slot.tick>12){
      slot.actor=a;slot.tick=tick
      pos.array.set(cloth.reset(rest))
    }else if(tick===slot.tick)return
    else{
      point[0]=x;point[1]=y;point[2]=z
      wind.sample(tick/30,point,air)
      const c=Math.cos(yaw),s=Math.sin(yaw),east=air[0]
      air[0]=east*c-air[2]*s;air[2]=east*s+air[2]*c
      pos.array.set(cloth.step(Math.min(3,tick-slot.tick)/30,rest,[],air))
      slot.tick=tick
    }
    pos.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  }
  return {reset,show}
}

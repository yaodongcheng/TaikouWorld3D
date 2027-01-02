import * as T from 'three'
import {createWindField} from '@astra/engine/wind'
import {clothGrid,createCloth} from '@astra/engine/cloth'
import {paintCrest} from '@owari/crests'

// Battle dyes stay with the house. Unassigned houses wear plain linen.
// All distances use the same cloth dyes and the same heraldry painter.
// Colours below are linear albedo. Slot 0 is undyed (unidentified house).
const heraldry=new Map([
  ['oda',['#173c62','#fff0cc','mokko',.028,.185,.45]],
  ['ima',['#882427','#ffefcf','bars',.53,.042,.025]],
  ['matsudaira',['#254d39','#f4d08a','aoi',.036,.285,.119]]
])
const order=[...heraldry.keys()]
export function fieldDye(out,house,id){
  const data=heraldry.get(house)
  if(!data)return out.set(0,0,0,0)
  // Small differences in dye strength survive roster swaps and promotion.
  let h=0
  for(let i=0;i<id.length;i++)h=(31*h+id.charCodeAt(i))|0
  const k=.86+(h&7)*.04
  return out.set(data[3]*k,data[4]*k,data[5]*k,order.indexOf(house)+1)
}

let marks
export function houseMarks(){
  if(marks)return marks
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=128
  const p=canvas.getContext('2d')
  for(const [i,key] of order.entries()){
    p.save();p.translate(192+i*128,64);p.scale(5,5)
    paintCrest(p,heraldry.get(key)[2],'#fff')
    p.restore()
  }
  marks=new T.CanvasTexture(canvas)
  return marks
}

// a10_0802 atlas in bind space: 4 jingasa, 7 coat, 9 waist and legs.
// The vertex positions are shared by the skinned model and its baked LODs.
export const liveryShader=`
uniform sampler2D houseMarks;
float monStamp(vec2 st,float index){
  vec2 uv=clamp(st,-.98,.98)*.5+.5;
  return texture2D(houseMarks,vec2((uv.x+index)*.25,uv.y)).a*
    (1.-smoothstep(.91,1.,max(abs(st.x),abs(st.y))));
}
vec3 livery(vec3 base,vec3 p,float sheetId,vec4 kit){
  if(kit.w<.5)return base;
  float x=abs(p.x),y=p.y;
  float value=dot(base,vec3(.27,.63,.10));
  float shade=clamp(.105+2.55*sqrt(value),.16,1.14);
  vec3 dyed=kit.rgb*shade;
  vec3 ivory=(kit.w>2.5?vec3(.85,.51,.12):vec3(.89,.76,.51))*clamp(.32+shade*.67,.38,1.);
  if(sheetId==4.){
    float radius=length(p.xz);
    float brim=smoothstep(.168,.176,radius)*(1.-smoothstep(.201,.21,radius));
    base=mix(base,dyed,.79*brim);
    vec2 stamp=vec2(p.x,(y-1.783)*1.82)/.064;
    return mix(base,ivory,.85*monStamp(stamp,kit.w)*smoothstep(.052,.085,p.z));
  }
  if(sheetId==7.){
    float sleeve=smoothstep(.19,.24,x);
    // One light band, two narrow bands or an ochre cuff remain distinct
    // when rain and low light make hue hard to read.
    float binding=kit.w>2.5?1.-smoothstep(.015,.020,abs(x-.379)):
      1.-smoothstep(.016,.022,abs(x-.30));
    if(kit.w==2.)binding*=smoothstep(.003,.006,abs(x-.30));
    float dyeCord=smoothstep(.014,.065,base.r-base.g);
    base=mix(base,dyed,.81*sleeve+.55*dyeCord*(1.-sleeve));
    base=mix(base,ivory,sleeve*.72*binding);
    vec2 stamp=vec2(p.x,y-1.37)/(p.z>0. ? .064 : .083);
    return mix(base,ivory,.74*monStamp(stamp,kit.w)*smoothstep(.077,.104,abs(p.z)));
  }
  if(sheetId==9.){
    float belt=smoothstep(1.054,1.069,y);
    float cord=smoothstep(.99,1.023,y)*smoothstep(.008,.045,base.r-base.g);
    return mix(base,dyed,.83*max(belt,cord));
  }
  return base;
}
`
export function dressInfantry(mat,slot,kit){
  const previous=mat.onBeforeCompile,cache=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>cache+'-field-livery'
  mat.onBeforeCompile=(shader,renderer)=>{
    previous.call(mat,shader,renderer)
    shader.uniforms.houseMarks={value:houseMarks()}
    shader.uniforms.garment={value:slot}
    shader.uniforms.liveryKit={value:kit}
    shader.vertexShader='varying vec3 restPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n restPoint=position;')
    shader.fragmentShader=liveryShader+'\nvarying vec3 restPoint;uniform vec4 liveryKit;uniform float garment;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=livery(diffuseColor.rgb,restPoint,garment,liveryKit);')
  }
}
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

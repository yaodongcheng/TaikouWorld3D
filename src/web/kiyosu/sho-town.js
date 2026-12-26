// Standalone walk through the low town in the supplied sho_town_a export.
import {GLTFLoader} from 'loaders/GLTFLoader.js'
import {DRACOLoader} from 'loaders/DRACOLoader.js'
const datum=110.4
const stops=[
 [756.65,441.3,-1.38,'鱼铺'],[787.5,458.6,1.77,'米铺'],
 [835,455,-1.34,'开放町屋'],[741.5,436,.02,'长街']
]
const plan=assets.district
const anchors=plan.filter(([k])=>k.includes('machiya_house')).flatMap(([,items])=>items)
function grade(x,z){
 let h=0,sum=0
 for(const [,u,y,v] of anchors){
  const d=(x-u)**2+(z-v)**2
  if(d>2500)continue
  const w=1/(1+d*d*.0005)
  h+=(y-datum)*w;sum+=w
 }
 return h/(sum+.008)
}
async function readDistrict(){
 const block=$('district')
 const bytes=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),v=>v.charCodeAt(0))
 const buffer=bytes(block.textContent).buffer
 block.remove()
 const path=file=>URL.createObjectURL(new Blob([bytes(assets[file])]))
 const js=path('draco_wasm_wrapper.js'),wasm=path('draco_decoder.wasm')
 const decoder=new DRACOLoader().setDecoderPath({js,wasm}).setWorkerLimit(2)
 try{
  const loader=new GLTFLoader().setDRACOLoader(decoder)
  const gltf=await loader.parseAsync(buffer,'')
  if(gltf.scene.children.length!==plan.length)throw Error('町屋原型数量不一致')
  return gltf.scene.children
 }finally{
  decoder.dispose();URL.revokeObjectURL(js);URL.revokeObjectURL(wasm)
 }
}
$('loading').textContent='织丰町　·　正在装配商街'
const prototypes=await readDistrict()
const groupList=[],mirror=new T.Matrix4().makeScale(-1,1,1)
const merchantSites=[]
function assemble(object,index){
 const [name,placements]=plan[index]
 const house=name.includes('machiya_house')
 const bounds=new T.Box3().setFromObject(object)
 const dims=bounds.getSize(new V()),center=bounds.getCenter(new V())
 const span=Math.max(dims.x,dims.z)
 const reach=house?135:span>10?95:span>4?60:span>1.4?38:22
 const parts=[]
 object.traverse(o=>{
  if(!o.isMesh)return
  // Missing PBR slots in the GLB occur mostly on rice bales, market stalls and crates.
  let mat=o.material
  if(!mat.map){
   mat=mats.wood.clone()
   mat.color.set(/rice|basket|rope|sack|fibre/.test(name)?0xe8c28a:0xa67c55)
   mat.onBeforeCompile=mats.wood.onBeforeCompile
   mat.side=T.DoubleSide
  }else{
   mat.map.anisotropy=4;mat.map.repeat.y=-1;mat.map.offset.y=1
   mat.roughness=.89
  }
  parts.push([o.geometry,mat])
 })
 const sets=[[],[]]
 for(const [label,x,y,z,qx,qy,qz,qw,sx,sy,sz] of placements){
  const q=new T.Quaternion(qx,qy,qz,qw)
  const matrix=new T.Matrix4().compose(new V(x,y-datum,z),q,new V(sx,sy,sz))
  const mid=center.clone().applyMatrix4(matrix)
  const mirrored=+(matrix.determinant()<0)
  if(house){
   const kind=label.includes('_fish')?'鱼铺':label.includes('_rice')?'米铺':label.includes('_open')?'开放町屋':'町屋'
   const front=new V(0,0,-8).applyMatrix4(matrix)
   merchantSites.push({x:front.x,z:front.z,kind})
   origin(x,z,Math.atan2(matrix.elements[8],matrix.elements[10]))
   wall(0,.3,11.5*Math.abs(sx),12.6*Math.abs(sz))
   shade(0,0,22,23)
  }else if(!/rope|pavement|carpet|hang|bridge|ruins|retaining/.test(name)&&span>.32&&span<36){
   const base=grade(mid.x,mid.z)
   if(mid.y+dims.y*Math.abs(sy)*.5>base+.29&&mid.y-dims.y*Math.abs(sy)*.5<base+1.7){
    origin(mid.x,mid.z,Math.atan2(matrix.elements[8],matrix.elements[10]))
    wall(0,0,dims.x*Math.abs(sx)*.91,dims.z*Math.abs(sz)*.91)
   }
  }
  if(mirrored)matrix.premultiply(mirror)
  sets[mirrored].push({x:mid.x,z:mid.z,matrix})
 }
 for(const [side,items] of sets.entries()){
  if(!items.length)continue
  const draws=parts.map(([geometry,material])=>{
   const mesh=new T.InstancedMesh(geometry,material,items.length)
   if(side)mesh.scale.x=-1
   mesh.receiveShadow=true;mesh.castShadow=true;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(mesh)
   return mesh
  })
  groupList.push({items,draws,reach,span})
 }
}
prototypes.forEach(assemble)
origin()
const streetView=new T.Frustum(),viewProjection=new T.Matrix4(),sphere=new T.Sphere()
function updateDistrict(x,z){
 camera.updateMatrixWorld()
 streetView.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 for(const {items,draws,reach,span} of groupList){
  let count=0,shadows=false
  for(const item of items){
   const d=(item.x-x)**2+(item.z-z)**2
   if(d>reach*reach)continue
   sphere.center.set(item.x,span*.21,item.z)
   sphere.radius=span*.88+1
   if(d>225&&!streetView.intersectsSphere(sphere))continue
   if(d<900)shadows=true
   for(const mesh of draws)mesh.setMatrixAt(count,item.matrix)
   count++
  }
  for(const mesh of draws){
   mesh.visible=count>0;mesh.count=count;mesh.castShadow=shadows
   if(count)mesh.instanceMatrix.needsUpdate=true
  }
 }
}
// No terrain surface is embedded in the GLB. Interpolate the ground under original thresholds.
const floorGeo=new T.PlaneGeometry(470,370,235,185)
floorGeo.rotateX(-PI/2);floorGeo.translate(830,0,-460)
const vertices=floorGeo.attributes.position
for(let i=0;i<vertices.count;i++)vertices.setY(i,grade(vertices.getX(i),vertices.getZ(i)))
floorGeo.computeVertexNormals()
const road=mats.soil.clone()
road.map.repeat.set(88,70);road.normalMap.repeat.copy(road.map.repeat)
road.color.setRGB(1.52,1.35,1.17)
road.onBeforeCompile=s=>{
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
  vec3 fine=texture2D(map,vMapUv).rgb;
  vec3 broad=texture2D(map,vMapUv*.182).rgb;
  diffuseColor.rgb*=fine*(.74+broad*1.1);`)
}
const soil=new T.Mesh(floorGeo,road)
soil.receiveShadow=true;scene.add(soil)
flush()
scene.fog=new T.FogExp2(0xdedac8,.0145)
const sensor=new Map()
function cells(x,z){return Math.floor(x/6)*1000+Math.floor(z/6)}
for(const b of walls){
 const r=b.w+b.d+1
 for(let u=b.x-r;u<=b.x+r+6;u+=6)for(let v=b.z-r;v<=b.z+r+6;v+=6){
  const k=cells(u,v)
  if(!sensor.has(k))sensor.set(k,[])
  sensor.get(k).push(b)
 }
}
function hit(x,z,r){
 for(const b of sensor.get(cells(x,z))||[]){
  const dx=x-b.x,dz=z-b.z
  if(Math.abs(dx*b.c-dz*b.s)<b.w+r&&Math.abs(dx*b.s+dz*b.c)<b.d+r)return true
 }
 return false
}
const valid=(x,z)=>x>691&&x<985&&z< -354&&z> -562&&!hit(x,z,.32)
const walkScene={
 id:'sho-town-a',height:grade,start:stops[['#fish','#rice','#open','#street'].indexOf(location.hash)]||stops[0],
 shortcut(code){
  if(!/^Digit[1-4]$/.test(code))return false
  startAt(...stops[+code.at(-1)-1]);$('caption').hidden=true;return true
 },
 update(now,x,z){
  sun.position.set(x-33,30,z-21);sun.target.position.set(x,0,z)
  updateDistrict(x,z)
 }
}
function nearby(){
 let best=Infinity,site
 for(const p of merchantSites){
  const d=(p.x-x)**2+(p.z-z)**2
  if(d<best){site=p;best=d}
 }
 const place=best<90?site.kind+'前':x<803?'西市':x<866?'中街':'东市'
 if($('where').textContent!==place)$('where').textContent=place
 const show=best<31&&site.kind!=='町屋'
 $('talk').hidden=!show
 if(show&&$('target').textContent!==site.kind)$('target').textContent=site.kind
 action=()=>tip(show?({米铺:'米俵堆在檐下，留出一条卸货的通道。',鱼铺:'鱼铺的货摊沿街摆开。',开放町屋:'掀起板门，店面便与街道连成一片。'})[site.kind]:'按 1、2、3、4 前往鱼铺、米铺、开放町屋或长街。')
 return false
}

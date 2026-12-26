// Weather parameters are independent of combat, random rolls and camera controls.
// Colors here are linear radiance. Directions use the demo's Y-up model frame.
const dayParts=[
 {sun:[-.61,.28,-.92],beam:0xffd3ab,power:4.85,top:[.115,.29,.56],low:[1.04,.65,.49],halo:[1,.68,.49],ambient:0xc3e0ff,bounce:0x998a80,exposure:.92},
 {sun:[.42,.91,-.36],beam:0xfff5df,power:4.52,top:[.037,.182,.49],low:[.72,.84,.99],halo:[1,.93,.79],ambient:0xc6e1ff,bounce:0xb29a7f,exposure:.85},
 {sun:[-.031,.209,-1],beam:0xffc083,power:6.2,top:[.075,.151,.262],low:[1.02,.621,.332],halo:[1,.61,.327],ambient:0xc1d7ff,bounce:0xa57655,exposure:.89},
 {sun:[.13,.33,-1],beam:0x94bcff,power:.63,top:[.002,.005,.026],low:[.032,.064,.142],halo:[.071,.123,.22],ambient:0x749be8,bounce:0x443753,exposure:.89}
]
const weatherTypes=[
 {cloud:.82,light:.16,haze:.0135,fall:0,tint:[.39,.48,.59]},
 {cloud:0,light:1,haze:.0071,fall:0,tint:[.51,.72,.96]},
 {cloud:.985,light:.065,haze:.0158,fall:17600,tint:[.16,.237,.32]},
 {cloud:.69,light:.28,haze:.0146,fall:11400,tint:[.63,.755,.865]}
]
const weatherNames=['阴','晴','雨','雪'],timeNames=['早晨','中午','傍晚','午夜']
let weatherIndex=1,clockIndex=2,weatherExposure=.89,trackCount=0
// One draw per layer with stable world-space seeds. No simulation or geometry reallocation on switches.
function precipitation(){
 const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
 g.index=quad.index;g.attributes=quad.attributes
 let state=174885
 const data=Float32Array.from({length:17600*4},()=>((state=(1664525*state+1013904223)>>>0)/4294967296))
 g.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{season,...climate,snow:flurry},
  vertexShader:`attribute vec4 seed;uniform float season,snow,night;
  varying vec2 spot;varying float strength;
  void main(){
   float k=seed.w,t=season;
   vec3 span=vec3(38.,21.,38.);
   vec3 drift=mix(vec3(3.2,-22.-k*6.,.58),vec3(1.4+.67*k,-1.45-k*.99,.43),snow);
   vec3 center=seed.xyz*span+drift*t;
   center.xz+=snow*vec2(sin(t*1.93+seed.z*78.),cos(t*1.26+k*98.))*.46;
   vec3 delta=mod(center-cameraPosition+span*.5,span)-.5*span;
   vec3 pos=cameraPosition+delta;
   vec4 v=viewMatrix*vec4(pos,1.);
   vec2 tilt=normalize((viewMatrix*vec4(drift,0.)).xy+vec2(.0001));
   float z=max(0.,-v.z);
   vec2 size=mix(vec2(.008+.006*k,.24+.18*k),vec2(.03+.059*k),snow);
   size.x+=z*.00064;
   size*=mix(clamp(z*.24,.37,1.),1.,snow);
   v.xy+=tilt*position.y*size.y+vec2(tilt.y,-tilt.x)*position.x*size.x;
   strength=(1.-smoothstep(13.,19.,length(delta.xz)))*(1.-smoothstep(8.,10.5,abs(delta.y)))*smoothstep(.65,2.4,z);
   strength*=smoothstep(-.24,.23,pos.y)*mix(.215,.83,snow)*(.44+.55*k);
   spot=uv*2.-1.;
   gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`varying vec2 spot;varying float strength;uniform float snow,night;
   void main(){
    float opacity=strength*(1.-smoothstep(.065,1.,dot(spot,spot)));
    vec3 color=mix(vec3(.6,.77,.94),vec3(1.17,1.21,1.26),snow);
    gl_FragColor=vec4(color*(1.-.67*night),opacity);
   }`
 })
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh)
 return mesh
}
const flurry={value:0}
const flakes=precipitation()
const coatedMaterials=new Set()
function coatMaterial(m){
 if(coatedMaterials.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial))return
 coatedMaterials.add(m)
 const hold=m===tile||m===boughMat?.19:m===wall||m===rockMat?.09:m===iron||m===brass?-.08:.0
 const base=m.onBeforeCompile,cache=m.customProgramCacheKey()
 m.onBeforeCompile=s=>{
  base.call(m,s)
  Object.assign(s.uniforms,{layerSnow:climate.snow,layerWet:climate.rain,seconds:season})
  const vary='varying vec3 coatLocal;varying vec2 coatAngle;\n'
  s.vertexShader=vary+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   coatLocal=position;
   #ifdef USE_INSTANCING
    coatLocal=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
   vec3 coatN=normalize(transformedNormal);
   coatAngle=vec2(dot(coatN,viewMatrix[1].xyz),abs(dot(coatN,normalize(mvPosition.xyz))));
  `)
  s.fragmentShader=vary+coatingGLSL+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 film=coating(coatLocal,coatAngle.x,${hold.toFixed(2)});
   diffuseColor.rgb=mix(diffuseColor.rgb*(1.-film.y*.39),vec3(.77,.855,.94),film.x);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(mix(roughnessFactor,.185,min(1.,film.y)),.96,film.x);
  `).replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor*=1.-film.x;
  `).replace('#include <opaque_fragment>',`
   float fresWet=pow(clamp(1.-coatAngle.y,0.,1.),3.);
   outgoingLight+=film.y*vec3(.34,.49,.65)*(.14*fresWet+.12*film.z+.027*max(0.,coatAngle.x))*min(1.,.12+length(outgoingLight)*3.);
   #include <opaque_fragment>
  `)
 }
 m.customProgramCacheKey=()=>cache+'coat'+hold
}
scene.traverse(o=>{
 if(!o.isMesh||o===terrainMesh||o===boulder)return
 for(const m of [].concat(o.material))coatMaterial(m)
})
const colorOf=values=>new T.Color().fromArray(values)
function chooseSky(w,k){
 const skyType=weatherTypes[w],day=dayParts[k],c=climate
 const cloud=skyType.cloud,dark=k===3,fade=dark?.103:1
 weatherIndex=w;clockIndex=k
 c.night.value=+dark;flurry.value=+(w===3);c.rain.value=+(w===2)
 if(groundMode==='preset')presetCover();c.cloud.value=cloud
 const grey=colorOf(skyType.tint).multiplyScalar(fade)
 if(k===0)grey.multiply(colorOf([1.08,.96,1.14]))
 if(k===2)grey.multiply(colorOf([1.27,.79,.63]))
 c.zenith.value.fromArray(day.top).lerp(grey.clone().multiplyScalar(.37),cloud*.81)
 c.horizon.value.fromArray(day.low).lerp(grey,cloud*.87)
 c.glow.value.fromArray(day.halo).multiplyScalar(1.-.8*cloud)
 keyDirection.fromArray(day.sun).normalize()
 sun.position.copy(sunFocus).addScaledVector(keyDirection,110)
 sun.color.setHex(day.beam);sun.intensity=day.power*skyType.light
 dome.color.setHex(day.ambient);dome.groundColor.setHex(day.bounce)
 dome.intensity=(.57+cloud*.87)*(dark?.24:1)*(w===2?.68:1)
 c.key.value.copy(sun.color).multiplyScalar(sun.intensity*.5)
 c.fill.value.setRGB(1,1,1).lerp(colorOf([.83,1.02,1.24]),cloud)
 if(dark)c.fill.value.multiply(colorOf([.155,.295,.51]))
 if(w===2)c.fill.value.multiplyScalar(dark?.92:.69)
 atmosphere.copy(c.horizon.value).multiplyScalar(.53)
 c.fogNear.value.copy(atmosphere).multiplyScalar(.79)
 c.fogFar.value.copy(c.zenith.value).lerp(c.horizon.value,.36).multiplyScalar(.8)
 c.fogRate.value=skyType.haze*1.29
 c.mistDensity.value=skyType.haze*1.26
 scene.fog.color.copy(atmosphere);scene.fog.density=skyType.haze*.86
 c.shafts.value=dark?0:skyType.light
 weatherExposure=day.exposure*(w===3?.84:1)
 flakes.visible=skyType.fall>0;flakes.geometry.instanceCount=skyType.fall
 flameWindow.color.setRGB(...(dark?[3.4,1.21,.28]:k===1?[.61,.29,.12]:[2.9,1.07,.16]))
 for(const b of document.querySelectorAll('#climate button')){
  const on=b.dataset.key==='Weather'+w||b.dataset.key==='Clock'+k
  b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on)
 }
 relight()
}
function weatherAction(key){
 if(key==='KeyG')chooseSky((weatherIndex+1)%4,clockIndex)
 else if(key==='KeyT')chooseSky(weatherIndex,(clockIndex+1)%4)
 else if(/^Weather[0-3]$/.test(key))chooseSky(+key.at(-1),clockIndex)
 else if(/^Clock[0-3]$/.test(key))chooseSky(weatherIndex,+key.at(-1))
 else return false
 return true
}
for(const [id,labels] of [['Weather',weatherNames],['Clock',timeNames]]){
 for(const [i,label] of labels.entries()){
  const b=document.createElement('button');b.dataset.key=id+i;b.textContent=label;$(id).appendChild(b)
 }
}
let groundMode='preset',lastCoverTime=0
function setCover(waterCm,snowCm){
 const w=clamp(waterCm,0,20),s=clamp(snowCm,0,60)
 waterLevel.value=w*.01;snowLevel.value=s*.01

 if(!s&&(trackCount||grooveCount))clearTracks()
 $('waterDepth').value=w;$('snowDepth').value=s
 $('waterValue').textContent=w.toFixed(1)+' cm';$('snowValue').textContent=s.toFixed(1)+' cm'
 $('accumulate').classList.toggle('on',groundMode==='grow')
 $('accumulate').setAttribute('aria-pressed',String(groundMode==='grow'))
 $('restore').classList.toggle('on',groundMode==='preset')
 $('levelState').textContent={grow:'累积中',preset:'随天气',manual:'已锁定'}[groundMode]
}
function presetCover(){
 groundMode='preset'
 setCover([3,4,8.4,0][weatherIndex],weatherIndex===3?14:0)
}
function updateCover(){
 climate.snow.value=Math.max(.32*flurry.value,smooth(0,14,snowLevel.value*100))
 const dt=time-lastCoverTime
 lastCoverTime=time
 if(!dt||groundMode!=='grow')return
 if(weatherIndex===2||weatherIndex===3){
  const w=waterLevel.value*100,s=snowLevel.value*100
  if(weatherIndex===2&&w<20)setCover(w+.48*dt,s)
  if(weatherIndex===3&&s<60)setCover(w,s+1.25*dt)
 }
}
for(const input of [$('waterDepth'),$('snowDepth')]){
 input.oninput=()=>{
  groundMode='manual'
  setCover(+$('waterDepth').value,+$('snowDepth').value)
 }
 input.onchange=()=>input.blur()
}
$('accumulate').onclick=()=>{
 groundMode=groundMode==='grow'?'manual':'grow'
 setCover(waterLevel.value*100,snowLevel.value*100)
 $('accumulate').blur()
}
$('restore').onclick=()=>{presetCover();$('restore').blur()}
const skyArgs=new URLSearchParams(location.search)
const pick=(list,id,otherwise)=>list.includes(skyArgs.get(id))?list.indexOf(skyArgs.get(id)):otherwise
chooseSky(pick(weatherNames,'weather',1),pick(timeNames,'clock',2))

if(skyArgs.has('snow')&&Number.isFinite(+skyArgs.get('snow'))){
 groundMode='manual';setCover(waterLevel.value*100,+skyArgs.get('snow'))
}

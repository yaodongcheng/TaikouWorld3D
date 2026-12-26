const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h)), tau=2*pi
const wave=x=>x*x*(3-2*x), smooth=(a,b,x)=>wave(clamp((x-a)/(b-a)))
const rand=createRandom(4598).next,between=(a,b)=>a+rand()*(b-a)
const up=new V(0,1,0),xyz=(x=0,y=0,z=0)=>new V(x,y,z)
const sun=new T.DirectionalLight(0xffc083,6.2)
keyDirection.set(-.031,.209,-1).normalize()
const sunFocus=xyz(-2,1,-9)
sun.target.position.copy(sunFocus)
sun.position.copy(sunFocus).addScaledVector(keyDirection,110)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-31,right:31,top:19,bottom:-19,near:1,far:195})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.00009;sun.shadow.normalBias=.022
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
const dome=new T.HemisphereLight(0xc1d7ff,0xa57655,.58)
scene.add(sun,sun.target,dome)
atmosphere.setRGB(.53,.352,.234)
scene.fog=new T.FogExp2(atmosphere,.0073)
const cloudNoise=new T.DataTexture(Uint8Array.from({length:256*256},()=>rand()*256),256,256,T.RedFormat)
cloudNoise.magFilter=cloudNoise.minFilter=T.LinearFilter
cloudNoise.wrapS=cloudNoise.wrapT=T.RepeatWrapping;cloudNoise.needsUpdate=true
const sky=new T.Mesh(new T.SphereGeometry(405,60,32),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{...climate,sunVec:{value:keyDirection},season,grain:{value:cloudNoise}},
 vertexShader:`varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 ray;uniform float season;
 uniform vec3 sunVec,horizon,zenith,glow;uniform float cloud,night;uniform sampler2D grain;
 float noiseAt(vec2 p){
   vec2 q=fract(p);q=q*q*(3.-2.*q);
   return texture2D(grain,(floor(p)+q+.5)/256.).r;
 }
 float clouds(vec2 p){
  float v=0.,w=.54;
  for(int i=0;i<8;i++){
   v+=w*noiseAt(p); p=mat2(1.73,1.34,-1.34,1.73)*p+vec2(17.1,21.3);w*=.48;
  }return v;
 }
 void main(){
  vec3 d=normalize(ray);
  float y=max(0.,d.y),s=distance(d,sunVec),m=clamp(dot(sunVec,d),0.,1.);
  vec3 col=mix(horizon,zenith,smoothstep(-.08,.59,y));
  col+=glow*(1.-cloud)*exp(-s*4.)*(1.66-night);
  vec2 uv=d.xz*1.84/(y+.095)+vec2(-season*(.013+.022*cloud),14.8);
  float mass=clouds(uv)+.065*(noiseAt(uv*24.)-.5);
  float roll=clouds(uv+sunVec.xz*.157);
  float alpha=smoothstep(.455-.26*cloud,.622-.28*cloud,mass)*smoothstep(.006,.15,y);
  alpha*=1.-.92*exp(-s*6.)*(1.-cloud);
  vec3 shade=mix(zenith*.72,horizon*.53,.34);
  vec3 lit=horizon*(1.04-.29*cloud)+glow*.19;
  vec3 puff=mix(shade,lit,clamp(.31+(mass-roll)*3.15,0.,1.));
  puff+=glow*pow(m,8.)*(.27+1.58*(1.-smoothstep(.4,.66,mass)))*(1.-cloud);
  if(night>.5){
   vec2 cell=d.xz/(.55+y)*580.;
   float stars=step(.993,texture2D(grain,(floor(cell)+.5)/256.).r)*(1.-smoothstep(.07,.37,length(fract(cell)-.5)));
   col+=stars*vec3(.48,.65,.95)*smoothstep(.03,.24,y)*(1.-cloud);
  }
  col=mix(col,puff,alpha);
  col+=glow*pow(1.-cloud,2.)*(.052/(.037+s*s*15.)+1.17*exp(-s*12.));
  float radius=mix(.031,.024,night);
  col+=mix(glow*vec3(8.,9.,11.),vec3(.78,1.15,1.75),night)*(1.-smoothstep(radius,radius+.002,s))*pow(1.-cloud,4.);
  gl_FragColor=vec4(col,1.);
 }`
}))
scene.add(sky)
// Bake only the illumination. Visible clouds keep moving.
const pm=new T.PMREMGenerator(renderer)
const skyScene=new T.Scene()
skyScene.add(new T.Mesh(sky.geometry,sky.material))
let envTarget
function relight(){
 const old=envTarget
 envTarget=pm.fromScene(skyScene,.035,.1,460)
 scene.environment=envTarget.texture
 old?.dispose()
}
const fields=Array.from({length:256*256},rand)
function hill(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=wave(x-i),v=wave(z-j)
 const at=(a,b)=>fields[((j+b)&255)*256+((i+a)&255)]
 return (1-v)*(at(0,0)*(1-u)+at(1,0)*u)+v*(at(0,1)*(1-u)+at(1,1)*u)
}
function height(x,z){
 const r=Math.hypot(x,z), rise=smooth(40,158,r), apron=smooth(9,40,r)
 const ridge=.35+.65*Math.abs(Math.sin(x*.029+z*.013+hill(x*.028,z*.027)*2.7))
 const n=hill(x*.018,z*.018)*.53+hill(x*.045,z*.045)*.26+hill(x*.102,z*.102)*.14+hill(x*.212,z*.212)*.07
 const shoulder=smooth(17,42,Math.abs(x+7))*.9
 const road=1-smooth(28,53,Math.abs(x+7))
 const cliff=smooth(47,70,-z)*Math.exp(-((x+17)**2)/680)*13
 const lift=rise*(14+51*n)*(.27+.73*ridge)*(1-.88*road)+cliff
 return lift+apron*(shoulder*4.7+1.48)*n+(.035+.145*apron)*(hill(x*1.08,z*1.08)-.5)+.035*(hill(x*5,z*5)-.5)
}
function land(){
 const n=446,g=new T.PlaneGeometry(2,2,n,n).rotateX(-pi/2),p=g.attributes.position,c=[],hold=[]
 const expand=t=>Math.sign(t)*(22*Math.abs(t)+214*Math.pow(Math.abs(t),4))
 for(let i=0;i<p.count;i++){
  const x=expand(p.getX(i)),z=expand(p.getZ(i)),y=height(x,z)
  p.setXYZ(i,x,y,z);hold.push(...coverProfile(x,z))
  const col=new T.Color(0x6d735a).lerp(new T.Color(0x343b41),smooth(4,20,y))
  col.multiplyScalar(.63+.84*hill(x*.11,z*.11));c.push(col.r,col.g,col.b)
 }
 g.setAttribute('retention',new T.Float32BufferAttribute(hold,2))
 g.computeVertexNormals();g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 const m=groundMaterial(),old=m.onBeforeCompile
 m.vertexColors=true
 m.onBeforeCompile=s=>{
  old(s)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   float distanceMix=smoothstep(24.,79.,length(wp.xz));
   diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*(.48+texture2D(dryMap,uvD*.22).r*2.9),distanceMix);
   water*=1.-distanceMix;
   float slope=clamp(dot(normalize(vNormal),viewMatrix[1].xyz),0.,1.);
   float tread=0.;
   if(snow>0.){
    vec2 st=(p+vec2(32.,48.))/64.;
    if(all(greaterThan(st,vec2(0)))&&all(lessThan(st,vec2(1))))tread=texture2D(tracks,st).r;
   }
   float thickness=layer.y-layer.x;
   float powder=smoothstep(.0,.023,layer.y)*smoothstep(.41,.91,slope)*smoothstep(.0,.036,thickness+.14*(n-.6)+.08*(arm.a-.5)-.05*trench-.048*tread);
   water*=1.-powder;
   vec3 ice=mix(vec3(.43,.56,.69),vec3(.91,.945,.97),clamp(.47*n+.52*arm.a+.2-.51*tread,0.,1.));
   diffuseColor.rgb=mix(diffuseColor.rgb,ice*(1.-.43*tread),powder);`)
 }
 const floor=new T.Mesh(g,depthColor(m));floor.receiveShadow=true;scene.add(floor);terrainMesh=floor
}
land()
function depthColor(m){
 const original=m.onBeforeCompile
 m.onBeforeCompile=s=>{
  original.call(m,s)
  Object.assign(s.uniforms,climate)
  s.fragmentShader='uniform vec3 fogNear,fogFar;uniform float fogRate;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
    float distHaze=max(0.,vFogDepth-11.);
    float fade=.88*(1.-exp(-distHaze*fogRate));
    vec3 colorHaze=mix(fogNear,fogFar,smoothstep(52.,148.,distHaze));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,colorHaze,fade);`)
 }
 m.customProgramCacheKey=()=>original.toString()+'valley'
 return m
}
const rockMat=finishMaterial('rock_wall_03',{roughness:1,color:0x766f64,envMapIntensity:.3})
const o=new T.Object3D()
function instances(geo,mat,items,shadows=true,parent=scene){
 const mesh=new T.InstancedMesh(geo,mat,items.length)
 for(const [i,[matrix,c]] of items.entries()){
  mesh.setMatrixAt(i,matrix);if(c)mesh.setColorAt(i,c)
 }
 mesh.castShadow=shadows;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
function put(list,p,scale,rot,c){
 o.position.copy(p);o.scale.copy(scale);o.rotation.set(...rot);o.updateMatrix()
 list.push([o.matrix.clone(),c])
}
function pineBoughs(){
 const points=[],tints=[]
 function tri(a,b,c,s){
  points.push(...a,...b,...c)
  for(const k of [.42,.93,1.17])tints.push(s*k*.075,s*k*.114,s*k*.076)
 }
 for(let i=0;i<66;i++){
  const a=i*2.4,h=.23+.765*i/66,k=(1.13-h)*between(.13,.34)
  const d=xyz(Math.cos(a),0,Math.sin(a)),r=xyz(-d.z,0,d.x)
  for(let j=0;j<4;j++){
   const u=k*j/4,b=d.clone().multiplyScalar(u).setY(h-u*.29)
   const p=b.clone().addScaledVector(d,k*.48).addScaledVector(up,-.02)
   const v=between(.55,1.24)
   for(const side of [-1,1]){
    const z=p.clone().addScaledVector(r,k*.44*side).addScaledVector(up,between(-.03,.065))
    tri(b.toArray(),z.toArray(),p.toArray(),v)
   }
   tri(b.toArray(),p.toArray(),p.clone().addScaledVector(up,k*.42).toArray(),v)
  }
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 geom.computeVertexNormals()
 return geom
}
const boughMat=depthColor(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
function wilderness(){
 const rocks=[],fir=[],needle=[],grass=[]
 for(let i=0;i<4300;i++){
  const x=between(-155,155),z=between(-165,69),y=height(x,z)
  if(y<1.8||Math.abs(z+45)<5)continue
  if(i%4===0){
   const r=between(.47,1.91)
   put(rocks,xyz(x,y-.41*r,z),xyz(r,between(.72,1.9)*r,.79*r),[rand(),rand(),rand()],new T.Color(0xbba79b))
  }else{
   const h=between(1.4,5.8)
   put(fir,xyz(x,y+h*.08,z),xyz(h*.027,h*1.38,h*.027),[0,rand(),0])
   put(needle,xyz(x,y-.31,z),xyz(h,h,h),[between(-.07,.07),rand()*tau,.04],new T.Color().setScalar(between(.36,1)))
  }
 }
 for(let i=0;i<2900;i++){
  const x=between(-20,22),z=between(-28,16)
  if(hill(x*.43,z*.43)<.45&&rand()<.8)continue
  const r=between(.014,.115)
  put(rocks,xyz(x,height(x,z)-r*.18,z),xyz(r,r*.64,r*.88),[rand(),rand(),rand()],new T.Color(0xbab6a6).multiplyScalar(between(.46,1.36)))
 }
 for(let i=0;i<2300;i++){
  const x=between(-23,23),z=between(-30,15)
  if(hill(x*.44,z*.39)<.59||Math.abs(x)<2.85)continue
  const y=height(x,z),h=between(.076,.37)
  for(let j=0;j<12;j++){
   const u=x+between(-.26,.26),v=z+between(-.18,.18)
   grass.push(u-.012,y-.036,v,u+.012,y-.036,v+.016,u+between(-.19,.19),y+h*rand(),v+between(-.124,.124))
  }
 }
 instances(new T.IcosahedronGeometry(1,1),depthColor(rockMat),rocks)
 instances(new T.CylinderGeometry(.32,1,1,5),depthColor(new T.MeshLambertMaterial({color:0x31201a})),fir,false)
 instances(pineBoughs(),boughMat,needle,false)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(grass,3));g.computeVertexNormals()
 const meadow=new T.Mesh(g,new T.MeshLambertMaterial({color:0x988048,side:T.DoubleSide}))
 meadow.receiveShadow=true;scene.add(meadow)
}
wilderness()

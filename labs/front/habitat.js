const library=MATERIAL_BANK
const season={value:0}
await Promise.all(Object.values(library).map(async set=>{
 for(const key of ['color','armh','normal']){
  const img=new Image()
  img.src=set[key];await img.decode()
  const t=new T.Texture(img)
  t.wrapS=t.wrapT=T.RepeatWrapping
  if(key==='color')t.colorSpace=T.SRGBColorSpace
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  t.needsUpdate=true
  set[key]=t
 }
}))
function finishMaterial(set,options={}){
 const {color,normal,armh}=library[set]
 const m=new T.MeshStandardMaterial({map:color,normalMap:normal,roughnessMap:armh,metalnessMap:armh,metalness:1,roughness:1,...options})
 m.normalScale.setScalar(.78)
 return m
}
// Modified in the standard light pass, preserving PCF, environment and output space.
function groundMaterial(){
 const m=finishMaterial('brown_mud_03')
 m.onBeforeCompile=s=>{
  const soil=library.forest_ground_04
  Object.assign(s.uniforms,{dryMap:{value:soil.color},dryN:{value:soil.normal},dryARM:{value:soil.armh},ink})
  s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader=`varying vec3 wp;
   uniform sampler2D dryMap,dryN,dryARM;
   uniform float ink;
   float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
   float soilNoise(vec2 p){
    vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   `+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=wp.xz, uvM=vec2(p.x,-p.y)*.345;
    vec2 uvD=mat2(.78,-.625,.625,.78)*uvM*.681;
    float n=soilNoise(p*.23)*.56+soilNoise(p*.87)*.29+soilNoise(p*2.9)*.15;
    float lane=p.x+.32*sin(.47*p.y)+.036*p.y;
    float rut=abs(abs(mod(lane+3.25,6.5)-3.25)-.774);
    float trench=(1.-smoothstep(.028,.115,rut+.055*(n-.5)))*smoothstep(.12,.62,soilNoise(p*.41)+.14);
    vec4 mud=texture2D(roughnessMap,uvM), dry=texture2D(dryARM,uvD);
    float earth=smoothstep(.32,.68,n+.47*(dry.a-mud.a)+trench*.38);
    float water=smoothstep(.38,.48,n*.61+.44*(.46-mud.a)+.11*trench)*earth;
    vec3 dryC=texture2D(dryMap,uvD).rgb*mix(vec3(1.4,1.33,1.17),vec3(.61,.94,.51),smoothstep(.4,.82,soilNoise(p*.37)));
    vec3 wetC=texture2D(map,uvM).rgb;
    vec4 arm=mix(dry,mud,earth);
    diffuseColor.rgb=mix(dryC,wetC,earth)*arm.r*(1.04-.43*water-.28*trench)*(.81+.46*soilNoise(p*.59));
    if(ink>.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.32,.115),.58);
   `).replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix(clamp(arm.g,.45,.94),.125,water);
   `).replace('#include <metalnessmap_fragment>','float metalnessFactor=arm.b;')
   .replace('#include <normal_fragment_maps>',`
    vec3 dN=texture2D(dryN,uvD).xyz*2.-1.;
    dN.xy=mat2(.78,.625,-.625,.78)*dN.xy;
    vec3 bN=mix(dN,texture2D(normalMap,uvM).rgb*2.-1.,earth);
    float detail=1.-smoothstep(5.,23.,length(vViewPosition));
    bN.xy+=.22*detail*(texture2D(normalMap,uvM*3.64).rg*2.-1.);
    bN.x+=.26*trench*sign(lane-6.5*round(lane/6.5))*sign(.774-abs(lane-6.5*round(lane/6.5)));
    bN.xy*=mix(.64,1.17,detail)*(1.-.91*water);
    normal=normalize(tbn*bN);
   `).replace('#include <opaque_fragment>',`
    vec3 r=reflect(-normalize(vViewPosition),normal);
    float upness=dot(r,viewMatrix[1].xyz);
    float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    outgoingLight+=water*(.067+.61*grazing)*mix(vec3(.16,.14,.105),vec3(.69,.79,.91),smoothstep(.08,.47,upness))*(1.-ink);
    #include <opaque_fragment>`)
 }
 return m
}
function weatheredWood(){
 const m=finishMaterial('weathered_planks',{vertexColors:true,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec2 coord=vec2(position.x+position.z,position.y)*.53;
    if(abs(normal.y)>.6)coord=position.xz*.49;
    vMapUv=coord;vNormalMapUv=coord;vRoughnessMapUv=coord;vMetalnessMapUv=coord;`)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    diffuseColor.rgb*=mix(vec3(1.95,1.74,1.46),vColor.rgb*5.,.45);
    if(vColor.b>vColor.r||vColor.r<.06)diffuseColor.rgb=vColor.rgb*(.55+diffuseColor.r);
   `)
 }
 return m
}
const marks=new T.InstancedMesh(new T.CircleGeometry(1,10).rotateX(-pi/2),
 new T.MeshBasicMaterial({color:0x1e130d,transparent:true,opacity:.49,depthWrite:false}),180)
marks.frustumCulled=false
scene.add(marks)
let markIndex=0
function resetMarks(){markIndex=marks.count=season.value=dustList.length=0}
function markStep(p,yaw,horse){
 if(!stage)return
 const o=new T.Object3D()
 o.position.set(p.x,.009,p.z);o.rotation.y=yaw
 o.scale.set(horse?.087:.053,1,horse?.095:.134)
 o.updateMatrix()
 marks.setMatrixAt(markIndex++%180,o.matrix)
 marks.count=Math.min(markIndex,180)
 marks.instanceMatrix.needsUpdate=true
}
const dustList=[],flecks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({
 transparent:true,depthWrite:false,color:0xc09a67,opacity:.32}),128)
const falling=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial({color:0xd84510}),85)
scene.add(flecks,falling)
flecks.frustumCulled=falling.frustumCulled=false
const particle=new T.Object3D()
function kickDust(p,velocity){
 if(!stage||!quality)return
 for(let i=0;i<9;i++){
  const v=new V(Math.random()-.5,Math.random()*1.3,Math.random()-.5).addScaledVector(velocity,-.12)
  dustList.push({p:p.clone().setY(.04),v,age:0})
 }
}
function weatherStep(dt){
 season.value+=dt
 const t=season.value
 falling.visible=!stage&&quality>0
 if(falling.visible)for(let i=0;i<falling.count;i++){
  const y=8-((t*.76+i*2.745)%8)
  particle.position.set(7*Math.cos(i*7.65)+Math.sin(y+i)*.84,y,7*Math.sin(i*1.76)+.51*Math.cos(y*2+i))
  particle.rotation.set(t*.95+i,i*7,t*2+i)
  particle.scale.set(.053,.005,.035);particle.updateMatrix()
  falling.setMatrixAt(i,particle.matrix)
 }
 falling.instanceMatrix.needsUpdate=true
 let n=0
 for(let i=dustList.length-1;i>=0;i--){
  const f=dustList[i]
  f.p.addScaledVector(f.v,dt);f.v.y-=dt*3.56;f.age+=dt
  if(f.p.y<0||f.age>.58||!stage||n>=128){dustList.splice(i,1);continue}
  particle.position.copy(f.p);particle.scale.setScalar(.021*(1-f.age))
  particle.updateMatrix();flecks.setMatrixAt(n++,particle.matrix)
 }
 flecks.count=n;flecks.instanceMatrix.needsUpdate=true
}
function grove(){
 const log=new T.CylinderGeometry(.49,1,1,9)
 const parts=[],fronds=[],mat=finishMaterial('bark_brown_01',{color:0x98785d})
 const o=new T.Object3D()
 function branch(a,b,r){
  o.position.lerpVectors(a,b,.5)
  o.scale.set(r,a.distanceTo(b)*1.055,r)
  o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  o.updateMatrix();parts.push(o.matrix.clone())
 }
 const palette=[0x932004,0xcb3910,0xe45d15,0xf08d1e,0x99320e]
 for(let k=0;k<22;k++){
  const angle=(k+.25)*pi/11,h=between(4.8,9.4),r=between(9.3,12.4)/Math.max(Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle)))
  const root=new V(Math.cos(angle)*r,0,Math.sin(angle)*r)
  if(Math.abs(root.x)<6&&Math.abs(root.z)<12)continue
  const elbow=root.clone().add(new V(between(-.67,.67),h*.31,between(-.62,.62)))
  branch(root,elbow,h*.059)
  for(let j=0;j<8;j++){
   const u=j*2.4+angle,v=forward(u)
   const fork=elbow.clone().addScaledVector(v,between(.6,1.6));fork.y=h*between(.46,.82)
   const crotch=elbow.clone().lerp(fork,.52).add(new V(between(-.38,.38),between(.12,.49),between(-.34,.34)))
   branch(elbow,crotch,h*.025)
   branch(crotch,fork,h*.016)
   for(let n=-1;n<2;n++){
    const dst=fork.clone().addScaledVector(forward(u+n*.85),between(.81,2.1))
    dst.y+=between(.3,1.67)
    branch(fork,dst,h*.012)
    for(let f=0;f<3;f++){
     const shoot=dst.clone().addScaledVector(forward(u+f*2),.98)
     shoot.y+=between(.12,.54)
     branch(dst,shoot,.041)
    }
    const tint=new T.Color(palette[(j+k)%5])
    for(let l=0;l<116;l++){
     const a=rand()*pi*2,b=Math.sqrt(rand())
     o.position.copy(dst).add(new V(Math.cos(a)*b*1.54,.52*(1-b)+between(-.27,.27),Math.sin(a)*b*1.4))
     o.rotation.set(between(-.97,.97),a,between(-1.2,1.2),'YXZ')
     o.scale.setScalar(between(.088,.197))
     o.updateMatrix()
     fronds.push([o.matrix.clone(),tint.clone().multiplyScalar(between(.44,1.33))])
    }
   }
  }
 }
 const stems=new T.InstancedMesh(log,mat,parts.length)
 parts.forEach((m,i)=>stems.setMatrixAt(i,m))
 stems.castShadow=stems.receiveShadow=true
 scene.add(stems)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.82,-.91,.12,0,-.32,0,.15,0,.21,1,.33,0,.16,.94,.12,0],3))
 g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);g.computeVertexNormals()
 const leaf=new T.MeshLambertMaterial({side:T.DoubleSide})
 leaf.onBeforeCompile=s=>{
  s.uniforms.season=season
  s.vertexShader='uniform float season;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x+=.33*sin(1.9*season+instanceMatrix[3].x*1.3+instanceMatrix[3].z)*(.85+position.z);`)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*(gl_FrontFacing?.16:.49);
    #include <opaque_fragment>`)
 }
 const tree=new T.InstancedMesh(g,leaf,fronds.length)
 fronds.forEach(([m,c],i)=>{tree.setMatrixAt(i,m);tree.setColorAt(i,c)})
 tree.receiveShadow=tree.castShadow=true;scene.add(tree)
}

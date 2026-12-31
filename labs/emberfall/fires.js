// Shared soft particles. Wind and the strike plume evolve on the simulation clock.
const count=720,smokeGeo=new T.InstancedBufferGeometry()
const baseQuad=new T.PlaneGeometry(2,2)
smokeGeo.index=baseQuad.index;smokeGeo.attributes={...baseQuad.attributes}
const slots=()=>new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
const origin=slots(),state=slots()
smokeGeo.setAttribute('origin',origin);smokeGeo.setAttribute('state',state)
const clouds=new T.Mesh(smokeGeo,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{grain:{value:cloudNoise},season},
 vertexShader:`attribute vec4 origin,state;varying vec2 st;varying vec4 param;
 void main(){
  st=position.xy;param=state;
  vec4 p=viewMatrix*vec4(origin.xyz,1.);
  p.xy+=st*origin.w;
  gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`varying vec2 st;varying vec4 param;
 uniform float season;uniform sampler2D grain;
 float ns(vec2 p){vec2 u=fract(p);return texture2D(grain,(floor(p)+u*u*(3.-2.*u)+.5)/256.).r;}
 float fbm(vec2 p){
  float v=0.,s=.56;
  for(int i=0;i<5;i++){v+=s*ns(p);p=mat2(1.74,1.22,-1.22,1.74)*p;s*=.47;}
  return v;
 }
 void main(){
  float r=dot(st,st);if(r>1.)discard;
  float heat=param.z;
  vec2 q=st*vec2(2.7,2.7-heat*.93)+param.xx+vec2(-.27,-.64)*season*(1.+heat*2.5);
  float n=fbm(q);
  float body=1.-r+(n-.53)*1.86;
  float alpha=smoothstep(.11,.83,body)*param.y*(1.-smoothstep(.6,1.,r));
  vec3 soot=mix(vec3(.019,.014,.015),vec3(.39,.315,.27),clamp(n+.21*st.y-.24,0.,1.));
  soot*=mix(1.,.41,param.w);
  soot+=vec3(.27,.114,.038)*pow(clamp(1.-body,0.,1.),2.);
  vec3 fire=mix(vec3(1.11,.051,.004),vec3(7.,2.86,.38),smoothstep(.57,1.49,body));
  vec3 c=mix(soot,fire,heat*heat);
  gl_FragColor=vec4(c,alpha);
 }`
}))
clouds.frustumCulled=false;scene.add(clouds)
const fireLight=new T.PointLight(0xff7427,0,18,1.85)
const beacon=new T.PointLight(0xff882c,20,8)
beacon.position.set(2.63,1,-1.1)
scene.add(fireLight,beacon)
const burners=[[-36,-45,1.18,8],[15,-45,1.01,8],[-16,-76,1.06,height(-15,-76)+11.35],[-18,-18,.51,0],[12,-12,.37,0],[2.63,-1.1,.14,.64],[-3.4,2.17,.13,.6]]
const brazier=kit(scene)
for(const [x,z,r,y] of burners.slice(-2)){
 for(let i=0;i<8;i++){
  const a=i*pi/4
  brazier.bar(xyz(x+.17*Math.sin(a),.1,z+.17*Math.cos(a)),xyz(x+.31*Math.sin(a),.84,z+.31*Math.cos(a)),.031)
 }
 for(const h of [.45,.69])brazier.part(rod,iron,xyz(x,h,z),xyz(.29,.072,.29))
}
brazier.flush()
const ash=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:new T.Color(6,1.34,.09)}),640)
ash.frustumCulled=false;scene.add(ash)
const boulder=new T.Mesh(rockShape,new T.MeshStandardMaterial({color:0x6e3119,emissive:0xff4f02,emissiveIntensity:1.6}))
boulder.scale.setScalar(.38);scene.add(boulder)
const ropes=[-1,1].map(()=>{
 const m=new T.Mesh(rod,hemp);m.castShadow=true;scene.add(m);return m
})
const debris=[],particles=[],trails=[]
const chips=Array.from({length:62},()=>{
 const mesh=new T.Mesh(rockShape,rockMat)
 mesh.visible=false;scene.add(mesh)
 return mesh
})
let trim=0,lastHit='',time=0,phase='ready',elapsed=0,flight=0,impactAge=100,active=1,shot=1,shots=0,impacts=0
const initial=xyz(),hitPoint=xyz(),aim=xyz()
function tip(){return xyz(0,0,5.9).applyQuaternion(pivot.quaternion).add(pivot.position)}
function fire(){
 if(phase!=='ready')return
 phase='swing';elapsed=0;shot=active;shots++;startAssault()
 cue('winch',crank.position,.82,1)
}
function release(){
 phase='air';flight=0
 const target=targets[shot]
 aim.set(target.x,target.y+trim,target.z)
 initial.copy(boulder.position)
 cue('release',initial,1.28,.83)
}
function collision(p){
 for(const t of targets)for(const part of t.parts){
  if(part.fallen)continue
  const d=part.p
  if(Math.max(0,Math.abs(p.x-d.x)-.533)**2+
     Math.max(0,Math.abs(p.y-d.y)-.277)**2+
     Math.max(0,Math.abs(p.z-d.z)-.705)**2<.38**2)return t
 }
 if((p.z<-42.32&&p.y<5.87)||p.y<snowFloor(p.x,p.z)+.36||p.z<-49)return null
}
function blast(t,p){
 impactAge=0;hitPoint.copy(p)
 lastHit=t?t.name+'　命中':'偏离垛口'
 if(t){impacts++;t.hits++;shock(p)}
 cue('blast',p,1.36,.93)
 if(t){cue('rock',p,1.18,.8);cue('chips',p,1.04,.85)}
 if(t)for(const part of t.parts){
  if(part.fallen||part.p.distanceTo(p)>1.56+t.hits*.64)continue
  part.fallen=true
  debris.push({m:part.mesh,v:xyz((part.p.x-p.x)*2+between(-2,2),between(3,10),between(3,9)),spin:xyz(rand(),rand(),rand()).multiplyScalar(5)})
 }
 for(const m of chips){
  m.visible=true;m.position.copy(p)
  const k=between(.04,.25);m.scale.set(k*.81,k*.56,k)
  debris.push({m,v:xyz(between(-8,8),between(0,11),between(1,11)),spin:xyz(rand(),rand(),rand()).multiplyScalar(13)})
 }
 for(let i=0;i<156;i++)particles.push({p:p.clone(),v:xyz(between(-9,9),between(-1,14),between(-4,11)),age:0,life:between(.49,2.49)})
}
function updateEvent(dt){
 time+=dt;directAssault();season.value=time;elapsed+=dt;impactAge+=dt
 let a=-.706
 if(phase==='swing')a+=2.49*Math.pow(clamp(elapsed/1.09),2.3)
 if(phase==='air')a=1.784+.38*Math.sin(flight*6)*Math.exp(-flight*1.5)
 if(phase==='return')a+=2.49*(1-smooth(0,3.1,elapsed))
 pivot.rotation.x=-a;weight.rotation.x=a
 if(phase==='swing'||phase==='ready'){
  const k=phase==='ready'?0:clamp(elapsed/1.09)
  boulder.position.copy(tip()).add(xyz(0,-.31+1.46*k,.64-1.49*k))
  if(k>=1)release()
 }else if(phase==='air'){
  flight+=dt
  const f=flight/2.35
  boulder.position.lerpVectors(initial,aim,f);boulder.position.y+=4*f*(1-f)*10.1
  if(!trails.length||time-trails.at(-1).born>.033)trails.push({p:boulder.position.clone(),born:time})
  const struck=collision(boulder.position)
  if(struck!==undefined){blast(struck,boulder.position);phase='return';elapsed=0}
 }else if(elapsed>3.1){phase='ready';elapsed=0}
 boulder.visible=phase!=='return'
 for(const [i,m] of ropes.entries()){
  const a=tip().add(xyz(i?.14:-.14,0,0))
  const b=boulder.visible&&phase!=='air'?boulder.position:tip().add(xyz(0,-.93,.41*Math.sin(time*3)))
  m.position.lerpVectors(a,b,.5)
  m.scale.set(.026,a.distanceTo(b),.026);m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
 }
 for(let i=debris.length-1;i>=0;i--){
  const {m,v,spin}=debris[i];v.y-=dt*12;m.position.addScaledVector(v,dt)
  m.rotation.x+=spin.x*dt;m.rotation.z+=spin.z*dt
  const y=snowFloor(m.position.x,m.position.z)+(m.geometry===rockShape?m.scale.y:.46)
  if(m.position.y<y){
   m.position.y=y;v.multiplyScalar(.42);v.y=-v.y;spin.multiplyScalar(.52)
   if(v.y<.95)debris.splice(i,1)
  }
 }
 for(let i=particles.length-1;i>=0;i--){
  const a=particles[i];a.age+=dt;a.v.y-=dt*8;a.p.addScaledVector(a.v,dt)
  if(a.age>a.life)particles.splice(i,1)
 }
 advanceBattle(dt)
 for(const a of troops)syncMotion(a)
 while(trails.length&&time-trails[0].born>1.34)trails.shift()
}
function effects(){
 const list=[]
 const puff=(x,y,z,r,alpha,heat,s,dark=0)=>{
  const dep=(x-camera.position.x)*camera.matrixWorld.elements[8]+(y-camera.position.y)*camera.matrixWorld.elements[9]+(z-camera.position.z)*camera.matrixWorld.elements[10]
  if(dep<r&&r>.01)list.push({x,y,z,r,alpha,heat,s,dark,dep})
 }
 function plume(x,z,r,y,id){
  for(let i=0;i<(r>.16?39:11);i++){
   const s=i*3.9+id*48,k=(time*.084+i/(r>.16?39:11))%1
   const u=r*(1.53+3.7*k)
   puff(x+Math.sin(s+time*.46)*u*.41+r*k*k*19,y+r*(1.9+23*k),z+Math.cos(s)*u*.43,u*1.45,.59*(1-smooth(.65,1,k)),Math.max(0,.71-6*k),s,.86)
  }
  for(let i=0;i<23;i++){
   const a=i*5.2,k=(time*.89+i*.117)%1
   puff(x+r*(Math.sin(a)*1.25+k),y+r*(.48+k*3.1),z+Math.cos(a)*r,(1.67-k)*r,.93*(1-k*k),1-.39*k,a)
  }
 }
 burners.forEach((b,i)=>plume(...b,i))
 for(const [i,t] of targets.entries())if(t.hits)plume(t.x,t.z+1.67,.58,5.56,10+i)
 if(boulder.visible){
  const p=boulder.position
  for(let j=0;j<12;j++)puff(p.x+.19*Math.sin(j+time*7),p.y+.18*Math.cos(j*2+time*10),p.z+.26*Math.sin(j*7),.39,.49,.91,j*3.3)
 }
 for(const a of trails){
  const k=(time-a.born)/1.34
  puff(a.p.x+k+.23*Math.sin(a.born*44),a.p.y+k,a.p.z,.46+k*.87,.83*(1-k),Math.max(0,1-4.13*k),a.born*7)
 }
 if(impactAge<4){
  const u=impactAge
  for(let j=0;j<68;j++){
   const k=(1-Math.exp(-u*4.3))*(2.6+2.12*Math.sin(j*1.2))
   puff(hitPoint.x+k*Math.sin(j*7.8)+u,hitPoint.y+k*Math.cos(j*2.1)+u*2.62,hitPoint.z+k*Math.sin(j*5.1)+1,1.17+k*.48,.92*(1-smooth(1.34,4,u)),1-smooth(.085,.37+.57*Math.sin(j)**2,u+.24*Math.sin(j*3.4)),j*1.89,.86)
  }
 }
 list.sort((a,b)=>a.dep-b.dep)
 smokeGeo.instanceCount=Math.min(count,list.length)
 for(let i=0;i<smokeGeo.instanceCount;i++){
  const f=list[i];origin.setXYZW(i,f.x,f.y,f.z,f.r);state.setXYZW(i,f.s,f.alpha,f.heat,f.dark)
 }
 origin.needsUpdate=state.needsUpdate=true
 fireLight.position.copy(impactAge<1.5?hitPoint:boulder.position)
 fireLight.position.z+=.65
 fireLight.intensity=impactAge<1.5?1100*Math.exp(-impactAge*3.1):boulder.visible?21+4*Math.sin(time*28):0
 climate.flare.value.set(fireLight.position.x,fireLight.position.y,fireLight.position.z,Math.min(108,fireLight.intensity*.64))
 beacon.intensity=13+2*Math.sin(time*22)
 let n=0
 function spark(p,k){
  o.position.copy(p);o.scale.set(k*.47,k,k*.46);o.rotation.set(.3,.18,-.45);o.updateMatrix();ash.setMatrixAt(n++,o.matrix)
 }
 for(let i=0;i<352;i++){
  const k=(time*.19+i*.382)%1,[x,z,r,y]=burners[i%burners.length]
  spark(xyz(x+Math.sin(i*4.3)*r+k*3,y+k*8,z+Math.cos(13*i)*r),.027*(1-k))
 }
 for(const s of particles)spark(s.p,.083*(1-s.age/s.life))
 for(const c of contacts){
  const u=time-c.born
  for(let i=0;i<8;i++){
   const v=i*7.31+c.born
   spark(c.p.clone().add(xyz(Math.sin(v)*u*2.7,u*(i%5)-u*u*10,Math.cos(v)*u*2.1)),.063*(1-u/.3))
  }
 }
 ash.count=n;ash.instanceMatrix.needsUpdate=true
}

// Walkable surface remains the bare ground. Only the swing ankle gets extra lift.
// Bake once into the shared pose texture, including both shadow and colour passes.
const legIK=createPosePipeline(D.parents,{limbs:{0:6,1:7}})
let maxLift=0,plantError=0
for(const clip of [clips.run,clips.charge]){
 clip.feet=[]
 for(let f=0;f<clip.n;f++){
  const source=clip.data.subarray(f*392,(f+1)*392)
  evaluatePose(source,clip.first+f)
  const feet=[bonePosition(6),bonePosition(7)], knees=[bonePosition(4),bonePosition(5)]
  clip.feet.push(feet)
  for(let level=1;level<=strideLevels;level++){
   const pose=source.slice(),power=level/strideLevels,targets={}
   for(let i=0;i<2;i++){
    const foot=feet[i],swing=smooth(.123,.31,foot.y)
    if(!swing)continue
    const goal=foot.clone()
    goal.y+=power*swing*clamp(.675-foot.y,0,.292)
    goal.z+=power*swing*.105
    const pole=knees[i].clone().add(xyz(i?-.032:.032,0,.34))
    targets[i]={point:goal.toArray(),pole:pole.toArray()}
   }
   legIK.step(pose,0,{targets})
   evaluatePose(pose,clip.highStep+(level-1)*clip.n+f)
   for(let i=0;i<2;i++){
    const offset=bonePosition(6+i).sub(feet[i])
    if(feet[i].y<=.123)plantError=Math.max(plantError,offset.length())
    maxLift=Math.max(maxLift,offset.y)
   }
  }
 }
}
crowdTex.needsUpdate=true
function strideRow(a,c){
 return c.highStep&&a.liftTier&&snowLevel.value>0?c.highStep+(a.liftTier-1)*c.n:c.first
}
let trackDirty=false,grooveCount=0,powderSteps=0,splashSteps=0
function clearTracks(){
 tracks.clear();trackMap.needsUpdate=true;trackCount=grooveCount=0
 for(const a of troops){a.stampX=undefined;a.liftTier=0;a.pace=1}
}
function packedAt(x,z){
 return tracks.sample(x,z)
}
// Overlapping shallow sweeps form a continuous channel. Plant contacts cut deeper
// oval marks. Repeated passes compact existing snow instead of resetting it.
function compress(x,z,dx,dz,boot){
 const cx=(x+32)*8-.5,cz=(z+48)*8-.5
 if(cx<4||cz<4||cx>507||cz>507)return
 tracks.stamp(x,z,{angle:Math.atan2(dz,dx),along:Math.sqrt(boot?4.8:3.7)/8,
   across:Math.sqrt(boot?1.39:7.4)/8,strength:boot?.84:.205})
 trackDirty=true
 if(boot)trackCount++;else grooveCount++
}
function snowPace(depth){return 1-.63*smooth(.035,.56,depth)}
function traverse(a,dt,speed,remaining,dx,dz){
 const x=a.x+dx*.44,z=a.z+dz*.44
 const depth=snowLevel.value>0?coverAt(x,z)[1]*(1-.67*packedAt(x,z)):0
 const pace=snowPace(depth)
 const step=Math.min(remaining,dt*speed*pace)
 a.pace=pace;a.loose=depth;a.liftTier=Math.round(strideLevels*smooth(.028,.43,depth))
 a.x+=dx*step;a.z+=dz*step
 // Advance the gait continuously at the slowed cadence; keep attack timing independent.
 const rate=1-(1-pace)*.82
 a.since=Math.min(time,a.since+dt*(1-rate))
 if(depth>.002&&(a.stampX===undefined||(a.stampX-a.x)**2+(a.stampZ-a.z)**2>.010)){
  compress(a.x,a.z,dx,dz,false);a.stampX=a.x;a.stampZ=a.z
 }
 const contact=Math.floor((time-a.since)*60/18)
 if(contact===a.lastContact)return
 const first=a.lastContact===undefined
 a.lastContact=contact
 if(first||(!depth&&!waterLevel.value&&!climate.rain.value))return
 const side=contact%2,ankle=clips[a.clip].feet[(contact*18)%clips[a.clip].n][side]
 const fx=a.x+dx*ankle.z+dz*ankle.x,fz=a.z+dz*ankle.z-dx*ankle.x
 const [water,snow]=coverAt(fx,fz),loose=snow*(1-.67*packedAt(fx,fz))
 if(snow>.002)compress(fx,fz,dx,dz,true)
 const powder=loose>.009&&loose>water
 if(!powder&&water<.007&&!climate.rain.value)return
 a.lastStep=time
 if(powder)powderSteps++;else splashSteps++
 const lip=powder?loose+.6*(snow-loose):water
 scatterStep(fx,height(fx,fz)+lip,fz,dx,dz,powder,powder?loose:water)
}
// A bounded pool with an independent seed, so weather never changes combat rolls.
const sprayLimit=2048,sprayPool=Array.from({length:sprayLimit},()=>({born:-10}))
let sprayCursor=0
const jitter=createRandom(21815).next
function scatterStep(x,y,z,dx,dz,powder,depth){
 const amount=powder?9+Math.round(19*depth):8
 for(let i=0;i<amount;i++){
  const s=sprayPool[sprayCursor++%sprayLimit],dust=powder&&i<4
  const spread=(jitter()-.5)*(dust?1.36:3.14),back=jitter()*1.52
  s.x=x+(jitter()-.5)*.16;s.y=y+.018;s.z=z+(jitter()-.5)*.16
  s.vx=-dx*back+dz*spread;s.vz=-dz*back-dx*spread
  s.vy=dust?.71+jitter()*.69:.85+jitter()*(1.55+depth*1.91)
  s.size=dust?.105+jitter()*.126:.012+jitter()*(powder?.052:.031)
  s.born=time;s.life=dust?.48+jitter()*.28:s.vy*.208
  s.kind=dust?2:powder?1:0
 }
}
const sprayGeometry=new T.InstancedBufferGeometry(),sprayQuad=new T.PlaneGeometry(2,2)
sprayGeometry.index=sprayQuad.index;sprayGeometry.attributes={...sprayQuad.attributes}
const sprayAttr=()=>new T.InstancedBufferAttribute(new Float32Array(sprayLimit*4),4).setUsage(T.DynamicDrawUsage)
const sprayCenter=sprayAttr(),sprayPhase=sprayAttr()
sprayGeometry.setAttribute('centerSize',sprayCenter);sprayGeometry.setAttribute('stepData',sprayPhase)
const sprayMesh=new T.Mesh(sprayGeometry,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{night:climate.night,grain:{value:cloudNoise}},
 vertexShader:`attribute vec4 centerSize,stepData;
 varying vec2 uvP;varying vec4 info;
 void main(){
  vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
  p.xy+=position.xy*centerSize.w*vec2(stepData.y<.5?.61:1.,1.);
  gl_Position=projectionMatrix*p;uvP=position.xy;info=stepData;
 }`,
 fragmentShader:`varying vec2 uvP;varying vec4 info;uniform float night;uniform sampler2D grain;
 void main(){
  float r=dot(uvP,uvP);if(r>1.)discard;
  float f=info.x;
  float noise=texture2D(grain,uvP*.025+info.zz+f*.012).r;
  float alpha=(1.-smoothstep(.04,1.,r))*(1.-smoothstep(.23,1.,f));
  alpha*=info.y>1.5?.61*(.42+noise):.96;
  vec3 color=info.y<.5?vec3(.64,.88,1.15):mix(vec3(.37,.52,.71),vec3(1.14,1.23,1.34),smoothstep(.01,.45,uvP.y+.29));
  gl_FragColor=vec4(color*mix(vec3(1.),vec3(.14,.21,.38),night),alpha);
 }`
}))
sprayMesh.frustumCulled=false;sprayMesh.renderOrder=2;scene.add(sprayMesh)
function imprint(){
 if(trackDirty){trackMap.needsUpdate=true;trackDirty=false}
 let n=0
 for(const s of sprayPool){
  const t=time-s.born
  if(t>=s.life||!s.life)continue
  const k=t/s.life,dust=s.kind===2
  sprayCenter.setXYZW(n,s.x+s.vx*t,s.y+s.vy*t-(dust?.91:4.905)*t*t,s.z+s.vz*t,s.size*(dust?.52+k*1.51:1))
  sprayPhase.setXYZW(n++,k,s.kind,s.born,0)
 }
 sprayGeometry.instanceCount=n
 sprayCenter.needsUpdate=sprayPhase.needsUpdate=true
}

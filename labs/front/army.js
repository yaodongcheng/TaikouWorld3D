// Private scope for the 30 Hz army. Shared renderer, pose math and lighting.
function createArmy(scene){
const clips=D.army,armySampler=createPoseSampler(clips,D.parents.length),displayRows={}
const stream=createRandom(11),rand=stream.next
const between=(a,b)=>a+(b-a)*rand()
const sunDir=keyDirection
const view=()=>{}
let rows=0
for(const c of Object.values(clips)){c.first=rows;rows+=c.n;c.data=dec(c.data)}
const horseStart=rows;rows+=D.horse.height.length
const palette=new Float32Array(58*16*rows);palette.set(dec(D.horse.palette),horseStart*58*16)
bakeInfantry(poseWriter,palette,clips)
const crowdTex=tex(palette,rows)
// Contact samples use the same calibrated hierarchy as the crowd texture.
const fk=createPoseWriter(standardHuman.rig.parents,standardHuman.rig.bind)
const writer=humanWriter(D.parents,bind,[],undefined,fk),scratch=new Float32Array(writer.stride)
const localPose=new Float32Array(392),blendPose=new Float32Array(392),rootMatrix=new M(),socketMatrix=new M()
const metrics={samples:0,sweeps:0,hits:0,promotions:0,returns:0}
function snapshotBody(){
 return {j:Array.from({length:20},()=>new V()),base:new V(),tip:new V()}
}
function sampleBody(a,out,rewind=0){
 armySampler.sample(localPose,a.clip,{time:Math.max(0,a.anim.time-rewind)})
 const prev=a.anim.previous
 if(prev){
  armySampler.sample(blendPose,leaf(prev.state),{time:prev.time})
  mixPose(localPose,blendPose,localPose,a.anim.weight)
 }
 writer.write(scratch,0,localPose)
 rootMatrix.makeRotationY(a.yaw).setPosition(a.x,a.y,a.z)
 for(let j=0;j<20;j++){
  const m=writer.matrices[j]
  out.j[j].set(m[12],m[13],m[14]).applyMatrix4(rootMatrix)
 }
 socketMatrix.multiplyMatrices(rootMatrix,socketMatrix.fromArray(writer.matrices[21]))
 out.base.set(0,0,a.role===1?1.53:.068).applyMatrix4(socketMatrix)
 out.tip.set(a.role===1?0:.029,0,a.role===1?2:1).applyMatrix4(socketMatrix)
 metrics.samples++
 return out
}
function updatePrecision(a){
 const d=Math.min(player.hp?Math.hypot(a.x-player.at.x,a.z-player.at.z):Infinity,
   enemy.hp?Math.hypot(a.x-enemy.at.x,a.z-enemy.at.z):Infinity)
 const tier=proximity(a.precision,d)
 // A committed attack retains its fidelity through its last possible contact.
 const near=tier===0||a.strike?.fine&&locked(a)||tick<=a.contactThrough
 if(!near||a.role===3||a.y){
  if(a.physical){metrics.returns++;a.physical=a.older=null}
  a.precision=tier
  return
 }
 a.precision=0
 if(!a.physical)metrics.promotions++
 const next=a.older??snapshotBody()
 a.older=a.physical
 a.physical=sampleBody(a,next)
 if(!a.older)a.older=sampleBody(a,snapshotBody(),1/30)
}
function swept(a,b){
 const now=b===champion?player.contactBody:b.physical
 const old=b===champion?player.previousBody:b.older
 if(!now||!a.physical)return null
 metrics.sweeps++
 const h=sweepBlade(a.older,a.physical,old??now,now)
 if(h)metrics.hits++
 return h
}
const batches=[]
function batch(geometry,hero=false,full=false){
 const uniforms={frames:{value:hero?duoTex:crowdTex},fabric:{value:fabric},relief:{value:relief},shadeMap,lightMatrix,mist:{value:atmosphere},ink,keyDirection:{value:keyDirection},fieldMode:{value:0},haze:{value:.01}}
 const b=characterBatch(T,scene,geometry,hero,full,uniforms,vertexShader,fragmentShader,()=>sun)
 batches.push(b);return b
}
const weapon=armyWeapon
const troops=[batch(geos[0],false,true),...geos.slice(2).map(g=>batch(g,false,true))],weapons=[0,1,2,null,4].map(i=>i===null?null:batch(weapon(i)))
const variant=[batch(geos[1],false,true),...D.alternate.map(m=>batch([dec(m.data),dec(m.indices,Uint16Array)],false,true))],stable=batch([dec(D.horse.data),dec(D.horse.indices,Uint16Array)],false,true)



const soldierArms=['katana','yari','bow','yari','gun']
const uniformsByRole=infantryLoadouts({
 regular:troops.map(b=>[b]),alternate:variant.map(b=>[b])
},{katana:[weapons[0]],yari:[weapons[1]],bow:[weapons[2]],gun:[weapons[4]]})
// Small, irregular clusters leave gaps for the light to pass through.
function sprig(x,y,z,w,h,c,b){
 const theta=rand()*pi,dx=w*Math.sin(theta),dz=w*Math.cos(theta)
 vertices.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx*.64,y+h,z-dz*.47)
 color.set(c).multiplyScalar(b)
 colors.push(color.r*.42,color.g*.42,color.b*.42,color.r*.67,color.g*.67,color.b*.67,color.r,color.g,color.b)
}
function pine(x,z,h){
 solid(cylG,x,h*.4,z,h*.012,h*.8,h*.012,0x392e2a)
 for(let i=0;i<43;i++){
  const v=i/43,a=i*2.4,len=h*(.251-.211*v)*between(.72,1.27),t=h*(.23+.73*v)
  for(let n=0;n<17;n++){
   const k=rand(),dx=Math.sin(a)*len*k,dz=Math.cos(a)*len*k
   sprig(x+dx,t-k*h*.057+between(-.045,.045)*h,z+dz,len*between(.084,.35),h*between(.034,.117),[0x14262a,0x253c38,0x3d4939,0x344638][i%4],between(.56,1.26))
  }
 }
}
function limb(x,y,z,dx,dy,dz,r){
 const axis=new V(dx,dy,dz),len=axis.length()
 const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize()))
 solid(cylG,x+dx/2,y+dy/2,z+dz/2,r,len,r,0x39272b,rot.x,rot.y,rot.z)
}
function maple(x,z,h){
 const sx=between(-.083,.083)*h,sz=between(-.09,.09)*h
 limb(x,0,z,sx,h*.38,sz,.031*h)
 for(let i=0;i<13;i++){
  const a=i*2.4,len=between(.22,.45),dx=Math.sin(a)*len,dz=Math.cos(a)*len
  const y=between(.52,.71)-.22*len
  const bx=x+(dx*.61)*h+sx,bz=z+(dz*.61)*h+sz
  limb(x+sx,h*.38,z+sz,dx*.61*h,(y-.38)*h,dz*.61*h,.012*h)
  for(let j=0;j<5;j++){
   const u=a+j*2.37
   const ex=dx*.43+Math.cos(u)*.114,ez=dz*.43+Math.sin(u)*.114,ey=between(.039,.25)
   limb(bx,y*h,bz,ex*h,ey*h,ez*h,h*.0045)
   const col=[0x952313,0xde4412,0xff8222,0x831a09,0xbc2911][(i+j)%5]
   for(let k=0;k<100;k++){
    const t=rand()*6.28,l=Math.sqrt(rand())*.168
    const xx=bx+h*(ex+Math.cos(t)*l),zz=bz+h*(ez+Math.sin(t)*l),yy=h*(y+ey-l*.32+between(-.042,.052))
    sprig(xx,yy,zz,h*between(.009,.037),h*between(.01,.032),col,between(.61,1.46))
   }
  }
 }
}
// Seven lobes around a pinched centre, with a shallow fold.
function autumnLeaf(x,z){
 const s=between(.035,.093),a=rand()*2*pi,c=[0xb92e0d,0xf49e12,0xd55e0e,0x94240c,0xaa6221][Math.floor(rand()*5)]
 color.set(c)
 for(let i=0;i<14;i++){
  vertices.push(x,.007,z)
  for(let j=i;j<=i+1;j++){
   const r=j%2?s*(.73+.27*Math.cos((j-7)*.42)):s*.28
   const t=a+.345*(j-7)
   vertices.push(x+r*Math.sin(t),.006+r*.14,z+r*Math.cos(t))
  }
  for(const f of [.61,.87,1.04])colors.push(color.r*f,color.g*f,color.b*f)
 }
}
function toro(x,z){
 const stone=0x666058
 for(const [y,r,h] of [[.055,.35,.11],[.178,.27,.145],[.50,.146,.59],[.795,.225,.068],[.86,.314,.074],[.919,.26,.065],[1.274,.262,.055],[1.351,.39,.097],[1.57,.092,.082]]){
  solid(cylG,x,y,z,r,h,r,stone)
 }
 for(let i=0;i<8;i++){
  const a=pi*i/4
  solid(cylG,x+.206*Math.cos(a),1.102,z+.206*Math.sin(a),.026,.327,.026,0x39312b)
 }
 solid(cylG,x,1.101,z,.19,.317,.19,0xffb34b)
 solid(coneG,x,1.46,z,.42,.22,.42,0x373639)
 solid(coneG,x,1.67,z,.09,.157,.09,stone)
}
function stones(){
 for(let i=0;i<44;i++){
  const a=i*2.4,r=between(6,9)
  if(Math.abs(Math.sin(a))>.877)continue
  const x=r*Math.cos(a),z=r*Math.sin(a)
  const s=between(.22,.81)
  rock(x,s*.41,z,s,s*.89,s*.83,0x575449,rand(),i,rand())
  for(let j=0;j<5;j++){
   const h=s*between(.09,.36)
   rock(x+between(-s,s),h*.31,z+between(-s,s),h,h*.69,h*.92,0x675e4b,rand(),rand())
  }
 }
}

const boxG=new T.BoxGeometry(), rockG=new T.DodecahedronGeometry(1,1),coneG=new T.ConeGeometry(1,1,8),cylG=new T.CylinderGeometry(1,1,1,8)
const stonePos=rockG.getAttribute('position')
for(let i=0;i<stonePos.count;i++){
 const v=new V().fromBufferAttribute(stonePos,i)
 const t=1+.122*Math.sin(v.x*11+v.z*7)*Math.cos(v.y*6)+.07*Math.sin(v.z*5)
 stonePos.setXYZ(i,v.x*t,v.y*t,v.z*t)
}
const basic=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
basic.onBeforeCompile=shader=>{
 shader.uniforms.ink=ink
 shader.uniforms.stone={value:library.rock_wall_03.color}
 shader.uniforms.timber={value:library.weathered_planks.color}
 shader.vertexShader='varying vec3 loc;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloc=position;')
 shader.fragmentShader=`varying vec3 loc;uniform float ink;uniform sampler2D stone,timber;
 float hs(vec2 p){vec3 x=fract(p.xyx*.1031);x+=dot(x,x.yzx+33.33);return fract((x.x+x.y)*x.z);}
 float fb(vec2 t){vec2 p=floor(t),f=fract(t);f=f*f*(3.-2.*f);return mix(mix(hs(p),hs(p+vec2(1,0)),f.x),mix(hs(p+vec2(0,1)),hs(p+1.),f.x),f.y);}
 `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 u=vec2(loc.x+loc.z,loc.y+loc.z*.17);
 float grain=fb(u*19.)*.38+fb(u*6.)*.28+fb(u*2.1)*.34;
 if(diffuseColor.g<diffuseColor.r*.65 && loc.y>.02){
  diffuseColor.rgb*=.57+texture2D(timber,u*.39).rgb*5.2;
  float rings=fb(vec2(u.x*2.5,loc.y*93.+grain*6.));
  grain=grain*.72+rings*.28;
  float fibre=fb(vec2(u.x*4.,loc.y*138.+rings*3.+grain*5.));
  diffuseColor.rgb*=vec3(.79,.845,.82)*(.48+.76*fibre+.28*grain);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.057,.035),.15*(1.-ink));
 }
 diffuseColor.rgb*=mix(.34+1.17*grain,.93,ink);
 if(diffuseColor.r<.24 && diffuseColor.g>.69*diffuseColor.r && abs(abs(loc.z)-2.6)<.39 && loc.y<6.01 && abs(loc.x)>4. && abs(loc.x)<50.){
 vec2 w=vec2(loc.x,loc.y)*vec2(1.16,2.4)+grain*.175;
 w.x+=.5*floor(w.y);w.y+=.023*fb(w*15.);
 vec2 e=abs(fract(w)-.5);
 float mortar=smoothstep(.405,.5,max(e.x,e.y));
 float variation=hs(floor(w));
 diffuseColor.rgb=(vec3(.285,.235,.169)*(.31+.63*variation)*(.39+1.15*grain))*(1.-mortar*.68);
 diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(stone,u*.23).rgb*vec3(.84,.92,.96),.77);
 diffuseColor.rgb*=mix(vec3(.49,.56,.32),vec3(1.),smoothstep(.3,2.,loc.y+grain));
 }
 if(abs(loc.x)+abs(loc.z)>50. && loc.y>1.){
  float brush=fb(loc.xz*.37+loc.y*.25);
  float fringe=fb(vec2(loc.x+loc.z,loc.y)*1.77)+fb(loc.xz*3.22)*.34;
  diffuseColor.rgb*=.41+.55*brush+.54*fringe;
 }`)
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  if(vColor.r>.98&&vColor.b<.091&&loc.y>1.&&loc.y<1.28)outgoingLight+=vec3(3.6,1.32,.28);
  if(ink>.5){
    float n=dot(outgoingLight,vec3(.22,.67,.11));
    float stepY=floor(n*9.+.51)/9.;
    outgoingLight=mix(outgoingLight,outgoingLight*(stepY+.024)/(n+.024),.48);
    outgoingLight+=vec3(.013,.011,.034)*(1.-smoothstep(.018,.22,n));
  }
  #include <opaque_fragment>`).replace('#include <fog_fragment>',`
   #ifdef USE_FOG
    float fogT=max(0.,vFogDepth-5.)*fogDensity;
    float bank=smoothstep(26.,83.,vFogDepth)*(1.-smoothstep(.0,12.,loc.y));
    fogT+=bank*.35;
    if(loc.y>.01 && loc.y<.49 && vColor.g>vColor.b*1.9 && vColor.r<vColor.g*1.26){
     gl_FragColor.rgb+=vColor.rgb*vec3(.88,.675,.35)*.64;
    }
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogT*fogT*(1.-.34*ink)));
   #endif`)
}
let vertices=[],colors=[]
const obj=new T.Object3D(),point=new V(),color=new T.Color()
function solid(g,x,y,z,w,h,d,col,rx=0,ry=0,rz=0){
 obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix()
 color.set(col)
 for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
  point.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(obj.matrix)
  vertices.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b)
 }
}
function finish(){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 vertices=[];colors=[];g.computeVertexNormals();return g
}
function box(...args){solid(boxG,...args)}
function rock(...args){solid(rockG,...args)}
function gate(x,z,s){
 for(const i of [-1,1]){
  solid(cylG,x+i*s*2,2.5*s,z,.22*s,5*s,.22*s,0x9c3218,0,0,i*.048)
  solid(cylG,x+i*s*2.1,.45*s,z,.26*s,.9*s,.26*s,0x232329)
  box(x+i*2.7*s,5.16*s,z,1.7*s,.28*s,.52*s,0x242027,0,0,i*.16)
 }
 box(x,3.99*s,z,5.6*s,.18*s,.22*s,0xa42c13)
 box(x,4.8*s,z,6.1*s,.31*s,.42*s,0xb43917)
 box(x,5.04*s,z,4.15*s,.25*s,.54*s,0x211d24)
 box(x,4.34*s,z,.5*s,.73*s,.28*s,0x332122)
}
function keep(x,y,z,s,n){
 for(let i=0;i<n;i++){
  const w=s*(1-.12*i)
  box(x,y+s*.21,z,w,s*.44,w*.78,0xf3d4a4)
  for(let j=-2;j<=2;j++)box(x+j*w*.16,y+s*.24,z+w*.396,w*.06,s*.13,.12,0x392c24)
  for(const side of [-1,1]){
   for(let r=-3;r<=3;r++)box(x+side*w*.502,y+s*.202,z+r*w*.106,w*.018,s*.417,w*.017,0x5e3421)
   box(x+side*w*.51,y+s*.11,z,w*.021,s*.028,w*.811,0x49271c)
   box(x+side*w*.51,y+s*.358,z,w*.021,s*.028,w*.811,0x49271c)
   for(let r=0;r<30;r++){
    const q=r/29-.5
    solid(cylG,x+side*w*.537,y+s*.512,z+q*w, .043,w*.43,.043,0x353439,0,0,pi/2+side*.412)
    solid(cylG,x+q*w*1.29,y+s*.518,z+side*w*.395,.044,w*.372,.044,0x36363b,pi/2+side*.449)
   }
   box(x,y+s*.413,z+side*w*.487,w*1.24,.125,.087,0x35251e)
  }
  for(let r=0;r<9;r++)box(x+(r-4)*w*.11,y+s*.205,z+w*.4,w*.017,s*.41,.14,0x49271c)
  box(x,y+s*.105,z+w*.408,w*1.03,.15,.17,0x522f23)
  for(let k=0;k<5;k++)box(x,y+s*(.43+k*.041),z,w*(1.42-.16*k),s*.06,w*(1.13-.13*k),k===0?0x22222a:0x383b40)
  for(const j of [-1,1])box(x+j*w*.645,y+.46*s,z,w*.19,s*.065,w*1.14,0x26262c,0,0,j*.32)
  y+=.51*s
 }
}
function flag(x,y,z,t,s=1){
 box(x,y+s*2,z,.055*s,4*s,.055*s,0x492b17)
 box(x+s*.4,y+s*3.9,z,s,.05*s,.055*s,0x492b17)
 box(x+s*.44,y+s*2.76,z,s*.78,s*2.25,.042,t?0x992419:0x114962)
 for(let k=0;k<3;k++)box(x+s*.44,y+s*(3.28-.18*k),z,s*(k===1?.47:.32),s*.073,.057,0xffdb90)
}
const turf=new T.Mesh(new T.PlaneGeometry(410,410),groundMaterial())
turf.rotation.x=-pi/2;turf.receiveShadow=true;scene.add(turf)
const oakFinish=weatheredWood()
let land,door,landMode,grassPatch
function buildLand(mode){
 if(mode===landMode&&mode){sunDir.copy(mode===2?new V(.84,.76,.38):new V(-.57,.55,-.61)).normalize();return}
 landMode=mode
 if(!mode)sunDir.set(-.43,1.,.41).normalize()
 else if(mode===2)sunDir.set(.84,.76,.38).normalize()
 else sunDir.set(-.57,.55,-.61).normalize()
 if(land){scene.remove(land,door,grassPatch);grassPatch.geometry.dispose();grassPatch.material.dispose();land.geometry.dispose();door.traverse(o=>{if(o.geometry&&o.geometry!==boxG)o.geometry.dispose();o.material?.dispose()})}
 stream.reset(821)
 const field=mode!==0,H=field?.0102:.036
 scene.fog=new T.FogExp2(new T.Color().copy(atmosphere),H)
 for(const b of batches){b.mat.uniforms.haze.value=H;b.mat.uniforms.fieldMode.value=+(mode===1)}
 // Continuous, overlapping ridgelines behind the treeline.
 for(let k=0;k<4;k++){
  const r=field?86+k*27:23+k*11
  function crest(i){
   const a=2*pi*i/620,h=.114+k*.047+.054*Math.cos(7*a+k)+.029*Math.sin(13*a-2*k)+.008*Math.cos(a*22)+.005*Math.sin(a*52+k)+.003*Math.sin(109*a)+.0014*Math.cos(195*a+k)+.0018*Math.sin(77*a-k)
   return [r*Math.cos(a),r*h*(mode===1?.88:1),r*Math.sin(a)]
  }
  for(let i=0;i<620;i++){
   const a=crest(i),b=crest(i+1)
   const c=[a[0]*.81,-3,a[2]*.81],d=[b[0]*.81,-3,b[2]*.81]
   vertices.push(...a,...c,...b,...b,...c,...d)
   for(let v=0;v<6;v++)colors.push(.024+k*.018,.059+k*.024,.048+k*.025)
  }
 }
 for(let i=0;i<185;i++){
  let a=i*2.4,r=field?between(67,96):between(10,24)
  if(field||Math.sin(a)>-.83)pine(Math.cos(a)*r,Math.sin(a)*r,between(2.3,field?7.4:5.4))
 }
 if(!field){
  gate(-1,-6,.94);keep(6,0,-19,3.5,4);maple(-5,-8,4.5);maple(4,-7,4.6)
  for(const k of [-1,1]){
   maple(k*6,-3,k===1?6.9:5.8);maple(k*8,3,5)
   for(let i=0;i<3;i++)toro(k*(3.65+i*.93),-3.3+i*2.69)
  }
  stones()
  for(let i=0;i<892;i++)autumnLeaf(between(-6,6),between(-6,6))
 }else{
  if(mode===2){
   for(let k=0;k<22;k++)maple(between(-70,70),-between(38,61),between(5,13))
   keep(0,0,-31,11,5)
   for(const s of [-1,1]){
    for(let j=0;j<80;j++){
     const x=s*between(5.4,41),size=between(.22,.96)
     if(!routes.some(v=>Math.abs(v-x)<1.8))rock(x,size*.16,between(2.69,3.46),size,size*.83,size*.75,0x555747,rand(),rand(),rand())
    }
    box(27*s,3,0,46,6,5,0x474641)
    for(let j=0;j<92;j++){
     const x=s*(4.25+j*.5)
     if(!routes.some(u=>Math.abs(u-x)<1.54))box(x,6.34,2.3,.5,.8,.47,0xcbb790)
    }
    for(let i=0;i<24;i++){
     if(!routes.some(v=>Math.abs(v-(5+i*1.93)*s)<1.97))box((5+i*1.93)*s,7.045,2.3,1.09,.61,.48,0xd6c7aa)
     for(let j=0;j<6;j++)box((5+i*1.93)*s,.48+j,2.5,1.89,.96,(routes.some(u=>Math.abs(u-(5+i*1.93)*s)<1.73)?.08:between(.12,.58)),j%2?0x5d5953:0x6a655d)
     if(i%4===1&&!routes.some(v=>Math.abs(v-(5+i*1.93)*s)<1.86))flag((5+i*1.93)*s,6,1,1,1.3)
    }
    for(let i of [15,36])keep(i*s,6,0,6.5,2)
    box(4*s,3,2,.7,6,.91,0x61261b)
   }
   keep(0,5.9,0,8,2)
  }
 }
 makeWorks(mode)
 land=new T.Mesh(finish(),basic);land.castShadow=true;land.receiveShadow=true;scene.add(land)
  for(let i=0;i<(field?22000:2300);i++){
  let x=between(-45,45),z=between(-30,30)
  if(!field){x*=.23;z*=.26;if(x*x+z*z<22)continue}
  if(mode===2&&Math.abs(z)<3)continue
  if(Math.abs((x+.32*Math.sin(.47*z)+.036*z)/6.5-Math.round((x+.32*Math.sin(.47*z)+.036*z)/6.5))<.175)continue
  const h=between(.078,.277)*(1+.38*Math.sin(x*.8+Math.cos(z*1.8))+.26*Math.sin(z*1.6))
  for(let j=0;j<7;j++){
   const u=x+between(-.15,.15),v=z+between(-.15,.15),a=rand()*6.28,w=between(.004,.012),dx=w*Math.sin(a),dz=w*Math.cos(a)
   const bright=between(.52,1.24)
   vertices.push(u-dx,0,v-dz,u+dx,0,v+dz,u+between(-.09,.11),h*between(.54,1.5),v+between(-.1,.1))
   colors.push(.103,.105,.043,.183,.191,.058,.63*bright,.557*bright,.201*bright)
  }
 }
 const blades=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 blades.onBeforeCompile=s=>{
  s.uniforms.season=season
  s.vertexShader='uniform float season;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x+=position.y*.32*sin(position.x*.7+position.z*1.8+season*2.73);`)
 }
 grassPatch=new T.Mesh(finish(),blades);grassPatch.receiveShadow=true;grassPatch.visible=!ink.value;scene.add(grassPatch)
 door=new T.Mesh(boxG,gateWood());door.scale.set(8,6,.44);door.position.set(0,3,2);door.castShadow=true;door.visible=mode===2;door.receiveShadow=true;scene.add(door)
 if(mode===2){
  const lock=new T.Group()
  lock.scale.set(1/8,1/6,1/.44);door.add(lock)
  const studs=new T.InstancedMesh(new T.SphereGeometry(.082,10,7),new T.MeshStandardMaterial({color:0xb18651,metalness:.57,roughness:.4}),80)
  for(let j=0;j<80;j++){
   const y=-3+(Math.floor(j/20)+.57)*1.5
   studs.setMatrixAt(j,new M().makeTranslation((j%20-9.5)*.4,y,.237))
  }
  studs.castShadow=true;lock.add(studs)
  const metal=new T.MeshStandardMaterial({color:0x483e31,metalness:.61,roughness:.41})
  for(const sign of [-1,1]){
   const ring=new T.Mesh(new T.TorusGeometry(.216,.033,7,24),metal)
   ring.position.set(sign*.42,-1.14,.323);ring.castShadow=true;lock.add(ring)
   const plate=new T.Mesh(new T.BoxGeometry(.32,.37,.092),metal)
   plate.position.set(sign*.42,-.93,.26);plate.rotation.z=pi/4;plate.castShadow=true;lock.add(plate)
  }
 }
}
// Shared instance buffers for battlefield props.
function instances(geo,n,mat=basic){
 const o=new T.InstancedMesh(geo,mat,n);o.frustumCulled=false;scene.add(o);return o
}
const shadows=instances(new T.PlaneGeometry(2,2).rotateX(-pi/2),1150,new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.06,.032,.025,.67*(1.-smoothstep(.07,.5,length(st-.5))));}'}))
const cloth=new T.MeshLambertMaterial(),wind={value:0}
cloth.onBeforeCompile=shader=>{shader.uniforms.wind=wind;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=(vMapUv-vec2(.5,.67))*vec2(1.,2.58);
 float d=length(p);
 if((d<.31&&d>.245)||abs(p.x)+abs(p.y)<.18||vMapUv.y<.045)diffuseColor.rgb=vec3(1.,.76,.38); diffuseColor.rgb*=.79+.13*sin(vMapUv.y*12.)+.08*sin(vMapUv.x*29.);`.replaceAll("vMapUv","clothUV"))
 shader.vertexShader='uniform float wind;varying vec2 clothUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothUV=uv;transformed.z+=3.2*uv.x*sin(uv.y*4.0+wind*3.+instanceMatrix[3].x)+uv.x*sin(uv.y*13.+wind*6.);')
 shader.fragmentShader='varying vec2 clothUV;\n'+shader.fragmentShader}
const banner=instances(new T.PlaneGeometry(1,1,5,8),220,cloth);cloth.side=T.DoubleSide
const poles=instances(cylG,220,new T.MeshLambertMaterial({color:0x493323}))
banner.castShadow=true
const bolts=instances(boxG,440,new T.MeshBasicMaterial({color:0x644328}))
function gateWood(){
 const m=finishMaterial('weathered_planks',{color:0xd89161})
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 board;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboard=uv;')
  s.fragmentShader='varying vec2 board;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb*=3.34*smoothstep(-.19,.34,board.y);
   vec2 b=fract(board*vec2(20.,4.));
   float k=sin(board.x*687.+3.*sin(board.y*14.))*sin(board.x*1243.+sin(board.y*11.));
   diffuseColor.rgb*=.77+.2*k+.16*cos(floor(board.x*20.)*32.);
   if(b.x<.035||abs(board.x-.5)<.005)diffuseColor.rgb*=.21;
   if(abs(b.y-.57)<.087)diffuseColor.rgb=vec3(.045,.032,.025);
`)
 }
 return m
}
// Camera-facing dust wisps trail moving units, independently of simulation RNG.
const wake=instances(new T.PlaneGeometry(1,1),1250,new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`varying vec2 t;varying float alpha;void main(){
 vec4 p=viewMatrix*instanceMatrix[3];t=uv;alpha=instanceMatrix[2].z;
 p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
 gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec2 t;varying float alpha;
 float hash(vec2 v){return fract(52.982*fract(.067*v.x+.00583*v.y));}
 float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){float d=length(t-.5);float p=.45*n(t*5.)+.35*n(t*14.)+.2*n(t*33.);
 gl_FragColor=vec4(.92,.8,.59,alpha*(1.-smoothstep(.0,.5,d))*p);}`}))
const sparks=instances(coneG,840,new T.MeshBasicMaterial({color:new T.Color(4.5,1.6,.33)}))
function put(o,x,y,z,w,h,d,yaw=0,rx=0){
 obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,yaw,0,'YXZ');obj.updateMatrix();o.setMatrixAt(o.count++,obj.matrix)
}

// Timber works are merged once. Only carts and their hinges move.
const oak=0x6d4026,lightOak=0xad7647,iron=0x282527,straw=0xc8a068
const carts=[]
const binding=new T.TorusGeometry(.321,.017,7,22)
function makeWorks(m){
 if(m===1){
  for(const x of barricades){
   for(let j=0;j<=5;j++){
    const u=x-5+j*2
    for(const s of [-1,1]){
     solid(cylG,u+s*.062,.67,9,.066,1.85,.066,oak,-s*.54)
     solid(coneG,u+s*.062,1.535,9-s*.522,.067,.17,.067,lightOak,-s*.54)
     for(let n=-1;n<=1;n++)solid(cylG,u+s*.062,.7+n*.04,9-s*.01,.077,.029,.077,straw,-s*.54)
    }
    for(let n=-2;n<=2;n++)solid(binding,u+n*.032,1.03,9,.86,.66,1,n%2?0xab7841:0xd4a46d,0,pi/2,.072*n)
    for(const s of [-1,1])solid(binding,u,1.023,9,1.13,.55,1,straw,0,pi/2,s*.91)
   }
   for(const h of [.45,1.03])for(const s of [-1,1])solid(cylG,x,h,9+s*(h-.59)*.6,.068,10.54,.067,s===1?lightOak:oak,0,0,pi/2)
  }
 }
 if(m!==2)return
 for(const x of ladders){
  for(const s of [-1,1])solid(cylG,x+s*.462,3.25,3.345,.073,6.97,.073,oak,-.312)
  for(let j=0;j<16;j++){
   const y=.24+j*.41,z=4.39-y*.322
   solid(cylG,x,y,z,.048,1.12,.048,lightOak,0,0,pi/2)
   for(const s of [-1,1])solid(cylG,x+.463*s,y,z,.091,.108,.091,j%3?straw:iron,-.312)
  }
 }
 for(const x of [-42.5,-24,-7.5,7.5,24,42.5]){
  for(let i=0;i<24;i++)box(x,5.86-i*.25,-1.94-i*.305,3.52,.29,.34,i%2?lightOak:oak)
  for(const s of [-1,1])for(const h of [-.25,.65])box(x+s*1.7,3+h,-5.47,.17,.22,9.48,oak,-.688)
 }
}
function timberMesh(){
 const o=new T.Mesh(finish(),oakFinish);o.castShadow=o.receiveShadow=true;return o
}
const wheelG=new T.CylinderGeometry(1,1,1,24)
function buildCart(x){
 const frame=new T.Group()
 for(let i=-2;i<=2;i++){
  box(i*.88,.68,0,.32,.39,5.42,oak)
  box(i*.88,5.71,0,.25,.32,5.3,oak)
 }
 for(let i=0;i<16;i++)box(0,5.92,-2.44+i*.325,4.21,.15,.311,i%3?lightOak:oak)
 for(const s of [-1,1]){
  for(const z of [-2.42,0,2.42]){
   box(s*1.92,4,z,.26,7.07,.25,oak)
   for(let j=0;j<5;j++)solid(cylG,s*2.088,1.14+j*1.54,z,.049,.057,.049,0xc79b5c,0,0,pi/2)
   for(let j=0;j<5;j++)box(s*1.92,1.14+j*1.54,z,.31,.16,.31,iron)
  }
  for(let j=0;j<3;j++){
   box(s*1.91,1.17+j*2.22,0,.26,.2,5.12,lightOak)
   for(let k of [-1,1])box(s*1.91,2.25+j*2.22,k*1.19,.12,.17,3.26,oak,k*.74)
  }
  for(let j=0;j<19;j++){
   const y=1.12+j*.321
   if(j!==16)box(s*1.786,y,0,.135,.302,4.94,j%4?0x835235:0x946849)
   if(j<15)box(0,y,2.44*s,3.92,.306,.18,j%4?0x926443:oak)
  }
  for(const h of [-.24,.76])box(s*1.69,3+h,5.6,.17,.19,8.52,oak,pi/4)
  for(let j=0;j<6;j++)box(s*1.69,6.28-j,2.65+j,.13,1.32,.14,oak)
  for(const z of [-1.22,1.22]){
   box(s*2.071,5.81,z,.09,2.83,1.12,0x133b4e)
   for(const h of [4.56,7.03])box(s*2.124,h,z,.03,.091,1.14,straw)
   box(s*2.124,5.94,z,.037,.55,.55,0xe8be73,.785)
   box(s*2.153,5.94,z,.04,.29,.29,0x133b4e,.785)
  }
 }
 for(let j=0;j<22;j++)box(0,5.88-j*6/22,2.73+j*6/22,3.45,.21,.293,j%2?lightOak:0x916240)
 for(const z of [-1.91,0,1.91])solid(cylG,0,.75,z,.157,4.94,.157,iron,0,0,pi/2)
 for(const side of [-1,1]){
  for(let j=0;j<7;j++){
   const y=1.2+j*.92
   for(const k of [-1,1]){
    const z=2.42*k
    box(side*1.93,y,z,.32,.15,.34,iron)
    for(const i of [-1,0,1])solid(cylG,side*1.93,y+.13+i*.045,z,.222,.039,.222,straw)
   }
  }
  box(side*1.64,6.6,0,.14,.18,5.5,oak)
  solid(cylG,side*1.84,7.17,-2.68,.26,.33,.26,iron,0,0,pi/2)
 }
 frame.add(timberMesh())
 const wheels=[]
 for(const s of [-1,1])for(const z of [-1.91,0,1.91]){
  solid(wheelG,0,0,0,.745,.36,.745,iron,0,0,pi/2)
  solid(wheelG,.03*s,0,0,.656,.38,.656,oak,0,0,pi/2)
  solid(cylG,.15*s,0,0,.18,.47,.18,iron,0,0,pi/2)
  for(let i=0;i<4;i++)box(s*.235,0,0,.048,1.29,.084,lightOak,i*pi/4)
  const wheel=timberMesh()
  wheel.position.set(2.21*s,.75,z)
  wheels.push(wheel);frame.add(wheel)
 }
 const hinge=new T.Group()
 for(let j=0;j<11;j++)box(0,-.08,-.155-j*.3,3.64,.154,.291,j%2?lightOak:oak)
 for(const s of [-1,1])box(s*1.47,-.13,-1.65,.14,.19,3.33,iron)
 hinge.add(timberMesh());hinge.position.set(0,6,-2.6)
 frame.add(hinge);frame.position.x=x;scene.add(frame)
 const ropes=[-1,1].map(side=>{
  const rope=new T.Mesh(new T.CylinderGeometry(.041,.041,1,8),new T.MeshStandardMaterial({color:straw}))
  frame.add(rope);return rope
 })
 carts.push({frame,hinge,wheels,ropes})
}
function moveWorks(){
 if(mode===2&&!carts.length)towerAxes.forEach(buildCart)
 for(const {frame,hinge,wheels,ropes} of carts){
  frame.visible=mode===2
  for(const wheel of wheels)wheel.rotation.x=(cartZ()-16)/.745
  frame.position.z=cartZ();hinge.rotation.x=(1-bridge())*pi/2
  ropes.forEach((rope,i)=>{
   const a=new V(i?1.84:-1.84,7.17,-2.68)
   const b=new V(a.x,0,-3.11).applyQuaternion(hinge.quaternion).add(hinge.position)
   rope.scale.y=a.distanceTo(b);rope.position.lerpVectors(a,b,.5)
   rope.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
  })
 }
}
// Two instanced banner fabrics. Emblems are drawn once, then deformed in the wind.
function standard(red){
 const c=document.createElement('canvas');c.width=256;c.height=640
 const g=c.getContext('2d')
 g.fillStyle=red?'#c92e1b':'#ffcc26';g.fillRect(0,0,256,640)
 g.fillStyle=g.strokeStyle=red?'#fff5db':'#261f16'
 if(red){
  g.font='bold 212px SimSun,serif';g.textAlign='center';g.fillText('火',128,277)
  for(let i=0;i<3;i++)g.fillRect(42,415+i*37,172,16)
 }else for(const y of [125,320,515]){
  g.lineWidth=11;g.beginPath();g.arc(128,y,84,0,pi*2);g.stroke()
  for(let i=0;i<5;i++){
   const t=i*pi*.4;g.beginPath();g.arc(128+Math.sin(t)*43,y-Math.cos(t)*43,23,0,pi*2);g.fill()
  }
  g.beginPath();g.arc(128,y,12,0,pi*2);g.fill()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  s.uniforms.wind=wind
  s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float t=wind*5.+instanceMatrix[3].x*.7+uv.x*3.-uv.y*7.;
   transformed.z+=uv.x*(sin(t)*.097+.027*sin(t*2.8));
   transformed.y-=.046*uv.x*uv.x*(1.+.52*sin(t));
   transformed.x+=.08*(1.-uv.y)*sin(t*.5);`)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb*=.89+.14*cos(vMapUv.x*21.+vMapUv.y*5.)+.042*sin(vMapUv.y*1346.);`)
 }
 const f=instances(new T.PlaneGeometry(1,1,10,14),180,mat);f.castShadow=true;return f
}
const goldFlags=standard(false),redFlags=standard(true)
function backFlag(a,y){
 const rider=a.role===3,red=!!a.team
 if(red?(!rider&&a.id%12):a.role===4||a.id%7)return
 const angle=rider?a.yaw+pi/2:a.yaw
 const x=a.x-Math.sin(a.yaw)*.32,z=a.z-Math.cos(a.yaw)*.32
 const w=rider?.57:.78,h=w*2.5
 put(poles,x,y+1.48+h/2,z,.019,1.12+h,.019)
 put(red?redFlags:goldFlags,x+w*.5*Math.cos(angle),y+2+h/2,z-w*.5*Math.sin(angle),w,h,1,angle)
}
const fumes=instances(new T.PlaneGeometry(1,1),400,new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 vertexShader:wake.material.vertexShader,
 fragmentShader:wake.material.fragmentShader.replace('vec4(.92,.8,.59,alpha*(1.-smoothstep(.0,.5,d))*p)','vec4(vec3(.63,.61,.575)+p*.34,alpha*(1.-smoothstep(.06,.46,d+.24*(.52-p)))*(.45+p))')
}))
const flares=instances(new T.PlaneGeometry(1,1),80,new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:wake.material.vertexShader,
 fragmentShader:`varying vec2 t;varying float alpha;void main(){float d=length(t-.5);gl_FragColor=vec4(1.,.38+.6*exp(-d*9.),.057+.7*exp(-d*10.),alpha*(1.-smoothstep(.02,.5,d)));}`
}))
function smoke(){
 for(const c of clouds){
  const k=c.age
  if(k<.14)put(flares,c.x,c.y,c.z-.16,1.04,.86,1.8-k*10)
  for(let j=0;j<5;j++){
   const t=k-j*.032
   if(t<0)continue
   const q=c.seed+j*2.43
   const u=.32+Math.sqrt(t)*2.14+t*.78
   put(fumes,c.x+t*.54+Math.cos(q)*u*.22,c.y+t*1.08+Math.sin(q)*u*.24,c.z-Math.min(1,t*4)*(1.62-j*.34)-t*.4,u*1.28,u,.57*(1-t/3.6)**2)
  }
 }
}

// Coordinates shared by route following, static structures and the short replays.
const ladders=[-44,-41,-9,-6,6,9,41,44]
const towerAxes=[-24,24]
const routes=[...ladders,...towerAxes.flatMap(x=>[x-.83,x+.83])]
const rampX=x=>Math.sign(x)*(Math.abs(x)>36?42.5:Math.abs(x)>16?24:7.5)
const cartZ=()=>16-9*clamp(time/7,0,1)
const bridge=()=>clamp((time-7)/1.65,0,1)
const barricades=[-26,-13,0,13,26]
let battleStats,clouds,lanes
function deploy(){
 battleStats={ladder:0,tower:0,ladderInside:0,towerInside:0,wallHits:0,gateHits:0,volleys:0,gunHits:0}
 clouds=[];lanes=routes.map(()=>({next:0,exit:0,count:0}))
 if(!mode)return
 const number=[0,0],bows=[0,0],horses=[0,0]
 for(const a of roster){
  const t=a.team,foot=a.role<2
  let n=foot?number[t]++:a.role===2?bows[t]++:horses[t]++
  if(mode===1){
   if(t===0){
    // Five staggered companies, deployed directly behind the palisades.
    if(foot&&n<50){
     a.role=4;a.gun=n;a.x=barricades[n/10|0]+(n%10-4.5)*.99;a.z=10.15
     a.cool=2.36+(n%10)*.044+(n/10|0)*.081
     a.clip=a.want='aim';a.anim=spawnAnim(e=>queueStrike(a,e),path('aim'))
     a.anim.step(.6*rand(),a)
    }else if(foot){
     n-=50;a.x=(n%50-24.5)*1.23;a.z=12.4+Math.floor(n/50)*1.19
    }else if(a.role===2){
     a.x=(n%36-17.5)*1.67;a.z=24+Math.floor(n/36)*1.24
    }else{
     a.x=(n%2?1:-1)*(34.6+(n>>1)%5*1.95);a.z=14+Math.floor(n/10)*3
    }
   }else{
    if(foot&&n<56){a.role=3;a.hp=145;n+=40}
    if(a.role===3){
     a.x=(n%24-11.5)*3.05+between(-.42,.42)
     a.z=-30-Math.floor(n/24)*4.5+between(-2,2)
    }else if(a.role===2){
     a.x=(n%36-17.5)*1.76;a.z=-52-1.5*Math.floor(n/36)
    }else{
     n-=56;a.x=(n%40-19.5)*1.73;a.z=-41-Math.floor(n/40)*1.57
    }
   }
   a.home=a.x
   continue
  }
  if(!t){
   if(foot&&n<336){
    a.lane=n<192?n%8:8+(n-192)%4
    a.route=a.lane<8?'ladder':'tower'
    a.phaseName='line'
    const j=n<192?n>>3:(n-192)>>2
    a.x=routes[a.lane];a.z=(n<192?8:25)+j*1.09
   }else if(foot){
    a.route='gate';a.file=(n-336)%8
    a.x=(a.file-3.5)*.89;a.z=8+Math.floor((n-336)/8)*1.17
   }else if(a.role===3){
    a.route='reserve';a.x=(n%2?1:-1)*(12+((n>>1)%5)*1.9);a.z=25+Math.floor(n/10)*2.8
   }else{
    a.x=(n%2?1:-1)*(11.2+Math.floor(n/2)%18*1.24);a.z=13+Math.floor(n/36)*1.32
    if(Math.abs(Math.abs(a.x)-24)<3)a.x+=Math.sign(a.x)*8
   }
  }else if(a.role===2||foot&&n<36){
   a.onWall=true;a.y=6
   const k=n%36,side=k<18?-1:1,slot=k%18
   a.x=side*(slot<4?5.35+slot*1.38:slot<12?19.35+(slot-4)*1.56:40.35+(slot-12)*1.59)
   a.z=foot?.09:n<36?1.18:-1.38
   a.zone=rampX(a.x)
  }else{
   if(foot)n-=36
   a.x=foot?(n%36-17.5)*2.03:(n%20-9.5)*3.62
   a.z=foot?-5-Math.floor(n/36)*1.45:-16-Math.floor(n/20)*2
  }
 }
}
function stepQueues(){
 for(const lane of lanes)lane.count=0
 for(const a of roster)if(a.hp&&a.phaseName==='line')a.slot=lanes[a.lane].count++
}
function face(a,x,z){a.yaw=Math.atan2(x-a.x,z-a.z)}
function march(a,x,z,v,dt){
 move(a,x,z,v,dt)
 a.want=v<2.6?'walk':a.role===1?'charge':'run'
}

function engage(a,b,key){
 face(a,b.x,b.z)
 if(time>=a.cool&&a.clip!==key){commit(a,b,key);a.cool=time+clips[key].n/60+between(.08,.66)}
 else a.want=a.role===1?'pike':'ready'
}
function commit(a,b,key){
 a.want=key
 const fine=a.precision===0&&a.role<2&&!a.y&&!b.gate&&b.role!==3&&!b.y
 a.strike={key,target:b,instance:a.anim.instance+1,fine}
 // The target can leave the near band before the scheduled marker. Keep
 // its physical sample until the last possible blade frame as well.
 if(fine&&b!==champion)b.contactThrough=Math.max(b.contactThrough??0,tick+Math.ceil((hitFrames[key]+6)/1.8)+2)
}
function queueStrike(a,event){
 const act=a.strike
 if(!act||act.instance!==a.anim.instance||act.key!==event.key||!consumeStrike(act))return
 events.push([a,event.key,act.target,act.instance])
}
function gunEvent(a,b){
 fieldSound('gun',a,.105,1.85,74)
 battleStats.volleys++
 clouds.push({x:a.x,z:a.z-1.35,y:1.59,age:0,seed:a.phase})
 if(!b.hp||b.z>a.z||dist(a,b)>64||Math.abs(b.x-a.x)>3.8)return
 if(rand()<.71){strike(a,b,'volley');battleStats.gunHits++}
}
function spaceWall(){
 const groups=new Map()
 for(const a of roster){
  if(!a.onWall||!a.hp)continue
  if(!groups.has(a.zone))groups.set(a.zone,[])
  const group=groups.get(a.zone)
  for(const b of group){
   let dx=a.x-b.x,dz=a.z-b.z
   if(!dx&&!dz)dx=.001
   const d=dx*dx+dz*dz
   if(d>=.64)continue
   const f=.36*(.8/Math.sqrt(d)-1)
   a.x+=dx*f;a.z+=dz*f;b.x-=dx*f;b.z-=dz*f
  }
  group.push(a)
 }
 for(const [x,g] of groups)for(const a of g){
  const half=Math.abs(x)===24?7.9:3.2
  a.x=clamp(a.x,x-half,x+half);a.z=clamp(a.z,-1.96,1.69)
 }
}

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const hitFrames={volley:3,light:20,chain:18,heavy:27,flip:17,bow:62,cut:28,stab:36}
const falls=['fallBack','fallForward','fallSide']
const leaf=s=>s.split('/').pop(),path=k=>(falls.includes(k)?'down/':hitFrames[k]?'act/':['hurt','parry'].includes(k)?'react/':'move/')+k
const states=Object.entries(clips).map(([key,c])=>{
 const name=path(key),hit=hitFrames[key]
 return {name,clip:key,duration:c.n/60,loop:name.startsWith('move'),events:hit?[{at:hit/60,key}]:[],
   fade:key==='hurt'?.055:.12}
})
// A repeated order can only open a fresh damage window after the last one ended.
const orders=new Map(states.map(s=>[s.clip,s.name]))
const spawnAnim=compileAnimationController({body:{initial:'move/idle',states,
 select:a=>orders.get(a.want),restart:'ended'}}).single
let roster=[],time=0,mode=0,gateHP=1000,events=[],shots=[],dust=[],manual=false,command='',tick=0,paused=false,rate=1,stats=[],shake=0,freeze=0,result='',log=[],sides=[],counts=[]
const names={fallBack:'倒地',fallSide:'倒地',fallForward:'倒地',light:'中段斩',chain:'连斩',heavy:'上段斩',flip:'燕返',hurt:'踉跄',parry:'弹刀',guard:'格挡',run:'疾跑',idle:'中段架势',back:'后撤',walk:'进步',charge:'持枪冲锋',cut:'挥刀',stab:'突刺',bow:'射箭',ready:'持刀',pike:'持枪'}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const gateTarget={x:0,z:2.4,y:0,gate:true}
function actor(team,role,x,z,y=0){
 const a={id:roster.length,x,z,y,role,team,yaw:team?0:pi,hp:mode?role===3?145:100:240,
  want:mode?(role===1?'pike':'ready'):'idle',cool:rand()*.55,next:rand()*.2,
  target:null,lod:-1,phase:rand()*pi*2,flash:0,speed:0,sequence:0,dead:0}
 a.anim=spawnAnim(e=>queueStrike(a,e),path(a.want));a.clip=a.want
 if(mode)a.anim.step(rand()*.85,{want:a.want})
 roster.push(a)
}
function reset(m){
 for(const key in metrics)metrics[key]=0
 mode=m;time=tick=shake=freeze=0;manual=false;paused=false;rate=1;gateHP=1000;result=command=''
 roster=[];shots=[];events=[];dust=[];log=[];buildLand(m);if(m)stream.reset(18)
 if(!m){
  actor(0,0,-1.15,.18);actor(1,0,1.15,-.18)
  roster[0].yaw=1.73;roster[1].yaw=1.73-pi
 }else for(let team=0;team<2;team++){
  const size=team?400:600
  for(let i=0;i<size;i++){
   let row=i/40|0,col=i%40
   let role=col<2||col>=38?3:row>=(team?8:12)?2:(row+col)%2
   let x=(col-19.5)*1.6+between(-.17,.17),z=(team?-1:1)*(5+row*1.42+between(-.21,.21)),y=0
   if(mode===2){
    if(team&&role===2){const j=Math.floor(i/40)-8;const slot=(col-2)%18
     x=(col<20?-1:1)*(slot<4?5.35+slot*1.38:slot<12?19.35+(slot-4)*1.56:40.35+(slot-12)*1.59)
     z=1.1-2*j;y=6}
    else z+=team?-1:3
   }
   actor(team,role,x,z,y)
  }
 }
 for(const a of roster)if(!mode)a.target=roster[1-a.id]
 deploy();refresh();view(0)
}
function refresh(){
 sides=[0,0];counts=[[0,0,0,0,0],[0,0,0,0,0]]
 for(const a of roster)if(a.hp>0){sides[a.team]++;counts[a.team][a.role]++}
}
function move(a,x,z,s,dt){
 let dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz)
 if(d<.01)return
 const direction=Math.atan2(dx,dz)
 a.yaw+=Math.atan2(Math.sin(direction-a.yaw),Math.cos(direction-a.yaw))*Math.min(1,dt*13)
 const step=Math.min(d,dt*s)
 a.x+=step*dx/d;a.z+=step*dz/d;a.speed=s
}
function locked(a){
 return (hitFrames[a.clip]||a.clip==='parry'||a.clip==='hurt')&&!a.anim.ended
}
const buckets=createSpatialGrid(3)
function group(){
 buckets.clear()
 for(const a of roster)if(a.hp>0&&!a.y&&free(a))buckets.add(a.x,a.z,a)
}
function free(a){
 return mode===2?(!a.phaseName||a.phaseName==='inside')&&!(a.route==='reserve'&&gateHP):a.role!==4
}

function separate(a,dt){
 if(a.y||!a.hp||!free(a))return
 let dx=0,dz=0
 buckets.visit(a.x,a.z,3,b=>{
   const u=a.x-b.x,v=a.z-b.z,r=u*u+v*v,l=(a.role===3||b.role===3)?1.28:.87
   if(!r||r>=l*l)return
   const f=(l/Math.sqrt(r)-1)*.31
   dx+=u*f;dz+=v*f
 })
 a.x+=dx;a.z+=dz
 for(const h of [player,enemy]){
  if(!h.hp)continue
  const x=a.x-h.at.x,z=a.z-h.at.z,r=Math.hypot(x,z)
  const target=a===challenger?1.12:a.role===3?2.04:1.72
  if(r>.001&&r<target){a.x+=x/r*(target-r)*.67;a.z+=z/r*(target-r)*.67}
 }
 if(mode===1&&Math.abs(a.z-9)<.73){
  const fence=barricades.find(x=>Math.abs(a.x-x)<5.15)
  if(fence!==undefined){
   const sign=a.x>=fence?1:-1
   a.x+=sign*dt*(a.role===3?3.9:2.6)
   a.z=a.z>=9?9.74:8.26
  }
 }
 if(mode===2&&Math.abs(a.z)<3.04&&(gateHP>0||Math.abs(a.x)>3.52))a.z=(gateHP>0?(a.team?-1:1):Math.sign(a.z)||1)*3.04
}
function burst(x,y,z,n){
 for(let i=0;i<n&&dust.length<800;i++)dust.push({x,y,z,t:between(.15,.42),u:between(-3,3),v:between(1,4),w:between(-3,3)})
}
function strike(a,b,key,override=0,instance=a.anim?.instance){
 if(b===champion){return woundPlayer(a)}
 if(!b||b.hp<=0)return
 if(mode===2&&a.onWall&&b.onWall&&key!=="bow")battleStats.wallHits++
 if(mode===2&&!a.onWall&&!b.gate&&a.z*b.z<0&&key!=="bow"&&(gateHP>0||Math.abs(a.x)>3.55||Math.abs(b.x)>3.55))return
 if(b.gate){
  if(gateHP>0){battleStats.gateHits++;gateHP=Math.max(0,gateHP-6);burst(a.x,1.1,2.87,10);fieldSound('wood',a,.18,1);if(!gateHP){burst(0,3,2.7,95);cue('splinter',gateTarget,1.45)}}
  return
 }
 const before=b.hp
 if(!mode){
  const guard=b.clip==='guard'
  if(dist(a,b)>2.55)return
  applyDamage(b,guard?4:key==='heavy'?42:30)
  b.want=guard?'parry':'hurt';b.next=time+(guard?.51:.97)
  b.anim.step(0,b);b.clip=b.want
  log.unshift((a.team?'赤备':'苍羽')+' · '+names[key]+(guard?'  格挡':'  命中'))
  log.length=Math.min(3,log.length)
  burst((a.x+b.x)/2,1.13,(a.z+b.z)/2,guard?42:24)
  shake=.078;freeze=.062
 }else{
  applyDamage(b,override|| (key==='volley'?76:key==='bow'?19:a.role===3?40:27))
  fieldSound(b.hp?'armor':'fall',b,.102,.78,63)
  burst(b.x,b.y+1,b.z,3)
 }
 if(combatTrace)recordExchange(combatTrace,a.id==null?Math.round(clock/step):tick,a.id==null?120:30,a.id==null?a.team:'soldier-'+a.id,'soldier-'+b.id,
  {instance},{part:key},b.want==='parry'?'block':'hit',before-b.hp)
 if(!b.hp){
  b.dead=time;b.speed=0;b.target=null
  if(b.phaseName==='climb'||b.phaseName==='ramp'||b.phaseName==='descend'){
   b.drop=b.y;b.z=b.phaseName==='descend'?-6:Math.max(3.3,b.z)
  }
  b.want=falls[b.id%falls.length]
  b.anim.step(0,b);b.clip=b.want
 }
}
function simulate(dt){
 // A resolved battle still advances outstanding death clips to the terminal frame.
 for(const a of roster)if(!a.hp&&!a.anim.ended){a.anim.step(dt,a);if(a.drop)a.y=Math.max(0,a.drop-4.9*a.anim.time**2)}
 if(result){
  for(const a of roster)if(a.hp>0&&!mode){a.want='idle';a.anim.step(dt,a);a.clip=leaf(a.anim.state)}
  dust=dust.filter(p=>{p.t-=dt;return p.t>0})
  shots.length=0
  return
 }
 time+=dt;tick++
 if(tick%55===1)fieldSound('wind',{x:player.at.x,z:player.at.z-9},1.1,.59)
 if(mode===2&&time<8.65&&tick%18===1)for(const x of towerAxes)fieldSound('creak',{x,z:cartZ()},.53,1.85,70)
 if(mode===2){stepQueues();spaceWall()}
 if(mode)group()
 const soldier=formationStep({mode,roster,champion,challenger,tick,time,gateHP,gateTarget,lanes,routes,battleStats},
   {locked,engage,march,move,commit,cartZ,bridge,rampX})
 clouds=clouds.filter(c=>(c.age+=dt)<3.6)
 for(const a of roster){
  if(!a.hp)continue
  a.speed=0
  soldier(a,dt)
  if(a.role===3&&a.speed>1&&(tick+a.id)%7===0){
   fieldSound('hoof',a,.067,1.2)
   if((a.x-player.at.x)**2+(a.z-player.at.z)**2<100)markStep(a,a.yaw,true)
  }
  if(mode)separate(a,dt)
  const pace=a.phaseName==='climb'||a.role===4?1:mode?(a.want==='run'?.76:1)*(.9+.2*a.phase/(2*pi)):1
  a.anim.step(dt*pace,a);a.clip=leaf(a.anim.state)
  if(mode)updatePrecision(a)
 }
 if(!mode){
  // Constrain both actors together so retreat cannot drive the duel into the scenery.
  for(const axis of ['x','z']){
   const center=(roster[0][axis]+roster[1][axis])*.5
   const shift=clamp(center,-.9,.9)-center
   for(const a of roster)a[axis]+=shift
  }
 }
 // Hold the same victim and animation instance across the authored marker.
 // A missed close swing never falls back to a radius hit.
 for(const [a,k,b,instance] of events){
  if(!b||!a.hp)continue
  if(k==='volley'){gunEvent(a,b);continue}
  if(k==='bow'){
   const d=dist(a,b)
   shots.push({a,b,instance,targetId:b.id,x:a.x,y:a.y+1.47,z:a.z,tx:b.x,ty:b.y+1,tz:b.z,age:0,life:.35+d/27})
  }else if(a.strike.fine){
   a.physicalStrike={instance,b,k,until:hitFrames[k]+6}
  }else if(b.gate||dist(a,b)<(a.role===0?2.55:3.1))strike(a,b,k)
 }
 const contacts=[]
 for(const a of roster)if(a.physicalStrike){
  const {b,k,instance,until}=a.physicalStrike
  if(!a.hp||!b.hp||a.anim.instance!==instance||a.anim.time*60>until){a.physicalStrike=null;continue}
  const contact=swept(a,b)
  if(!contact)continue
  a.physicalStrike=null
  contacts.push({a,b,k,instance,t:contact.t})
 }
 contacts.sort((l,r)=>l.t-r.t||l.a.id-r.a.id)
 for(const {a,b,k,instance} of contacts){
  if(a.hp&&b.hp&&a.anim.instance===instance)strike(a,b,k,0,instance)
 }
 events.length=0
 shots=shots.filter(f=>{
  f.age+=dt
  const landed=landProjectile(f,f.age,f.b,1.9)
  if(landed===null)return true
  if(landed)strike(f.a,f.b,'bow',0,f.instance)
  return false
 })
 dust=dust.filter(p=>{p.t-=dt;p.x+=dt*p.u;p.y+=dt*p.v;p.z+=dt*p.w;p.v-=10*dt;return p.t>0})
 refresh()
 if(!sides[0]||!sides[1])result=sides[0]?(mode===1?'金纹军胜':'苍羽军胜'):'赤备军胜'
 
}
const limits=deformationThresholds(D.meshes.slice(2).map(m=>m.error),2.45)
let bodies=0,fallen=0
function draw(focus){const radius=5;moveWorks()
 grassPatch.visible=!ink.value&&quality>0
 sky.position.copy(camera.position)
 door.position.y=gateHP?3:-4
 const props=[shadows,banner,poles,bolts,sparks,wake,goldFlags,redFlags,fumes,flares]
 for(const o of props)o.count=0
 for(const b of batches)b.g.instanceCount=0
 smoke()
 const focal=innerHeight/(2*Math.tan(camera.fov*pi/360))
 stats=troops.map(()=>0)
 const visible=[]
 bodies=fallen=0
 for(const a of roster){
  if(!a.hp&&a.anim.ended)fallen++
  point.set(a.x,a.y+1,a.z).applyMatrix4(camera.matrixWorldInverse)
  if(mode&&(point.z>3||Math.abs(point.x)>-point.z*camera.aspect*.4+3||Math.abs(point.y)>-point.z*.4+3))continue
  // Keep the lens clear of nearby helmets and horses when passing through a crowd.
  if(point.lengthSq()<(a.role===3?11.56:2.25))continue
  // Hide only foreground actors occluding the player or the locked target.
  if(blocksHero(a,player)||enemy.hp&&blocksHero(a,enemy))continue
  if(!a.y&&((a.x-player.at.x)**2+(a.z-player.at.z)**2<.65||
     enemy.hp&&(a.x-enemy.at.x)**2+(a.z-enemy.at.z)**2<.65))continue
  a.viewDepth=Math.max(.1,-point.z)
  a.range=point.lengthSq()
  visible.push(a)
 }
 visible.sort((a,b)=>a.range-b.range)
 for(const a of visible){
  let {x,z,yaw,role,team}=a
  const mount=role===3,dead=!a.hp
  if(dead)bodies++
  let y=a.y,model=a
  const age=dead?a.anim.time:0
  if(mount){
   const mov=a.speed>0
   const base=dead?38:mov?24:0,period=dead?58:mov?14:24
   const t=dead?age*30:a.phase*3.8+time*(mov?29:15)
   const {row:i,next:j,weight:f}=samplePoseRows(displayRows,{first:base,n:period},t,{loop:!dead})
   stable.push(a,0,horseStart+i,horseStart+j,f)
   const height=D.horse.height[i]*(1-f)+D.horse.height[j]*f
   const release=dead?Math.min(1,age/.85):0
   y+=(height-.50)*(1-release)
   if(dead){
    const slide=release*1.13
    model={team,x:x+slide*Math.cos(yaw),z:z-slide*Math.sin(yaw),yaw}
   }
  }
  if(mode&&a.speed>2.5&&!a.y&&!dead&&!result&&(mount||a.id%4===0)){
   const count=mount?5:1
   for(let j=0;j<count;j++){
    const age=(time*1.57+a.phase+j/count)%1
    const behind=.32+age*a.speed*.59
    const drift=Math.sin(a.phase+j*8)*(.21+.3*age)
    put(wake,x-Math.sin(yaw)*behind+drift,.24+.53*age,z-Math.cos(yaw)*behind,1.22+age*2,.75+age*1.35,(mount?.55:.15)*Math.sin(age*pi))
   }
  }
  const flat=dead?Math.min(1,age):0
  put(shadows,x+.05,a.y+.023,z+.08,mount?.89:.64,1,mount?1.62:.55+flat*.69,yaw)
  if(dead&&mount)put(shadows,model.x,.022,model.z,.56,1,1.02,yaw)
  if(!mode){
   for(const b of eliteGear[team].katana[0])b.push(a,0,team,team,0)
   stats[0]++
  }else{
   const pixels=focal/a.viewDepth*.67
   let level=animationLOD(pixels,limits,a.lod,.058)
   if(!level&&stats[0]>=10)level=1
   a.lod=level;stats[level]++
   const prev=level<3&&a.anim.previous
   const previous=prev?samplePoseRows(displayRows,clips[leaf(prev.state)],prev.time*60).row:null
   const {row,next,weight:w}=samplePoseRows(displayRows,clips[a.clip],a.anim.time*60,{
    stride:level===troops.length-1&&!a.anim.ended?4:1,interpolate:level<2,previous,weight:a.anim.weight})
   const type=(!dead||age<.46)&&a.phaseName!=='climb'?soldierArms[role]:'empty'
   const pieces=uniformsByRole[a.id%3===1?'alternate':'regular'][type][level]
   for(const b of pieces)b.push(model,y,row,next,w,b===pieces[0]&&mount&&(!dead||age<.4))
   if(!dead&&mode===1&&a.range>15)backFlag(a,y)
   else if(a.range>19&&!dead&&a.id%8===0&&a.role!==3&&a.phaseName!=='climb'){
    put(poles,x-Math.sin(yaw)*.27,y+1.8,z-Math.cos(yaw)*.27,.017,1.7,.017,yaw)
    put(banner,x-Math.sin(yaw)*.27+.19*Math.cos(yaw),y+2.08,z-Math.cos(yaw)*.27-.19*Math.sin(yaw),.38,.98,.036,yaw)
    banner.setColorAt(banner.count-1,color.set(team?0xbd2314:0x006588))
   }
  }
 }
 for(const f of shots){
  const u=f.age/f.life,dx=f.tx-f.x,dz=f.tz-f.z,h=f.life*2.85
  put(bolts,f.x+dx*u,f.y+(f.ty-f.y)*u+4*u*(1-u)*h,f.z+dz*u,.014,.014,.82,Math.atan2(dx,dz),-Math.atan2(f.ty-f.y+4*h*(1-2*u),Math.hypot(dx,dz)))
 }
 for(const p of dust)put(sparks,p.x,p.y,p.z,.010,.154,.010,Math.atan2(p.u,p.w),pi*.5-p.v*.28)
 for(const o of props){o.visible=o.count>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
 for(const b of batches){b.body.needsUpdate=b.motion.needsUpdate=true}
 const extent=mode?(quality>=2?21:16):9
 const sc=sun.shadow.camera
 if(sc.right!==extent){Object.assign(sc,{left:-extent,right:extent,bottom:-extent,top:extent,near:.1,far:250});sc.updateProjectionMatrix()}
 sun.target.position.copy(focus);sun.position.copy(focus).addScaledVector(sunDir,36)
 wind.value=time
 sun.castShadow=true
}

// Bridge between the two simulation rates.
let challenger=null,threatAt=0,kills=0,substep=0,gateDamage=0
const champion={x:0,y:0,z:0,hp:0,team:0}
function blocksHero(a,h){
 const c=camera.position,p=h.at
 const dx=p.x-c.x,dz=p.z-c.z
 const u=((a.x-c.x)*dx+(a.z-c.z)*dz)/Math.max(.001,dx*dx+dz*dz)
 if(u<0||u>1||a.y+2.2<c.y*(1-u))return false
 return (c.x+dx*u-a.x)**2+(c.z+dz*u-a.z)**2<(a.role===3?2.56:1.17)
}
function canReach(a){
 if(mode===1){
  if((a.z-9)*(player.at.z-9)>=0)return true
  return barricades.every(x=>Math.abs(player.at.x-x)>5.2)
 }
 return a.z*player.at.z>=0||(!gateHP&&Math.max(Math.abs(a.x),Math.abs(player.at.x))<3.6)
}
function woundPlayer(a){
 if(!player.hp||player.safe||time<threatAt||dummy||!canReach(a)||dist(a,champion)>(a.role?2.6:1.96))return
 const dir=player.at.clone().sub(new V(a.x,0,a.z)).normalize()
 const blocked=guardFacing(['guard','block'].includes(player.kind),-dir.dot(forward(player.yaw)),.22)
 const spot=player.at.clone().addScaledVector(dir,-.28);spot.y=1
 resolve({a:{hp:0,soldier:'soldier-'+a.id,team:a.team,sequence:a.anim.instance},b:player,dir,blocked,big:false,damage:12,point:spot,zone:'步兵'})
 threatAt=time+1.25
}
function focusThreat(){
 Object.assign(champion,player.at,{hp:player.hp})
 challenger=chooseThreat(roster,champion,challenger,!dummy&&player.hp&&time>=threatAt,enemy.hp,
   {free,locked,canReach})
}
function touch(a,p,r){
 const zone={p,r,n:'兵'}
 for(let i=0;i<a.blades.length;i++){
  const b=a.blades[i]
  const hit=sweep(a.old[i]||b,b,p,zone,a.arm.radius)
  if(hit)return hit.point
 }
}
function cleave(a){
 if(!a.active||!a.hp)return
 const power=a.arm.damage*a.form.power*(a.heavy?1.54:1)*(1+.41*a.level)
 if(!a.team&&mode===2&&gateHP&&!a.touched.has('gate')&&Math.abs(a.at.x)<4.4&&a.at.z<5.4){
  for(let x=-3.9;x<=3.91;x+=.39){
   let p
   for(const h of [.4,1,1.6,2.2])if((p=touch(a,new V(x,h,2.04),.37)))break
   if(!p)continue
   const damage=Math.min(gateHP,Math.round(power*3))
   gateHP-=damage;gateDamage+=damage;a.touched.add('gate')
   burst(p.x,p.y,p.z,34);feedback='城门  −'+damage;effect('wood',a,p);if(!gateHP)cue('splinter',p,1.45)
   break
  }
 }
 for(const b of roster){
  if(a.touched.size>=4)break
  if(!b.hp||b.team===a.team||b.y||a.touched.has(b.id)||(b.x-a.at.x)**2+(b.z-a.at.z)**2>10)continue
  if(mode===2&&gateHP&&b.z*a.at.z<0)continue
  let p
  if(b.physical){
   metrics.sweeps+=a.blades.length
   const hit=sweepEdges(a.blades,a.old,b.older,b.physical,a.arm.radius)
   if(hit){p=hit.point;metrics.hits++}
  }else for(const y of [.69,1.29])if((p=touch(a,new V(b.x,y,b.z),b.role===3?.57:.36)))break
  if(!p)continue
  a.touched.add(b.id)
  strike({x:a.at.x,z:a.at.z,team:a.team},b,'cut',Math.round(power*2.45),a.anim.instance)
  if(!b.hp&&!a.team)kills++
  burst(p.x,p.y,p.z,8)
  if(!a.team&&a.touched.size===1&&!a.hit){effect('cut',a,p);feedback=b.hp?'击中步兵':'斩兵'}
 }
}
function advance(){
 if(++substep===4){substep=0;focusThreat();simulate(1/30)}
 cleave(player);cleave(enemy)
}
return {
 reset(m){
  challenger=null;threatAt=kills=substep=gateDamage=0
  reset(m)
 },
 advance,draw,get cart(){return cartZ()},get ramp(){return bridge()},
 get precision(){return {...metrics}},
 get counts(){return sides},get guns(){return counts[0][4]},get gate(){return gateHP},
 get kills(){return kills},get damage(){return gateDamage},get shots(){return battleStats.volleys},
 get climbed(){return battleStats.ladder+battleStats.tower}
}
}

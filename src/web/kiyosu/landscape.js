// A continuous verge mask follows the same centre lines as the walk plan.
function land(){
 const mask=canvasMap(1024,(c,s)=>{
  c.fillStyle='#111';c.fillRect(0,0,s,s)
  c.scale(8,8);c.translate(20,114);c.scale(1,-1)
  c.lineJoin=c.lineCap='round'
  for(const [name,w,,col,points] of [...town.paths].reverse()){
   c.beginPath()
   for(const [x,n] of points)c.lineTo(x,n)
   for(const [dw,shade] of [[5,66],[3,123],[1,192],[0,255]]){
    c.strokeStyle='rgb('+[shade,shade,shade]+')';c.lineWidth=w+dw;c.stroke()
   }
  }
  for(const [k,,e,n,a] of town.rows){
   c.save();c.translate(e,n);c.rotate(-a*rad)
   const [,m,d]=town.kits[k]
   c.fillStyle='#ddd';c.fillRect(-m*.9-1,-d*.9-2.1,m*1.8+2,d*1.8+2.9)
   c.restore()
  }
  for(const [x,n,r] of [[44,49,6],[24,55,5],[60,86,4]]){
   c.fillStyle='#fff';c.beginPath();c.arc(x,n,r,0,7);c.fill()
  }
 })
 mask.colorSpace=T.NoColorSpace
 const material=mats.soil.clone()
 material.map=mats.soil.map.clone();material.map.repeat.set(31,31);material.map.needsUpdate=true
 material.normalMap=mats.soil.normalMap.clone();material.normalMap.repeat.set(31,31);material.normalMap.needsUpdate=true
 material.onBeforeCompile=sh=>{
  sh.uniforms.lane={value:mask};sh.uniforms.grass={value:mats.moss.map}
  sh.fragmentShader='uniform sampler2D lane,grass;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
   vec3 dirt=texture2D(map,vMapUv).rgb;
   vec3 moss=texture2D(grass,vMapUv*.86).rgb;
   float clear=smoothstep(.18,.88,texture2D(lane,vMapUv/31.).r+(moss.r-.18)*1.3);
   diffuseColor.rgb*=mix(moss*vec3(.78,1.12,.55),dirt*vec3(1.65,1.41,1.12),clear);
   diffuseColor.rgb*=.89+texture2D(map,vMapUv*.19).r*.54;`)
 }
 // East bank clipped to the river polyline. Plan UVs also address the verge mask.
 const g=new T.BufferGeometry(),pos=[],uv=[],idx=[]
 const bank=[[-3,-14],...town.bank.filter(p=>p[1]<87),[26.7,87]]
 for(const [x,n] of bank){
  const i=pos.length/3
  if(i)idx.push(i-2,i-1,i,i,i-1,i+1)
  for(const e of [x,108]){pos.push(e,0,-n);uv.push((e+20)/128,(n+14)/128)}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
 const ground=new T.Mesh(g,material);ground.receiveShadow=true;scene.add(ground)
 for(let i=1;i<bank.length;i++){
  const [x,n]=bank[i-1],[e,k]=bank[i],L=Math.hypot(e-x,k-n)
  box((x+e)/2,-.64,-(n+k)/2,.37,1.24,L+.5,0xb6a488,'rock',0,-Math.atan2(e-x,k-n))
  for(let j=0;j<L*2;j++){
   const u=rand()
   ball(x+(e-x)*u-.31,-.45,-n-(k-n)*u,range(.4,1.25),range(.44,1.07),.85,0x93876d)
  }
 }
 for(let i=0;i<town.paths[0][4].length-1;i++){
  const [[x,n],[e,k]]=town.paths[0][4].slice(i),L=Math.hypot(e-x,k-n)
  origin((x+e)/2,-(n+k)/2,-Math.atan2(e-x,k-n))
  for(const side of [-1,1]){
   for(let j=0;j<L*1.6;j++){
    const z=range(-L/2,L/2)
    ball(side*range(2.56,3.2),.009,z,range(.07,.31),range(.02,.08),.14,pick([0x8a7965,0x57493d,0x958269]))
   }
 
  }
 }
 origin()
}
land()
const water=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshStandardMaterial({
 color:0x467e7b,roughness:.26,normalMap:mats.soil.normalMap.clone(),normalScale:new T.Vector2(.22,.17)}))
water.material.normalMap.repeat.set(43,78);water.material.normalMap.needsUpdate=true
water.rotation.x=-PI/2;water.position.set(44,-.41,-50);water.receiveShadow=true;scene.add(water)
box(65,-.52,-112,72,1.04,34,0x7c8e57,'moss')
box(64,-.55,-87,75,1.08,.45,0x907858,'rock')
box(64,-.55,-95,75,1.08,.45,0x907858,'rock')
function fence(x,z,X,Z,h=1.35,solid=false){
 const l=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x)
 origin((X+x)/2,(Z+z)/2,a)
 for(let j=0;j<=Math.ceil(l/1.6);j++)wood(l*(j/Math.ceil(l/1.6)-.5),h*.52,0,.124,h*1.04,.124,pine)
 if(solid){
  box(0,h/2,0,l,h,.115,ivory)
  wood(0,h,0,l+.22,.16,.4,dark)
 }else{
  for(let y of [.28,.83])wood(0,h*y,0,l,.08,.095,dark)
  for(let j=-l/2;j<l/2;j+=.19)wood(j,h*.48,0,.085,h*range(.85,1.01),.067,0xa3875f)
 }
 wall(0,0,l,.14);origin()
}
for(const a of [[63,-18,63,-2],[58,-24,73,-24],[74,-25,74,-43],[59,-49,69,-49],
 [83,-22,83,-51],[82,-67,66,-67,1.85,true],[66,-67,63.6,-82,2,true],
 [34,-22,37,-22],[23,-29,32,-29],[26,-47,30,-47],[36,-67,46,-67,1.85,true],
 [46,-67,51,-78,1.85,true],[26,-86,49,-86],[69,-85,85,-85],[8,-1,33,-1]])fence(...a)
function bridge(x,z,w,l,a=0){
 origin(x,z,a)
 for(let i=0;i<Math.ceil(l/.34);i++)wood(0,-.06,-l/2+.17+i*.34,w,.16,.334,oak)
 for(const k of [-1,1]){
  for(let j=-l/2;j<=l/2;j+=1.7)wood(k*w/2,-.13,j,.17,2.22,.17,pine)
  wood(k*w/2,.87,0,.16,.12,l+.1,pine)
  wall(k*w/2,0,.2,l)
 }
 origin()
}
bridge(60,-91,6.2,8.5)
bridge(18.6,-79,2.9,16,PI/2)
for(let j=0;j<27;j++)wood(13,-.065,-49.8-j*.32,9,.16,.31,oak)
for(let j=0;j<5;j++)round(9,.04,-50-j*1.95,.19,1.7,.19,dark,'wood')
for(const n of [51,56]){
 wood(7,-.27,-n,1.32,.22,3.6,oak)
 for(const side of [-1,1]){
  wood(7+side*.67,-.12,-n,.14,.44,3.8,dark)
  wood(7,-.15,-n+side*1.84,1.38,.4,.19,oak)
 }
}
for(let j=0;j<4;j++)bale(16+j*.86,.05,-56.7)
wall(17.3,-56.7,3.65,.62)
for(const x of [44,76]){
 box(x,1.35,-96,26,2.7,.44,ivory)
 wood(x,2.78,-96,26.2,.35,.97,0x424548)
 for(let j=-13;j<14;j+=2)wood(x+j,1.4,-95.76,.16,2.8,.13,dark)
}
origin(60,-96)
for(const k of [-1,1]){
 wood(2.5*k,2.04,0,.47,4.08,.52,dark)
 wood(1.28*k,1.89,-.22,2.45,3.78,.24,pine)
 wood(k*5,3,1,.09,6,.09,dark)
 box(k*5.6,4.39,1,1.13,3.2,.05,0xc48b2d)
 round(k*5.6,4.9,1.06,.63,.04,.63,0x453426,'flat',PI/2)
}
wood(0,3.7,0,8,.5,1,dark);roof(8,4,4,6,true,true);origin()
// Continue the far bank to the mist line, including the land under the trees.
box(-53,-.54,-52,104,1.1,230,0x9caa6e,'moss')
box(7,-.58,-100,20,1.15,54,0x818e53,'moss')
box(48,-.71,48,120,1.42,69,0xa8b570,'moss')
box(60,-.72,-150,140,1.42,49,0xa8b570,'moss')
box(121,-.71,-50,32,1.42,140,0xa8b570,'moss')
for(let i=0;i<155;i++){
 const n=range(-14,78)
 ball(-1.1,0,-n,range(1,3),range(.6,1.45),range(1.4,4),pick([0x818348,0x9c9c60,0x7e7968]))
}
for(let i=0;i<34;i++){
 const h=range(11,30)
 ball(-range(53,81),-.5,range(-137,44),range(45,82),h,range(44,78),pick([0x536f60,0x536751,0x516e5b]))
}
origin(7,-86);wood(0,2,0,9,4,7,oak);roof(11,9,4,7,false,true);origin()
// The low well, roof and rope sit just off the freight path.
origin(41,-51);wall(0,0,2.1,2.1);shade(0,0,3.5,3.5)
for(let j=0;j<14;j++)for(let k=0;k<3;k++){
 const a=(j+k*.5)*PI/7
 box(Math.sin(a)*.82,.15+k*.28,Math.cos(a)*.82,.356,.275,.28,pick([0x9b9386,0x7e796e,0xaba293]),'rock',0,a)
}
round(0,.42,0,1.57,.1,1.57,0x1d4044)
for(let k of [-1,1])wood(k*.79,1.53,0,.13,2.9,.15,dark)
wood(0,2.32,0,2.14,.13,.15,pine)
round(.05,1.53,0,.035,1.76,.035,0xb8a373)
for(let k of [-1,1])wood(0,2.74,k*.39,2.43,.11,.99,oak,k*.48)
barrel(.75,.68,.21);origin()
tree(37.8,-52.3,7.8,true)
for(const [x,n] of [[35,20],[25,33],[31,46],[17,64],[27,69],[35,82],[42,84],[48,94],[68,87],[79,67],[82,37],[60,37],[59,26],[59,9],[20,3],[12,30],[35,66],[30,26],[66,78],[65,4],[70,24]])tree(x,-n,range(4.2,8.8))
for(let i=0;i<61;i++)tree(i%3?range(-17,-1.6):range(95,104),-range(-10,85),range(6,14))
for(let i=0;i<32;i++)tree(range(10,90),i%2?range(6,14):-range(99,114),range(6,14))
for(let j=0;j<12;j++){
 box(88+j*3,-.02,-42,.27,.22,89,0x97a74a,'moss')
 for(let z=-85;z<0;z+=.54)shape('leaf',88+j*3,.26,z,.75,.79,1,0x99af42,'blade',0,1.1)
}
for(let i=0;i<1850;i++){
 const x=range(14,86),n=range(0,86)
 if(town.paths.some(([,w,,,pts])=>pts.slice(1).some(([u,v],j)=>{
  const [a,b]=pts[j],dx=u-a,dy=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(n-b)*dy)/(dx*dx+dy*dy)))
  return Math.hypot(x-a-t*dx,n-b-t*dy)<w/2+.52
 })))continue
 if(town.rows.some(([k,,a,b])=>Math.abs(x-a)<town.kits[k][1]*.9+.3&&Math.abs(n-b)<town.kits[k][2]*.9+.3))continue
 if(x<town.bank.find(([,y])=>y>=n)[0]-1)continue
 const h=range(.11,.42)
 for(let k=0;k<3;k++)shape('leaf',x,h*.33,-n,h*1.5,h,1,pick([0x92993f,0x849338,0x6a812c]),'blade',0,k*1.1)
}
flush()


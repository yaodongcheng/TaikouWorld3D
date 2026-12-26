// Scene geometry in game units. Separate batches for moving joints and breakable sections.
const standard=opts=>new T.MeshStandardMaterial(opts)
const wood=finishMaterial('weathered_planks',{envMapIntensity:.42})
const iron=standard({color:0x514843,roughness:.49,metalness:.68,envMapIntensity:.65})
const brass=standard({color:0xa27642,roughness:.4,metalness:.68})
const hemp=standard({color:0x9f7951,roughness:1})
const wall=finishMaterial('rock_wall_03',{envMapIntensity:.39})
const tile=standard({color:0x323539,roughness:.66})
const flameWindow=new T.MeshBasicMaterial({color:new T.Color(2.9,1.07,.16)})
function bevel(){
 const s=new T.Shape(),k=.424
 s.moveTo(-k,-k);s.lineTo(k,-k);s.lineTo(k,k);s.lineTo(-k,k);s.closePath()
 const geo=new T.ExtrudeGeometry(s,{depth:.85,bevelSegments:2,bevelThickness:.075,bevelSize:.075,steps:1})
 geo.center()
 const uv=geo.attributes.uv,p=geo.attributes.position,n=geo.attributes.normal
 for(let i=0;i<p.count;i++){
  const axis=Math.abs(n.getY(i))>.7
  uv.setXY(i,(Math.abs(n.getX(i))>.7?p.getZ(i):p.getX(i))*.23+.5,axis?p.getZ(i):p.getY(i))
 }
 return geo
}
const masonry=bevel()
const rockUV=masonry.attributes.uv
for(let i=0;i<rockUV.count;i++)rockUV.setXY(i,rockUV.getX(i)*2,rockUV.getY(i)*.36)
const cube=bevel(),stone=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,12),
 hoop=new T.TorusGeometry(1,.097,8,32).rotateY(pi/2),boltG=new T.SphereGeometry(1,8,6)
function group(parent=scene,p=xyz()){
 const g=new T.Group();parent.add(g);g.position.copy(p);return g
}
function kit(parent){
 const groups=new Map()
 function part(g,m,p,s,rotation=[0,0,0],color){
  if(!groups.has(m))groups.set(m,new Map())
  const batch=groups.get(m)
  if(!batch.has(g))batch.set(g,[])
  const items=batch.get(g)
  const tint=color||new T.Color().setScalar(between(.79,1.19))
  if(rotation.isQuaternion){
   items.push([new M().compose(p,rotation,s),tint])
  }else put(items,p,s,rotation,tint)
 }
 function beam(a,b,r,m=wood,d=r,g=cube){
  const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
  part(g,m,a.clone().lerp(b,.5),xyz(r,a.distanceTo(b),d),q)
 }
 function bar(a,b,r,m=iron){beam(a,b,r,m,r,rod)}
 function board(x,y,z,w,h,d,m=wood,rz=0,rx=0){
  part(m===wood?cube:m===wall?masonry:stone,m,xyz(x,y,z),xyz(w,h,d),[rx,0,rz])
 }
 function flush(){
  for(const [m,geos] of groups)for(const [g,items] of geos)instances(g,m,items,m!==flameWindow,parent)
  groups.clear()
 }
 return {part,bar,beam,board,flush}
}
const frame=group(),pivot=group(frame,xyz(0,5.12,0)),weight=group(pivot,xyz(0,0,-1.45))
function buildEngine(){
 const {board,bar,beam,part,flush}=kit(frame)
 for(const s of [-1,1]){
  const x=s*1.33
  beam(xyz(x,.57,-3.18),xyz(x,.57,3.36),.36,wood,.39)
  for(const j of [-1,1]){
   const a=xyz(x,.53,j*2.87),b=xyz(x*.74,5.3,0)
   beam(a,b,.315,wood,.35)
   beam(xyz(x,.7,j*1.42),xyz(x*.74,5.16,0),.214)
   beam(xyz(x*1.61,.12,j*1.22),xyz(x*.88,3.15,j*1.31),.19)
   for(const t of [.07,.36,.72,.9]){
    const u=a.clone().lerp(b,t)
    beam(a.clone().lerp(b,t-.014),a.clone().lerp(b,t+.014),.374,iron,.4,stone)
    part(boltG,brass,u.clone().add(xyz(s*.192,0,0)),xyz(.035,.042,.042))
   }
   const z=j*2.31
   bar(xyz(-1.93,.56,z),xyz(1.93,.56,z),.114)
   for(const w of [1.61,1.78]){
    part(hoop,wood,xyz(s*w,.56,z),xyz(1.92,.5,.5))
    part(hoop,iron,xyz(s*w,.56,z),xyz(.92,.55,.55))
   }
   for(let l=0;l<6;l++){
    const y=.49*Math.cos(l*pi/6),off=.49*Math.sin(l*pi/6)
    beam(xyz(s*1.69,.56-y,z-off),xyz(s*1.69,.56+y,z+off),.065,wood,.102)
   }
   bar(xyz(s*1.53,.56,z),xyz(s*1.87,.56,z),.163,wood)
   for(let i=0;i<5;i++)bar(xyz(x+s*.19,.8,z+i*.04),xyz(x-s*.19,.8,z+i*.04),.022,hemp)
   bar(xyz(x*.73,5.3,0),xyz(x*1.44,.35,j*3.67),.027,hemp)
  }
  for(const y of [1.53,3.08,4.62]){
   const z=(5.33-y)*.616
   beam(xyz(x*.9,y,-z),xyz(x*.9,y,z),.186)
  }
  board(s*1.045,5.08,0,.5,.72,.74)
  for(const y of [4.82,5.02,5.27])board(s*1.045,y,0,.55,.087,.79,iron)
  for(let j=0;j<7;j++)board(s*.52,.72+j*.094,2.61,.18,.082,.43)
 }
 for(const z of [-2.92,-1.26,0,1.21,2.96])beam(xyz(-1.53,.44,z),xyz(1.53,.44,z),.26)
 for(let i=-4;i<=4;i++)beam(xyz(i*.171,.62,.3),xyz(i*.171,.62,5.27),.165,wood,.101)
 bar(xyz(-1.52,5.12,0),xyz(1.52,5.12,0),.165)
 bar(xyz(-2.04,1.24,2.62),xyz(2.04,1.24,2.62),.086)
 for(let i=-10;i<=10;i++)bar(xyz(i*.041,1.24,2.62),xyz(i*.041+.037,1.24,2.62),.18,hemp)
 for(const s of [-1,1])for(let j=0;j<4;j++){
  const v=xyz(0,Math.cos(j*pi/4)*.48,Math.sin(j*pi/4)*.48),c=xyz(1.47*s,1.24,2.62)
  beam(c.clone().sub(v),c.clone().add(v),.056)
 }
 flush()
 const arm=kit(pivot)
 arm.beam(xyz(0,0,-1.74),xyz(0,0,2.02),.47)
 arm.beam(xyz(0,0,1.62),xyz(0,0,5.93),.294)
 for(let i=-3;i<14;i++){
  const z=i*.452,w=z<2?.49:.33
  arm.board(0,0,z,w,.02+w,.084,iron)
  arm.bar(xyz(-w*.56,0,z),xyz(w*.56,0,z),.037,brass)
 }
 for(const side of [-1,1])arm.bar(xyz(side*.22,.21,-.53),xyz(side*.14,.16,5.91),.022,hemp)
 arm.flush()
 const bin=kit(weight)
 for(let i=-1;i<=1;i+=2){
  bin.beam(xyz(.33*i,0,0),xyz(i*.49,-1.96,0),.156)
  for(let j=0;j<6;j++){
   bin.board(i*.52,-1.04-j*.17,0,.098,.161,1.45)
   bin.board(0,-1.04-j*.17,i*.76,1.14,.161,.1)
  }
  for(const v of [-1,1])bin.board(i*.562,-1.49,v*.59,.083,1.24,.104,iron)
 }
 bin.bar(xyz(-.52,0,0),xyz(.52,0,0),.089)
 bin.board(0,-1.73,0,1.1,.48,1.51,iron)
 for(let i=0;i<24;i++)bin.part(rockShape,rockMat,xyz(between(-.37,.37),between(-1.18,-.92),between(-.54,.54)),xyz(.19,.22,.24),[rand(),rand(),rand()])
 bin.flush()
}
const rockShape=new T.IcosahedronGeometry(1,1)
buildEngine()
const targets=[-17,-5,7].map((x,i)=>({x,z:-43,y:6.25,name:['西垛','关楼','东垛'][i],hits:0,parts:[],light:null}))
const flags=[]
function flag(parent,x,y,z,scale,red=false){
 const mat=new T.MeshStandardMaterial({color:red?0x822b1a:0x283642,side:T.DoubleSide,roughness:.92})
 const geo=new T.PlaneGeometry(1.46*scale,1.03*scale,22,10)
 const raw=geo.attributes.position.array.slice()
 const cloth=new T.Mesh(geo,mat);cloth.castShadow=true;cloth.position.set(x,y,z)
 const map=document.createElement('canvas');map.width=256;map.height=160
 const g=map.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,256,160);g.fillStyle='#948475'
 g.fillRect(0,0,256,8);g.fillRect(0,152,256,8)
 g.globalCompositeOperation='destination-out'
 for(let i=0;i<29;i++){
  const j=rand()*160
  g.beginPath();g.moveTo(256,j);g.lineTo(between(174,250),j+rand()*6);g.lineTo(256,j+rand()*13);g.fill()
 }
 g.globalCompositeOperation='source-over'
 g.strokeStyle='#ffdf8b';g.lineWidth=7;g.beginPath();g.arc(95,80,43,0,tau);g.stroke()
 g.translate(95,80);g.rotate(pi/4);g.strokeRect(-17,-17,34,34)
 mat.color.set(0xffffff)
 g.globalCompositeOperation='source-atop';g.fillStyle=red?'#982d16':'#142437';g.fillRect(-400,-400,800,800)
 g.strokeStyle='#eab866';g.beginPath();g.arc(0,0,42,0,tau);g.stroke();g.strokeRect(-17,-17,34,34)
 mat.map=new T.CanvasTexture(map);mat.map.colorSpace=T.SRGBColorSpace;mat.alphaTest=.42
 parent.add(cloth);flags.push({geo,raw,scale,phase:rand()*tau})
}
function moveFlags(t){
 for(const {geo,raw,scale,phase} of flags){
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const d=raw[i*3]+.73*scale,u=d/scale,h=raw[i*3+1],f=u*5.6-t*4+phase+.7*h
   p.setXYZ(i,d*.91,h-d*.129+.071*d*Math.sin(f),d*(.14+.17*Math.cos(f)+.075*Math.cos(f*2.1)))
  }
  p.needsUpdate=true;geo.computeVertexNormals()
 }
}
function fortify(){
 const b=kit(scene)
 function tower(x,y,z,w,floors){
  b.board(x,y+1,z,w*1.06,3.1,w,wall)
  for(let i=0;i<floors;i++){
   const v=y+2.5+i*2.4,r=w*(1-i*.115)
   b.board(x,v+.92,z,r,2.13,r*.82,wall)
   for(let j=-3;j<=3;j++){
    b.board(x+r*j/7,v+1.14,z+r*.412,r*.094,.67,.09,rand()>.67?flameWindow:tile)
    b.board(x+r*j/7,v+.97,z+r*.423,.099,2.2,.15)
   }
   for(const s of [-1,1]){
    b.board(x,v+2.18,z+r*s*.26,r*1.29,.25,r*.65,tile,0,s*.29)
    b.board(x,v+2,z+r*s*.55,r*1.34,.141,.19)
   }
   for(const sign of [-1,1]){
    for(let j=-9;j<=9;j++)b.board(x+j*r*.066,v+2.31,z+r*sign*.26,.092,.13,r*.641,tile,0,sign*.29)
    b.board(x+sign*r*.631,v+2.77,z,r*.24,.19,.41,tile,sign*.33)
   }
   b.board(x,v+2.77,z,r*1.36,.23,.4,tile)
  }
 }
 for(let i=-47;i<44;i++)for(let j=0;j<7;j++){
  const x=i*1.78+(j%2)*.89-5
  b.board(x+between(-.036,.036), j-1,-44.47,1.73,.974,2.69+rand()*.52,wall,between(-.026,.026))
 }
 for(let i=-28;i<=28;i++){
  const x=i*2.35-5
  if(!targets.some(p=>Math.abs(x-p.x)<3.3))b.board(x,6.09,-43.62,1.67,1.27,1.24,wall)
  if(i%6===2){
   b.bar(xyz(x,5,-43),xyz(x,10,-43),.071,wood);flag(scene,x,9,-43,1.6,true)
  }
 }
 for(const x of [-36,-24,15,29,44])tower(x,4,-45,6,1)
 for(let i=0;i<27;i++){
  const x=i*3.4-54,z=-73+Math.sin(i*.57)*3
  b.board(x,height(x,z)+1,z,3.54,5,3.94,wall)
  if(i%4===0)tower(x,height(x,z),z,5,1)
 }
 tower(-15,height(-15,-76),-76,12.4,4)
 tower(-5,5,-49.8,7.6,1)
 for(const s of [-1,1]){
  b.board(-5+s*3.03,2.94,-42.37,.74,5.87,.84)
  b.board(-5+s*1.42,2.41,-42.66,2.81,5.04,.31)
 }
 b.board(-5,5.28,-42.24,7.9,.64,1.31)
 for(let i=-19;i<20;i++){
  const x=i*2.35-5
  b.board(x,5.27,-42.87,2.33,.32,.47,tile)
  if(i%4===2){
   b.board(x,2.4,-42.78,.55,5.5,.59)
   for(let j=0;j<6;j++)b.board(x,j*.92+.34,-42.73,.61,.114,.74,iron)
   b.board(x,.65,-42.54,1.17,1.39,1.06,wall)
   b.board(x,4.64,-42.41,.34,1.58,.38,wood,0,.73)
   b.board(x,5.04,-42.17,.74,.28,1.85)
  }
 }
 for(let side of [-1,1]){
  const x=-5+side*3.32
  for(let j=0;j<6;j++)b.board(x,j*.89+.43,-41.99,.92,.86,1.21,wall)
  for(let j=0;j<4;j++){
   b.board(x,4.66+.21*j,-41.89,.92+j*.24,.18,1.22+.22*j)
   b.board(x,5.67,-41.58+j*.19,.21,.26,.26,brass)
  }
  b.board(x,5.86,-42.065,2.62,.24,2.65,tile,0,.16)
  for(let j=0;j<4;j++)for(let i=0;i<5;i++){
   b.part(boltG,brass,xyz(-5+side*(.26+i*.55),.73+j*1.21,-42.33),xyz(.099,.099,.07))
  }
  b.part(hoop,brass,xyz(-5+side*.56,2.23,-42.28),xyz(.28,.28,.28),[0,pi/2,0])
 }
 for(let j=0;j<6;j++){
  const x=-5+(j-2.5)*1.42
  b.board(x,5.64,-42.17,1.46,.14,1.46,tile)
 }
 for(const t of targets){
  for(const side of [-1,1]){
   const x=t.x+side*3.12
   b.bar(xyz(x,5.23,-42.09),xyz(x,7.62,-42.09),.086)
   for(let j=0;j<7;j++)b.board(x,6.07+.2*j,-42.03,.54,.16,.11)
   b.board(x,6.74,-41.941,.11,1.56,.07,iron)
  }
 }
 for(let j=0;j<4;j++)b.board(-5,.73+j*1.21,-42.43,5.53,.23,.12,iron)
 for(const t of targets){
  for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
   const p=xyz(t.x+i*1.08+(j%2)*.18,5.775+j*.57,-42.97)
   const mesh=new T.Mesh(masonry,wall);mesh.scale.set(1.067,.553,1.41);mesh.position.copy(p)
   mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
   t.parts.push({p,mesh})
  }
 }
 for(let i=0;i<42;i++){
  const x=between(-27,21),z=between(-31,-18),y=height(x,z)
  if(Math.abs(x+6)<4)continue
  for(const s of [-1,1])b.beam(xyz(x-.16,y-.15,z-s*.53),xyz(x+.16,y+1.24,z+s*.63),.104)
  b.bar(xyz(x-.68,y+.68,z),xyz(x+.68,y+.68,z),.082,wood)
 }
 for(const [x,z,h] of [[-6,-3,5.9],[7.9,-5,5.4],[-12,-14,5],[10.5,6,5.4],[-3,-26,5.1],[3,-31,4.6],[16,-15,4.7],[-17,-23,4.8]]){
  const y=height(x,z)
  b.bar(xyz(x,y,z),xyz(x,y+h,z),.049,wood)
  flag(scene,x,y+h-.8,z,1.42)
 }
 for(let i=0;i<16;i++){
  const x=i%2?between(-5.35,-2.4):between(2.8,4.1),z=between(-5,3),y=height(x,z)
  const r=between(.22,.39),h=r*2.69
  if(Math.abs(x)<3.3 && z>1.7)continue
  b.part(rod,wood,xyz(x,y+h/2,z),xyz(r,h,r))
  for(const k of [.1,.3,.77,.92])b.part(rod,iron,xyz(x,y+h*k,z),xyz(r*1.04,.043,r*1.04))
 }
 b.flush()
}
fortify()

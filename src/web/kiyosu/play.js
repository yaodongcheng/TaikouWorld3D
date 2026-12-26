// The existing local map rig uses Y up and +Z forward. Preserve the two verified clips.
async function traveller(pack){
 if(!pack){
  const group=new T.Group()
  const part=(g,c,y)=>{const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));o.position.y=y;o.castShadow=true;group.add(o);return o}
  part(new T.CylinderGeometry(.24,.31,.94,10),0x35475b,1)
  part(new T.SphereGeometry(.165),0xac8060,1.57)
  part(new T.ConeGeometry(.39,.2,16),0xc7a265,1.73)
  const legs=[-1,1].map(i=>{const o=part(new T.CylinderGeometry(.105,.08,.63),0x382c22,.33);o.position.x=.12*i;return o})
  scene.add(group)
  return {mesh:group,pose:(dist,moving)=>legs.forEach((o,i)=>o.rotation.x=moving?.42*Math.sin(dist*4+i*PI):0)}
 }
 if(assets.tokichiro&&(new URLSearchParams(location.search).get('who')||'0')==='0'){
  pack={...pack,...assets.tokichiro}
  canvas.dataset.actor=pack.model
 }
 const decode=(s,type=Float32Array)=>new type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 const g=new T.BufferGeometry(),stride=new T.InterleavedBuffer(pack.mesh.packed?unpackTokichiro(pack.mesh):decode(pack.mesh.data),24)
 for(const [name,size,start] of [['position',3,0],['normal',3,3],['uv',2,6],['skinIndex',4,8],['skinWeight',4,12]])
  g.setAttribute(name,new T.InterleavedBufferAttribute(stride,size,start))
 g.setIndex(new T.BufferAttribute(decode(pack.mesh.indices,Uint16Array),1))
 const map=await tex(pack.model?pack.color:'data:image/png;base64,'+pack.color)
 map.flipY=false
 const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({map,alphaTest:pack.model ? .4 : 0,roughness:.87,side:T.DoubleSide}))
 const writer=createPoseWriter(pack.parents,decode(pack.bind)),pose=new Float32Array(392)
 const skel=new T.Skeleton(pack.parents.map(()=>new T.Bone()))
 mesh.bind(skel,new T.Matrix4());mesh.bindMode=T.DetachedBindMode;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
 for(const clip of Object.values(pack.clips)){
  clip.data=decode(clip.data)
  for(let i=0;i<clip.data.length;i+=392)clip.data[i]=clip.data[i+2]=0
 }
 skel.update=()=>{writer.write(skel.boneMatrices,0,pose);if(skel.boneTexture)skel.boneTexture.needsUpdate=true}
 scene.add(mesh)
 return {mesh,pose(dist,moving){
  const clip=pack.clips[moving?30:0]
  samplePose(pose,clip.data,clip.n,moving?dist/1.55*clip.n:0,true)
 }}
}
const hero=await traveller(assets.hero)
for(const k of Object.keys(assets))delete assets[k]
const keys=new Set(),joystick=[0,0]
let x,z,heading,rig,metres=0,action,tipTimer,drag
function cameraLimit([x,n],[u,v],range){
 for(let s=0;s<range;s+=.09)if(hit(x+s*u,-n-s*v,.19))return Math.max(.08,s-.1)
 return range
}
function startAt(...at){
 const [e,n,yaw]=at.length?at:walkScene.start
 x=e;z=-n;heading=yaw
 rig=createViewRig({yaw,pitch:.075,height:1.68,distance:4.35,shoulder:.48,obstruction:cameraLimit})
 release();$('mode').textContent='斜俯视'
}
function toggle(){
 rig.setMode(rig.mode==='follow'?'overhead':'follow')
 $('mode').textContent=rig.mode==='follow'?'斜俯视':'跟随'
}
function leave(){
 if(parent!==window)parent.postMessage('kiyosu:leave','*')
 else location.href='./world.html#kiyosu'
}
function tip(text){
 $('caption').textContent=text;$('caption').hidden=false;clearTimeout(tipTimer)
 tipTimer=setTimeout(()=>$('caption').hidden=true,3800)
}
const book=$('book')
function release(){keys.clear();drag=null;joystick.fill(0);$('pad').firstChild.style.transform=''}
function guide(open){
 release()
 document.body.classList.remove('hide')
 book.hidden=!open
 $('caption').hidden=true
 if(open)book.scrollTop=0
}
$('help').onclick=()=>guide(true)
$('closeBook').onclick=()=>guide(false)
$('home').onclick=()=>{guide(false);startAt()}
$('camera').onclick=toggle
$('exit').onclick=leave
$('talk').onclick=()=>action?.()
window.onblur=release
document.addEventListener('visibilitychange',release)
window.onkeydown=e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
 if(e.code==='F1'||e.code==='Tab'||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 if(e.code==='F1')return guide(book.hidden)
 if(!book.hidden){
  if(e.code==='Escape')guide(false)
  return
 }
 if(walkScene.shortcut?.(e.code))return
 keys.add(e.code)
 if(e.code==='Escape')leave()
 if((e.code==='Tab'||e.code==='KeyT')&&!$('camera').hidden)toggle()
 if(e.code==='KeyH')document.body.classList.toggle('hide')
 if(e.code==='KeyE')action?.()
 if(e.code==='KeyR')startAt()
}
window.onkeyup=e=>keys.delete(e.code)
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]}
canvas.onpointermove=e=>{
 if(drag?.[0]!==e.pointerId)return
 rig.look((e.clientX-drag[1])*.005,(e.clientY-drag[2])*.004)
 drag=[e.pointerId,e.clientX,e.clientY]
}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{e.preventDefault();rig.zoom(Math.exp(Math.sign(e.deltaY)*.115))}
const pad=$('pad')
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)}
pad.onpointermove=e=>{
 if(!book.hidden||!pad.hasPointerCapture(e.pointerId))return
 const r=pad.getBoundingClientRect(),u=e.clientX-r.left-55,v=e.clientY-r.top-55,k=Math.max(48,Math.hypot(u,v))
 joystick[0]=u/k;joystick[1]=-v/k;pad.firstChild.style.transform='translate('+u*34/k+'px,'+v*34/k+'px)'
}
pad.onlostpointercapture=release
if(walkScene.id==='206'&&location.hash==='#cloth')startAt(43.7,46.44,-14*rad)
else startAt()
let last=0,lastReport=0
const down=k=>+keys.has(k)
function tick(now){
 const dt=Math.min(.05,(now-last)/1000);last=now
 rig.look((down('ArrowRight')-down('ArrowLeft'))*dt*1.85,(down('ArrowDown')-down('ArrowUp'))*dt)
 const [dx,dn]=rig.move(down('KeyD')-down('KeyA')+joystick[0],down('KeyW')-down('KeyS')+joystick[1])
 const step=dt*(down('ShiftLeft')||down('ShiftRight')||Math.hypot(...joystick)>.91?5.1:2.55)
 const a=x,b=z
 if(valid(x+dx*step,z))x+=dx*step
 if(valid(x,z-dn*step))z-=dn*step
 const advance=Math.hypot(x-a,z-b)
 if(advance>.00001){
  const delta=Math.atan2(b-z,x-a)-heading
  heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*17)
  metres+=advance
 }
 const inside=nearby()
 if(inside&&rig.mode==='overhead')toggle()
 const floor=walkScene.height?.(x,z)??0
 const {eye,center,shortening}=rig.step(dt,[x,-z,floor])
 const close=inside||shortening>1.25
 hero.mesh.position.set(x,floor+.04,z);hero.mesh.rotation.y=heading+PI/2
 hero.mesh.visible=!close;hero.pose(metres,advance>.00001)
 if(close){
  camera.position.set(x,floor+1.58,z)
  camera.lookAt(x+Math.cos(rig.yaw),floor+1.5,z-Math.sin(rig.yaw))
 }else{
  camera.position.set(eye[0],eye[2],-eye[1])
  camera.lookAt(center[0],center[2],-center[1])
 }
 sky.position.copy(camera.position)
 walkScene.update(now,x,z)
 renderer.render(scene,camera)
 if(now-lastReport>100){
  lastReport=now
  canvas.dataset.walk=JSON.stringify({e:+x.toFixed(2),n:+(-z).toFixed(2),yaw:+rig.yaw.toFixed(3),mode:rig.mode,inside,metres:+metres.toFixed(2),calls:renderer.info.render.calls,tris:renderer.info.render.triangles})
 }
 if(!document.body.dataset.ready){
  $('loading').hidden=true;document.body.dataset.ready=walkScene.id
  if(parent!==window)parent.postMessage('kiyosu:ready','*')
 }
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

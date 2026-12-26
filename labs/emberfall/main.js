import {createFixedClock,createRandom} from 'SIMULATION_URL'
import {createCoverageField} from 'ELEMENTS_URL'
import {createAudioMixer} from 'AUDIO_URL'
const sounds=SOUND_BANK
let mixer,ctx,nextTorch=0
const heard=Object.create(null)
function unlock(){
 if(!window.AudioContext)return
 if(!ctx){
  ctx=new AudioContext()
  mixer=createAudioMixer(ctx,{capacity:24})
  for(const [key,list] of Object.entries(sounds)){
   mixer.register(key,list.map(src=>{
    const a=dec(src,Int16Array),b=ctx.createBuffer(1,a.length,32000),data=b.getChannelData(0)
    for(let i=0;i<a.length;i++)data[i]=a[i]/32768
    return b
   }))
  }
 }
 if(!paused&&ctx.state!=='running')mixer.unlock().catch(()=>{})
}
function cue(name,p,volume,pitch=1){
 if(!mixer)return
 const heavy=['blast','rock','chips','release'].includes(name)
 const near=['blade','torch','step'].includes(name)
 const ok=mixer.play(name,{position:p.toArray(),range:near?42:118,volume,pitch,
  variation:heavy?.026:.044,priority:heavy?3:near?0:1})
 if(ok)heard[name]=(heard[name]||0)+1
}
let quality=2,paused=false,follow=false,view=0,drag=false,anchor=xyz(),elapsedFrames=0
const keys=new Set()
camera.rotation.order="YXZ"
const runner=reserve[10]
function marchView(){
 const {x,z}=runner,y=height(x,z)
 camera.position.set(x+2.77,y+1.15,z-1.77)
 anchor.set(x,y+.97,z-.13)
 camera.lookAt(anchor);camera.updateMatrixWorld()
}
function preset(i){
 view=[0,1,2,5,6,7,9][i];follow=false
 if(view===9){camera.fov=43;camera.updateProjectionMatrix();marchView();return}
 const [from,to,fov]=[
 [[7.2,1.28,13.73],[2.05,3.49,-1.2],42],
 [[-11.8,2.31,6],[0,3.33,.9],49],
 [[9.9,10.3,-30],[-8.5,6.1,-43.6],52],
 [[4.57,1.53,1.44],[2.15,1.12,2.92],45],
 [[.14,2.32,-31.32],[-5.49,1.19,-37.29],53],
 [[-10.3,8.08,-42.29],[-3.81,6.54,-44.88],49]
 ][i]
 camera.position.set(...from);anchor.set(...to)
 camera.fov=fov;camera.updateProjectionMatrix()
 camera.lookAt(anchor);camera.updateMatrixWorld()
}
function free(){view=3;follow=false}
function direct(dt){
 if(reel)reelCamera()
 else if(follow){
  const focus=phase==='ready'?tip():phase==='air'?boulder.position:phase==='return'?hitPoint:tip()
  const dest=phase==='swing'||phase==='ready'?xyz(-10,4.7,8):focus.clone().add(xyz(7.6,3.23,12.46))
  camera.position.lerp(dest,1-Math.exp(-dt*4.35))
  anchor.lerp(focus,1-Math.exp(-dt*8))
  camera.lookAt(anchor)
 }else{
  if(view===9)marchView()
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  const move=xyz(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).applyQuaternion(camera.quaternion)
  move.y+=axis('KeyE','KeyQ')
  if(move.lengthSq()>0){free();camera.position.addScaledVector(move.normalize(),dt*(keys.has('ShiftLeft')?16:6))}
 }
 const p=camera.position
 p.x=clamp(p.x,-39,39);p.z=clamp(p.z,-64,25)
 p.y=clamp(p.y,snowFloor(p.x,p.z)+.42,34)
 camera.updateMatrixWorld()
 sky.position.copy(p)
 if(mixer){
  mixer.listen(p.toArray(),[camera.matrixWorld.elements[0],camera.matrixWorld.elements[1],camera.matrixWorld.elements[2]])
  if(time>=nextTorch&&!paused){
   let fire=xyz(2.63,.85,-1.1)
   for(const [x,z,r,y] of burners){
    const point=xyz(x,y+r,z)
    if(point.distanceToSquared(p)<fire.distanceToSquared(p))fire=point
   }
   for(const t of targets)if(t.hits){
    const point=xyz(t.x,6,t.z)
    if(point.distanceToSquared(p)<fire.distanceToSquared(p))fire=point
   }
   cue('torch',fire,.38,1);nextTorch=time+3.38
  }
 }
}
function action(key){
 if(weatherAction(key))return
 unlock()
 if(key==='KeyC'){if(reel)stopReel();else playReel();return}
 if(reel&&(/^(Digit|Arrow)/.test(key)||['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','KeyB','KeyF','Escape','Space'].includes(key)))stopReel()
 if(key==='KeyB'&&!paused)startAssault()
 if(key==='Space'&&!paused)fire()
 if(key==='KeyP'){
  paused=!paused
  if(paused)mixer?.pause();else unlock()
 }
 if(key==='KeyH')$('hud').hidden=!$('hud').hidden
 if(key==='KeyF'){follow=!follow;if(follow){anchor.copy(tip());view=4}else free()}
 if(key==='KeyV'){quality=quality===3?1:quality+1;resize()}
 if(key.startsWith('Digit')&&+key.at(-1)>=1&&+key.at(-1)<=7)preset(+key.at(-1)-1)
 if(key==='ArrowUp'||key==='ArrowDown')trim=clamp(trim+(key==='ArrowUp'?1:-1),-4,4)
 if(key==='ArrowRight'||key==='ArrowLeft')active=(active+(key==='ArrowRight'?1:2))%3
}
for(const b of document.querySelectorAll('button[data-key]'))b.onclick=()=>{b.blur();action(b.dataset.key)}
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))return
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 keys.add(e.code);if(!e.repeat)action(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();drag=false;if(!paused){paused=true;mixer?.pause()}})
const canvas=$('world')
canvas.onpointerdown=e=>{unlock();stopReel();drag=true;canvas.setPointerCapture(e.pointerId)}
canvas.onlostpointercapture=()=>drag=false
canvas.onpointermove=e=>{
 if(!drag)return
 free();camera.rotation.y-=e.movementX*.0032
 camera.rotation.x=clamp(camera.rotation.x-e.movementY*.0032,-1.51,1.51)
}
canvas.onwheel=e=>{stopReel();camera.fov=clamp(camera.fov+e.deltaY*.024,21,75);camera.updateProjectionMatrix()}
function resize(){
 const scale=Math.min(devicePixelRatio,[0,1080,1600,2048][quality]/innerWidth)
 renderer.setSize(Math.round(scale*innerWidth),Math.round(scale*innerHeight),false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
function hud(){
 $('status').textContent=paused?'已暂停':({ready:'待发',swing:'起臂',air:'飞行',return:'复位'})[phase]+'　·　命中 '+impacts
 $('auto').hidden=battle.started&&!reel
 $('battle').textContent=battle.started?(targets.every(t=>t.hits)?'三处火点已压制':('守军齐射 '+battle.volleys+'  ·  城头守军 '+(guards.length-battle.retired)+' / '+guards.length)):'B　号令进攻'
 $('tip').textContent=impactAge<2.45?lastHit:''
 $('view').textContent=['阵前','侧翼','城头','自由','追随','绞盘','交锋','弓阵','演示','行军'][view]+'　 /　'+['','流畅','精细','电影'][quality]+' V'
 $('aim').textContent=targets[active].name+(trim?' '+(trim>0?'+':'')+trim:'')
 $('fire').disabled=phase!=='ready'||paused
 for(const [i,b] of [...document.querySelectorAll('#buttons button')].entries())b.classList.toggle('on',view===[0,1,2,5,6,7,9,4][i])
}
addEventListener('resize',resize)
addEventListener('pagehide',e=>{if(!e.persisted){mixer?.dispose();ctx?.close()}})
const siegeClock=createFixedClock({hz:120,maxFrameSeconds:.12})
let prev=performance.now()
function renderFrame(now){
 const dt=clamp((now-prev)*.001,0,.12);prev=now
 if(!paused)siegeClock.advance(dt,1,updateEvent)
 updateCover();imprint();direct(dt);moveFlags(time);company();effects();present(13);hud()
 elapsedFrames++;$('loading').hidden=true
 requestAnimationFrame(renderFrame)
}
window.siegeStats=(includeRoots=false)=>({
 roots:includeRoots?ranks.flatMap(b=>Array.from({length:b.g.instanceCount},(_,i)=>[
  b.body.getX(i),b.body.getY(i),b.body.getZ(i)
 ])):undefined,
 steps:{contactAge:time-(runner.lastStep??-1),maxLift,plantError,grooveCount,powderSteps,splashSteps,spray:sprayGeometry.instanceCount,pace:runner.pace,tier:runner.liftTier,z:runner.z,speed:runner.speed,packed:packedAt(runner.x,runner.z+.65),coat:climate.snow.value,wet:climate.rain.value,materials:coatedMaterials.size},
 ground:{water:waterLevel.value,snow:snowLevel.value,mode:groundMode,probe:coverAt(7,6)},weather:weatherNames[weatherIndex],clock:timeNames[clockIndex],fall:flakes.geometry.instanceCount,trackCount,programs:renderer.info.programs.length,textures:renderer.info.memory.textures,reel:reel?time-reel.start:null,time,view,follow,paused,quality,frames:elapsedFrames,shots,impacts,phase,active,trim,lastHit,
 hits:targets.map(t=>t.hits),rubble:targets.map(t=>t.parts.filter(p=>p.fallen).length),troops:troops.length,
 battle:{...battle,nocked:nocked.length,airborne:arrows.filter(r=>!r.landed).length,contacts:contacts.length,clicks,winchTurns,gripError},
 camera:camera.position.toArray(),gpuTime,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,cues:{...heard},audio:mixer?.stats})
const startView=['front','side','wall','crew','duel','archers','march'].indexOf(skyArgs.get('view'))
resize();preset(Math.max(0,startView));requestAnimationFrame(renderFrame)

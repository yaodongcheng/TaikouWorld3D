let vista=false,guardUntil=0
let paused=true,started=false,slow=false,quality=1,manual=0,helpPause=true,fps=0
const frontClock=createFixedClock({hz:120,maxFrameSeconds:.12})
let remap=null
const editable={up:'前',left:'左',down:'后',right:'右',walk:'走',sprint:'冲刺',light:'轻攻',heavy:'重攻',guard:'防御',evade:'闪避',lock:'锁定',modifier:'切段组合',high:'上段',mid:'中段',low:'下段',next:'换武器'}
const codeFor=k=>Object.keys(bindings).find(c=>!c.startsWith('Mouse')&&!c.startsWith('Pad')&&c!=='KeyX'&&c!=='KeyZ'&&bindings[c]===k)
const defaults={...bindings}
try{
 const saved=JSON.parse(localStorage.getItem('front.keyboard.v1'))
 if(saved&&new Set(Object.values(saved)).size===Object.keys(editable).length&&Object.keys(editable).every(k=>{
  const c=saved[k]
  return /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft)$/.test(c)&&!['KeyX','KeyZ'].includes(c)&&(!bindings[c]||editable[bindings[c]])
 })){
  for(const k of Object.keys(editable))delete bindings[codeFor(k)]
  for(const k of Object.keys(editable))bindings[saved[k]]=k
 }
}catch{}
const keyLabel=k=>codeFor(k).replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift').replace('Space','空格')
function showBindings(){
 const box=$('bindings');box.replaceChildren()
 for(const [k,name] of Object.entries(editable)){
  const b=document.createElement('button')
  b.textContent=name+' '+(remap===k?'按新键':keyLabel(k))
  b.onclick=()=>{remap=k;showBindings()}
  box.append(b)
 }
 $('hints').innerHTML='左键 轻攻　右键 蓄力　'+keyLabel('guard')+' 防御　'+keyLabel('evade')+' 闪避<br>'+keyLabel('lock')+' 锁定　'+keyLabel('next')+' 换武器　B 观景　H 操作　\u0060 调试'
 Array.from($('stance').children).forEach((el,i)=>el.textContent=keyLabel(['high','mid','low'][i])+'　'+'上中下'[i])
}
$('restore').onclick=()=>{
 for(const k of Object.keys(bindings))delete bindings[k]
 Object.assign(bindings,defaults)
 try{localStorage.removeItem('front.keyboard.v1')}catch{}
 controls.clear();remap=null;showBindings()
}
showBindings()
const controls=new Controls(bindings,handle)
function resize(){
 const scale=Math.min(devicePixelRatio, [960,1540,1920,2560][quality]/innerWidth)
 renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
function reset(){
 player=fighter(0,player?.w??0);enemy=fighter(1,enemy?.w??0)
 frontClock.reset();combatTrace?.clear();clock=freeze=shake=flash=0;feedback='';locked=true;offset=.55;tilt=.31
 vista=false;guardUntil=0;controls.clear();motes=[];streamers.forEach(x=>x.trail.length=0)
 mixer?.clear();deadlines.clear();resetMarks();setupStage();pose(player);pose(enemy);cameraStep(0,true)
}
function pause(v){
 paused=v
 if(v)mixer?.pause()?.catch(()=>{});else audio()
 if(v){guardUntil=0;document.exitPointerLock?.();controls.clear()}
 else started=true
}
function grab(){
 audio()
 try{$('world').requestPointerLock?.()?.catch(()=>{})}catch{}
}
function handle(key,phase){
 if(phase!=='press')return
 if(key==='guard'&&!paused)guardUntil=clock+.115
 if(key==='vista'){vista=!vista;return}
 if(key==='centre'){advanceYaw=false;if(!locked)heading=player.yaw;tilt=.3;offset=.42;return}
 if(key==='monitor'){showPad=!showPad;return}
 if(key==='arena'&&$('help').hidden){changeStage((stage+1)%3);return}
 if(key==='help'){
  remap=null;showBindings()
  if($('help').hidden){helpPause=paused;pause(true);$('help').hidden=false}
  else{$('help').hidden=true;pause(helpPause)}
  return
 }
 if(!$('help').hidden)return
 if(key==='play'||key==='pause'){
  if(ended()){reset();pause(false)}
  else pause(!paused)
 }else if(key==='reset'){reset();pause(false)}
 else if(key==='debug')$('panel').hidden=!$('panel').hidden
 else if(key==='practice')practice=!practice
 else if(key==='rival'){
  if(enemy.free&&enemy.hp){
   enemy.w=(enemy.w+1)%weapons.length;enter(enemy,enemy.id(enemy.form.b));pose(enemy)
  }
 }
 else if(key==='dummy')dummy=!dummy
 else if(key==='style')artStyle(1-ink.value)
 else if(key==='quality'){quality=(quality+1)%4;resize()}
 else if(key==='slow')slow=!slow
 else if(key==='step'){if(!paused)pause(true);manual+=2;started=true}
 else if(key==='lock'){locked=!locked;if(locked)offset=.55}
 else if(key==='next'){
  if(paused&&player.free&&player.hp){player.w=(player.w+1)%weapons.length;enter(player,player.id(player.form.b));pose(player)}
  else enqueue(player,'weapon',(player.w+1)%weapons.length)
 }else if(['high','mid','low'].includes(key))enqueue(player,'stance',['high','mid','low'].indexOf(key))
 else if(['light','heavy','evade'].includes(key))enqueue(player,key)
}
function keyboard(e){
 if(e.type==='keyup'){controls.change(e.code,false);return}
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(remap){
  e.preventDefault()
  if(e.code==='Escape'){remap=null;showBindings();return}
  if(!['KeyX','KeyZ'].includes(e.code)&&/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft)$/.test(e.code)&&(!bindings[e.code]||editable[bindings[e.code]])){
   const old=codeFor(remap)
   if(bindings[e.code])bindings[old]=bindings[e.code];else delete bindings[old]
   bindings[e.code]=remap;remap=null;controls.clear();showBindings()
   try{localStorage.setItem('front.keyboard.v1',JSON.stringify(Object.fromEntries(Object.keys(editable).map(k=>[k,codeFor(k)]))))}catch{}
  }
  return
 }
 if(!bindings[e.code])return
 e.preventDefault()
 if(e.repeat)return
 if(e.type==='keydown'&&!paused)audio()
 controls.change(e.code,e.type==='keydown')
}
addEventListener('keydown',keyboard);addEventListener('keyup',keyboard)
const canvas=$('world')
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onmousedown=e=>{
 e.preventDefault()
 if(!$('help').hidden)return
 if(ended()&&e.button===0){reset();pause(false);grab();return}
 if(paused&&$('panel').hidden){pause(false);grab();return}
 if(!document.pointerLockElement&&!paused)grab()
 controls.change('Mouse'+e.button,true)
}
addEventListener('mouseup',e=>controls.change('Mouse'+e.button,false))
addEventListener('mousemove',e=>{
 if(!paused&&(document.pointerLockElement||e.target===canvas))look(clamp(e.movementX,-140,140)*.0036,clamp(e.movementY,-110,110)*.0034)
})
addEventListener('blur',()=>{pause(true);controls.clear()})
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&started)pause(true)})
addEventListener('resize',resize)
$('play').onclick=()=>{handle('play','press');if(!paused)grab()}
$('close').onclick=()=>handle('help','press')
for(const [k,t] of Object.entries({pause:'P 暂停',step:'. 单帧',slow:'L 慢放',reset:'R 重开',rival:'O 敌械',dummy:'N 停敌',practice:'U 无敌',style:'T 画风',quality:'V 画质'})){
 const b=document.createElement('button');b.textContent=t;b.onclick=()=>handle(k,'press');$('tools').append(b)
}
function hud(){
 for(const a of [player,enemy]){
  $('life'+a.team).textContent=a.hp+' / 260'+(a.team?'　'+a.arm.name:'')
  $('hp'+a.team).style.transform='scaleX('+a.hp/260+')'
  $('ki'+a.team).style.transform='scaleX('+a.ki/100+')'
 }
 $('weapon').textContent=player.arm.name
 Array.from($('stance').children).forEach((el,i)=>el.classList.toggle('sel',i===player.s))
 $('badge').textContent=[vista?'B 返回':locked?'锁定':'自由',ink.value?'绘卷':'写实',['低','中','高','电影'][quality],slow?'慢放':'',practice?'无敌':'',dummy?'停敌':''].filter(Boolean).join('　·　')
 const end=ended()
 $('stages').hidden=!paused||!$('help').hidden
 Array.from($('stages').children).forEach((b,i)=>b.classList.toggle('sel',stage===i))
 $('mission').innerHTML=mission()
 padDisplay()
 $('result').textContent=end?player.hp&&!defeat?'胜':defeat?'阵线失守':'败':''
 $('play').hidden=(!paused&&!end)||!$('help').hidden
 $('play').textContent=(end?'再战':started?'继续':'出阵')+'　↵'
 const mark=enemy.zones[2].p.clone().project(camera)
 $('lock').hidden=vista||!locked||end||Math.abs(mark.z)>1
 $('lock').style.left=(mark.x+1)*50+'%';$('lock').style.top=(1-mark.y)*50+'%'
 $('hit').textContent=player.charging?'蓄力　'+(player.timer>.96?'二阶':player.timer>.49?'一阶':'准备'):flash?feedback:''
 if(!$('panel').hidden){
  const stat=a=>[a.arm.name+' '+a.form.name+'　'+a.kind+'　精力 '+a.ki.toFixed(0),
   a.key+' '+clips[a.key].name+'　'+a.frame.toFixed(1)+'f',
   '混合 '+a.anim.weight.toFixed(2)+'　有效 '+(+a.active||0)+'　无敌 '+(+a.safe||0),
   '连段 '+(+a.chain||0)+'　取消 '+(+a.cancel||0)+'　根 Δ '+a.root.length().toFixed(3)+'m',
   '开/关/连/消/止 '+(clips[a.key].window?.join(' / ')||'—'),
   a.history.slice(0,3).join(' ← ')].join('\n')
  $('debug').textContent=[fps.toFixed(0)+' FPS　'+clock.toFixed(2)+' s　距离 '+enemy.at.distanceTo(player.at).toFixed(2)+'m',stat(player),
  '缓冲 '+player.queue.values().map(x=>x.type).join(' ')+'\n','AI　'+enemy.ai,stat(enemy),feedback].join('\n')
 }
}
if(combatTrace)window.frontTrace=()=>combatTrace.snapshot()
window.frontStats=()=>({clock,precision:army?.precision,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,
 textures:renderer.info.memory.textures,programs:renderer.info.programs.length,
 cart:army?.cart,ramp:army?.ramp,audio:mixer?.stats,peakVoices,audioBytes,soundLog,ctx:ctx?.state,
 gpuMs:gpuTime,cpuMs:cpuTime,marks:marks.count})
let prev=performance.now(),elapsed=0,frames=0
function frame(now){
 const cpuStart=performance.now()
 const real=Math.max(0,(now-prev)/1000),dt=Math.min(real,.12);prev=now
 frames++;elapsed+=real
 if(elapsed>.48){fps=frames/elapsed;frames=elapsed=0}
 const [rx,ry]=readPad(dt)
 if(!paused)look(rx,ry)
 const input=controls.read(locked?angle(enemy.at.clone().sub(player.at)):heading,locked)
 if(clock<guardUntil)input.guard=true
 let run=0
 function simulateMain(){tick(input);run+=step}
 while(manual>0){manual--;frontClock.stepOnce(simulateMain)}
 if(!paused)frontClock.advance(real,slow?.25:1,simulateMain)
 cameraStep(paused?run:dt)
 if(vista){
  if(stage===2){
   const z=army.cart
   camera.position.set(34.8,5.2+army.ramp*5.5,z+8.6-army.ramp*7.7)
   follow.set(24,4+army.ramp*1.3,z-.65-army.ramp*2.75)
  }else if(stage===1){
   camera.position.set(11,3.1,12.4);follow.set(0,2,-7)
  }else{
   camera.position.set(-4.9,1.12,5.9);follow.set(2.25,3.02,-7)
  }
  camera.fov=53;camera.updateProjectionMatrix();camera.lookAt(follow);camera.updateMatrixWorld()
 }
 listen();weatherStep(run);submit();if(stage)army.draw(follow);guide();effects(run);present(camera.position.distanceTo(follow));hud()
 cpuTime=performance.now()-cpuStart
 $('loading').hidden=true;$('overlay').hidden=false
 requestAnimationFrame(frame)
}
resize();reset();requestAnimationFrame(frame)

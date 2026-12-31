import {characterWardrobe} from '@shared/character-render'
import * as T from 'three'
import {createFixedClock} from '@astra/engine/simulation'
import {createViewRig} from '@astra/engine/controls'
import {createBattle,gatePortal,saveBattle,loadBattle,step,dist,visible,blocked,walkStep} from './rules.mjs'
import {buildings,walk,inValley,well,floorHeight,lane} from '../towns/plan.mjs'
import {quarter} from './quarter.mjs'
import {moat} from '../towns/ground.mjs'
const $=id=>document.getElementById(id),def=JSON.parse($('data').textContent)
const renderer=new T.WebGLRenderer({antialias:true,canvas:$('game')})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const camera=new T.PerspectiveCamera(57,1,.07,180)
const scene=new T.Scene()
const loader=new T.TextureLoader()
const [craft,...ground]=await Promise.all([$('surface').src,...JSON.parse($('ground').textContent)].map(url=>loader.loadAsync(url)))
const {gate,tower,cutaway,water}=quarter(scene,craft,ground,renderer)
const touring=inValley||walk==='kiyosu'
const sample=new URLSearchParams(location.search).has('sample')
// Include both the reflected scene and the main pass in survey counts.
if(sample)renderer.info.autoReset=false
const intervals=[]
let eyeLevel=touring,tilt=0
function look(dx,dy){
  if(touring&&eyeLevel&&rig.mode==='follow'){
    tilt=T.MathUtils.clamp(tilt+dy,-1.18,1.23)
    rig.look(dx,0)
  }else rig.look(dx,dy)
}
function resize(){
  renderer.setPixelRatio(Math.min(1.4,devicePixelRatio,Math.sqrt(1800000/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
const pi=Math.PI,clock=createFixedClock({hz:60}),keys=new Set()
let w,rig,paused=true,last,drag,role,playing=false,ready=false
const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.44,.51,1,10)
function figure(a){
  const g=new T.Group()
  const ink=0x202633,red=0x933225,gold=0xd9a045,blue=0x244f65
  const hue=a.side<0?red:a.id==='runner'?0xbf8124:a.id==='lord'?0x25283a:blue
  function part(parent,x,y,z,sx,sy,sz,color,shape=cube){
    const m=new T.Mesh(shape,new T.MeshLambertMaterial({color}))
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=true;parent.add(m);return m
  }
  const trunk=new T.Group();g.add(trunk)
  part(trunk,0,1.13,0,.52,.62,.36,hue,round)
  for(let i=0;i<6;i++)part(trunk,0,.91+i*.083,0,.485,.074,.359,i===1?gold:ink)
  for(const s of [-1,1]){
    part(trunk,s*.203,.78,0,.21,.35,.42,hue).rotation.z=s*.2
    part(trunk,s*.306,1.33,0,.23,.26,.39,hue).rotation.z=s*.27
    for(let j=0;j<3;j++)part(trunk,s*.316,1.23+j*.072,0,.24,.021,.4,j===2?gold:ink)
  }
  part(trunk,0,1.59,0,.31,.37,.3,0xc69167,round)
  part(trunk,0,1.63,.064,.382,.303,.285,ink)
  part(trunk,0,1.64,-.146,.267,.036,.03,ink)
  part(trunk,0,1.805,0,.5,.089,.49,ink,round)
  part(trunk,0,1.902,0,.43,.2,.41,hue,new T.CylinderGeometry(.06,.5,1,12))
  if(def.roles[a.id])for(const s of [-1,1])part(trunk,s*.125,1.926,-.205,.058,.45,.055,gold).rotation.z=-s*.55
  const legs=[],arms=[]
  for(const s of [-1,1]){
    const l=new T.Group();l.position.set(s*.132,.8,0);g.add(l);legs.push(l)
    part(l,0,-.205,0,.22,.42,.25,ink,round)
    part(l,0,-.529,0,.16,.31,.16,0x503e31,round)
    part(l,0,-.729,-.052,.188,.137,.31,ink)
    const arm=new T.Group();arm.position.set(.306*s,1.29,0);trunk.add(arm);arms.push(arm)
    part(arm,0,-.235,0,.14,.53,.17,ink);part(arm,0,-.514,0,.14,.13,.14,0xb38b67)
  }
  const blade=new T.Group(),banner=new T.Group()
  const suit=characterWardrobe({body:{soldier:[g]},back:{flag:[banner]},melee:{katana:{parts:[blade],uses:['right']}}},
    {rig:'sortie',sockets:{right:'arm'}})({body:'soldier',back:'flag',melee:'katana'})
  scene.add(...suit.bySlot.body)
  arms[1].add(...suit.bySlot.melee)
  trunk.add(...suit.bySlot.back)
  part(blade,0,-.52,0,.07,.07,.4,0x684528)
  part(blade,0,-.52,-.22,.152,.15,.035,gold)
  part(blade,0,-.52,-.76,.049,.087,1.05,0xe0e8f4)
  part(banner,-.19,1.85,.255,.031,1.87,.031,0x704326)
  part(banner,0,2.39,.255,.36,.7,.023,a.side<0?red:blue)
  part(banner,0,2.49,.254,.182,.18,.04,0xf9e3ac).rotation.z=pi/4
  const mark=part(g,0,2.99,0,.231,.231,.231,gold)
  const shadow=new T.Mesh(new T.CircleGeometry(.44,20),new T.MeshBasicMaterial({color:0x302312,transparent:true,opacity:.32}))
  shadow.rotation.x=-pi/2;shadow.position.y=.018;g.add(shadow)
  return a=>{
    g.visible=!(touring&&eyeLevel&&rig.mode==='follow')
    g.position.set(a.x,floorHeight(a.x,a.y),-a.y)
    g.rotation.y=-a.dir
    mark.visible=a.id===w.owner;mark.rotation.y=w.t*3;mark.rotation.z=pi/4
    g.rotation.x=a.hp?0:-1.47
    if(!a.hp){g.position.y+=.22;shadow.visible=false;return}
    shadow.visible=true
    const gait=Math.sin(a.stride*3.7)
    legs[0].rotation.x=gait*.52;legs[1].rotation.x=-gait*.52
    trunk.position.y=Math.abs(gait)*.045
    trunk.rotation.x=a.hit?.16:0
    arms[0].rotation.x=.27-gait*.35
    arms[1].rotation.x=a.block?1.64:.56+Math.sin(pi*a.swing/.36)*.92
    trunk.rotation.y=a.swing?1.14-a.swing*6:0
    arms[1].rotation.z=a.block?-.83:.08
  }
}
const draw=(touring?def.actors.slice(0,1):def.actors).map(([id,side])=>figure({id,side}))
const seal=new T.Mesh(new T.OctahedronGeometry(.33),new T.MeshBasicMaterial({color:0xffca53}));scene.add(seal)
const embedded=window.parent!==window
const locked=new URLSearchParams(location.search).get('role')
const run=new URLSearchParams(location.search).get('run')
const slot='kiyosu-battle:'+run
let leaving=false
const home=()=>{
  if(embedded){
    leaving=true
    if(run)try{sessionStorage.removeItem(slot)}catch{}
    parent.postMessage({kind:'rally:exit',run,result:w.result},'*')
  }else $('roles').hidden=false
}
addEventListener('pagehide',()=>{
  if(run&&!leaving&&playing&&!touring)try{sessionStorage.setItem(slot,saveBattle(w))}catch{}
})
function init(key,start){
  role=key;playing=start;paused=!start;ready=false
  if(touring){
    const player={id:'runner',side:1,hp:1,max:1,x:0,y:-23,dir:0,swing:0,hit:0,stride:0}
    w={player,units:[player],gate:true}
  }else w=createBattle(def,key)
  keys.clear();clock.reset();tilt=0
  const yaw=key==='runner'?pi/2:-pi/2
  rig=createViewRig({yaw,overheadYaw:pi/2,pitch:.19,height:1.62,distance:5.25,shoulder:.44,overheadDistance:18,overheadPitch:1.412,
    obstruction:([x,y],[dx,dy],range)=>{
      for(let t=.18;t<range;t+=.15)if(blocked(x+dx*t,y+dy*t,w.gate,.18,true))return Math.max(.28,t-.14)
      return range
    }})
  $('roles').hidden=start;$('result').hidden=true;$('pause').hidden=true
  $('hud').hidden=!start
  $('office').textContent=def.roles[key].office+'　/　'+def.roles[key].name
  $('task').textContent=def.roles[key].brief
  $('guide').textContent='WASD 移动　Shift 疾跑　左键 / J 挥刀　K 格挡　拖动转向　T 俯视　Esc 暂停'
  if(touring){
    $('office').textContent=inValley?'谷地　·　馆前町':'清洲　·　城下町'
    $('health').hidden=$('objective').hidden=true
    $('guide').textContent='WASD 移动　Shift 疾跑　拖动转向　V 人称　T 俯视　Esc 暂停'
    $('pause').querySelector('p').textContent='循街入铺，穿过土间来到后巷。按 V 切换人眼高度与跟随视角。'
    $('pause').querySelector('.again').textContent='回到街口'
  }
}
function toggle(){
  if(w.result||!playing)return
  paused=!paused;keys.clear();$('pause').hidden=!paused
}
for(const [key,r] of Object.entries(def.roles)){
  const button=document.createElement('button')
  button.innerHTML='<b>'+r.name+'</b><span>'+r.office+'　·　'+(r.site===81?'城内':'町内')+'</span><small>'+r.brief+'</small>'
  button.onclick=()=>init(key,true);$('choices').append(button)
}
$('resume').onclick=toggle
for(const b of document.querySelectorAll('.again'))b.onclick=()=>init(role,true)
for(const b of document.querySelectorAll('.home')){
  b.textContent=embedded?'返回沙盘':'另选人物'
  b.onclick=()=>touring?location.assign(location.href.split('?')[0]+(lane?'?layout=lane':'')):embedded?home():init('runner',false)
  if(touring)b.textContent='返回选人'
}
$('layout').textContent=lane?'当前丁字街 · 换直街':'当前直街 · 换丁字街'
$('layout').onclick=()=>location.search=lane?'':'?layout=lane'
for(const key of ['kiyosu','valley'])$(key).onclick=()=>location.search='?walk='+key+(lane&&key==='kiyosu'?'&layout=lane':'')
$('look').onclick=()=>rig.setMode(rig.mode==='follow'?'overhead':'follow')
$('stop').onclick=toggle
onkeydown=e=>{
  if(e.repeat)return
  if(e.code==='Escape')toggle()
  if(e.code==='KeyT')$('look').click()
  if(touring&&e.code==='KeyV')eyeLevel=!eyeLevel
  if(!paused){
    keys.add(e.code)
    if(e.code==='KeyE')keys.add('order')
    if(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyJ','KeyK','Space'].includes(e.code))ready=true
  }
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();drag=null;if(!paused)toggle()}
$('game').onpointerdown=e=>{drag=[e.clientX,e.clientY,e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)}
$('game').onpointermove=e=>{
  if(!drag||paused)return
  look((e.clientX-drag[0])*.005,(e.clientY-drag[1])*.004)
  drag[0]=e.clientX;drag[1]=e.clientY
}
$('game').onpointerup=e=>{
  if(drag&&!paused&&e.button===0&&Math.hypot(e.clientX-drag[2],e.clientY-drag[3])<5){
    keys.add('strike');ready=true
  }
  drag=null
}
$('game').onpointercancel=()=>{drag=null}
$('game').onwheel=e=>rig.zoom(Math.exp(Math.sign(e.deltaY)*.1))
const down=key=>+keys.has(key)
function tick(dt){
  look((down('ArrowRight')-down('ArrowLeft'))*dt*1.9,(down('ArrowDown')-down('ArrowUp'))*dt)
  const [x,y]=rig.move(down('KeyD')-down('KeyA'),down('KeyW')-down('KeyS'))
  if(touring){
    const a=w.player,d=(down('ShiftLeft')||down('ShiftRight')?6:3.4)*dt
    const px=a.x,py=a.y
    walkStep(a,x*d,y*d)
    a.stride+=Math.hypot(a.x-px,a.y-py)
    if(x||y)a.dir=Math.atan2(x,y)
    return
  }
  step(w,dt,{x,y,run:down('ShiftLeft')||down('ShiftRight'),attack:down('KeyJ')||down('strike'),block:down('KeyK'),use:down('KeyE')||down('order')})
  keys.delete('order')
  keys.delete('strike')
}
function radar(){
  const ctx=$('radar').getContext('2d');ctx.clearRect(0,0,144,200)
  if(!inValley){
    ctx.fillStyle='#2e5b67';ctx.fillRect(0,105-3*moat.north,144,(moat.north-moat.south)*3)
    ctx.fillStyle='#c3af7c';ctx.fillRect(72-3*moat.deckHalf,75-1.5*moat.span,6*moat.deckHalf,3*moat.span)
    ctx.fillStyle=w.gate?'#4f8c75':'#963923';ctx.fillRect(64,104-3*moat.gate,16,4)
  }
  ctx.fillStyle='#88714b'
  for(const h of buildings)ctx.fillRect(72+3*(h.x-h.w/2),105-3*(h.y+h.d/2),3*h.w,3*h.d)
  ctx.font='13px serif';ctx.fillStyle='#342f24';ctx.fillText(inValley?'馆前':'清洲城',6,17);ctx.fillText('町',6,183);ctx.fillText('北 ↑',112,17)
  function dot(a,color,r){ctx.fillStyle=color;ctx.beginPath();ctx.arc(72+a.x*3,105-a.y*3,r,0,2*pi);ctx.fill()}
  for(const a of w.units)if(a.hp&&a!==w.player&&visible(w,w.player,a))dot(a,a.side===1?'#24597b':'#a33123',3)
  dot(well,'#2e5b67',3)
  const letter=w.people?.[w.owner]||w.dropped
  if(letter&&visible(w,w.player,letter))dot(letter,'#f59822',5)
  dot(w.player,'#fff',5);dot(w.player,'#19202d',3)
  ctx.strokeStyle='#19202d';ctx.beginPath();ctx.moveTo(72+w.player.x*3,105-w.player.y*3)
  ctx.lineTo(72+w.player.x*3+10*Math.cos(rig.yaw),105-w.player.y*3-10*Math.sin(rig.yaw));ctx.stroke()
}
function ui(){
  const a=w.player
  if(touring){radar();return}
  $('health').value=a.hp/a.max
  $('time').textContent=(gatePortal.beyond(a.x,a.y)?'清洲城':a.y>=moat.south?'堀桥':'清洲町')+'　'+Math.max(0,Math.ceil(def.limit-w.t))+' 秒'
  $('cue').textContent=!ready?(role==='lord'?'E　发令出援 · 开始':role==='warden'?'E　开门接应 · 开始':'移动或按空格开始'):
    !a.hp?'负伤倒下　·　余众仍在行动':w.until>w.t?w.notice:
    role==='warden'&&!w.gate&&dist(a,w.at.gate)<3?'E　升起门闸':role==='lord'&&!w.call?'E　传令近卫出桥':
    a.id===w.owner?(a.side<0?'已夺报　·　退至町南口':'携带军报　·　靠近信长交付'):w.dropped&&visible(w,a,w.dropped)?'靠近金色军报拾取':''
  radar()
  if(w.result&&!paused){
    paused=true;$('result').hidden=false
    $('outcome').textContent=w.result.title
    $('report').textContent=w.result.map+'。'+(w.result.achieved?'本职达成。':'本职未达。')+'历时 '+w.result.seconds+' 秒。'
    $('timeline').textContent=w.journal.filter(j=>j.witnesses.includes(role)).map(j=>Math.floor(j.time)+'″ '+j.text).join('　')
  }
}
function frame(now){
  if(sample&&last!=null&&!paused)intervals.push(now-last)
  const dt=Math.min(.12,(now-(last??now))/1000);last=now
  if(!paused&&ready)clock.advance(dt,1,tick)
  const a=w.player
  if(!playing){camera.position.set(2.2,4.5,3);camera.lookAt(0,3.3,-16)}
  else{
    const elevation=floorHeight(a.x,a.y)
    const {eye,center}=rig.step(dt,[a.x,a.y,elevation])
    camera.position.set(eye[0],eye[2],-eye[1]);camera.lookAt(center[0],center[2],-center[1])
    if(touring&&eyeLevel&&rig.mode==='follow'){
      camera.position.set(a.x,elevation+1.62+.02*Math.sin(a.stride*4),-a.y)
      camera.lookAt(a.x+Math.cos(rig.yaw),camera.position.y-Math.tan(tilt),-a.y-Math.sin(rig.yaw))
    }
    cutaway(a,camera.position,rig.mode==='overhead',touring&&eyeLevel&&rig.mode==='follow')
  }
  gate.visible=!w.gate
  tower.visible=rig.mode!=='overhead'||Math.abs(a.x)>5||Math.abs(a.y-moat.gate)>5
  seal.visible=!!w.dropped
  if(w.dropped)seal.position.set(w.dropped.x,floorHeight(w.dropped.x,w.dropped.y)+.56,-w.dropped.y)
  w.units.forEach((u,i)=>draw[i](u))
  if(playing)ui()
  water?.(paused?0:dt,camera)
  if(sample)renderer.info.reset()
  renderer.render(scene,camera)
  if(sample){
    if(intervals.length>600)intervals.shift()
    const {calls,triangles}=renderer.info.render
    $('game').dataset.sample=JSON.stringify({gate:moat.gate,open:w.gate,owner:w.owner,x:a.x,y:a.y,view:rig.mode,yaw:rig.yaw,
      eye:camera.position.toArray(),calls,triangles,ms:intervals.at(-1),frames:renderer.info.render.frame})
  }
  requestAnimationFrame(frame)
}
init(!touring&&locked&&Object.hasOwn(def.roles,locked)?locked:'runner',touring||!!locked)
if(run&&!touring&&locked){
  let saved
  try{saved=sessionStorage.getItem(slot)}catch{}
  if(saved){
    const restored=loadBattle(def,saved)
    if(restored.role!==locked)throw Error('存档身份不匹配')
    w=restored
  }
}
if(sample)window.streetTimes=()=>intervals.slice()
$('wait').hidden=true
requestAnimationFrame(frame)

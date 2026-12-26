import {createFixedClock} from '@astra/engine/simulation'
import {radialStick,triggerPressed} from '@astra/engine/input'
const labClock=createFixedClock({hz:60,epsilon:1e-10})
import {createSpells} from './spells.js'
import {createAtlasLayer,decodeAtlases} from './atlas.js'
const sheets=createAtlasLayer(air,await decodeAtlases(atlasData),{...sprites.material.uniforms,turbulence:{value:flowMap}})
const spells=createSpells(scene,spellBank,sheets)
const fire={rate:56,life:.28,spread:.48,speed:[0,0,1.77],size:[.145,.014],start:[1,.77,.19,.99],end:[1,.12,.01,0]}
const glow={rate:7,life:.26,spread:.42,speed:[0,0,.75],size:[.2,.075],start:[1,.29,.045,.27],end:[.74,.034,0,0]}
const ember={rate:5,life:1.28,spread:1.14,speed:[0,0,2.14],gravity:-1.1,size:[.012,.002],start:[1,.94,.41,1],end:[1,.3,.01,0]}
const vapor={rate:10,life:1.45,spread:.54,speed:[0,0,.72],size:[.38,.96],start:[.85,.96,.99,.63],end:[.72,.8,.85,0]}
const soot={...vapor,rate:4,size:[.39,.91],life:2.25,speed:[0,0,1.31],start:[.084,.069,.059,.48],end:[.3,.33,.34,0]}
const colors={fire:[1,.52,.06],water:[.1,.8,1],frost:[.78,.99,1],bolt:[.49,.42,1],mist:[.56,1,.14],clean:[.9,1,.85]}
const tools=[
 ['火球','fire','#ff723f'],['铺油',1,'#c88d4a'],['绘水',2,'#55ceef'],['水弹','water','#379fff'],
 ['冰锥','frost','#cdffff'],['雷击','bolt','#bca0ff'],['毒雾','mist','#a1da51'],['净化','clean','#f9f7cf'],
 ['擦除',0,'#acaca8'],['移动','move','#78dfbe'],['血泊',7,'#ae3440'],['毒液',10,'#bdd336']]
let w,fx,bindings=new Map(),tool=0,paused=false,capacity,seed,peak=0
const keys=new Set()
function pool(){
  spells.clear();fx?.dispose();bindings.clear();cues.length=0;lastIce.clear();paths.clear()
  capacity=+$('quality').value
  fx=createFX({capacity:capacity||1,seed:33})
  peak=0;seed=Number.isSafeInteger(+$("seed").value)?+$("seed").value:16
  spells.reset(fx,capacity,$('backend').value,seed)
  spriteGeo.instanceCount=0
}
const feetDown=new Uint8Array(6),waterHits=[],rainHits=[]
function splash(x,z,strength){
  if(!capacity)return
  fx.spawn({burst:Math.ceil(22*strength),life:.33,speed:[0,0,1.23*strength],
    spread:1.36*strength,gravity:-9.81,size:[.014,.004],
    start:[.19,.44,.64,.84],end:[.47,.67,.84,.14]},[x,-z,.035])
}
function stirWater(){
  ripples.sync(w.grid)
  for(const a of w.people){
    if(a.material==='wood'||a.id>3)continue
    for(let k=0;k<2;k++){
      const i=(a.id-1)*2+k,foot=contacts.value[i]
      const down=foot.z>.848
      if(down&&!feetDown[i]&&a.hp&&a.clip==='run'){
        const [x,y]=socket(a,22+k)
        const u=(foot.x+x)*.5,v=(foot.y-y)*.5
        if(ripples.impulse(u,v,.157,.021))splash(u,v,1)
      }
      feetDown[i]=+down
    }
  }
  for(const [x,z] of waterHits){
    if(ripples.impulse(x,z,.345,.034))splash(x,z,1.85)
  }
  waterHits.length=0
  // Rain travels 4.6 metres at 9 m/s with the same wind drift as its sprite.
  for(const drop of rainHits)drop.x+=w.wind*.39*dt
  while(rainHits.length&&rainHits[0].frame<=w.frame){
    const {x,z}=rainHits.shift()
    ripples.impulse(x,z,.082,.0027)
  }
  ripples.advance()
}
function burst(name,x,z){
  if(name==='torrent')waterHits.push([x,z])
  if(name==='water'){waterHits.push([x,z]);return}
  if(!capacity||name==='steam')return
  if(spells.has(name)){
    spells.hit(name,[x,-z,.1])
    if(spells.enabled){
      cue(name,x,z)
      if(name==='fire')ripples.impulse(x,z,.4,.032)
    }
    return
  }
  cue(name,x,z)
  const p=[x,-z,.38],color=colors[name]??[.82,.95,1]
  fx.play([{emitter:{...ember,burst:72,rate:0,spread:3.3,life:.64,gravity:-7,start:[...color,1]}},
    {at:.04,emitter:{...fire,rate:0,burst:24,start:[...color,.8],end:[...color,0],size:[.51,.06],life:.45,spread:2.8}}],p)
}
let preview=false,detailView=false
function reset(demo=false){
  document.body.classList.remove('dojo')
  $('dojo').textContent='忍术演武'
  $('subject').options[0].text='武士 01'
  preview=detailView=false
  $('viewVFX').textContent='近看'
  ripples.clear();feetDown.fill(1);waterHits.length=rainHits.length=0
  hovered=-1;pool();w=makeWorld(burst);bytes.fill(0);liquidBytes.fill(0);toxinBytes.fill(0);toxinMap.needsUpdate=field.needsUpdate=filmMap.needsUpdate=true
  $('rain').checked=false
  paused=false;labClock.reset();keys.clear()
  $('subject').selectedIndex=0
  $('labels').replaceChildren(...w.people.map(()=>document.createElement('div')))
  if(demo)w.demo(demo==='water')
}
function renderFX(){
  const active=new Set()
  let lampPos=null,flames=0
  function bind(id,p,list){
    if(!capacity)return
    active.add(id)
    if(!bindings.has(id))bindings.set(id,fx.play(list.map(emitter=>({emitter,seed:++seed,style:emitter===ember?2:emitter===soot?3:0})),p))
    else bindings.get(id).move(p)
  }
  for(const a of w.people){
    const person=a.material!=='wood'
    if(a.dark)bind('dark'+a.id,socket(a,9),[{...soot,rate:38,start:[.034,.006,.043,.94],end:[.17,.016,.36,0]},
      {...ember,rate:34,start:[.61,.07,.94,1],end:[.14,.016,.45,0]}])
    if(a.status.get('burn')){
      lampPos??=[a.x,1,a.z]
      if(person)for(const bone of [9,14,15])bind('b'+a.id+'-'+bone,socket(a,bone),[ember,soot])
      else bind('crate',[a.x,-a.z,.91],[ember,soot])
    }
    if(a.status.get('shock')&&person)bind('e'+a.id,socket(a,9),[{...ember,rate:74,life:.18,spread:3.5,start:[.69,.86,1,1],end:[.38,.22,1,0]}])
    if(a.status.get('wet')&&person)bind('w'+a.id,socket(a,14),[{...ember,gravity:-8,speed:[0,0,0],spread:.35,life:.55,start:[.66,.87,1,1],end:[.36,.69,.95,0]}])
  }
  spells.sync(w.magic,()=>socket(w.player,21))
  for(const s of w.magic.values()){
    const [x,y,h]=s.position,p=s.started?[x,y,h]:socket(w.player,21)
    if(spells.has(s.def.payload.element))continue
    const c=colors[s.def.payload.element]
    bind('s'+s.id,p,[{...fire,speed:[0,0,.1],spread:.36,rate:Math.round(fire.rate*2.4),start:[...c,1],end:[...c,0]},{...glow,start:[...c,glow.start[3]],end:[...c,0]},{...ember,rate:76,life:.33,spread:1.5,speed:[0,0,1],start:[...c,1]}])
    lampPos=[p[0],p[2],-p[1]]
  }
  const limit=capacity>512?180:28
  for(const i of w.grid.active){
    const kind=w.grid.kind[i]
    if(kind===4&&w.grid.ttl[i]===scorchLife){
      spells.afterburn(...center(i))
      continue
    }
    if(kind===10){
      if(i%11===0&&flames++<limit){
        const [x,z]=center(i)
        bind('tox'+i,[x,-z,.048],[{...vapor,rate:4,life:1.22,spread:.22,speed:[0,0,.23],
          size:[.28,.69],start:[.56,.73,.075,.23],end:[.47,.56,.11,0]}])
      }
      continue
    }
    if(kind!==3&&kind!==6&&kind!==9)continue
    const [x,z]=center(i)
    if(kind===3){
      const heat=fireHeat(w.grid.ttl[i])
      if(!lampPos||heat>(lampPos[3]??1))lampPos=[x,.68,z,heat]
      if(heat<.15+(i%17)*.031)continue
    }
    if(i%3!==0||flames++>=limit)continue
    bind('g'+kind+'-'+i,[x,-z,.11],kind===3?[ember,soot]:
      [{...ember,life:.16,rate:6,start:[.65,.88,1,1],end:[.49,.53,1,0]}])
  }
  for(const c of w.clouds){
    const p=[c.x,-c.z,.32]
    if(c.kind==='steam'){
      if(!capacity)continue
      active.add(c)
      if(!bindings.has(c))bindings.set(c,spells.cloud(c.kind,p))
      else bindings.get(c).move(p)
    }else bind(c,p,[{...vapor,spread:1,rate:64,size:[1.25,1.55],start:[.54,.82,.14,.38],end:[.3,.63,.16,0]}])
  }
  if(w.rain)for(let j=0;j<8;j++){
    const x=-3+rnd()*4,z=-5+rnd()*4
    if(j<2)rainHits.push({x,z,frame:w.frame+31})
    if(capacity)fx.spawn({burst:1,life:.52,speed:[0,0,-9],size:[.026,.026],start:[.7,.9,1,.85],end:[.4,.8,1,.5]},[x,-z,4.6])
  }
  for(const [id,h] of bindings)if(!active.has(id)){h.stop();bindings.delete(id)}
  fx.update(dt,[w.wind*.39,0,0]);spells.tick(dt,w.wind)
  peak=Math.max(peak,fx.count)
  light.intensity=lampPos&&$('lamp').checked?(13+Math.sin(w.frame*.52)*2)*(lampPos[3]??1):0
  if(lampPos)light.position.set(...lampPos)
  light.color.setHex(0xff6b1a)
  const lamp=spells.lamp
  if(lamp&&$('lamp').checked){
    light.position.copy(lamp.position)
    light.color.copy(lamp.userData.color)
    light.intensity=lamp.userData.intensity
  }
  climate.flare.value.set(...light.position.toArray(),light.intensity*light.color.r)
}
const surfaceTips=['','可点燃','可导电或冻结','接触引燃，遇水熄灭','已烧尽','遇火融化','接触麻痹','可导电或冻结','遇火融化','接触麻痹','接触中毒，遇火引燃，可净化或水洗']
let hovered=-1
function showSurface(){
  const kind=hovered>=0?w.grid.kind[hovered]:0
  const residue=kind===4?'　'+Math.ceil(w.grid.ttl[hovered])+' 秒后消散':''
  const info=kind?types[kind]+'　·　'+surfaceTips[kind]+residue+'　　 ':''
  const tip=info+$('hint').dataset.help
  if($('hint').textContent!==tip)$('hint').textContent=tip
}
function choose(i){
  tool=i
  Array.from($('tools').children).forEach((b,j)=>b.classList.toggle('on',i===j))
  $('hint').dataset.help=typeof tools[i][1]==='number'?'按住左键拖动绘制　·　调试面板可调整笔刷':i===9?'点击地面前往':'左键瞄准地面或角色释放'+tools[i][0]+'　·　Esc 中断'
}
tools.forEach(([name,,color],i)=>{
  const b=document.createElement('button')
  b.innerHTML='<b style="--c:'+color+'"></b>'+name+'　<kbd>'+(i===11?'V':i===10?'B':(i+1)%10)+'</kbd>'
  b.onclick=()=>choose(i);$('tools').append(b)
})
for(const [id,name] of Object.entries(names)){
  const b=document.createElement('button')
  b.textContent=name;b.onclick=()=>w.apply(selected(),id)
  $('effects').append(b)
}
const selected=()=>w.people[$('subject').selectedIndex]
$('quality').onchange=pool
$('demo').onclick=()=>{reset(true);choose(0);angle=follow?-.4:0;zoom=1;resize()}
$('compare').onclick=()=>{
  if(follow)$('focus').click()
  $('reset').click()
  if(!$('inspector').hidden)$('panel').click()
  w.compare();choose(5)
  cursor.visible=false
}
$('wade').onclick=()=>{
  reset('water');choose(3)
  if(!follow)$('focus').click()
  angle=-.23;zoom=.92;resize()
  document.body.classList.add('clean')
  screening=true
}
$('cinema').onclick=()=>{
  if(!follow)$('focus').click()
  $('demo').click()
  document.body.classList.add('clean')
  screening=true
}
$('reset').onclick=()=>{if(w.player.ninja)return startDojo();reset();choose(0);angle=0;zoom=1;resize()}
$('clear').onclick=()=>{w.take();for(const i of w.grid.active)w.grid.set(i,0)}
$('conduct').onclick=()=>{
  w.take()
  for(let x=-1;x<=3;x+=.4)w.paint(x,-3,.71,2)
  choose(5)
}
$('cancel').onclick=()=>{w.take();w.magic.clear();w.dismiss();spells.sync(w.magic)}
$('revive').onclick=()=>w.revive(selected())
const emitter=()=>[fire,glow,ember,soot,vapor][$('stream').selectedIndex]
function inspect(){
  for(const id of ['rate','life']){
    $(id).value=emitter()[id];$(id+'V').value=emitter()[id]
  }
  $('json').value=JSON.stringify(emitter(),null,2)
  $('error').value=''
}
$('stream').onchange=inspect
$('seed').onchange=pool
for(const id of ['rate','life'])$(id).oninput=()=>{
  emitter()[id]=+$(id).value
  inspect();pool()
}
$('import').onclick=()=>{
  try{
    const config=emitterConfig(JSON.parse($('json').value))
    if(config.rate>160||config.life>3||config.burst>512)throw Error('上限 160/s、3 秒、512 爆发')
    Object.assign(emitter(),config)
    inspect();pool()
  }catch(e){$('error').value=e.message}
}
$('export').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(emitter(),null,2)],{type:'application/json'}))
  link.download='emitter.json';link.click();URL.revokeObjectURL(link.href)
}
inspect()
$('pause').onclick=()=>{paused=!paused}
$('once').onclick=()=>{paused=true;advance()}
$('panel').onclick=()=>{
  $('workshop').hidden=true
  const panel=$('inspector')
  panel.hidden=!panel.hidden
  $('panel').textContent=panel.hidden?'调试　＋':'收起　−'
}
addEventListener('keydown',e=>{
  if(battle){combat.key(e);return}
  if(e.repeat||e.target.matches('input[type=number],textarea,select'))return
  if(e.code==='Space'){e.preventDefault();$('pause').click()}
  if(w.player.ninja){
    if(/^Digit[1-4]$/.test(e.code))startDojo(+e.code.slice(-1)-1,true)
    if(e.code.startsWith('Digit')||['KeyB','KeyV'].includes(e.code))return
  }
  if(e.code==='KeyB')choose(10)
  if(e.code==='KeyV')choose(11)
  if(e.code==='KeyF')$('focus').click()
  if(e.code==='KeyH')hideUI()
  if(e.code==='KeyR')$('reset').click()
  if(e.code==='Escape'){
    if(document.body.classList.contains('clean'))hideUI()
    $('cancel').click()
  }
  if(e.code.startsWith('Digit'))choose((Number(e.key)+9)%10)
  if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){w.take();keys.add(e.code)}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>keys.clear())
const canvas=$('world'),ray=new T.Raycaster(),plane=new T.Plane(up,0)
let angle=0,zoom=1,drag=null,lastPoint=null,follow=false,screening=false
function focus(now){
  if(battle){combat.view(now);return}
  const a=w.player
  const scale=zoom*Math.max(.91,1.58/camera.aspect)
  if(a.ninja&&preview&&detailView){
    const d=4.1*scale
    camera.position.set(a.x+.8+d*Math.sin(angle),1.99*scale,a.z+d*Math.cos(angle))
    camera.lookAt(a.x+.8,1.06,a.z)
  }else if(a.ninja&&!follow){
    const d=7.35*scale
    camera.position.set(-.44+d*Math.sin(angle),2.98*scale,1.25+d*Math.cos(angle))
    camera.lookAt(-.44,1,1.25)
  }else if(preview&&detailView){
    const d=5.2*scale
    camera.position.set(-.3+d*Math.sin(angle),1.89*scale,.68+d*Math.cos(angle))
    camera.lookAt(-.3,.68,.68)
  }else if(follow){
    camera.position.set(a.x+5.05*scale*Math.sin(angle),2.84*scale,a.z+5.05*scale*Math.cos(angle))
    camera.lookAt(a.x+.73*Math.cos(angle)*scale,.96,a.z-.73*Math.sin(angle)*scale)
  }else{
    camera.position.set(10.6*scale*Math.sin(angle),8.95*scale,10.6*scale*Math.cos(angle))
    camera.lookAt(0,.32,-.15)
  }
  camera.updateMatrixWorld()
}
$('focus').onclick=()=>{detailView=false;$('viewVFX').textContent='近看';follow=!follow;zoom=1;angle=follow?-.4:0;$('focus').textContent=follow?'俯视 F':'跟拍 F';focus()}
function hideUI(){screening=false;document.body.classList.toggle('clean')}
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);fitTargets()
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix();focus()
}
function pointer(e,down){
  if(battle)return
  if(drag===1){angle-=e.movementX*.008;resize();return}
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
  const p=ray.ray.intersectPlane(plane,xyz())
  if(!p){hovered=-1;cursor.visible=false;return}
  const kind=tools[tool][1],draw=typeof kind==='number'
  if(!draw&&kind!=='move'&&drag!==2){
    const a=w.people.find(a=>a.hp&&[.35,1,1.55].some(h=>ray.ray.distanceToPoint(xyz(a.x,h,a.z))<.52))
    if(a){p.x=a.x;p.z=a.z;if(down)$('subject').selectedIndex=a.id-1}
  }
  const radius=draw?+$('brush').value:kind==='water'?1.45:.72
  cursor.position.set(p.x,.035,p.z);cursor.scale.setScalar(radius)
  hovered=w.index(p.x,p.z)
  cursor.visible=hovered>=0;cursor.material.color.set(tools[tool][2])
  if(!cursor.visible||drag===null)return
  w.take()
  if(drag===2||kind==='move')w.player.goal=[T.MathUtils.clamp(p.x,-8.8,8.8),T.MathUtils.clamp(p.z,-5,4.9)]
  else if(draw){
    const n=lastPoint?Math.ceil(lastPoint.distanceTo(p)/.2):1
    for(let k=1;k<=n;k++){
      const q=lastPoint?lastPoint.clone().lerp(p,k/n):p
      w.paint(q.x,q.z,radius,kind,+$('depth').value)
    }
    lastPoint=p
  }else if(down&&w.player.ninja)w.jutsu(dojoSkills[dojoIndex],p.x,p.z)
  else if(down)w.cast(kind,p.x,p.z,$('multi').checked)
}
canvas.onpointerdown=e=>{if(battle)return;drag=e.button;canvas.setPointerCapture(e.pointerId);pointer(e,true)}
canvas.onpointermove=e=>pointer(e,false)
canvas.onlostpointercapture=()=>{drag=null;lastPoint=null}
canvas.onpointerleave=()=>{hovered=-1;cursor.visible=false}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{if(battle)return combat.wheel(e);zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.00085),.55,1.42);resize()}
addEventListener('resize',resize)
function advance(){
  const x=keys.has('KeyD')-keys.has('KeyA'),z=keys.has('KeyS')-keys.has('KeyW')
  const c=Math.cos(angle),s=Math.sin(angle)
  if(battle){
    if(battle.duel)dojoView.capture(w.people)
    if(!combat.tick()){
      if(battle.duel&&!battle.frozen&&(battle.phase==='won'||battle.phase==='lost')){
        fx.update(dt,[w.wind*.39,0,0])
        spells.tick(dt,w.wind)
      }
      return
    }
  }
  else{
    w.wind=+$('wind').value;w.rain=$('rain').checked
    w.step(c*x+s*z,c*z-s*x)
  }
  bodies(w);stirWater();capturePaths();renderFX()
}
const tasks=['向左侧油面释放火球','走进火场，让衣甲着火','离开火场，经过干地','穿过木箱旁的第二片油面','进入右侧水洼灭火','已灭火，检查潮湿与二次燃烧']
let last=performance.now(),sampleAt=last,frames=0,cpu=0,previous=0
const gl=renderer.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
let query=null,gpu='—'
function hud(now){
  if(battle){combat.hud();return}
  showSurface()
  const a=w.player
  marker.visible=!document.body.classList.contains("clean")
  if(!marker.visible)cursor.visible=false
  marker.position.set(a.x,.026,a.z);marker.scale.setScalar(.52)
  destination.visible=marker.visible&&!!a.goal
  if(a.goal){destination.position.set(a.goal[0],.027,a.goal[1]);destination.scale.setScalar(.24)}
  const finger=$('labels').children
  const occupied=[]
  for(const p of w.people){
    const label=finger[p.id-1],v=xyz(p.x,p.material==='wood'?1.45:2.18,p.z).project(camera)
    const x=(v.x+1)*innerWidth/2
    let y=(1-v.y)*innerHeight/2
    while(occupied.some(q=>Math.abs(q.x-x)<120&&Math.abs(q.y-y)<26))y-=28
    occupied.push({x,y})
    label.style.left=x+'px';label.style.top=y+'px'
    label.className=p.status.get('burn')?'hot':''
    const status=Array.from(p.status.values(),s=>names[s.id]+' '+Math.ceil(s.remaining)+'s').join(' ')
    label.textContent=(p.material==='wood'?'木箱':p.ninja?'忍者':p.id===1?'我':'0'+p.id)+' · '+p.hp+' '+status
  }
  $('pause').textContent=paused?'继续':'暂停'
  $('step').textContent=(w.auto?'实时演示　':'自由操作　')+w.progress+' / 5'
  if(w.surfaceRun)$('step').textContent=w.auto?'地表演示':'自由操作'
  $('steps').hidden=w.surfaceRun
  $('task').textContent=preview?'工坊试放 · 水面靶场':w.surfaceRun?'左侧毒液 · 中间结冰 · 右侧导电':w.waterRun&&w.progress===0?'水弹扰动水面，移动观察脚下涟漪':tasks[w.progress]
  if($('steps').dataset.progress!=w.progress){
    $('steps').innerHTML='<i class="done"></i>'.repeat(w.progress)+'<i></i>'.repeat(5-w.progress)
    $('steps').dataset.progress=w.progress
  }
  $('feed').textContent=w.history[0]?.label??'油污　◆　琥珀色　　 积水　◆　青蓝色'
  if(a.ninja){
    $('step').textContent='忍术演武　0'+(dojoIndex+1)+' / 04'
    $('task').textContent=dojoHints[dojoIndex]
    $('feed').textContent=w.history.find(e=>e.label!=='#3 潮湿')?.label??'按 1 至 4 演示忍术'
  }
  const s=selected().status
  if(!$('inspector').hidden){
  $('detail').textContent=(selected().material==='wood'?'木材 · 免疫冻结、麻痹、中毒\n':'')+'生命 '+selected().hp+'　移速 ×'+s.multiplier('speed').toFixed(2)+'　'+(s.allows('cast')?'可施法':'行动受限')+'\n'+
    Array.from(s.values(),v=>names[v.id]+' '+v.remaining.toFixed(1)+'s ×'+v.layers+' 强度 '+v.intensity+' · '+v.source).join('\n')
  $('radius').value=$('brush').value+' m';$('liters').value='×'+$('depth').value;$('flow').value=$('wind').value
  }
  if(now-sampleAt<400)return
  const elapsed=(now-sampleAt)/1000
  const ss=spells.stats()
  $('workStats').textContent=(!capacity?'粒子已关闭 · ':'')+'阶段 '+ss.active+'　图集 '+ss.sheets+'　Quarks '+ss.particles+' 粒子 / '+ss.systems+' 组　丢弃 '+(ss.dropped+ss.sheetDrops)
  $('stats').textContent=Math.round(frames/elapsed)+' FPS　'+(fx.count+ss.particles)+' 粒子'
  $('perf').innerHTML='CPU '+(cpu/Math.max(1,frames)).toFixed(2)+' ms　GPU '+gpu+' ms<br>绘制 '+renderer.info.render.calls+'　△ '+renderer.info.render.triangles+
    '<br>图集 '+ss.sheets+' 实例　丢弃 '+ss.sheetDrops+'<br>Quarks '+ss.particles+' 粒子　峰值 '+ss.peak+' 组　丢弃 '+ss.dropped+'<br>原生 '+fx.count+' / '+capacity+'　峰值 '+peak+'<br>发射器 '+fx.emitters+'　灯 '+(4+Number(light.intensity>0)+fireLamps.value.filter(l=>l.w>0).length)+'　丢弃 '+fx.dropped+
    '<br>地格 '+w.grid.active.size+'　状态 '+w.people.reduce((n,a)=>n+a.status.size,0)+'　反应 '+Math.round(Math.max(0,w.reactions-previous)/elapsed)+'/s<br>队列丢弃 '+w.queue.dropped
  $('log').innerHTML=w.history.map(v=>(v.frame/60).toFixed(2)+'　'+(v.chain??'·')+'　'+v.label).join('<br>')
  previous=w.reactions;sampleAt=now;frames=cpu=0
}
function loop(now){
  const start=performance.now()
  if(battle)combat.poll(Math.min(.08,(now-last)/1000))
  const speed=battle?1:w.player.ninja?Number($('dojoSpeed').value):screening&&(w.waterRun?w.frame>=144&&w.frame<290:w.frame<86) ? .54 : Number($('speed').value)
  const elapsed=Math.max(0,(now-last)/1000)
  last=now
  if(!paused)labClock.advance(elapsed,speed,advance)
  season.value=w.frame*dt
  if(screening&&!w.auto){
    hideUI()
    if(follow)$('focus').click()
  }
  if(battle?.duel&&!paused){
    if(battle.frozen)dojoView.reset()
    else dojoView.present(w.people,labClock.alpha)
  }
  focus(now);bodies(w,dojoView.actor);updateField(w.grid)
  showGrid.value=+$('grid').checked
  const data=fx.instances(styleAttr.array)
  styleAttr.needsUpdate=true
  spriteBuf.array.set(data);spriteBuf.needsUpdate=true;spriteGeo.instanceCount=fx.count
  hud(now)
  if(query&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
    gpu=gl.getParameter(timer.GPU_DISJOINT_EXT)?'—':(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6).toFixed(2)
    gl.deleteQuery(query);query=null
  }
  const measure=timer&&!query
  if(measure){query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query)}
  renderLab()
  if(measure)gl.endQuery(timer.TIME_ELAPSED_EXT)
  frames++;cpu+=performance.now()-start
  requestAnimationFrame(loop)
}
addEventListener('pagehide',e=>{
  if(e.persisted)return
  combat.dispose();spells.dispose();fx.dispose();if(query)gl.deleteQuery(query)
  scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose();m.customDepthMaterial?.dispose()})
  for(const t of [crowdTex,fabric,relief,field,filmMap,toxinMap,dischargeMap,waveMap])t.dispose()
  disposeOptics();renderer.dispose()
})
reset();choose(0);resize();cursor.visible=false
$('enterBattle').hidden=!ranks[3]
$('enterBattle').onclick=()=>combat.begin()
if(location.hash==='#battle')combat.begin()
if(ranks[3]){
  const gate=document.createElement('button')
  gate.id='enterRaid';gate.textContent='剑术道馆'
  gate.onclick=()=>combat.begin('follow',true)
  $('enterBattle').before(gate)
  if(['#raid','#kenjutsu'].includes(location.hash))combat.begin('follow',true,location.hash==='#kenjutsu')
}
else if(location.hash==='#ninja')startDojo()
$('loading').remove()
requestAnimationFrame(loop)

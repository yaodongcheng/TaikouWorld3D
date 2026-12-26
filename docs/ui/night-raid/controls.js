// 静帧交互稿。键鼠与手柄先解析动作，战斗规则由同一入口处理。
const inputMap={
  menu:{0:'ok',1:'back',3:'alt',4:'prev',5:'next',9:'menu'},
  field:{0:'cancel',1:'roll',2:'use',4:'offhand',5:'light',6:'ability',7:'heavy',9:'menu',10:'sprint',11:'lock'},
  directions:{12:'up',13:'down',14:'left',15:'right'},
  keys:{ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok',Escape:'back'},
  battle:{KeyR:'use',KeyH:'recall',F1:'guide',KeyF:'cancel',KeyX:'switch',KeyQ:'lock',Space:'roll',
    Tab:'view',KeyZ:'sprint',KeyW:'north',KeyA:'west',KeyS:'south',KeyD:'east'}
}
let guide=false,guideOrigin=false,locked=-1,guarding=false,sprinting=false
let mousePoint=null,stickPoint=null,heldButtons=[],padId=null,lastDir='',stickReady=true
const heldKeys=new Set(), longPress=new Map()
const targets=[
  [[237,413],[551,366],[682,331],[950,359],[1112,354],[1196,379],[1334,335],[1629,432]],
  [[776,323],[813,234],[968,343],[1073,412],[1076,270],[1254,311],[1311,411],[1362,355],[1505,567],[1762,482]]
]
const enemies=()=>targets[Number(sky)]
const hero=()=>sky?[888,669]:[830,640]

function guidePanel(){
  const rows=[
    ['移动 / 指向',sky?'点地或 WASD / 鼠标定位':'WASD / 鼠标转镜',sky?'左杆移动 / 右杆指向':'左杆移动 / 右杆转镜'],
    ['锁定 / 换敌','Q 或中键 / '+(sky?'X、Shift + X':'横甩鼠标或 X'),'R3 / 左右拨右杆'],
    ['轻击 / 重击',sky?'左键点敌 / Shift + 左键':'左键 / Shift + 左键','R1 / R2'],
    ['左手攻击 / 共持时格挡','右键 / 按住右键','L1 / 按住 L1'],
    ['共持左兵器 / 右兵器','E + 右键 / E + 左键','△ + L1 / △ + R1'],
    ['换左手 / 右手','Shift + 下滚 / 上滚　或 ← →','十字键 ← / →'],
    ['战技 / 默认能力','Shift + 右键','L2'],
    ['左手忍印 · 进入 / 退出','点右键 / 再点右键','点 L1 / 再点 L1'],
    ['选择忍术',sky?'上滚、↑ 或 1–4':'上滚或 ↑','十字键 ↑'],
    ['忍术模式 · 施放 / 取消','左键 / F','L2 / ×'],
    ['选药 / 使用','下滚或 ↓ / R','十字键 ↓ / □'],
    ['翻滚 / 冲刺开关','空格 / Z','○ / L3'],
    ['视角 / 唤回提示 / 菜单','Tab / H / Esc','长按触摸板 / 短按 / Options'],
    ['菜单选择 / 确认 / 返回','方向键 / Enter / Esc','左杆或十字 / × / ○'],
    ['菜单翻页 / 调序','Q、E / F','L1、R1 / △']
  ]
  return '<section class="guide"><div class="guideHead">'+icon(7)+'<h1>按键一览</h1><span>'+(sky?'斜俯视':'第三人称')+'</span></div>'+
    '<div class="map headings"><b>操作</b><b class="'+(!pad?'lit':'')+'">键盘与鼠标</b><b class="'+(pad?'lit':'')+'">手柄</b></div>'+
    join(rows,([a,k,p],i)=>'<div class="map '+([6,10,13].includes(i)?'divide':'')+'"><span>'+a+'</span><b>'+k+'</b><b>'+p+'</b></div>')+
    '<p>左手持印时点按切换，无需按住。右手持印时按 F 或 × 预瞄。施放后保留当前选择。</p></section>'+
    '<footer>'+help('view','切换至'+(sky?'第三人称':'斜俯视'))+help('back',guideOrigin?'返回战斗':'返回系统')+'</footer>'
}
function stopFocus(){
  focusHand=-1
  stickPoint=null
  stickReady=false
}
function clearActions(){
  stopFocus()
  guarding=sprinting=false
  heldKeys.clear()
  scrollTotal=0
  for(const entry of longPress.values())clearTimeout(entry.timer)
  longPress.clear()
  mouseQueue=[]
}
function toggleView(){
  clearActions()
  sky=!sky
  mousePoint=null
  // 两张底图没有实体 ID，按可见目标的序位近似对应。
  if(locked>=enemies().length)locked=enemies().length-1
}
function modeAction(a){
  if(a==='view')toggleView()
  else if(['back','menu','guide','alt'].includes(a)){guide=false;field=guideOrigin}
}
function previewPoint(){
  return (pad?stickPoint:mousePoint)??(locked>=0?enemies()[locked]:[960,sky?402:510])
}
function nearest(point){
  const ds=enemies().map(([x,y])=>Math.hypot(point[0]-x,point[1]-y))
  return ds.indexOf(Math.min(...ds))
}

function marker(){
  const [x,y]=previewPoint()
  const at=([u,v])=>'style="left:'+u+'px;top:'+v+'px"'
  const mark=locked>=0?'<i class="lock" '+at(enemies()[locked])+'></i>':''
  const dot=sky&&pad&&stickPoint&&locked<0?'<i class="dot" '+at([x,y])+'></i>':''
  if(!focused())return '<div class="markers">'+mark+dot+'</div>'
  const [hx,hy]=hero(), id=power().id
  let shape
  if([3,8,31].includes(id)){
    shape='<div class="selfcast" '+at([hx,hy])+'></div>'
  }else if(id===2){
    // 斜俯底图按约 34° 估算纵向压缩，先在地面上取垂线再投回屏幕。
    const squash=.56, dx=x-hx, dy=(y-hy)/squash
    const angle=Math.hypot(dx,dy)<12?0:Math.atan2(dx,-dy)
    const tilt=sky?'transform:translate(-50%,-50%) scaleY('+squash+') rotate('+angle+'rad);':''
    shape='<div class="wallcast" style="left:'+x+'px;top:'+y+'px;'+tilt+'"></div>'
  }else if(sky&&[1,9,10,11,12].includes(id)){
    const length=Math.hypot(y-hy,x-hx),angle=Math.atan2(y-hy,x-hx)
    shape='<div class="pathcast" style="left:'+hx+'px;top:'+hy+'px;width:'+length+'px;transform:rotate('+angle+'rad)"></div>'
  }else shape='<div class="reticle" '+at([x,y])+'><i></i></div>'
  return '<div class="markers">'+mark+shape+'</div>'
}
function updateMarker(){
  const node=main.querySelector('.markers')
  if(node)node.outerHTML=marker()
}

function switchEnemy(dir){
  if(locked<0)return flash('先锁定目标')
  const list=enemies().map(([x],i)=>({x,i})).sort((a,b)=>a.x-b.x)
  locked=list[wrap(list.findIndex(v=>v.i===locked)+dir,list.length)].i
}
function setDevice(usingPad){
  if(pad===usingPad)return false
  clearActions()
  pad=usingPad
  return true
}
function dispatchInput(action,usingPad){
  const wasAiming=focused()
  if(setDevice(usingPad)&&wasAiming&&['light','heavy','ability','offhand','cancel','use'].includes(action)){
    flash('已退出预瞄')
    return render()
  }
  act(action)
}
function beginHold(id,action,usingPad){
  if(longPress.has(id))return
  const entry={action,usingPad}
  const touch=action==='recall'
  entry.timer=setTimeout(()=>{
    longPress.delete(id)
    dispatchInput(touch?'view':action+'First',usingPad)
  },touch?450:400)
  longPress.set(id,entry)
}
function endHold(id){
  const entry=longPress.get(id)
  if(!entry)return
  clearTimeout(entry.timer)
  longPress.delete(id)
  dispatchInput(entry.action,entry.usingPad)
}
function handleKey(e){
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.shiftKey&&e.code==='Tab')return
  const combat=field&&!guide
  const context=guide?{F1:'guide',Tab:'view'}:combat?inputMap.battle:{KeyF:'alt',KeyQ:'prev',KeyE:'next'}
  let a=context[e.code]||inputMap.keys[e.code]
  if(combat&&sky&&/^Digit[1-4]$/.test(e.code))a='num'+e.code.slice(-1)
  if(combat&&e.code==='KeyX'&&e.shiftKey&&sky)a='previous'
  if(combat&&e.code==='KeyE'){
    heldKeys.add(e.code)
    main.classList.add('gripHint')
    return
  }
  if(!a)return
  e.preventDefault()
  if(combat&&(a==='up'||a==='down'))return beginHold(e.code,a,false)
  dispatchInput(a,false)
  if(combat&&/^Key[WASD]$/.test(e.code))heldKeys.add(e.code)
}
function keyUp(e){
  heldKeys.delete(e.code)
  if(e.code==='KeyE')main.classList.remove('gripHint')
  endHold(e.code)
}
function pointer(e){
  const b=main.getBoundingClientRect()
  mousePoint=[(e.clientX-b.x)*1920/b.width,(e.clientY-b.y)*1080/b.height]
}

// 同一帧内先处理退出，避免左右键同时按下时多出一刀。
let mouseQueue=[],mouseScheduled=false,rightDown=false
function mouseAction(e){
  if(e.button===1)return 'lock'
  if(heldKeys.has('KeyE'))return e.button===0?'gripRight':'gripLeft'
  if(e.shiftKey)return e.button===0?'heavy':'ability'
  return e.button===0?'light':'offhand'
}
function handleMouse(e){
  if(!main.contains(e.target)||e.button>2)return
  if(!field||guide){
    if(e.button===2){e.preventDefault();dispatchInput('back',false)}
    return
  }
  if(e.target.closest('[data-act]')&&e.button===0)return
  pointer(e)
  e.preventDefault()
  if(e.button===2)rightDown=true
  mouseQueue.push(mouseAction(e))
  if(mouseScheduled)return
  mouseScheduled=true
  requestAnimationFrame(()=>{
    mouseScheduled=false
    const actions=mouseQueue
    mouseQueue=[]
    if(!actions.length||!field||guide)return
    const priority=['gripLeft','gripRight','offhand','ability','heavy','light','lock']
    dispatchInput(priority.find(a=>actions.includes(a)),false)
    if(!rightDown)releaseGuard(false)
  })
}
function releaseGuard(usingPad){
  if(pad===usingPad&&guarding){guarding=false;render()}
}
let scrollTotal=0,scrollAt=0,scrollShift=false
function wheel(e){
  if(guide||e.ctrlKey||e.altKey||e.metaKey)return
  const dy=e.deltaY||(e.shiftKey?e.deltaX:0)
  if(!dy)return
  e.preventDefault()
  const now=performance.now()
  if(now-scrollAt>170||e.shiftKey!==scrollShift||scrollTotal*dy<0)scrollTotal=0
  scrollAt=now
  scrollShift=e.shiftKey
  scrollTotal+=dy*(e.deltaMode===1?40:e.deltaMode===2?100:1)
  if(Math.abs(scrollTotal)<50)return
  scrollTotal=0
  if(field)dispatchInput(e.shiftKey?(dy>0?'left':'right'):(dy>0?'down':'up'),false)
  else if(tab===2||modal)dispatchInput(dy>0?'down':'up',false)
}
let flickStart=0,flickX=0,flickY=0,lastFlick=0
function moveMouse(e){
  if(!field||guide||pad)return
  pointer(e)
  if(focused())return updateMarker()
  if(sky||locked<0)return
  const now=performance.now()
  if(now-lastFlick<200)return
  if(now-flickStart>140){flickStart=now;flickX=flickY=0}
  flickX+=e.movementX
  flickY+=Math.abs(e.movementY)
  if(Math.abs(flickX)>Math.max(main.getBoundingClientRect().width*.06,2*flickY)){
    dispatchInput(flickX>0?'switch':'previous',false)
    lastFlick=now
  }
}
// One edge per overlap. If a bumper is already held when Y arrives, consume Y too.
function gripChord(buttons,pressed){
  if(!buttons[3])return
  if(pressed(4))return 'gripLeft'
  if(pressed(5))return 'gripRight'
  if(pressed(3))return buttons[5]?'gripRight':buttons[4]?'gripLeft':undefined
}
function padFrame(buttons,axes,dt=1/60){
  const pressed=i=>buttons[i]&&!heldButtons[i]
  const released=i=>heldButtons[i]&&!buttons[i]
  const [lx=0,ly=0,rx=0,ry=0]=axes
  const combat=field&&!guide
  const map={...(combat?inputMap.field:inputMap.menu),...inputMap.directions}
  if(guide){map[8]='view';map[17]='view'}
  if(released(4))releaseGuard(true)
  const dir=Math.max(Math.abs(lx),Math.abs(ly))<.55?'':Math.abs(lx)>Math.abs(ly)?lx<0?'left':'right':ly<0?'up':'down'
  const order=combat?[9,1,0,4,14,15,12,13,2,6,7,5,11,10,8,17]:[9,1,0,3,4,5,12,13,14,15,8,17]
  const hit=order.find(i=>pressed(i)&&(map[i]||combat&&(i===8||i===17)))
  let action=map[hit]
  if(combat&&hit!==9)action=gripChord(buttons,pressed)??action
  if(combat&&(hit===8||hit===17))action='recall'
  if(combat&&[8,17,12,13].includes(hit)){
    beginHold(hit,action,true)
    action=null
  }
  const releases=[8,17,12,13].filter(released)
  const radius=Math.hypot(rx,ry)
  if(radius<.25)stickReady=true
  if(!action&&hit===undefined&&!releases.length){
    if(dir&&!lastDir&&!guide)action=field?'move':dir
    if(combat&&locked>=0&&!focused()&&stickReady&&Math.abs(rx)>.72){
      action=rx<0?'previous':'switch'
      stickReady=false
    }
  }
  heldButtons=buttons.slice()
  lastDir=dir
  if(action)dispatchInput(action,true)
  for(const id of releases){
    if(action){clearTimeout(longPress.get(id)?.timer);longPress.delete(id)}
    else endHold(id)
  }
  if(pad)main.classList.toggle('gripHint',field&&!guide&&!!buttons[3])
  if(!field||guide||radius<=.25||!stickReady||locked>=0&&!focused())return
  if(!pad){
    if(radius<.5)return
    setDevice(true)
    return render()
  }
  const [x,y]=previewPoint()
  const step=dt*920*Math.pow(Math.min(1,radius),1.6)
  stickPoint=[Math.max(24,Math.min(1896,x+rx*step)),Math.max(24,Math.min(1056,y+ry*step))]
  updateMarker()
}
let previousTick=0,waitNeutral=false
function poll(time=0){
  const device=Array.from(navigator.getGamepads?.()||[]).find(d=>d&&d.connected&&d.mapping==='standard')
  if(document.hasFocus()){
    if(device){
      padId=device.index
      const buttons=device.buttons.map(b=>b.pressed)
      if(waitNeutral)waitNeutral=buttons.some(Boolean)
      if(!waitNeutral)padFrame(buttons,device.axes,Math.min(.05,(time-previousTick)/1000))
    }else if(padId!==null){
      padId=null
      heldButtons=[]
      if(pad){setDevice(false);pausePreview()}
    }
  }
  previousTick=time
  requestAnimationFrame(poll)
}
function pausePreview(){
  clearActions()
  waitNeutral=true
  heldButtons=[]
  rightDown=false
  if(field&&!guide){field=false;flash('已暂停')}
  render()
}
function bindInputs(){
  window.addEventListener('blur',pausePreview)
  document.addEventListener('keydown',handleKey)
  document.addEventListener('keyup',keyUp)
  document.addEventListener('mousedown',handleMouse)
  document.addEventListener('mouseup',e=>{if(e.button===2){rightDown=false;releaseGuard(false)}})
  document.addEventListener('contextmenu',e=>e.preventDefault())
  document.addEventListener('mousemove',moveMouse)
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]')
    if(el)dispatchInput(el.dataset.act,false)
  })
  document.addEventListener('wheel',wheel,{passive:false})
  poll()
}

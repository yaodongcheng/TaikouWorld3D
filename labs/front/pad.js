let pad=null,showPad=false,usingPad=false,padMsg='',padKey='',pressedLast=new Set()
const padNames=['A','B','X','Y','LB','RB','LT','RT','视图','菜单','LS','RS','↑','↓','←','→']
function padActivity(p){
 return p.buttons.some(b=>b.pressed||b.value>.36)||p.axes.some(a=>Math.abs(a)>.25)
}
function readPad(dt){
 let all=[]
 try{all=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected)}
 catch{padMsg='当前浏览器阻止了 Gamepad API'}
 const list=all.filter(p=>p.mapping==='standard'&&p.axes.length>=4&&p.buttons.length>=16)
 const active=list.find(p=>p.index===pad?.index&&p.id===pad?.id)
 const next=active&&padActivity(active)?active:list.find(padActivity)||active||list[0]
 if(pad&&!active){
  controls.poll(null,0)
  if(usingPad&&!paused)pause(true)
  padMsg='手柄断开';usingPad=false
 }
 pad=next
 if(!pad){
  if(all.length)padMsg='非标准手柄，请切换到 Xbox 模式'
  return controls.poll(null,dt)
 }
 const key=pad.index+'|'+pad.id
 if(key!==padKey){controls.poll(null,0);pressedLast.clear();padKey=key}
 if(padActivity(pad))usingPad=true
 if(!document.hasFocus())return controls.poll(null,0)
 const out=controls.poll(pad,dt)
 pressedLast=new Set(controls.padHeld)
 return out
}
function rumble(kind){
 const motor=pad?.vibrationActuator
 if(!usingPad||!motor?.playEffect)return
 try{motor.playEffect('dual-rumble',{duration:kind==='crush'?125:65,startDelay:0,strongMagnitude:kind==='crush'?.58:.2,weakMagnitude:kind==='guard'?.64:.28})?.catch(()=>{})}catch{}
}
function padDisplay(){
 const label=pad?'手柄 '+(pad.index+1)+' 已接入':padMsg||'手柄待识别 · 连接后按任意面键'
 const detail=pad?pad.id.slice(0,48)+'　'+pad.axes.slice(0,4).map(n=>n.toFixed(2)).join('  ')+'　'+[...pressedLast].map(i=>padNames[i]).join('+'):label
 $('padStatus').textContent=showPad?detail:paused?label+'　G 查看输入':usingPad?'X 轻攻　Y 强攻　LB 防御　A 回避　B 换武器　RB + Y/X/A 切段':''
 $('padInfo').textContent=detail
 $('hints').hidden=usingPad
}
addEventListener('keydown',()=>usingPad=false)
addEventListener('mousedown',()=>usingPad=false)

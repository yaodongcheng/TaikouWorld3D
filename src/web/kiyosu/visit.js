import {mountField} from 'dojo-field'
// Local appearance and input review. Equipment choices here never write dojo saves.
function streetReview(){
 const params=new URLSearchParams(location.search),door=params.get('door')
 if(Array.isArray(walkScene.doors?.[door]))startAt(...walkScene.doors[door])
 else if(door==='cloth')startAt(46.6,45.72,-14*rad)
 else if(door==='inn')startAt(23.5,6.7,Math.PI/2)
 const host=document.createElement('div')
 host.id='walkHud'
 $('hud').prepend(host)
 const field=mountField(host)
 walkScene.field=field
 if(params.get('order')==='cloth'){
   host.insertAdjacentHTML('afterend','<aside id="taskList"><span>采买白布</span><span>明日午前</span></aside>')
 }
 const guide=document.querySelector('#book .guide')
 guide.querySelector('p').textContent='← / → 切换左右手装备，↓ 换道具。仅预览装备。'
 guide.querySelector('footer').prepend($('camera'),$('exit'))
 for(const row of guide.querySelectorAll('.map')){
   if(row.firstChild.textContent==='转向')row.children[0].textContent='拖动画面'
   if(row.firstChild.textContent==='切换视角')row.lastElementChild.textContent='操作一览内切换'
   if(row.firstChild.textContent==='查看')row.lastElementChild.textContent='点近身提示'
   if(row.firstChild.textContent==='返回大地图')row.lastElementChild.textContent='操作一览内离开'
 }
 for(const key of guide.querySelectorAll('#camera kbd,#exit kbd'))key.remove()
 $('camera').addEventListener('click',()=>{$('closeBook').click()})
 window.addEventListener('keydown',e=>{
   if(!book.hidden||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
   if(e.code!=='KeyE'&&!e.code.startsWith('Arrow'))return
   e.preventDefault()
   e.stopImmediatePropagation()
   if(e.repeat)return
   if(e.code==='KeyE')action?.()
   else field.arrow(e.code)
 },true)
 let energy=1
 // Sample actual walking distance. Stamina is local visual feedback, not a combat rule.
 let prev=performance.now(),since=metres
 function gauge(now){
   const dt=Math.min(.1,(now-prev)/1000)
   if(dt>.038){
     const run=(metres-since)/dt>3.1
     energy=Math.max(0,Math.min(1,energy+(run?-.19:.27)*dt))
     field.stamina(Math.round(energy*100))
     prev=now;since=metres
   }
   requestAnimationFrame(gauge)
 }
 requestAnimationFrame(gauge)
}
streetReview()

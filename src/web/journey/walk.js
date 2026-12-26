// Transport only the current street pose and loadout to the parent notebook.
function connectStreet(){
 const post=(type,extra={})=>parent.postMessage({type,...extra},'*')
 const q=new URLSearchParams(location.search)
 if(q.has('pose')){
   const [e,n,y]=q.get('pose').split(',').map(Number)
   if([e,n,y].every(Number.isFinite)&&valid(e,-n))startAt(e,n,y)
 }
 const state=()=>({pose:[x,-z,rig.yaw],gear:walkScene.field.read()})
 const send=()=>post('pose',state())
 const wear=q.get('gear')
 if(wear)walkScene.field.equip(wear.split(',').map(Number))
 if(q.get('order')==='return'&& !$('taskList')){
   $('walkHud').insertAdjacentHTML('afterend','<aside id="taskList"><span>回城复命</span><span>清洲城</span></aside>')
 }
 const task=()=>{
   if(q.get('order')==='cloth'&&!$('taskList'))$('walkHud').insertAdjacentHTML('afterend','<aside id="taskList"><span>回城复命</span><span>清洲城</span></aside>')
   if($('taskList'))$('taskList').style.display=document.body.classList.contains('noTask')?'none':''
 }
 document.querySelector('#book .guide p').textContent='轻按 E 交互，长按 E 加 ↑ ← ↓ 换段。J 手札　I 行囊　Esc 行动菜单。走到布店、旅宿或北桥时可就地办事。'
 let blocked=false
 window.addEventListener('message',e=>{
   if(e.source!==parent)return
   if(e.data?.type==='unclaimed')tip(q.has('career')?'清洲城　纳户役':'弥七　·　若是替城里取布，先去清洲城见纳户役。')
   if(e.data?.type==='resume'){
     blocked=false;document.body.classList.remove('counter')
     if(e.data.gear)walkScene.field.equip(e.data.gear)
     document.body.classList.toggle('noTask',!e.data.show)
     task();release()
   }
   if(e.data?.kind==='cloth:back'){task();send()}
 })
 const open=tab=>{
   if(parent===window){tip('从生涯入口进町后可打开手札。');return}
   release();walkScene.field.pick(false);blocked=true
   document.body.classList.add('counter');post('open',{...state(),tab})
 }
 window.addEventListener('keydown',e=>{
   if(!book.hidden||e.altKey||e.metaKey||e.ctrlKey)return
   const tab={Escape:'pause',KeyJ:'quest',KeyI:'items'}[e.code]
   if(!tab&&!blocked)return
   e.preventDefault();e.stopImmediatePropagation()
   if(!blocked&&!e.repeat)open(tab)
 },true)
 if(walkScene.career)walkScene.openTask=()=>{if(!blocked)open('task')}
 const interact=walkScene.interact,verb=walkScene.verb
 walkScene.interact=site=>site.id===1?()=>open('inn'):interact(site)
 walkScene.verb=site=>site.id===1?'歇脚':site.id===12?(document.querySelector('#taskList span')?.textContent==='采买白布'?'交易':'查看收条'):verb(site)
 $('exit').onclick=()=>{guide(false);open('pause')}
 $('exit').textContent='行动菜单'
 post('street',state())
 setInterval(()=>{if(!blocked&&!document.hidden)send()},500)
}
connectStreet()

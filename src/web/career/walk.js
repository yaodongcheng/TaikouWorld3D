// One-shot buttons and already filtered analog input come from the parent.
walkScene.instant=new URLSearchParams(location.search).has('instant')
if(intro){
 document.body.classList.add('hide')
 $('hud').style.display='none'
}else{
 const params=new URLSearchParams(location.search)
 const body=document.body
 body.classList.add('career')
 const skin=document.createElement('link')
 skin.rel='stylesheet';skin.href='./career-field.css'
 $('walkHud').shadowRoot.append(skin)
 let morning=params.has('morning')
 function fieldSettings(large,show){
  body.classList.toggle('largeType',!!large)
  body.classList.toggle('noTask',!show)
  const task=$('taskList')
  if(!task)return
  task.dataset.kind='主命'
  if(task.firstChild.textContent==='采买白布')task.lastChild.textContent=morning?'今日午前':'明日午前'
  if(task.onclick)return
  task.tabIndex=0
  task.setAttribute('role','button')
  task.onclick=()=>walkScene.openTask?.()
  task.onkeydown=e=>{
   if(e.code==='Enter'||e.code==='Space'){e.preventDefault();task.click()}
  }
 }
 fieldSettings(params.has('large'),!params.has('untracked'))
 const projected=new T.Vector3()
 const signs=sites.map(site=>{
  const tag=document.createElement('div')
  tag.hidden=true;tag.className='shopSlip'
  tag.textContent=site.id===1?site.name:'布店'
  $('hud').append(tag)
  return {site,tag,anchor:new T.Vector3(site.x,2.3,site.z)}
 })
 walkScene.updateSigns=(x,z)=>{
  camera.updateMatrixWorld()
  const tracking=!body.classList.contains('noTask')&&$('taskList')?.firstChild.textContent==='采买白布'
  for(const {site,tag,anchor} of signs){
   const d=Math.hypot(site.x-x,site.z-z)
   const p=projected.copy(anchor).project(camera)
   const show=d>=reach&&d<23&&Math.abs(p.z)<1&&Math.abs(p.x)<.92&&p.y<.69&&p.y>-.55
   if(tag.hidden===show)tag.hidden=!show
   if(!show)continue
   tag.classList.toggle('objective',!!tracking&&site.id===12)
   tag.style.left=((1+p.x)*50).toFixed(2)+'%'
   tag.style.top=((1-p.y)*50).toFixed(2)+'%'
  }
 }
 const guideNote=document.querySelector('#book .guide p')
 guideNote.textContent='向北沿街走，街西赤帘是旅宿，街东靛帘是布店。E / A 交互，Tab / Y 切换视角，J / X 手札，Esc / 菜单 暂停。'
 let controlled=false,lastPad=0
 const clear=()=>{if(controlled){joystick.fill(0);walkScene.field.pick(false);controlled=false}}
 addEventListener('message',e=>{
  const a=e.data
  if(e.source===parent&&a?.type==='resume'){
   walkScene.instant=a.instant;morning=a.morning
   fieldSettings(a.large,a.show)
  }
  if(e.source===parent&&a?.kind==='cloth:back')fieldSettings(body.classList.contains('largeType'),!body.classList.contains('noTask'))
  if(e.source!==parent||a?.type!=='pad')return
  if(a.stop||document.body.classList.contains('counter')||!book.hidden){
   if(a.back&&!book.hidden)guide(false)
   clear();return
  }
  controlled=true;lastPad=performance.now()
  joystick[0]=a.lx;joystick[1]=-a.ly
  rig.look(a.rx*a.dt*2.24,a.ry*a.dt*1.44)
  $('talk').querySelector('kbd').textContent='A'
  walkScene.field.pick(a.stance)
  if(a.arrow)walkScene.field.arrow(a.arrow)
  if(a.menu||a.book||a.back)dispatchEvent(new KeyboardEvent('keydown',{code:a.book?'KeyJ':'Escape'}))
  else if(a.interact)action?.()
  else if(a.view)toggle()
 })
 setInterval(()=>{if(performance.now()-lastPad>450)clear()},220)
 addEventListener('keydown',e=>{if(e.isTrusted){clear();$('talk').querySelector('kbd').textContent='E'}})
}

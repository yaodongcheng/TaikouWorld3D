// The iframe owns the existing dojo input loop. Only a verified phase ends a lesson.
;(()=>{
 if(new URLSearchParams(location.search).has('career')){
   // Join the live HUD when the dojo creates it, including after a retry.
   const watchHud=new MutationObserver(()=>{
     const root=document.getElementById('raid')?.shadowRoot
     if(!root||root.querySelector('link[data-field]'))return
     const skin=document.createElement('link')
     skin.rel='stylesheet';skin.href='./career-field.css';skin.dataset.field=''
     root.append(skin)
   })
   watchHud.observe(document.body,{childList:true})
 }
 if(parent===window)return
 const send=(phase)=>parent.postMessage({type:'practice',phase},'*')
 let phase=''
 const watch=setInterval(()=>{
   const hud=document.getElementById('raid')
   const next=hud?.dataset.phase
   if(!next||phase===next)return
   phase=next
   send(next)
   if(next==='won'||next==='lost')clearInterval(watch)
 },150)
 window.addEventListener('keydown',e=>{
   if(e.code==='F10'){e.preventDefault();e.stopImmediatePropagation();send('retreat')}
 },true)
})()

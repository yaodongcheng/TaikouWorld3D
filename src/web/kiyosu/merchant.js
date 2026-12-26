// Only mounted in the local cloth-order review. Keep the dojo itself unchanged.
function merchantStreet(){
 const host=$('walkHud'),root=host.shadowRoot,field=walkScene.field
 const css=document.createElement('style')
 css.textContent=`
   .field:after{background:radial-gradient(ellipse at 52% 42%,transparent 60%,#11161a38)}
   .field:not(.stancePick) .stanceWheel{filter:drop-shadow(0 2px 2px #100e0ab3);opacity:.87}
   .field .stanceWheel{pointer-events:auto;cursor:pointer}
   .field .ability{color:#eee6d5;text-shadow:0 1px 4px #161616}
   .field .cross{filter:saturate(.76)}
   .field .cross .tile:not(:first-child){pointer-events:auto;cursor:pointer}
   .field .cross .tile:hover{border-color:#d3bf91}
   .field.stancePick .cross .tile{pointer-events:none}
   .field.stancePick .stancePrompt span{pointer-events:auto;cursor:pointer}
   .field.stancePick .stancePrompt span:hover{color:white}
   .field.stancePick .stanceWheel{filter:brightness(1.15) drop-shadow(0 2px 5px #100e0a)}
 `
 root.append(css)
 const current=()=>root.querySelector('main')
 const active=()=>current().classList.contains('stancePick')
 const choose=['ArrowUp','ArrowLeft','ArrowDown']
 root.addEventListener('click',e=>{
   if(e.target.matches('.stanceWheel')){field.pick(!active());return}
   if(e.target.matches('.stancePrompt span')){
     field.arrow(choose[Array.from(e.target.parentNode.children).indexOf(e.target)]);field.pick(false);return
   }
   const item=e.target.closest('.cross .tile')
   if(item&&!active()){
     const index=Array.from(item.parentNode.children).indexOf(item)
     if(index>0)field.arrow(['','ArrowLeft','ArrowRight','ArrowDown'][index])
   }
 })
 const observer=new MutationObserver(()=>document.body.classList.toggle('picking',active()))
 observer.observe(current(),{attributes:true,attributeFilter:['class']})
 canvas.addEventListener('pointerdown',()=>field.pick(false))
 const params=new URLSearchParams(location.search)
 if(!walkScene.career&&!params.get('door'))startAt(43.2,38.8,.98)
 const guideText=document.querySelector('#book .guide p')
 guideText.textContent='到靛帘前轻按 E 与弥七交易。← / → 换左右手，↓ 换道具。持打刀时长按 E，再按 ↑ / ← / ↓ 选段，也可点架势盘和段位名称。'
 if(parent!==window){
   const ask=()=>{
     release();field.pick(false)
     document.body.classList.add('counter','bargain')
     parent.postMessage('cloth:ask','*')
   }
   walkScene.verb=site=>site.id===12?($('taskList')?'交易':'查看收条'):'查看'
   walkScene.interact=site=>site.id===12?ask:null
   window.addEventListener('message',e=>{
     if(e.source!==parent||e.data?.kind!=='cloth:back')return
     release();document.body.classList.remove('counter','bargain')
     if(e.data.paid)$('taskList')?.remove()
   })
 }
 if(walkScene.career)return
 // Keep the same street, willow, and entry points, with lower afternoon sun.
 const hemi=scene.children.find(obj=>obj.isHemisphereLight)
 hemi.intensity=1.02;hemi.color.setHex(0xd3e5fc);hemi.groundColor.setHex(0xc4a98a)
 sun.color.setHex(0xffe4b8);sun.intensity=3.15
 const update=walkScene.update
 walkScene.update=(time,x,z)=>{
   update(time,x,z)
   sun.position.set(x-39,29,z+19)
 }
 scene.fog.color.setHex(0xb8c2bc);scene.fog.density=.013
 const ground=scene.children.find(o=>o.material?.map?.repeat.x===31)
 if(ground?.material.normalScale)ground.material.normalScale.setScalar(.27)
 // Familiar shapes from the same kit cluster along the edges of the footpath.
 tree(46,-52.8,7.7)
 tree(38.9,-35.1,6.8)
 tree(44.3,-18.8,6.1)
 origin(46.65,-41.9,-.18)
 barrel(0,0,.31);barrel(.1,.64,.23);wall(0,.25,.72,1.32)
 origin(39.4,-44.6,.21)
 wood(0,.23,0,1.14,.16,2.1,pine)
 for(const dx of [-.42,.42])for(const dz of [-.85,.85])wood(dx,.12,dz,.11,.24,.12,dark)
 for(const dz of [-.56,0,.56])bale(0,.31,dz)
 bale(0,.76,.27);shade(0,0,2.2,3.9);wall(0,0,1.14,2.1)
 origin()
 flush()
}
merchantStreet()

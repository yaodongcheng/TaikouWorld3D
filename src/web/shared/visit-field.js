import {createStanceWheel} from 'stance-wheel'
import {order,stances} from '@combat/armory'

// Same shadow root, player HUD and starting equipment as a normal dojo match.
// The scene feeds its own vitals and equipment. Never touch a dojo save.
export function mountField(host,options={}){
 const root=host.attachShadow({mode:'open'})
 const style=document.createElement('style'),pane=document.createElement('main')
 style.textContent=null /* RAID_STYLE */
 root.append(style,pane)
 const raidBridge={main:pane,sky:false,pairAvailable:true,draw:decorate}
 /* RAID_COMPONENTS */

 const show=createStanceWheel(),stanceCodes=['ArrowUp','ArrowLeft','ArrowDown']
 let stance=0,picking=false,energy=100,health=150,maximum=150
 if(options.katana){
   rack[0]=[-1,-1,-1]
   rack[1]=[5,-1,-1]
   quick.splice(1)
   held[0]=held[1]=0
   grip=1
   stance=2000
 }
 function resize(){
   const {width,height}=options.viewport?.getBoundingClientRect()??{width:innerWidth,height:innerHeight}
   if(!width||!height)return
   const scale=Math.min(width/1920,height/1080)
   if(options.viewport)main.style.transform='translate(-50%,-50%) scale('+scale+')'
   else fit()
   main.style.width=width/scale+'px'
   main.style.height=height/scale+'px'
 }
 function meter(i,value,max){
   const section=main.querySelectorAll('.vitals section')[i]
   section.querySelector('i').style.width=value*100/max+'%'
   section.querySelector('em').textContent=value+' / '+max
 }
 function decorate(){
   meter(0,health,maximum)
   meter(1,energy,100)
   for(const el of main.querySelectorAll('[data-cool]'))el.hidden=true
   main.classList.toggle('stancePick',picking)
   if(primary()!==5||grip!==1)stance=0
   show(main,stance,stances[stance]??'常规持用')
   if(!picking)return
   const prompt=document.createElement('div')
   prompt.className='stancePrompt'
   prompt.innerHTML=order.map((id,i)=>'<span class="'+(stance===id?'selected':'')+'">'+
     ['↑','←','↓'][i]+' '+stances[id]+'</span>').join('')
   if(grip!==1)prompt.insertAdjacentHTML('beforeend','<small>选段后双手持刀</small>')
   main.append(prompt)
 }
 render()
 resize()
 if(options.viewport)new ResizeObserver(resize).observe(options.viewport)
 else window.addEventListener('resize',resize)
 return {
   inputMap,
   view(overhead){sky=overhead;render()},
   vitals(hp,max,value,stock){
     if(health===hp&&maximum===max&&energy===value&&quantity[6]===stock)return
     health=hp;maximum=max;energy=value
     if(quantity[6]!==stock){
       quantity[6]=stock
       render()
     }else{
       meter(0,hp,max)
       meter(1,value,100)
     }
   },
   read(){return [held[0],held[1],itemIndex,stance]},
   equip(values){
     if(!Array.isArray(values)||values.length!==4)return
     const [left,right,item,pose]=values
     if(![0,1,2].includes(left)||![0,1].includes(right)||![0,1].includes(item))return
     held[0]=left;held[1]=right;itemIndex=item
     stance=right===0&&order.includes(pose)?pose:0
     grip=stance?1:-1;picking=false;render()
   },
   pick(on){
     if(picking===on||on&&primary()!==5)return
     picking=on
     render()
   },
   arrow(code){
     if(picking){
       const i=stanceCodes.indexOf(code)
       if(i<0)return
       stance=order[i]
       if(grip!==1)toggleGrip(1)
     }else if(options.katana)return // Fixed field kit has no alternate weapon or item.
     else if(code==='ArrowDown')itemIndex=next(occupied(quick),itemIndex)
     else if(code==='ArrowLeft'||code==='ArrowRight')cycle(Number(code==='ArrowRight'))
     else return
     render()
   },
   stamina(value){
     if(energy===value)return
     energy=value
     meter(1,value,100)
   }
 }
}

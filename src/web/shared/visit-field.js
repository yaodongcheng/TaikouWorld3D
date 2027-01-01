import {order} from '@combat/armory'

// Same shadow root, player HUD and starting equipment as a normal dojo match.
// The scene feeds its own vitals and equipment. Never touch a dojo save.
export function mountField(host,options={}){
 const root=host.attachShadow({mode:'open'})
 const style=document.createElement('style'),pane=document.createElement('main')
 style.textContent=null /* RAID_STYLE */
 // H04 revision 2 uses the same live meter elements and the same 1920-unit
 // coordinate system as the equipment. Keep the ordinary walking skin intact.
 if(options.battle){
   const skin=document.createElement('style')
   skin.textContent=`
     main.field .vitals{left:114px;top:53px;padding:3px 16px 3px 4px;gap:0}
     main.field .vitals:before{inset:0;transform:none;background:var(--wa-sumi),#112c3eeb;opacity:.92}
     main.field .vitals section{height:30px;gap:14px}
     main.field .vitals section b,main.field .vitals section+section b{width:386px;box-shadow:0 0 0 1px #bea57169}
     main.field .vitals section b i{background-color:#ff5b39}
     main.field .vitals section+section b i{background-color:#9ceabd}
     main.field .vitals section em,main.field .vitals section+section em{width:106px;font:bold 22px/1 Georgia,serif}
   `
   root.append(skin)
 }
 root.append(style,pane)
 const raidBridge={main:pane,sky:false,pairAvailable:true,draw:decorate}
 /* RAID_COMPONENTS */

 // The pose belongs to the actor. The lower right belongs to fieldActions.
 let stance=0,energy=100,health=150,maximum=150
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
   if(primary()!==5||grip!==1)stance=0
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
     grip=stance?1:-1;render()
   },
   arrow(code){
     if(options.katana)return // Fixed field kit has no alternate weapon or item.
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

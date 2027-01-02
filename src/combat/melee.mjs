import {strikeTiming,order,katanaBranches} from './armory.mjs'
import {queueCut,branch,chargeStep,evadeDirection} from './swordplay.mjs'
import {drain,recover,resolveContact,recordExchange} from './exchange.mjs'
import {selectOpponent} from './spatial.mjs'
import {stepOpponents} from '../ai/encounter.mjs'

const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const face=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function fighter(id,side,x,y,hp){
  return {id,side,x,y,dir:side>0?0:Math.PI,hp,max:hp,hit:0,swing:0,block:false,dx:0,dy:0,
    wait:0,wind:0,stamina:100,rest:0,medicine:3,stance:2000,roll:0,broken:0,guardTime:0,cut:null}
}
export function melee(f,input,dt,combat,onContact){
  if(!combat?.contacts)throw Error('缺少近战接触判定')
  const [p,...others]=f.actors
  const age=f.combatTick=(f.combatTick??0)+1
  const {minX=-Infinity,maxX=Infinity,minY=-Infinity,maxY=Infinity}=f.bounds??{}
  function move(a,x,y,drive=false){
    const px=a.x,py=a.y
    a.x=clamp(px+x,minX,maxX);a.y=clamp(py+y,minY,maxY)
    if(combat.site){
      const next=combat.site.slide(px,-py,a.x,-a.y)
      a.x=next.x;a.y=-next.z
    }
    if(drive){a.dx=a.x-px;a.dy=a.y-py}
  }
  for(const a of f.actors){
    a.dx=a.dy=0
    for(const k of ['hit','wait','swing','roll','broken'])a[k]=Math.max(0,a[k]-dt)
    recover(a,a.broken,a.block||a.roll||a.hit||a.sprinting,a.cut||a.wind||a.swing)
    if(a.push){
      const d=a.push*dt
      move(a,d*Math.sin(a.pushDir),d*Math.cos(a.pushDir))
      a.push=a.push<.08?0:a.push*.83
    }
  }
  function stagger(a){
    a.broken=a.wait=1.15
    a.punished=false;a.pending=null
    a.block=false
    a.wind=a.swing=0
    a.cut=null
  }
  function evade(a,angle){
    const dir=evadeDirection(Math.PI-angle,Math.PI-a.dir)
    drain(a,18)
    a.roll=.42;a.wait=.51;a.block=false;a.rollDir=angle
    a.rollClip=dir.id;a.dir=Math.PI-dir.yaw
    combat.feedback?.roll?.(a)
  }
  function contact(a,b,act,hit){
    const before=b.hp
    const exchange=resolveContact(a,b,act,{
      guard:b.block,angle:face(b,a)-b.dir,guardTicks:Math.round(b.guardTime*60),exposed:!!b.broken
    })
    // Observers need the committed target before recoil clears the windup.
    if(before>0)onContact?.(a,b,exchange)
    if(before>0&&b.hp===0)b.downedBy=a.id
    if(a.cut)a.cut.spent=true
    f.stop=Math.max(f.stop||0,exchange.stop)
    if(hit)Object.assign(hit,{result:exchange.result,execution:exchange.execution,charged:exchange.charged})
    if(hit?.velocity){
      b.pushDir=face(a,b)
      b.push=exchange.guarded?.8:act.heavy?3.2:1.65
    }
    recordExchange(combat.trace,age,60,a.id,b.id,act,hit,exchange.result,before-b.hp)
    combat.feedback?.contact?.(exchange,b,hit,act)
    if(exchange.guarded){
      const key=b.side>0?'alliedBlocks':'enemyBlocks'
      f[key]=(f[key]??0)+1
      for(const actor of exchange.broken)stagger(actor)
      if(exchange.perfect){
        a.wait=1.3;a.hit=.3
        a.cut=a.pending=null;a.wind=a.swing=0
        f.deflects=(f.deflects||0)+1
      }
      f.parries++
      return exchange
    }
    b.hit=.24;b.wind=b.swing=0;b.wait=Math.max(.45,b.wait)
    b.cut=b.pending=null
    if(a===p){
      f.hits++
      if(!b.broken){drain(b,act.damage*18,0);if(!b.stamina&&b.hp)stagger(b)}
    }
    if(!hit?.velocity)move(b,.36*Math.sin(a.dir),.36*Math.cos(a.dir))
    return exchange
  }
  const x=input.x||0,y=input.y||0
  const nearest=a=>selectOpponent(a,f.actors,(u,b)=>u.side===b.side?Infinity:distance(u,b))
  const target=others.find(a=>a.id===input.lock&&a.side<0&&a.hp)
  const foe=target||nearest(p)
  const previous=p.cut
  let pressed=input.roll?'evade':input.skill?'iai':input.heavy?'heavy':input.attack?'light':null
  if(previous){
    if(pressed&&pressed!=='iai'&&(input.tap||pressed==='evade')){
      const orders={first:p.pending,clear(){p.pending=null}}
      queueCut({action:previous,stamina:p.stamina},orders,age,
        order=>{p.pending={type:order.type,until:order.until}},p.broken,pressed)
    }
    if(p.pending?.until<age)p.pending=null
    if(input.guard&&previous.frame>=previous.guardAt){p.cut=p.pending=null;pressed=null}
    else if((pressed==='evade'||p.pending?.type==='evade')&&previous.frame>=previous.dodge){
      pressed='evade';p.cut=p.pending=null
    }else if(previous.frame>=previous.link){
      pressed=p.pending?.type??pressed
      p.cut=p.pending=null
    }
  }
  const busy=p.broken||p.hit||p.roll||p.cut
  if(!busy&&order.includes(input.stance))p.stance=input.stance
  const attacking=pressed&&pressed!=='evade'
  p.block=!!input.guard&&!busy&&p.stamina>0
  p.guardTime=p.block?p.guardTime+dt:0
  p.walk=!!input.walk&&!input.sprint
  p.sprinting=!!(input.sprint&&(x||y)&&!busy&&!p.block&&!attacking&&p.stamina>=1)
  if(!busy&&!p.wait){
    if(pressed==='evade'&&p.stamina>=18){
      evade(p,x||y?Math.atan2(x,y):p.dir+Math.PI)
    }else if(input.use&&p.medicine&&p.hp<p.max){
      p.medicine--;p.hp=Math.min(p.max,p.hp+3);p.wait=.65
    }else if(attacking&&!p.block){
      const skill=pressed==='iai',heavy=pressed==='heavy'
      const execute=!!(foe?.broken&&!foe.punished&&distance(p,foe)<2.1&&
        Math.cos(face(p,foe)-p.dir)>Math.cos(.95)&&(combat.visible?.(p,foe)??true))
      const chain=katanaBranches[p.stance][+heavy]
      const choice=branch(previous,pressed,chain.length,!skill&&!execute&&previous?.stance===p.stance)
      const id=execute?3300:skill?5003:chain[choice.index]
      const cost=skill?38:(heavy?28:18)+(p.stance===3000?5:p.stance===4000?-5:0)
      if(p.stamina>=cost){
        if(foe&&(target||distance(p,foe)<3.5))p.dir=face(p,foe)
        // Only charted katana cuts. Timing and pose advance on the same 60 Hz tick.
        const timing=strikeTiming({id,n:Infinity,row:[,,3664]})
        p.cut={...timing,...choice,id,attack:true,type:pressed,stance:p.stance,
          heavy:heavy||skill||execute,frame:0,execute,executionBonus:2,final:execute||skill||choice.final,
          buffer:Math.max(6,timing.link-15),close:timing.link+14,
          damage:skill?5:(heavy?3:2)+(p.stance===3000?1:p.stance===4000?-1:0)}
        drain(p,cost)
      }
    }
  }
  if(p.roll)move(p,dt*6*Math.sin(p.rollDir),dt*6*Math.cos(p.rollDir))
  else if(!p.broken&&!p.hit){
    if(!p.cut){
      if(target||p.block&&foe)p.dir=face(p,foe)
      else if(x||y)p.dir=Math.atan2(x,y)
    }
    if(p.sprinting)p.stamina=Math.max(0,p.stamina-dt*20)
    const speed=p.block?1.65:p.cut?1.6:p.sprinting?6.6:input.walk?1.8:4.7
    const v=dt*speed/Math.max(1,Math.hypot(x,y))
    move(p,x*v,y*v,true)
    if(p.cut){
      const c=p.cut
      c.hold=!!input.charge&&c.type==='heavy'&&!c.execute
      c.frame+=chargeStep(c,1,1,()=>combat.feedback?.charged?.(p))
      if(c.id===5003&&c.frame>=22&&c.frame<=32)move(p,.1*Math.sin(p.dir),.1*Math.cos(p.dir))
    }
  }
  stepOpponents(p,others,f.actors,age,dt,{move,evade,nearest,visible:combat.visible,site:combat.site})
  for(const a of f.actors)for(const b of f.actors){
    if(!a.hp||!b.hp||a===b)continue
    const gap=.86-distance(a,b)
    if(gap>0){const d=face(b,a);move(a,.5*gap*Math.sin(d),.5*gap*Math.cos(d))}
  }
  combat.contacts(f.actors,contact)
}

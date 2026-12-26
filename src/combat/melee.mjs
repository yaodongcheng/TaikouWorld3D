import {strikeTiming,order} from './armory.mjs'
import {drain,recover,resolveContact} from './exchange.mjs'

const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const face=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function fighter(id,side,x,y,hp){
  return {id,side,x,y,dir:side>0?0:Math.PI,hp,max:hp,hit:0,swing:0,block:false,dx:0,dy:0,
    wait:0,wind:0,stamina:100,rest:0,medicine:3,stance:2000,roll:0,broken:0,guardTime:0,cut:null}
}
export function melee(f,input,dt,combat){
  if(!combat?.contacts)throw Error('缺少近战接触判定')
  const [p,...others]=f.actors
  const {minX=-Infinity,maxX=Infinity,minY=-Infinity,maxY=Infinity}=f.bounds??{}
  function move(a,x,y,drive=false){
    const px=a.x,py=a.y
    a.x=clamp(px+x,minX,maxX);a.y=clamp(py+y,minY,maxY)
    if(drive){a.dx=a.x-px;a.dy=a.y-py}
  }
  for(const a of f.actors){
    a.dx=a.dy=0
    for(const k of ['hit','wait','swing','roll','broken'])a[k]=Math.max(0,a[k]-dt)
    recover(a,a.broken,a.block||a.roll||a.hit||a.sprinting,a.cut)
  }
  function stagger(a){
    a.broken=a.wait=1.15
    a.block=false
    a.wind=a.swing=0
    a.cut=null
  }
  function contact(a,b,act){
    const exchange=resolveContact(a,b,act,{
      guard:b.block,angle:face(b,a)-b.dir,guardTicks:Math.round(b.guardTime*60)
    })
    if(exchange.guarded){
      for(const actor of exchange.broken)stagger(actor)
      if(exchange.perfect){
        a.wait=1.3;a.hit=.3
        f.deflects=(f.deflects||0)+1
      }
      f.parries++
      return
    }
    b.hit=.24;b.wind=b.swing=0;b.wait=Math.max(.45,b.wait)
    b.cut=null
    if(a===p){f.hits++;drain(b,act.damage*18,0);if(!b.stamina)stagger(b)}
    move(b,.36*Math.sin(a.dir),.36*Math.cos(a.dir))
  }
  const x=input.x||0,y=input.y||0
  const nearest=a=>f.actors.filter(b=>a.side!==b.side&&b.hp).sort((b,c)=>distance(a,b)-distance(a,c))[0]
  const target=others.find(a=>a.id===input.lock&&a.side<0&&a.hp)
  const foe=target||nearest(p)
  const busy=p.broken||p.hit||p.roll||p.cut
  if(!busy&&order.includes(input.stance))p.stance=input.stance
  const attacking=input.attack||input.heavy||input.skill
  p.block=!!input.guard&&!busy&&p.stamina>0
  p.guardTime=p.block?p.guardTime+dt:0
  p.walk=!!input.walk&&!input.sprint
  p.sprinting=!!(input.sprint&&(x||y)&&!busy&&!p.block&&!attacking&&p.stamina>=1)
  if(!busy&&!p.wait){
    if(input.roll&&p.stamina>=18){
      drain(p,18);p.roll=.42;p.wait=.51
      p.dir=x||y?Math.atan2(x,y):p.dir+Math.PI
      p.block=false
    }else if(input.use&&p.medicine&&p.hp<p.max){
      p.medicine--;p.hp=Math.min(p.max,p.hp+3);p.wait=.65
    }else if(attacking&&!p.block){
      const id=input.skill?5003:p.stance+(input.heavy?300:100)
      const cost=input.skill?38:(input.heavy?28:18)+(p.stance===3000?5:p.stance===4000?-5:0)
      if(p.stamina>=cost){
        if(foe&&(target||distance(p,foe)<3.5))p.dir=face(p,foe)
        // Only charted katana cuts. Timing and pose advance on the same 60 Hz tick.
        const {on,off,link}=strikeTiming({id,n:Infinity,row:[,,3664]})
        p.cut={id,frame:0,on,off,link,damage:input.skill?5:(input.heavy?3:2)+(p.stance===3000?1:p.stance===4000?-1:0)}
        drain(p,cost)
      }
    }
  }
  if(p.roll)move(p,dt*6*Math.sin(p.dir),dt*6*Math.cos(p.dir))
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
      c.frame++
      if(c.id===5003&&c.frame>=22&&c.frame<=32)move(p,.1*Math.sin(p.dir),.1*Math.cos(p.dir))
      if(c.frame>=c.link)p.cut=null
    }
  }
  for(const a of others){
    if(!a.hp||a.hit||a.broken)continue
    const other=nearest(a),prior=f.actors.find(q=>q.id===a.pursuit&&q.hp)
    const b=a.pressLeader&&p.hp?p:prior&&other&&distance(a,prior)<distance(a,other)+.3?prior:other
    if(!b)continue
    a.pursuit=b.id
    if(a.wind>0){
      a.wind=Math.max(0,a.wind-dt)
      if(!a.wind){a.wait=1.05;a.swing=.36}
    }else if(!a.swing){
      a.dir=face(a,b)
      if(distance(a,b)>1.55){
        const v=Math.min(distance(a,b)-1.55,dt*(a.side<0?2.05:1.25))
        move(a,Math.sin(a.dir)*v,Math.cos(a.dir)*v,true)
      }else if(!a.wait)a.wind=a.side<0?.68:.86
    }
  }
  for(const a of f.actors)for(const b of f.actors){
    if(!a.hp||!b.hp||a===b)continue
    const gap=.86-distance(a,b)
    if(gap>0){const d=face(b,a);move(a,.5*gap*Math.sin(d),.5*gap*Math.cos(d))}
  }
  combat.contacts(f.actors,contact)
}

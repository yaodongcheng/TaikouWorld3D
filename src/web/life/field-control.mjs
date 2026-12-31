import {fighter,melee} from '../../combat/melee.mjs'

import {jumpCost,jumpTicks,jumpLift} from '../../combat/swordplay.mjs'
import {fieldMotion,gatherTicks,landTicks} from './field-motion.mjs'
import {drain} from '../../combat/exchange.mjs'

// Measure the physical press, including when both edges arrive between frames.
export function shiftGesture(){
  let since=null
  const delay=180
  return {
    down(now){since??=now},
    sprint(now){return since!==null&&now-since>=delay},
    up(now){
      const evade=since!==null&&now-since<delay
      since=null
      return evade
    },
    clear(){since=null}
  }
}

// Control only the current participant. Residents in the opening are not enemies.
// The field combat sampler owns cut windows, defence, evasion and stamina at 60 Hz.
export function fieldControl(combat){
  let animate,motion,owner,body,bout,carry=0,commands=[],draw=0,sheathe=0,armed=false,winded=false
  let aim=false,close=false,held=false,charge=0,recoil=0,raise=0
  let airborne=0,landing=0,vx=0,vy=0,wantsBow=false,release=false
  const tick=1/60
  function lower(){
    aim=close=held=wantsBow=release=false
    charge=recoil=raise=0
  }
  function reset(){
    lower()
    commands=[];airborne=landing=vx=vy=draw=sheathe=carry=0;armed=winded=false;owner=body=bout=null
  }
  function bind(a){
    if(owner===a)return
    reset()
    owner=a
    animate=fieldMotion()
    motion=animate(0,{})
    a.arrows??=12
    body=Object.assign(fighter(a.id,1,a.x,a.y,a.hp),{dir:Math.PI-a.heading,stamina:a.stamina})
    bout={actors:[body]}
    combat.reset(bout.actors,false)
  }
  function command(key,dir){
    if(!body)return
    if(key==='cancel'){
      const bow=aim||wantsBow||commands.some(c=>c.key==='aim')
      lower();commands=[]
      if(!bow&&armed&&!body.cut&&!body.roll&&!sheathe&&!airborne){sheathe=Math.max(1,29-draw);draw=0}
      return
    }
    if(key==='lower'||key==='up'||commands.length<12)commands.push({key,dir})
  }
  function step(a,walk,dt,dx,dy,input){
    bind(a)
    const {sprint,guard,heading=a.heading,shoot}=input
    const startX=a.x,startY=a.y
    // Resolve every displacement against the actual street before sampling the rig.
    const sampler={contacts(actors,resolve){
      if(airborne){
        body.dx=vx*tick;body.dy=vy*tick
        body.x+=body.dx;body.y+=body.dy
      }
      walk(a,body.x-a.x,body.y-a.y)
      body.dx=a.x-body.x+body.dx
      body.dy=a.y-body.y+body.dy
      body.x=a.x;body.y=a.y
      combat.contacts(actors,resolve)
    }}
    carry+=dt
    while(carry>=tick-1e-9){
      carry=Math.max(0,carry-tick)
      let roll=false,attack=false,heavy=false
      const p=body
      if(draw>0)draw--
      if(sheathe>0&&!--sheathe)armed=false
      if(recoil>0)recoil--
      if(p.stamina>24)winded=false
      if(landing)landing--
      if(airborne&&!--airborne)landing=landTicks
      const {key,dir}=commands[0]??{}
      if(key&&!(draw&&['down','heavy'].includes(key))){
        commands.shift()
        if(key==='lower')lower()
        else if(key==='aim')wantsBow=true
        else if(key==='zoom'&&aim)close=!close
        else if(key==='up'&&held)release=true
        else if(key==='jump'&&!airborne&&!p.cut&&!p.roll&&!draw&&!sheathe&&p.stamina>=jumpCost){
          lower()
          drain(p,jumpCost,jumpTicks)
          airborne=jumpTicks+gatherTicks;landing=0
          const speed=p.sprinting?6.6:2.65
          if(dx||dy){
            vx=dx*speed;vy=dy*speed
            p.dir=Math.atan2(dx,dy)
          }else{
            // Releasing the stick on the takeoff tick retains the last legal ground displacement.
            vx=p.dx/tick;vy=p.dy/tick
          }
        }else if(key==='evade'&&!airborne){
          lower();draw=sheathe=0;roll=true
        }else if(key==='nock'&&aim){
          if(!recoil&&a.arrows>0)held=true
        }else if((key==='down'||key==='heavy')&&!aim&&!wantsBow&&!p.roll&&!airborne){
          if(sheathe){draw=29-sheathe;sheathe=0}
          else if(!armed){draw=29;armed=true}
          else{attack=key==='down';heavy=key==='heavy'}
        }
      }
      if(wantsBow&&!aim&&!p.cut&&!p.roll&&!airborne&&!sheathe){
        aim=close=true;draw=0
      }
      if(aim){
        raise=Math.min(1,raise+tick*4)
        if(held&&!release)charge=Math.min(1,charge+tick/.56)
        if(release&&raise>=.65){
          if(a.arrows>0&&shoot?.(charge)){a.arrows--;recoil=12}
          charge=0;held=release=false
        }
      }
      // Retain takeoff momentum, with limited steering and the usual street collision.
      if(airborne&&(dx||dy)){
        const speed=Math.max(Math.hypot(vx,vy),2.65)
        vx+=(dx*speed-vx)*.055;vy+=(dy*speed-vy)*.055
      }
      const block=guard&&!airborne&&!aim&&!p.roll
      if(block){armed=true;sheathe=0}
      if((aim||attack||heavy||block||roll)&&!p.cut&&!p.roll)p.dir=Math.PI-heading
      const fast=sprint&&!airborne&&!winded&&!aim&&!draw&&!sheathe&&p.stamina>=1
      const scale=airborne?0:fast||p.cut||block||roll?1:(aim?1.45:2.65)/4.7
      const [x,y]=roll&&dir?dir:[dx,dy]
      melee(bout,{x:x*scale,y:y*scale,sprint:fast,roll,attack,heavy,tap:attack||heavy,
        guard:block&&!draw,stance:2000},tick,sampler)
      if(p.sprinting&&p.stamina<1)winded=true
      if(aim||block&&!p.cut)p.dir=Math.PI-heading
      a.heading=Math.PI-p.dir
      a.stamina=p.stamina
      motion=animate(tick,{...snapshot(),moving:Math.hypot(p.dx,p.dy)>.00001})
    }
    a.moving=Math.hypot(a.x-startX,a.y-startY)>.0001
  }
  function state(){return body?{...snapshot(),motion}:null}
  function snapshot(){
    if(!body)return null
    const p=body
    return {armed:armed&&!aim,jump:airborne,lift:jumpLift(Math.min(airborne,jumpTicks)),airSpeed:airborne?Math.hypot(vx,vy):0,landing,draw,sheathe,aim,close,held,raise,charge,recoil,roll:p.rollClip&&p.roll?p.rollClip:0,
      cut:p.cut?.id??0,frame:p.cut?.frame,guard:p.block,sprint:p.sprinting,arrows:owner.arrows}
  }
  return {step,command,reset,bind,state,
    get pose(){return body&&combat.read(0,1)},
    get aiming(){return aim},get close(){return close},
    get busy(){return !!(airborne||aim||draw||sheathe||body?.roll||body?.cut||body?.block||body?.sprinting)}}
}

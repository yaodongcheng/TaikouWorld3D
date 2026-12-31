import {fighter,melee} from '../../combat/melee.mjs'

// Control only the current participant. Residents in the opening are not enemies.
// The field combat sampler owns cut windows, defence, evasion and stamina at 60 Hz.
export function fieldControl(combat){
  let owner,body,bout,carry=0,commands=[],draw=0,sheathe=0,armed=false,winded=false
  let aim=false,close=false,held=false,charge=0,recoil=0,raise=0
  const tick=1/60
  function lower(){
    aim=close=held=false
    charge=recoil=raise=0
  }
  function reset(){
    lower()
    commands=[];draw=sheathe=carry=0;armed=winded=false;owner=body=bout=null
  }
  function bind(a){
    if(owner===a)return
    reset()
    owner=a
    a.arrows??=12
    body=Object.assign(fighter(a.id,1,a.x,a.y,a.hp),{dir:Math.PI-a.heading,stamina:a.stamina})
    bout={actors:[body]}
    combat.reset(bout.actors,false)
  }
  function command(key){
    if(!body)return
    if(key==='cancel'){
      lower();commands=[]
      if(armed&&!body.cut&&!body.roll&&!sheathe){sheathe=Math.max(1,29-draw);draw=0}
      return
    }
    if(key==='up'&&!held&&!aim)return
    if(commands.length<12)commands.push(key)
  }
  function step(a,walk,dt,dx,dy,input){
    bind(a)
    const {sprint,guard,heading=a.heading,shoot}=input
    const startX=a.x,startY=a.y
    // Resolve every displacement against the actual street before sampling the rig.
    const sampler={contacts(actors,resolve){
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
      const key=commands[0]
      if(key&&!(draw&&['down','heavy'].includes(key))){
        commands.shift()
        if(key==='evade'){
          lower();draw=sheathe=0;roll=true
        }else if(key==='aim'&&!p.cut&&!p.roll){
          if(aim){close=!close;held=false;charge=0}
          else{aim=true;close=true;armed=false;draw=sheathe=0}
        }else if(key==='lower'){
          lower()
        }else if(key==='up'&&held){
          if(aim&&a.arrows>0&&raise>=.65&&shoot?.(charge)){
            a.arrows--;recoil=12
          }
          charge=0;held=false
        }else if(key==='down'&&aim){
          if(!recoil&&a.arrows>0)held=true
        }else if((key==='down'||key==='heavy')&&!aim&&!p.roll){
          if(sheathe){draw=29-sheathe;sheathe=0}
          else if(!armed){draw=29;armed=true}
          else{attack=key==='down';heavy=key==='heavy'}
        }
      }
      if(aim){
        raise=Math.min(1,raise+tick*4)
        if(held)charge=Math.min(1,charge+tick/.56)
      }
      if(guard&&!aim&&!p.roll){armed=true;sheathe=0}
      if((aim||attack||heavy||guard||roll)&&!p.cut&&!p.roll)p.dir=Math.PI-heading
      const fast=sprint&&!winded&&!aim&&!draw&&!sheathe&&p.stamina>=1
      const scale=fast||p.cut||guard||roll?1:(aim?1.45:2.65)/4.7
      melee(bout,{x:dx*scale,y:dy*scale,sprint:fast,roll,attack,heavy,tap:attack||heavy,
        guard:guard&&!aim&&!draw,stance:2000},tick,sampler)
      if(p.sprinting&&p.stamina<1)winded=true
      if(aim||guard&&!p.roll&&!p.cut)p.dir=Math.PI-heading
      a.heading=Math.PI-p.dir
      a.stamina=p.stamina
    }
    a.moving=Math.hypot(a.x-startX,a.y-startY)>.0001
  }
  function state(){
    if(!body)return null
    const p=body
    return {armed,draw,sheathe,aim,close,held,raise,charge,recoil,roll:p.rollClip&&p.roll?p.rollClip:0,
      cut:p.cut?.id??0,frame:p.cut?.frame,guard:p.block,sprint:p.sprinting,arrows:owner.arrows}
  }
  return {step,command,reset,bind,state,
    get pose(){return body&&combat.read(0,1)},
    get aiming(){return aim},get close(){return close},
    get busy(){return !!(aim||draw||sheathe||body?.roll||body?.cut||body?.block||body?.sprinting)}}
}

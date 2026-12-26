import {createCommandBuffer} from '@astra/engine/input'
import {createSlots,followVelocity} from '@astra/engine/motion'
import {createEventTrace} from '@astra/engine/simulation'
import {drain,recover} from '../../src/combat/exchange.mjs'
import {beginCut,queueCut,advanceCut,cutIntent} from '../../src/combat/swordplay.mjs'
import {assignRival,partner,observe,rivals} from './duel-tactics.js'
import {locomotion} from '../../src/combat/locomotion.mjs'
import {createViewRig} from '@astra/engine/controls'
import {distance,bearing,wrap,direction,towards,advance,pose} from '../../src/combat/spatial.mjs'
import {createElementCombat} from '../../src/combat/elemental.mjs'
import {createSparring} from '../../src/combat/sparring.mjs'
import {arts,dt,dojoExtent} from './world.js'

export const slots=Object.keys(arts)
const costs=[17,24,22,24,22,20,16,14,15,30]
export const waits=[2.4,7,3.3,3.8,4,3,7,6,3,6]
export const ranges=[12,10,6,8,10,12,4,0,6,8]
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const point=a=>[a.x,-a.z,0]
export function createArena(w,deliver=()=>{},duel=null,rank=1){
  const trace=globalThis.location?.search?.includes('trace=1')?createEventTrace(1024):null
  const emit=trace?(kind,a,data)=>{
    trace.record(age,kind,{actor:a?.id,frame:a?.action?.frame,part:data?.part,
      target:data?.defender,result:data?.result,point:data?.point?.toArray?.()})
    deliver(kind,a,data)
  }:deliver
  const orders=createCommandBuffer(),velocity=new Float64Array(2),attackers=createSlots(2)
  function buffer(command){
    orders.push(command,command.until-age,{replace:true,inclusive:true})
  }
  const p=w.player,walls=[],logs=[],cool=slots.map(()=>0)
  let target=null,phase='ready',age=0
  p.stamina=100;p.rest=0
  let substitute=0,hitStop=0,guard=false,guardTime=0,regen=0,hitCount=0
  let camp=null,jump=0,finishFrame=0
  const broken=a=>a.breakUntil>age
  // Camp visitors never participate in enemy selection or damage resolution.
  function prepare(){
    if(phase!=='ready')return
    phase='camp'
    camp=[
      {id:'guide',title:'道馆师范',x:.45,z:.45,options:['交谈','请教剑术','开始切磋']},
      {id:'vendor',title:'行商',x:2.18,z:1.24,options:['交谈','买伤药','买解毒药']},
      {id:'chest',title:'军需箱',x:-1.32,z:1.47}
    ]
    for(const a of foes)a.hidden=true
    w.visitors=camp.slice(0,2).map((v,i)=>({...v,id:101+i,team:0,civilian:true,status:foes[0].status,clip:'ready',pose:0,yaw:bearing(v,p)}))
    Object.assign(chest,{x:camp[2].x,z:camp[2].z,hp:100})
  }
  function beginFight(){
    if(phase==='camp'){
      for(const a of foes)a.hidden=false
      w.visitors=null;chest.hp=0;camp=null
      Object.assign(p,{x:0,z:2.95,yaw:Math.PI,action:null,lift:0,clip:'ready',pose:0,
        gait:null,guardPose:false,kamaRig:null})
      age=jump=guardTime=p.rest=0;p.stamina=100;guard=false;orders.clear()
      rig.look(rig.yaw-Math.PI/2,0)
    }else if(phase!=='ready')return
    phase='running'
    if(duel){p.vx=p.vz=0;duel.bake(p);duel.bake(foes[0])}
  }
  const reactions={p,duel,emit,line,broken,kill,
    scored:()=>hitCount++,defense:()=>({guard,guardTime}),
    interrupt(){
      for(const shot of w.magic.values())if(!shot.started||shot.def.payload.dash)w.magic.cancel(shot.id)
    },
    escape(a){
      if(!substitute)return false
      reactions.interrupt()
      substitute=0
      logs.push({x:p.x,z:p.z,life:75})
      emit('escape',p)
      p.x=a.x;p.z=a.z;advance(p,a.yaw,-1.26);constrain(p);p.yaw=bearing(p,a)
      emit('escape',p);start(a,'broken');return true
    }
  }
  const elements=createElementCombat({...reactions,dt,arts,live:()=>live(),spend,
    freeze:t=>{hitStop=Math.max(hitStop,t)}})
  const {start,damage}=elements
  const sparring=duel&&createSparring({...reactions,observe,now:()=>age,
    freeze:t=>{hitStop=t},clearOrder:()=>orders.clear(),
    stopGuard(){orders.clear();guard=false;guardTime=0}})
  const controller={duel:!!duel,damage,impact,sweep,release:name=>emit('release',p,name)}
  w.deploy(controller)
  const foes=w.people.filter(a=>a.team),chest=w.people.find(a=>a.material==='wood')
  for(const [i,a] of foes.entries()){a.delay=25+i*13;a.slot=i}
  if(duel){
    Object.assign(foes[0],{stamina:100,rest:0,braceAge:0})
    assignRival(foes[0],rank)
  }
  const limitX=duel?dojoExtent.x:8.72,minZ=duel?-dojoExtent.z:-4.7,maxZ=duel?dojoExtent.z:4.74
  const cameraWalls=duel?[[0,-limitX-1.09,limitX+1.09],[1,-maxZ-1.09,-minZ+1.09]]:[[0,-12,12],[1,-9.1,5.98]]
  const rig=createViewRig({distance:duel?4.88:4.32,pitch:duel?.216:.29,overheadDistance:12.7,overheadPitch:duel?34*Math.PI/180:1.04,obstruction:(o,d,max)=>{
    for(const [i,min,high] of cameraWalls){
      if(Math.abs(d[i])>.0001)max=Math.min(max,((d[i]>0?high:min)-o[i])/d[i])
    }
    for(let t=.05;t<max;t+=.08){
      const x=o[0]+t*d[0],z=-o[1]-t*d[1]
      if(blocked(x,z,.28)||!duel&&z< -4.86&&[5.6,8.1].some(v=>Math.abs(Math.abs(x)-v)<.54))return t
    }
    return Math.max(.04,max)
  }})
  function blocked(x,z,r=.28){
    return walls.some(b=>{
      const dx=x-b.x,dz=z-b.z
      return Math.abs(dx*b.c-dz*b.s)<1.55+r&&Math.abs(dx*b.s+dz*b.c)<.24+r
    })
  }
  function line(a,b){
    if(!walls.length)return true
    const n=Math.ceil(distance(a,b)*6)
    for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.05))return false
    return true
  }
  function constrain(a){
    a.x=clamp(a.x,-limitX,limitX);a.z=clamp(a.z,minZ,maxZ)
    for(const b of walls)if(blocked(a.x,a.z)){
      const dx=a.x-b.x,dz=a.z-b.z,l=dx*b.c-dz*b.s,n=dx*b.s+dz*b.c
      if(Math.abs(l)>=1.83||Math.abs(n)>=.52)continue
      const f=(n<0?-.53:.53)-n
      a.x+=b.s*f;a.z+=b.c*f
    }
    a.x=clamp(a.x,-limitX,limitX);a.z=clamp(a.z,minZ,maxZ)
  }
  const live=()=>foes.filter(a=>a.hp>0)
  function pick(dir=0){
    const list=live().map(a=>({id:a.id,position:point(a),a}))
    return rig.select(point(p),list,target?.id,dir)?.a??null
  }
  function lock(dir=0,preferred=null){
    target=target&&!dir?null:foes.includes(preferred)&&preferred.hp?preferred:pick(dir)
    return target
  }
  function aim(override,reach=9){
    if(override)return override
    if(target?.hp)return target
    const best=pick(),a=rig.yaw+Math.PI/2
    if(best&&Math.abs(wrap(bearing(p,best)-a))<.47)return best
    const end={x:p.x,z:p.z};advance(end,a,reach);return end
  }
  function sweep(from,to,shot){
    if(!shot.speed)return
    const pos={x:to[0],z:-to[1]}
    if(blocked(pos.x,pos.z,.08))return {position:from}
    for(const a of foes)if(a.hp&&distance(pos,a)<(shot.def.payload.dash?.49:.38))
      return {position:to,target:a.id}
  }
  function impact(name,x,z){
    if(name==='rampart'){
      walls.push({x,z,s:Math.sin(p.yaw),c:Math.cos(p.yaw),yaw:p.yaw,life:300})
      emit('stone',{x,z})
    }
    if(name==='decoy'){substitute=108;emit('arm',p)}
    if(name==='gale'){
      w.wind=Math.sin(p.yaw)*2.4
      const dir=direction(p.yaw)
      for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
        const u=x+j*.44,v=z+k*.44
        if(w.grid.kind[w.index(u,v)]===3)w.paint(u+dir.x*1.2,v+dir.z*1.2,.37,3)
      }
    }
  }
  function kill(a){
    a.hp=0;a.status.clear();a.dark=0;start(a,'fallBack')
    if(a===p){w.magic.clear();w.dismiss()}
    emit('fall',a)
  }
  function spend(amount){
    if(p.stamina<amount){emit('tired',p);return false}
    drain(p,amount)
    return true
  }
  function order(type,focus=null,valid=null){
    if(phase!=='running'&&!(camp&&['jump','evade'].includes(type)))return
    if(duel){
      if(!queueCut(p,orders,age,buffer,broken(p),type,focus,valid))return
    }else if(type==='light'&&orders.first&&orders.first.type!=='light'&&orders.first.until>=age)return
    if(type==='evade'||orders.first?.type!=='evade'||orders.first.until<age)buffer({type,focus,valid,until:age+(duel&&type==='evade'?22:16)})
  }
  function castOrAttack(move){
    const {type,focus}=orders.first
    orders.advance(0,cmd=>(!cmd.valid||cmd.valid())&&(!cmd.from||cmd.from===p.action))
    if(!orders.length)return
    const slot=slots.indexOf(type),evade=type==='evade'
    if(jump)return
    if(p.action){
      const ok=duel&&evade&&p.action.dodge!=null?p.action.frame>=p.action.dodge:p.action.chain||evade&&p.action.name==='parry'
      if(!ok)return
    }
    if(w.magic.size){
      const flying=[...w.magic.values()]
      if(flying.some(s=>s.started&&s.def.payload.dash))return
      if(evade){
        if(p.stamina<18)return
        w.magic.cancelWhere(s=>!s.started)
      }else if(slot>=0||flying.some(s=>!s.started))return
    }
    orders.clear()
    if(type==='jump'){
      if(!spend(10))return
      p.action=null;jump=36;emit('jump',p);return
    }
    if(evade){
      if(!spend(18))return
      if(duel){duel.roll(p,move);emit('roll',p);return}
      const act=start(p,'roll')
      act.yaw=Math.hypot(move.x,move.z)>.1?Math.atan2(move.x,move.z):p.yaw+Math.PI
      p.yaw=act.yaw;emit('roll',p);return
    }
    const chosen=aim(focus,slot<0?2:ranges[slot])
    if(slot>=0){
      if(cool[slot]>0){emit('cool',p);return}
      if(!p.status.allows('cast')||!spend(costs[slot]))return
      let d=Math.min(distance(p,chosen),ranges[slot])
      if(type==='rampart')d=Math.max(1.3,d)
      const end={x:p.x,z:p.z}
      advance(end,bearing(p,chosen),d)
      const old=p.yaw
      w.jutsu(type,end.x,end.z)
      if(type==='decoy')p.yaw=old
      cool[slot]=Math.round(waits[slot]*60)
      p.action=null;emit('cast',p,type)
      return
    }
    const {skill,heavy,opener,cost}=cutIntent(p,type,age,duel)
    if(!spend(cost))return
    if(duel){
      const enemy=foes[0]
      const soft=!focus&&!target&&distance(p,enemy)<2.85&&Math.abs(wrap(bearing(p,enemy)-rig.yaw-Math.PI/2))<.96
      const at=focus??target??(soft?enemy:null)
      const desired=at?bearing(p,at):rig.yaw+Math.PI/2
      p.yaw=towards(p.yaw,desired,.64)
      beginCut(duel,p,type,skill,opener,at??chosen,type==='heavy'&&sparring.canExecute(enemy)?enemy:null)
      if(skill)emit('technique',p,type)
      return
    }
    if(!focus&&!target){
      p.yaw=rig.yaw+Math.PI/2
      const near=live().filter(a=>distance(p,a)<2.32&&Math.abs(wrap(bearing(p,a)-p.yaw))<1.14).sort((a,b)=>distance(p,a)-distance(p,b))[0]
      if(near)p.yaw=bearing(p,near)
    }else p.yaw=bearing(p,chosen)
    elements.attack(type,skill,heavy,age)
  }
  function actionStep(a){
    const act=a.action
    if(!act)return false
    if(duel&&!act.graph)return duel.step(a,a===p?foes[0]:p,emit)
    return elements.advanceAction(a,act)
  }
  function playerTurn(input){
    let move=input.move??{x:0,z:0}
    const last=p.gait
    p.gait=null
    if(duel&&broken(p)){
      p.guardPose=guard=false;guardTime=0;orders.clear()
      if(!actionStep(p))pose(p,'broken',40)
      return
    }
    if(!p.status.allows('move')){
      p.guardPose=guard=false;p.action=null;pose(p,'hurt',8);return
    }
    if(duel){
      advanceCut(p,input,orders,age,buffer,castOrAttack,move,jump,w.magic.size)
    }else if(orders.first)castOrAttack(move)
    const shot=w.magic.values().next().value
    const busy=shot&&(!shot.started||shot.def.payload.dash)
    guard=!jump&&!busy&&(!duel||p.stamina>0)&&!!input.guard&&(!p.action||p.action.name==='parry'||p.action.block)
    p.guardPose=guard
    guardTime=guard?guardTime+1:0
    if(actionStep(p)){p.vx=p.vz=0;return}
    if(busy){pose(p,shot.started?'charge':'ready',age);return}
    const stick=Math.min(1,Math.hypot(move.x,move.z))
    if(duel){
      const weight=(move.x||move.z) ? .55 : .68
      followVelocity(velocity,p.vx??0,p.vz??0,move.x,move.z,weight)
      p.vx=velocity[0];p.vz=velocity[1]
      move={x:p.vx,z:p.vz}
    }
    const speed=Math.min(1,Math.hypot(move.x,move.z))
    const facing=target?.hp?target:guard?input.aim??aim(null):null
    const heading=Math.atan2(move.x,move.z)
    const desired=facing?bearing(p,facing):speed>.05?heading:p.yaw
    const turn=wrap(desired-p.yaw)
    p.yaw=towards(p.yaw,desired,facing?.45:.43)
    const sprint=!!(!jump&&input.sprint&&p.stamina>1&&!guard)
    const travelSpeed=(guard?1.92:sprint?6.12:4.18)*p.status.multiplier('speed')
    const profile=p.kit??p.travelProfile
    if(duel&&profile&&!jump){
      // Use intent for gait edges. Deceleration would otherwise insert a
      // walk between a run and its braking clip on every stick release.
      p.gait=locomotion(profile,last,stick,wrap(heading-p.yaw),sprint,guard,turn,speed*travelSpeed)
      // Turn clips start facing away from their end heading. Applying the
      // controller's gradual rotation too would turn the character twice.
      if(p.gait.kind==='turn'&&last?.kind!=='turn')p.yaw=desired
    }
    if(speed<.04){pose(p,guard?'guard':'ready',age);return}
    if(sprint)drain(p,.19,18)
    const scale=travelSpeed*dt
    p.x+=move.x*scale;p.z+=move.z*scale
    const rel=wrap(heading-p.yaw)
    const clip=guard&&!duel?'guard':Math.abs(rel)>2.35?'back':Math.abs(rel)>.78?rel>0?'left':'right':sprint?'sprint':'run'
    p.stride=(p.stride??0)+speed*(sprint?1.2:.94)
    pose(p,clip,p.stride)
  }
  function enemies(){
    attackers.clear()
    for(const a of foes)if(a.action?.name==='enemyCut')attackers.reserve(a.id)
    const ranked=live().sort((a,b)=>distance(a,p)-distance(b,p))
    for(const [rank,a] of ranked.entries()){
      if(!a.status.allows('attack')){a.action=null;pose(a,'hurt',9);continue}
      if(actionStep(a))continue
      let d=distance(p,a),yaw=bearing(a,p)
      a.yaw=towards(a.yaw,yaw,.24)
      if(a.delay>0)a.delay--
      a.role=rank===0?'lead':rank<3?'flank':'reserve'
      if(d<1.82&&rank<3&&attackers.available&&!a.delay&&line(a,p)&&p.hp&&
          (!attackers.used||p.stamina<18||age-(p.lastThreat??0)>=18)){
        p.lastThreat=age
        start(a,'enemyCut');a.delay=48+a.slot*3;attackers.reserve(a.id);emit('warn',a);continue
      }
      const limit=rank<3?1.39:2.6+rank*.22
      const sign=a.slot%2?1:-1
      const step=rank<3?1.96:1.35
      let motion=d>limit+.16?1:d<limit-.24?-.73:0
      if(motion&&age>20+a.slot*4){
        if(!line(a,p))yaw+=sign*1.2
        else if(rank>=1&&d>2.01)yaw+=sign*(rank<3?.56:.35)
        advance(a,yaw,step*motion*dt)
        pose(a,motion>0?'walk':'back',age+a.slot*9)
      }else{
        if(rank>=2)advance(a,yaw+sign*Math.PI/2,.009)
        pose(a,'ready',age+13*a.slot)
      }
    }
  }
  function separate(){
    const bodies=[p,...live()]
    for(let i=0;i<bodies.length;i++){
      const a=bodies[i]
      for(const b of bodies.slice(i+1)){
        const gap=.69-distance(a,b)
        if(gap<=0||a.action?.safe)continue
        const yaw=bearing(a,b)
        advance(a,yaw,-gap*.5);advance(b,yaw,gap*.5)
      }
      constrain(a)
    }
  }
  function step(input={}){
    if(phase!=='running'&&!camp){
      if(phase==='won'||phase==='lost'){
        p.gait=null
        // Finish the swing and fall while combat time, damage and input stay stopped.
        if(duel&&hitStop){hitStop--;return}
        finishFrame++
        for(const a of [p,...foes]){
          if(!a.hp){
            if(!a.action||a.action.graph.ended)continue
            actionStep(a)
          }else if(duel){
            if(!actionStep(a))pose(a,'ready',finishFrame)
          }else continue
          if(duel)duel.bake(a)
        }
      }
      return
    }
    if(hitStop){hitStop--;return}
    age++
    orders.advance(1)
    for(let i=0;i<cool.length;i++)if(cool[i])cool[i]--
    for(const list of [walls,logs])for(let i=list.length-1;i>=0;i--)if(--list[i].life<=0)list.splice(i,1)
    if(substitute>0)substitute--
    if(duel){
      recover(p,broken(p)||p.action?.broken,input.guardHeld||input.guard,p.action?.attack)
      if(!camp)recover(foes[0],broken(foes[0])||foes[0].action?.broken,foes[0].bracing||foes[0].action?.block,foes[0].action?.attack)
    }else if(p.rest)p.rest--
    else p.stamina=Math.min(100,p.stamina+(guard?.19:.46))
    if(p.hp&&++regen>=780){regen=0;p.hp=Math.min(150,p.hp+4)}
    if(target&&!target.hp)target=pick()
    for(const a of [p,...foes]){
      if(a.injury)a.injury--
      if(a.air)a.air--
      if(a.dark&&a.hp&&--a.dark%30===0){
        a.hp=Math.max(0,a.hp-5);if(!a.hp)kill(a)
      }
      if(!a.hp)actionStep(a)
    }
    if(jump)jump--
    if(p.hp)playerTurn(input)
    // 36 simulation steps. Horizontal movement remains controllable, no invulnerability.
    const t=jump/36
    p.lift=3.24*t*(1-t)
    if(jump&&!p.action)pose(p,'run',10+Math.floor(8*(1-t)))
    if(camp){
      for(const a of w.visitors){a.pose++;a.yaw=towards(a.yaw,bearing(a,p),.09)}
      for(const a of camp)if(!a.taken&&distance(a,p)<.85)advance(p,bearing(a,p),.85-distance(a,p))
      constrain(p)
      if(duel&&(p.travelProfile||p.kit))duel.bake(p)
      return
    }
    if(p.hp){
      if(duel)partner(foes[0],p,{broken,actionStep,duel,emit,line,age,guard,dt})
      else enemies()
    }
    w.step()
    separate()
    if(duel)sparring.step(foes[0],guard,age)
    for(const a of [p,...foes])if(!a.hp&&a.action?.name!=='fallBack')kill(a)
    if(target&&!target.hp)target=pick()
    if(!p.hp||!live().length){
      phase=p.hp?'won':'lost';orders.clear();emit(phase,p)
    }
  }
  return {rig,foes,walls,logs,cool,step,order,lock,aim,live,trace:()=>trace?.snapshot(),
    get opponent(){return foes[0].profile?.label},
    cycleRival(){
      if(!duel||phase!=='ready'&&!camp)return
      assignRival(foes[0],(foes[0].rank+1)%rivals.length)
    },
    get broken(){return !!duel&&broken(p)},
    get exposed(){return duel&&!broken(p)&&p.stamina>=23&&sparring.canExecute(foes[0])},
    duel:!!duel,chest,prepare,start:beginFight,get camp(){return camp},
    prepareGrip(hand){
      const act=p.action
      if(!act?.attack)return true
      const start=act.opener
      // Only undo the initial five ticks, before sound, sweep or a guard read.
      if(!start||start.type!==(hand?'light':'offhand')||age-start.age>=5||act.spent||hitStop)return false
      p.action=null
      p.stamina=start.stamina
      p.rest=Math.max(0,start.rest-(age-start.age))
      orders.clear()
      return true
    },
    clearOrder(){orders.clear()},get jumping(){return jump>0},
    get busy(){return !!(p.action&&!p.action.chain||w.magic.size||jump)},
    take(id){
      if(phase!=='running'||p.action||jump||!p.hp||w.magic.size)return false
      if(id===6&&p.hp<150){p.hp=Math.min(150,p.hp+50);return true}
      if(id===15&&p.status.get('poison')){p.status.remove('poison','dispel');return true}
      return false
    },
    get phase(){return phase},get age(){return age},get stamina(){return p.stamina},
    get target(){return target},get guard(){return guard},get hits(){return hitCount},
    get substitute(){return substitute},get frozen(){return !!hitStop}}
}

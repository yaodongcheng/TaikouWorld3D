import {createCommandBuffer} from '@astra/engine/input'
import {createSlots,followVelocity} from '@astra/engine/motion'
import {createEventTrace} from '@astra/engine/simulation'
import {nextCut} from './armory.js'
import {assignRival,chooseCut,readWindup,observe,rivals} from './duel-tactics.js'
import {locomotion} from './locomotion.js'
import {createViewRig} from '@astra/engine/controls'
import {animationGraph} from '@astra/engine/animation'
import {arts,dt,dojoExtent} from './world.js'

export const slots=Object.keys(arts)
const costs=[17,24,22,24,22,20,16,14,15,30]
export const waits=[2.4,7,3.3,3.8,4,3,7,6,3,6]
export const ranges=[12,10,6,8,10,12,4,0,6,8]
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const point=a=>[a.x,-a.z,0]
const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
const direction=yaw=>({x:Math.sin(yaw),z:Math.cos(yaw)})
const towards=(a,b,k)=>a+wrap(b-a)*k
const advance=(a,yaw,d)=>{a.x+=Math.sin(yaw)*d;a.z+=Math.cos(yaw)*d}
const states={},define=(key,frames,markers=[])=>{
  states[key]={duration:frames/60,events:markers.map(([i,id])=>({at:i/60,id}))}
}
// Clip windows from the shared sword set. Use the same markers for pose, damage and audio.
for(const [name,on,off,chain,out] of [['slash1',13,28,30,46],['slash2',14,29,31,47],['slash3',20,35,37,53],['strong',33,48,50,72]])
  define(name,out,[[on-4,'swing'],[on,'open'],[off,'close'],[chain,'chain']])
define('roll',50,[[2,'safe'],[22,'unsafe'],[33,'chain']])
define('hurt',19);define('parry',14);define('broken',45);define('fallBack',145)
define('enemyCut',81,[[22,'swing'],[33,'open'],[45,'close']])
const timeline=animationGraph({initial:'hurt',states})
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
  let target=null,phase='ready',age=0,chain=0,chainUntil=0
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
  function start(a,name){
    const act={name,open:false,chain:false,safe:false,touched:new Set()}
    act.graph=timeline(e=>{
      if(e.id==='swing')emit('swing',a)
      if(e.id==='open'||e.id==='close')act.open=e.id==='open'
      if(e.id==='safe'||e.id==='unsafe')act.safe=e.id==='safe'
      if(e.id==='chain')act.chain=true
    },name)
    a.action=act
    return act
  }
  function kill(a){
    a.hp=0;a.status.clear();a.dark=0;start(a,'fallBack')
    if(a===p){w.magic.clear();w.dismiss()}
    emit('fall',a)
  }
  function damage(a,art){
    if(!a.hp)return
    const force=art===arts.spiral||art===arts.gale||art.heavy
    a.hp=Math.max(0,a.hp-art.damage)
    hitCount++
    if(art===arts.darkfire)a.dark=240
    if(!a.hp)kill(a)
    else if(art.damage>0){
      if(duel){
        if(!broken(a))duel.recoil(a,p,null,force)
        if(art.reaction)emit('element',a,art.reaction)
      }
      else start(a,force?'broken':'hurt')
    }
    if(force){a.push=art===arts.spiral?13:9;a.direction=bearing(p,a);a.air=23}
    hitStop=Math.max(hitStop,force?5:2)
    emit('hit',a,art.damage)
  }
  function drain(a,amount,delay=29){
    a.stamina=Math.max(0,a.stamina-amount)
    a.rest=delay
  }
  function spend(amount){
    if(p.stamina<amount){emit('tired',p);return false}
    drain(p,amount)
    return true
  }
  function recover(a,holding){
    // The break and the empty meter share the simulation clock, including hit stop.
    if(broken(a)||a.action?.broken){a.stamina=0;return}
    if(a.rest>0){a.rest--;return}
    if(holding||a.action?.attack)return
    a.stamina=Math.min(100,a.stamina+.46)
  }
  function receive(a){
    if(!p.hp||p.action?.safe)return
    if(substitute>0){
      for(const shot of w.magic.values())if(!shot.started||shot.def.payload.dash)w.magic.cancel(shot.id)
      substitute=0
      logs.push({x:p.x,z:p.z,life:75})
      emit('escape',p)
      p.x=a.x;p.z=a.z;advance(p,a.yaw,-1.26);constrain(p);p.yaw=bearing(p,a)
      emit('escape',p);start(a,'broken');return
    }
    if(guard&&Math.abs(wrap(bearing(p,a)-p.yaw))<1.45){
      if(guardTime<=10||spend(13)){
        if(guardTime<=10)start(a,'broken')
        start(p,'parry');emit('block',p);hitStop=3;return
      }
    }
    p.hp=Math.max(0,p.hp-11)
    p.injury=13;hitStop=4;emit('hurt',p,11)
    if(!p.hp){kill(p);return}
    for(const shot of w.magic.values())if(!shot.started||shot.def.payload.dash)w.magic.cancel(shot.id)
    start(p,p.stamina<12?'broken':'hurt')
    p.push=3.5;p.direction=a.yaw
  }
  function canExecute(enemy){
    return broken(enemy)&&!enemy.punished&&distance(p,enemy)<2.1&&
      Math.abs(wrap(bearing(p,enemy)-p.yaw))<.95&&line(p,enemy)
  }
  function contact(a,b,act,hit){
    const defender=b===p
    const front=Math.abs(wrap(bearing(b,a)-b.yaw))<1.43
    const guarding=front&&(defender?guard:b.bracing)
    if(guarding&&b.stamina>0){
      const perfect=(defender?guardTime:b.braceAge)<=8
      // Swing cost was paid on windup. Impact adds pressure to the attacking blade.
      drain(a,perfect?(act.heavy?56:42):(act.heavy?16:10),perfect?55:29)
      if(!perfect)drain(b,act.charged?36:act.heavy?23:12,0)
      const breaks=[]
      function breakGuard(actor,other){
        duel.recoil(actor,other,hit,true,'break')
        actor.breakUntil=age+actor.action.duration
        actor.stamina=actor.rest=0
        actor.punished=false
        if(actor!==p)actor.regroup=true
        if(actor===p){guard=p.guardPose=false;guardTime=0;orders.clear()}
        breaks.push(actor)
      }
      if(!a.stamina)breakGuard(a,b)
      else if(perfect){
        duel.recoil(a,b,hit,true)
        if(a===p)orders.clear()
      }
      else if(a===p){
        duel.recoil(a,b,hit,true,'block')
        orders.clear()
      }
      if(!b.stamina)breakGuard(b,a)
      else duel.recoil(b,a,hit,act.heavy&&!perfect,'block')
      hitStop=breaks.length?7:perfect?5:2
      hit.result=breaks.length?'break':perfect?'deflect':'block'
      if(defender)observe(a,perfect?'parried':'blocked',age)
      emit(perfect?'deflect':'block',b,hit)
      for(const actor of breaks)emit('guardBreak',actor,hit)
      return
    }
    if(defender&&substitute>0){receive(a);return}
    const execute=act.execute&&broken(b)&&!b.punished
    if(broken(b))b.punished=true
    hit.execution=!!execute
    hit.charged=!!act.charged
    b.hp=Math.max(p.kit?.passive?1:0,b.hp-act.damage-(execute?42:0))
    if(defender){
      for(const shot of w.magic.values())if(!shot.started||shot.def.payload.dash)w.magic.cancel(shot.id)
      orders.clear();guard=false;guardTime=0
      observe(a,'landed',age)
      b.injury=10
    }else hitCount++
    hit.result='hit'
    hitStop=execute?9:act.charged?7:act.heavy?5:act.final?4:3
    if(!b.hp)kill(b)
    else if(!broken(b)||!b.action?.broken)duel.recoil(b,a,hit,act.heavy)
    else duel.impact(b,a,hit,act.heavy)
    if(b.hp&&b.team&&act.final&&!broken(b))b.delay=Math.max(b.delay,[34,23,13][b.rank])
    emit(defender?'hurt':'hit',b,hit)
    if(execute)emit('execute',b,hit)
  }
  function partner(a){
    if(!a.hp)return
    if(broken(a)||a.action?.broken){actionStep(a);return}
    if(!a.status.allows('attack')){a.action=null;a.bracing=false;pose(a,'hurt',8);return}
    if(actionStep(a))return
    if(p.kit?.passive){a.bracing=false;a.yaw=bearing(a,p);a.hp=a.maxHp;pose(a,'ready',age);return}
    const d=distance(a,p),yaw=bearing(a,p),clear=line(a,p)
    a.closing=(a.lastDistance??d)-d;a.lastDistance=d
    const boss=a.rank===2
    a.phase=boss&&a.hp<=a.maxHp*.5?2:1
    if(a.breath){
      if(d<2.45||a.hp!==a.breathHp){a.breath=0;a.healAt=age+140}
      else{
        if(!--a.breath){a.hp=Math.min(a.maxHp,a.hp+28);a.recoveries--;emit('mend',a)}
        pose(a,'brace',12);return
      }
    }
    if(a.recoveries&&a.hp<a.maxHp*.35&&d>3.35&&age>=(a.healAt??0)){
      a.breath=44;a.breathHp=a.hp;emit('recovering',a);return
    }
    a.yaw=towards(a.yaw,yaw,.26)
    if(a.delay>0)a.delay--
    if(a.bracing){
      if(++a.braceAge<=23&&d<2.8){pose(a,'guard',age);return}
      a.bracing=false;a.delay=6
    }
    const response=readWindup(a,p,d,age,clear&&Math.abs(wrap(yaw-a.yaw))<1.2)
    if(response==='sidestep'){
      const side=yaw+(a.turn%2?1:-1)*Math.PI/2
      drain(a,18);duel.roll(a,direction(side));a.delay=2;emit('roll',a);return
    }
    if(response==='guard'){
      a.bracing=true;a.braceAge=1;pose(a,'guard',age);return
    }
    if(a.stamina>=a.profile.reserve)a.regroup=false
    if(a.stamina<12)a.regroup=true
    const exposed=broken(p)&&!p.punished
    if(exposed&&a.delay<100)a.delay=0
    const name=clear&&chooseCut(a,p,d,wrap(yaw-a.yaw),guard,age)
    const heavy=name==='strong'||name==='overheadCut'
    const cost=heavy?23:12
    if(name){
      drain(a,cost)
      duel.attack(a,name,p,heavy?28:19,heavy)
      a.lastMove=name
      a.turn++;a.delay=Math.round((a.counter?41:heavy?46:32)*a.profile.initiative/(a.phase===2?1.3:1));a.counter=false
      emit('warn',a);return
    }
    // A short retreat after a committed attack, then circle or re-enter reach.
    let dir=yaw,pace=0,clip='ready'
    if(!clear){dir+=1.22;pace=2.15;clip='run'}
    else if((a.regroup||a.response?.result==='miss'&&age-a.response.age<40)&&d<2.12){
      dir+=Math.PI;pace=1.65;clip='back'
    }
    else if(d>2.23||!a.regroup&&d>1.65&&a.delay<=8){pace=d>3||exposed?2.9:1.9;clip=d>3||exposed?'run':'walk'}
    else if(d<1.15||(a.delay>27||a.regroup)&&d<1.89){dir+=Math.PI;pace=1.52;clip='back'}
    else if(a.delay>9){
      const sign=a.turn%2?1:-1
      dir+=sign*1.53;pace=1.05;clip=sign>0?'left':'right'
    }
    if(pace)advance(a,dir,pace*a.profile.pace*dt*a.status.multiplier('speed'))
    pose(a,clip,age)
  }
  function order(type,focus=null,valid=null){
    if(phase!=='running'&&!(camp&&['jump','evade'].includes(type)))return
    if(duel){
      if(broken(p))return
      const act=p.action
      if(orders.first&&age>orders.first.until)orders.clear()
      if(orders.first?.type==='evade'&&type!=='evade')return
      if(act?.attack&&type==='evade'&&act.spent){
        buffer({type,focus,valid,from:act,until:age+Math.max(22,Math.ceil(act.dodge-act.frame)+2)})
        return
      }
      if(act?.attack&&(type==='light'||type==='heavy')){
        if(act.frame<act.buffer&&!act.spent)return
        if(p.stamina<(type==='heavy'?23:12)&&orders.first)return
        // A confirmed hit can precede the buffer (e.g. a long chain throw).
        // Retain the press only for this attack, even if hit stop intervenes.
        buffer({type,focus,valid,from:act,until:age+Math.max(16,Math.ceil(act.link-act.frame)+2)})
        return
      }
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
    const skill={iai:[25,51,2.58],riposte:[18,37,2.1],counter:[20,40,2.17],offhand:[9,19,1.72]}[type]
    const heavy=type==='heavy'||type==='iai'
    // A bumper can start its normal action immediately, before Y joins it.
    const opener=duel&&(type==='light'||type==='offhand')?
      {type,age,stamina:p.stamina,rest:p.rest}:null
    const cost=skill?.[0]??(heavy?23:12)
    if(!spend(cost))return
    if(duel){
      const enemy=foes[0]
      const soft=!focus&&!target&&distance(p,enemy)<2.85&&Math.abs(wrap(bearing(p,enemy)-rig.yaw-Math.PI/2))<.96
      const at=focus??target??(soft?enemy:null)
      const desired=at?bearing(p,at):rig.yaw+Math.PI/2
      p.yaw=towards(p.yaw,desired,.64)
      const prev=p.action,kit=p.kit,normal=type==='light'||type==='heavy'
      const count=normal?(kit?kit.table[kit.stance][Number(heavy)].length:heavy?1:3):1
      const linked=normal&&prev?.attack&&!prev.final&&prev.frame<=prev.close&&
        prev.kit===kit&&prev.stance===kit?.stance&&prev.grip===p.gripMode
      const index=linked&&prev.type===type?prev.index+1:0
      const final=index===count-1
      const clip=({iai:'drawCut',offhand:'quickCut',counter:'overheadCut',riposte:'quickCut',heavy:'strong'})[type]??'slash'+Math.min(3,index+1)
      // A high cleave reaches the lowered torso. Contact still requires a real sweep.
      const execute=type==='heavy'&&canExecute(enemy)
      const motion=execute&&kit?kit.pack.get(3300):kit?nextCut(kit,type,index):null
      const act=duel.attack(p,execute?'overheadCut':clip,execute?enemy:at??chosen,skill?.[1]??(heavy?44:normal&&final?35:26),heavy,motion)
      Object.assign(act,{type,index,final,linked,kit,stance:kit?.stance,grip:p.gripMode})
      act.execute=execute
      if(execute)act.final=true
      act.opener=opener
      act.leftHand=!!p.leftBlade&&(type==='offhand'||!!p.unarmed)
      if(skill)emit('technique',p,type)
      return
    }
    if(!focus&&!target){
      p.yaw=rig.yaw+Math.PI/2
      const near=live().filter(a=>distance(p,a)<2.32&&Math.abs(wrap(bearing(p,a)-p.yaw))<1.14).sort((a,b)=>distance(p,a)-distance(p,b))[0]
      if(near)p.yaw=bearing(p,near)
    }else p.yaw=bearing(p,chosen)
    chain=!heavy&&age<chainUntil?chain%3+1:1;chainUntil=age+59
    const attack=start(p,heavy?'strong':type==='offhand'?'slash2':'slash'+chain)
    if(skill){
      attack.reach=skill[2];attack.damage=skill[1]
      emit('technique',p,type)
    }
  }
  function pose(a,clip,index){
    a.clip=clip;a.pose=Math.max(0,index)
  }
  function actionStep(a){
    const act=a.action
    if(!act)return false
    if(duel&&!act.graph)return duel.step(a,a===p?foes[0]:p,emit)
    const n=act.name,foe=a!==p
    act.graph.step(dt)
    const f=Math.round(act.graph.time*60)
    pose(a,n==='enemyCut'?'strong':n,n==='roll'?f*1.23:n==='fallBack'?Math.min(144,f):n==='enemyCut'?Math.min(78,f):f)
    if(n==='roll'&&f<=29)advance(a,act.yaw,.133*Math.sin(f*Math.PI/30))
    if(n==='enemyCut'&&f<=18)a.yaw=towards(a.yaw,bearing(a,p),.21)
    if(n.startsWith('slash')||n==='strong'||n==='enemyCut'){
      if(f>5&&f<(n==='strong'||foe?34:16))advance(a,a.yaw,foe?.009:.022)
      const sweepLimit=n==='strong'?4:n==='slash3'?3:1
      if(act.open)for(const b of foe?[p]:live().sort((x,y)=>distance(x,p)-distance(y,p))){
        if(act.touched.size>=sweepLimit)break
        if(!b.hp||act.touched.has(b)||distance(a,b)>(act.reach??(foe?2.04:n==='strong'?2.31:2.05))||!line(a,b))continue
        if(Math.abs(wrap(bearing(a,b)-a.yaw))>(foe?.91:n==='strong'||n==='slash3'?1.27:1.01))continue
        act.touched.add(b)
        if(foe)receive(a)
        else damage(b,{damage:act.damage??(n==='strong'?44:n==='slash3'?35:26),heavy:n==='strong'})
      }
    }
    if(act.graph.ended&&a.hp&&a.action===act)a.action=null
    return true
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
      if(p.action?.type==='heavy')p.action.hold=!!input.charge&&!p.action.execute
      const evading=orders.first?.type==='evade'
      if(evading)castOrAttack(move)
      const act=p.action
      const defend=input.guard&&p.stamina>0&&!jump&&(!act||act.block||act.attack&&act.frame>=act.guardAt)
      if(defend){
        if(act?.attack)p.action=null
        if(orders.first?.type!=='evade')orders.clear()
      }else if(orders.first){
        if(!input.guard&&!evading)castOrAttack(move)
      }else if(!evading&&input.autoLight&&!input.guard&&!jump&&!w.magic.size&&p.stamina>=12&&
        (!act||act.attack&&act.chain&&!act.final)){
        // This intent lives only for the current tick. Release never leaves a tap.
        buffer({type:'light',focus:input.autoLight.focus,until:age})
        castOrAttack(move)
      }
      if((p.action?.attack||p.action?.roll)&&p.action.frame>=p.action.move&&Math.hypot(move.x,move.z)>.1)p.action=null
      // A lone odachi cut has a long follow-through in the source take.
      // Give the last legal press priority, then let the equipped stance take
      // over. Finishers still commit to their full recovery.
      const cut=p.action
      if(cut?.type==='light'&&cut.kit?.key==='odachi'&&!cut.final&&cut.frame>=cut.close)p.action=null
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
      recover(p,input.guardHeld||input.guard)
      if(!camp)recover(foes[0],foes[0].bracing||foes[0].action?.block)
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
      if(duel)partner(foes[0])
      else enemies()
    }
    w.step()
    separate()
    if(duel){
      duel.contacts(p,foes[0],guard,line,contact,emit)
      for(const a of [p,foes[0]]){
        const act=a.action
        if(!act?.attack||act.preview||act.resolved||act.frame<act.off)continue
        act.resolved=true
        if(!act.spent){
          emit('miss',a)
          if(a.team)observe(a,'miss',age)
          else if(foes[0].rank>0&&(foes[0].turn||foes[0].rank===2)&&foes[0].delay<100&&!foes[0].action&&distance(a,foes[0])<2.5)
            observe(foes[0],'punish',age)
        }
      }
    }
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
    get exposed(){return duel&&!broken(p)&&p.stamina>=23&&canExecute(foes[0])},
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

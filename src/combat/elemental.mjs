// The original ten-person elemental mode uses a graph and multi-target windows.
// Never use it as a fallback for a missing weapon rig.
import {compileAnimationController} from '@astra/engine/animation'
import {distance,bearing,wrap,towards,advance,pose} from './spatial.mjs'
const states={},define=(key,frames,markers=[])=>{
  states[key]={duration:frames/60,events:markers.map(([i,id])=>({at:i/60,id}))}
}
// Clip windows from the shared sword set. Use the same markers for pose, damage and audio.
for(const [name,on,off,chain,out] of [['slash1',13,28,30,46],['slash2',14,29,31,47],['slash3',20,35,37,53],['strong',33,48,50,72]])
  define(name,out,[[on-4,'swing'],[on,'open'],[off,'close'],[chain,'chain']])
define('roll',50,[[2,'safe'],[22,'unsafe'],[33,'chain']])
define('hurt',19);define('parry',14);define('broken',45);define('fallBack',145)
define('enemyCut',81,[[22,'swing'],[33,'open'],[45,'close']])
const timeline=compileAnimationController({body:{initial:'hurt',
  states:Object.entries(states).map(([name,rule])=>({name,...rule,loop:false}))}}).single

export function createElementCombat({p,dt,arts,duel,emit,line,live,broken,kill,scored,
                                     freeze,defense,spend,escape,interrupt}){
  let chain=0,chainUntil=0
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
  function damage(a,art){
    if(!a.hp)return
    const force=art===arts.spiral||art===arts.gale||art.heavy
    a.hp=Math.max(0,a.hp-art.damage)
    scored()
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
    freeze(force?5:2)
    emit('hit',a,art.damage)
  }
  function receive(a){
    if(!p.hp||p.action?.safe)return
    if(escape(a))return
    const {guard,guardTime}=defense()
    if(guard&&Math.abs(wrap(bearing(p,a)-p.yaw))<1.45){
      if(guardTime<=10||spend(13)){
        if(guardTime<=10)start(a,'broken')
        start(p,'parry');emit('block',p);freeze(3);return
      }
    }
    p.hp=Math.max(0,p.hp-11)
    p.injury=13;freeze(4);emit('hurt',p,11)
    if(!p.hp){kill(p);return}
    interrupt()
    start(p,p.stamina<12?'broken':'hurt')
    p.push=3.5;p.direction=a.yaw
  }
  function attack(type,skill,heavy,age){
    chain=!heavy&&age<chainUntil?chain%3+1:1;chainUntil=age+59
    const attack=start(p,heavy?'strong':type==='offhand'?'slash2':'slash'+chain)
    if(skill){
      attack.reach=skill[2];attack.damage=skill[1]
      emit('technique',p,type)
    }
  }
  function advanceAction(a,act){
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
  return {start,damage,attack,advanceAction}
}

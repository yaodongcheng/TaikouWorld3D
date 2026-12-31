import {fieldEquipment} from '../../combat/armory.mjs'
import {chronicle} from '../sim/chronicle/runtime.mjs'
import {householdGoal,guidePace} from '../../ai/household.mjs'
import {walkStep,dist,waypoint} from '../towns/walk.mjs'
import {sunrise,cast,openingLines} from './sunrise.mjs'

const home={x:-7.6,y:2.8}
const classicPlace=a=>a.y>28.8?'御殿':a.x< -4.8&&Math.abs(a.y-2.8)<1.6?'自宅':a.y>16.56?'清洲城内':a.y<7?'清洲町':'清洲城门'
const turn=(a,b)=>a.heading=Math.atan2(b.x-a.x,a.y-b.y)
// Only NPCs use waypoints. A cue is never a movement command for the controlled actor.
const stations={courier:[.81,11.3],friend:[.74,10.8],elder:[1.69,12.2],rival:[-1.48,12.5],neighbor:[1.2,5.2]}

function move(a,b,step,district){
  const target=district?district.next(a,b):waypoint({gate:true},a,b),d=dist(a,target)
  if(d<.005)return
  turn(a,target)
  const t=Math.min(step/d,1)
  const walk=district?.walk??walkStep
  walk(a,(target.x-a.x)*t,(target.y-a.y)*t)
}
export function experience(map,saved=null,episode=sunrise(map),district=null,control=null){
  const locationOf=district?.place??classicPlace,walk=district?.walk??walkStep
  const {sc,local,roles=cast,lines=openingLines,script={}}=episode
  const id=role=>roles[role][0]
  const g=chronicle(sc,map,{control:id('retainer'),mode:'career'},saved?.world)
  const s=saved?.town??{people:local,phase:'free',line:0,answers:{},elapsed:0,focus:0,log:[],appointment:sc.opportunities.find(x=>x.id==='spring-council').window[0]}
  // Persist inventory by identity, including people currently under AI control.
  // Upgrade old town saves without changing any explicit empty slots.
  for(const a of Object.values(s.people)){
    const armed=['lord','friend','guard','retainer'].includes(a.role)
    a.equipment??=fieldEquipment(a,{melee:armed?'katana':null,ranged:armed?'bow':null})
    g.bindResident(a)
  }
  const person=role=>s.people[id(role)],me=()=>s.people[g.control]
  const hero=person('retainer')
  if(!s.manual){
    // Previous browser checkpoints were written only after the last gate conversation.
    if(saved&&s.phase==='free'&&s.line===35)s.line=lines.length
    s.manual=true
  }
  const frame=()=>lines[s.line]?.[3]
  if(!saved){
    district?.stage(local)
    const state=g.state()
    for(const a of Object.values(s.people)){
      const {hp,max,medicine,stamina}=state.people[a.id]
      Object.assign(a,{hp,max,medicine,stamina})
    }
  }
  const know=(a,fact)=>{if(!a.facts.includes(fact))a.facts.push(fact)}
  const meet=(a,b)=>{
    a.relations[b.id]??='认识';b.relations[a.id]??='认识'
  }
  const note=event=>s.log.push({time:g.time,actor:g.control,event})
  const phase=(key,focus=0)=>{
    if(key!=='free')control?.reset()
    s.phase=key;s.focus=focus
    g.pause('dialogue',!['free','sleep'].includes(key))
  }
  const show=(role,words,choices=[],key='dialogue')=>{
    s.text={speaker:role?person(role).name:'',role,words,choices}
    phase(key)
  }
  function sendTo(role,goal=district?.stops[role]??stations[role]){
    const a=person(role)
    a.onStage=true
    a.approach={x:goal[0],y:goal[1]}
  }
  function release(role){
    const a=person(role)
    a.onStage=false
    delete a.approach
  }
  function resume(){
    s.partner=null
    delete s.text
    phase('free')
  }
  function beginLine(){
    let [role,words,tag]=lines[s.line]
    while(tag==='详解'&&s.answers['评定问答']==='知道'||tag==='余暇说明'&&s.answers['余暇问答']==='知道'){
      s.line++
      ;[role,words,tag]=lines[s.line]
    }
    if(frame()===29&&s.answers['余暇问答']==='不知道')words='记住了吧？明日便是三月初一，可别忘了来啊。'
    if(role&&role!=='retainer')s.partner=role
    if(tag==='立志')s.partner=null
    if(s.partner){
      turn(hero,person(s.partner))
      turn(person(s.partner),hero)
    }
    if(role&&person(role)!==hero)meet(hero,person(role))
    if(frame()===14){
      turn(person('lord'),person('friend'));turn(person('friend'),person('lord'))
      know(person('friend'),'奉命讲解评定')
    }
    if(frame()>=30&&frame()<=35){
      const elder=person('elder'),friend=person('friend'),rival=person('rival')
      turn(friend,elder);turn(elder,frame()===35?rival:friend);turn(rival,frame()===35?elder:hero)
    }
    if(tag==='任命'){
      know(hero,'主君当面确认足轻组头')
      know(person('lord'),'已任命'+hero.name+'为'+hero.rank)
      hero.relations[id('lord')]='主君'
      person('lord').relations[hero.id]=hero.rank
    }
    if(tag==='日程'){know(hero,'三月初一辰时评定');know(person('friend'),'三月初一辰时评定')}
    if(tag==='相遇')meet(person('friend'),person('elder'))
    if(tag==='质疑'){
      hero.relations[id('rival')]='对手'
      for(const r of ['elder','friend','rival'])know(person(r),'成政质疑'+hero.name+'的出身')
    }
    if(tag==='立志')know(hero,'想向宁宁提亲')
    if(tag==='召见')know(hero,'主君召见')
    if(tag==='评定义务'){
      hero.eligible=true
      know(hero,'利家奉命讲解评定')
      know(person('lord'),'三月初一辰时评定')
    }
    if(tag==='道贺')know(person('friend'),'组头任命')
    if(role==='neighbor'){
      know(person(role),'组头任命')
      if(frame()===44)know(person(role),hero.name+'在走神')
    }
    show(role,role?words:'（'+words+'）',tag?.endsWith('问答')?['不知道','知道']:[])
  }
  function forward(choice){
    const tag=lines[s.line][2]
    if(tag?.endsWith('问答'))s.answers[tag]=choice
    s.line++
    switch(frame()){
      case 12:release('courier');return resume()
      case 15:release('lord');sendTo('friend');return resume()
      case 30:sendTo('elder');sendTo('rival');return resume()
      case 36:release('elder');release('rival');return resume()
      case 40:release('friend');sendTo('neighbor');sendTo('courier',[-5.45,3.37]);return resume()
      case 48:release('neighbor');s.partner=null;break
      case undefined:
        release('retainer');note('第一次自由行动');return resume()
    }
    beginLine()
  }
  function encounter(){
    if(me()!==hero)return
    // Enter each exchange by proximity and explicit input. No subsequent encounter is disclosed early.
    const cue={
      10:['courier','传话','听取来意','城门前的使者正朝你走来。','交谈'],
      12:['lord','传召','入殿拜见信长','越过木桥，穿过城门，直行至御殿。','拜见'],
      15:['friend','主命','到城门找利家','主公吩咐利家为你讲解评定。沿原路回到桥头。','交谈'],
      30:['elder','交谈','听听来人说什么','两名武士走向了利家。','上前听听'],
      36:['friend','交谈','和利家说几句','利家还在桥头。','交谈'],
      40:['neighbor','交谈','到桥头见宁宁','宁宁从町里走到了木桥南头。','交谈']
    }[frame()]
    if(!cue)return
    const [role,kind,title,detail,action]=cue,target=person(role)
    if(district&&role==='friend'&&target.approach)
      return {role,kind,title:'随利家回到城门',detail,action,target,ready:false}
    if(role==='friend'&&target.approach)return {role,kind,title,detail,action,target:{...target.approach,name:'清洲城门'},ready:false}
    const ready=!target.approach&&(role!=='elder'||!person('rival').approach)&&dist(hero,target)<3.1
    return {role,kind,title,detail,action,target,ready}
  }
  function guide(){
    const cue=encounter()
    if(cue){
      if(cue.role==='courier'||cue.role==='elder'||cue.role==='neighbor'){
        if(dist(hero,cue.target)>7)return
      }
      return cue
    }
    if(me()===hero&&s.line===lines.length&&hero.facts.includes('三月初一辰时评定')){
      if(g.time>=s.appointment)return {kind:'日程',title:'今日进城评定',detail:'出门往北过木桥，穿过城门，直行至御殿。'}
      if(locationOf(hero)!=='自宅')return {kind:'日程',title:'走访或回家歇息',detail:'明日辰时评定。可入殿请教主公，也可从桥南往西回家。'}
    }
  }
  function context(){
    if(s.phase!=='free'||control?.busy)return null
    const a=me(),where=locationOf(a),cue=encounter()
    const offer=(action,target,subject=target?.name)=>({
      id:[a.id,s.line,target?.id??subject,action].join('/'),action,subject,target
    })
    if(cue?.ready)return offer(cue.action,cue.target,cue.role==='elder'?'武士':cue.target.name)
    if(where==='御殿'&&a.audience&&dist(a,person('lord'))<3.8&&!cue)return offer('请教',person('lord'))
    if(where==='自宅'&&a===hero&&!cue&&dist(hero,home)<2.25){
      if(!a.visited)return person('courier').approach?null:offer('交谈',person('courier'))
      if(a.eligible&&g.time<s.appointment&&a.facts.includes('三月初一辰时评定'))return offer('歇息',null,'自宅')
    }
    return null
  }
  function interact(){
    const a=me(),cue=encounter()
    if(cue?.ready){
      s.partner=cue.role
      note('交谈 · '+person(cue.role).name)
      return beginLine()
    }
    if(locationOf(a)==='御殿'){
      s.partner='lord';turn(a,person('lord'));turn(person('lord'),a)
      return show('lord',script[50]??'有什么事？',['请教战略','告辞'],'topic')
    }
    if(!a.visited){
      const messenger=person('courier')
      s.partner='courier';turn(a,messenger);turn(messenger,a)
      return show('courier',script[55]??'要我把在家休息的办法说一遍吗？',['听','不听'],'tutorial')
    }
    show('','三月初一　辰时',['休息到评定','返回'],'rest')
  }
  function act(key,expected){
    const p=s.phase
    if(p==='free'){
      const current=context()
      if(key==='ok'&&current&&(!expected||expected===current.id))interact()
      return
    }
    if(!g.paused)return
    const list=s.text.choices
    if(['up','down'].includes(key)&&list.length){
      s.focus=(s.focus+list.length+(key==='up'?-1:1))%list.length;return
    }
    if(key==='back'){
      if(['topic','rest'].includes(p))resume()
      return
    }
    if(key!=='ok')return
    const choice=list[s.focus]
    if(choice)note(choice)
    if(choice==='返回'||choice==='告辞')return resume()
    switch(p){
      case 'dialogue':return forward(choice)
      case 'topic':
        know(me(),'主君方针是守备尾张')
        return show('lord',script[52]??'当下先守住尾张。各处城砦都不能松懈。',[],'answer')
      case 'answer':return interact()
      case 'tutorial':
        hero.visited=true
        return choice==='听'?show('courier','回家后可以安心休息。记着评定的日子，别睡过了头。',[],'dismiss'):
          show('retainer',script[57]??'有劳了。这里我还熟，你去吧。',[],'dismiss')
      case 'dismiss':release('courier');return resume()
      case 'rest':return show('retainer',script[60]??'明日得去评定，今晚早些歇下吧。',[],'reminder')
      case 'reminder':return phase('sleep')
      case 'awake':return resume()
    }
  }
  function tick(dt,dx=0,dy=0,input={}){
    if(g.paused)return
    const a=me(),p=s.phase
    if(p==='sleep'){
      const chunk=Math.min(1800,s.appointment-g.time)
      g.advance(chunk)
      if(g.time===s.appointment){
        const resident=person('neighbor');resident.x=2.2;resident.y=-8
        note('在家醒来');show('retainer',script[63]??'辰时了。今天是评定的日子，该从家里动身了。',[],'awake')
      }
      return
    }
    s.elapsed+=dt
    if(s.elapsed>=1){const n=Math.floor(s.elapsed);g.advance(n);s.elapsed-=n}
    for(const other of Object.values(s.people)){
      other.moving=false
      if(other===a)continue
      if(other.approach){
        const guiding=district&&a===hero&&other===person('friend')
        const speed=guiding?guidePace(other,hero,other.approach):2.65
        if(!speed){turn(other,hero);continue}
        move(other,other.approach,dt*speed,district)
        other.moving=true
        if(dist(other,other.approach)<.09){delete other.approach;turn(other,hero)}
        continue
      }
      const dest=householdGoal(other,g.time)
      if(!dest)continue
      const goal={x:dest[0],y:dest[1]}
      if(dist(other,goal)>.08){move(other,goal,dt*1.5,district);other.moving=true}
      else if(other===person('lord'))other.heading=0
    }
    const nearby=encounter()
    if(nearby?.ready)turn(person(nearby.role),a)
    if(control)control.step(a,walk,dt,dx,dy,input)
    else if(dx||dy){
      a.heading=Math.atan2(dx,-dy);a.moving=true
      walk(a,dx*dt*2.65,dy*dt*2.65)
    }
  }
  function switchTo(target){
    if(s.phase!=='free'||!['lord','friend','guard','retainer'].includes(s.people[target]?.role))return false
    const result=g.act('接管',target,true)
    if(!result.ok)return false
    control?.reset()
    if(target!==hero.id)release('retainer')
    note('接管');return true
  }
  if(!saved)sendTo('courier')
  return {act,tick,switchTo,save:()=>({town:structuredClone(s),world:g.save()}),
    snapshot:()=>({time:g.time,epoch:g.epoch,person:structuredClone(me()),location:locationOf(me()),phase:s.phase}),
    get frame(){return frame()},get guide(){return guide()},get context(){return context()},get player(){return me()},get now(){return g.time},get place(){return locationOf(me())},
    get partner(){return s.partner?person(s.partner):null},get area(){return s}}
}

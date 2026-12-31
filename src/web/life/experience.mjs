import {chronicle} from '../sim/chronicle/runtime.mjs'
import {householdGoal} from '../../ai/household.mjs'
import {walkStep,dist,waypoint} from '../towns/walk.mjs'
import {sunrise,cast,openingLines} from './sunrise.mjs'

const gate={x:-.44,y:9.45}, hall={x:-.46,y:31.35}, home={x:-7.6,y:2.8}
const places={城:hall,自宅:home,城门:gate}
const locationOf=a=>a.y>28.8?'御殿':a.x< -4.8&&Math.abs(a.y-2.8)<1.6?'自宅':a.y>16.56?'清洲城内':a.y<7?'清洲町':'清洲城门'
const turn=(a,b)=>a.heading=Math.atan2(b.x-a.x,a.y-b.y)
const targets={courier:[.55,11.3],friend:[.46,11.74],elder:[1.55,10.4],rival:[1.72,11.62],neighbor:[.54,11.22]}

function move(a,b,step){
  const target=waypoint({gate:true},a,b),d=dist(a,target)
  if(d<.005)return
  turn(a,target)
  const t=Math.min(step/d,1)
  walkStep(a,(target.x-a.x)*t,(target.y-a.y)*t)
}
export function experience(map,saved=null,episode=sunrise(map)){
  const {sc,local,roles=cast,lines=openingLines}=episode
  const id=role=>roles[role][0]
  const g=chronicle(sc,map,{control:id('retainer'),mode:'career'},saved?.world)
  const s=saved?.town??{people:local,phase:'enter',line:0,answers:{},elapsed:0,focus:0,log:[],appointment:sc.opportunities.find(x=>x.id==='spring-council').window[0]}
  const person=role=>s.people[id(role)],me=()=>s.people[g.control]
  const hero=person('retainer')
  if(!saved){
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
    s.phase=key;s.focus=focus
    g.pause('dialogue',!['free','walk','enter','leaving','sleep'].includes(key))
  }
  const show=(role,words,choices=[],key='dialogue')=>{
    s.text={speaker:role?person(role).name:'',role,words,choices}
    phase(key)
  }
  function enter(role,goal,next){
    s.arrival={role,goal,next}
    phase('enter')
  }
  function release(role){person(role).onStage=false}
  function beginLine(){
    let [role,words,tag]=lines[s.line]
    if(tag==='详解'&&s.answers['评定问答']==='知道'||tag==='余暇说明'&&s.answers['余暇问答']==='知道'){
      s.line++;return beginLine()
    }
    if(role&&role!=='retainer')s.partner=role
    if(!role&&tag==='立志'){s.partner=null;hero.heading=Math.PI}
    if(s.partner){
      turn(hero,person(s.partner))
      turn(person(s.partner),hero)
    }
    if(role&&person(role)!==hero)meet(hero,person(role))
    if(s.line>=17&&s.line<=22){
      const elder=person('elder'),friend=person('friend'),rival=person('rival')
      turn(friend,elder);turn(elder,s.line===22?rival:friend);turn(rival,s.line===22?elder:hero)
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
      know(person('lord'),'三月初一辰时评定')
    }
    if(tag==='道贺')know(person('friend'),'组头任命')
    if(role==='neighbor'){
      know(person(role),'组头任命')
      if(s.line===31)know(person(role),hero.name+'在走神')
    }
    show(role,role?words:'（'+words+'）',tag?.endsWith('问答')?['不知道','知道']:[])
  }
  function forward(choice){
    const tag=lines[s.line][2]
    if(tag?.endsWith('问答'))s.answers[tag]=choice
    s.line++
    switch(s.line){
      case 2: release('courier');return travel('城','audience')
      case 5: release('lord');return travel('城门','welcome')
      case 17:return enter('elder',targets.elder,'line')
      case 23:release('elder');release('rival');s.partner='friend';s.departure=['elder','rival'];return phase('leaving')
      case 27:release('friend');return enter('neighbor',targets.neighbor,'line')
      case 34:release('neighbor');s.partner=null;hero.heading=Math.PI;return enter('neighbor',[1.6,6],'line')
      case lines.length:
        release('retainer');s.partner=null;note('第一次自由行动');return phase('free')
    }
    beginLine()
  }
  function travel(name,next='visit'){
    s.travel={name,to:places[name],next}
    s.partner=null
    phase('walk')
  }
  function arrive(next){
    if(next==='audience'||next==='line')return beginLine()
    if(next==='welcome')return enter('friend',targets.friend,'line')
    s.travel=null
    const a=me(),where=locationOf(a)
    note('到达'+where)
    if(where==='御殿'&&a.audience)return interact()
    if(where==='自宅'&&!a.visited&&a===hero){
      const messenger=person('courier')
      Object.assign(messenger,{x:-5.32,y:2.86,onStage:true})
      s.partner='courier'
      turn(a,messenger);turn(messenger,a)
      return show('courier','要我把在家休息的办法说一遍吗？',['听','不听'],'tutorial')
    }
    phase('free')
  }
  function interact(){
    const a=me(),where=locationOf(a)
    if(where==='御殿'&&a.audience&&dist(a,person('lord'))<3.8){
      s.partner='lord';turn(a,person('lord'));turn(person('lord'),a)
      return show('lord','有什么事？',['请教战略','告辞'],'topic')
    }
    if(where==='自宅'&&a===hero){
      const choices=a.eligible&&g.time<s.appointment&&a.facts.includes('三月初一辰时评定')?['休息到评定']:[]
      if(choices.length)return show('','三月初一　辰时',choices.concat('返回'),'rest')
    }
    openPlaces()
  }
  function openPlaces(){
    const a=me()
    const choices=Object.keys(places).filter(k=>dist(a,places[k])>.5&&(k!=='城'||a.audience||a===person('lord'))&&(k!=='自宅'||a===hero))
    show('','',choices.concat('返回'),'places')
  }
  function act(key){
    const p=s.phase
    if(p==='free'){
      if(key==='places')openPlaces()
      if(key==='ok')interact()
      return
    }
    if(!g.paused)return
    const list=s.text.choices
    if(['up','down'].includes(key)&&list.length){
      s.focus=(s.focus+list.length+(key==='up'?-1:1))%list.length;return
    }
    if(key==='back'){
      if(['places','topic','rest'].includes(p)){s.partner=null;phase('free')}
      return
    }
    if(key!=='ok')return
    const choice=list[s.focus]
    if(choice)note(choice)
    if(choice==='返回'||choice==='告辞'){s.partner=null;return phase('free')}
    switch(p){
      case 'dialogue':return forward(choice)
      case 'places':return travel(choice)
      case 'topic':
        know(me(),'主君方针是守备尾张')
        return show('lord','当下先守住尾张。各处城砦都不能松懈。',[],'answer')
      case 'answer':return interact()
      case 'tutorial':
        hero.visited=true
        return show('courier',choice==='听'?'回家后可以安心休息。记着评定的日子，别睡过了头。':'那我只提醒一句，明日起五日内记得进城评定。我先告辞了。',[],'dismiss')
      case 'dismiss':release('courier');s.partner=null;return phase('free')
      case 'rest':return show('','（明日起五日内得去评定。今晚早些歇下，明早辰时起身。）',[],'reminder')
      case 'reminder':return phase('sleep')
      case 'awake':return phase('free')
    }
  }
  function tick(dt,dx=0,dy=0){
    if(g.paused)return
    const a=me(),p=s.phase
    if(p==='sleep'){
      const chunk=Math.min(1800,s.appointment-g.time)
      g.advance(chunk)
      if(g.time===s.appointment){
        const resident=person('neighbor');resident.x=2.2;resident.y=-8
        note('在家醒来');show('','（辰时了。今天是评定的日子，该从家里动身了。）',[],'awake')
      }
      return
    }
    s.elapsed+=dt*(p==='walk'?45:1)
    if(s.elapsed>=1){const n=Math.floor(s.elapsed);g.advance(n);s.elapsed-=n}
    for(const other of Object.values(s.people)){
      other.moving=false
      if(other===a||other.onStage||p==='enter'&&s.arrival.role===other.role)continue
      const dest=householdGoal(other,g.time)
      if(!dest)continue
      const goal={x:dest[0],y:dest[1]}
      if(dist(other,goal)>.08){move(other,goal,dt*1.5);other.moving=true}
      else if(other===person('lord'))other.heading=0
    }
    if(p==='leaving'){
      if(s.departure.every(r=>person(r).y>16.8))beginLine()
    }else if(p==='enter'){
      const {role,goal,next}=s.arrival,actor=person(role),b={x:goal[0],y:goal[1]}
      s.partner=actor.onStage?role:null;turn(a,actor)
      if(role==='elder'){
        const rival=person('rival')
        move(rival,{x:-1.43,y:Math.max(11.23,actor.y+.33)},dt*3.1);rival.moving=true
      }
      move(actor,b,dt*2.8);actor.moving=true
      if(dist(actor,b)<.09){if(role==='elder')turn(person('rival'),hero);arrive(next)}
    }else if(p==='walk'){
      const {to,next}=s.travel
      if((dx||dy)&&next==='visit'){s.travel=null;return phase('free')}
      move(a,to,dt*3.5);a.moving=true
      if(dist(a,to)<.12)arrive(next)
    }else if(dx||dy){
      a.heading=Math.atan2(dx,-dy);a.moving=true
      walkStep(a,dx*dt*2.65,dy*dt*2.65)
    }
  }
  function switchTo(target){
    if(s.phase!=='free'||!['lord','friend','guard','retainer'].includes(s.people[target]?.role))return false
    const result=g.act('接管',target,true)
    if(!result.ok)return false
    note('接管');return true
  }
  if(!saved)enter('courier',targets.courier,'line')
  return {act,tick,switchTo,save:()=>({town:structuredClone(s),world:g.save()}),
    snapshot:()=>({time:g.time,epoch:g.epoch,person:structuredClone(me()),location:locationOf(me()),phase:s.phase}),
    get context(){
      const a=me()
      if(locationOf(a)==='自宅'&&a===hero&&a.eligible&&g.time<s.appointment)return '歇息'
      if(locationOf(a)==='御殿'&&a.audience&&dist(a,person('lord'))<3.8)return '向主君请教'
      return ''
    },get player(){return me()},get now(){return g.time},get place(){return locationOf(me())},
    get partner(){return s.partner?person(s.partner):null},get area(){return s}}
}

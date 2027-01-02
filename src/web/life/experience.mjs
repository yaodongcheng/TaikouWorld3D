import {commandRanks} from '../../ai/battle-line.mjs'
import {fieldArmy} from '../../combat/field-army.mjs'
import {createPersonal} from '../sim/chronicle/personal.mjs'
import {dispatch} from './dispatch.mjs'
import {fieldEquipment} from '../../combat/armory.mjs'
import {gates,day} from '../sim/scenario.mjs'
import {chronicle} from '../sim/chronicle/runtime.mjs'
import {householdGoal,guidePace} from '../../ai/household.mjs'
import {walkStep,dist,waypoint} from '../towns/walk.mjs'
import {sunrise,cast,openingLines} from './sunrise.mjs'
import {
  MARCH_COUNCIL,missionById,missionOffers,createCouncilState,
  recordProposal,grantMission,missionBrief,recordTransfer
} from '../sim/council.mjs'
import {
  RICE_PRICE_PER_THOUSAND, RICE_MISSION_TARGET, remainingDays, sellRice, reportRice
} from '../sim/mission.mjs'

const home={x:-7.6,y:2.8}
const classicPlace=a=>a.y>28.8?'御殿':a.x< -4.8&&Math.abs(a.y-2.8)<1.6?'自宅':a.y>16.56?'清洲城内':a.y<7?'清洲町':'清洲城门'
const turn=(a,b)=>a.heading=Math.atan2(b.x-a.x,a.y-b.y)
// Only NPCs use waypoints. A cue is never a movement command for the controlled actor.
const stations={courier:[.81,11.3],friend:[.74,10.8],elder:[1.69,12.2],rival:[-1.48,12.5],neighbor:[1.2,5.2]}
// The study and the locked bridge market use different vertical scales but
// share the same seating arrangement around the lord's dais.
const courtSeats={
  classic:{friend:[-1.35,32.10],elder:[1.35,32.35],rival:[1.75,31.30]},
  bridge:{friend:[-1.25,92.65],elder:[1.25,92.95],rival:[1.80,92.05]}
}

function move(a,b,step,district){
  const target=district?district.next(a,b):waypoint({gate:true},a,b),d=dist(a,target)
  if(d<.005)return
  turn(a,target)
  const t=Math.min(step/d,1)
  const walk=district?.walk??walkStep
  walk(a,(target.x-a.x)*t,(target.y-a.y)*t)
}
export function experience(map,saved=null,episode=sunrise(map),district=null,control=null){
  const locationOf=district?.place??classicPlace
  function walk(a,x,y){
    if(district)return district.walk(a,x,y)
    const u=a.x,v=a.y
    walkStep(a,x,y)
    if(a.x>2.65&&Math.abs(a.y-shop.y)<2.75){a.x=u;if(u>2.65)a.y=v}
  }
  const {sc,local,roles=cast,lines=openingLines,script={}}=episode
  const id=role=>roles[role][0]
  const g=chronicle(sc,map,{control:id('retainer'),mode:'career'},saved?.world)
  const s=saved?.town??{people:local,phase:'free',line:0,answers:{},elapsed:0,focus:0,log:[],appointment:sc.opportunities.find(x=>x.id==='spring-council').window[0]}
  s.council=g.bindCouncil(s.council??createCouncilState(MARCH_COUNCIL,0))
  for(const order of Object.values(s.council.assignments)){
    // Before settlement existed, an issued order had no status field.
    if(order.status==null)order.status=order.completedAt==null?'active':'completed'
    order.issuerId??=MARCH_COUNCIL.chair
    recordTransfer(s.council,order)
  }
  const shop=district?.riceShop??{x:4.08,y:-22.3}
  const merchant=id('merchant')
  s.people[merchant]??={...local[merchant],hp:8,max:8,medicine:3,stamina:100}
  Object.assign(s.people[merchant],shop,{heading:-Math.PI/2})
  s.people[merchant].duty.stations=[[shop.x,shop.y]]
  // The garrison captain already exists on the campaign roll. Only his
  // local projection and the explicitly added civilian may be new.
  for(const role of ['spouse','envoy']){
    if(!roles[role])continue
    const pid=id(role)
    if(!s.people[pid]){
      const {hp,max,medicine,stamina,equipment}=g.state().people[pid]
      s.people[pid]={...local[pid],hp,max,medicine,stamina,equipment:role==='envoy'?equipment:undefined}
      if(role==='spouse')s.people[id('lord')].relations[pid]??='正室'
    }
  }
  s.council.id??=MARCH_COUNCIL.id
  s.council.agenda??={...MARCH_COUNCIL.agenda}
  s.council.assignments??={}
  s.council.proposals??=[]
  s.council.queue??=[]
  s.council.line??=0
  s.council.notice??=''
  s.council.plain??=false
  s.trip??=null
  s.trade??=null
  s.report??=null
  s.townVisited??=false
  s.revision??=0
  // Persist inventory by identity, including people currently under AI control.
  // Upgrade old town saves without changing any explicit empty slots.
  for(const a of Object.values(s.people)){
    const armed=['lord','friend','guard','retainer','envoy','elder'].includes(a.role)
    a.equipment??=fieldEquipment(a,{melee:armed?'katana':null,ranged:armed?'bow':null})
    g.bindResident(a)
  }
  if(s.trip?.order&&!s.trip.post){
    const trip=s.trip,point=g.column(trip.order)
    if(s.phase!=='travel'||trip.actor!==g.control||!s.people[trip.actor]||
       !point||trip.order!==s.council.dispatch.order||sc.units[point.unit].home!==trip.from||
       !sc.units[point.unit].members.includes(trip.actor))
      throw Error('随军人物与行军令不符')
    const actor=s.people[trip.actor]
    if(actor.role==='ashigaru'&&actor.name==='同备的足轻')
      actor.name=g.marchSeat(trip.order,trip.actor)?.name??actor.name
  }
  if(s.trip?.post){
    const {post,actor}=s.trip,state=g.state()
    const unit=state.people[g.control]?.unit
    const dispatch=s.council.dispatch
    const returning=dispatch.stage==='returning'&&!post.detached&&post.id===id('lord')&&g.battleReport(dispatch.battle)?.won
    const returningOrder=o=>dispatch.order===o.id&&s.trip.order===o.id&&state.units[unit]?.order===o.id&&
      state.units[unit].home===s.trip.from&&state.units[unit].path?.goal===s.trip.from&&
      o.issuer===post.id&&o.to===s.trip.from&&o.state==='accepted'
    if(s.phase!=='travel'||!s.trip.order||!s.people[actor]||post.id!==g.control||post.unit!==unit||
       !state.orders.some(o=>o.id===post.order&&o.unit===unit&&(returning?returningOrder(o):o.state==='completed'||
         post.detached&&(state.units[unit].order===o.id&&o.state==='accepted'||
           o.issuer===post.id&&o.state==='interrupted'&&state.skirmishes[post.clash]?.units.includes(unit)))))
      throw Error('接管人物与军阵不符')
    const battle=state.skirmishes[s.council.dispatch.battle??state.units[unit].skirmish]
    const camp=sc.sites[battle?.site]?.headquarters
    if(post.detached){
      const plan=sc.operation?.detachments?.[unit]
      if(!camp||!plan||battle.status!=='ended'||!battle.units.includes(camp.unit)||
         sc.units[unit].boss!==camp.unit||!g.battleReport(post.local)?.won||
         state.skirmishes[post.local]?.site!==plan.post)throw Error('别动队与本战不符')
      const gate=g.inquiryFor(),stage=s.council.dispatch.stage
      if(stage==='gateScout'&&gate?.state!=='scouting'||stage==='gateDecision'&&gate?.state!=='vacant'||
        stage==='gateReceived'&&gate?.state!=='accepted')throw Error('接城进度与军情不符')
      post.rank=gate?.state==='accepted'?'大名':'军团长'
    }else{
      if(!camp||!battle.units.includes(unit))throw Error('接管军阵未参与本战')
      post.defending=camp.unit===unit
    }
    post.name=sc.people[g.control].name
  }
  const person=role=>s.people[id(role)],me=()=>s.trip?.post??s.people[g.control]
  const hero=person('retainer')
  person('merchant').careerSite='town'
  if(!s.trip?.order)hero.careerSite??=s.townVisited&&s.council.assignments[hero.id]?.status==='active'?'town':'kiy'
  if(s.trip?.order&&s.phase==='travel')g.pause('dialogue',false)
  if(s.trip&&!s.trip.from){
    // A legacy trip may have no trustworthy route. Return to its point of departure.
    s.trip=null;s.phase='free';g.pause('dialogue',false)
  }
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
  const officeOf=a=>MARCH_COUNCIL.offices[a.id]??a.rank
  const phase=(key,focus=0)=>{
    if(key!=='free')control?.reset()
    s.phase=key;s.focus=focus
    s.revision++
    g.pause('dialogue',!['free','sleep'].includes(key)&&!(key==='travel'&&s.trip?.order))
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
  function seatCourt(reseat=false){
    const c=s.council
    if(!reseat&&c.status!=='upcoming'&&c.status!=='seated')return
    const seats=district?courtSeats.bridge:courtSeats.classic,lord=person('lord')
    for(const role of ['friend','elder','rival']){
      const a=person(role),p=seats[role]
      if(!a||!p)continue
      a.x=p[0];a.y=p[1];a.onStage=true;delete a.approach;turn(a,lord)
    }
    lord.onStage=true;delete lord.approach;turn(lord,{x:lord.x,y:(district?91:31)})
    if(!reseat){c.status='seated';c.stage='awaiting'}
  }
  function awardByRole(role,missionId){
    const a=person(role),mission=missionById(missionId)
    const result=grantMission(s.council,a.id,missionId,g.time,'chair',MARCH_COUNCIL)
    if(result.ok){
      a.assignment=result.assignment
      if(result.assignment.resources.rice)a.rice=(a.rice??0)+result.assignment.resources.rice
      if(result.assignment.resources.gold)a.publicFunds=(a.publicFunds??0)+result.assignment.resources.gold
      note('主命 · '+a.name+'：'+mission.title)
    }
    return result
  }
  const openingDuties=Object.fromEntries(MARCH_COUNCIL.openingAssignments.map(x=>[x.actor,x.mission]))
  function queueShow(stage,lines){
    s.council.stage=stage;s.council.queue=lines;s.council.line=0;s.council.notice=''
    return showQueue()
  }
  function showQueue(){
    const c=s.council,q=c.queue[c.line]
    if(!q)return endQueue(c.stage)
    const a=me()
    if(c.stage==='assign'&&c.line===1){
      const p=person('elder')
      if(p&&openingDuties[p.id])awardByRole('elder',openingDuties[p.id])
    }
    if(c.stage==='after'&&c.line===0){
      const p=person('rival')
      if(p&&openingDuties[p.id])awardByRole('rival',openingDuties[p.id])
    }
    if(q.role){
      const p=person(q.role)
      if(p){
        if(p!==hero){turn(hero,p);turn(p,hero)}
        if(q.role!=='retainer')s.partner=q.role
        meet(hero,p)
      }
    }
    return show(q.role||'',q.words,[],'dialogue')
  }
  function councilGoal(){
    return queueShow('goal',[
      {role:'lord',words:'那么，关于今后的方针，\n如你所知，\n吾家的最终目标即是统一天下。'},
      {role:'lord',words:'首先得先巩固好守备才行，\n因此本月将进行内政。'}
    ])
  }
  function askPolicy(){
    const c=s.council;c.stage='ask';c.queue=[];c.line=0;s.partner='lord'
    turn(hero,person('lord'));turn(person('lord'),hero)
    return show('lord','关于此方针，\n谁还有其它的意见吗？',['对方针进言','不发一语'],'dialogue')
  }
  function beginAssignments(){
    return queueShow('assign',[
      {role:'lord',words:'那么，我现在要传达主命，\n胜家！'},
      {role:'lord',words:'3000贯就给你了，\n去开发清洲城的矿山吧。'},
      {role:'lord',words:'那么，诸位，\n你们选择自己该达成的主命吧。'}
    ])
  }
  function openVolunteer(){
    const c=s.council,offers=missionOffers(me().id)
    phase('volunteer',Math.max(0,offers.findIndex(m=>m.eligible)))
    c.stage='volunteer';c.queue=[];c.line=0;c.notice='';delete s.text
    return offers
  }
  function openDecree(){
    const c=s.council
    phase('decree');c.stage='decree';c.queue=[];c.line=0;c.plain=false;c.notice='';delete s.text
  }
  function closeDecree(){
    const c=s.council
    c.stage='after';c.plain=false
    return queueShow('after',[
      {role:'lord',words:'成政，\n3000贯就给你了，\n去把清洲城的治安变好吧。'},
      {role:'lord',words:'看样子，每个人的主命都\n已经交代完了。'},
      {role:'rival',words:'我可不认为你能够达成主命……\n不过算了，\n唯独对你我是不会输的。'}
    ])
  }
  function finishCouncil(){
    const c=s.council
    c.status='adjourned';c.active=false;c.stage='done';c.adjournedAt=g.time;c.queue=[]
    for(const role of ['friend','elder','rival']){
      const p=person(role)
      if(p){p.onStage=false;delete p.approach}
    }
    note('评定结束，领取主命')
    return resume()
  }
  function endQueue(stage){
    switch(stage){
      case 'intro_people':return queueShow('scold',[
        {role:'rival',words:'新来的，吵死了！\n在信长大人驾临之前，\n你就不能安静一点啊！'}
      ])
      case 'scold':return councilGoal()
      case 'goal':return askPolicy()
      case 'proposal':return beginAssignments()
      case 'grant':return openDecree()
      case 'assign':return openVolunteer()
      case 'after':return finishCouncil()
    }
  }
  function advanceCouncilQueue(){
    const c=s.council
    if(c.line+1<c.queue.length){c.line++;return showQueue()}
    return endQueue(c.stage)
  }
  function chooseProposal(label){
    const c=s.council
    if(!label)return askPolicy()
    const proposal=MARCH_COUNCIL.proposals.find(p=>p.label===label)
    if(!proposal)return
    const result=recordProposal(c,me().id,proposal.id,g.time,MARCH_COUNCIL)
    if(!result.ok)return
    return queueShow('proposal',[
      {role:'retainer',words:`主公，依在下的考量，\n这次若进行‘${proposal.label}’，\n我想应该较为适合。`},
      {role:'rival',words:'藤吉郎！\n你对主公的考量能有什么了解，\n搞清楚你自己的身份！'},
      {role:'lord',words:'……猴子的意见\n虽然也有可取之处，\n但这次无法采用。'},
      {role:'rival',words:'主公，这是最好的选择。\n藤吉郎！不要胡乱发言！'}
    ])
  }
  function councilForward(choice){
    const c=s.council
    if(c.queue.length&&c.line<c.queue.length)return advanceCouncilQueue()
    switch(c.stage){
      case 'greeting':
        c.stage='intro_offer';s.partner='friend'
        return show('friend','需要我介绍家中的重臣给你认识吗？',['拜托了','不用了'],'dialogue')
      case 'intro_offer':
        if(choice==='拜托了')return queueShow('intro_people',[
          {role:'friend',words:'首先，坐在那边的是\n柴田胜家大人，之前你已经跟他见过面了。'},
          {role:'friend',words:'若想在战场上活跃，\n那就要向胜家大人多多学习。'}
        ])
        return queueShow('scold',[
          {role:'rival',words:'新来的，吵死了！\n在信长大人驾临之前，\n你就不能安静一点啊！'}
        ])
      case 'ask':
        if(choice==='对方针进言'){
          c.stage='propose';c.notice=''
          return show('retainer','（那么，接下来要如何提案呢？）',['合战','计略','军备','关闭'],'dialogue')
        }
        if(choice==='不发一语'){note('在评定中保持沉默');return beginAssignments()}
        return
      case 'propose':return chooseProposal(choice)
      case 'volunteer_return':return openVolunteer()
    }
  }
  function startCouncil(){
    const c=s.council
    if(c.status!=='seated')return false
    c.status='session';c.active=true;c.openedAt=g.time;c.stage='greeting';c.queue=[];c.line=0
    s.partner='friend';turn(hero,person('friend'));turn(person('friend'),hero)
    note('入席参加评定')
    show('friend','哦哦，藤吉郎！\n看样子你还很准时嘛。',[],'dialogue')
    return true
  }
  const missionSpots=district
    ?{gate:{x:.2,y:14},merchant:shop,palace:{x:-.44,y:91.65},town:district.townGate,street:district.street}
    :{gate:{x:-.44,y:10.2},merchant:shop,palace:{x:-.44,y:31.35},town:{x:0,y:-12},street:{x:0,y:-16}}
  const assignmentOf=a=>s.council.assignments[a.id]??null
  const activeAssignment=a=>{const record=assignmentOf(a);return record?.status==='active'?record:null}
  const journey=dispatch({s,g,sc,script,hero,me,person,home,spots:missionSpots,show,phase,resume,dist,turn,know,meet,note,release,seatCourt,control})
  const councilDefinition=()=>journey.mayCouncil?journey.definition:MARCH_COUNCIL
  function beginTrip(){
    const a=me(),from=a.careerSite,to=from==='town'?'kiy':'town'
    if(s.phase!=='free'||!gates[from])return
    s.trip={actor:a.id,from,to,startedAt:g.time,elapsed:0,position:null}
    delete s.partner;delete s.text
    phase('travel')
  }
  function itinerary(){
    const t=s.trip,a=me()
    if(!t||(t.post?.id??t.actor)!==a.id)return null
    if(t.order)return {from:gates[t.post?.from??t.from],actor:a.id,name:a.name,money:a.money??0,rice:a.rice??0,column:journey.column()}
    return {from:gates[t.from],to:gates[t.to],actor:a.id,name:a.name,money:a.money,rice:a.rice,
      position:t.position,elapsed:t.elapsed,mounted:!!a.equipment?.horse}
  }
  // Only active movement counts. The map never reads or mutates a life save.
  function navigate({actor,position,elapsed,enter}){
    if(s.trip?.order)return false
    const t=s.trip,a=me()
    if(!t||s.phase!=='travel'||actor!==a.id||actor!==t.actor||!position||
       !Number.isFinite(position.x+position.y)||!Number.isFinite(elapsed)||elapsed<t.elapsed||
       !map.grid.at(position.x,position.y))return false
    const target=enter===gates[t.from]?t.from:t.to
    if(enter!=null){
      if(enter!==gates[target]||position.id!==enter||position.goal)return false
      const landing=map.grid.landing(map.roster[enter-1])
      if(dist(position,landing)>.02)return false
    }
    const step=Math.floor(elapsed)-Math.floor(t.elapsed)
    if(step>0){
      g.pause('dialogue',false)
      try{g.advance(step)}finally{g.pause('dialogue',true)}
    }
    t.position=structuredClone(position);t.elapsed=elapsed
    if(enter==null)return true
    const arrival=target==='town'?missionSpots.street:missionSpots.gate
    // Loading a map bookmark may have rebound the 3C body at departure.
    // Drop that cached transform before giving movement back to the player.
    control?.reset()
    Object.assign(a,arrival,{careerSite:target})
    turn(a,target==='town'?shop:missionSpots.palace)
    if(target==='town')s.townVisited=true
    note('抵达'+sc.sites[target].name)
    s.trip=null;resume()
    return true
  }
  function openMerchantMenu(){
    const order=activeAssignment(me())
    // DX 113–114: one business day passes on the first visit only.
    if(order.shopOpenedAt==null){
      g.advance(day)
      order.shopOpenedAt=g.time
      if(!remainingDays(order,g.time))return resume()
    }
    s.partner='merchant';turn(hero,person('merchant'));turn(person('merchant'),hero)
    return show('merchant','今天有什么事呢？',['卖出兵粮','关闭'],'trade-menu')
  }
  function openSaleAmount(){
    const a=me(),max=Math.floor((a.rice??0)/1000)
    if(max<1)return show('merchant','现在没有可卖的兵粮。',['关闭'],'trade-menu')
    s.trade={stage:'qty',qty:max,max,price:RICE_PRICE_PER_THOUSAND}
    phase('trade-qty');delete s.text
  }
  function startReport(){
    const a=me(),assignment=activeAssignment(a)
    if(!assignment||assignment.missionId!=='sell-rice'||(assignment.progress.gold??0)<RICE_MISSION_TARGET)return false
    s.partner='lord';turn(hero,person('lord'));turn(person('lord'),hero)
    s.report={stage:'ask',value:0,error:''}
    show('lord','哦哦，猴子。\n我等候多时。\n主命完成了吗？',['是','否'],'report-ask')
    return true
  }
  function openReportAmount(){
    const a=me()
    s.report={...s.report,stage:'amount',max:a.money??0,value:s.report?.value??0}
    phase('report-amount');delete s.text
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
    if(s.council.active)return councilForward(choice)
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
    const task=journey.task()
    if(task)return task
    const homecoming=s.council.dispatch.homecoming
    if(s.phase==='free'&&homecoming?.leader===me().id){
      if(homecoming.arrived)return {kind:'日程',title:'自由行动',
        detail:homecoming.reportUntil?'已将义元首级交还冈部元信，鸣海城归织田家。':'已回到清洲御殿，各备正在休整。'}
      return {kind:'归城',title:'清洲城 · 回御殿',detail:'各备已解散休整。穿过城门，直行回御殿。',target:{...missionSpots.palace,name:'御殿'}}
    }
    if(me()===hero&&s.council.dispatch.stage==='returned')
      return {kind:'日程',title:'自由行动',detail:hero.facts.includes('主公告知鸣海城归织田家')?
        '主公已告知鸣海城归织田家。':homecoming&&['welcome','rest'].includes(homecoming.step)?
          '已回到清洲。可回自宅休息至明晨。':'已经回到清洲。'}
    const cue=encounter()
    if(cue){
      if(cue.role==='courier'||cue.role==='elder'||cue.role==='neighbor'){
        if(dist(hero,cue.target)>7)return
      }
      return cue
    }
    if(me()===hero&&s.line===lines.length&&hero.facts.includes('三月初一辰时评定')){
      if(s.council.status==='seated'&&g.time>=s.appointment)
        return {kind:'评定',title:'入殿参加评定',detail:'出门往北过木桥，穿过城门，直行至御殿，在主君面前入席。'}
      const assignment=s.council.assignments[hero.id]
      if(s.council.status==='adjourned'&&assignment){
        const mission=missionById(assignment.missionId)
        if(assignment.status==='completed')
          return {kind:'日程',title:'自由行动',detail:'已向主君复命。可在城中走访，或入殿请教方针。'}
        if(assignment.missionId==='sell-rice'&&assignment.status==='active'){
          const days=remainingDays(assignment,g.time)
          if(!days)return {kind:'主命',title:'主命已逾期',detail:'已超过主命状所载期限，不能再按期复命。'}
          const done=(assignment.progress.gold??0)>=RICE_MISSION_TARGET
          if(hero.careerSite==='town'){
            if(done)return {kind:'主命',title:'回清洲复命',detail:'从町口返回清洲城，再赴御殿复命。实收'+assignment.progress.gold+'贯，余'+days+'日。',target:{...missionSpots.town,name:'町口'}}
            return {kind:'主命',title:'卖出兵粮',detail:'到米铺向店主询价。'+(assignment.shopOpenedAt==null?'初次入店耗时一日。':'')+'尚有兵粮'+hero.rice+'石，余'+days+'日。',target:{...shop,name:'米屋'}}
          }
          if(done)return {kind:'主命',title:'回清洲复命',detail:'入殿向主君复命，实收'+assignment.progress.gold+'贯，余'+days+'日。',target:{...missionSpots.palace,name:'御殿'}}
          return {kind:'主命',title:'前往清洲町',detail:'到清洲城门出城，经舆图前往清洲町。领受的兵粮带在身上。',target:{...missionSpots.gate,name:'清洲城门'}}
        }
        const days=Math.max(0,Math.ceil((assignment.dueAt-g.time)/86400))
        return {kind:'主命',title:mission.title+'　余 '+days+'日',detail:missionBrief(mission)+' 复命对象：'+person('lord').name+'。'}
      }
      if(g.time>=s.appointment)return {kind:'日程',title:'今日进城评定',detail:'出门往北过木桥，穿过城门，直行至御殿。'}
      if(locationOf(hero)!=='自宅')return {kind:'日程',title:'走访或回家歇息',detail:'明日辰时评定。可入殿请教主公，也可从桥南往西回家。'}
    }
  }
  function context(){
    if(s.phase!=='free'||control?.busy&&s.council.dispatch.stage!=='practice')return null
    const a=me(),where=locationOf(a),cue=encounter()
    const offer=(action,target,subject=target?.name)=>({
      id:[a.id,s.line,target?.id??subject,action].join('/'),action,subject,target
    })
    const task=journey.task()
    if(task?.ready)return offer(task.action,task.target.id&&task.target!==a?task.target:null,task.subject)
    if(task&&s.council.dispatch.stage!=='leisure')return null
    if(cue?.ready)return offer(cue.action,cue.target,cue.role==='elder'?'武士':cue.target.name)
    if(s.council.status==='seated'&&g.time>=s.appointment&&a===hero&&where==='御殿'&&dist(a,person('lord'))<3.8)
      return offer('入席',person('lord'),'评定')
    const assignment=activeAssignment(a)
    if(assignment?.missionId==='sell-rice'){
      const live=remainingDays(assignment,g.time)>0
      if(a.careerSite==='town'){
        if(dist(a,missionSpots.town)<2.6)return offer('返回根据地',null,sc.sites.kiy.name)
        if(live&&(a.rice??0)>=1000&&dist(a,person('merchant'))<2.8)
          return offer('卖粮',person('merchant'),assignment.shopOpenedAt==null?'米屋 · 耗时一日':'米屋')
        return null
      }
      if(live&&where==='御殿'&&(assignment.progress.gold??0)>=RICE_MISSION_TARGET&&dist(a,person('lord'))<3.8)
        return offer('复命',person('lord'))
      if(live&&where==='清洲城门'&&(assignment.progress.gold??0)<RICE_MISSION_TARGET)
        return offer('出城',null,sc.sites.town.name)
    }
    if(s.council.status!=='seated'&&where==='御殿'&&a.audience&&dist(a,person('lord'))<3.8&&!cue)return offer('请教',person('lord'))
    if(where==='自宅'&&a===hero&&!cue&&dist(hero,home)<2.25){
      if(!a.visited)return person('courier').approach?null:offer('交谈',person('courier'))
      if(a.eligible&&g.time<s.appointment&&a.facts.includes('三月初一辰时评定'))return offer('歇息',null,'自宅')
    }
    return null
  }
  function interact(){
    if(journey.begin())return
    const a=me(),cue=encounter()
    if(cue?.ready){
      s.partner=cue.role
      note('交谈 · '+person(cue.role).name)
      return beginLine()
    }
    if(s.council.status==='seated'&&g.time>=s.appointment&&a===hero&&locationOf(a)==='御殿'&&dist(a,person('lord'))<3.8)
      return startCouncil()
    const action=context()?.action
    if(action==='出城'||action==='返回根据地')return beginTrip()
    if(action==='卖粮')return openMerchantMenu()
    if(action==='复命')return startReport()
    if(locationOf(a)==='御殿'){
      s.partner='lord';turn(a,person('lord'));turn(person('lord'),a)
      if(s.council.dispatch.homecoming&&!a.facts.includes('主公告知鸣海城归织田家')&&
         g.hearSettlement(s.council.dispatch.battle,person('lord').id))return journey.say('settlement')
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
    s.revision++
    if(key==='focus'&&Number.isInteger(expected)&&p!=='volunteer'&&p!=='decree'&&s.text?.choices?.[expected]!==undefined){
      s.focus=expected;return
    }
    if(p==='volunteer'){
      const offers=missionOffers(me().id,councilDefinition())
      if(!offers.length)return
      if(key==='pick'){
        const i=offers.findIndex(item=>item.id===expected)
        if(i>=0){s.focus=i;s.council.notice=''}
        return
      }
      if(key==='up'||key==='down'){
        s.focus=(s.focus+offers.length+(key==='up'?-1:1))%offers.length;s.council.notice='';return
      }
      if(key==='back'){
        if(journey.mayCouncil)return journey.say('select')
        s.partner='lord';s.council.stage='volunteer_return';s.council.queue=[];s.council.notice=''
        return show('lord','那么，诸位，\n你们选择自己该达成的主命吧。',[],'dialogue')
      }
      if(key==='choose'){
        const i=offers.findIndex(item=>item.id===expected)
        if(i<0)return
        s.focus=i
      }else if(key!=='ok')return
      const mission=offers[s.focus]
      if(!mission?.eligible){s.council.notice=mission?.reason||'';return}
      if(journey.mayCouncil&&mission.id!=='training'){s.council.notice='此项暂未开放';return}
      const result=grantMission(s.council,me().id,mission.id,g.time,'self',councilDefinition())
      if(!result.ok){s.council.notice=result.error;return}
      const a=me(),issued=result.assignment.resources
      a.assignment=result.assignment
      if(issued.rice)a.rice=(a.rice??0)+issued.rice
      if(issued.gold)a.publicFunds=(a.publicFunds??0)+issued.gold
      note('领命 · '+mission.title);s.council.notice=''
      if(journey.mayCouncil)return journey.say('issued')
      if(mission.grantSpeech)return queueShow('grant',[mission.grantSpeech])
      return openDecree()
    }
    if(p==='decree'){
      if(key==='list'){s.council.plain=!s.council.plain;return}
      if(key==='ok'||key==='back')return journey.mayCouncil?journey.say('adjourn'):closeDecree()
      return
    }
    if(p==='trade-qty'){
      if(key==='back'){s.trade=null;return openMerchantMenu()}
      if(key==='amount'){
        const n=expected
        if(!Number.isSafeInteger(n)||n<1||n>s.trade.max){
          s.trade.error='请输入1～'+s.trade.max+'之间的整数。';return
        }
        s.trade.error=''
        const amount=n*(s.trade?.price??RICE_PRICE_PER_THOUSAND)
        s.trade={...s.trade,stage:'quote',qty:n,amount}
        return show('merchant',`${n}千石可卖出${amount}贯。\n可以吗？`,['承诺','关闭'],'trade-quote')
      }
      return
    }
    if(p==='report-amount'){
      if(key==='back'){
        s.partner='lord';s.report={...s.report,stage:'ask-amount',error:''}
        return show('lord','嗯。\n那么，大概赚了多少呢？\n应该有达到1200贯以上吧？',[],'report-amount-ask')
      }
      if(key==='amount'){
        const a=me(),value=expected
        if(!Number.isSafeInteger(value)||value<0||value>(a.money??0)){
          s.report={...s.report,error:'请输入0～'+(a.money??0)+'贯之间的整数。'}
          return
        }
        s.report={...s.report,stage:'confirm',value,error:''}
        return show('retainer',`（要缴纳${value}贯吗？）`,['是','否'],'report-confirm')
      }
      return
    }
    if(p==='free'){
      const current=context()
      if(key==='ok'&&current&&(!expected||expected===current.id))interact()
      return
    }
    if(!g.paused)return
    if(!s.text)return
    const list=s.text.choices
    if(['up','down'].includes(key)&&list.length){
      s.focus=(s.focus+list.length+(key==='up'?-1:1))%list.length;return
    }
    if(p==='dispatch'){
      if(key==='ok'||key==='back')journey.advanceScene(key)
      return
    }
    if(key==='back'){
      if(p==='dialogue'&&s.council.active){
        if(s.council.stage==='propose')return askPolicy()
        return
      }
      if(['trade-menu','report-ask','report-dismiss','report-amount-ask'].includes(p)){
        s.trade=null;s.report=null;return resume()
      }
      if(p==='trade-quote'&&s.trade){s.trade={...s.trade,stage:'qty'};phase('trade-qty');delete s.text;return}
      if(p==='report-confirm')return openReportAmount()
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
      case 'rest':if(journey.enabled())return journey.rest()
        return show('retainer',script[60]??'明日得去评定，今晚早些歇下吧。',[],'reminder')
      case 'reminder':{
        const visitor=person('courier')
        visitor.x=-5.45;visitor.y=3.37;visitor.onStage=true;delete visitor.approach
        turn(visitor,hero);turn(hero,visitor);s.partner='courier'
        return show('courier','木下藤吉郎大人，\n已经到了召开评定的时候，\n请务必在五天之内入城晋见。',[],'visitor')
      }
      case 'visitor':release('courier');return phase('sleep')
      case 'awake':return resume()
      case 'trade-menu':
        if(choice==='关闭'){s.trade=null;return resume()}
        if(choice==='卖出兵粮')return openSaleAmount()
        return
      case 'trade-quote':
        if(choice==='关闭'){s.trade=null;return openMerchantMenu()}
        if(choice==='承诺'){
          const a=me(),assignment=activeAssignment(a)
          const result=assignment?sellRice(assignment,a,s.trade.qty,g.time,s.trade.price):{ok:false,error:'没有可卖的兵粮主命'}
          if(!result.ok){s.trade={...s.trade,error:result.error};phase('trade-qty');delete s.text;return}
          recordTransfer(s.council,assignment)
          s.trade={...s.trade,stage:'sold',amount:result.amount}
          note(`卖出兵粮 ${s.trade.qty}千石 · ${result.amount}贯`)
          return show('retainer',`成功地卖出兵粮，\n获得了${result.amount}贯。`,[],'trade-sold')
        }
        return
      case 'trade-sold':s.trade=null;return resume()
      case 'report-ask':
        if(choice==='否'){s.report={stage:'dismiss'};return show('lord','那就快去办吧。',[],'report-dismiss')}
        if(choice==='是'){s.report={...s.report,stage:'ask-amount'};return show('lord','嗯。\n那么，大概赚了多少呢？\n应该有达到1200贯以上吧？',[],'report-amount-ask')}
        return
      case 'report-dismiss':s.report=null;return resume()
      case 'report-amount-ask':return openReportAmount()
      case 'report-confirm':
        if(choice==='否')return openReportAmount()
        if(choice==='是'){
          const a=me(),assignment=activeAssignment(a),result=reportRice(assignment,a,s.report.value,g.time)
          if(!result.ok){s.report={...s.report,error:result.error};return openReportAmount()}
          if(!result.passed){s.report={...s.report,error:`至少要缴纳${RICE_MISSION_TARGET}贯，才足以复命。`,stage:'amount'};return openReportAmount()}
          recordTransfer(s.council,assignment)
          s.report={...s.report,stage:'ack',passed:true,merit:result.merit,error:''}
          note(`复命 · 卖出兵粮 · 缴纳${result.amount}贯`)
          return show('retainer','卖粮实收'+assignment.progress.gold+'贯，已缴纳'+result.amount+'贯。',[],'report-ack')
        }
        return
      case 'report-ack':return show('lord','干得不错啊，\n猴子，辛苦你了。',[],'report-praise')
      case 'report-praise':return show('',`${hero.name}的武士功勋上升了${s.report?.merit??28}。`,[],'report-merit')
      case 'report-merit':note('主命完成：卖出兵粮');s.report=null;return resume()
    }
  }
  function tick(dt,dx=0,dy=0,input={}){
    if(g.paused)return
    const a=me(),p=s.phase
    if(p==='sleep'&&s.council.dispatch.homecoming?.step==='sleep'){
      // A resting resident must not freeze another returning person's walk.
      const chief=person('lord')
      if(chief!==a&&chief.approach){
        for(let i=0;i<900&&dist(chief,chief.approach)>.09;i++)move(chief,chief.approach,.15,district)
        if(dist(chief,chief.approach)<.09)delete chief.approach
      }
      journey.tick(dt)
      return
    }
    if(p==='sleep'){
      const chunk=Math.min(1800,s.appointment-g.time)
      g.advance(chunk)
      if(g.time===s.appointment){
        const resident=person('neighbor');resident.x=2.2;resident.y=-8
        seatCourt()
        note('在家醒来');show('retainer',script[63]??'辰时了。今天是评定的日子，该从家里动身了。',[],'awake')
      }
      return
    }
    if(journey.tick(dt))return
    s.elapsed+=dt
    if(s.elapsed>=1){const n=Math.floor(s.elapsed);g.advance(n);s.elapsed-=n}
    for(const other of Object.values(s.people)){
      other.moving=false
      if(other===a||other.outside)continue
      if(other.approach){
        const guiding=a===hero&&other===person('friend')
        const speed=guiding?(district?guidePace(other,hero,other.approach):3.05):2.65
        if(!speed){turn(other,hero);continue}
        move(other,other.approach,dt*speed,district)
        other.moving=true
        if(dist(other,other.approach)<.09){
          delete other.approach
          if(other.role==='envoy'&&dist(other,missionSpots.gate)<.1)other.outside=true
          else turn(other,other.role==='envoy'?person('lord'):hero)
        }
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
  function body(p){
    const {hp,max,stamina,medicine,merit}=p
    return {hp,max,stamina,medicine,merit}
  }
  let activeSession
  function takeMarchSeat(target){
    const trip=s.trip,d=s.council.dispatch
    if(trip.post||target===g.control||trip.actor!==g.control||d.read||
       !['march','halt','gather','news','zen','naka','contact','personal','returning'].includes(d.stage))return false
    const seat=g.marchSeat(trip.order,target)
    if(!seat||seat.unit!==journey.column()?.unit||seat.equipment.melee!=='katana')return false
    const resident=s.people[target]
    if(!resident&&sc.people[target].role!=='ashigaru')return false
    if(d.stage==='personal'){
      if(!activeSession?.takeCompanion?.(target))return false
    }else if(!g.act('接管',target,true).ok)return false
    // Only project soldiers actually taken over. Their gear and body belong
    // to the same world person before, during and after the campaign.
    if(!resident){
      const {x,y}=missionSpots.gate
      const a=s.people[target]={id:target,name:seat.name,role:'ashigaru',model:'foot',rank:'足轻',
        x,y,heading:0,moving:false,onStage:false,outside:false,facts:[],relations:{},
        equipment:seat.equipment,duty:{work:'随军',stations:[[x,y]],interval:24},station:0,nextStop:g.time}
      g.bindResident(a)
    }
    const a=s.people[target]
    Object.assign(a,body(g.state().people[target]),{careerSite:seat.site})
    s.people[trip.actor].careerSite=null
    trip.actor=target
    d.read=0
    note('接管随军人物')
    return true
  }
  function switchTo(target){
    // Leader and detached journeys have different authority and remain
    // separate from swapping members inside the same column.
    if(s.phase==='travel'&&s.trip?.order){
      const d=s.council.dispatch,trip=s.trip
      if(!trip.post&&takeMarchSeat(target))return true
      // Cross-front handoff keeps the retainer's return journey intact.
      if(d.stage==='station'&&d.read)return false
      if((d.stage==='station'||d.stage==='reportBattle'&&!d.read)&&target!==trip.actor&&!trip.post?.detached){
        const state=g.state(),p=state.people[target],unit=state.units[p?.unit]
        const plan=sc.operation?.detachments?.[unit?.id],battle=state.skirmishes[d.battle]
        const camp=sc.sites[battle?.site]?.headquarters
        if(!plan||!camp||battle.status!=='ended'||!battle.units.includes(camp.unit)||
           sc.units[unit.id].boss!==camp.unit||unit.at!==plan.post||unit.skirmish||unit.path||
           (unit.acting??sc.units[unit.id].leader)!==target)return false
        const local=state.aftermath.findLast(r=>r.site===unit.at&&r.witnesses.includes(target)&&
          r.units.some(u=>u.id===unit.id&&u.side===r.winner))
        const order=state.orders.findLast(o=>o.unit===unit.id&&o.to===unit.at&&o.state==='completed')
        if(!local||!order||!g.act('接管',target,true).ok)return false
        rememberPost()
        trip.post={id:target,unit:unit.id,name:sc.people[target].name,rank:'军团长',detached:true,
          local:local.skirmish,order:order.id,from:unit.home,equipment:p.equipment,
          facts:trip.heard?.[target]??[],...body(p)}
        delete d.after;delete d.result;delete d.frontNews
        d.stage='localVictory';d.read=0;d.fraction=0
        note('接管');return true
      }
      function rememberPost(){
        if(!trip.post)return
        if(s.people[trip.post.id])Object.assign(s.people[trip.post.id],body(g.state().people[trip.post.id]),{facts:trip.post.facts})
        trip.heard??={}
        trip.heard[trip.post.id]=trip.post.facts
      }
      if(trip.post){
        if(target!==trip.actor||!['contact','station'].includes(d.stage))return false
        if(!g.act('接管',target,true).ok)return false
        rememberPost()
        delete trip.post
        if(d.stage==='station'){
          d.after=g.battleReport(d.battle)
          delete d.result;delete d.frontNews
          d.stage='reportBattle'
          Object.assign(me(),body(g.state().people[target]))
        }
        d.read=0;note('接管');return true
      }
      if(d.stage!=='contact'||g.control!==trip.actor)return false
      const state=g.state(),p=state.people[target],unit=state.units[p?.unit]
      const battle=state.skirmishes[unit?.skirmish]
      if(!battle||battle.status!=='active'||battle.id!==journey.column()?.contact||
        !sc.sites[battle.site]?.headquarters||!state.companies?.[unit.id]||
        (unit.acting??sc.units[unit.id].leader)!==target||battle.participated?.includes(target))return false
      const order=state.orders.findLast(o=>o.unit===unit.id&&o.to===unit.at&&o.state==='completed')
      if(!order||!g.act('接管',target,true).ok)return false
      const defending=sc.sites[battle.site].headquarters.unit===unit.id
      trip.post={id:target,unit:unit.id,defending,name:sc.people[target].name,rank:'军团长',
        order:order.id,from:unit.home,equipment:p.equipment,facts:trip.heard?.[target]??s.people[target]?.facts??[],...body(p)}
      d.read=0;note('接管');return true
    }
    if(s.council.dispatch.homecoming?.step==='sleep')return false
    if(['resting','practice'].includes(s.council.dispatch.stage)||s.phase!=='free'||
       !['lord','friend','guard','retainer','elder','ashigaru'].includes(s.people[target]?.role)||
       s.people[target].outside)return false
    const result=g.act('接管',target,true)
    if(!result.ok)return false
    control?.reset()
    if(target!==hero.id)release('retainer')
    note('接管');return true
  }
  function councilView(){
    const c=s.council,a=me(),offers=missionOffers(a.id,councilDefinition()),assignment=c.assignments[a.id],mission=assignment?missionById(assignment.missionId):null
    return {
      active:!!c.active,status:c.status,stage:c.stage,agenda:{...c.agenda},
      self:{id:a.id,name:a.name,rank:officeOf(a),house:c.agenda.house},
      missions:offers,focused:offers[s.focus]?.id??null,notice:c.notice,plain:!!c.plain,
      decree:mission?{
        mission:structuredClone(mission),assignment:structuredClone(assignment),name:a.name,rank:officeOf(a),
        issuer:person('lord').name,house:c.agenda.house,dateLabel:journey.mayCouncil?'永禄三年　五月初一':'永禄三年　三月初一',
        remainDays:Math.max(0,Math.ceil((assignment.dueAt-g.time)/86400))
      }:null
    }
  }
  function tradeView(){
    const a=me(),price=s.trade?.price??RICE_PRICE_PER_THOUSAND,max=s.trade?.max??Math.floor((a.rice??0)/1000)
    const value=Math.max(1,Math.min(max||1,s.trade?.qty??1))
    return {
      kind:'sale',title:'卖出兵粮',prompt:'要卖几千石？',price,goal:RICE_MISSION_TARGET,
      hint:`每千石${price}贯（1～${max}）`,unit:'千石',min:1,max,value,amount:value*price,
      rice:a.rice??0,money:a.money??0,error:s.trade?.error??''
    }
  }
  function reportView(){
    const a=me(),max=a.money??0
    return {
      kind:'report',title:'报告所得',prompt:'要拿出多少呢？',hint:'0～'+max+'贯　卖粮实收 '+(assignmentOf(a)?.progress.gold??0)+' 贯',unit:'贯',min:0,max,
      value:Math.max(0,Math.min(max,s.report?.value??0)),money:max,rice:a.rice??0,error:s.report?.error??''
    }
  }
  if(g.time>=s.appointment&&s.council.status==='upcoming'&&hero.eligible)seatCourt()
  if(!saved)sendTo('courier')
  function place(){
    if(!s.trip?.order)return locationOf(me())
    const p=journey.column()
    if(s.trip.post?.detached)return p.contact?'途中接战':p.siteName??(p.moving?'随军行进':'野外驻军')
    return p.contact?'东丘接战':p.siteName??'随军行进'
  }
  function engage(site){
    const d=s.council.dispatch
    if(!s.trip?.order||d.stage!=='personal'||!journey.column().contact)return null
    const session=createPersonal(g,sc,g.control,(...args)=>fieldArmy(...args,commandRanks,site))
    if(session.error){d.error=session.error;d.stage='contact';return null}
    activeSession=session
    const tick=session.game.fight
    session.game.fight=(input,combat)=>{
      const frame=tick(input,combat)
      if(frame.result&&d.stage==='personal'){
        activeSession=null
        d.stage='regroup'
        d.battle=session.skirmish.id
        d.fraction=0
        d.result=frame.result
        // An incapacity or the end of a watch is not a decision. The map
        // keeps running to the witnessed report. Explicit withdrawal retains
        // its existing acknowledgement.
        session.game.returnToColumn=!input.leave
        const actor=frame.actors[0]
        Object.assign(me(),{hp:actor.hp,stamina:actor.stamina,medicine:actor.medicine})
        note('本队接战 · '+frame.result.outcome)
      }
      return frame
    }
    return session
  }
  return {engage,readDispatch:journey.readDispatch,proposeAward:journey.proposeAward,issueAwards:journey.issueAwards,
    get briefing(){return journey.briefing()},
    act,tick,switchTo,navigate,itinerary,advanceColumn:journey.advanceColumn,save:()=>({town:structuredClone(s),world:g.save(),location:place()}),
    snapshot:()=>({time:g.time,epoch:g.epoch,person:structuredClone(me()),location:place(),phase:s.phase}),
    get frame(){return frame()},get guide(){return guide()},get context(){return context()},get player(){return me()},get now(){return g.time},get place(){return place()},
    get councilView(){return councilView()},get tradeView(){return tradeView()},get reportView(){return reportView()},
    get partner(){return s.partner?person(s.partner):null},get area(){return s}}
}

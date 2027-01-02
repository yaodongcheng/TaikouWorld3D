import {bookmarkFields} from '../src/web/life/book.mjs'
import {buildHonnoji1582} from '../src/web/sim/chronicle/scenarios.mjs'
import {createPersonal} from '../src/web/sim/chronicle/personal.mjs'
import {fieldArmy} from '../src/combat/field-army.mjs'
import {commandRanks} from '../src/ai/battle-line.mjs'
import {fixtureContact} from './fixture-contact.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document={documentElement:{dataset:{dwelling:'ferryman'}}}
const {experience}=await import('../src/web/life/experience.mjs')
delete globalThis.document
const {sunrise}=await import('../src/web/life/sunrise.mjs')
const {chronicle}=await import('../src/web/sim/chronicle/runtime.mjs')
import {fieldControl} from '../src/web/life/field-control.mjs'
import {gates,day} from '../src/web/sim/scenario.mjs'
// test:core also runs from a fresh checkout without local terrain. test:life uses the real grid.
const roster=[]
for(const id of Object.values(gates))roster[id-1]={id,x:id,y:1}
const survey=process.execArgv.includes('--conditions=astra-test')
  ?{hash:'council-test',roster,grid:{march:(a,b)=>({status:'found',visited:1,path:[b]}),ford:()=>false,landing:({x,y})=>({x,y}),at:()=>1,afloat:()=>false,sight:()=>true}}
  :(await import('./world-grid.cjs')).default

test('换位与换主不改松平军服，普通兵按实际名册归属着装',()=>{
  const {sc}=sunrise(survey)
  const detachment=sc.units.matsu
  assert.equal(detachment.side,'ima')
  const enemy=sc.units.maru
  const state={units:{},people:{},companies:{},pause:{},riders:{},skirmishes:{
    post:{id:'post',site:'maru',status:'active',next:180,units:['matsu','maru']}
  }}
  for(const unit of [detachment,enemy]){
    const {id,members,leader}=unit
    state.units[id]={}
    state.companies[id]=[{number:1,arm:'spear',leader,members:members.slice(0,10)}]
    for(const pid of members.slice(0,10))state.people[pid]={unit:id,alive:true,hp:8,max:8,stamina:100}
  }
  for(const side of ['ima','matsudaira'])for(const unit of [detachment,enemy]){
    detachment.side=side
    const g={state:()=>state,time:0,control:unit.leader,lockField(){},syncField(){}}
    const {game,front}=createPersonal(g,sc,g.control,(...args)=>fieldArmy(...args,commandRanks))
    assert.deepEqual(game.fieldHouses,unit===detachment?['matsudaira','oda']:['oda','matsudaira'])
    for(const a of front.army.ranks)assert.equal(game.fieldHouse(a.pid),game.fieldHouses[a.team])
    assert.equal(game.fieldHouse('unknown'),undefined)
    assert.equal(detachment.side,side)
  }
})

// Real 1582 cast, isolated contact. No claim that either campaign has
// reached this encounter or that the six-person desk deploys companies.
test('同一突阵换本能寺攻守双方，听见对方剧本，近卫护主不替玩家发令',()=>{
  const sc=buildHonnoji1582(survey)
  for(const [control,enemy,words] of [
    ['mitsuhide','nobunaga','竟杀到这里来了么！'],
    ['nobunaga','mitsuhide','到此为止了！'],
    ['mitsuhide','nobutada','随我迎敌，莫乱了阵脚！']
  ]){
    const units=[control,enemy].map(pid=>sc.people[pid].unit)
    const sk={id:'contact',status:'active',units,next:90,site:enemy==='nobutada'?'nijo':'honnoji'}
    const state={people:{},units:{},skirmishes:{contact:sk},companies:{},pause:{},riders:{}}
    for(const unit of units){
      const {members,leader}=sc.units[unit]
      state.units[unit]={}
      state.companies[unit]=[{number:1,arm:'spear',leader,members:members.slice(0,10)}]
      for(const id of members.slice(0,10))
        state.people[id]={unit,alive:true,hp:8,max:8,stamina:100,medicine:0,stance:1}
    }
    const g={state:()=>state,time:0,control,lockField(){},syncField(){}}
    const {front,game}=createPersonal(g,sc,control,(...args)=>fieldArmy(...args,commandRanks))
    const chief=front.army.ranks.find(a=>a.pid===enemy)
    Object.assign(front.actors[0],{x:chief.x,y:2-chief.z})
    for(const a of front.army.ranks)if(!a.team&&a.guard)
      Object.assign(a,{x:chief.x+a.guard*3,z:chief.z+2})
    for(let i=0;i<36&&!game.fieldStatus().calls;i++)game.fight({x:0,y:0},fixtureContact)
    const {calls,ranks}=front.army
    assert.ok(calls.every(e=>ranks[e.speaker].pid!==control))
    assert.equal(calls.find(e=>e.team===0)?.kind,'guard')
    const heard=game.fieldStatus().calls
    assert.deepEqual(heard.map(c=>c.name),['敌将','近卫'])
    assert.equal(heard[0].words,words)
    assert.equal(ranks[heard[0].speaker].pid,enemy)
    assert.ok(ranks[heard[1].speaker].guard)
    ranks[heard[1].speaker].hp=0
    assert.deepEqual(game.fieldStatus().calls,[heard[0]])
  }
})

function land(game,id,elapsed=12){
  const position={...survey.grid.landing(survey.roster[id-1]),id}
  return game.navigate({actor:game.player.id,position,elapsed,enter:id})
}

function settle(game){
  for(let i=0;i<800;i++){
    if(game.area.phase!=='sleep'&&!Object.values(game.area.people).some(p=>p.approach))return
    game.tick(.05)
  }
  assert.fail('未抵达 '+game.area.phase)
}
function play(game,...keys){for(const key of keys){game.act(key);settle(game)}}
function tap(game,key,arg){game.act(key,arg);settle(game)}
function walk(game,x,y){
  for(let i=0;i<900;i++){
    const dx=x-game.player.x,dy=y-game.player.y,d=Math.hypot(dx,dy)
    if(d<.13)return
    game.tick(.05,dx/d,dy/d)
  }
  assert.fail('步行受阻 '+JSON.stringify([game.player.x,game.player.y,game.area.phase]))
}
function arriveAtMarchFirst(game){
  settle(game)
  game.act('ok',game.context.id)
  play(game,'ok','ok')
  walk(game,-.44,31.35)
  play(game,'ok','ok','ok','ok')
  walk(game,-.44,9.52)
  play(game,'ok')
  for(const role of ['friend','elder','friend','neighbor']){
    if(role==='elder')walk(game,-.44,10.57)
    if(role==='neighbor')walk(game,-.44,6.8)
    if(game.area.phase==='free'){
      assert.equal(game.guide.role,role)
      assert.ok(game.context)
      play(game,'ok')
    }
    for(let i=0;i<22&&game.area.phase==='dialogue';i++)play(game,'ok')
    assert.equal(game.area.phase,'free',role)
  }
  walk(game,-.44,31.35)
  assert.equal(game.context.action,'请教')
  play(game,'ok','ok','ok','back')
  walk(game,-.44,2.8)
  walk(game,-7.25,2.8)
  assert.equal(game.place,'自宅')
  play(game,'ok','down','ok','ok','ok')
  assert.equal(game.area.phase,'rest')
  play(game,'ok','ok')
  assert.equal(game.area.phase,'visitor')
  assert.ok(game.area.text.words.includes('五天之内入城晋见'))
  play(game,'ok')
  assert.equal(game.now,86400)
  assert.equal(game.area.phase,'awake')
  assert.equal(game.place,'自宅')
  play(game,'ok')
  assert.equal(game.area.phase,'free')
  assert.equal(game.councilView.status,'seated')
  assert.equal(game.guide.title,'入殿参加评定')
  walk(game,-.44,2.8)
  walk(game,-.44,31.35)
  assert.equal(game.place,'御殿')
  assert.equal(game.context.action,'入席')
  game.act('ok',game.context.id)
  assert.equal(game.area.phase,'dialogue')
  assert.equal(game.area.council.active,true)
}
function toAsk(game,{intro=false}={}){
  play(game,'ok')
  if(intro)play(game,'ok')
  else play(game,'down','ok')
  for(let i=0;i<12&&game.area.council.stage!=='ask';i++)play(game,'ok')
  assert.equal(game.area.council.stage,'ask')
  assert.deepEqual(game.area.text.choices,['对方针进言','不发一语'])
}
function toAssignments(game,{propose=false}={}){
  if(propose){
    play(game,'ok')
    assert.deepEqual(game.area.text.choices,['合战','计略','军备','关闭'])
    play(game,'down','down','ok')
    assert.equal(game.area.council.proposal,'armament')
  }else play(game,'down','ok')
  for(let i=0;i<14&&game.area.phase!=='volunteer';i++){
    if(game.area.phase==='free')break
    play(game,'ok')
  }
  assert.equal(game.area.phase,'volunteer')
}

test('正式开局至三月初一：自宅醒来、步行入殿、进言被驳、自荐卖粮并领取实际兵粮',()=>{
  const game=experience(survey)
  arriveAtMarchFirst(game)
  toAsk(game)
  toAssignments(game,{propose:true})
  assert.equal(game.councilView.agenda.policy,'内政')
  assert.equal(game.area.council.proposals.length,1)
  assert.equal(game.area.council.proposals[0].adopted,false)
  assert.equal(game.area.council.assignments.shibata.missionId,'develop-mine')
  assert.equal(game.area.council.assignments.shibata.resources.gold,3000)
  assert.equal(game.councilView.focused,'sell-rice')
  assert.equal(game.councilView.missions.find(m=>m.id==='develop-mine').eligible,false)
  // Clicking a higher office row only moves focus; it cannot assign it.
  tap(game,'pick','develop-mine')
  tap(game,'ok');assert.equal(game.area.phase,'volunteer');assert.equal(game.area.council.notice,'身份不足')
  assert.equal(game.area.council.assignments.hideyoshi,undefined)
  tap(game,'pick','sell-rice')
  assert.equal(game.area.focus,4)
  assert.equal(game.player.rice??0,0)
  play(game,'ok')
  assert.equal(game.area.phase,'dialogue')
  assert.equal(game.area.council.assignments.hideyoshi.missionId,'sell-rice')
  assert.equal(game.player.rice,3000)
  assert.equal(game.player.money,20)
  assert.equal(game.councilView.decree.remainDays,60)
  const frozen=game.now
  game.tick(2);assert.equal(game.now,frozen)
  play(game,'ok')
  assert.equal(game.area.phase,'decree')
  assert.equal(game.councilView.decree.mission.title,'卖出兵粮')
  play(game,'list');assert.equal(game.councilView.plain,true)
  play(game,'list');assert.equal(game.councilView.plain,false)
  play(game,'ok')
  assert.equal(game.area.phase,'dialogue')
  assert.equal(game.area.council.assignments.sassa.missionId,'restore-order')
  for(let i=0;i<12&&game.area.phase==='dialogue';i++)play(game,'ok')
  assert.equal(game.area.phase,'free')
  assert.equal(game.area.council.status,'adjourned')
  assert.equal(game.area.council.assignments.sassa.missionId,'restore-order')
  assert.equal(game.area.council.assignments.sassa.resources.gold,3000)
  assert.equal(game.area.people.sassa.publicFunds,3000)
  assert.equal(game.guide.title,'前往清洲町')
  assert.ok(game.area.log.some(entry=>entry.event==='领命 · 卖出兵粮'))
  const restored=experience(survey,game.save())
  assert.equal(restored.area.council.status,'adjourned')
  assert.equal(restored.player.rice,3000)
  assert.equal(restored.player.money,20)
  assert.equal(restored.guide.title,game.guide.title)
})

test('沉默也能领到修业，主命与权限状态跨读档保留，换人不会复制他人主命',()=>{
  const game=experience(survey)
  arriveAtMarchFirst(game)
  toAsk(game,{intro:true})
  assert.equal(game.area.council.proposals.length,0)
  toAssignments(game)
  tap(game,'pick','training')
  play(game,'ok')
  assert.equal(game.area.phase,'decree')
  assert.equal(game.player.rice??0,0)
  assert.equal(game.councilView.decree.mission.publicCost,'无')
  assert.deepEqual(game.area.council.assignments.hideyoshi.progress,{completed:false})
  const saved=game.save()
  assert.equal(game.area.council.assignments.hideyoshi.missionId,'training')
  const restored=experience(survey,saved)
  assert.equal(restored.area.phase,'decree')
  assert.equal(restored.councilView.decree.mission.title,'修业')
  play(restored,'ok')
  for(let i=0;i<12&&restored.area.phase==='dialogue';i++)play(restored,'ok')
  assert.equal(restored.area.phase,'free')
  assert.equal(restored.area.council.assignments.sassa.missionId,'restore-order')
  assert.ok(restored.switchTo('nobunaga'))
  assert.equal(restored.now,game.now)
  assert.equal(restored.guide,undefined)
  assert.equal(restored.area.council.assignments.hideyoshi.missionId,'training')
  assert.ok(restored.switchTo('hideyoshi'))
  assert.equal(restored.councilView.decree.mission.title,'修业')
  assert.ok(restored.guide.title.startsWith('修业'))
})

test('评定中的返回只回上一层，不签发主命；待选与对白状态可存读',()=>{
  const game=experience(survey)
  arriveAtMarchFirst(game)
  toAsk(game)
  play(game,'ok')
  play(game,'back')
  assert.equal(game.area.council.stage,'ask')
  assert.equal(game.area.council.assignments.hideyoshi,undefined)
  const checkpoint=game.save(),restored=experience(survey,checkpoint)
  assert.equal(restored.area.council.stage,'ask')
  assert.deepEqual(restored.area.text.choices,['对方针进言','不发一语'])
  assert.equal(restored.now,game.now)
  play(restored,'down','ok')
  for(let i=0;i<10&&restored.area.phase!=='volunteer';i++)play(restored,'ok')
  assert.equal(restored.area.phase,'volunteer')
  play(restored,'back')
  assert.equal(restored.area.council.stage,'volunteer_return')
  assert.equal(restored.area.council.assignments.hideyoshi,undefined)
  play(restored,'ok')
  assert.equal(restored.area.phase,'volunteer')
  assert.equal(restored.area.council.assignments.hideyoshi,undefined)
  assert.equal(sunrise(survey).sc.endAt,null)
})

function sellAndReport(){
  const game=experience(survey)
  arriveAtMarchFirst(game)
  toAsk(game)
  toAssignments(game,{propose:true})
  tap(game,'pick','sell-rice')
  play(game,'ok')
  play(game,'ok')
  for(let i=0;i<12&&game.area.phase!=='free';i++)play(game,'ok')
  assert.equal(game.guide.title,'前往清洲町')
  assert.equal(game.guide.target.name,'清洲城门')
  assert.equal(game.area.council.assignments.hideyoshi.status,'active')
  assert.equal(game.area.council.assignments.hideyoshi.resources.rice,3000)
  // A walk on the shared terrain cannot replace a map journey.
  walk(game,-.44,10.2);walk(game,0,-22.3);walk(game,2,-22.3)
  assert.notEqual(game.context?.action,'卖粮')
  walk(game,0,-22.3);walk(game,-.44,10.2)
  assert.equal(game.context.action,'出城')
  tap(game,'ok');assert.equal(game.area.phase,'travel');assert.equal(game.itinerary().to,206)
  const trip=game.save();assert.equal(JSON.parse(trip.world).pause.dialogue,true)
  const town=experience(survey,trip)
  assert.equal(town.area.phase,'travel')
  assert.equal(town.navigate({actor:'sassa',position:{x:1,y:1},elapsed:8}),false)
  assert.equal(town.now,game.now)
  const position={...survey.grid.landing(survey.roster[80]),id:81}
  assert.equal(town.navigate({actor:town.player.id,position,elapsed:3,enter:206}),false)
  assert.equal(town.area.phase,'travel')
  assert.equal(town.now,game.now)
  assert.equal(town.navigate({actor:town.player.id,position,elapsed:3}),true)
  const controls=fieldControl({reset(){},contacts(){}})
  const paused=experience(survey,JSON.parse(JSON.stringify(town.save())),undefined,null,controls)
  controls.bind(paused.player) // A02 binds at the departure gate while the map is open.
  assert.equal(paused.itinerary().elapsed,3)
  assert.equal(paused.navigate({actor:paused.player.id,position,elapsed:3}),true)
  assert.equal(paused.now,game.now+3)
  assert.equal(land(paused,206),true)
  assert.equal(paused.now,game.now+12)
  paused.tick(1/30)
  assert.equal(paused.place,'清洲町')
  assert.equal(paused.player.y,-16)
  assert.equal(land(town,206),true)
  assert.equal(town.area.phase,'free');assert.equal(town.place,'清洲町');assert.equal(town.area.townVisited,true)
  assert.equal(town.now,game.now+12);assert.equal(town.guide.title,'卖出兵粮');assert.equal(town.guide.target.name,'米屋')
  assert.equal(town.context,null)
  assert.ok(Math.cos(town.player.heading)>0)
  assert.equal(town.player.rice,3000);assert.equal(town.player.money,20)
  // Walk to the actual merchant in the three-dimensional town, not to an abstract menu.
  walk(town,0,-22.3);walk(town,2,-22.3)
  assert.equal(town.context.action,'卖粮');assert.equal(town.context.target.name,'米屋老板')
  tap(town,'ok');assert.equal(town.area.phase,'trade-menu');assert.deepEqual(town.area.text.choices,['卖出兵粮','关闭'])
  const order=town.area.council.assignments.hideyoshi
  assert.equal(town.now,order.shopOpenedAt)
  assert.ok(town.now>=game.now+day)
  play(town,'back');tap(town,'ok')
  assert.equal(town.now,order.shopOpenedAt)
  play(town,'ok');assert.equal(town.area.phase,'trade-qty')
  for(const n of [0,1.5,4,NaN]){
    tap(town,'amount',n);assert.equal(town.area.phase,'trade-qty')
  }
  assert.deepEqual({max:town.tradeView.max,value:town.tradeView.value,amount:town.tradeView.amount}, {max:3,value:3,amount:1722})
  assert.equal(town.tradeView.hint,'每千石574贯（1～3）')
  tap(town,'amount',3);assert.equal(town.area.phase,'trade-quote')
  assert.equal(town.area.text.words,'3千石可卖出1722贯。\n可以吗？');assert.deepEqual(town.area.text.choices,['承诺','关闭'])
  const before=town.player.money
  play(town,'ok');assert.equal(town.area.phase,'trade-sold')
  assert.equal(town.player.rice,0);assert.equal(town.player.money,before+1722);assert.equal(town.player.money,1742)
  assert.equal(town.area.council.assignments.hideyoshi.progress.gold,1722)
  assert.equal(town.area.council.assignments.hideyoshi.progress.sales[0].thousands,3)
  const mid=experience(survey,town.save());assert.equal(mid.area.phase,'trade-sold');assert.equal(mid.player.money,1742)
  play(town,'ok');assert.equal(town.area.phase,'free');assert.equal(town.guide.title,'回清洲复命')
  walk(town,0,-22.3);walk(town,0,-12)
  assert.equal(town.context.action,'返回根据地')
  tap(town,'ok');assert.equal(town.itinerary().to,81)
  assert.equal(land(town,81),true)
  assert.ok(Math.cos(town.player.heading)<0)
  walk(town,-.44,31.35)
  assert.equal(town.context.action,'复命')
  tap(town,'ok');assert.equal(town.area.phase,'report-ask');assert.deepEqual(town.area.text.choices,['是','否'])
  play(town,'ok');assert.equal(town.area.phase,'report-amount-ask')
  play(town,'ok');assert.equal(town.area.phase,'report-amount');assert.equal(town.reportView.max,1742);assert.equal(town.reportView.value,0)
  tap(town,'amount',1743);assert.equal(town.area.phase,'report-amount');assert.match(town.reportView.error,/0～1742/)
  tap(town,'amount',1000);assert.equal(town.area.phase,'report-confirm');assert.equal(town.area.text.words,'（要缴纳1000贯吗？）')
  play(town,'down','ok');assert.equal(town.area.phase,'report-amount');assert.equal(town.player.money,1742)
  tap(town,'amount',1722);assert.equal(town.area.phase,'report-confirm');assert.equal(town.area.text.words,'（要缴纳1722贯吗？）')
  play(town,'ok');assert.equal(town.area.phase,'report-ack')
  assert.equal(town.player.money,20);assert.equal(town.player.merit,28)
  const report=town.area.council.assignments.hideyoshi
  assert.equal(report.status,'completed');assert.equal(report.progress.submitted,1722);assert.equal(report.progress.reward.merit,28)
  assert.equal(report.progress.gold,1722);assert.equal(report.progress.sold,3000)
  for(let i=0;i<6&&town.area.phase!=='free';i++)play(town,'ok')
  assert.equal(town.area.phase,'free');assert.equal(town.guide.title,'自由行动');assert.equal(town.area.townVisited,true)
  assert.ok(town.area.log.some(entry=>entry.event.includes('复命 · 卖出兵粮')))
  const done=experience(survey,town.save())
  assert.equal(done.area.council.assignments.hideyoshi.status,'completed')
  assert.equal(done.player.money,20);assert.equal(done.player.merit,28);assert.equal(done.player.rice,0)
  assert.equal(done.guide.title,'自由行动')
  const world=JSON.parse(done.save().world)
  assert.equal(world.people.hideyoshi.merit,28)
  assert.equal(world.people.hideyoshi.money,20)
  assert.equal(world.people.hideyoshi.assignment.status,'completed')
  assert.equal(world.people.hideyoshi.careerSite,'kiy')
  assert.deepEqual(world.council.accounts.hideyoshi,{issuer:'nobunaga',riceIssued:3000,fundsIssued:0,received:1722,riceSold:3000,proceeds:1722})
  assert.equal(world.council.accounts.sassa.fundsIssued,3000)
  return done
}
test('领命后经舆图到清洲町，向米屋卖出三千石，回御殿复命实缴1722贯并恢复自由行动',sellAndReport)

test('新增米屋老板前的旧档沿用原世界、领命和钱粮，不能掩盖其他人物丢失',()=>{
  const game=experience(survey)
  arriveAtMarchFirst(game);toAsk(game);toAssignments(game,{propose:true})
  tap(game,'pick','sell-rice');play(game,'ok','ok')
  for(let i=0;i<12&&game.area.phase!=='free';i++)play(game,'ok')
  const legacy=JSON.parse(JSON.stringify(game.save())),w=JSON.parse(legacy.world)
  delete legacy.town.people.rice_merchant
  delete legacy.town.council.accounts
  for(const order of Object.values(legacy.town.council.assignments)){
    delete order.status
    delete order.issuerId
  }
  for(const p of Object.values(legacy.town.people)){
    delete p.assignment
    delete p.careerSite
  }
  delete w.people.rice_merchant
  delete w.council
  for(const p of Object.values(w.people))for(const key of ['money','rice','assignment','careerBound','careerSite'])delete p[key]
  legacy.world=JSON.stringify(w)
  const restored=experience(survey,legacy)
  assert.equal(restored.now,game.now)
  assert.equal(restored.player.rice,3000)
  assert.equal(restored.player.money,20)
  assert.equal(restored.area.people.rice_merchant.name,'米屋老板')
  assert.equal(restored.guide.title,'前往清洲町')
  walk(restored,-.44,10.2)
  assert.equal(restored.context.action,'出城')
  tap(restored,'ok')
  assert.equal(land(restored,206),true)
  assert.equal(restored.player.rice,3000)
  assert.equal(JSON.parse(restored.save().world).people.hideyoshi.assignment.status,'active')
  delete w.people.nobunaga
  assert.throws(()=>experience(survey,{...legacy,world:JSON.stringify(w)}),/人物缺失/)
})

test('三月旧档接续五月评定、修业落第、两次传令、亲手整装与同局行军',()=>{
  let game=sellAndReport()
  const restore=()=>{game=experience(survey,JSON.parse(JSON.stringify(game.save())))}
  const go=(x,y)=>walk(game,x,y)
  const back=()=>{go(-.44,2.8);go(-7.3,2.8)}
  const court=()=>{go(-.44,2.8);go(-.44,31.35)}
  const use=action=>{
    assert.equal(game.context?.action,action,JSON.stringify([game.area.phase,game.guide,game.player.x,game.player.y]))
    game.act('ok',game.context.id)
  }
  const through=()=>{
    for(let i=0;i<12&&game.area.phase==='dispatch';i++)game.act('ok')
  }
  const wait=stage=>{
    for(let i=0;i<300&&game.area.council.dispatch.stage!==stage;i++){
      if(game.area.phase==='dispatch')through()
      else game.tick(.1)
    }
    assert.equal(game.area.council.dispatch.stage,stage)
  }
  back();use('歇息');game.act('ok');game.tick(.3);use('起身')
  use('歇息');game.act('ok');wait('wake')
  assert.equal(game.now,61*day)
  go(-5.7,2.8);use('交谈');through()
  court();use('入席');through()
  assert.equal(game.area.phase,'volunteer')
  assert.equal(game.area.council.previous.accounts.hideyoshi.received,1722)
  assert.equal(game.councilView.missions.length,8)
  assert.deepEqual(game.player.valuables,['石见银'])
  game.act('choose','talent')
  assert.equal(game.area.phase,'volunteer')
  assert.equal(game.player.assignment,null)
  game.act('back');through();game.act('choose','training');through()
  assert.equal(game.area.phase,'decree')
  restore();game.act('ok');through()
  assert.equal(game.area.people.sassa.publicFunds,3000)
  assert.equal(game.area.council.accounts.sassa.fundsIssued,3000)
  assert.equal(game.area.council.previous.assignments.sassa.status,'failed')
  go(-.44,2.8);go(1.1,2.8);use('修业');through()
  assert.equal(game.partner.id,'maeda_toshiie')
  game.tick(.5);use('中止修业');restore()
  assert.equal(game.partner,null)
  use('修业');through();wait('report')
  assert.equal(game.player.condition,80)
  assert.equal(game.player.skills.奋斗,true)
  assert.equal(game.player.assignment.progress.completed,false)
  court();use('复命');through()
  assert.equal(game.player.assignment.status,'failed')
  assert.equal(game.player.merit,28)
  assert.equal(game.player.money,20)
  back();use('回家');go(-5.7,2.8)
  assert.ok(!game.player.facts.includes('今川来攻'))
  use('交谈');through()
  assert.ok(!game.area.people.nene.facts.includes('今川来攻'))
  assert.ok(game.switchTo('nobunaga'))
  assert.ok(!game.guide)
  assert.equal(game.player.facts.includes('平安归来再谈婚事'),false)
  assert.ok(game.switchTo('hideyoshi'))
  go(-2.6,2.8);use('交谈');through()
  assert.equal(game.area.people.nene.relations.hideyoshi,'约定归来再议')
  court();use('入席');through()
  assert.ok(!game.player.facts.includes('奉命随军出阵'))
  assert.equal(JSON.parse(game.save().world).orders.length,0)
  back();use('回家');go(-5.7,2.8);use('交谈');through()
  go(-7.3,2.8);use('披甲');restore()
  assert.equal(game.player.equipment.clothes.torso,'a01_1936')
  {
    const gate=experience(survey,game.save())
    assert.ok(gate.switchTo('mori_shinsuke'))
    assert.equal(gate.context?.action,'随军出阵')
    gate.act('ok',gate.context.id)
    assert.equal(gate.area.phase,'travel',gate.area.council.dispatch.error)
    assert.equal(gate.itinerary().column.unit,'oda')
    assert.equal(gate.area.trip.actor,'mori_shinsuke')
    assert.equal(gate.player.facts.includes('平安归来再谈婚事'),false)
  }
  go(-.44,2.8);go(-.44,10.2);use('随军出阵')
  assert.equal(game.area.phase,'travel',game.area.council.dispatch.error)
  const started=game.now
  for(const input of [NaN,-1,Infinity,0])game.advanceColumn(input)
  assert.equal(game.now,started)
  game.advanceColumn(.5);restore()
  assert.ok(game.now>started)
  const trip=game.itinerary()
  assert.equal(trip.column.unit,'oda')
  assert.equal(trip.column.arrived,false)
  assert.equal(game.navigate({actor:game.player.id,elapsed:40,enter:81}),false)
  for(let i=0;i<35;i++)game.advanceColumn(1)
  restore()
  const world=JSON.parse(game.save().world)
  assert.equal(world.orders.filter(o=>o.unit==='oda').length,1)
  assert.equal(world.orders[0].issuer,'nobunaga')
  assert.equal(world.orders[0].state,'completed')
  assert.equal(world.units.oda.at,'atsuta')
  assert.equal(game.player.careerSite,'atsuta')
  assert.equal(game.place,'热田')
  assert.equal(game.briefing.stage,'halt')
  {
    const march=experience(survey,game.save()),order=march.area.trip.order
    const row=world.companies.oda.find(c=>c.members.includes('shibata'))
    assert.ok(row.members.includes('mori_shinsuke'))
    const foot=row.members.find(id=>id!==row.leader&&!march.area.people[id])
    assert.ok(foot)
    for(const id of ['shibata','mori_shinsuke',foot,'hideyoshi']){
      assert.equal(march.switchTo(id),true,id)
      assert.equal(march.area.trip.order,order)
      const loaded=experience(survey,march.save())
      assert.equal(loaded.player.id,id)
      if(id===foot){
        assert.equal(loaded.player.name,'三备足轻')
        const local=fieldControl({reset(){},contacts(){}})
        local.bind(loaded.player)
        assert.equal(local.state().arrows,0)
        local.bind({...loaded.player,arrows:3})
        assert.equal(local.state().arrows,3)
      }
      assert.equal(loaded.now,game.now)
      assert.equal(loaded.place,'热田')
      if(id!=='hideyoshi')assert.doesNotMatch(loaded.briefing.words,/宁宁|丸根/)
    }
    assert.equal(march.switchTo('yoshimoto'),false)
  }
  assert.equal(game.engage(),null)
  const at=game.now
  game.advanceColumn(1)
  assert.equal(game.now,at)
  assert.equal(game.player.facts.includes('丸根砦告急'),false)
  game.readDispatch();restore()
  assert.equal(game.briefing.index,1)
  game.readDispatch()
  for(let i=0;i<18&&!game.briefing;i++)game.advanceColumn(1)
  const mobilized=JSON.parse(game.save().world)
  assert.ok(mobilized.orders.some(o=>o.issuer==='yoshimoto'&&o.to==='pass'))
  assert.ok(mobilized.orders.some(o=>o.issuer==='ieyasu'&&o.to==='maru'))
  if(survey.hash!=='council-test'){
    assert.equal(game.area.council.dispatch.joined,true)
    assert.equal(game.area.council.dispatch.report.site,'丸根砦')
    assert.equal(mobilized.people.hideyoshi.knowledge.facts.owari_alarm,undefined)
  }
  for(const target of ['zen','naka','pass']){
    const old=game.now
    for(let i=0;i<5&&game.briefing;i++)assert.ok(game.readDispatch())
    assert.equal(game.now,old)
    if(target==='zen'&&survey.hash!=='council-test')assert.ok(game.player.facts.includes('丸根砦告急'))
    assert.equal(game.itinerary().column.target,target)
    game.advanceColumn(.6);restore()
    for(let i=0;i<25&&!game.briefing;i++)game.advanceColumn(1)
    assert.ok(game.briefing,game.place)
  }
  assert.equal(game.briefing.stage,'contact')
  {
    const crew=experience(survey,game.save())
    assert.ok(crew.switchTo('shibata'))
    crew.readDispatch()
    // Isolated contact checks. The live renderer must still confirm blade contact.
    function intercept(kind){
      const clone=experience(survey,crew.save())
      let clear=true
      const lane={standard:{x:0,z:-23},place:(x,z)=>({x,z}),slide:(x,z,u,v)=>({x:u,z:v}),
        steer:(a,x,z,u,v)=>({x:u,z:v}),clear:()=>clear}
      const battle=clone.engage(lane),f=battle.front
      const [self,friend,,foe]=f.actors
      assert.equal(friend.id,'mori_shinsuke')
      const block=kind==='block'
      Object.assign(self,{x:0,y:0,dir:0})
      Object.assign(friend,{x:0,y:-1.05,wait:1})
      Object.assign(foe,{x:0,y:1.05,dir:Math.PI,pursuit:friend.id,wind:block?0:.5,swing:block?.35:0})
      const file=f.army.sides[0].companies.find(c=>c.number===3),order=file.order
      if(kind==='interrupt'){
        const before=clone.save(),forged=JSON.parse(before.world)
        const post=forged.field.front.army.sides[0].companies.find(c=>c.number===3)
        Object.assign(post,{leader:self.id,changes:1})
        assert.throws(()=>experience(survey,{...before,world:JSON.stringify(forged)}),/指挥记录/)
      }
      file.order='hold'
      assert.doesNotMatch(battle.game.fieldStatus().task.title,/接应/)
      file.order=order
      const savedWind=foe.wind,savedSwing=foe.swing
      Object.assign(foe,{wind:0,swing:0,wait:1})
      assert.equal(battle.game.fieldStatus().opponent,undefined)
      Object.assign(foe,{wind:savedWind,swing:savedSwing,wait:0})
      assert.match(battle.game.fieldStatus(Math.PI/2).task.title,/身边 接应毛利新介/)
      self.y=2.5
      const seen=battle.game.fieldStatus(Math.PI/2)
      assert.match(seen.task.title,/身后.*毛利新介/)
      assert.match(battle.game.fieldStatus(-Math.PI/2).task.title,/前方.*毛利新介/)
      self.y=0
      clear=false
      assert.doesNotMatch(battle.game.fieldStatus().task.title,/毛利新介/)
      clear=kind!=='wall'
      if(kind==='self')foe.pursuit=self.id
      if(kind==='late'){foe.wind=0;foe.swing=.2}
      const hp=friend.hp
      battle.game.fight({x:0,y:0,guard:block},{
        contacts(_,hit){
          if(kind==='miss')return
          if(block)hit(foe,self,{damage:1})
          else hit(self,foe,{damage:1})
        }
      })
      assert.equal(friend.hp,hp)
      const aids=f.army.interventions??[]
      if(!['block','interrupt'].includes(kind)){
        assert.deepEqual(aids,[])
        return
      }
      assert.deepEqual(aids,[{tick:1,by:self.id,ally:friend.id,enemy:foe.id,kind}])
      const saved=clone.save(),tampered=JSON.parse(saved.world)
      tampered.field.front.army.interventions[0].ally=self.id
      assert.throws(()=>experience(survey,{...saved,world:JSON.stringify(tampered)}),/掩护记录/)
      const resumed=experience(survey,saved),live=resumed.engage(lane)
      assert.deepEqual(live.front.army.interventions,aids)
      assert.ok(live.game.fieldStatus().calls.some(c=>c.name==='毛利新介'&&c.words.includes('多谢')))
      for(let i=0;i<16;i++)live.game.fight({x:0,y:0},fixtureContact)
      if(!block){
        assert.ok(resumed.switchTo(friend.id))
        assert.ok(!live.game.fieldStatus().calls?.some(c=>c.words.includes('多谢')))
      }
      live.game.fight({leave:true},fixtureContact)
      const records=JSON.parse(resumed.save().world).skirmishes[live.skirmish.id].personal
      assert.deepEqual(records[self.id].interventions,aids)
      assert.equal(records[friend.id]?.interventions,undefined)
      const end=resumed.save(),recorded=JSON.parse(end.world)
      const settled=recorded.skirmishes[live.skirmish.id]
      // Column combat rotates the physical exclusion list after a round.
      settled.physical=[]
      const restored=experience(survey,{...end,world:JSON.stringify(recorded)})
      assert.deepEqual(JSON.parse(restored.save().world).skirmishes[settled.id].personal[self.id].interventions,aids)
      const bad=settled.personal[self.id]
      bad.interventions[0].ally=self.id
      assert.throws(()=>experience(survey,{...end,world:JSON.stringify(recorded)}),/掩护记录/)
    }
    for(const kind of ['self','late','miss','wall','block','interrupt'])intercept(kind)
    // Force only the casualty and spacing. Selection, formation goals,
    // authority, clocks, the second wound and roll-up all use the real game.
    function handoff(take){
      const clone=experience(survey,crew.save())
      const live=clone.engage(),f=live.front
      if(take)assert.ok(clone.switchTo('mori_shinsuke'))
      const step=(game,n)=>{for(let i=0;i<n;i++)game.fight({x:0,y:0},fixtureContact)}
      step(live.game,6)
      const file=f.army.sides[0].companies.find(c=>c.number===3)
      const captain=f.army.ranks.find(a=>a.pid===file.leader)
      assert.ok(captain.active&&!captain.detail)
      assert.equal(live.game.companyStatus(),null)
      assert.equal(live.game.issueCompany('hold'),false)
      const successor=f.actors.find(a=>a.id==='mori_shinsuke')
      const friend=f.actors.find(a=>a.id==='shibata')
      Object.assign(successor,{x:0,y:-10})
      Object.assign(friend,{x:7,y:-10})
      Object.assign(f.actors.find(a=>a.id==='maeda_toshiie'),{x:11,y:-10})
      captain.hp=0
      step(live.game,26)
      assert.equal(file.leader,successor.id)
      assert.equal(file.changes,1)
      assert.equal(file.order,'regroup')
      assert.ok(file.reforming)
      const flag=clone.save(),saved=JSON.parse(flag.world)
      const tamper=saved.field.front.army.sides[0].companies[2]
      tamper.leader=friend.id
      assert.throws(()=>experience(survey,{...flag,world:JSON.stringify(saved)}),/接旗/)
      tamper.leader=successor.id
      tamper.relays[0].tick=saved.field.front.army.tick+1
      assert.throws(()=>experience(survey,{...flag,world:JSON.stringify(saved)}),/接旗/)
      const resumed=experience(survey,flag),again=resumed.engage(),sim=again.game
      const line=again.front.army.sides[0].companies[2]
      assert.deepEqual(sim.fieldHouses,['oda','ima'])
      assert.equal(line.leader,successor.id)
      assert.deepEqual(line.relays,file.relays)
      assert.ok(!resumed.switchTo(take?friend.id:successor.id))
      if(!take){
        assert.equal(sim.companyStatus(),null)
        assert.equal(sim.issueCompany('hold'),false)
        assert.match(sim.fieldStatus().task.detail,/毛利新介接旗/)
        assert.ok(sim.fieldStatus().calls?.some(c=>c.name==='毛利新介'&&c.words.includes('旗')))
        assert.equal(again.front.actors[0].formation,undefined)
        const other=again.front.actors.find(a=>a.id==='maeda_toshiie')
        assert.equal(other.formation.order,'regroup')
        const x=other.x
        step(sim,15)
        assert.ok(other.x<x)
        again.front.actors.find(a=>a.id===successor.id).hp=0
        step(sim,30)
        assert.equal(line.changes,2)
        assert.equal(line.leader,'maeda_toshiie')
        assert.equal(sim.companyStatus(),null)
        return
      }
      assert.match(sim.fieldStatus().task.title,/接旗.*收拢/)
      assert.equal(sim.commandRoster(),null)
      assert.ok(sim.companyStatus().nearby)
      assert.equal(sim.issueCompany('hold',{},2),false)
      assert.ok(sim.previewCompany('move',{x:2,z:6}).length)
      assert.equal(line.manual,undefined)
      assert.ok(sim.issueCompany('hold'))
      assert.equal(line.reforming,undefined)
      assert.equal(line.manual.by,successor.id)
      const commandSave=resumed.save()
      const struck=experience(survey,commandSave),injured=struck.engage()
      injured.front.actors[0].hp=0
      const verdict=injured.game.fight({x:0,y:0},fixtureContact).result
      assert.equal(verdict.ledCompany,3)
      assert.doesNotMatch(verdict.lossText,/接掌|交旗/)
      assert.equal(verdict.relief.leader,'maeda_toshiie')
      const history=JSON.parse(struck.save().world).skirmishes[injured.skirmish.id]
      assert.equal(history.personal[successor.id].ledCompany,3)
      assert.equal(history.fieldCommands.oda.companies[2].leader,'maeda_toshiie')
      const fresh=experience(survey,commandSave),returned=fresh.engage()
      assert.equal(returned.game.companyStatus().manual.kind,'hold')
      const ally=returned.front.actors.find(a=>a.id===friend.id)
      const y=ally.y
      assert.ok(returned.game.issueCompany('withdraw'))
      assert.match(returned.game.fieldStatus().task.title,/接旗.*已令撤回/)
      step(returned.game,18)
      assert.equal(ally.formation.order,'withdraw')
      assert.match(returned.game.fieldStatus().task.detail,/柴田胜家距后阵\d+米/)
      assert.ok(ally.y<y)
      assert.equal(returned.front.actors[0].y,-10)
      assert.ok(returned.game.issueCompany('auto'))
      returned.front.army.sides[0].stance='撤退'
      step(returned.game,2)
      assert.equal(returned.game.companyStatus(),null)
      assert.equal(returned.game.issueCompany('charge',{x:0,z:1}),false)
      assert.match(returned.game.fieldStatus().task.title,/接旗.*全军撤退/)
      assert.match(returned.game.fieldStatus().task.detail,/停止发令/)
      const result=returned.game.fight({leave:true},fixtureContact).result
      assert.match(result.lossText,/接掌三备旗.*全军撤退/)
      const sk=JSON.parse(fresh.save().world).skirmishes[returned.skirmish.id]
      const settled=sk.fieldCommands.oda.companies[2]
      assert.equal(settled.leader,successor.id)
      assert.equal(settled.changes,1)
      assert.equal(settled.reforming,undefined)
      assert.equal(settled.relays,undefined)
      assert.equal(sk.wounded.filter(id=>id===captain.pid).length,1)
    }
    handoff(false)
    handoff(true)
    const session=crew.engage(),front=session.front
    assert.equal(front.actors[0].id,'shibata')
    assert.match(session.game.fieldStatus().identity,/柴田胜家/)
    assert.equal(session.game.companyStatus(),null)
    assert.doesNotMatch(session.game.fieldStatus().task.title,/队旗/)
    const mate=front.actors.find(a=>a.id==='mori_shinsuke')
    assert.ok(mate)
    assert.ok(!front.actors[3].pressLeader)
    const previous=front.actors[0]
    for(let tick=0;tick<5;tick++)session.game.fight({x:0,y:1,sprint:true},fixtureContact)
    assert.ok(previous.sprinting)
    const loc=[mate.x,mate.y,mate.hp]
    const time=crew.now
    assert.equal(crew.switchTo('nobunaga'),false)
    assert.ok(crew.switchTo(mate.id))
    assert.deepEqual([mate.x,mate.y,mate.hp],loc)
    assert.equal(crew.now,time)
    assert.equal(front.actors[0],mate)
    assert.ok(front.actors.find(a=>a.id==='shibata').formation)
    assert.equal(mate.formation,undefined)
    assert.equal(previous.sprinting,false)
    const spent=previous.stamina
    for(let tick=0;tick<16;tick++)session.game.fight({x:0,y:0},fixtureContact)
    assert.ok(previous.stamina>spent)
    assert.match(session.game.fieldStatus().identity,/毛利新介/)
    const reload=experience(survey,crew.save()),battle=reload.engage()
    assert.deepEqual(battle.front.drivers,['shibata','mori_shinsuke'])
    assert.ok(reload.switchTo('shibata'))
    battle.game.fight({x:0,y:0},fixtureContact)
    assert.ok(battle.game.fight({leave:true},fixtureContact).result)
    const sk=JSON.parse(reload.save().world).skirmishes[battle.skirmish.id]
    assert.deepEqual(sk.participated.sort(),['mori_shinsuke','shibata'])
    assert.deepEqual(Object.keys(sk.personal).sort(),sk.participated)
    assert.deepEqual(sk.personal.mori_shinsuke.downed,[])
    if(survey.hash!=='council-test'){
      for(let i=0;i<300&&reload.area.phase==='travel';i++){
        if(!reload.briefing)reload.advanceColumn(1)
        else{
          assert.doesNotMatch(reload.briefing.words,/木下大人|宁宁|殿下/)
          if(reload.briefing.roll){
            const own=reload.briefing.roll.rows.find(r=>r.own)
            assert.equal(own.member.hits,sk.personal.shibata.hits)
            assert.notEqual(own.leader,'shibata')
          }
          assert.ok(reload.readDispatch(),reload.area.council.dispatch.error)
        }
      }
      assert.equal(reload.area.phase,'free',reload.area.council.dispatch.stage)
      const home=experience(survey,reload.save())
      assert.equal(home.player.id,'shibata')
      assert.equal(home.player.careerSite,'kiy')
      const former=JSON.parse(home.save().world).people.hideyoshi
      assert.equal(home.switchTo('hideyoshi'),former.alive&&!former.wounded)
      assert.equal(home.area.people.hideyoshi.facts.includes('平安归来再谈婚事'),true)
      assert.equal(home.area.people.shibata.facts.includes('平安归来再谈婚事'),false)
    }
  }
  // An attacking commander uses the same five companies, not the
  // ambushed commander's deployment, alarm and four scattered files.
  {
    const raid=experience(survey,game.save())
    assert.equal(raid.switchTo('nobunaga'),true)
    assert.equal(raid.now,game.now)
    assert.equal(raid.itinerary().column.side,'oda')
    assert.equal(raid.briefing.speaker,'近侍')
    assert.match(raid.briefing.words,/殿下/)
    while(raid.briefing)raid.readDispatch()
    const session=raid.engage(),sim=session.game
    assert.equal(session.front.actors[0].id,'nobunaga')
    assert.equal(session.front.labels.defending,false)
    assert.equal(sim.fieldStatus().task.title,'突入敌军本阵')
    assert.equal(sim.commandRoster().length,5)
    assert.equal(sim.commandRoster().some(c=>c.scattered),false)
    for(let i=0;i<50;i++)sim.fight({x:0,y:1,sprint:true},fixtureContact)
    assert.equal(sim.commandRoster()[1].leader,'hideyoshi')
    assert.ok(sim.issueCompany('move',{x:0,z:-21},2))
    const saved=raid.save()
    const restored=experience(survey,saved),field=restored.engage()
    const {front,game:lord}=field
    assert.equal(lord.commandRoster()[1].incoming,'move')
    assert.deepEqual(lord.commandRoster()[1].goal,{x:0,z:-21})
    assert.equal(front.army.sides[0].companies[1].pending.issuer,'nobunaga')
    let fallBack
    for(let i=0;i<1100&&!front.result;i++){
      const a=front.actors[0],go=a.y<24
      lord.fight({x:go?-.3*a.x:0,y:go?1:0,sprint:go,guard:!go},fixtureContact)
      if(!fallBack&&front.army.calls?.some(e=>e.kind==='withdraw'&&e.recipient===0))fallBack=restored.save()
    }
    assert.ok(fallBack)
    assert.ok(front.result.escaped?.witness)
    assert.equal(front.result.escaped.leader,'yoshimoto')
    assert.deepEqual(front.result.fallen,[])
    // Same breach, same order, but intercept the fleeing commander.
    const intercept=experience(survey,fallBack),press=intercept.engage()
    const blade=press.front.actors[0]
    for(let i=0;i<550&&!press.front.result;i++){
      const enemy=press.front.actors.find(a=>a.side<0&&a.leader)
      const d=enemy?Math.hypot(enemy.x-blade.x,enemy.y-blade.y):Infinity
      if(enemy&&!enemy.hp)break
      press.game.fight({x:d>1.4?-.3*blade.x:0,y:d>1.4?1:0,lock:enemy?.id,
        skill:d<2.7&&blade.stamina>=38,attack:d<2.7&&blade.stamina<38},fixtureContact)
    }
    const death=press.front.army.loss
    assert.equal(death?.by,'nobunaga')
    assert.ok(death.witnesses.includes(blade.id))
    assert.equal(death.witnesses.includes('ieyasu'),false)
    assert.ok(press.front.army.ranks.find(a=>a.pid==='yoshimoto').struckAt<=death.tick)
    const intercepted=intercept.save()
    const wrongAttacker=JSON.parse(intercepted.world)
    wrongAttacker.field.front.army.loss.by='hideyoshi'
    assert.throws(()=>experience(survey,{...intercepted,world:JSON.stringify(wrongAttacker)}),/见证/)
    const regroup=experience(survey,intercepted),final=regroup.engage()
    assert.match(final.game.fieldStatus().task.detail,/等候查报/)
    const account=final.game.fight({leave:true},fixtureContact).result
    assert.deepEqual(account.downed,['yoshimoto'])
    assert.equal(account.escaped,undefined)
    let awardSheet
    for(let i=0;i<160&&regroup.area.council.dispatch.stage!=='station';i++){
      if(regroup.briefing?.roll)awardSheet=regroup.save()
      if(regroup.briefing)regroup.readDispatch()
      else regroup.advanceColumn(1)
    }
    const chief=experience(survey,awardSheet)
    const balance=chief.briefing.roll.balance
    assert.equal(balance,1722)
    assert.ok(chief.briefing.roll.canPay)
    const chiefFile=chief.briefing.roll.rows.find(r=>r.own)
    assert.equal(chiefFile.trophies,1)
    assert.equal(chiefFile.score,chiefFile.rounds+chiefFile.downs+4)
    assert.equal(JSON.parse(awardSheet.world).warChest.balance,1722)
    assert.equal(chief.proposeAward('nobunaga',5),false)
    assert.equal(chief.proposeAward('yoshimoto',5),false)
    assert.equal(chief.issueAwards(),false)
    for(const value of [-1,2.8,Infinity,balance+1,'4'])assert.equal(chief.proposeAward('hideyoshi',value),false)
    assert.ok(chief.proposeAward('hideyoshi',100))
    assert.ok(chief.proposeAward('hideyoshi',0))
    assert.equal(chief.briefing.roll.remaining,balance)
    assert.ok(chief.proposeAward('hideyoshi',45))
    const other=chief.briefing.roll.rows.find(r=>r.eligible&&r.leader!=='hideyoshi').leader
    assert.equal(chief.proposeAward(other,balance-44),false)
    assert.ok(chief.proposeAward(other,15))
    assert.equal(chief.readDispatch(),false)
    const draft=experience(survey,chief.save())
    assert.equal(draft.briefing.roll.remaining,balance-60)
    assert.equal(draft.area.people.hideyoshi.money,20)
    assert.ok(draft.issueAwards())
    assert.equal(draft.issueAwards(),false)
    assert.equal(draft.area.people.hideyoshi.money,65)
    const paidSave=draft.save()
    const paid=experience(survey,paidSave)
    assert.equal(paid.briefing.roll.balance,1662)
    assert.equal(paid.briefing.roll.settled,true)
    assert.equal(paid.proposeAward('hideyoshi',1),false)
    assert.equal(paid.issueAwards(),false)
    assert.ok(paid.readDispatch())
    assert.ok(paid.switchTo('hideyoshi'))
    while(!paid.briefing.roll)assert.ok(paid.readDispatch())
    assert.equal(paid.briefing.roll.balance,null)
    assert.equal(paid.briefing.roll.rows.find(r=>r.leader===other).paid,undefined)
    assert.equal(paid.briefing.roll.rows.find(r=>r.own).paid,45)
    assert.equal(paid.player.money,65)
    assert.equal(paid.player.merit,29)
    assert.ok(paid.readDispatch())
    assert.ok(paid.player.facts.includes('本役领赏45贯'))
    const receipt=JSON.parse(paid.save().world)
    assert.equal(receipt.people[other].money,15)
    assert.equal(receipt.people.hideyoshi.rewarded,1)
    assert.equal(receipt.council.previous.accounts.hideyoshi.received,1722)
    assert.equal(receipt.events.filter(e=>e.kind==='rewarded').length,2)
    receipt.warChest.balance++
    assert.throws(()=>experience(survey,{...paid.save(),world:JSON.stringify(receipt)}),/军费收支/)
    const legacy=JSON.parse(awardSheet.world)
    delete legacy.warChest
    assert.equal(experience(survey,{...awardSheet,world:JSON.stringify(legacy)}).briefing.roll.balance,balance)
    legacy.council.previous.accounts.hideyoshi.received=0
    assert.equal(experience(survey,{...awardSheet,world:JSON.stringify(legacy)}).briefing.roll.canPay,false)
    const verdict=JSON.parse(regroup.save().world)
    assert.equal(verdict.people.yoshimoto.alive,false)
    const fallen=verdict.events.filter(e=>e.kind==='fallen'&&e.actor==='yoshimoto')
    assert.equal(fallen.length,1)
    assert.equal(fallen[0].detail.by,'nobunaga')
    assert.deepEqual(fallen[0].witnesses,death.witnesses)
    assert.equal(verdict.people.nobunaga.deeds.filter(d=>d.kind==='defeated_commander').length,1)
    assert.equal(verdict.people.hideyoshi.deeds.some(d=>d.kind==='defeated_commander'),false)
    assert.ok(regroup.player.facts.some(line=>line.includes('亲手讨取')))
    const stopCheck=experience(survey,regroup.save())
    assert.equal(stopCheck.switchTo('yoshimoto'),false)
    // Stay with the commander after reading the roll. Only an actual
    // witnessed death can yield the blade, and only an order starts the march.
    assert.match(stopCheck.briefing.words,/宗三左文字/)
    assert.ok(stopCheck.readDispatch())
    const offered=experience(survey,stopCheck.save())
    assert.equal(offered.switchTo('hideyoshi'),false)
    assert.equal(offered.switchTo('ieyasu'),false)
    assert.ok(!offered.area.people.nobunaga.valuables?.includes('宗三左文字'))
    assert.ok(offered.readDispatch())
    const issue=experience(survey,offered.save())
    assert.deepEqual(issue.area.people.nobunaga.valuables,['宗三左文字'])
    assert.match(issue.briefing.choices[0].label,/返回清洲/)
    assert.equal(issue.readDispatch(1),false)
    assert.equal(issue.readDispatch(),false)
    assert.equal(issue.now,regroup.now)
    assert.ok(issue.readDispatch(0))
    issue.advanceColumn(1)
    const marching=issue.save(),column=JSON.parse(marching.world)
    assert.equal(column.units.oda.path.goal,'kiy')
    assert.equal(column.people.hideyoshi.careerSite,null)
    assert.equal(column.orders.find(o=>o.id===column.units.oda.order).issuer,'nobunaga')
    assert.equal(bookmarkFields(marching)[0],'织田信长')
    assert.deepEqual(bookmarkFields({...marching,location:undefined}).slice(0,2),['织田信长','随军行进'])
    const bad=structuredClone(marching)
    bad.town.trip.post.order=regroup.area.trip.order
    assert.throws(()=>experience(survey,bad),/接管人物/)
    const homeward=experience(survey,marching)
    for(let i=0;i<45&&homeward.itinerary();i++)homeward.advanceColumn(1)
    assert.equal(homeward.area.phase,'free')
    assert.equal(homeward.player.id,'nobunaga')
    assert.equal(homeward.player.rank,'大名')
    assert.equal(homeward.place,'清洲城门')
    assert.ok(homeward.now>issue.now)
    assert.equal(homeward.guide.target.name,'御殿')
    assert.deepEqual(bookmarkFields(homeward.save()).slice(0,2),['织田信长','清洲城门'])
    const arrived=experience(survey,homeward.save())
    function interactAsLord(a,subject){
      assert.equal(a.context?.subject,subject)
      a.act('ok',a.context.id)
    }
    const worldOf=a=>JSON.parse(a.save().world)
    const atGate=worldOf(homeward),dispatchMail=atGate.mail.find(m=>m.id===atGate.petition.mail)
    assert.equal(verdict.petition.state,'sent')
    assert.equal(dispatchMail.sent,verdict.aftermath.find(r=>r.skirmish===atGate.petition.battle).at)
    assert.equal(atGate.petition.host,'nobunaga')
    assert.equal(atGate.owners.narumi,'ima')
    assert.ok(atGate.now<atGate.petition.openAt)
    assert.equal(atGate.mail.filter(m=>m.to==='narumi'&&m.topic===dispatchMail.topic).length,1)
    assert.equal(homeward.area.people.narumi.outside,true)
    walk(homeward,-.44,31.35)
    assert.equal(homeward.place,'御殿')
    interactAsLord(homeward,'归蝶')
    assert.equal(homeward.partner.id,'kicho')
    assert.ok(!homeward.area.people.kicho.facts.includes('义元战死'))
    homeward.act('ok')
    assert.equal(homeward.area.text.role,'lord')
    assert.equal(homeward.area.text.words.includes('我亲手'),verdict.people.nobunaga.deeds.some(x=>x.kind==='defeated_commander'&&x.target==='yoshimoto'))
    const palace=experience(survey,homeward.save())
    palace.act('ok');palace.act('ok')
    assert.ok(palace.area.people.kicho.facts.includes('义元战死'))
    interactAsLord(palace,'御殿')
    palace.act('back')
    assert.equal(palace.context.action,'歇息')
    assert.equal(palace.context.target,null)
    interactAsLord(palace,'御殿')
    palace.act('ok')
    assert.equal(palace.switchTo('hideyoshi'),false)
    palace.tick(.05)
    const morning=experience(survey,palace.save())
    for(let i=0;i<100&&morning.area.council.dispatch.homecoming.step==='sleep';i++)morning.tick(.05)
    assert.equal(morning.now%day,0)
    // Both routes can finish while the army is still marching. An early
    // arrival cannot bypass either physical journey or a controlled lord.
    const visit=worldOf(morning)
    const news=visit.mail.find(m=>m.id===visit.petition.mail)
    assert.ok(news.arrived>=news.path.end&&visit.petition.arrival>news.arrived)
    assert.equal(visit.petition.granted,undefined)
    assert.equal(visit.petition.state,'waiting')
    assert.ok(visit.people.narumi.knowledge.messages[visit.petition.mail])
    assert.equal(visit.people.narumi.careerSite,'kiy')
    assert.equal(visit.owners.narumi,'ima')
    const corrupt=morning.save(),bogus=worldOf(morning)
    bogus.petition.envoy='hideyoshi'
    corrupt.world=JSON.stringify(bogus)
    assert.throws(()=>experience(survey,corrupt),/来使/)
    const lost=morning.save(),occupied=worldOf(morning)
    occupied.owners.narumi='oda'
    lost.world=JSON.stringify(occupied)
    const recalled=experience(survey,lost)
    recalled.tick(2)
    assert.equal(worldOf(recalled).petition.state,'returning')
    assert.ok(!recalled.guide.title.includes('禀报'))
    assert.ok(!worldOf(recalled).events.some(e=>e.kind==='cession'))
    assert.equal(morning.context,null)
    assert.doesNotMatch(morning.guide.title,/冈部/)
    // Exactly the same morning and actors. A controlled herald receives
    // the visitor in person, then reports. No automatic report while held.
    const watch=experience(survey,morning.save())
    assert.ok(watch.switchTo('mori_shinsuke'))
    watch.tick(95)
    assert.equal(worldOf(watch).petition.announced,undefined)
    assert.equal(worldOf(watch).petition.received,undefined)
    walk(watch,-.44,10.2)
    interactAsLord(watch,'来使')
    watch.act('ok')
    assert.match(watch.guide.title,/禀报/)
    walk(watch,-.44,31.35)
    interactAsLord(watch,'织田信长')
    watch.act('ok')
    const heldCourt=experience(survey,watch.save())
    assert.ok(heldCourt.switchTo('nobunaga'))
    heldCourt.tick(90)
    assert.equal(worldOf(heldCourt).owners.narumi,'ima')
    assert.match(heldCourt.guide.title,/冈部/)
    watch.tick(50)
    assert.equal(worldOf(watch).owners.narumi,'oda')
    assert.ok(!watch.player.facts.some(f=>f.includes('鸣海城归')))
    const unattended=experience(survey,morning.save())
    assert.ok(unattended.switchTo('hideyoshi'))
    unattended.tick(90)
    assert.equal(worldOf(unattended).owners.narumi,'oda')
    for(const kind of ['visitor_arrived','visitor_report','cession'])
      assert.equal(worldOf(unattended).events.filter(e=>e.kind===kind).length,1)
    assert.match(unattended.guide.title,/宁宁/)
    const key='cession:'+visit.petition.battle
    assert.equal(worldOf(unattended).people.hideyoshi.knowledge.facts[key],undefined)
    assert.equal(worldOf(unattended).people.nobunaga.knowledge.facts[key].claims.owner,'oda')
    assert.ok(!unattended.player.facts.some(f=>f.includes('冈部')||f.includes('鸣海城归')))
    const backToLord=experience(survey,unattended.save())
    assert.ok(backToLord.switchTo('nobunaga'))
    backToLord.tick(.05)
    assert.match(backToLord.guide.title,/鸣海/)
    assert.equal(worldOf(backToLord).events.filter(e=>e.kind==='cession').length,1)
    walk(unattended,-.44,8.5)
    interactAsLord(unattended,'宁宁')
    for(let i=0;i<4;i++)unattended.act('ok')
    walk(unattended,-.44,31.35)
    interactAsLord(unattended,'织田信长')
    assert.match(unattended.area.text.words,/鸣海城/)
    unattended.act('ok')
    assert.equal(worldOf(unattended).people.hideyoshi.knowledge.facts[key].source,'nobunaga')
    assert.match(unattended.guide.detail,/鸣海城/)
    walk(morning,-.44,11.5)
    interactAsLord(morning,'毛利新介')
    morning.act('ok')
    assert.match(morning.guide.title,/冈部/)
    assert.ok(morning.switchTo('hideyoshi'))
    assert.match(morning.guide.title,/宁宁/)
    assert.ok(!morning.player.facts.some(x=>x.includes('冈部')))
    assert.ok(morning.switchTo('nobunaga'))
    walk(morning,-.44,31.35)
    for(let i=0;i<90&&!morning.context;i++)morning.tick(.05)
    interactAsLord(morning,'冈部元信')
    for(let i=0;i<6;i++)morning.act('ok')
    assert.match(morning.area.text.words,/郑重埋葬/)
    assert.equal(worldOf(morning).owners.narumi,'ima')
    const recipient=experience(survey,morning.save())
    recipient.act('ok')
    assert.equal(recipient.guide.title,'鸣海城归织田家')
    const granted=worldOf(recipient)
    assert.equal(granted.owners.narumi,'oda')
    assert.equal(granted.petition.state,'returning')
    assert.ok(recipient.area.people.narumi.approach)
    for(let i=0;i<340;i++)recipient.tick(.05)
    assert.ok(recipient.area.people.narumi.outside)
    assert.equal(recipient.guide.title,'自由行动')
    assert.match(recipient.guide.detail,/鸣海城归织田家/)
    assert.equal(granted.events.filter(e=>e.kind==='cession').length,1)
    assert.ok(!recipient.area.people.hideyoshi.facts.some(x=>x.includes('鸣海城归')))
    const retired=experience(survey,recipient.save())
    retired.tick(granted.petition.path.end-granted.now+1)
    const leaving=worldOf(retired)
    assert.equal(leaving.petition.state,'closed')
    assert.equal(leaving.units.narumi.path.goal,'kutsu')
    assert.equal(leaving.orders.find(o=>o.id===leaving.petition.withdrawal).issuer,'narumi')
    assert.equal(leaving.events.filter(e=>e.kind==='cession').length,1)
    assert.equal(arrived.player.careerSite,'kiy')
    assert.deepEqual(arrived.player.valuables,['宗三左文字'])
    assert.equal(arrived.player.hp,verdict.people.nobunaga.hp)
    assert.ok(arrived.player.facts.includes('收下了宗三左文字'))
    assert.ok(arrived.switchTo('hideyoshi'))
    assert.equal(arrived.player.careerSite,'kiy')
    assert.equal(arrived.player.hp,verdict.people.hideyoshi.hp)
    assert.equal(bookmarkFields(arrived.save())[0],'木下藤吉郎')
    assert.ok(!arrived.player.facts.includes('收下了宗三左文字'))
    assert.match(arrived.guide.title,/宁宁/)
    const unattendedReturn=experience(survey,arrived.save())
    for(let i=0;i<400;i++)unattendedReturn.tick(.05)
    assert.ok(unattendedReturn.area.people.kicho.facts.includes('义元战死'))
    assert.equal(worldOf(unattendedReturn).events.filter(e=>e.kind==='homecoming').length,1)
    assert.ok(arrived.switchTo('nobunaga'))
    assert.deepEqual(arrived.player.valuables,['宗三左文字'])
    const stop=experience(survey,fallBack)
    const observed=stop.engage()
    assert.match(observed.game.fieldStatus().task.title,/^(截击退敌或收队|迎战)/)
    const standDown=observed.game.fight({leave:true},fixtureContact).result
    assert.equal(standDown.outcome,'收队')
    assert.equal(standDown.escaped,undefined)
    for(const path of [stop,restored]){
      for(let i=0;i<160&&path.area.council.dispatch.stage!=='station';i++){
        if(path.briefing)path.readDispatch()
        else path.advanceColumn(1)
      }
      assert.equal(path.area.council.dispatch.stage,'station')
      assert.equal(path.area.council.dispatch.after.escapeReported,path===restored)
      assert.equal(path.player.facts.some(line=>line.includes('后帐脱身')),path===restored)
      const w=JSON.parse(path.save().world)
      assert.ok(w.people.yoshimoto.alive)
      if(path.area.council.dispatch.after.won){
        assert.equal(path.briefing.gift,null)
        assert.match(path.briefing.choices[0].label,/返回清洲/)
        const safe=experience(survey,path.save())
        assert.ok(safe.readDispatch(0))
        assert.ok(!safe.area.people.nobunaga.valuables?.includes('宗三左文字'))
        for(let i=0;i<45&&safe.itinerary();i++)safe.advanceColumn(1)
        assert.ok(!worldOf(safe).petition)
        walk(safe,-.44,31.35)
        interactAsLord(safe,'归蝶')
        safe.act('ok')
        assert.doesNotMatch(safe.area.text.words,/打倒|杀死/)
        assert.equal(safe.area.text.words.includes('走脱'),path===restored)
        assert.equal(worldOf(safe).owners.narumi,'ima')
      }
      assert.equal(w.skirmishes[field.skirmish.id].breakaway.unit,'ima')
    }
    // A different front won its own fight. Neither a victory nor a
    // takeover tells the commander how the headquarters fared.
    const flank=experience(survey,restored.save())
    const earlier=flank.now
    assert.equal(flank.switchTo('ieyasu'),true)
    assert.equal(flank.now,earlier)
    assert.equal(flank.place,'丸根砦')
    assert.match(flank.briefing.words,/拿下/)
    assert.equal(flank.player.facts.length,0)
    const mailFor=g=>JSON.parse(g.save().world).mail.filter(m=>m.to==='ieyasu'&&m.topic==='camp:'+field.skirmish.id)
    const testimony=mailFor(regroup)
    assert.equal(testimony.length,2)
    assert.equal(testimony[0].claims.condition,undefined)
    assert.equal(testimony[1].claims.condition,'fallen')
    assert.equal(testimony[1].carrier,testimony[1].from)
    assert.ok(death.witnesses.includes(testimony[1].from))
    const sent=mailFor(flank)
    assert.equal(sent.length,2)
    assert.ok(sent.every(m=>m.status==='transit'&&m.path.end>earlier))
    assert.notEqual(sent[0].carrier,sent[1].carrier)
    assert.ok(sent[0].path.end<sent[1].path.end)
    const advanceToLine=g=>{
      for(let n=0;n<120&&!g.briefing;n++)g.advanceColumn(.5)
      assert.ok(g.briefing,JSON.stringify([g.area.council.dispatch.stage,g.itinerary().column]))
    }
    flank.readDispatch()
    assert.match(flank.briefing.words,/今川义元/)
    flank.readDispatch()
    assert.equal(flank.briefing,null)
    const savedWait=experience(survey,flank.save())
    advanceToLine(savedWait)
    assert.equal(savedWait.now,sent[0].path.end)
    assert.match(savedWait.briefing.words,/本阵已退/)
    assert.equal(savedWait.player.reports[0].condition,undefined)
    savedWait.readDispatch()
    assert.equal(savedWait.readDispatch(),false)
    const early=experience(survey,savedWait.save())
    assert.ok(early.readDispatch(early.briefing.choices.findIndex(c=>c.to==='odaka')))
    const underway=experience(survey,early.save())
    advanceToLine(underway)
    assert.equal(underway.place,'大高城')
    assert.equal(underway.player.reports.length,1)
    assert.equal(mailFor(underway)[1].arrived,undefined)
    assert.ok(savedWait.readDispatch(0))
    advanceToLine(savedWait)
    assert.equal(savedWait.now,sent[1].path.end)
    assert.match(savedWait.briefing.words,/尚在人世/)
    savedWait.readDispatch()
    assert.equal(savedWait.briefing.choices.some(c=>c.wait),false)
    const hold=experience(survey,savedWait.save())
    assert.ok(hold.readDispatch(hold.briefing.choices.findIndex(c=>c.hold)))
    assert.equal(hold.place,'丸根砦')
    assert.equal(hold.itinerary().column.moving,false)
    const continueAsRetainer=run=>{
      assert.ok(run.switchTo('hideyoshi'))
      while(run.briefing)assert.ok(run.readDispatch())
      for(let i=0;i<50&&run.now<sent[1].path.end+10;i++)run.advanceColumn(.12)
      return JSON.parse(run.save().world)
    }
    const afterLoss=regroup.save()
    const lossOrder=continueAsRetainer(regroup).orders.findLast(o=>o.unit==='matsu')
    assert.equal(lossOrder.issuer,'ieyasu')
    assert.equal(lossOrder.to,'oka')
    assert.ok(lossOrder.issuedAt>=testimony[1].path.end)
    const kept=continueAsRetainer(hold)
    assert.equal(kept.units.matsu.at,'maru')
    const autonomous=continueAsRetainer(experience(survey,restored.save()))
    const withdrawal=autonomous.orders.findLast(o=>o.unit==='matsu')
    assert.equal(withdrawal.issuer,'ieyasu')
    assert.equal(withdrawal.to,'odaka')
    assert.ok(withdrawal.issuedAt>=sent[1].path.end)
    assert.equal(autonomous.people.hideyoshi.knowledge.facts[sent[0].topic],undefined)
    assert.ok(savedWait.readDispatch(savedWait.briefing.choices.findIndex(c=>c.to==='oka')))
    advanceToLine(savedWait)
    if(survey.hash==='council-test'){
      // Straight-line fixture crosses the Washizu guard. Never teleport
      // past them to make the synthetic route match the terrain route.
      assert.equal(savedWait.place,'途中接战')
      assert.equal(savedWait.briefing.stage,'flankClash')
      const clash=experience(survey,savedWait.save())
      assert.ok(clash.itinerary().column.contact)
      clash.readDispatch()
      advanceToLine(clash)
      assert.equal(clash.briefing.stage,'flankResult')
      assert.equal(clash.itinerary().column.contact,null)
      assert.ok(!clash.itinerary().column.status.includes('undefined'))
    }else{
      assert.equal(savedWait.place,'冈崎城')
      savedWait.readDispatch()
      assert.equal(savedWait.briefing.stage,'gateHalt')
      assert.match(savedWait.briefing.words,/大树寺/)
      savedWait.readDispatch()
      advanceToLine(savedWait)
      assert.match(savedWait.briefing.words,/不能把城交/)
      assert.equal(JSON.parse(savedWait.save().world).owners.oka,'ima')
      savedWait.readDispatch()
      assert.equal(savedWait.switchTo('hideyoshi'),true)
      assert.equal(savedWait.player.facts.some(line=>line.includes('尚在人世')),false)
      assert.equal(JSON.parse(savedWait.save().world).units.matsu.at,'oka')
      assert.equal(savedWait.briefing.stage,'reportBattle')
      const claimant=experience(survey,afterLoss)
      assert.ok(claimant.switchTo('ieyasu'))
      claimant.readDispatch();claimant.readDispatch()
      advanceToLine(claimant)
      claimant.readDispatch();claimant.readDispatch(0)
      advanceToLine(claimant)
      assert.match(claimant.briefing.words,/阵亡/)
      claimant.readDispatch()
      claimant.readDispatch(claimant.briefing.choices.findIndex(c=>c.to==='oka'))
      advanceToLine(claimant)
      assert.equal(claimant.briefing.stage,'flankArrived')
      assert.equal(JSON.parse(claimant.save().world).owners.oka,'ima')
      // Hand the same arrival to the officer. His own information must
      // suffice, without asking the player to click through the report.
      const autonomousGate=chronicle(sunrise(survey).sc,survey,{mode:'career'},claimant.save().world)
      assert.ok(autonomousGate.act('接管','hideyoshi',true).ok)
      autonomousGate.advance(300)
      assert.equal(autonomousGate.inquiryFor('ieyasu')?.state,'scouting')
      assert.equal(autonomousGate.state().owners.oka,'ima')
      autonomousGate.advance(1200)
      assert.equal(autonomousGate.state().owners.oka,'matsudaira')
      assert.equal(autonomousGate.state().events.filter(e=>e.kind==='castle_received').length,1)
      assert.equal(autonomousGate.inquiryFor(),null)
      const count=claimant.itinerary().column.count
      claimant.readDispatch();claimant.readDispatch();claimant.advanceColumn(.5)
      assert.equal(claimant.itinerary().column.count,count-1)
      const scouting=claimant.save()
      const resumed=experience(survey,scouting)
      assert.equal(resumed.briefing,null)
      advanceToLine(resumed)
      assert.equal(resumed.now,JSON.parse(scouting.world).inquiries.matsu.due)
      assert.equal(resumed.itinerary().column.count,count)
      assert.match(resumed.briefing.words,/弃城/)
      resumed.readDispatch()
      const vacant=resumed.save()
      assert.equal(JSON.parse(vacant.world).owners.oka,null)
      const defer=experience(survey,vacant)
      assert.ok(defer.readDispatch(1))
      assert.equal(JSON.parse(defer.save().world).owners.oka,null)
      assert.equal(defer.itinerary().column.side,'ima')
      const held=chronicle(sunrise(survey).sc,survey,{mode:'career'},defer.save().world)
      assert.ok(held.act('接管','hideyoshi',true).ok)
      held.advance(1200)
      assert.equal(held.state().owners.oka,null)
      assert.equal(held.inquiryFor('ieyasu').state,'held')
      assert.ok(resumed.readDispatch(0))
      const accepted=experience(survey,resumed.save())
      assert.equal(accepted.player.rank,'大名')
      assert.equal(accepted.itinerary().column.side,'matsudaira')
      accepted.readDispatch()
      assert.ok(accepted.switchTo('hideyoshi'))
      while(!accepted.briefing.roll&&accepted.briefing.index+1<accepted.briefing.total)
        accepted.readDispatch()
      const roll=accepted.briefing.roll
      assert.equal(roll.rows.length,5)
      assert.equal(roll.rows.find(r=>r.own).leader,'hideyoshi')
      assert.deepEqual(roll.rows.find(r=>r.leader==='nobunaga').defeated,['今川义元'])
      assert.ok(roll.rows.every(r=>r.mustered===r.losses+r.fit))
      assert.equal(roll.rows.reduce((n,r)=>n+r.fit,0),accepted.area.council.dispatch.after.fit)
      assert.deepEqual(experience(survey,accepted.save()).briefing.roll,roll)
      const inherited=JSON.parse(accepted.save().world)
      assert.equal(inherited.owners.oka,'matsudaira')
      assert.equal(inherited.units.matsu.home,'oka')
      assert.equal(inherited.events.filter(e=>e.kind==='castle_received').length,1)
      assert.equal(accepted.player.facts.some(line=>line.includes('弃城')),false)
      const blocked=JSON.parse(scouting.world)
      blocked.units.odaka.at='oka'
      const occupied=experience(survey,{...scouting,world:JSON.stringify(blocked)})
      advanceToLine(occupied)
      assert.match(occupied.briefing.words,/另有兵马/)
      assert.equal(JSON.parse(occupied.save().world).owners.oka,'ima')
      const fake=JSON.parse(vacant.world)
      fake.inquiries.matsu.state='accepted'
      assert.throws(()=>experience(survey,{...vacant,world:JSON.stringify(fake)}),/接城/)
    }
    assert.equal(restored.switchTo('hideyoshi'),true)
    assert.equal(restored.player.facts.some(line=>line.includes('后帐脱身')),false)
    assert.equal(restored.briefing.stage,'reportBattle')
    while(restored.briefing)assert.ok(restored.readDispatch())
    assert.equal(restored.area.council.dispatch.stage,'returning')
  }
  // Clone the moment of contact. Neither the battlefield nor its reports
  // are duplicated when control moves across the line.
  {
    const ambush=experience(survey,game.save()),before=ambush.now
    assert.equal(ambush.switchTo('ieyasu'),false)
    assert.equal(ambush.switchTo('yoshimoto'),true)
    assert.equal(ambush.now,before)
    assert.equal(ambush.itinerary().column.side,'ima')
    assert.equal(ambush.player.facts.includes('丸根砦告急'),false)
    const wrong=ambush.save()
    wrong.town.trip.post.id='hideyoshi'
    assert.throws(()=>experience(survey,wrong),/接管人物/)
    const warning=ambush.briefing.words
    ambush.readDispatch()
    assert.equal(ambush.switchTo('hideyoshi'),true)
    assert.equal(ambush.switchTo('yoshimoto'),true)
    assert.ok(ambush.player.facts.includes(warning))
    while(ambush.briefing)ambush.readDispatch()
    const defense=ambush.engage()
    const {front,game:commander}=defense
    assert.deepEqual(commander.fieldHouses,['ima','oda'])
    assert.equal(front.actors[0].id,'yoshimoto')
    assert.equal(front.actors[0].y,23)
    assert.equal(ambush.switchTo('hideyoshi'),false)
    assert.equal(commander.commandRoster().length,5)
    assert.equal(commander.commandRoster().filter(r=>r.scattered).length,4)
    assert.equal(commander.issueCompany('hold',{},2),false)
    for(let i=0;i<300&&!commander.commandRoster().some(r=>r.ready);i++)commander.fight({x:0,y:0,guard:true},fixtureContact)
    const {number}=commander.commandRoster().find(r=>r.ready)
    const file=front.army.sides[0].companies[number-1]
    assert.equal(commander.issueCompany('hold',{},1),false)
    assert.equal(commander.issueCompany('hold',{},6),false)
    assert.equal(commander.issueCompany('follow',{},number),true)
    assert.ok(file.pending&&!file.manual)
    assert.equal(commander.issueCompany('withdraw',{},number),false)
    const pending=ambush.save(),forged=JSON.parse(pending.world)
    forged.field.front.army.sides[0].companies[number-1].pending.issuer='hideyoshi'
    assert.throws(()=>experience(survey,{...pending,world:JSON.stringify(forged)}),/口令/)
    const resumed=experience(survey,pending).engage()
    const relay=resumed.front.army.sides[0].companies[number-1]
    assert.deepEqual(relay.pending,file.pending)
    for(let i=0;i<240&&relay.pending;i++)resumed.game.fight({x:0,y:0,guard:true},fixtureContact)
    assert.equal(relay.manual.issuer,'yoshimoto')
    assert.equal(relay.order,'escort')
    const fallen=front.army.ranks.find(a=>a.pid===file.leader)
    fallen.hp=0
    for(let i=0;i<35;i++)commander.fight({x:0,y:0,guard:true},fixtureContact)
    assert.notEqual(file.leader,fallen.pid)
    assert.ok(!file.pending&&!file.manual)
    const flee=experience(survey,pending),escape=flee.engage()
    for(let i=0;i<200&&!escape.front.result;i++)escape.game.fight({x:0,y:1},fixtureContact)
    assert.equal(escape.front.result.outcome,'突围')
    for(let i=0;i<180&&flee.area.council.dispatch.stage!=='station';i++){
      if(flee.briefing)flee.readDispatch()
      else flee.advanceColumn(1)
    }
    assert.equal(flee.area.council.dispatch.stage,'station')
    assert.equal(flee.area.council.dispatch.after.won,false)
    const returned=experience(survey,flee.save()),now=returned.now
    assert.equal(returned.switchTo('hideyoshi'),true)
    assert.equal(returned.now,now)
    assert.equal(returned.itinerary().column.side,'oda')
    assert.equal(returned.briefing.stage,'reportBattle')
    assert.equal(returned.area.council.dispatch.after.won,true)
  }
  game.readDispatch()
  const session=game.engage()
  assert.ok(session)
  assert.equal(session.front.actors[0].id,'hideyoshi')
  assert.ok(!session.front.roster.includes('yoshimoto'))
  const roster=session.front.roster.slice()
  const start=game.save()
  const {companies}=JSON.parse(start.world)
  for(const unit of ['oda','ima']){
    const roll=companies[unit]
    assert.deepEqual(roll.map(c=>c.number),[1,2,3,4,5])
    assert.equal(new Set(roll.flatMap(c=>c.members)).size,unit==='oda'?160:210)
    for(const c of roll)assert.ok(c.members.includes(c.leader)&&c.arm)
  }
  assert.equal(companies.oda[1].leader,'hideyoshi')
  assert.equal(session.front.labels.identity,'木下藤吉郎　二备队长')
  assert.deepEqual(session.game.fieldStatus(),{
    identity:'木下藤吉郎　·　二备队长',offset:8,
    task:{kind:'军令',title:'击退前锋',detail:'军团长　织田信长'}
  })
  assert.equal(session.front.army.ranks.length,370)
  // Exercise a separate resume so the default escort path below stays intact.
  const copy=experience(survey,start),live=copy.engage()
  const company=live.game.companyStatus()
  assert.equal(company.number,2)
  assert.equal(company.leader,'hideyoshi')
  assert.equal(live.game.issueCompany('move',{x:Infinity,z:0}),false)
  assert.equal(live.game.issueCompany('withdraw',{number:1}),false)
  assert.equal(live.game.issueCompany('hold'),true)
  const resumed=experience(survey,copy.save()).engage()
  assert.deepEqual(resumed.game.fieldStatus().task,{
    kind:'军令',title:'击退前锋',detail:'军团长　织田信长\n二备已接令·坚守'
  })
  for(let i=0;i<65;i++)resumed.game.fight({x:0,y:0},fixtureContact)
  const second=resumed.front.army.sides[0].companies[1]
  assert.equal(second.order,'hold')
  assert.equal(second.manual.by,'hideyoshi')
  assert.equal(resumed.front.army.sides.flatMap(x=>x.companies).filter(x=>x.manual).length,1)
  assert.equal(resumed.front.actors[1].formation.order,'hold')
  assert.ok(resumed.front.actors[1].formation.assigned)
  const leader=resumed.front.actors[0],startY=leader.y
  for(const [kind,expected] of [['move','advance'],['follow','escort'],['charge','charge'],['withdraw','withdraw'],['auto','escort']]){
    assert.equal(resumed.game.issueCompany(kind,{x:0,z:8,width:4,angle:0}),true)
    for(let i=0;i<6;i++)resumed.game.fight({x:0,y:0},fixtureContact)
    assert.equal(leader.formation,undefined)
    assert.equal(second.order,expected)
    assert.equal(resumed.front.actors[1].formation.order,expected)
  }
  assert.equal(second.manual,undefined)
  assert.ok(Math.abs(leader.y-startY)<.1)
  second.leader=companies.oda[1].members[1]
  assert.equal(resumed.game.companyStatus(),null)
  assert.equal(resumed.game.issueCompany('hold'),false)
  assert.equal(resumed.game.fieldStatus().task.detail,'军团长　织田信长')

  {
    // Lose the captain between AI updates, then save before the next exchange.
    const injury=experience(survey,copy.save()),hurt=injury.engage()
    hurt.front.actors[0].hp=0
    const {result}=hurt.game.fight({x:0,y:0},fixtureContact)
    const injurySave=injury.save(),injuredWorld=JSON.parse(injurySave.world),battleId=hurt.skirmish.id
    const relay=injuredWorld.skirmishes[battleId].fieldCommands.oda.companies[1]
    assert.equal(result.outcome,'负伤')
    assert.equal(relay.manual,undefined)
    assert.equal(relay.changes,1)
    assert.ok(companies.oda[1].members.includes(relay.leader))
    assert.ok(injuredWorld.people[relay.leader].hp>0)
    assert.equal(result.relief.leader,relay.leader)
    assert.equal(result.relief.label,'二备')
    assert.deepEqual(injuredWorld.companies,companies)
    const recovering=experience(survey,injurySave)
    for(let i=0;i<100&&recovering.briefing?.stage!=='reportBattle';i++){
      if(recovering.briefing?.stage==='frontNews')recovering.readDispatch()
      recovering.advanceColumn(1)
    }
    assert.equal(recovering.briefing?.stage,'reportBattle')
    const end=recovering.save(),final=JSON.parse(end.world),battleEnd=final.skirmishes[battleId]
    const current=battleEnd.fieldCommands.oda.companies[1]
    const survivors=companies.oda[1].members.filter(pid=>final.people[pid].alive&&!final.people[pid].wounded&&!final.riders[pid])
    assert.equal(current.manual,undefined)
    assert.ok(survivors.length?survivors.includes(current.leader):current.leader===null)
    assert.equal(battleEnd.wounded.filter(pid=>pid==='hideyoshi').length,1)
    const received=end.town.council.dispatch.after
    assert.equal(received.company.fit,survivors.length)
    assert.equal(received.company.leader,current.leader)
    assert.equal(received.company.reliefWounded,battleEnd.wounded.includes(relay.leader))
    assert.doesNotMatch(result.relief.name,/兵 \d+/)
    assert.equal(end.town.council.dispatch.result.relief.leader,relay.leader)
    const oldCommand=JSON.parse(end.world)
    oldCommand.skirmishes[battleId].fieldCommands.oda.companies[1].manual={kind:'charge',by:'hideyoshi'}
    const again=experience(survey,{...end,world:JSON.stringify(oldCommand)})
    assert.deepEqual(JSON.parse(again.save().world).skirmishes[battleId].fieldCommands,battleEnd.fieldCommands)
    while(again.briefing.index+1<again.briefing.total)again.readDispatch()
    assert.equal(again.briefing.words.includes('先前接旗的也负伤了'),received.company.reliefWounded)
    assert.doesNotMatch(again.briefing.words,/兵 \d+/)
    assert.ok(again.briefing.words.includes('二备')&&again.briefing.words.includes(survivors.length+'人'))
  }
  for(const corrupt of [
    w=>w.companies.oda.push(w.companies.oda[1]),
    w=>w.companies.ima[0].leader='hideyoshi',
    w=>w.field.front.army.ranks[8].fallBackUntil=3,
    w=>w.field.front.army.ranks[8].readyAt=-1,
    w=>w.field.front.army.sides[0].companies[0].manual={kind:'charge',by:'hideyoshi',x:0,z:0},
    w=>w.field.front.army.ranks[8].body={defense:{guardAt:.5}},
    w=>w.field.front.army.behaviour[1].fire=-1,
    w=>w.field.front.army.sides[1].companies[0].leader='hideyoshi',
    w=>w.field.front.army.sides[0].companies[0].arm='invented',
    w=>w.field.front.army.sides[0].alarm={x:1,z:2,tick:1e8},
    w=>w.field.front.army.ranks[8].pid='hideyoshi'
  ]){
    const w=JSON.parse(start.world)
    corrupt(w)
    assert.throws(()=>experience(survey,{...start,world:JSON.stringify(w)}),/编成|备队/)
  }
  const advance=(f,n)=>{
    for(let i=0;i<n;i++)f.game.fight({x:0,y:0},fixtureContact)
  }
  advance(session,300)
  assert.ok(session.front.army.tick>100)
  const {sides,decisions,ranks}=session.front.army
  assert.ok(decisions.commands>2&&decisions.targets>0&&decisions.candidates>0)
  assert.equal(sides[0].companies[1].order,'escort')
  for(const [team,side] of sides.entries()){
    assert.equal(side.companies.length,5)
    for(const g of side.companies){
      assert.ok(companies[side.unit][g.number-1].members.includes(g.leader))
      assert.notEqual(g.order,'form')
    }
    assert.ok(ranks.some(a=>a.team===team&&!a.detail&&a.active&&(a.mark!=null||a.aim!=null)))
  }
  const checkpoint=game.save()
  const older=JSON.parse(checkpoint.world)
  delete older.field.front.army.behaviour
  delete older.field.front.army.sides
  delete older.field.front.army.decisions
  const upgraded=experience(survey,{...checkpoint,world:JSON.stringify(older)}).engage()
  assert.deepEqual(upgraded.front.army.ranks,ranks)
  assert.deepEqual(upgraded.front.army.shots,session.front.army.shots)
  // The saved frame can be inside hit stop. Do not advance orders there.
  const before=upgraded.front.army.tick
  if(upgraded.front.stop>0)advance(upgraded,upgraded.front.stop)
  assert.equal(upgraded.front.army.tick,before)
  for(let n=0;n<20&&upgraded.front.army.tick===before;n++)advance(upgraded,1)
  assert.equal(upgraded.front.army.tick,before+1)
  assert.equal(upgraded.front.army.decisions.commands,2)
  const resume=experience(survey,checkpoint).engage()
  assert.deepEqual(resume.front.army,session.front.army)
  advance(resume,180);advance(session,180)
  assert.deepEqual(resume.front.army,session.front.army)
  assert.ok(session.front.army.contacts>0)
  for(const actions of session.front.army.behaviour){
    assert.ok(actions.fire>0&&actions.strike>0)
    assert.ok(actions.support||actions.flank)
  }
  const returned=session.game.fight({leave:true},fixtureContact)
  const battle=JSON.parse(game.save().world)
  const handled=battle.skirmishes[session.skirmish.id].physical
  assert.ok(handled.length>6)
  for(const side of sides)assert.deepEqual(battle.skirmishes[session.skirmish.id].fieldCommands[side.unit],side)
  assert.deepEqual(battle.companies,companies)
  assert.deepEqual(new Set(handled),new Set(returned.result.bodies))
  assert.equal(new Set(handled).size,handled.length)
  for(const a of session.front.army.ranks)if(a.active){
    assert.equal(battle.people[a.pid].hp,a.hp)
    assert.equal(!!battle.people[a.pid].wounded,!a.hp)
  }
  game=experience(survey,start)
  restore()
  const replay=game.engage()
  assert.deepEqual(replay.front.roster,roster)
  const result=replay.game.fight({leave:true},fixtureContact)
  assert.equal(result.result.outcome,'收队')
  restore()
  assert.equal(game.engage(),null)
  const settled=JSON.parse(game.save().world)
  assert.equal(settled.field,null)
  assert.deepEqual(settled.skirmishes[session.skirmish.id].physical,roster)
  assert.equal(game.player.money,20)
  assert.equal(game.player.merit,28)

  // Prior saves at regroup predate the explicit battle reference.
  delete game.area.council.dispatch.battle
  restore()
  assert.equal(game.itinerary().column.waiting,true)
  for(let i=0;i<100&&!game.briefing;i++)game.advanceColumn(1)
  assert.equal(game.briefing?.stage,'frontNews')
  const note=game.area.council.dispatch.frontNews
  const pending=JSON.parse(game.save().world)
  const msg=pending.mail.find(m=>m.id===note.mail)
  assert.equal(msg.status,'delivered')
  assert.equal(msg.to,game.player.id)
  assert.ok(msg.arrived>=msg.sent)
  assert.equal(pending.skirmishes[session.skirmish.id].status,'active')
  assert.equal(pending.people[msg.to].knowledge.facts[msg.topic].mail,msg.id)
  const text=game.briefing.words
  restore()
  assert.equal(game.briefing.words,text)
  assert.ok(game.readDispatch())
  for(let i=0;i<100&&!game.briefing;i++)game.advanceColumn(1)
  assert.equal(game.briefing?.stage,'reportBattle')
  assert.equal(JSON.parse(game.save().world).mail.filter(m=>m.topic===msg.topic&&m.to===msg.to).length,1)
  const after=game.area.council.dispatch.after
  const report=JSON.parse(game.save().world).aftermath.find(r=>r.id===after.id)
  const fought=JSON.parse(game.save().world).skirmishes[after.skirmish]
  for(const side of Object.values(fought.fieldCommands)){
    assert.equal(side.round,fought.round-1)
    assert.equal(side.companies.length,5)
    assert.equal(side.companies.reduce((n,c)=>n+c.deployed,0),fought.ranks[side.unit].length)
    assert.ok(fought.ranks[side.unit].length<=fought.width)
  }
  assert.equal(new Set(fought.wounded).size,fought.wounded.length)
  assert.equal(report.skirmish,session.skirmish.id)
  assert.equal(after.won,report.winner==='oda')
  assert.deepEqual(after.fallen,[])
  const time=game.now,merit=game.player.merit
  assert.equal(merit,28+Number(!!after.credit))
  game.advanceColumn(1)
  assert.equal(game.now,time)
  game.readDispatch()
  restore()
  assert.equal(game.briefing.index,1)
  assert.ok(game.readDispatch())
  assert.equal(game.itinerary().column.target,'kiy')
  assert.equal(game.itinerary().column.arrived,false)
  game.advanceColumn(.5)
  restore()
  for(let i=0;i<25&&game.itinerary();i++)game.advanceColumn(1)
  assert.equal(game.itinerary(),null)
  assert.equal(game.area.phase,'free')
  assert.equal(game.player.careerSite,'kiy')
  assert.equal(game.guide.title,'向宁宁报平安')
  assert.equal(game.context,null)
  walk(game,game.guide.target.x,game.guide.target.y+1)
  tap(game,'ok',game.context.id)
  assert.equal(game.area.text.role,'neighbor')
  for(let i=0;i<5&&game.area.phase==='dispatch';i++)play(game,'ok')
  restore()
  assert.equal(game.player.relations.nene,after.won?'已订婚':'约定归来再议')
  assert.equal(game.guide.title,'自由行动')
  assert.equal(game.player.merit,merit)
  assert.equal(JSON.parse(game.save().world).units.oda.at,'kiy')

  // Controlled fixture for line of sight and named losses. No claim that
  // this simulation walked the approach or struck with a rendered sword.
  let open=false
  const terrain={standard:{x:0,z:-23},place:(x,z)=>({x,z}),slide:(x,z,u,v)=>({x:u,z:v}),
    steer:(a,x,z,u,v)=>({x:u,z:v}),clear:()=>open}
  game=experience(survey,JSON.parse(JSON.stringify(start)))
  const raid=game.engage(terrain)
  const chief=raid.front.army.ranks.find(a=>a.pid==='yoshimoto')
  Object.assign(raid.front.actors[0],{x:chief.x,y:-chief.z-2})
  advance(raid,12)
  assert.ok(!raid.front.roster.includes(chief.pid))
  assert.equal(raid.game.fieldStatus().opponent,undefined)
  assert.equal(raid.game.fieldStatus().calls,undefined)
  open=true
  advance(raid,12)
  assert.equal(raid.front.roster.filter(id=>id===chief.pid).length,1)
  if(!raid.game.fieldStatus().calls)assert.equal(raid.game.fieldStatus().task.title,'迎战敌将')
  assert.equal(raid.game.fieldStatus().opponent,'yoshimoto')
  for(let i=0;i<24&&!raid.game.fieldStatus().calls;i++)advance(raid,1)
  const cry=raid.game.fieldStatus().calls[0]
  assert.equal(cry.speaker,chief.id)
  assert.equal(cry?.name,'今川义元')
  assert.match(cry.words,/今川义元/)
  assert.equal(raid.game.fieldStatus().task.title,'迎战今川义元')
  const calls=structuredClone(raid.front.army.calls)
  const wrong=game.save(),tampered=JSON.parse(wrong.world)
  tampered.field.front.army.heard.listener=chief.id
  assert.throws(()=>experience(survey,{...wrong,world:JSON.stringify(tampered)}),/听者/)
  const encounter=tampered.field.front.army
  encounter.heard.listener=0
  encounter.heard.others=[encounter.heard.index]
  assert.throws(()=>experience(survey,{...wrong,world:JSON.stringify(tampered)}),/听者/)
  delete encounter.heard.others
  encounter.calls[encounter.heard.index].recipient=chief.id
  assert.throws(()=>experience(survey,{...wrong,world:JSON.stringify(tampered)}),/听者/)
  delete encounter.calls[encounter.heard.index].recipient
  delete encounter.heard
  const unaware=experience(survey,{...wrong,world:JSON.stringify(tampered)}).engage(terrain)
  assert.equal(unaware.game.fieldStatus().task.title,'迎战敌将')
  restore()
  const duel=game.engage(terrain)
  const rival=duel.front.actors.find(a=>a.id===chief.pid)
  assert.ok(rival.leader)
  assert.deepEqual(duel.front.army.calls,calls)
  assert.deepEqual(duel.game.fieldStatus().calls,[cry])
  assert.equal(duel.game.fieldStatus().opponent,chief.pid)
  // Same withdrawal, with a witnessed finisher. The AI must settle from
  // this branch alone, before the player opens any after-action screen.
  {
    const credited=experience(survey,game.save())
    const alternate=credited.engage(terrain)
    const victim=alternate.front.actors.find(a=>a.id===chief.pid)
    victim.hp=0
    victim.downedBy=credited.player.id
    advance(alternate,64)
    assert.deepEqual(alternate.game.fight({leave:true},fixtureContact).result.downed,[chief.pid])
    const save=credited.save(),world=JSON.parse(save.world)
    world.skirmishes[raid.skirmish.id].stances.ima='撤退'
    const service=world.skirmishes[raid.skirmish.id].service.oda[2]
    const expected=4+service.downs
    const award=experience(survey,{...save,world:JSON.stringify(world)})
    award.advanceColumn(1)
    const closed=JSON.parse(award.save().world)
    assert.equal(closed.warChest.paid[raid.skirmish.id].hideyoshi,expected)
    assert.equal(award.player.money,20+expected)
    assert.equal(closed.people.hideyoshi.rewarded,1)
    assert.equal(closed.events.filter(e=>e.kind==='rewarded'&&e.actor==='nobunaga'&&
      e.target==='hideyoshi'&&e.detail.automatic).length,1)
    const reopened=experience(survey,award.save())
    while(!reopened.briefing.roll)assert.ok(reopened.readDispatch())
    const row=reopened.briefing.roll.rows.find(r=>r.own)
    assert.equal(row.trophies,1)
    assert.equal(row.score,expected)
    assert.equal(row.paid,expected)
    assert.equal(reopened.briefing.roll.balance,null)
    assert.equal(reopened.player.money,20+expected)
    assert.ok(reopened.readDispatch())
    assert.ok(reopened.player.facts.includes('本役领赏'+expected+'贯'))
    assert.equal(JSON.parse(reopened.save().world).people.hideyoshi.rewarded,1)
  }
  rival.hp=0
  assert.equal(duel.game.fieldStatus().opponent,undefined)
  advance(duel,64)
  assert.equal(duel.game.fieldStatus().task.title,'暂停后可收队')
  assert.ok(duel.game.fieldStatus().task.regroup)
  const warning=duel.game.fieldStatus().calls
  assert.ok(warning?.length)
  assert.ok(warning.every(c=>c.speaker!==chief.id))
  assert.match(warning[0].words,/大将倒下/)
  const shaken=duel.front.army.sides[1].morale
  assert.ok(shaken<=70)
  const injured=game.save()
  const loaded=experience(survey,injured).engage(terrain)
  assert.deepEqual(loaded.game.fieldStatus().calls,warning)
  assert.equal(loaded.front.army.sides[1].morale,shaken)
  const bad=JSON.parse(injured.world)
  bad.field.front.army.calls.find(c=>c.kind==='loss').commander=0
  assert.throws(()=>experience(survey,{...injured,world:JSON.stringify(bad)}),/喊话/)
  const outcome=duel.game.fight({leave:true},fixtureContact).result
  assert.deepEqual(outcome.fallen,[chief.pid])
  assert.deepEqual(outcome.downed,[])
  assert.doesNotMatch(outcome.lossText,/你击倒/)
  const savedRaid=game.save(),snapshot=JSON.parse(savedRaid.world)
  assert.equal(snapshot.people.yoshimoto.alive,false)
  assert.equal(snapshot.skirmishes[raid.skirmish.id].morale.ima,shaken)
  assert.equal(snapshot.skirmishes[raid.skirmish.id].status,'active')
  // The encounter stays live. Let both forces fight on with their actual orders.
  game=experience(survey,savedRaid)
  for(let i=0;i<100&&!game.briefing;i++)game.advanceColumn(1)
  assert.equal(game.briefing?.stage,'frontNews')
  assert.equal(game.area.council.dispatch.frontNews.ours,false)
  game.readDispatch()
  for(let i=0;i<100&&!game.briefing;i++)game.advanceColumn(1)
  assert.equal(game.briefing?.stage,'reportBattle')
  const victory=game.area.council.dispatch.after
  assert.equal(victory.won,true)
  assert.ok(victory.rounds>1)
  // The synthetic grid and the career terrain have different timings.
  // Verify the roll, never assume that the captain survived the later exchanges.
  const endRaid=JSON.parse(game.save().world)
  const ledger=endRaid.aftermath.find(entry=>entry.id===victory.id)
  const hurt=ledger.wounded.includes(game.player.id)
  assert.equal(victory.wounded,hurt)
  assert.equal(victory.credit,hurt?null:ledger.id+':'+game.player.id)
  assert.equal(game.player.merit,hurt?28:29)
  assert.equal(endRaid.people[game.player.id].deeds.filter(d=>d.record===ledger.id).length,hurt?0:1)
  const records=endRaid.events.filter(e=>e.kind==='rewarded'&&e.detail.skirmish===victory.skirmish)
  assert.ok(records.every(e=>e.actor==='nobunaga'&&e.target!==e.actor&&e.detail.automatic))
  assert.equal(endRaid.warChest.balance+records.reduce((sum,e)=>sum+e.detail.amount,0),1722)
  assert.equal(new Set(records.map(e=>e.target)).size,records.length)
  if(hurt||endRaid.people.nobunaga.wounded)assert.ok(!records.some(e=>e.target===game.player.id))

  // Separate fixture for an immediate enemy withdrawal and a surviving
  // captain. Reload on the award line to check that credit is not duplicated.
  snapshot.skirmishes[raid.skirmish.id].stances.ima='撤退'
  game=experience(survey,{...savedRaid,world:JSON.stringify(snapshot)})
  game.advanceColumn(1)
  assert.equal(game.area.council.dispatch.after.won,true)
  game.readDispatch()
  assert.match(game.briefing.words,/今川义元/)
  game.readDispatch()
  restore()
  assert.equal(game.briefing.roll.rows.length,5)
  assert.equal(game.briefing.roll.rows.find(r=>r.own).merit,1)
  assert.ok(game.briefing.roll.rows.every(r=>!r.defeated.length))
  const auto=game.briefing.roll,own=auto.rows.find(r=>r.own)
  assert.equal(auto.canPay,false)
  assert.equal(auto.balance,null)
  assert.ok(auto.rows.every(r=>r.own||r.paid===undefined))
  assert.equal(game.issueAwards(),false)
  assert.equal(game.proposeAward('hideyoshi',1),false)
  assert.equal(own.score,own.rounds+own.downs)
  const savedReceipt=game.save(),actual=JSON.parse(savedReceipt.world)
  const awards=actual.events.filter(e=>e.kind==='rewarded'&&e.detail.automatic)
  if(!actual.people.nobunaga.wounded&&own.score>0){
    assert.equal(own.paid,own.score)
    assert.equal(awards.filter(e=>e.target==='hideyoshi').length,1)
    assert.equal(game.player.money,20+own.paid)
  }
  for(let i=0;i<3;i++)assert.deepEqual(game.briefing.roll,auto)
  restore()
  assert.deepEqual(game.briefing.roll,auto)
  assert.deepEqual(JSON.parse(game.save().world).warChest,actual.warChest)
  assert.ok(game.readDispatch())
  for(let i=0;i<25&&game.itinerary();i++)game.advanceColumn(1)
  assert.equal(game.player.merit,29)
  assert.equal(game.player.careerSite,'kiy')
  assert.equal(game.player.relations.nene,'约定归来再议')
  walk(game,game.guide.target.x,game.guide.target.y+1)
  use('交谈');through();restore()
  assert.equal(game.player.relations.nene,'已订婚')
  assert.equal(game.player.merit,29)
  assert.equal(game.guide.title,'自由行动')
})

test('生涯空闲快进保留机会窗口的开启、关闭与暂停语义',async()=>{
  const {chronicle}=await import('../src/web/sim/chronicle/runtime.mjs')
  const spec=sunrise(survey).sc
  spec.opportunities[0].window=[7,17]
  const slow=chronicle({...spec,quietCalendar:false},survey,{control:'hideyoshi',mode:'career'})
  const fast=chronicle(spec,survey,{control:'hideyoshi',mode:'career'})
  for(const pause of [true,false]){
    for(const g of [slow,fast]){
      g.pause('dialogue',pause)
      g.advance(30)
    }
    assert.deepEqual(fast.state(),slow.state())
  }
  const opportunity=fast.state().opportunities['spring-council']
  assert.equal(opportunity.openedAt,7)
  assert.equal(opportunity.closedAt,18)
})

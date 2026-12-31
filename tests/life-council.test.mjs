import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document={documentElement:{dataset:{dwelling:'ferryman'}}}
const {experience}=await import('../src/web/life/experience.mjs')
delete globalThis.document
const {sunrise}=await import('../src/web/life/sunrise.mjs')
import survey from './world-grid.cjs'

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
  assert.ok(game.guide.title.startsWith('卖出兵粮'))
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

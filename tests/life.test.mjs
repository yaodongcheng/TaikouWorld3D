import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document={documentElement:{dataset:{dwelling:'ferryman'}}}
const {experience}=await import('../src/web/life/experience.mjs')
delete globalThis.document
import {sunrise} from '../src/web/life/sunrise.mjs'
import survey from './world-grid.cjs'

function settle(game){
  for(let i=0;i<600;i++){
    if(game.area.phase!=='sleep'&&!Object.values(game.area.people).some(p=>p.approach))return
    game.tick(.05)
  }
  assert.fail('未抵达 '+game.area.phase+JSON.stringify(Object.values(game.area.people).filter(p=>p.approach)))
}
function play(game,...buttons){
  for(const b of buttons){game.act(b);settle(game)}
}
function walk(game,x,y){
  for(let i=0;i<400;i++){
    const dx=x-game.player.x,dy=y-game.player.y,d=Math.hypot(dx,dy)
    if(d<.13)return
    game.tick(.05,dx/d,dy/d)
  }
  assert.fail('步行受阻 '+JSON.stringify(game.snapshot()))
}
function summon(game){
  settle(game)
  assert.equal(game.area.phase,'free')
  assert.equal(game.context.action,'交谈')
  assert.equal(game.context.subject,'忍者')
  game.act('ok','stale')
  assert.equal(game.area.phase,'free')
  game.act('ok',game.context.id)
  assert.equal(game.context,null)
  assert.equal(game.partner.name,'忍者')
  const t=game.now
  game.tick(1)
  assert.equal(game.now,t)
  assert.equal(game.switchTo('nobunaga'),false)
  play(game,'ok','ok')
  assert.equal(game.guide.role,'lord')
  const {x,y}=game.player
  play(game,'places','ok')
  for(let i=0;i<180;i++)game.tick(.05)
  assert.deepEqual([game.player.x,game.player.y],[x,y])
  assert.equal(game.area.phase,'free')
  assert.ok(game.now>t)
}
function audience(game){
  summon(game)
  walk(game,-.44,31.35)
  assert.equal(game.place,'御殿')
  assert.equal(game.player.rank,'足轻组头')
  play(game,'ok','ok','ok','ok')
  assert.equal(game.area.phase,'free')
  assert.equal(game.place,'御殿')
  assert.equal(game.guide.role,'friend')
  walk(game,-.44,9.52)
  play(game,'ok')
  assert.equal(game.partner.name,'前田利家')
}
function first(game,answers=[0,1]){
  audience(game)
  for(const role of ['friend','elder','friend','neighbor']){
    if(role==='elder')walk(game,-.44,10.57)
    if(role==='neighbor')walk(game,-.44,6.8)
    if(game.area.phase==='free'){
      assert.equal(game.guide.role,role)
      assert.ok(game.context)
      play(game,'ok')
    }
    for(let i=0;i<22&&game.area.phase==='dialogue';i++){
      if(game.area.text.choices.length&&answers.shift())game.act('down')
      play(game,'ok')
    }
    assert.equal(game.area.phase,'free')
  }
  assert.equal(game.place,'清洲町')
  assert.equal(game.player.relations.sassa,'对手')
  assert.equal(game.player.rank,'足轻组头')
  assert.equal(game.area.log.filter(x=>x.event==='第一次自由行动').length,1)
}
test('开局传召、问答、请教、退出、回家拒绝讲解、在宅醒来',()=>{
  const game=experience(survey)
  first(game)
  assert.deepEqual(game.area.answers,{评定问答:'不知道',余暇问答:'知道'})
  walk(game,-.44,31.35)
  play(game,'ok','ok')
  assert.ok(game.player.facts.includes('主君方针是守备尾张'))
  play(game,'ok')
  assert.equal(game.area.text.choices[game.area.focus],'请教战略')
  play(game,'back')
  assert.equal(game.place,'御殿')
  walk(game,-.44,2.8)
  walk(game,-7.25,2.8)
  play(game,'ok','down','ok','ok','ok')
  assert.equal(game.area.phase,'rest')
  play(game,'ok','ok','ok')
  assert.equal(game.now,86400)
  assert.equal(game.place,'自宅')
  const resumed=experience(survey,game.save())
  assert.deepEqual(resumed.snapshot(),game.snapshot())
  assert.equal(resumed.save().world,game.save().world)
})
test('切人只转移控制，原角色恢复行动，切回保留心声和关系',()=>{
  const game=experience(survey)
  first(game,[1,0])
  assert.deepEqual(game.area.answers,{评定问答:'知道',余暇问答:'不知道'})
  const then=game.snapshot()
  assert.equal(game.switchTo('nene'),false)
  const people=structuredClone(game.area.people)
  for(const id of ['nobunaga','maeda_toshiie','mori_shinsuke']){
    assert.ok(game.switchTo(id))
    assert.equal(game.now,then.time)
    assert.equal(game.snapshot().person.facts.includes('想向宁宁提亲'),false)
    if(id==='nobunaga')assert.ok(game.player.facts.some(f=>f.includes('已任命')))
    assert.deepEqual(game.player,people[id])
    assert.ok(id==='nobunaga'?game.place==='御殿':['清洲城门','清洲城内'].includes(game.place))
  }
  for(let i=0;i<40;i++)game.tick(.05)
  assert.ok(game.switchTo('hideyoshi'))
  assert.notEqual(game.player.y,then.person.y)
  assert.deepEqual(game.player.facts,then.person.facts)
  assert.equal(game.snapshot().epoch,4)
  assert.ok(game.now>then.time)
})
test('对白中存读保留焦点、时间和未提交选择',()=>{
  const game=experience(survey)
  audience(game)
  play(game,'ok','ok','ok','down')
  const restored=experience(survey,game.save())
  assert.equal(restored.area.focus,1)
  assert.deepEqual(restored.area.answers,{})
  play(restored,'ok')
  assert.equal(restored.area.answers.评定问答,'知道')
  assert.equal(restored.now,game.now)
  assert.equal(sunrise(survey).sc.endAt,null)
})
test('途中存读、反向行走和主控交换不替玩家赴约或泄露传召',()=>{
  const game=experience(survey)
  summon(game)
  walk(game,-.44,5)
  const saved=game.save(),restored=experience(survey,saved)
  assert.equal(restored.guide.title,game.guide.title)
  assert.equal(restored.context,null)
  assert.ok(restored.switchTo('mori_shinsuke'))
  assert.equal(restored.guide,undefined)
  assert.equal(restored.context,null)
  assert.ok(restored.switchTo('hideyoshi'))
  assert.equal(restored.guide.role,'lord')
  assert.equal(restored.player.y,game.player.y)
})
test('道路图只承认实际同名导出',async()=>{
  const {analyze}=await import('../tools/reuse.mjs')
  const file='src/web/world/travel.js'
  assert.ok(analyze(file,'function travelRoutes(){};module.exports={travelRoutes}').exports.has('travelRoutes'))
  assert.ok(!analyze(file,'function travelRoutes(){};module.exports={alias:travelRoutes}').exports.has('travelRoutes'))
})

test('日轮不附带五月作战任务，町人不入军籍',()=>{
  const {sc,local}=sunrise(survey)
  assert.equal(sc.muster,false)
  assert.equal(sc.people.nene.unit,null)
  assert.equal(local.nene.audience,false)
  assert.equal(sc.people.maeda_toshiie.unit,sc.people.nobunaga.unit)
  assert.equal(sc.opportunities[0].window[0],86400)
  assert.equal(sc.units.oda.goal,sc.units.oda.home)
})

test('清洲桥市用原城通行和地面，利家自行返桥，主控与读档保持原位',async()=>{
  const {bridgeMarket}=await import('../src/web/life/district.mjs')
  const {houses}=await import('../src/web/towns/plan.mjs')
  const market=bridgeMarket({
    ground:(x,y)=>x<81?.125:x+y,
    free:(x,y)=>y<84||y>98||Math.abs(x-85)<1.83
  },houses.find(l=>l.id==='ferryman'))
  assert.equal(market.ground({x:1,y:3}),161)
  assert.ok(Math.abs(market.ground({x:-7.6,y:2.8})-.198)<1e-6)
  const probe={x:0,y:15}
  market.walk(probe,7,0)
  assert.ok(probe.x>1&&probe.x<1.83)
  const game=experience(survey,null,sunrise(survey),market)
  summon(game)
  walk(game,-.44,31.35)
  assert.equal(game.place,'清洲城内')
  assert.equal(game.context,null)
  for(const y of [54,76,91.8])walk(game,-.44,y)
  assert.equal(game.place,'御殿')
  assert.equal(game.context.action,'拜见')
  for(let i=0;i<4;i++)game.act('ok')
  const y=game.player.y
  const friend=game.area.people.maeda_toshiie
  assert.equal(game.guide.target,friend)
  game.tick(.05)
  assert.ok(friend.y<92.8)
  const restored=experience(survey,game.save(),sunrise(survey),market)
  assert.equal(restored.guide.target.y,friend.y)
  for(let i=0;i<630;i++)restored.tick(.05)
  assert.equal(restored.player.y,y)
  const guide=restored.area.people.maeda_toshiie
  assert.ok(guide.approach&&guide.y>y-3.4&&guide.y<y-2.7)
  for(const y of [76,54,31,9.8])walk(restored,-.44,y)
  settle(restored)
  assert.equal(guide.approach,undefined)
  assert.equal(restored.context.subject,'前田利家')
})

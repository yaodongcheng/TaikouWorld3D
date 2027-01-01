import test from 'node:test'
import assert from 'node:assert/strict'
import {createCouncilState, grantMission, MARCH_COUNCIL} from '../src/web/sim/council.mjs'
import {
  RICE_PRICE_PER_THOUSAND, RICE_MISSION_TARGET, RICE_MISSION_MERIT,
  sellRice, reportRice, remainingDays
} from '../src/web/sim/mission.mjs'

function riceMission() {
  const council = createCouncilState(MARCH_COUNCIL, 86400)
  council.status = 'session'
  const actor = {id: 'hideyoshi', rice: 3000, money: 20, merit: 0}
  const assigned = grantMission(council, actor.id, 'sell-rice', 86420)
  return {council, actor, assignment: assigned.assignment}
}

test('卖粮按每千石574贯逐次结算，兵粮减少、私财和主命进度增加，不重复签发', () => {
  const {actor, assignment} = riceMission()
  assert.equal(RICE_PRICE_PER_THOUSAND, 574)
  assert.equal(assignment.status, 'active')
  assert.deepEqual(assignment.progress, {gold: 0})
  const first = sellRice(assignment, actor, 2, 86600)
  assert.equal(first.ok, true)
  assert.equal(first.amount, 1148)
  assert.equal(actor.rice, 1000)
  assert.equal(actor.money, 1168)
  assert.equal(assignment.progress.gold, 1148)
  assert.equal(assignment.progress.sold, 2000)
  const second = sellRice(assignment, actor, 1, 86610)
  assert.equal(second.amount, 574)
  assert.equal(actor.rice, 0)
  assert.equal(actor.money, 1742)
  assert.equal(assignment.progress.gold, 1722)
  assert.equal(sellRice(assignment, actor, 1, 86620).error, '兵粮不足')
  assert.equal(sellRice(assignment, actor, 0, 86620).error, '卖出数量须为正整数千石')
  assert.equal(sellRice(assignment, actor, 1.5, 86620).ok, false)
  assert.equal(actor.money, 1742)
})

test('复命须申报不超实有金钱；不足1200贯不扣款不结案，足额只结算一次', () => {
  const {actor, assignment} = riceMission()
  sellRice(assignment, actor, 3, 86600)
  const before = JSON.stringify({actor, assignment})
  assert.deepEqual(reportRice(assignment, actor, 1199, 87000), {ok: true, passed: false, amount: 1199, goal: 1200})
  assert.equal(JSON.stringify({actor, assignment}), before)
  assert.equal(reportRice(assignment, actor, 1743, 87000).error, '缴纳数额超出实有金钱')
  const done = reportRice(assignment, actor, 1722, 87000)
  assert.equal(done.ok, true)
  assert.equal(done.passed, true)
  assert.equal(done.amount, 1722)
  assert.equal(done.merit, 28)
  assert.equal(RICE_MISSION_TARGET, 1200)
  assert.equal(RICE_MISSION_MERIT, 28)
  assert.equal(actor.money, 20)
  assert.equal(actor.merit, 28)
  assert.equal(assignment.status, 'completed')
  assert.equal(assignment.progress.submitted, 1722)
  assert.equal(assignment.progress.reward.merit, 28)
  assert.equal(reportRice(assignment, actor, 1200, 87001).error, '这份主命已经复命')
  assert.equal(actor.money, 20)
  assert.equal(actor.merit, 28)
})

test('期限按世界时间向下取整至日，满六十日归零但不丢原期限', () => {
  const {assignment} = riceMission()
  assert.equal(assignment.dueAt, 86420 + 60 * 86400)
  assert.equal(remainingDays(assignment, 86420), 60)
  assert.equal(remainingDays(assignment, 86420 + 86400), 59)
  assert.equal(remainingDays(assignment, assignment.dueAt), 0)
  assert.equal(remainingDays(assignment, assignment.dueAt + 100), 0)
  assert.equal(assignment.dueAt, 86420 + 60 * 86400)
})

test('非本人、过期、未卖完和未核对的缴款不结算，不允许冒领奖励',()=>{
  const {actor,assignment}=riceMission()
  const other={...actor,id:'sassa'}
  assert.equal(sellRice(assignment,other,3,86600).ok,false)
  assert.equal(sellRice(assignment,actor,3,assignment.dueAt).ok,false)
  assert.equal(sellRice(assignment,actor,3,86600,-1).ok,false)
  assert.equal(reportRice(assignment,{...actor,money:1800},1722,86600).ok,false)
  assert.equal(sellRice(assignment,actor,3,86600).ok,true)
  const before=JSON.stringify({actor,assignment})
  for(const amount of [1200,1721,1723,1742,1722.1])
    assert.equal(reportRice(assignment,actor,amount,87000).ok,false)
  assert.equal(reportRice(assignment,actor,1722,assignment.dueAt).ok,false)
  assert.equal(reportRice(assignment,{...other,money:1742},1722,87000).ok,false)
  assert.equal(JSON.stringify({actor,assignment}),before)
})

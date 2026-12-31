import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MARCH_COUNCIL, MARCH_MISSIONS, missionById, missionOffers,
  createCouncilState, recordProposal, grantMission, giveOpeningAssignments
} from '../src/web/sim/council.mjs'

test('三月评定按职分给出可自荐主命，足轻组头仅能领卖粮与修业', () => {
  const offers = missionOffers('hideyoshi')
  assert.deepEqual(offers.filter(item => item.eligible).map(item => item.title), ['卖出兵粮', '修业'])
  assert.equal(offers.find(item => item.id === 'develop-mine').eligible, false)
  assert.equal(offers.find(item => item.id === 'develop-mine').reason, '身份不足')
  assert.equal(missionOffers('shibata').find(item => item.id === 'develop-mine').eligible, true)
  assert.equal(missionById('sell-rice').minimum, '足轻组头')
  assert.equal(missionById('sell-rice').days, 60)
  assert.deepEqual(missionById('sell-rice').issue, {rice: 3000})
  assert.equal(missionById('sell-rice').summary.includes('1200贯'), true)
})

test('进言与裁决分开：军备可提出但不改既定内政，沉默和进言共用同一议程', () => {
  const council = createCouncilState(MARCH_COUNCIL, 86400)
  council.status = 'session'
  const before = structuredClone(council.agenda)
  const result = recordProposal(council, 'hideyoshi', 'armament', 86410)
  assert.equal(result.ok, true)
  assert.equal(result.adopted, false)
  assert.equal(council.proposal, 'armament')
  assert.deepEqual(council.proposals.map(item => item.proposal), ['armament'])
  assert.deepEqual(council.agenda, before)
  assert.equal(council.agenda.policy, '内政')
})

test('领命须明确提交且只成功一次；物质、期限和进度记在受命人记录', () => {
  const council = createCouncilState(MARCH_COUNCIL, 86400)
  council.status = 'session'
  assert.equal(grantMission(council, 'hideyoshi', 'develop-mine', 86420).error, '身份不足')
  const before = JSON.stringify(council)
  assert.equal(JSON.stringify(council), before)
  const result = grantMission(council, 'hideyoshi', 'sell-rice', 86420)
  assert.equal(result.ok, true)
  assert.deepEqual(result.assignment.resources, {rice: 3000})
  assert.equal(result.assignment.dueAt, 86420 + 60 * 86400)
  assert.deepEqual(result.assignment.progress, {gold: 0})
  assert.equal(grantMission(council, 'hideyoshi', 'training', 86421).error, '已有主命')
  assert.equal(grantMission(council, 'nobunaga', 'training', 86421).error, '没有领命资格')
  assert.equal(grantMission(council, 'hideyoshi', 'training', 86421).ok, false)
})

test('同席家臣按同一规则领命，重复调用不复制公款', () => {
  const council = createCouncilState(MARCH_COUNCIL, 86400)
  council.status = 'session'
  const results = giveOpeningAssignments(council, 86430)
  assert.equal(results.length, 2)
  assert.equal(results.every(item => item.ok), true)
  assert.equal(council.assignments.shibata.resources.gold, 3000)
  assert.equal(council.assignments.sassa.resources.gold, 3000)
  const before = structuredClone(council)
  assert.deepEqual(giveOpeningAssignments(council, 86431), [])
  assert.deepEqual(council, before)
})

test('评定存档是纯数据，读回不共享对象且不额外执行提议或领命', () => {
  const council = createCouncilState(MARCH_COUNCIL, 86400)
  council.status = 'session'
  recordProposal(council, 'hideyoshi', 'armament', 86410)
  grantMission(council, 'hideyoshi', 'training', 86420)
  const restored = JSON.parse(JSON.stringify(council))
  assert.deepEqual(restored, council)
  restored.assignments.hideyoshi.progress.completed = true
  assert.equal(council.assignments.hideyoshi.progress.completed, false)
  assert.equal(MARCH_MISSIONS.length, 6)
})

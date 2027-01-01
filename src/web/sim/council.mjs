// Council rules shared by every participant. Names, offices, agenda and mission
// terms are episode data; the same checks run for the player and for residents.

export const RANKS = ['足轻组头', '足轻大将', '侍大将', '部将', '家老']

export const MARCH_COUNCIL = Object.freeze({
  id: 'kiyosu-march-1560-01',
  chair: 'nobunaga',
  members: ['nobunaga', 'hideyoshi', 'maeda_toshiie', 'shibata', 'sassa'],
  offices: {
    hideyoshi: '足轻组头',
    maeda_toshiie: '足轻大将',
    shibata: '家老',
    sassa: '侍大将'
  },
  agenda: {
    house: '织田家',
    goal: '统一天下',
    strategy: '守备国内',
    policy: '内政'
  },
  proposals: [
    {id: 'war', label: '合战', adopted: false},
    {id: 'stratagem', label: '计略', adopted: false},
    {id: 'armament', label: '军备', adopted: false}
  ],
  // These assignments are the council's fixed opening duties. They still pass
  // through grantMission and become ordinary records in state.assignments.
  openingAssignments: [
    {actor: 'shibata', mission: 'develop-mine'},
    {actor: 'sassa', mission: 'restore-order'}
  ]
})

export const MARCH_MISSIONS = Object.freeze([
  {
    id: 'develop-fields', title: '开发新田', target: '清洲城', minimum: '部将',
    skills: '开垦', days: 60, publicCost: '—', summary: '开发清洲城的新田。'
  },
  {
    id: 'develop-mine', title: '开发矿山', target: '清洲城', minimum: '部将',
    skills: '矿山', days: 60, publicCost: '三千贯', summary: '开发清洲城的矿山。',
    issue: {gold: 3000}
  },
  {
    id: 'restore-order', title: '提升治安', target: '清洲城', minimum: '侍大将',
    skills: '武艺、辩才', days: 60, publicCost: '三千贯', summary: '把清洲城的治安变好。',
    issue: {gold: 3000}
  },
  {
    id: 'raise-funds', title: '筹措军费', target: '不限', minimum: '足轻大将',
    skills: '算术、辩才', days: 60, publicCost: '—', summary: '为织田家筹措军费。'
  },
  {
    id: 'sell-rice', title: '卖出兵粮', target: '不限', minimum: '足轻组头',
    skills: '算术、辩才', days: 60, publicCost: '兵粮三千石',
    summary: '卖出兵粮，至少赚取军费1200贯。', issue: {rice: 3000},
    progress: {gold: 0}, grantSpeech: {
      role: 'lord',
      words: '猴子，3千石就给你了，\n请至少赚取1200贯回来。'
    }
  },
  {
    id: 'training', title: '修业', target: '不限', minimum: '足轻组头',
    skills: '不限', days: 60, publicCost: '无', summary: '习得更高段的技能。',
    progress: {completed: false}
  }
])

export function missionById(id) {
  return MARCH_MISSIONS.find(mission => mission.id === id) ?? null
}

export function rankAtLeast(office, minimum) {
  const held = RANKS.indexOf(office), needed = RANKS.indexOf(minimum)
  return held >= 0 && needed >= 0 && held >= needed
}

export function canTakeMission(mission, office) {
  return !!mission && rankAtLeast(office, mission.minimum)
}

export function missionOffers(actorId, definition = MARCH_COUNCIL) {
  const office = definition.offices[actorId]
  return (definition.missions??MARCH_MISSIONS).map(mission => ({
    ...mission,
    eligible: canTakeMission(mission, office),
    reason: canTakeMission(mission, office) ? '' : '身份不足'
  }))
}

export function createCouncilState(definition = MARCH_COUNCIL, time = 0) {
  return {
    id: definition.id,
    status: 'upcoming',
    active: false,
    stage: '',
    line: 0,
    queue: [],
    agenda: {...definition.agenda},
    assignments: {},
    accounts: {},
    proposals: [],
    proposal: null,
    notice: '',
    plain: false,
    openedAt: null,
    adjournedAt: null,
    startedAt: time
  }
}

export function recordProposal(state, actorId, proposalId, time = 0, definition = MARCH_COUNCIL) {
  if (state?.status !== 'session' || !definition.members.includes(actorId))
    return {ok: false, error: '不能在此进言'}
  const proposal = definition.proposals.find(item => item.id === proposalId)
  if (!proposal) return {ok: false, error: '没有这项提议'}
  state.proposal = proposal.id
  state.proposals.push({actor: actorId, proposal: proposal.id, at: time, adopted: !!proposal.adopted})
  return {ok: true, proposal: structuredClone(proposal), adopted: !!proposal.adopted}
}

export function grantMission(state, actorId, missionId, time = 0, source = 'self', definition = MARCH_COUNCIL) {
  if (state?.status !== 'session') return {ok: false, error: '评定尚未开始'}
  if (!definition.members.includes(actorId) || actorId === definition.chair)
    return {ok: false, error: '没有领命资格'}
  const mission = (definition.missions??MARCH_MISSIONS).find(m=>m.id===missionId)
  if (!mission) return {ok: false, error: '没有这项主命'}
  if (state.assignments[actorId]) return {ok: false, error: '已有主命'}
  if (!canTakeMission(mission, definition.offices[actorId]))
    return {ok: false, error: '身份不足'}
  const assignment = {
    missionId,
    actorId,
    source,
    status: 'active',
    assignedAt: time,
    dueAt: time + mission.days * 86400,
    resources: structuredClone(mission.issue || {}),
    progress: structuredClone(mission.progress || {})
  }
  assignment.issuerId=definition.chair
  state.assignments[actorId] = assignment
  recordTransfer(state,assignment)
  return {ok: true, assignment}
}

export function giveOpeningAssignments(state, time = 0, definition = MARCH_COUNCIL) {
  const results = []
  for (const item of definition.openingAssignments) {
    if (state.assignments[item.actor]) continue
    results.push(grantMission(state, item.actor, item.mission, time, 'chair', definition))
  }
  return results
}

export function missionBrief(mission) {
  if (!mission) return ''
  return `${mission.summary} 期限${mission.days}日。${mission.publicCost === '无' ? '无公费。' : mission.publicCost === '—' ? '' : `公费${mission.publicCost}。`}`
}

// Net movements for this council, not a fabricated opening treasury balance.
// One record per assignee lets old saves be reconciled without double posting.
export function recordTransfer(council,order){
  const {rice=0,gold=0}=order.resources
  const ledger=council.accounts??={}
  ledger[order.actorId]={issuer:order.issuerId??MARCH_COUNCIL.chair,
    riceIssued:rice,fundsIssued:gold,received:order.progress.submitted??0,
    riceSold:order.progress.sold??0,proceeds:order.progress.gold??0}
}

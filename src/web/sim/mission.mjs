// Ordinary mission transactions. Goods, private money and progress belong to
// the person carrying the assignment; the scene/renderer never owns these.

export const RICE_PRICE_PER_THOUSAND = 574
export const RICE_MISSION_TARGET = 1200
export const RICE_MISSION_MERIT = 28

export function remainingDays(assignment, now) {
  return Math.max(0, Math.ceil((assignment.dueAt - now) / 86400))
}

export function sellRice(assignment, actor, thousands, time, price = RICE_PRICE_PER_THOUSAND) {
  if (!assignment || assignment.status !== 'active' || assignment.missionId !== 'sell-rice')
    return {ok: false, error: '没有可卖的兵粮主命'}
  if (!Number.isInteger(thousands) || thousands < 1)
    return {ok: false, error: '卖出数量须为正整数千石'}
  const available = Math.floor((actor.rice ?? 0) / 1000)
  if (thousands > available) return {ok: false, error: '兵粮不足'}
  const amount = thousands * price
  actor.rice = (actor.rice ?? 0) - thousands * 1000
  actor.money = (actor.money ?? 0) + amount
  assignment.progress.gold = (assignment.progress.gold ?? 0) + amount
  assignment.progress.sold = (assignment.progress.sold ?? 0) + thousands * 1000
  ;(assignment.progress.sales ??= []).push({thousands, amount, at: time})
  return {ok: true, amount, rice: actor.rice, money: actor.money}
}

export function reportRice(assignment, actor, amount, time, goal = RICE_MISSION_TARGET, merit = RICE_MISSION_MERIT) {
  if (!assignment || assignment.missionId !== 'sell-rice') return {ok: false, error: '没有卖出兵粮主命可复命'}
  if (assignment.status !== 'active') return {ok: false, error: '这份主命已经复命'}
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > (actor.money ?? 0))
    return {ok: false, error: '缴纳数额超出实有金钱'}
  if (amount < goal) return {ok: true, passed: false, amount, goal}
  actor.money -= amount
  assignment.status = 'completed'
  assignment.completedAt = time
  assignment.progress.submitted = amount
  assignment.progress.reward = {merit}
  actor.merit = (actor.merit ?? 0) + merit
  return {ok: true, passed: true, amount, reward: {merit}, merit, money: actor.money}
}

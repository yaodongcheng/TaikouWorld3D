// Ordinary mission transactions. Goods, private money and progress belong to
// the person carrying the assignment; the scene/renderer never owns these.

export const RICE_PRICE_PER_THOUSAND = 574
export const RICE_MISSION_TARGET = 1200
export const RICE_MISSION_MERIT = 28

export function remainingDays(assignment, now) {
  return Math.max(0, Math.ceil((assignment.dueAt - now) / 86400))
}

function validate(order,actor,now){
  if(!actor||order.actorId!==actor.id)return '主命不属于此人'
  if(!Number.isSafeInteger(now)||now<order.assignedAt||now>=order.dueAt)return '不在主命期限内'
}

export function sellRice(assignment, actor, thousands, time, price = RICE_PRICE_PER_THOUSAND) {
  if (!assignment || assignment.status !== 'active' || assignment.missionId !== 'sell-rice')
    return {ok: false, error: '没有可卖的兵粮主命'}
  const error=validate(assignment,actor,time)
  if(error)return {ok:false,error}
  if(!Number.isSafeInteger(price)||price<=0)return {ok:false,error:'时价无效'}
  if (!Number.isInteger(thousands) || thousands < 1)
    return {ok: false, error: '卖出数量须为正整数千石'}
  const balance=assignment.resources.rice-(assignment.progress.sold??0)
  const available = Math.floor(Math.min(actor.rice??0,balance) / 1000)
  if (thousands > available) return {ok: false, error: '兵粮不足'}
  const amount = thousands * price
  if(!Number.isSafeInteger(amount+(actor.money??0)))return {ok:false,error:"金额无效"}
  actor.rice = (actor.rice ?? 0) - thousands * 1000
  actor.money = (actor.money ?? 0) + amount
  assignment.progress.gold = (assignment.progress.gold ?? 0) + amount
  assignment.progress.sold = (assignment.progress.sold ?? 0) + thousands * 1000
  ;(assignment.progress.sales ??= []).push({thousands, amount, at: time})
  return {ok: true, amount, rice: actor.rice, money: actor.money}
}

export function reportRice(assignment, actor, amount, time) {
  if (!assignment || assignment.missionId !== 'sell-rice') return {ok: false, error: '没有卖出兵粮主命可复命'}
  if (assignment.status !== 'active') return {ok: false, error: '这份主命已经复命'}
  const error=validate(assignment,actor,time)
  if(error)return {ok:false,error}
  const goal=RICE_MISSION_TARGET
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > (actor.money ?? 0))
    return {ok: false, error: '缴纳数额超出实有金钱'}
  if (amount < goal) return {ok: true, passed: false, amount, goal}
  const {sold,gold}=assignment.progress
  if(sold!==assignment.resources.rice || !(gold>=goal))return {ok:false,error:'尚未完成卖粮'}
  // Only DX-play-01 117–132 establishes the full hand-in award. Do not
  // extrapolate the 28 points to an unverified partial or excess payment.
  if(amount!==gold || sold!==3000 || gold!==1722)
    return {ok:false,error:'本次须按实收的'+gold+'贯缴纳。'}
  const merit=RICE_MISSION_MERIT
  actor.money -= amount
  assignment.status = 'completed'
  assignment.completedAt = time
  assignment.progress.submitted = amount
  assignment.progress.reward = {merit}
  actor.merit = (actor.merit ?? 0) + merit
  return {ok: true, passed: true, amount, reward: {merit}, merit, money: actor.money}
}

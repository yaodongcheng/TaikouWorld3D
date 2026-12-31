// Bounded regression for the two preparations. Each chain occupies its own
// column. A prediction can never satisfy the actual opportunity predicate.
export function history(w,estimates,budget=128){
  const {oda,ima}=w.units
  const facts=new Set()
  if(oda.at==='zen'||oda.at==='naka'||oda.path?.goal==='pass'||oda.at==='pass'||oda.battle)facts.add('可拦截')
  if(oda.path?.goal==='zen'||oda.raised)facts.add('已动员')
  if(oda.alert)facts.add('获告急')
  if(ima.at==='pass'||ima.path?.goal==='pass'||ima.battle)facts.add('今川推进')
  const rules=[
    ['可拦截','已动员','oda','善照寺会合',estimates.oda],
    ['已动员','获告急','oda','整队',oda.prep],
    ['获告急',null,'maru','前线传报',estimates.report],
    ['今川推进',null,'ima','进军东丘',estimates.ima]
  ]
  const goals=['可拦截','今川推进']
  const {paths,expanded,latest}=regressGoals(goals,facts,rules,w.window,budget)
  const missing=goals.filter(g=>!facts.has(g))
  const reason=oda.diverted||ima.diverted?'主力转向':w.now>w.window?'逾期':
    [oda,ima].some(u=>u.routed)?'主力退却':null
  // Only the standing strategic goal can be published. Never publish
  // deadlines, observed enemy states, or whether this plan succeeded.
  const strategy={oda:goals[0],ima:goals[1]}
  return {strategy,missing,paths,expanded,latest,reason,open:!reason&&!missing.length,
    status:reason?'关闭':!missing.length?'成立':expanded>budget?'预算耗尽':
    latest===null?'缺通路':latest<w.now?'预计迟到':'准备'}
}

// Input is a commander's local evidence only. Search effects never mutate
// the column. Only the first action is submitted before obtaining new proof.
export function decide(u,preference,budget=32){
  const actions=[],rejected=[]
  function option(id,requires,gives,cost,risk,bias=0,denied=''){
    if(denied)rejected.push({id,reason:denied})
    else actions.push({id,requires,gives,cost,risk,bias:preference?bias:0})
  }
  const start=['本职']
  if(u.order){
    option('受令','本职','完成',1,1,0,u.battle?'正在接敌':u.morale<40?'无力转进':u.unreachable?'回路不通':'')
    option('拒令','本职','完成',4,2)
  }else if(u.id==='oda'&&u.at==='zen'){
    option('等候','本职','会合',2,1,0,u.rearSeen||u.waited?'已会合或等候期满':'')
    option('先行','本职','完成',1,u.rearSeen?0:5,1)
    option('合兵进军','会合','完成',1,0)
  }else if(u.id==='ima'&&u.alert){
    option('召回','本职','完成',2,1,1,u.refused?'已有保留部署的决定':u.free?'':'没有空闲使者')
    option('保留','本职','完成',1,1.5)
  }else{
    option('整队','本职','就绪',1,0)
    option('出发','就绪','完成',1,1,1)
    option('留守','本职','完成',2,2)
  }
  return searchPlan(start,actions,'完成',budget,{strategy:u.strategy,basis:u.reason,rejected})
}

export function searchPlan(start,actions,goal,budget=32,{strategy=goal,basis,rejected=[]}={}){
  const queue=[{facts:start,steps:[],score:0}],choices=[]
  let expanded=0
  while(queue.length&&expanded<budget){
    const n=queue.shift()
    expanded++
    for(const a of actions){
      if(![a.requires].flat().every(fact=>n.facts.includes(fact))||n.facts.includes(a.gives))continue
      const next={steps:[...n.steps,a.id],score:n.score+a.cost+a.risk-a.bias}
      if(a.gives===goal)choices.push(next)
      else if(next.steps.length<actions.length)queue.push({...next,
        facts:[...n.facts.filter(fact=>!a.consumes?.includes(fact)),a.gives]})
    }
  }
  choices.sort((a,b)=>a.score-b.score)
  const neutral=[...choices].sort((a,b)=>{
    const score=c=>c.score+c.steps.reduce((s,id)=>s+actions.find(a=>a.id===id).bias,0)
    return score(a)-score(b)
  })
  return {selected:queue.length?'等待复查':choices[0]?.steps[0]||'等待复查',
    strategy,basis,neutral:neutral[0]?.steps[0],expanded,choices,rejected,actions}
}



// Work backwards from a deadline. A chain is sequential, independent
// objectives run in parallel. No chosen effect is asserted as a fact.
export function regressGoals(goals,facts,rules,deadline,budget=128){
  let expanded=0
  const cost=path=>path.reduce((n,a)=>n+a.seconds,0)
  function need(goal,ancestors){
    if(facts.has(goal))return []
    if(ancestors.has(goal)||expanded>budget)return null
    let best=null
    for(const [effect,parent,actor,action,seconds] of rules){
      if(effect!==goal||!Number.isFinite(seconds)||seconds<0)continue
      if(++expanded>budget)return null
      const before=parent?need(parent,new Set([...ancestors,goal])):[]
      if(!before)continue
      const path=[...before,{actor,action,seconds,goal}]
      if(!best||cost(path)<cost(best))best=path
    }
    return best
  }
  const paths=goals.map(goal=>need(goal,new Set()))
  const latest=expanded>budget||paths.some(p=>!p)?null:deadline-Math.max(0,...paths.map(cost))
  return {paths,expanded,latest,exhausted:expanded>budget}
}

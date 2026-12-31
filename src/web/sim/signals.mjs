import {distance,xy,position} from './scenario.mjs'

export function withinReach(grid,runner,target){
  return distance(runner,target)<.105&&grid.sight(runner,target)
}

export function remember(u,claim,received,source){
  const old=u.known[claim.id]
  if(!old||old.seen<=claim.seen)u.known[claim.id]={...claim,received,source}
}
export function signals(ctx){
  const {w,map,event,plan}=ctx
  function runners(u){
    const fighting=w.battles[u.battle]?.front[u.id]||[]
    return u.roll.filter(id=>id!==u.id&&!w.people[id].wound&&!fighting.includes(id))
  }
  function send(from,to,type,goal,cause,claim,via,prepared){
    const p=via||from
    const path=prepared||plan(p,[goal],true)
    if(path.status!=='found'||(!via&&from.roll.length<3))return null
    const carrier=via?.carrier||runners(from).at(-1)
    if(!carrier)return null
    if(!via)from.roll.splice(from.roll.indexOf(carrier),1)
    else via.active=false
    const id='m'+(w.mail.length+1)
    const m={id,from:from.id,to:to.id,type,carrier,...xy(p),sent:w.now,claim,
      active:true,goal,path:{...path,start:w.now,end:w.now+path.time},expires:w.now+path.time+5400}
    w.mail.push(m)
    if(type!=='军令')m.last=event('在途',from.id,to.id,cause,via?[]:[from.id],{mail:id,type})
    return m
  }
  function report(u,type,cause){
    const id=u.post.captain
    const boss=w.units[id===u.id?u.side:id]
    if(!boss)return
    const target=boss.id===u.side?(boss.id==='ima'?'pass':boss.home):u.post.station||boss.home
    return send(u,boss,type,target,cause,{id:u.id,...xy(u),seen:w.now,type})
  }
  function dispatchRoute(u,id){
    const h=w.houses[u.side],known=u.known[id]
    // Use a nearby sighting, an acknowledged destination or the original
    // rendezvous. Never read the real recipient's path to intercept it.
    const station=h.stations[id]
    const dest=known?.source==='目击'&&w.now-known.seen<90&&distance(u,known)<.25?xy(known):station
    return {...plan(u,[dest],true),dest}
  }
  function sign(u,goal,cause){
    const target=w.units.wing
    if(target?.boss!==u.id||!['pass','north','east'].includes(goal))return '无权调遣'
    const h=w.houses[u.side]
    if(!w.corps[h.home].members.includes(target.id))return '外队已另编，请在军团页调遣'
    if(!u.known.wing)return '缺少联络地点'
    return issue(u,target,goal,cause,dispatchRoute(u,target.id))
  }
  function issue(u,target,goal,cause,path,post=null){
    const h=w.houses[u.side]
    const seq=w.orders.length+1
    const reply=u.path&&u.path.goal!=='野外'?u.path.goal:xy(u)
    const claim={id:u.id,...xy(u),seen:w.now,seq,goal,reply,post}
    const m=send(u,target,'军令',path.dest,cause,claim,null,path)
    if(!m)return '无使者或通路'
    // Commit signature before dispatch, only after reserving a real runner.
    const issued=event('签发',u.id,target.id,cause,[u.id],{seq,goal,mail:m.id,post})
    m.last=event('在途',u.id,target.id,issued,[u.id],{mail:m.id,type:'军令'})
    w.orders.push({seq,issued,issuer:u.id,to:target.id,goal,sent:w.now,mail:m.id,state:'在途',post})
    h.pending??={}
    h.pending[target.id]={goal,seq,sent:w.now,answer:'待回执'}
    if(target.id==='wing')u.signed=seq
    return null
  }
  function scout(u){
    const m=send(u,u,'侦察','look',u.last)
    if(m){
      m.expires=m.path.end+14400
      m.station=u.at==='kutsu'?'east':'pass'
    }
    return !!m
  }
  function finish(m,u){
    m.active=false
    m.arrived=w.now
    u.roll.push(m.carrier)
  }
  function receipt(m,u,reason){
    const order=w.orders[m.claim.seq-1]
    order.state=reason
    order.answer=w.now
    const from=w.units[m.from]
    const next=send(u,from,'回执',m.claim.reply,order.last,
      {id:u.id,...xy(u),seen:w.now,seq:order.seq,goal:order.goal,answer:reason},m)
    if(!next)finish(m,u)
  }
  function move(){
    for(const m of w.mail)if(m.active)Object.assign(m,position(m.path,w.now))
  }
  function deliver(){
    const arrived=[]
    for(const m of [...w.mail]){
      if(!m.active)continue
      const u=w.units[m.to]
      if(m.type==='侦察'){
        const enemy=w.units.oda
        if(enemy&&w.now>=m.sent+60&&distance(m,enemy)<1.35&&map.grid.sight(m,enemy)){
          const seen=event('斥候目击',m.carrier,enemy.id,m.last,[],{mail:m.id})
          if(send(u,u,'警报',m.station,seen,{id:enemy.id,...xy(enemy),seen:w.now},m))continue
        }
      }else if(w.now>m.sent&&withinReach(map.grid,m,u)){
        m.arrived=w.now
        m.last=event('收到',u.id,m.from,m.last,[u.id],{mail:m.id,type:m.type,seen:m.claim.seen,
          seq:m.claim.seq,goal:m.claim.goal,answer:m.claim.answer,sent:m.sent,claim:m.claim.id})
        if(m.type!=='退报')remember(u,m.claim,w.now,m.type)
        if(m.type==='回执'||m.type==='退报'){
          const h=w.houses[u.side],key=m.claim.subject||m.claim.id
          const entry=h.pending?.[key]
          if(entry&&entry.seq===m.claim.seq){
            entry.answer=m.claim.answer||'未遇'
            entry.received=w.now
            if(entry.answer==='受令')h.stations[key]=entry.goal
          }
        }
        if(u.id===w.control)w.pause.decision=true
        if(m.type==='军令')arrived.push(m)
        else{
          finish(m,u)
          if(['警报','告急'].includes(m.type)){
            u.alert=m.last
            if(!u.path&&!u.battle||u.id==='ima')u.wake=w.now
          }
        }
        continue
      }
      if(w.now<m.expires)continue
      m.last=event('未遇',m.from,m.to,m.last,[],{mail:m.id})
      if(m.type==='军令')w.orders[m.claim.seq-1].state='未遇'
      const from=w.units[m.from]
      // A failed runner returns to a known station. If even that fails,
      // remain detached there instead of teleporting into the moving roster.
      if(m.type!=='退报'&&send(from,from,'退报',m.claim?.reply||from.home,m.last,
        {id:m.from,...xy(m),seen:w.now,missing:true,subject:m.to,seq:m.claim?.seq},m))continue
      m.active=false
      m.stranded=true
    }
    return arrived
  }
  return {sign,report,scout,move,deliver,receipt,runners,dispatchRoute,issue}
}

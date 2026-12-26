// 永禄三年旧历五月十九日. Evidence and hypotheses: docs/design/OWARI-OPENING.md.
export const version='owari-2'
export const day=86400
export const names={
  kiy:'清洲城',town:'清洲町',narumi:'鸣海城',oka:'冈崎城',atsuta:'热田',
  zen:'善照寺砦',naka:'中岛砦',odaka:'大高城',maru:'丸根砦',washi:'鹫津砦',
  kutsu:'沓挂方向',pass:'东丘路口',east:'东道',north:'北道',look:'坡肩'
}
export const gates={kiy:81,town:206,narumi:82,oka:78}
export const ownership={kiy:'oda',zen:'oda',naka:'oda',washi:'oda',maru:'oda',narumi:'ima',odaka:'ima',oka:'ima'}
export const leaders=['oda','ima']
export const troops=[
  // ID, banner, allegiance, origin, roll size, commander, standing objective, preparation seconds
  ['oda','织田信长','oda','kiy',160,null,'zen',900],
  ['rear','织田后队','oda','town',120,'oda','zen',2600],
  ['ima','今川义元','ima','kutsu',210,null,'pass',14400],
  ['wing','今川外队','ima','east',115,'ima','north',300],
  ['matsu','松平元康','ima','odaka',110,'ima','maru',300],
  ['maru','丸根守队','oda','maru',54,'oda','maru',0],
  ['washi','鹫津守队','oda','washi',40,'oda','washi',0],
  ['zen','善照寺守队','oda','zen',45,'oda','zen',0],
  ['naka','中岛守队','oda','naka',36,'oda','naka',0],
  ['narumi','鸣海守队','ima','narumi',70,'ima','narumi',0],
  ['odaka','大高守队','ima','odaka',45,'matsu','odaka',0],
  ['kiy','清洲守队','oda','kiy',60,'oda','kiy',0]
]
export const links=[
  ['kiy','town'],['town','atsuta'],['kiy','atsuta'],['atsuta','zen'],['zen','naka'],
  ['naka','pass'],['zen','narumi'],['naka','narumi'],['odaka','maru'],['odaka','washi'],
  ['washi','maru'],['maru','kiy'],['kutsu','east'],['east','pass'],['east','north'],
  ['north','pass'],['kutsu','look'],['look','pass'],['oka','odaka'],['maru','pass']
]
export function opening(grid,roster,hash){
  const coords={atsuta:[243.5,188.39],zen:[244.72,189.05],naka:[245.06,189.83],
    odaka:[242.05,192.05],maru:[242.94,191.61],washi:[242.28,190.94],
    kutsu:[247.61,189.83],east:[246.72,190.06],pass:[245.61,190.28],
    north:[246.5,187.94],look:[245.28,189.5]}
  const sites={}
  for(const [id,[x,y]] of Object.entries(coords))
    sites[id]={x:(Math.floor(x*9)+.5)/9,y:(Math.floor(y*9)+.5)/9}
  for(const [id,index] of Object.entries(gates)){
    const row=roster[index-1]
    if(row?.id!==index)throw Error('据点缺失 '+index)
    sites[id]=grid.landing(row)
  }
  return {sites,grid,hash}
}
export function validate({sites,grid,hash},rows=troops){
  if(!hash)throw Error('缺少路网版本')
  const used=new Set(),boss=new Map()
  for(const id of Object.keys(names)){
    const p=sites[id],key=p&&[p.x,p.y].join(',')
    if(!p||!grid.at(p.x,p.y)||grid.afloat(p.x,p.y)||used.has(key))throw Error('落点异常 '+id)
    used.add(key)
  }
  for(const [id,,side,at,n,parent,goal] of rows){
    if(boss.has(id)||!sites[at]||!sites[goal]||!Number.isInteger(n)||n<4||!leaders.includes(side))throw Error('名册异常 '+id)
    boss.set(id,parent)
  }
  for(const id of boss.keys()){
    const seen=new Set()
    for(let k=id;k;k=boss.get(k)){
      if(!boss.has(k)||seen.has(k))throw Error('指挥链异常 '+k)
      seen.add(k)
    }
  }
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const xy=({x,y})=>({x,y})
export const minute=t=>String(Math.floor(t/3600)).padStart(2,'0')+'∶'+String(Math.floor(t/60)%60).padStart(2,'0')
export function route(map,start,targets,runner=false,fatigue=0){
  let p=xy(start),time=0,visited=0
  const legs=[{...p,t:0}]
  for(const target of targets){
    const q=typeof target==='string'?map.sites[target]:target
    if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y))return {status:'blocked'}
    let result=map.grid.march(p,q)
    if(result.status==='budgetExceeded')result=map.grid.march(p,q,{bias:15,budget:220000})
    if(result.status!=='found')return result
    visited+=result.visited
    for(const next of result.path){
      const d=distance(p,next)
      if(d<1e-9)continue
      const cost=map.grid.at(next.x,next.y)
      const kind=map.grid.ford(next.x,next.y)?'ford':cost===7?'road':cost===15?'trail':'field'
      const factor={ford:1.7,road:1,trail:1.12,field:1.28}[kind]
      time+=Math.ceil(d*(runner?435:1360)*factor*(1+fatigue/250))
      legs.push({...xy(next),t:time,kind})
      p=next
    }
  }
  return {status:'found',legs,time:Math.max(1,time),visited}
}
export function position(path,now){
  const t=now-path.start,legs=path.legs
  let lo=0,hi=legs.length-1
  if(t<=0)return xy(legs[0])
  if(t>=legs[hi].t)return xy(legs[hi])
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(legs[m].t<=t)lo=m
    else hi=m
  }
  const a=legs[lo],b=legs[hi],f=(t-a.t)/(b.t-a.t)
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
}

import {fighter,melee} from '../../combat/melee.mjs'

export function deploy(w){
  const u=w.units[w.control],b=w.battles[u?.battle]
  if(!b||u.routed||w.people[u.id].wound||b.personal?.[u.id]||b.next-w.now<60||w.now>86340)return null
  const line=b.front[u.id]||[]
  const own=[...line,...u.roll.filter(id=>!line.includes(id))].filter(id=>id!==u.id&&!w.people[id].wound)
  const enemy=b.units.filter(id=>w.units[id].side!==u.side)
    .flatMap(id=>(b.front[id]||[]).filter(person=>person!==id))
  if(own.length<2||enemy.length<3)return null
  const actors=[fighter(u.id,1,0,-4,8),fighter(own[0],1,-2.6,-1,4),fighter(own[1],1,2.6,-1,4),
    fighter(enemy[0],-1,0,6,4),fighter(enemy[1],-1,-3,7.5,3),fighter(enemy[2],-1,3,7.5,3)]
  actors[3].pressLeader=true
  return {battle:b.id,start:w.now,actors,bounds:{minX:-6,maxX:6,minY:-8,maxY:10},t:0,limit:55,outcome:null,parries:0,hits:0}
}
export function stepFront(f,input,combat){
  if(f.outcome)return
  melee(f,input,1/60,combat)
  f.t+=1/60
  const [p,...others]=f.actors
  if(!p.hp)f.outcome='负伤'
  else if(!others.some(a=>a.side<0&&a.hp))f.outcome='击退'
  else if(input.leave||f.t>=f.limit)f.outcome='收队'
}
export function settle(ctx,f){
  const {w,event}=ctx,b=w.battles[f.battle],u=w.units[w.control]
  if(!f.outcome||u.battle!==b.id||b.personal?.[u.id])throw Error('现场已变')
  const losses={oda:0,ima:0}
  for(const a of f.actors){
    if(a.hp)continue
    const owner=b.units.map(id=>w.units[id]).find(v=>v.roll.includes(a.id))
    const body=w.people[a.id]
    if(!owner||body.wound)throw Error('现场名册冲突')
    body.wound=b.id
    b.front[owner.id]=(b.front[owner.id]||[]).filter(id=>id!==a.id)
    b.losses[owner.side]++;losses[owner.side]++
    owner.morale=Math.max(0,owner.morale-2)
  }
  if(!f.actors[0].hp)u.withdraw=true
  u.fatigue=Math.min(100,u.fatigue+Math.ceil(f.t/6))
  const result={outcome:f.outcome,at:w.now,start:f.start,losses,hits:f.hits,parries:f.parries,deflects:f.deflects||0,
    bodies:f.actors.map(a=>a.id)}
  b.personal??={}
  b.personal[u.id]=result
  u.last=event('亲战',u.id,null,u.last,[u.id],{outcome:f.outcome,losses})
  return structuredClone(result)
}

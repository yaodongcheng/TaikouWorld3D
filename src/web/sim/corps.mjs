import {leaders,names} from './scenario.mjs'

// The sealed muster at headquarters and the latest commission actually
// received in the field are different records. Neither owns a second roll.
export function mobilize(w){
  w.houses={}
  w.corps={}
  w.nextCorps=1
  for(const chief of leaders){
    const oda=chief==='oda',home=chief+'-main'
    const members=oda?['oda','rear']:['ima','wing','matsu']
    const known=Object.values(w.units).filter(u=>u.side===chief)
    w.houses[chief]={id:chief,chief,home,name:oda?'织田家':'今川家',
      policy:oda?'守住尾张，截击今川主力':'西进东丘，保持本阵与外队联络',
      reserve:known.filter(u=>!members.includes(u.id)).map(u=>u.id),
      muster:Object.fromEntries(known.map(u=>[u.id,(u.roll||u.members).length])),
      stations:Object.fromEntries(known.map(u=>[u.id,u.guard?u.home:u.goal]))}
    w.corps[home]={id:home,side:chief,title:oda?'清洲本阵':'今川本阵',captain:chief,
      members,objective:oda?'zen':'pass',formed:0}
    for(const u of known){
      u.post={id:members.includes(u.id)?home:null,captain:members.includes(u.id)?chief:u.boss,seq:0}
    }
  }
}

export function validateCorps(w){
  if(!Number.isSafeInteger(w.nextCorps)||w.nextCorps<1)throw Error('军团编号损坏')
  const assigned=new Set()
  function enroll(id,side){
    if(!w.units[id]||w.units[id].side!==side||assigned.has(id))throw Error('部队重复编入或跨家调动')
    assigned.add(id)
  }
  for(const chief of leaders){
    const h=w.houses[chief]
    if(h?.chief!==chief||w.corps[h.home]?.captain!==chief)throw Error('本阵缺失')
    for(const id of h.reserve)enroll(id,chief)
  }
  for(const [key,c] of Object.entries(w.corps)){
    if(key!==c.id||!c.members.includes(c.captain)||!Object.hasOwn(names,c.objective))throw Error('军团指挥异常')
    for(const id of c.members)enroll(id,c.side)
  }
  for(const u of Object.values(w.units)){
    if(!assigned.has(u.id)||!u.post||w.units[u.post.captain]?.side!==u.side)throw Error('野外任命损坏')
  }
}

const formation=(w,id)=>Object.values(w.corps).find(c=>c.members.includes(id))
const ordinal=n=>'第'+n+'军团'
export const staffActions=['组建','分兵','合军','解散','调遣','征调','重发']
export function staffOrder(ctx,mail,u,action,params){
  const {w,event}=ctx,h=w.houses[u.side]
  const {unit,goal,into}=params||{}
  const target=w.units[unit]
  if(h.chief!==u.id||!target||target.side!==u.side||target===u)return '无权调遣此队'
  const source=formation(w,unit),home=w.corps[h.home],to=w.corps[into||h.home]
  const reserve=!source,main=source===home
  if(action==='组建'&&!reserve||action==='分兵'&&reserve||action==='征调'&&!reserve)return '编制已变'
  if(action==='分兵'&&source.members.length<2)return '独队不可再分'
  if(action==='分兵'&&source.captain===unit)return '请从麾下选择分队'
  if(action==='合军'&&(!to||to.side!==u.side||!source||to===source||main))return '请选择另一支本家军团'
  if(action==='解散'&&(!source||main))return '本阵常设，只有临时军团可解散'
  if(action==='调遣'&&!source)return '请先征调驻军'
  const whole=['解散','合军'].includes(action)||action==='调遣'&&source!==home
  const group=whole?[...source.members]:[unit]
  if(!['解散','重发'].includes(action)&&!Object.hasOwn(names,goal))return '请选择集结地'
  // Prepare all dispatches before touching the register or reserving runners.
  const available=mail.runners(u)
  if(group.length>available.length||u.roll.length-group.length<2)return '本阵使者不足'
  const routes=[]
  for(const id of group){
    const path=mail.dispatchRoute(u,id)
    if(path.status!=='found')return '至联络点无路，编制保留'
    routes.push(path)
  }
  let dest=source
  if(action==='组建'||action==='分兵'){
    const key='corps-'+w.nextCorps
    dest=w.corps[key]={id:key,side:u.side,title:ordinal(w.nextCorps++),captain:unit,
      members:[],objective:goal,formed:w.now}
  }else if(action==='征调')dest=home
  else if(action==='合军')dest=to
  else if(action==='解散')dest=null
  if(dest!==source){
    const old=source?.members||h.reserve
    for(const id of group)old.splice(old.indexOf(id),1)
    if(source&&!old.length)delete w.corps[source.id]
    else if(source&&!old.includes(source.captain))source.captain=old[0]
    ;(dest?.members||h.reserve).push(...group)
  }
  if(dest&&action==='调遣'&&dest!==home)dest.objective=goal
  const cause=u.last=event(action,u.id,unit,u.last,[u.id],{from:source?.title||'驻防',to:dest?.title||'归建',group,goal})
  for(const [i,id] of group.entries()){
    const v=w.units[id]
    const objective=action==='重发'?h.pending?.[id]?.goal:
      action==='解散'?v.home:goal
    const post={id:dest?.id||null,captain:dest?.captain||v.boss,title:dest?.title||'归建',station:objective||v.home}
    mail.issue(u,v,objective||dest?.objective||v.home,cause,routes[i],post)
  }
  return null
}

export function staffView(w,side,all){
  const houses=[]
  for(const h of Object.values(w.houses)){
    if(!all&&h.chief!==side)continue
    const corps=Object.values(w.corps).filter(c=>c.side===h.id)
    const roster=[]
    for(const [id,size] of Object.entries(h.muster)){
      const u=w.units[id],c=formation(w,id)
      const order=h.pending?.[id]
      roster.push({id,name:u.name,home:u.home,size,corps:c?.id||null,
        objective:order?.goal||h.stations[id],order,post:all?u.post:undefined})
    }
    houses.push({name:h.name,policy:h.policy,chief:h.chief,home:h.home,corps,roster})
  }
  return houses
}

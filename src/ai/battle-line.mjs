import {createMassBatch} from '@astra/engine/mass'
import {createSpatialGrid} from '@astra/engine/navigation'
import {createSlots} from '@astra/engine/motion'
import {attackRanks,defenseIntent,pressureWindow,casualtyShock,nextCaptain} from './tactics.mjs'
import {formationStep} from './army.mjs'

// One epoch per encounter. Campaign IDs survive saves. Only row numbers
// and spatial buckets are rebuilt. All reads precede movement and damage.
const Alive=1,Line=2,Personal=4,Busy=8,Near=16
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const phase=(state,order,tick)=>{
  if(state.order!==order){state.order=order;state.since=tick}
}
const range2=(x,z)=>x*x+z*z

export function commandRanks(army,columns,focus,actions,chunkSize=64){
  const {ranks}=army
  const direction=team=>(team?1:-1)*(columns[0].post?-1:1)
  const mass=createMassBatch(ranks.map(a=>a.pid),{
    x:Float64Array,z:Float64Array,team:Uint8Array,group:Uint8Array,
    axis:Float64Array,slot:Int32Array,atX:Float64Array,atZ:Float64Array,speed:Float64Array,
    target:Int32Array,claimed:Uint16Array,aimed:Uint16Array,threat:Int32Array,rank:Int32Array
  },{chunkSize})
  const {flags,columns:c}=mass
  army.behaviour??=columns.map(()=>({}))
  const grid=createSpatialGrid(7)
  const points=ranks.map(a=>({id:a.id,team:a.team,x:a.x,z:a.z,y:0}))
  const all=mass.query(),troops=mass.query({all:Alive|Line,none:Personal})
  const near=mass.query({all:Alive|Line|Near,none:Personal|Busy})
  const far=mass.query({all:Alive|Line,none:Personal|Busy|Near})
  const waiting=mass.query({all:Alive,none:Personal|Line})
  const groups=[],sides=army.sides??=columns.map(col=>({
    unit:col.unit,stance:col.stance??'常',morale:col.morale??100,pressure:0,order:'advance',since:0,
    companies:col.rows.map(row=>({number:row.number,leader:row.leader,arm:row.arm,
      order:'form',since:0,spirit:100,changes:0,relays:[]}))
  }))
  const stats=army.decisions??={commands:0,targets:0,candidates:0,reliefs:0,withdrawals:0,charges:0}
  for(const col of columns){
    const side=sides[col.team]
    for(const row of col.rows){
      const group={row,side,state:side.companies.find(g=>g.number===row.number),
        team:col.team,members:[],line:[],lost:0}
      for(const a of ranks)if(a.team===col.team&&a.number===row.number){
        group.members.push(a)
        c.group[a.id]=groups.length
        c.team[a.id]=a.team
        c.axis[a.id]=a.home+(3-row.members.indexOf(a.pid)%7)*(a.role===3?1.58:1.24)
      }
      groups.push(group)
    }
  }
  const own=columns.map(col=>ranks.filter(a=>a.team===col.team))
  const chiefs=columns.map(col=>col.commander&&own[col.team].find(a=>a.pid===col.commander))
  const posts=chiefs.map((a,i)=>a&&(sides[i].post??={x:a.x,z:a.z}))
  // Reports are local sightings, not a permanent handle to an opponent.
  // Retain the last position briefly when a curtain breaks line of sight.
  function assess(col,tick){
    const i=col.team,chief=chiefs[i],side=sides[i]
    if(!chief)return
    if(!chief.active||!chief.hp){delete side.alarm;return}
    let nearest=13*13,seen
    for(const b of ranks){
      if(!b.hp||!b.active||b.team===i)continue
      const d=range2(b.x-chief.x,b.z-chief.z)
      if(d>=nearest||actions.visible&&!actions.visible(chief,b))continue
      nearest=d;seen=b
    }
    if(seen){
      if(!side.alarm)stats.alarms=(stats.alarms??0)+1
      side.alarm={x:seen.x,z:seen.z,tick}
      return seen
    }else if(side.alarm&&tick-side.alarm.tick>=90)delete side.alarm
  }
  // Emit facts from this decision, never from a render-distance transition
  // or the remembered location of a contact behind a curtain.
  function call(team,seen,tick){
    const chief=chiefs[team],side=sides[team]
    if(!chief?.active)return
    const controlled=actions.controlled?.()??focus.pid
    const withdrawing=side.order==='withdraw'
    if(!chief.hp){
      if(side.lostAt!=null)return
      side.lostAt=tick
      // The closest surviving witness speaks, never the fallen commander.
      let witness,nearest=13*13
      for(const a of own[team]){
        if(!a.active||!a.hp||a.pid===controlled||a.clip==='hurt')continue
        const d=range2(a.x-chief.x,a.z-chief.z)
        if(d>=nearest||actions.visible&&!actions.visible(a,chief))continue
        witness=a;nearest=d
      }
      if(witness)(army.calls??=[]).push({team,kind:'loss',tick,speaker:witness.id,
        intruder:null,commander:chief.id,retreat:withdrawing})
      return
    }
    if(!withdrawing&&!seen)return
    const guard=!withdrawing&&own[team].find(a=>a.guard&&a.active&&a.hp&&!a.detail&&a.pid!==controlled&&
      range2(a.x-chief.x,a.z-chief.z)<169&&(!actions.visible||actions.visible(a,seen))&&
      !groups[c.group[a.id]].state.manual&&groups[c.group[a.id]].state.order!=='withdraw')
    const speaker=chief.pid===controlled?guard:chief
    if(!speaker)return
    const close=seen&&range2(seen.x-chief.x,seen.z-chief.z)<49
    const challenged=withdrawing&&close&&contested(chief,side)
    const kind=challenged?'resist':withdrawing?'withdraw':speaker===guard?'guard':close?'resist':'rally'
    if(!withdrawing&&!close&&!guard&&!own[team].some(a=>a.hp&&a.active&&a!==chief&&
      groups[c.group[a.id]].state.order==='rescue'))return
    // At most one of each per army and encounter. A late sighting cannot
    // demote a close encounter to a first alarm, even after a save/reload.
    const calls=army.calls??=[]
    if(calls.some(e=>e.team===team&&(e.kind===kind||kind==='rally'&&e.kind==='resist')))return
    calls.push({team,kind,tick,speaker:speaker.id,intruder:kind==='withdraw'?null:seen.id})
  }
  function review(g){
    g.line.length=0;g.lost=0
    for(const a of g.members)if(a.active){
      if(a.hp)g.line.push(a)
      else g.lost++
    }
  }
  // Captains give immediate local orders. Only the field commander can
  // address another captain, and only within the current friendly column.
  const ownGroup=groups[c.group[focus.id]]
  const orders={move:'advance',hold:'hold',charge:'charge',follow:'escort',withdraw:'withdraw'}
  function company(){
    const {side,state:s,members}=ownGroup
    if(!focus.hp||s.leader!==focus.pid||side.order==='withdraw'||side.stance==='撤退'||
      side.morale<=20||s.spirit<25||s.order==='withdraw'&&!s.manual)return null
    const soldiers=members.filter(a=>a.active&&a.hp&&a!==focus)
    if(!soldiers.length)return null
    const nearby=soldiers.some(a=>measure(a,focus)<=10&&(!actions.visible||actions.visible(focus,a)))
    return {number:s.number,leader:s.leader,arm:s.arm,count:members.filter(a=>a.hp).length,deployed:soldiers.length+1,
      spirit:s.spirit,order:s.order,manual:s.manual&&{...s.manual},nearby,
      positions:soldiers.map(a=>({x:a.x,z:a.z}))}
  }
  const headquarters=columns.some(col=>col.post)&&chiefs[focus.team]===focus
  const files=headquarters?groups.filter(g=>g.team===focus.team):[]
  const officer=g=>g.members.find(a=>a.pid===g.state.leader&&a.active&&a.hp)
  const ambushed=g=>!!columns[g.team].post&&!g.members.includes(chiefs[g.team])
  if(!stats.commands)for(const g of groups)if(ambushed(g))g.state.scattered=true
  const isScattered=g=>!!g.state.scattered
  function ready(g){
    const s=g.state
    return focus.hp&&g!==ownGroup&&officer(g)&&!isScattered(g)&&!s.pending&&s.spirit>=25&&
      g.side.order!=='withdraw'&&g.side.stance!=='撤退'&&g.side.morale>20&&
      (s.order!=='withdraw'||!!s.manual)
  }
  function roster(){
    if(!headquarters||!focus.hp)return null
    return files.map(g=>{
      const s=g.state,lead=officer(g),instruction=s.pending??s.manual
      const goal=instruction?.kind==='move'?{x:instruction.x,z:instruction.z}:null
      return {goal,incoming:s.pending?.kind,replaced:!!s.changes,number:s.number,leader:s.leader,arm:s.arm,own:g===ownGroup,
        ready:!!ready(g),pending:!!s.pending,scattered:isScattered(g),order:s.order,spirit:s.spirit,
        manual:s.manual?.kind,positions:g.line.filter(a=>a.hp).map(a=>({x:a.x,z:a.z})),
        count:g.members.filter(a=>a.hp).length,x:lead?.x,z:lead?.z}
    })
  }
  function addressed(number){
    return number==null&&!headquarters?ownGroup:files.find(g=>g.state.number===number)
  }
  function plan(kind,point={},number){
    const group=addressed(number)
    if(!group||headquarters&&!ready(group))return false
    const info=headquarters?{nearby:true}:company()
    if(!info?.nearby||!point||typeof point!=='object'||'number' in point||
      typeof kind!=='string'||kind!=='auto'&&!Object.hasOwn(orders,kind))return false
    if(kind==='auto'&&!headquarters)return {kind}
    const {width=5,angle=columns[0].post?4:0}=point
    let {x,z}=point
    const captain=headquarters?officer(group):focus
    if(kind==='hold'||kind==='follow'||kind==='auto'){x=captain.x;z=captain.z}
    if(kind==='withdraw'){x=captain.home;z=-direction(focus.team)*22}
    if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>25||Math.abs(z)>26||
      !Number.isInteger(width)||width<1||width>12||!Number.isInteger(angle)||angle<0||angle>7||
      (kind==='move'||kind==='charge')&&actions.blocked?.(x,z))return false
    const m={kind,by:captain.pid,x,z,width,angle,tick:army.tick}
    if(headquarters){
      m.issuer=focus.pid
      m.arrival=army.tick+Math.max(1,Math.ceil(measure(focus,captain)*30/6))
    }
    return m
  }
  function preview(kind,point,number){
    const m=plan(kind,point,number)
    if(!m)return null
    const group=addressed(number)
    return kind==='auto'?[]:group.members.filter(a=>a!==focus&&a.hp&&a.active)
      .map(a=>position(a,group,m))
  }
  function accept(g,m,tick){
    const {state:s,side}=g
    if(s.reforming)delete s.rallyAt
    delete s.reforming
    if(m.kind==='auto'){
      delete s.manual
      phase(s,side.order==='hold'?'hold':g===ownGroup?'escort':'advance',tick)
    }else{
      s.manual=m
      phase(s,orders[m.kind],tick)
    }
  }
  function issue(kind,point,number){
    const m=plan(kind,point,number)
    if(!m)return false
    const g=addressed(number)
    if(headquarters)g.state.pending=m
    else accept(g,m,army.tick)
    return true
  }
  function position(a,g,m=g.state.manual){
    const rally=!m&&g.state.reforming&&g.state.order==='regroup'?officer(g):null
    if(!m&&!rally)return
    if(rally===a)return {x:a.x,z:a.z}
    if(rally)m={kind:'follow',width:5,angle:direction(a.team)>0?4:0}
    const formation=rally?g.members.filter(b=>b.active&&b.hp):g.members
    const i=formation.indexOf(a),n=formation.indexOf(rally||focus)
    const slot=n>=0&&i>n?i-1:i,row=Math.floor(slot/m.width),col=slot%m.width
    // Keep the captain's corridor open. The two close escorts start on
    // opposite wings and must not cross the captain on the way back.
    const side=(col%2?1:-1)*(1.42+Math.floor(col/2)*1.28),back=1.65+row*1.4
    const yaw=m.angle*Math.PI/4,c=Math.cos(yaw),s=Math.sin(yaw)
    if(headquarters&&m.kind!=='follow'&&a.pid===m.by)return {x:m.x,z:m.z}
    const center=m.kind==='follow'?(rally||focus):m
    return {x:clamp(center.x+side*c-back*s,-25,25),z:clamp(center.z+side*s+back*c,-26,26)}
  }
  function command(tick){
    for(const g of groups)review(g)
    const sightings=[]
    for(const col of columns){
      const s=sides[col.team],members=own[col.team]
      const down=members.reduce((n,a)=>n+Number(!a.hp),0)
      sightings[col.team]=assess(col,tick)
      // Loss of a file is felt at the front before the rear has arrived.
      // Local pressure can halt a push but cannot rout the distant reserves.
      const deployed=members.reduce((n,a)=>n+Number(a.active),0)
      s.pressure=Math.round(100*down/Math.max(1,deployed))
      const chief=chiefs[col.team]
      // Recompute from the sealed roster, not the survivors of each tick.
      // Local pressure still depends only on deployed fighters.
      const lostChief=!!chief?.active&&!chief.hp
      const shock=casualtyShock(down,members.length,Number(lostChief))
      s.morale=Math.min(s.morale,Math.max(0,(col.morale??100)-shock))
      // A defender can yield the camp when a file actually breaks through.
      // Seeing a distant banner or receiving a move order is insufficient.
      if(col.post&&chief!==focus&&chief?.hp&&chief.active&&s.breakoutAt==null&&
         sightings[col.team]&&measure(chief,sightings[col.team])<9){
        const breach=ranks.filter(a=>a.team!==col.team&&a.hp&&a.active&&measure(chief,a)<10&&
          (!actions.visible||actions.visible(chief,a)))
        if(breach.length>=2)s.breakoutAt=tick
      }
      const retreat=s.breakoutAt!=null||s.stance==='撤退'||s.morale<=20||lostChief&&s.pressure>=30
      const hold=s.alarm||chief&&!chief.hp||s.stance==='坚守'||s.pressure>=(s.order==='hold'?25:40)
      phase(s,retreat?'withdraw':hold?'hold':s.stance==='强攻'?'assault':'advance',tick)
      stats.commands++
    }
    for(const g of groups){
      const {state:s,side,line,lost,row}=g
      let chief=g.members.find(a=>a.pid===s.leader&&a.hp)
      if(!chief){
        const fit=new Set(g.members.filter(a=>a.hp).map(a=>a.pid))
        const next=nextCaptain(row,fit,new Set(line.map(a=>a.pid)))
        delete s.manual
        delete s.pending
        delete s.rallyAt
        delete s.reforming
        if(next){
          // A late reinforcement cannot retroactively become the captain.
          // Keep the actual candidates until this encounter is committed.
          if(!s.changes)s.relays??=[]
          s.relays?.push({tick,eligible:line.length?line.map(a=>a.pid):[...fit],reserve:!line.length})
          s.changes++;stats.reliefs++
          chief=g.members.find(a=>a.pid===next)
          if(chief.active&&!s.scattered&&s.order!=='withdraw')s.reforming=true
        }
        s.leader=next
      }
      const strength=line.length+lost
      const shock=s.changes?18:0
      s.spirit=clamp(side.morale-Math.floor(70*lost/Math.max(4,strength))-shock,0,100)
      const retreat=!chief||side.order==='withdraw'||s.spirit<25
      if(s.reforming||s.scattered){
        // Same five-metre, two-second rally as an ambushed file. If a
        // successor has just one survivor, that survivor suffices.
        const needed=s.reforming?Math.min(2,line.length-1):2
        const gathered=!retreat&&chief?.active&&line.filter(a=>a!==chief&&measure(a,chief)<=5&&
          (!actions.visible||actions.visible(chief,a))).length>=needed
        if(!gathered)delete s.rallyAt
        if(s.reforming&&(retreat||needed<=0)||gathered&&tick-(s.rallyAt??=tick)>=60){
          delete s.scattered
          delete s.reforming
          delete s.rallyAt
        }
      }
      if(headquarters&&g.team===focus.team&&g!==ownGroup){
        if(s.pending){
          const m=s.pending
          if(retreat||m.by!==s.leader||!focus.hp||!chief?.active)delete s.pending
          else if(tick>=m.arrival){delete s.pending;accept(g,m,tick)}
        }
      }
      if(s.manual&&(retreat||s.manual.by!==s.leader||!focus.hp))delete s.manual
      if(retreat){
        if(s.order!=='withdraw')stats.withdrawals++
        phase(s,'withdraw',tick)
      }else if(s.order==='withdraw'&&!s.manual&&tick-s.since<90)continue
      else if(s.scattered||s.reforming)phase(s,'regroup',tick)
      else if(s.manual)phase(s,orders[s.manual.kind],tick)
      else if(side.alarm&&s.leader!==focus.pid&&(row.arm==='spear'||row.arm==='horse')){
        if(s.order!=='rescue')stats.recalls=(stats.recalls??0)+1
        phase(s,'rescue',tick)
      }
      else if(side.alarm&&(row.arm==='gun'||row.arm==='bow'))phase(s,'cover',tick)
      else if(side.order==='hold')phase(s,'hold',tick)
      else if(row.arm==='horse'){
        if(s.order==='charge'&&tick-s.since>=105)phase(s,'regroup',tick)
        else if(s.order==='regroup'&&tick-s.since>=78)phase(s,'flank',tick)
        else if(s.order==='flank'&&tick-s.since>=65){phase(s,'charge',tick);stats.charges++}
        else if(!['charge','regroup','flank'].includes(s.order))phase(s,'flank',tick)
      }else if(row.arm==='gun'||row.arm==='bow')phase(s,'cover',tick)
      else phase(s,s.leader===focus.pid?'escort':'advance',tick)
    }
    for(const col of columns)call(col.team,sightings[col.team],tick)
  }
  // Campaign muster belongs to corps.mjs. Fill vacancies only among
  // the people already on this encounter's sealed roster.
  function fillFrontage(available){
    for(const col of columns){
      const members=own[col.team],side=sides[col.team]
      if(side.order==='withdraw')continue
      let capacity=Math.min(col.width-members.filter(a=>a.active&&a.hp).length,
        available[col.team]-members.filter(a=>a.active).length)
      const files=groups.filter(g=>g.team===col.team&&g.state.order!=='withdraw')
      // The escort arrives with the playable captain. Then allocate one
      // small file per company before giving any file a second rank.
      function send(a){
        if(!a||capacity<=0)return
        a.active=true;capacity--
      }
      const chief=chiefs[col.team]
      if(chief?.hp&&!chief.active)send(chief)
      for(const a of members)if(a.guard&&a.hp&&!a.active)send(a)
      for(const a of members)if(a.escort&&a.hp&&!a.active&&groups[c.group[a.id]].state.order!=='withdraw')send(a)
      while(capacity>0){
        const before=capacity
        for(const g of files){
          if(capacity<=0)break
          const next=g.members.find(a=>a.hp&&!a.active&&!a.command)
          if(next)send(next)
        }
        if(before===capacity)break
      }
    }
  }
  function snapshot(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],a=ranks[k]
      points[k].x=c.x[k]=a.x;points[k].z=c.z[k]=a.z
      points[k].active=a.active;points[k].hp=a.hp;points[k].detail=a.detail
      const close=range2(a.x-focus.x,a.z-focus.z)<100
      flags[k]=(a.hp?Alive:0)|(a.active?Line:0)|(a.detail?Personal:0)|(a.aim!=null||a.clip==='hurt'?Busy:0)|(close?Near:0)
      points[k].aim=a.aim;points[k].frame=a.frame;points[k].clip=a.clip
      points[k].lastThreat=a.lastThreat
      if(a.active&&a.hp)grid.add(a.x,a.z,k)
      c.target[k]=-1
    }
  }
  // All responding companies share one frontage. Reserve the inner pair
  // for bodyguards. Leave an open lane to the rear between the two wings.
  const relief=new Map()
  function relieve(){
    relief.clear()
    for(const col of columns){
      const team=col.team,alarm=sides[team].alarm
      if(!alarm)continue
      const files=own[team].filter(a=>a.active&&a.hp&&!a.detail&&!a.guard&&a!==chiefs[team]&&
        groups[c.group[a.id]].state.order==='rescue')
      if(!files.length)continue
      // Assign from the inside out, preserving the side of approach.
      files.sort((a,b)=>(a.role===3)-(b.role===3)||Math.abs(a.home-alarm.x)-Math.abs(b.home-alarm.x)||a.id-b.id)
      const wings=[[],[]]
      for(let row=0;row<7;row++)for(const [dx,dz] of [[4.4,1],[3.8,3.4],[2.6,5.6]]){
        for(const wing of [-1,1]){
          const x=alarm.x+wing*(dx+row*2.25),z=alarm.z+direction(team)*(dz+row*1.35)
          if(Math.abs(x)>24.5||Math.abs(z)>25.5||actions.blocked?.(x,z,.55))continue
          wings[+(wing>0)].push({x,z})
        }
      }
      for(const a of files){
        const i=+(a.home>alarm.x),other=1-i
        const preferred=wings[i].length+1<wings[other].length?other:i
        const spot=wings[preferred].shift()??wings[1-preferred].shift()
        relief.set(a.id,spot??{x:a.x,z:a.z})
      }
    }
  }
  // A hit that got through the guard can force the retreating officer to
  // turn and fight. Do not read the attacker's inputs or delay an open exit.
  function contested(a,side){
    if(side.breakoutAt==null||a.struckAt==null||army.tick-a.struckAt>=60)return false
    return ranks.some(b=>b.active&&b.hp&&b.team!==a.team&&measure(a,b)<3&&
      (!actions.visible||actions.visible(a,b)))
  }
  // The rearguard covers the same physical exit across both combat solvers.
  function escapePoint(a,side){
    if(a!==chiefs[a.team]||side.breakoutAt==null||army.tick-side.breakoutAt<90||contested(a,side))return
    const post=columns[a.team].post
    return {x:post.x,z:post.rear-.45}
  }
  function stations(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],a=ranks[k],g=groups[c.group[k]],s=g.state
      const sign=direction(a.team),file=c.slot[k],row=Math.floor(file/5)
      const lateral=(file%5===0?0:(file%2?1:-1)*Math.ceil(file%5/2))
      const home=a.home,axis=c.axis[k]
      let x=axis*.6+lateral*1.35,z=sign*(1-row*1.5),speed=3.45
      const chief=chiefs[a.team],post=posts[a.team],alarm=g.side.alarm
      const exit=escapePoint(a,g.side)
      if(exit){
        x=exit.x;z=exit.z;speed=4.1
      }else if(a===chief){
        x=post.x;z=post.z
        if(alarm||s.order==='withdraw'){
          // Yield toward our own rear, never through the intruder.
          x+=alarm?(alarm.x>=post.x?-2:2):0
          z-=sign*2
          speed=3.8
        }
      }else if(a.guard&&chief?.hp&&s.order!=='withdraw'){
        x=chief.x+a.guard*1.7;z=chief.z+sign*3
        if(alarm){
          const dx=alarm.x-chief.x,dz=alarm.z-chief.z,d=Math.hypot(dx,dz)||1
          x=chief.x+(dx*Math.min(d*.6,4)+a.guard*dz*1.2)/d
          z=chief.z+(dz*Math.min(d*.6,4)-a.guard*dx*1.2)/d
          speed=4.7
        }
      }else switch(s.order){
        case 'rescue':
          x=relief.get(k)?.x??a.x
          z=relief.get(k)?.z??a.z
          speed=a.role===3?6.6:4.5;break
        case 'withdraw':x=home;z=-sign*(22+row);speed=4.1;break
        case 'hold':z=-sign*(5+row*1.6);break
        case 'cover':x=axis*.68+lateral*1.45;z=-sign*((a.role===4?10:13)+row*1.6);speed=2.4;break
        case 'escort':{
          // Preserve the side of approach. A lost file or a handoff to
          // personal combat must never swap the remaining left/right wings.
          const wing=home<0?-1:1
          x=focus.x+wing*(3.1+(file%2)*1.35)
          z=focus.z+sign*(1.35-Math.floor(file/2)*1.55)
          speed=4.2;break
        }
        case 'flank':x=axis*.87+lateral*1.5;z=sign*3;speed=6.4;break
        case 'charge':x=axis*.46+lateral*1.45;z=sign*9;speed=7.1;break
        case 'regroup':x=home;z=-sign*9;speed=6;break
        default:if(g.side.order==='assault'){speed=4.4;z+=sign*5}
      }
      const assigned=position(a,g)
      if(assigned){
        x=assigned.x;z=assigned.z
        speed=s.order==='charge'?5:s.order==='advance'?3.6:4.1
      }
      c.atX[k]=clamp(x,-25,25);c.atZ[k]=clamp(z,exit?-27:-26,26);c.speed[k]=speed
    }
  }
  function reach(a,order){
    if(order==='withdraw'||order==='regroup'||order==='flank')return 0
    if(a.guard&&chiefs[a.team]?.hp||order==='rescue')return 4.5
    if(a.role===4)return 38
    if(a.role===2)return 42
    return order==='escort'?4.5:order==='hold'?4:order==='charge'?16:10
  }
  function radius(k){
    const a=ranks[k]
    return a===chiefs[a.team]?0:reach(a,groups[c.group[k]].state.order)
  }
  // Publish the same company restrictions to the close solver. The first
  // personal frame precedes the first 30 Hz command pass.
  function directive(a){
    const {side,state}=groups[c.group[a.id]]
    const order=side.stance==='撤退'||side.morale<=20||side.order==='withdraw'?'withdraw':
      state.order==='form'&&side.stance==='坚守'?'hold':state.order
    const sign=direction(a.team)
    if(a===chiefs[a.team]&&side.breakoutAt!=null){
      const exit=escapePoint(a,side)
      return exit?{order:'withdraw',assigned:true,reach:0,x:exit.x,y:-exit.z}:
        {order:'hold',reach:3,x:a.x,y:-a.z}
    }
    // A raiding file presses toward the known command post until it sees
    // a close target. Never steer by a hidden commander's live position.
    const post=columns[0].post
    if(post&&a.team===1&&!a.command&&order!=='withdraw'&&order!=='regroup')
      return {order:'charge',assigned:true,reach:9,x:post.x,y:-post.z}
    const assigned=position(a,groups[c.group[a.id]])
    if(assigned&&order===state.order)return {order,assigned:true,reach:reach(a,order),x:assigned.x,y:-assigned.z}
    const point=order==='rescue'?side.alarm:order==='escort'?focus:null
    const x=point?.x??a.home
    const z=order==='withdraw'?-sign*22:order==='regroup'?-sign*9:point?.z??a.z
    return {order,reach:reach(a,order),x,y:-z}
  }
  function score(k,j,r){
    if(c.team[k]===c.team[j]||(flags[j]&(Alive|Line|Personal))!==(Alive|Line))return Infinity
    const dx=c.x[k]-c.x[j],dz=c.z[k]-c.z[j],d=range2(dx,dz)
    if(d>r*r)return Infinity
    const a=ranks[k],lateral=Math.abs(c.x[j]-c.atX[k])
    if(a.role===4&&direction(a.team)*dz>0)return Infinity
    if(groups[c.group[k]].state.order==='escort'&&d>7&&
        (c.x[j]-focus.x)*(a.home<0?-1:1)<-.5)return Infinity
    if(a.role!==2&&a.role!==4&&d>7&&lateral>r*.86)return Infinity
    const ally=points[points[j].aim]
    const rescue=ally?.hp&&ally.team===a.team&&points[j].frame>=10&&points[j].frame<36&&d<36
    return d+lateral*lateral*.7+(a.mark===j?-2:0)-(rescue?10:0)
  }
  function retarget(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],r=radius(k)
      if(!r)continue
      let best=Infinity,chosen=-1
      const prior=c.target[k],shooter=ranks[k].role===2||ranks[k].role===4
      if(prior>=0){c.claimed[prior]--;if(shooter)c.aimed[prior]--}
      stats.targets++
      grid.visit(c.x[k],c.z[k],r,j=>{
        stats.candidates++
        // A volley should spread across exposed opponents, even when
        // allied rounds are still airborne.
        const cost=score(k,j,r)+c.claimed[j]*12+(shooter?c.aimed[j]*110:0)
        if(cost<best||cost===best&&j<chosen){best=cost;chosen=j}
      })
      if(chosen>=0){c.claimed[chosen]++;if(shooter)c.aimed[chosen]++}
      c.target[k]=chosen
    }
  }
  function observe(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],a=ranks[k],r=radius(k)
      c.threat[k]=-1
      if((flags[k]&Busy)||groups[c.group[k]].state.order==='withdraw')continue
      const ranged=a.role===2||a.role===4
      let best=Infinity
      // Immediate danger is checked between the staggered long searches.
      // Include nearby personal fighters in awareness but never in damage.
      const limit=ranged?(a.intent==='disengage'?5.8:4.5):4
      grid.visit(c.x[k],c.z[k],limit,j=>{
        if(c.team[k]===c.team[j])return
        const d=range2(c.x[k]-c.x[j],c.z[k]-c.z[j])
        if(d>limit*limit)return
        const cost=d-(!ranged&&points[j].aim===k&&points[j].frame>=10?4:0)
        if(cost<best){best=cost;c.threat[k]=j}
      })
      const j=c.threat[k]
      if(!ranged&&j>=0&&!points[j].detail&&
         (best<7||points[j].aim===k)&&groups[c.group[k]].state.order!=='regroup'){
        c.target[k]=j
      }else if(ranged&&j>=0)c.target[k]=-1
      else if(!r)c.target[k]=-1
    }
  }
  // Occupied attack positions are independent of screen visibility. A
  // committed windup owns its lane through recovery, including after reload.
  const pairs=new Map()
  let now=0
  function measure(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
  function coordinate(tick){
    pairs.clear()
    troops(tick,(_,ids,start,end)=>{
      for(let n=start;n<end;n++){
        const k=ids[n],a=ranks[k]
        c.rank[k]=-1
        if(a.role===2||a.role===4)continue
        const j=a.aim??c.target[k]
        if(j<0||!points[j]?.hp||points[j].detail||a.fallBackUntil>tick||a.evadeUntil>tick)continue
        let pair=pairs.get(j)
        if(!pair){
          pair={slots:createSlots(2),free:[],winding:false}
          pairs.set(j,pair)
        }
        if(a.aim!=null){
          pair.slots.reserve(k)
          if(actions.winding?.(a))pair.winding=true
        }else if(a.readyAt>tick*2)c.rank[k]=2
        else pair.free.push(points[k])
      }
    })
    for(const [j,{slots,free,winding}] of pairs){
      const target=points[j]
      const open=pressureWindow(slots,target,tick*2,winding)
      for(const {actor,rank} of attackRanks(free,target,measure)){
        // If an ally is already winding up, leave room for his weapon.
        c.rank[actor.id]=rank+(open?slots.used:2)
        // The second file can approach from the side immediately but
        // may not begin a second strike in the very same tick.
        if(!slots.used&&rank===1&&measure(actor,target)<=2.7)c.rank[actor.id]=2
      }
    }
  }
  function act(a,key){
    if(key!==a.intent){
      a.intent=key
      const counts=army.behaviour[a.team]
      counts[key]=(counts[key]??0)+1
    }
  }
  function head(a,key,x,z,speed,dt){
    act(a,key)
    const tx=clamp(x,-25,25),tz=clamp(z,key==='breakout'?-27:-26,26)
    if(range2(a.x-tx,a.z-tz)>.09){
      actions.move(a,tx,tz,speed,dt)
      a.want=a.role===3?'pike':a.role===1?'charge':'run'
    }else a.want=a.role===1?'pike':'ready'
    return true
  }
  function giveGround(a,b,key,speed,dt){
    const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz)||1
    const side=a.id%2?1:-1
    return head(a,key,a.x+(2*dx+side*dz)/d,a.z+(2*dz-side*dx)/d,speed,dt)
  }
  function react(a,threat,dt){
    if(a.evadeUntil>now)return giveGround(a,threat,'evade',3.9,dt)
    // Read only a visible, committed thrust. No access to future strikes,
    // random input or a defender's choice later in this decision pass.
    const visible=threat.aim===a.id&&threat.clip==='stab'&&threat.frame>=10&&threat.frame<30&&
      Math.cos(Math.atan2(threat.x-a.x,threat.z-a.z)-a.yaw)>.25
    if(defenseIntent(visible,true,measure(a,threat),2.65,!(a.evadeAfter>now),false)){
      a.evadeUntil=now+10
      a.evadeAfter=now+95
      return giveGround(a,threat,'evade',3.9,dt)
    }
    return false
  }
  function shoot(a,b,dt){
    if(!actions.clearShot||actions.clearShot(a,b)){
      act(a,'fire')
      a.target=b
      return false
    }
    // Test both sides before committing to a short lateral displacement.
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1
    for(const side of [1,-1]){
      const x=a.x+side*dz/d*1.8,z=a.z-side*dx/d*1.8
      if(Math.abs(x)>25||Math.abs(z)>26||range2(x-c.atX[a.id],z-c.atZ[a.id])>16)continue
      if(actions.clearShot({...a,x,z},b))return head(a,'sidestep',x,z,2.8,dt)
    }
    act(a,'holdFire')
    a.yaw=Math.atan2(dx,dz)
    return true
  }
  function instruction(a,dt){
    const i=a.id,j=c.target[i],g=groups[c.group[i]],b=points[j]
    const order=g.state.order,ranged=a.role===4||a.role===2
    const threat=points[c.threat[i]]
    const away=range2(c.x[i]-c.atX[i],c.z[i]-c.atZ[i])
    if(a===chiefs[a.team]){
      a.mark=null
      if(escapePoint(a,g.side))return head(a,'breakout',c.atX[i],c.atZ[i],c.speed[i],dt)
      if(away>.36)return head(a,'rally',c.atX[i],c.atZ[i],c.speed[i],dt)
      act(a,'command')
      const alarm=g.side.alarm
      a.yaw=alarm?Math.atan2(alarm.x-a.x,alarm.z-a.z):direction(a.team)>0?0:Math.PI
      return true
    }
    if(g.state.manual&&order!=='withdraw'&&order!=='charge'&&away>16){
      a.mark=null
      return head(a,'return',c.atX[i],c.atZ[i],c.speed[i],dt)
    }
    if((order==='rescue'||a.guard&&chiefs[a.team]?.hp)&&away>25&&order!=='withdraw'){
      a.mark=null
      return head(a,'relieve',c.atX[i],c.atZ[i],c.speed[i],dt)
    }
    a.mark=j<0?null:j
    // A wounded soldier breaks contact briefly, then returns without
    // healing or consuming a reinforcement. Committed attacks finish first.
    // The impact, not the shooter's current position, supplies the direction.
    if(a.impact&&now-a.impact.tick<51&&order!=='withdraw'&&order!=='regroup'&&!threat){
      const {dx,dz,x,z}=a.impact,sign=a.id%2?1:-1
      a.mark=null
      return head(a,'scatter',x+dz*sign*2+dx*.6,z-dx*sign*2+dz*.6,3.9,dt)
    }
    if(order!=='withdraw'&&a.fallBackUntil>now){
      a.mark=null
      return head(a,'recover',a.coverX,a.coverZ,3.5,dt)
    }
    if(order!=='withdraw'&&threat){
      if(a.hp<=2&&!(a.rejoinUntil>now)&&order!=='regroup'){
        a.fallBackUntil=now+36;a.rejoinUntil=now+156
        a.coverX=clamp(a.x+(a.x>=threat.x?1.6:-1.6),-25,25)
        a.coverZ=clamp(a.z-direction(a.team)*3.4,-26,26)
        a.mark=null
        return head(a,'recover',a.coverX,a.coverZ,3.5,dt)
      }
      if(ranged)return giveGround(a,threat,'disengage',3.7,dt)
      if(react(a,threat,dt))return true
    }
    if(b&&ranged&&away<16)return shoot(a,b,dt)
    if(b&&!ranged){
      const d=measure(a,b)
      if(d<2.65||away<64||order==='charge'){
        const rank=c.rank[i]
        if(rank>=2){
          // Hold outside the thrust arc instead of piling into the lead.
          const wing=rank%2?1:-1
          return head(a,'support',b.x+wing*(2+rank%3*.45),b.z-direction(a.team)*2.6,3.3,dt)
        }
        if(rank===1&&d>2.7){
          const side=a.x===b.x?(i%2?1:-1):Math.sign(a.x-b.x)
          return head(a,'flank',b.x+1.55*side,b.z-direction(a.team)*.85,3.9,dt)
        }
        act(a,d<(a.role===3?2.6:2.22)?'strike':'pursue')
        a.target=b
        return false
      }
    }
    // Detailed opponents are physically present but only the personal
    // solver may hit them. Close the gap for a safe handoff, never ghost-hit.
    if(!g.state.manual&&!b&&threat?.detail&&a.role===1&&order!=='withdraw'&&!relief.has(i)&&(away<64||measure(a,threat)<2.75)){
      const d=measure(a,threat)||1
      a.yaw=Math.atan2(threat.x-a.x,threat.z-a.z)
      if(d>2.75)return head(a,'screen',threat.x+(a.x-threat.x)*2.5/d,
        threat.z+(a.z-threat.z)*2.5/d,3.6,dt)
      act(a,'screen');a.want='pike';return true
    }
    if(away>(a.intent==='watch'?1:.36))return head(a,order==='withdraw'?'withdraw':'return',c.atX[i],c.atZ[i],c.speed[i],dt)
    act(a,'watch')
    a.yaw=direction(a.team)>0?0:Math.PI
    a.want=a.role===1?'pike':'ready'
    return true
  }
  function step(tick,available){
    const urgent=sides.some((s,i)=>s.order!=='withdraw'&&(s.stance==='撤退'||s.morale<=20)||
      chiefs[i]?.active&&!chiefs[i].hp&&s.lostAt==null)
    if(!stats.commands||urgent||tick%15===0){
      command(tick)
      fillFrontage(available)
    }
    grid.clear()
    c.claimed.fill(0);c.aimed.fill(0)
    for(const shot of army.shots??[])c.aimed[shot.target]++
    all(tick,snapshot)
    for(const g of groups){
      let slot=0,left=0,right=0
      for(const a of g.members)if(a.active&&a.hp&&!a.detail){
        c.slot[a.id]=g.state.order==='escort'?(a.home<0?left++:right++):slot++
      }
    }
    relieve()
    troops(tick,stations)
    troops(tick,(_,ids,i,end)=>{
      for(;i<end;i++){
        const k=ids[i],a=ranks[k],r=radius(k)
        if(a.mark!=null&&r&&Number.isFinite(score(k,a.mark,r))){
          c.target[k]=a.mark;c.claimed[a.mark]++
          if(a.role===2||a.role===4)c.aimed[a.mark]++
        }
      }
    })
    near(tick,retarget,{period:3})
    far(tick,retarget,{period:9})
    now=tick
    troops(tick,observe)
    coordinate(tick)
    const decide=formationStep({mode:1,companies:instruction,roster:ranks,champion:focus,tick,time:tick/30},
      {...actions,locked:()=>false})
    // Resolve movement and start attacks only after every decision has read
    // the same spatial snapshot. Recovery, impacts and flight run every tick.
    troops(tick,(_,ids,i,end)=>{
      for(;i<end;i++){
        const a=ranks[ids[i]]
        if(a.aim!=null||!a.hp)continue
        if(a.clip==='hurt'){
          act(a,'stagger')
          a.frame+=2
          if(a.frame<62)continue
          a.frame=0;a.clip='ready'
        }
        a.want='ready'
        decide(a,1/30)
        delete a.target
        a.frame=a.clip===a.want?a.frame+2:a.aim==null?(a.id*31)%60:0
        a.clip=a.want
        delete a.want
      }
    })
    waiting(tick,(_,ids,i,end)=>{
      for(;i<end;i++){
        const a=ranks[ids[i]]
        a.frame+=2
      }
    })
  }
  function canTransfer(a){
    const s=groups[c.group[a.id]].state
    return a.clip!=='hurt'&&!(a.fallBackUntil>now||a.evadeUntil>now)&&s.leader!==a.pid&&s.order!=='withdraw'
  }
  function refocus(next){
    if(!ownGroup.members.includes(next)||next.captain||focus.captain)throw Error('仅可交接本备队员')
    focus=next
  }
  return {step,canTransfer,directive,company,roster,issue,preview,refocus}
}

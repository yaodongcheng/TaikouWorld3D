import {createMassBatch} from '@astra/engine/mass'
import {createSpatialGrid} from '@astra/engine/navigation'
import {formationStep} from './army.mjs'

// One epoch per encounter. Campaign IDs survive saves. Only row numbers
// and spatial buckets are rebuilt. All reads precede movement and damage.
const Alive=1,Line=2,Personal=4,Busy=8,Near=16
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const phase=(state,order,tick)=>{
  if(state.order!==order){state.order=order;state.since=tick}
}
const direction=team=>team?1:-1
const range2=(x,z)=>x*x+z*z

export function commandRanks(army,columns,focus,actions,chunkSize=64){
  const {ranks}=army
  const mass=createMassBatch(ranks.map(a=>a.pid),{
    x:Float64Array,z:Float64Array,team:Uint8Array,group:Uint8Array,
    axis:Float64Array,slot:Int32Array,atX:Float64Array,atZ:Float64Array,speed:Float64Array,
    target:Int32Array,claimed:Uint16Array
  },{chunkSize})
  const {flags,columns:c}=mass
  const grid=createSpatialGrid(7)
  const points=ranks.map(a=>({id:a.id,team:a.team,x:a.x,z:a.z,y:0}))
  const all=mass.query(),troops=mass.query({all:Alive|Line,none:Personal})
  const near=mass.query({all:Alive|Line|Near,none:Personal|Busy})
  const far=mass.query({all:Alive|Line,none:Personal|Busy|Near})
  const waiting=mass.query({all:Alive,none:Personal|Line})
  const groups=[],sides=army.sides??=columns.map(col=>({
    unit:col.unit,stance:col.stance??'常',morale:col.morale??100,pressure:0,order:'advance',since:0,
    companies:col.rows.map(row=>({number:row.number,leader:row.leader,arm:row.arm,
      order:'form',since:0,spirit:100,changes:0}))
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
  function review(g){
    g.line.length=0;g.lost=0
    for(const a of g.members)if(a.active){
      if(a.hp)g.line.push(a)
      else g.lost++
    }
  }
  function command(tick){
    for(const g of groups)review(g)
    for(const col of columns){
      const s=sides[col.team],members=own[col.team]
      const down=members.reduce((n,a)=>n+Number(!a.hp),0)
      // Hold the commander at the standard. A decimated advance guard can
      // regroup without ending an entire strategic battle.
      s.pressure=Math.round(100*down/Math.max(1,members.length))
      const retreat=s.stance==='撤退'||s.morale<=20
      const hold=s.stance==='坚守'||s.pressure>=30
      phase(s,retreat?'withdraw':hold?'hold':s.stance==='强攻'?'assault':'advance',tick)
      stats.commands++
    }
    for(const g of groups){
      const {state:s,side,line,lost,row}=g
      const chief=g.members.find(a=>a.pid===s.leader&&a.hp)
      if(!chief){
        const next=line[0]??g.members.find(a=>a.hp)
        if(next){
          s.leader=next.pid;s.changes++;stats.reliefs++
        }else s.leader=null
      }
      const strength=line.length+lost
      const shock=s.changes?18:0
      s.spirit=clamp(side.morale-Math.floor(70*lost/Math.max(4,strength))-shock,0,100)
      const retreat=side.order==='withdraw'||s.spirit<25
      if(retreat){
        if(s.order!=='withdraw')stats.withdrawals++
        phase(s,'withdraw',tick)
      }else if(s.order==='withdraw'&&tick-s.since<90)continue
      else if(side.order==='hold')phase(s,'hold',tick)
      else if(row.arm==='horse'){
        if(s.order==='charge'&&tick-s.since>=105)phase(s,'regroup',tick)
        else if(s.order==='regroup'&&tick-s.since>=78)phase(s,'flank',tick)
        else if(s.order==='flank'&&tick-s.since>=65){phase(s,'charge',tick);stats.charges++}
        else if(!['charge','regroup','flank'].includes(s.order))phase(s,'flank',tick)
      }else if(row.arm==='gun'||row.arm==='bow')phase(s,'cover',tick)
      else phase(s,s.leader===focus.pid?'escort':'advance',tick)
    }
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
      flags[k]=(a.hp?Alive:0)|(a.active?Line:0)|(a.detail?Personal:0)|(a.aim!=null?Busy:0)|(close?Near:0)
      if(a.active&&a.hp&&!a.detail)grid.add(a.x,a.z,k)
      c.target[k]=-1
    }
  }
  function stations(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],a=ranks[k],g=groups[c.group[k]],s=g.state
      const sign=direction(a.team),file=c.slot[k],row=Math.floor(file/5)
      const lateral=(file%5===0?0:(file%2?1:-1)*Math.ceil(file%5/2))
      const home=a.home,axis=c.axis[k]
      let x=axis*.6+lateral*1.35,z=sign*(1-row*1.5),speed=3.45
      switch(s.order){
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
      c.atX[k]=clamp(x,-25,25);c.atZ[k]=clamp(z,-26,26);c.speed[k]=speed
    }
  }
  function radius(k){
    const {order}=groups[c.group[k]].state,a=ranks[k]
    if(order==='withdraw'||order==='regroup'||order==='flank')return 0
    if(a.role===4)return 38
    if(a.role===2)return 42
    return order==='escort'?4.5:order==='hold'?4:order==='charge'?16:10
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
    return d+lateral*lateral*.7+(a.mark===j?-2:0)
  }
  function retarget(_,ids,i,end){
    for(;i<end;i++){
      const k=ids[i],r=radius(k)
      if(!r)continue
      let best=Infinity,chosen=-1
      const prior=c.target[k]
      if(prior>=0)c.claimed[prior]--
      stats.targets++
      grid.visit(c.x[k],c.z[k],r,j=>{
        stats.candidates++
        const cost=score(k,j,r)+c.claimed[j]*12
        if(cost<best||cost===best&&j<chosen){best=cost;chosen=j}
      })
      if(chosen>=0)c.claimed[chosen]++
      c.target[k]=chosen
    }
  }
  function instruction(a,dt){
    const i=a.id,j=c.target[i],g=groups[c.group[i]],b=points[j]
    a.mark=j<0?null:j
    // Stop chasing a target outside the company's leash. Ranged units
    // dress their line first, then fire from their own file.
    const ranged=a.role===4||a.role===2
    const away=range2(c.x[i]-c.atX[i],c.z[i]-c.atZ[i])
    if(b&&(!ranged||away<9)){
      const close=range2(c.x[i]-c.x[j],c.z[i]-c.z[j])<7
      if(close||away<64||ranged||g.state.order==='charge'){
        a.target=b
        return false
      }
    }
    if(away>.36){
      actions.move(a,c.atX[i],c.atZ[i],c.speed[i],dt)
      a.want=a.role===3?'pike':a.role===1?'charge':'run'
    }else{
      a.yaw=a.team?0:Math.PI
      a.want=a.role===1?'pike':'ready'
    }
    return true
  }
  function step(tick,available){
    if(!stats.commands||tick%15===0){
      command(tick)
      fillFrontage(available)
    }
    grid.clear()
    c.claimed.fill(0)
    all(tick,snapshot)
    for(const g of groups){
      let slot=0,left=0,right=0
      for(const a of g.members)if(a.active&&a.hp&&!a.detail){
        c.slot[a.id]=g.state.order==='escort'?(a.home<0?left++:right++):slot++
      }
    }
    troops(tick,stations)
    troops(tick,(_,ids,i,end)=>{
      for(;i<end;i++){
        const k=ids[i],a=ranks[k],r=radius(k)
        if(a.mark!=null&&r&&Number.isFinite(score(k,a.mark,r))){
          c.target[k]=a.mark;c.claimed[a.mark]++
        }
      }
    })
    near(tick,retarget,{period:3})
    far(tick,retarget,{period:9})
    const decide=formationStep({mode:1,companies:instruction,roster:ranks,champion:focus,tick,time:tick/30},
      {...actions,locked:()=>false})
    // Resolve movement and start attacks only after every decision has read
    // the same spatial snapshot. Recovery, impacts and flight run every tick.
    troops(tick,(_,ids,i,end)=>{
      for(;i<end;i++){
        const a=ranks[ids[i]]
        if(a.aim!=null||!a.hp)continue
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
    return s.leader!==a.pid&&s.order!=='withdraw'
  }
  return {step,canTransfer}
}

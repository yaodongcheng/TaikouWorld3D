import {createSpatialGrid} from '@astra/engine/navigation'
import {applyDamage} from './exchange.mjs'
import {fighter} from './melee.mjs'
import {fieldEquipment} from './armory.mjs'

// Army time is in 30 Hz ticks. Durations and contact frames use the 60 Hz
// source timeline. Target IDs survive JSON, render tiers never enter the save.
const strikes={cut:[28,120,1.9,2],stab:[36,120,2.65,2],bow:[62,224,43,1],volley:[3,171,39,3]}
const roles={spear:1,bow:2,horse:3,gun:4}
const clamp=(x,n)=>Math.max(-n,Math.min(n,x))
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const idle=a=>!a.cut&&!a.wind&&!a.swing&&!a.hit&&!a.roll&&!a.broken&&!a.block&&!a.push
const armName={spear:'足轻',bow:'足轻（弓）',horse:'骑兵',gun:'铁炮'}

export function fieldArmy(front,columns,people,formation,commandRanks){
  const old=front.army
  if(!old){
    const ranks=[]
    for(const {team,unit,rows} of columns){
      let order=0
      // Stagger the files, keeping the captains with their own formations.
      const files=[0,-10,0,10,-20,20]
      let vanguard=0
      const line=rows.flatMap(c=>c.members.map((pid,i)=>({pid,i,c})))
        .filter(({pid})=>people[pid])
      line.sort((a,b)=>Number(front.roster.includes(b.pid))-Number(front.roster.includes(a.pid))||
        a.i-b.i||a.c.number-b.c.number)
      for(const {pid,i,c} of line){
        const role=roles[c.arm],detail=front.roster.includes(pid)
        let x=files[c.number]+(i%7-3)*(role===3?1.58:1.24)
        let z=(team?-1:1)*(9+Math.floor(i/7)*1.65+(role===2||role===4?4:0))
        // Keep both army commanders under their standards. The player's
        // own files enter alongside the close escort, not behind the camera.
        const command=c.leader===pid&&c.number===1
        if(command){x=files[c.number];z=team?-24:24}
        const escort=!team&&c.members.includes(front.actors[0].id)&&!detail&&role===1&&vanguard<4
        if(escort){
          x=(vanguard%2?1:-1)*(3.7+Math.floor(vanguard/2)*1.25)
          z=2+Math.floor(vanguard/2)*1.35
          vanguard++
        }
        ranks.push({pid,id:ranks.length,team,unit,number:c.number,role,captain:c.leader===pid,
          command,escort,standard:escort&&vanguard===1,
          hp:people[pid].hp,x,z,y:0,yaw:team?0:Math.PI,home:x,detail,
          order:order++,active:detail,clip:'ready',frame:(order*37)%130,mark:null})
      }
    }
    front.army={ranks,tick:0,shots:[],moves:0,contacts:0}
  }
  const army=front.army,{ranks}=army
  const byId=new Map(ranks.map(a=>[a.pid,a]))
  const focus=byId.get(front.actors[0].id)
  const squad=columns[0].rows.find(c=>c.members.includes(focus.pid))
  front.bounds={minX:-25,maxX:25,minY:-27,maxY:27}
  front.labels.arm=armName[squad.arm]
  const grid=createSpatialGrid(3)
  function copyNear(){
    for(const b of front.actors){
      const a=byId.get(b.id)
      a.hp=b.hp;a.x=b.x;a.z=-b.y;a.yaw=Math.PI-b.dir
    }
  }
  copyNear()
  function deploy(){
    for(const col of columns){
      const available=formation(col,front.start+Math.floor(front.t))
      let slots=col.width
      const own=ranks.filter(a=>a.team===col.team)
      for(const a of own)if(a.active&&a.hp)slots--
      for(const a of own)if(a.escort&&!a.active&&slots>0&&a.hp){a.active=true;slots--}
      slots=Math.min(slots,available-own.filter(a=>a.active).length)
      for(const a of own)if(!a.active&&!a.command&&a.hp&&(a.escort||a.order<available)&&slots>0){
        a.active=true;slots--
      }
    }
  }
  function move(a,x,z,s,dt){
    const d=Math.hypot(x-a.x,z-a.z)
    if(d<.01)return
    const step=Math.min(s*dt,d)/d
    a.yaw=Math.atan2(x-a.x,z-a.z)
    a.x+=(x-a.x)*step;a.z+=(z-a.z)*step
  }
  function engage(a,b,key){
    a.want=key;a.yaw=angle(a,b);a.aim=b.id;a.frame=0
  }
  function damage(a,b,power){
    if(!a||!b?.hp||b.detail||!b.active||a.team===b.team)return
    if(applyDamage(b,power))army.contacts++
    if(!b.hp){b.clip='fallBack';b.frame=0;b.mark=null;delete b.aim}
  }
  function advanceStrike(a){
    const [event,end,reach,power]=strikes[a.clip]
    const b=ranks[a.aim]
    if(a.frame<event&&a.frame+2>=event&&b?.hp&&!b.detail&&range(a,b)<=reach){
      if(a.role===2||a.role===4){
        const life=Math.ceil(30*range(a,b)/(a.role===2?25:65))
        army.shots.push({source:a.id,target:b.id,x:a.x,z:a.z,tx:b.x,tz:b.z,age:0,life:Math.max(1,life),power})
      }else if(Math.cos(angle(a,b)-a.yaw)>.35)damage(a,b,power)
    }
    a.frame+=2
    if(a.frame>=end){a.clip='ready';a.frame=0;delete a.aim}
  }
  function nearby(combat){
    // Never steal a live attack or projectile target from either solver.
    for(let i=1;i<front.actors.length;i++){
      const actor=front.actors[i],out=byId.get(actor.id)
      if(!out.hp){
        out.down=(out.down||0)+1
        if(out.down<25)continue
      }else if(!idle(actor)||range(out,focus)<6||actor.hit)continue
      let incoming,nearest=out.hp?range(out,focus)-2:Infinity
      for(const a of ranks){
        if(people[a.pid].weapon!=='katana'||a.standard||!a.hp||a.team!==out.team||a.detail||!a.active||a.role!==1||a.aim!=null||a.captain)continue
        const d=range(a,focus)
        if(d>=nearest||army.shots.some(s=>s.target===a.id)||ranks.some(b=>b.aim===a.id))continue
        incoming=a;nearest=d
      }
      if(!incoming)continue
      const a=incoming,p=people[a.pid],b=fighter(a.pid,actor.side,a.x,-a.z,p.max)
      b.dir=Math.PI-a.yaw;b.hp=a.hp;b.equipment=fieldEquipment(p)
      for(const key of ['stamina','medicine','stance'])b[key]=a.body?.[key]??p[key]
      out.body={stamina:actor.stamina,medicine:actor.medicine,stance:actor.stance}
      out.detail=false;out.clip=out.hp?'ready':'fallBack';out.frame=out.hp?0:50
      a.detail=true;a.mark=null;army.moves++
      front.actors[i]=b;front.roster[i]=b.id
      combat.replace?.(front.actors,i)
    }
  }
  function step(combat){
    copyNear()
    if(front.combatTick%2)return
    const tick=++army.tick
    if(tick===1||tick%15===0)deploy()
    for(const s of army.shots)if(++s.age>=s.life){
      const b=ranks[s.target]
      if(Math.hypot(b.x-s.tx,b.z-s.tz)<1.45)damage(ranks[s.source],b,s.power)
    }
    army.shots=army.shots.filter(s=>s.age<s.life)
    const live=ranks.filter(a=>a.active&&a.hp)
    const decide=commandRanks({roster:live,champion:focus,tick,time:tick/30},
      {move,engage,locked:()=>false})
    grid.clear()
    for(const a of ranks){
      if(a.detail){if(a.hp)grid.add(a.x,a.z,a);continue}
      if(!a.hp){a.frame=Math.min(a.frame+2,159);continue}
      if(!a.active){a.frame+=2;continue}
      if(a.aim!=null)advanceStrike(a)
      else{
        a.want='ready'
        a.target=ranks[a.mark]
        if(a.target?.detail)a.target=null
        decide(a,1/30)
        a.mark=a.target?.id??null
        delete a.target
        a.frame=a.clip===a.want?a.frame+2:a.aim==null?(a.id*31)%60:0;a.clip=a.want
        delete a.want
      }
      grid.add(a.x,a.z,a)
    }
    for(const a of live)if(!a.detail&&a.hp){
      grid.visit(a.x,a.z,2,b=>{
        if(a===b||!b.hp)return
        const d=range(a,b),r=b.detail?1.4:a.role===3||b.role===3?1.32:.94
        if(d<r&&d>.0001){
          const k=(r/d-1)*(b.detail?.84:.36)
          a.x+=(a.x-b.x)*k;a.z+=(a.z-b.z)*k
        }
      })
      a.x=clamp(a.x,26);a.z=clamp(a.z,27)
    }
    if(tick%4===0&&focus.hp)nearby(combat)
  }
  return {step,copyNear}
}

import {createSpatialGrid} from '@astra/engine/navigation'
import {applyDamage,landProjectile} from './exchange.mjs'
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

export function fieldArmy(front,columns,people,formation,commandRanks,site){
  const old=front.army
  const reverse=!!columns[0].post
  if(!old){
    const ranks=[]
    for(const {team,unit,rows,commander} of columns){
      let order=0
      let guards=0
      const north=reverse?!team:!!team
      const post=north?(site?.standard??columns[team].post??{x:-10,z:-24}):{x:-10,z:24}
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
        let z=(north?-1:1)*(9+Math.floor(i/7)*1.65+(role===2||role===4?4:0))
        // Keep both army commanders under their standards. The player's
        // own files enter alongside the close escort, not behind the camera.
        const command=commander?commander===pid:c.leader===pid&&c.number===1
        if(command)({x,z}=post)
        // An enlisted fighter enters in their own file, even in close detail.
        if(!team&&detail&&c.members.includes(front.actors[0].id)&&c.leader!==front.actors[0].id){
          const actor=front.actors.find(a=>a.id===pid)
          actor.x=x;actor.y=-z
        }
        const guard=commander&&c.leader===commander&&role===1&&!command&&!detail&&guards<2
          ?(++guards===1?-1:1):0
        if(guard){x=post.x+guard*1.8;z=post.z+(north?3:-3)}
        const escort=!team&&!guard&&c.members.includes(front.actors[0].id)&&!detail&&role===1&&vanguard<4
        if(escort){
          x=(vanguard%2?1:-1)*(3.7+Math.floor(vanguard/2)*1.25)
          z=north?post.z+4+Math.floor(vanguard/2)*1.35:2+Math.floor(vanguard/2)*1.35
          vanguard++
        }
        ranks.push({pid,id:ranks.length,team,unit,number:c.number,role,captain:c.leader===pid,
          command,guard,escort,standard:escort&&vanguard===1,
          hp:people[pid].hp,x,z,y:0,yaw:north?0:Math.PI,home:x,detail,
          order:order++,active:detail,clip:'ready',frame:(order*37)%130,mark:null})
      }
    }
    front.army={ranks,tick:0,shots:[],moves:0,contacts:0}
  }
  const army=front.army,{ranks}=army
  // An old flat-field save may put a fighter inside a cart or a curtain.
  // Only relocate obstructed positions, never reset the encounter or timers.
  if(site){
    for(const a of front.actors){
      const p=site.place(a.x,-a.y)
      a.x=p.x;a.y=-p.z
    }
    for(const a of ranks)if(!a.detail)Object.assign(a,site.place(a.x,a.z))
  }
  const byId=new Map(ranks.map(a=>[a.pid,a]))
  let focus=byId.get(front.actors[0].id)
  const chief=ranks.find(a=>a.command&&a.team!==focus.team)
  const squad=columns[0].rows.find(c=>c.members.includes(focus.pid))
  front.bounds={minX:-25,maxX:25,minY:-27,maxY:27}
  front.labels.arm=armName[squad.arm]
  const grid=createSpatialGrid(3)
  function copyNear(){
    for(const b of front.actors){
      const a=byId.get(b.id)
      if(a===chief&&b.hp<a.hp&&b.hp&&b.hit)chief.struckAt=army.tick
      // Keep the finisher on the stable rank even after the camera slot rotates.
      if(!b.hp&&b.downedBy)a.downedBy=b.downedBy
      a.hp=b.hp;a.x=b.x;a.z=-b.y;a.yaw=Math.PI-b.dir
    }
    // Freeze the witnesses at the actual blow, not at the later muster.
    // Ranks that arrive after this tick cannot testify to it.
    if(chief?.detail&&!chief.hp&&!army.loss){
      const victim=front.actors.find(b=>b.id===chief.pid)
      const witnesses=ranks.filter(a=>a.active&&a.hp&&range(a,chief)<=16&&
        (!site||site.clear(a,chief))).map(a=>a.pid)
      army.loss={victim:chief.pid,by:victim?.downedBy,tick:army.tick,witnesses}
    }
  }
  copyNear()
  function move(a,x,z,s,dt){
    if(site)({x,z}=site.steer(a,a.x,a.z,x,z,army.tick))
    const d=Math.hypot(x-a.x,z-a.z)
    if(d<.01)return
    const step=Math.min(s*dt,d)/d
    a.yaw=Math.atan2(x-a.x,z-a.z)
    const u=a.x+(x-a.x)*step,v=a.z+(z-a.z)*step
    if(site)Object.assign(a,site.slide(a.x,a.z,u,v))
    else{a.x=u;a.z=v}
  }
  function engage(a,b,key){
    if(site&&!site.clear(a,b)&&key!=='bow'&&key!=='volley'){
      move(a,b.x,b.z,3.65,1/30)
      a.want='run'
      return
    }
    a.want=key;a.yaw=angle(a,b);a.aim=b.id;a.frame=0
    if(key==='stab')ranks[b.id].lastThreat=army.tick*2
  }
  function damage(a,b,power,shot){
    if(!a||!b?.hp||b.detail||!b.active||a.team===b.team)return
    if(applyDamage(b,power))army.contacts++
    let fall='fallBack'
    if(shot){
      // Remember the incoming direction, not a live reference to the archer.
      const d=Math.hypot(shot.tx-shot.x,shot.tz-shot.z)||1
      const dx=(shot.tx-shot.x)/d,dz=(shot.tz-shot.z)/d
      b.impact={tick:army.tick,x:b.x,z:b.z,dx,dz}
      const along=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw)
      if(b.role!==3){
        if(Math.abs(along)<.65)fall='fallSide'
        else if(along>0)fall='fallForward'
        if(b.hp&&b.aim==null&&b.clip!=='hurt'){
          b.clip='hurt';b.frame=0;b.mark=null
        }
      }
    }
    if(!b.hp){b.downedBy=a.pid;delete b.intent;b.clip=fall;b.frame=0;b.mark=null;delete b.aim}
  }
  // Freeze occupied ground before anyone moves. A bow clears the middle
  // of its arc. A gun requires a clear lane throughout. Test again on release.
  const bodies=ranks.map(a=>({id:a.id,team:a.team}))
  function clearShot(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz
    if(len2<16)return false
    if(site&&!site.clear(a,b,a.role===2?Math.ceil(30*Math.sqrt(len2)/25)/12:0))return false
    let clear=true
    grid.visit(a.x,a.z,4.5,p=>{
      if(p.team!==a.team&&Math.hypot(a.x-p.x,a.z-p.z)<4.5)clear=false
    })
    if(!clear)return false
    grid.visit((a.x+b.x)/2,(a.z+b.z)/2,Math.sqrt(len2)/2+.6,p=>{
      if(!clear||p.id===a.id||p.team!==a.team)return
      const t=((p.x-a.x)*dx+(p.z-a.z)*dz)/len2
      if(t<=0||t>=1||a.role===2&&t>.18&&t<.82)return
      if(Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)<.55)clear=false
    })
    return clear
  }
  function advanceStrike(a){
    const [event,end,reach,power]=strikes[a.clip]
    const b=ranks[a.aim]
    if(a.frame<event&&a.frame+2>=event&&b?.hp&&!b.detail&&range(a,b)<=reach){
      if(a.role===2||a.role===4){
        if(!clearShot(a,b)){
          army.blockedReleases=(army.blockedReleases??0)+1
          delete a.aim;a.clip='ready';a.frame=0
          return
        }
        const life=Math.ceil(30*range(a,b)/(a.role===2?25:65))
        if(a.role===4)a.muzzle={tick:army.tick,x:a.x+Math.sin(a.yaw),z:a.z+Math.cos(a.yaw)}
        army.shots.push({source:a.id,target:b.id,targetId:b.id,x:a.x,z:a.z,tx:b.x,tz:b.z,age:0,life:Math.max(1,life),power})
      }else if(Math.cos(angle(a,b)-a.yaw)>.35&&(!site||site.clear(a,b)))damage(a,b,power)
    }
    a.frame+=2
    if(a.frame>=end){a.clip='ready';a.frame=0;delete a.aim}
  }
  function nearby(combat){
    const exposed=chief?.hp&&!chief.detail&&range(chief,focus)<7&&(!site||site.clear(chief,focus))&&
      chief.aim==null&&!army.shots.some(s=>s.target===chief.id)&&!ranks.some(a=>a.aim===chief.id)
    // Never steal a live attack or projectile target from either solver.
    for(let i=1;i<front.actors.length;i++){
      const actor=front.actors[i],out=byId.get(actor.id)
      // Keep the commander in the same slot through the end of combat.
      // A fallen commander must still be in the named casualty ledger.
      if(out.command||reverse&&actor.pressLeader&&out.hp)continue
      const challenge=exposed&&!chief.detail&&out.team===chief.team
      if(!out.hp){
        out.down=(out.down||0)+1
        if(out.down<25)continue
      }else if(!idle(actor)||range(out,focus)<(challenge?4:6)||
        front.actors.some(q=>q.hp&&q.pursuit===out.pid&&(q.wind||q.swing)))continue
      let incoming=challenge?chief:null,nearest=out.hp?range(out,focus)-2:Infinity
      if(!challenge)for(const a of ranks){
        if(people[a.pid].weapon!=='katana'||a.standard||!a.hp||a.team!==out.team||a.detail||!a.active||a.role!==1||a.aim!=null||a.captain||!ai.canTransfer(a))continue
        const d=range(a,focus)
        if(d>=nearest||army.shots.some(s=>s.target===a.id)||ranks.some(b=>b.aim===a.id))continue
        incoming=a;nearest=d
      }
      if(!incoming)continue
      const a=incoming,p=people[a.pid],b=fighter(a.pid,actor.side,a.x,-a.z,p.max)
      b.dir=Math.PI-a.yaw;b.hp=a.hp;b.equipment=fieldEquipment(p)
      if(challenge){a.active=true;b.leader=true;b.pressLeader=focus.captain||focus.command}
      for(const key of ['stamina','medicine','stance'])b[key]=a.body?.[key]??p[key]
      // Timers use combat ticks, never render time or a fresh local clock.
      b.wait=Math.max(0,(a.readyAt??0)-front.combatTick)/60
      if(a.lastThreat!=null)b.lastThreat=a.lastThreat
      if(a.body?.defense)b.defense=a.body.defense
      b.rank=a.body?.rank??0
      b.rest=a.body?.rest??0
      b.pursuit=a.body?.pursuit??null
      delete a.body
      out.readyAt=front.combatTick+Math.ceil(actor.wait*60)
      if(actor.lastThreat!=null)out.lastThreat=actor.lastThreat
      if(actor.defense?.evadeAt)out.evadeAfter=Math.max(out.evadeAfter??0,Math.ceil(actor.defense.evadeAt/2))
      out.body={stamina:actor.stamina,medicine:actor.medicine,stance:actor.stance,
        rank:actor.rank??0,rest:actor.rest??0,pursuit:actor.pursuit??null,
        defense:actor.defense?{...actor.defense,readAttack:null}:null}
      out.detail=false;out.clip=out.hp?'ready':'fallBack';out.frame=out.hp?0:50
      a.detail=true;a.mark=null;delete a.intent;delete a.evadeUntil;army.moves++
      front.actors[i]=b;front.roster[i]=b.id
      combat.replace?.(front.actors,i)
    }
  }
  const ai=commandRanks(army,columns,focus,{move,engage,clearShot,visible:site?.clear,blocked:site?.blocked,
    controlled:()=>front.actors[0].id,
    winding:a=>a.frame<strikes[a.clip][0]})
  function syncOrders(){
    for(const b of front.actors){
      const a=byId.get(b.id)
      if(a===focus)continue
      b.formation=ai.directive(a)
      b.formation.evadeAt=(a.evadeAfter??0)*2
    }
  }
  syncOrders()
  // A listener must be present at emission. Moving into range later, changing
  // camera or resuming the fight cannot replay another person's experience.
  // Observe the close solver's real commitments. No extra attack, target
  // selection, or damage pass. Geometry here is in the fighter's XY plane.
  const clear=(a,b)=>!site||site.clear({x:a.x,z:-a.y},{x:b.x,z:-b.y})
  function threatened(enemy,limit){
    if(!enemy?.pursuit||enemy.side>=0||enemy.hit||enemy.broken||enemy.roll)return
    const ally=front.actors.find(a=>a.id===enemy.pursuit)
    if(!ally?.hp||ally.side<0||ally===front.actors[0])return
    const dx=ally.x-enemy.x,dy=ally.y-enemy.y,d=Math.hypot(dx,dy)
    if(!d||d>limit||dx*Math.sin(enemy.dir)+dy*Math.cos(enemy.dir)<d*.48||!clear(enemy,ally))return
    return ally
  }
  function onContact(a,b,result){
    const player=front.actors[0]
    const cut=a===player&&result.result==='hit'&&b.wind>0
    const block=b===player&&result.guarded&&a.swing>0
    if(!cut&&!block)return
    const enemy=cut?b:a,ally=threatened(enemy,2.4)
    if(!ally||!clear(player,ally))return
    if(block){
      // Taking a blow to the side of an ally is not interposition.
      const dx=ally.x-enemy.x,dy=ally.y-enemy.y,u=player.x-enemy.x,v=player.y-enemy.y
      const t=(dx*u+dy*v)/(dx*dx+dy*dy)
      if(t<=0||t>=1||Math.hypot(u-t*dx,v-t*dy)>.62)return
    }
    const list=army.interventions??=[]
    list.push({tick:front.combatTick,by:player.id,ally:ally.id,enemy:enemy.id,kind:cut?'interrupt':'block'})
  }
  function nearbyFight(){
    const side=army.sides[focus.team]
    const file=side.companies.find(c=>c.number===focus.number)
    if(!focus.hp||file?.manual||file?.leader===focus.pid||
       [side.order,file?.order].some(order=>['withdraw','regroup','hold'].includes(order)))return
    let best
    for(const enemy of front.actors){
      if(!enemy.hp)continue
      const ally=threatened(enemy,4.5)
      if(!ally||ally.hit||enemy.block)continue
      // A stale pursuit id during recovery, guarding or circling isn't a charge.
      const closing=enemy.dx*(ally.x-enemy.x)+enemy.dy*(ally.y-enemy.y)
      if(!enemy.wind&&!enemy.swing&&(enemy.wait||!(closing>0)))continue
      const player=front.actors[0],d=Math.hypot(ally.x-player.x,ally.y-player.y)
      if(d>13||!clear(player,ally)||!clear(player,enemy))continue
      const score=d-(enemy.wind||enemy.swing?4:0)
      if(!best||score<best.score)best={ally,enemy,score}
    }
    return best
  }
  function visibleAlly(pid){
    const a=byId.get(pid)
    if(a?.active&&a.hp&&a!==focus&&a.team===focus.team&&range(a,focus)<=16&&(!site||site.clear(focus,a)))
      return {x:a.x,y:-a.z}
  }
  function warn(tick){
    const incident=nearbyFight()
    if(!incident||incident.ally.hit)return
    const source=byId.get(incident.ally.id)
    if(source.command||army.calls?.some(e=>e.kind==='pressed'&&e.speaker===source.id))return
    ;(army.calls??=[]).push({team:source.team,kind:'pressed',tick,speaker:source.id,
      intruder:byId.get(incident.enemy.id).id})
  }
  function overhear(start){
    const listener=byId.get(front.actors[0].id),heard=army.heard
    const live=new Map()
    function keep(index,fresh){
      const event=army.calls[index],speaker=ranks[event.speaker]
      if(fresh&&(speaker===listener||range(speaker,listener)>16||site&&!site.clear(speaker,listener)))return
      if(!speaker.hp||army.tick-event.tick>=84||speaker.impact?.tick>=event.tick||
        event.intruder!=null&&!ranks[event.intruder].hp||
        front.actors.some(a=>a.id===speaker.pid&&a.hit))return
      if(fresh)event.recipient=listener.id
      live.set(event.speaker,index)
    }
    if(listener?.hp){
      if(heard?.listener===listener.id){
        keep(heard.index,false)
        for(const i of heard.others??[])keep(i,false)
      }
      for(let i=start;i<army.calls.length;i++)keep(i,true)
    }
    // One line per speaker. The direct challenge gets first choice of
    // screen space, but never erases another soldier's warning.
    const priority=i=>Number(army.calls[i].intruder===listener.id)
    const [index,...others]=[...live.values()].sort((a,b)=>priority(b)-priority(a)||b-a)
    if(index==null)delete army.heard
    else{
      army.heard={index,listener:listener.id}
      if(others.length)army.heard.others=others
    }
  }
  function step(combat){
    copyNear()
    if(front.combatTick%2)return
    const tick=++army.tick
    for(const s of army.shots)if(++s.age>=s.life){
      const b=ranks[s.target]
      s.targetId??=s.target
      if(landProjectile(s,s.age,b,1.45))damage(ranks[s.source],b,s.power,s)
    }
    army.shots=army.shots.filter(s=>s.age<s.life)
    grid.clear()
    for(const a of ranks)if(a.hp&&a.active){
      const p=bodies[a.id]
      p.x=a.x;p.z=a.z
      grid.add(p.x,p.z,p)
    }
    for(const a of ranks){
      if(a.detail)continue
      if(!a.hp){a.frame=Math.min(a.frame+2,159);continue}
      if(a.aim!=null)advanceStrike(a)
    }
    const first=army.calls?.length??0
    ai.step(tick,columns.map(col=>formation(col,front.start+Math.floor(front.t))))
    if(!focus.captain&&!focus.command&&tick%6===0)warn(tick)
    if(army.heard||army.calls?.length>first)overhear(first)
    grid.clear()
    for(const a of ranks)if(a.active&&a.hp)grid.add(a.x,a.z,a)
    for(const a of ranks)if(a.active&&!a.detail&&a.hp){
      grid.visit(a.x,a.z,2,b=>{
        if(a===b||!b.hp)return
        const d=range(a,b),r=b.detail?1.4:a.role===3||b.role===3?1.32:.94
        if(d<r&&d>.0001){
          const k=(r/d-1)*(b.detail?.84:.36)
          const x=a.x+(a.x-b.x)*k,z=a.z+(a.z-b.z)*k
          if(site)Object.assign(a,site.slide(a.x,a.z,x,z))
          else{a.x=x;a.z=z}
        }
      })
      const x=clamp(a.x,26),z=clamp(a.z,27)
      if(site)Object.assign(a,site.place(x,z))
      else{a.x=x;a.z=z}
    }
    if(tick%4===0&&focus.hp)nearby(combat)
    syncOrders()
  }
  function escape(){
    const camp=columns[chief?.team]?.post
    if(!camp||!chief.hp||army.sides[chief.team].breakoutAt==null||
        chief.z>camp.rear||Math.abs(chief.x-camp.x)>camp.width/2)return
    const witnesses=ranks.filter(a=>a.active&&a.hp&&a.team===focus.team&&range(a,chief)<=16&&
      (!site||site.clear(a,chief))).map(a=>a.pid)
    return {leader:chief.pid,witness:witnesses[0],witnesses}
  }
  function issue(kind,point,number){
    if(front.outcome||front.actors[0].id!==focus.pid||!ai.issue(kind,point,number))return false
    syncOrders()
    return true
  }
  function refocus(){
    const next=byId.get(front.actors[0].id)
    ai.refocus(next)
    focus=next
    syncOrders()
  }
  return {step,copyNear,escape,issue,refocus,onContact,nearbyFight,visibleAlly,roster:ai.roster,preview:ai.preview,company:()=>front.outcome||front.actors[0].id!==focus.pid?null:ai.company()}
}

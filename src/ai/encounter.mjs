import {defenseMemory,readWindup,regrouping} from './tactics.mjs'
import {drain} from '../combat/exchange.mjs'

const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const face=(a,b)=>Math.atan2(b.x-a.x,b.y-a.y)

// Both sides observe the same roster. They never receive the player's input.
export function stepOpponents(p,others,roster,age,dt,{move,evade,nearest,visible,site}){
  // Snapshot windups before anyone chooses a new action. A later roster
  // position must not grant an extra tick of foresight.
  for(const a of others){
    if(!a.wind){a.telegraph=null;continue}
    const motion=a.telegraph??={attack:true,heavy:false,on:12}
    motion.frame=(1-a.wind/(a.side<0?.68:.86))*11+2
  }
  for(const a of others){
    if(!a.hp||a.hit||a.broken){a.block=false;a.guardTime=0;continue}
    if(a.roll){move(a,dt*6*Math.sin(a.rollDir),dt*6*Math.cos(a.rollDir));continue}
    const other=nearest(a),prior=roster.find(q=>q.id===a.pursuit&&q.hp)
    const b=a.pressLeader&&p.hp?p:prior&&other&&distance(a,prior)<distance(a,other)+.3?prior:other
    if(!b){a.block=false;a.guardTime=0;continue}
    a.pursuit=b.id
    if(a.block){
      a.guardTime+=dt
      if(Math.round(a.guardTime*60)<=(a.guardDuration??23)&&a.stamina>0&&distance(a,b)<2.8)continue
      a.block=false;a.guardTime=0;a.wait=Math.max(a.wait,.1)
    }
    const memory=a.defense??=defenseMemory(a.rank??0)
    memory.stamina=a.stamina
    memory.regroup=regrouping(memory.regroup,a.stamina,memory.profile.reserve)
    const visibleAction=b.cut||b.telegraph
    if(visibleAction&&!a.wind&&!a.swing){
      const clear=Math.cos(face(a,b)-a.dir)>Math.cos(1.2)&&(visible?.(a,b)??true)
      // A short encounter must leave time to react before the final wound.
      const threshold=visibleAction.stance===3000?1:visibleAction.id!=null?2:
        Math.min(memory.profile.guard,Math.max(1,a.max-1))
      const response=readWindup(memory,{action:visibleAction},distance(a,b),age,clear,threshold)
      if(response==='sidestep'){
        evade(a,face(a,b)+(memory.reads%2?1:-1)*Math.PI/2)
        continue
      }
      if(response==='guard'){
        // Infantry tells run more slowly than stance clips. Cover the
        // remaining windup without extending the timed deflection window.
        a.guardDuration=23+Math.ceil(b.wind/dt)
        a.block=true;a.guardTime=dt
        continue
      }
    }
    if(a.wind>0){
      a.wind=Math.max(0,a.wind-dt)
      if(!a.wind){a.wait=1.05;a.swing=.36}
    }else if(!a.swing){
      a.dir=face(a,b)
      if(site&&!visible(a,b)){
        const next=site.steer(a,a.x,-a.y,b.x,-b.y,age)
        a.dir=Math.atan2(next.x-a.x,-next.z-a.y)
        move(a,Math.sin(a.dir)*dt*1.65,Math.cos(a.dir)*dt*1.65,true)
        continue
      }
      // In a confined field, clear a comrade's windup before committing
      // another weapon. Use the actual shared target, never its input.
      const partner=site&&!memory.regroup&&others.find(q=>q!==a&&q.side===a.side&&q.hp&&
        q.wind>0&&!q.hit&&!q.broken&&q.pursuit===b.id)
      if(partner&&distance(a,b)<3.2){
        const angle=face(b,partner),offset=face(b,a)-angle
        const wing=Math.abs(Math.sin(offset))<.01?(a.id<partner.id?-1:1):Math.sign(Math.sin(offset))
        const side=angle+wing*1.38
        // Keep a clear lane in front of the weapon. A flanker already
        // outside that lane waits there rather than circling the victim.
        if(Math.cos(offset)>.38||distance(a,b)<1.55){
          const bearing=Math.cos(offset)>.38?side:angle+offset
          const x=b.x+Math.sin(bearing)*2.18-a.x,y=b.y+Math.cos(bearing)*2.18-a.y
          const step=Math.min(1,dt*2.35/Math.max(.01,Math.hypot(x,y)))
          move(a,x*step,y*step,true)
        }
        continue
      }
      if(memory.regroup){
        if(distance(a,b)<2.12)move(a,-Math.sin(a.dir)*dt*1.65,-Math.cos(a.dir)*dt*1.65,true)
      }else if(distance(a,b)>1.55){
        const v=Math.min(distance(a,b)-1.55,dt*(a.side<0?2.05:1.25))
        move(a,Math.sin(a.dir)*v,Math.cos(a.dir)*v,true)
      }else if(!a.wait&&(visible?.(a,b)??true)){
        drain(a,12)
        a.wind=a.side<0?.68:.86
      }
    }
  }
}

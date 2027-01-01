import {selectOpponent,searchDue} from '../combat/spatial.mjs'

// One immutable set of environmental inputs per 30 Hz step. The host
// owns the live actors and commits movement, animation and attack events.
const pi=Math.PI
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export function chooseThreat(roster,champion,current,allowed,enemyAlive,{free,locked,canReach}){
 if(current?.hp&&locked(current))return current
 if(!allowed)return null
 let best=enemyAlive?2.3:4,challenger=null
 for(const a of roster){
  if(a.hp&&a.team&&a.role<2&&!a.y&&free(a)&&!locked(a)&&canReach(a)){
   const d=dist(a,champion)
   if(d<best){best=d;challenger=a}
  }
 }
 return challenger
}

export function formationStep({mode,roster,champion,challenger,tick,time,gateHP,gateTarget,lanes,routes,battleStats,companies=false},
                              {locked,engage,march,move,commit,cartZ,bridge,rampX}){
 function wallAction(a,dt){
  const b=a.target
  if(searchDue(a,champion,tick,14)||!b?.onWall)seek(a)
  const enemy=a.target
  if(enemy&&enemy.onWall&&dist(a,enemy)<(a.team?9:6)){
   if(dist(a,enemy)>[1.46,2.1][a.role])march(a,enemy.x,enemy.z,2.45,dt)
   else engage(a,enemy,a.role?'stab':'cut')
   return
  }
  if(a.team){a.want=a.role?'pike':'ready';return}
  const x=a.zone+(a.lane%2?.73:-.73)
  if(Math.hypot(x-a.x,a.z+1.82)>.15) {march(a,x,-1.82,2.35,dt);return}
  const lane=lanes[a.lane]
  if(lane.exit>time){a.want=a.role?'pike':'ready';return}
  lane.exit=time+.39
  a.x=x;a.onWall=false;a.phaseName='descend';a.progress=0;a.target=null
 }
 function assault(a,dt){
  const track=a.route==='tower',x=routes[a.lane],lane=lanes[a.lane]
  if(a.phaseName==='line'){
   const z=(track?cartZ()+8.6:4.76)+a.slot*1.12
   if(a.z>z+.06){march(a,x,z,3.64,dt);return}
   a.want=a.role?'pike':'ready';a.yaw=pi
   if(a.slot||time<lane.next||track&&bridge()<1)return
   lane.next=time+(track?.64:1.11)
   a.phaseName=track?'ramp':'climb';a.progress=0
  }
  a.progress+=dt
  const p=a.progress
  a.x=x;a.yaw=pi
  if(track){
   // Rear stair, upper platform and hinged bridge.
   a.z=Math.max(1.23,15.6-2.95*p)
   a.y=clamp(15.6-a.z,0,6)
   a.want=a.y<6?'walk':'run'
   if(a.z>1.24)return
  }else{
   // P3661 start, alternating handholds, then the wall-top exit.
   const cycle=28/60,u=p-50/60
   if(u<0){
    a.want='reach';a.y=.95*p/(50/60)
   }else if(u<5*cycle){
    a.want=(Math.floor(u/cycle)%2)?'climbR':'climbL'
    a.y=.95+u/cycle*.82
   }else{
    const q=clamp((u-5*cycle)/1.5,0,1)
    a.want='crest';a.y=5.05+.95*Math.min(1,q*1.8)
    a.z=3.13-1.89*q*q*(3-2*q)
    if(q<1)return
   }
   if(a.want!=='crest'){a.z=4.76-a.y*.322;return}
  }
  a.onWall=true;a.y=6;a.phaseName='wall';a.zone=rampX(x);a.target=null
  battleStats[a.route]++
 }
 function siegeAction(a,dt){
  if(a.onWall&&a.role<2){wallAction(a,dt);return true}
  if(a.phaseName==='descend'){
   a.progress+=dt
   const p=clamp(a.progress/2.65,0,1)
   a.y=6*(1-p);a.z=-1.82-7.3*p;a.want='walk';a.yaw=pi
   if(p>=1){a.phaseName='inside';a.target=null;battleStats[a.route+'Inside']++}
   return true
  }
  if(a.phaseName&&a.phaseName!=='inside'&&!a.onWall){assault(a,dt);return true}
  if(a.role===2)return false
  if(a.team){
   // Reserve the inner courtyard instead of steering the garrison into the closed gate.
   if(gateHP&&!(battleStats.towerInside+battleStats.ladderInside)){
    a.want=a.role?'pike':'ready';return true
   }
   if(gateHP&&(!a.target||a.target.z>0)){seek(a);if(!a.target){a.want='ready';return true}}
  }else if(a.route==='gate'&&gateHP){
   a.target=gateTarget
   if(a.z>(a.role===1?4.84:3.94))march(a,(a.file-3.5)*.89,3.85,3.35,dt)
   else engage(a,gateTarget,a.role?'stab':'cut')
   return true
  }else if(a.route==='reserve'&&(gateHP||time<19)){
   a.want='pike';return true
  }else if(a.z> -3.25&&(a.route==='gate'||a.route==='reserve')){
   const tx=a.route==='reserve'?Math.sign(a.x)*2.64:(a.file-3.5)*.89
   if(a.z>4.82||Math.abs(a.x)>3.48)march(a,tx,4.55,3.87,dt)
   else march(a,tx,-4,3.87,dt)
   return true
  }
  return false
 }
 function fieldAction(a,dt){
  // An already deployed column has its own frontage and facing. The lab's
  // timed opening charge and fixed firing line only apply to its own map.
  if(companies)return false
  if(a.role===4){
   a.want='aim';a.yaw=pi
   if(time>=a.cool&&a.clip!=='volley'){
    seek(a)
    if(a.target){commit(a,a.target,'volley');a.cool=time+3.81}
   }
   return true
  }
  if(a.team&&a.role===3&&a.z<5){
   move(a,a.home,8,6.88,dt);a.want='pike';return true
  }
  if(a.team&&a.role<2&&a.z<2){
   march(a,a.home,5,3.78,dt);return true
  }
  if(!a.team&&a.role<2&&time<5.35){a.want=a.role?'pike':'ready';return true}
  if(!a.team&&a.role===3&&time<3.6){a.want='pike';return true}
  return false
 }
 function threatScore(a,b){
   if(b.team===a.team)return Infinity
   if(companies&&(!b.active||b.detail||a.pid===b.pid))return Infinity
   if(!companies&&a.role===4&&b.z>a.z)return Infinity
   if(mode===2&&a.role===2&&!a.team&&gateHP&&b.z<0&&!b.onWall)return Infinity
   if(mode===2&&a.role!==2){
    if(a.onWall?(!b.onWall||b.zone!==a.zone):b.onWall||b.y>0)return Infinity
    if(!a.onWall&&gateHP&&a.z*b.z<0)return Infinity
   }
   return (b.x-a.x)**2*(a.role===4?5:1)+(b.z-a.z)**2
 }
 function seek(a){
  a.target=selectOpponent(a,roster,threatScore)
 }
 function soldier(a,dt){
  if(locked(a))return
  if(a===challenger&&champion.hp){
   const d=dist(a,champion)
   if(d<(a.role?2.15:1.58))engage(a,champion,a.role?'stab':'cut')
   else march(a,champion.x,champion.z,3.4,dt)
   return
  }
  if(a.target===champion)a.target=null
  if(mode===2?siegeAction(a,dt):fieldAction(a,dt))return
  if(searchDue(a,champion,tick,21)||a.target?.gate)seek(a)
  const b=a.target
  if(!b){a.want='ready';return}
  const d=dist(a,b)
  if(companies&&a.role===4&&d<39){
   engage(a,b,'volley')
  }else if(d<[1.48,2.22,43,2.6][a.role]){
   engage(a,b,a.role===2?'bow':a.role===0?'cut':'stab')
  }else if(a.y){a.want='ready'}
  else{
   let x=b.x,z=b.z
   if(mode===2&&a.z*b.z<0&&a.role!==2){
    x=clamp(x,-2.8,2.8)
    z=Math.abs(a.x)>3.45?Math.sign(a.z)*4:Math.sign(b.z)*4
   }
   if(mode===1&&d>7)x=a.x+clamp(x-a.x,-1,1)
   move(a,x,z,a.role===3?6.6:3.65,dt)
   a.want=a.role===1?'charge':a.role===3?'pike':'run'
  }
 }
 return soldier
}

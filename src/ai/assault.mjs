// Paired frontage, relief, volley assignments and escort timing. Physical
// contact, presentation and traversal are supplied by the running battle.
export function fightLane(l,dt,time,{play,approach,rand,between,windup,contact,relieve}){
 for(const [front,back] of [['blue','secondBlue'],['red','secondRed']]){
  const a=l[front],b=l[back]
  if(!b)continue
  if(time>=b.until&&b.clip==='hurt')play(b,b.hand?'pike':'ready')
  if(!a.hp&&time-a.since>1.12){
   l[front]=b;l[back]=null;l.turn=b.team;l.done=false
   l.reach=l.blue.hand||l.red.hand?1.91:1.49
   relieve()
  }
 }
 const {blue,red}=l
 if(!blue.hp||!red.hp){
  const a=blue.hp?blue:red
  if(a.hp&&time>=a.until&&!(!blue.hp?l.secondBlue:l.secondRed)){
   if(!l.done){l.done=true;l.stop=a.z+(a.team?2.4:-2.4)}
   approach(a,{x:a.x,z:l.stop},dt,.1)
  }
  return
 }
 for(const a of [blue,red]){
  const b=a.team?blue:red
  windup(a)
  if(time>=a.due){
   a.due=Infinity
   if(Math.hypot(a.x-b.x,a.z-b.z)<l.reach+.41){
    contact(a,b)
   }
  }
  if(!a.hp||!b.hp||time<a.until)continue
  approach(a,b,dt,l.reach)
 }
 if(!blue.hp||!red.hp||time<l.next||time<blue.until||time<red.until||
  Math.hypot(blue.x-red.x,blue.z-red.z)>l.reach+.06)return
 const a=l.turn?red:blue,b=l.turn?blue:red
 play(a,a.hand?'stab':'cut',1.44)
 a.due=time+(a.hand?36:28)/60
 if(rand()<.35)play(b,'guard',.79)
 l.turn=1-l.turn;l.next=time+between(1.59,2.16)
}

export function orderVolley(guards,reserve,round,time,between){
  const targetsLeft=reserve.filter(a=>a.hp)
  if(targetsLeft.length){
   round++
   for(const [i,a] of guards.entries()){
    if(!a.hp||time<a.until)continue
    a.target=targetsLeft[(i*7+11*round)%targetsLeft.length]
    a.volley=time+between(.02,.49)
   }
  }
  return round
}

export function advanceReserve(a,started){
  if(!started&&a.z<=a.stop+5.5)return false
  return a.z>a.stop
}
export function escortGuard(phase,elapsed,flight){
  if(phase==='swing'&&elapsed>.55)return 'guard'
  if(phase!=='air'||flight>.53)return 'pike'
}

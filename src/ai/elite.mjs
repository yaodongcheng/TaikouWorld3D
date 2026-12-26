import {defenseIntent,regrouping} from './tactics.mjs'

// Only public opponent state crosses this boundary. A deterministic random
// source can replay the same decision sequence without a scene or renderer.
export function eliteDecision(a,observation,dist,r,dt,clock,clips,enqueue,random=Math.random){
 // Delay both perception and selection. No access to the other command buffer.
 const sense=a.observed??=[]
 sense.push({time:clock,...observation})
 while(sense.length>1&&sense[1].time<clock-.19)sense.shift()
 const seen=sense[0]
 if(seen.active)a.counter=clock+.68
 if((a.think-=dt)<=0||!a.plan){
  const chance=random()
  a.think=.15+random()*.17
  if(!a.side||random()<.14)a.side=random()<.5?1:-1
  function plan(name,z=0,x=0,guard=false){
   a.ai=name;a.plan={z,x,guard}
  }
  const reaction=defenseIntent(seen.attack,a.free,dist,2.7,chance<.20,chance<.63)
  if(regrouping(false,a.ki,26,26)){
   plan('退步调息',-1,a.side*.3,dist<1.75&&seen.attack)
  }else if(reaction){
   if(reaction==='sidestep'){
    plan('侧闪',-.35,a.side);enqueue(a,'evade')
   }else{plan('架刀',0,0,true);a.think=.39}
  }else if(dist>r+.32)plan('迫近',1,dist>4?0:.14*a.side)
  else if(a.kind==='attack'){
   plan('追击')
   if(a.frame>clips[a.key].window[0]&&chance<.56&&a.ki>36&&!a.queue.length)enqueue(a,'light')
  }else if(a.free&&(clock<a.counter||chance<.43||seen.ki<20)){
   plan(clock<a.counter?'反击':'进攻')
   enqueue(a,random()<.27?'heavy':'light')
   a.think=.32
  }else if(chance<.59)plan('拉开',-1,.26*a.side)
  else if(chance<.74)plan('守势',0,a.side,true)
  else{
   plan('游走',0,a.side)
   if(a.free&&random()<.23)enqueue(a,'stance',Math.floor(random()*3))
  }
 }
 return a.plan
}

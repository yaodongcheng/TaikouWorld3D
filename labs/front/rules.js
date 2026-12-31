// Local +Z faces forward. Local +X is the actor's left.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const forward=y=>new V(Math.sin(y),0,Math.cos(y)),angle=v=>Math.atan2(v.x,v.z)
const weapons=[
 {name:'太刀',p:3664,damage:21,cost:14,tempo:1.08,length:1,base:.07,radius:.045,engage:2.05},
 {name:'双刀',p:3667,damage:16,cost:11,tempo:1.18,length:.78,base:.07,radius:.045,engage:1.58,dual:true},
 {name:'长枪',p:3670,damage:20,cost:16,tempo:1.02,length:1.96,base:.38,radius:.054,engage:2.48},
 {name:'大斧',p:3676,damage:30,cost:20,tempo:1,length:1.16,base:.58,radius:.15,engage:1.99}
]
const forms=[
 {name:'上段',b:3000,power:1.28,cost:1.22,speed:.96,guard:1.2,evade:23},
 {name:'中段',b:2000,power:1,cost:1,speed:1,guard:.72,evade:17},
 {name:'下段',b:4000,power:.73,cost:.75,speed:1.1,guard:1.26,evade:12}
]
const actions={}
function define(key,kind,frames,events=[],loop=false,fade=.098){
 actions[key]={name:key,kind,fade,clip:key,duration:frames/60,loop,events:events.map(([frame,id])=>({at:frame/60,id}))}
}
for(const [k,c] of Object.entries(clips)){
 const [p,id]=k.split('/').map(Number),off=id%1000
 if(c.window){
  const [on,end,chain,cancel,out]=c.window
  define(k,'attack',out,[[Math.max(0,on-4),'whoosh'],[on,'open'],[end,'close'],[chain,'chain'],[cancel,'cancel']],false,.052)
 }else if(p===3661)define(k,id>=30100?'dead':'hurt',id>=30100?c.n:id===30012?32:21,[],false,.055)
 else if(id>=1080&&id<=1093){
  const roll=id>=1090
  define(k,'evade',roll?55:35,[[2,'safe'],[roll?22:14,'unsafe'],[roll?32:19,'chain'],[roll?39:23,'cancel']],false,.056)
 }else if(id===2063)define(k,'broken',c.n)
 else if(id===2064||id===2066)define(k,'block',id===2064?14:24,[],false,.046)
 else if(id===2061)define(k,'guard',c.n,[],true,.038)
 else if(off===6||off===7)define(k,'shift',c.n,[[9,'cancel']])
 else if(id>2000&&off===21)define(k,'stop',Math.min(c.n,17),[[0,'cancel']])
 else define(k,'move',c.n,[],true,.14)
}
// An explicit command restarts even the same cut. A null tick only advances.
const graph=compileAnimationController({body:{initial:'3664/2000',states:Object.values(actions),
 select:key=>key,restart:'always'}}).single
const priority={evade:6,heavy:5,light:4,stance:3,weapon:2}
function enqueue(a,type,value){
 const q=a.queue
 if(q.some((x,age)=>x.type===type&&age<.075))return
 q.push({type,value},type==='evade'?.28:.36)
}
const guardLayers=compilePoseLayers(D.parents,{upper:{branches:[8],bones:[[8,.55]]}})()
const eliteTransition=compilePoseTransitions(D.parents,{body:{whole:true}})
function fighter(team,w){
 const a={team,w,s:1,hp:260,ki:100,regen:0,queue:createCommandBuffer({capacity:4,compare:(x,y)=>priority[y.type]-priority[x.type]}),yaw:team?0:pi,at:new V(0,0,team?-2.25:2.25),
  velocity:new V(),push:new V(),dir:new V(),pose:new Float32Array(392),transition:eliteTransition(),
  bones:[],blades:[],zones:[],history:[],timer:0,rate:1,root:new V(),last:'',ai:'观察',think:0,
  get arm(){return weapons[this.w]},get form(){return forms[this.s]},get key(){return this.anim.state},
  get kind(){return actions[this.key].kind},get frame(){return this.anim.time*60},
  get free(){return ['move','guard','stop'].includes(this.kind)||this.anim.ended&&this.hp>0},
  id(i){return this.arm.p+'/'+i}}
 a.anim=graph(e=>{
  switch(e.id){
   case 'whoosh':effect('swing',a);break
   case 'open':a.active=true;break
   case 'close':a.active=false;break
   case 'safe':a.safe=true;break
   case 'unsafe':a.safe=false;break
   default:a[e.id]=true
  }
 },a.id(2000))
 sample(a.key,0,a.pose)
 a.transition.step(a.pose,{body:{state:a.anim.instance,weight:1}})
 return a
}
function enter(a,key,rate=1){
 a.touched=new Set();a.last=a.key
 a.active=a.chain=a.cancel=a.safe=a.hit=false
 a.rate=rate;a.timer=0;a.charging=false;a.level=0
 a.anim.step(0,key)
 a.history.unshift(key);a.history.length=Math.min(a.history.length,5)
 if(a.kind!=='move'&&a.kind!=='guard')a.velocity.set(0,0,0)
}
function drain(a,n){
 a.ki=Math.max(0,a.ki-n);a.regen=.58
}
function breakGuard(a){
 enter(a,a.id(2063),.84);a.queue.clear();a.regen=.69
}
function localDir(a,v){
 const t=delta(a.yaw,angle(v))
 return Math.abs(t)<pi/4?0:Math.abs(t)>pi*.75?1:t>0?2:3
}
function command(a,b,cmd,input){
 const {kind,free,arm,form}=a,{type,value}=cmd
 const cont=a.chain&&(kind==='attack'||kind==='evade')
 if(!free&&!a.cancel&&!(cont&&(type==='light'||type==='heavy')))return false
 if(type==='stance'||type==='weapon'){
  if(type==='weapon'){
   a.w=value;enter(a,a.id(form.b))
  }else if(value!==a.s){
   const k=form.b+(value===(a.s===0?1:a.s===1?0:1)?6:7)
   enter(a,a.id(k),1.53);a.s=value
  }
 }else if(type==='evade'){
  if(a.ki<form.evade)return false
  a.dir.copy(input.move.lengthSq()>.01?input.move:forward(a.yaw).negate()).normalize()
  const roll=a.s===0||a.s===1&&kind==='evade'
  enter(a,a.id((roll?1090:1080)+localDir(a,a.dir)),roll?1.15:a.s===2?1.39:1.16)
  drain(a,form.evade)
 }else{
  const heavy=type==='heavy',cost=arm.cost*form.cost*(heavy?1.5:1)
  if(a.ki<cost)return false
  const first=form.b+(heavy?300:100)+(arm.p===3676&&a.s===2&&!heavy?10:0)
  const moving=input.move.lengthSq()>.25
  let id=first
  if(cont&&kind==='attack'&&a.heavy===heavy){
   const old=Number(a.key.split('/')[1])
   const next=old%1000>=700?first+10:old+10
   if(!clips[a.id(next)]?.window)return false
   id=next
  }else if(cont&&kind==='evade'&&!heavy){
   const follow=form.b+710+Number(a.key.slice(-1))
   if(clips[a.id(follow)])id=follow
  }else if(moving&&a.velocity.length()>2.3&&!(arm.p===3676&&a.s===2&&!heavy)){
   id=form.b+(heavy?800:700)
  }
  a.aim=input.lock?angle(b.at.clone().sub(a.at)):moving?angle(input.move):a.yaw
  a.lunge=moving?1.06:.91
  enter(a,a.id(id),form.speed*arm.tempo)
  a.heavy=heavy;a.charging=heavy&&input.heavy
  drain(a,cost)
 }
 return true
}
const rootStep=new Float64Array(2)
function locomotion(a,b,input,dt){
 const move=input.move,magnitude=Math.min(1,move.length()),moving=magnitude>.11
 const sprint=moving&&input.sprint&&!input.guard&&a.ki>0
 const turn=input.lock&&!sprint?angle(b.at.clone().sub(a.at)):moving?angle(move):a.yaw
 const diff=delta(a.yaw,turn)
 a.yaw=turnTowards(a.yaw,turn,dt*13)
 const walk=input.walk||magnitude<.57||input.guard
 const dir=input.lock&&!sprint?localDir(a,move):0
 const gait=a.id(sprint?1020:a.form.b+(walk?30+dir:[20,24,26,28][dir]))
 const base=clips[gait].speed||(walk?1.29:4.8)
 const rate=sprint?1.32:walk?1:input.lock?.71:.88
 const analog=walk?Math.min(1,magnitude/.52):.25+.75*magnitude
 const speed=moving?base*rate*analog*(input.lock&&!sprint?1:clamp(1.3-Math.abs(diff)*.55,.04,1)):0
 const dest=move.clone().normalize().multiplyScalar(speed)
 a.velocity.lerp(dest,1-Math.exp(-dt*(moving?19:27)))
 a.at.addScaledVector(a.velocity,dt)
 if(sprint)drain(a,14*dt)
 a.gait=moving?gait:null
 a.secondary=null
 if(moving&&input.lock&&!sprint){
  const t=delta(a.yaw,angle(move)),other=dir<2?(t>0?2:3):(Math.cos(t)>0?0:1)
  a.secondary=a.id(a.form.b+(walk?30+other:[20,24,26,28][other]))
  a.diagonal=Math.min(Math.abs(Math.sin(t)),Math.abs(Math.cos(t)))*.707
 }
 let target=input.guard?a.id(2061):moving?gait:a.id(a.form.b)
 if(!moving&&!input.guard&&a.kind==='move'&&a.velocity.length()>2)target=a.id(a.form.b+21)
 if(!moving&&!input.guard&&a.kind==='stop'&&!a.anim.ended)return
 if(target!==a.key)enter(a,target)
 a.rate=moving&&!input.guard?clamp(a.velocity.length()/base,.38,1.42):1
}
function update(a,b,input,dt){
 a.queue.advance(dt)
 if(!input.guard)a.guardUsed=false
 a.regen-=dt
 if(a.hp){
  if(a.free&&a.ki<=0&&a.kind!=='broken')breakGuard(a)
  let accepted=false
  if(input.guard&&a.cancel&&a.kind!=='stop'&&!a.queue.some(x=>x.type==='evade'))enter(a,a.id(2061))
  accepted=a.queue.consume(cmd=>command(a,b,cmd,input))
  if(!accepted&&a.free)locomotion(a,b,input,dt)
  if(a.regen<=0&&(a.free||a.kind==='broken'))a.ki=Math.min(100,a.ki+dt*(a.kind==='guard'?12:32))
 }
 a.timer+=dt
 const c=clips[a.key],f=a.frame
 let advance=dt*a.rate
 if(a.kind==='attack'){
  const hold=Math.max(2,c.window[0]-3)
  if(f<c.window[0]){
   if(input.lock&&b.hp)a.aim=angle(b.at.clone().sub(a.at))
   a.yaw=turnTowards(a.yaw,a.aim,dt*7)
  }
  if(a.charging){
   if(!input.heavy||a.timer>1.65){
    a.level=a.timer>.96?2:a.timer>.49?1:0;a.charging=false
   }else if(f>=Math.min(hold,8))advance=Math.min(advance*.27,Math.max(0,(hold-f)/60))
  }
 }
 a.anim.step(advance,null)
 a.root.set(0,0,0)
 if(['attack','evade','broken','dead','hurt','block'].includes(a.kind)){
  const [x,z]=rootDelta(rootStep,c.root,f,a.frame)
  if(a.kind==='evade'){
   const i=Number(a.key.slice(-1))
   a.root.copy(a.dir).multiplyScalar([z,-z,x,-x][i]*(a.s===2?.67:.81))
  }else{
   a.root.set(x,0,z).applyAxisAngle(up,a.yaw).multiplyScalar(a.kind==='attack'?a.lunge:a.kind==='hurt'?.48:.75)
  }
  a.at.add(a.root)
 }
 a.at.addScaledVector(a.push,dt);a.push.multiplyScalar(Math.exp(-12*dt))
}
const up=new V(0,1,0),guardPose=new Float32Array(392)
const blendGait=new Float32Array(392)
function pose(a){
 sample(a.key,a.anim.time,a.pose)
 if(a.kind==='move'&&a.secondary&&a.key===a.gait){
  sample(a.secondary,a.anim.time*clips[a.secondary].n/clips[a.key].n,blendGait)
  mixPose(a.pose,a.pose,blendGait,a.diagonal)
 }
 if(a.kind==='guard'&&a.gait){
  sample(a.gait,clock%(clips[a.gait].n/60),guardPose)
  guardLayers.step(guardPose,0,{upper:{pose:a.pose}})
  a.pose.set(guardPose)
 }
 a.transition.step(a.pose,{body:{state:a.anim.instance,weight:a.anim.weight}})
 evaluatePose(a.pose,a.team)
 const world=new M().makeRotationY(a.yaw).setPosition(a.at)
 const joint=(i,y=0)=>new V(0,y,0).applyMatrix4(bones[i]).applyMatrix4(world)
 {
  const next=a.previousBody??{j:Array.from({length:20},()=>new V())}
  a.previousBody=a.contactBody
  for(let i=0;i<20;i++)next.j[i].setFromMatrixPosition(bones[i]).applyMatrix4(world)
  a.contactBody=next
 }
 a.feet=[joint(6),joint(7)]
 a.old=a.blades
 a.blades=(a.arm.dual?[21,20]:[21]).map(i=>[a.arm.base,a.arm.length].map(z=>new V(a.w===3&&z===a.arm.length?.106:0,0,z).applyMatrix4(bones[i]).applyMatrix4(world)))
 a.prevZones=a.zones
 a.zones=[[11,.192,'头'],[10,.225,'胸'],[9,.247,'胸'],[8,.24,'腹'],[1,.235,'腰'],[4,.162,'腿'],[5,.162,'腿'],[16,.135,'臂'],[17,.135,'臂']].map(([i,r,n])=>({p:joint(i),r,n}))
}

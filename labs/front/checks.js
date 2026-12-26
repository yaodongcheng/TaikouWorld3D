dummy=true
function setup(w=0,s=1,d=1.7){
 clock=freeze=0;feedback=''
 player=fighter(0,w);enemy=fighter(1,0)
 player.at.z=d;enemy.at.z=0;player.s=s
 enter(player,player.id(player.form.b))
 pose(player);pose(enemy)
 for(let i=0;i<25;i++)tick(neutral())
}
function run(n,input=neutral()){for(let i=0;i<n;i++)tick(input)}
for(const [k,c] of Object.entries(clips)){
 assert(c.data.every(Number.isFinite),k)
 if(c.window)assert(c.window.every((v,i,a)=>v<c.n&&(!i||v>=a[i-1])),k)
}
const results=[]
for(let w=0;w<4;w++)for(let s=0;s<3;s++)for(const type of ['light','heavy']){
 setup(w,s,w===1?1.42:1.7)
 enqueue(player,type)
 run(195)
 results.push([w,s,type,260-enemy.hp])
 assert(player.ki>=0&&enemy.ki>=0)
}
console.table(results)
setup(0,1,6);enqueue(player,'light');run(140);assert.equal(enemy.hp,260)
setup();enqueue(player,'light');run(41);enqueue(player,'light');run(30)
assert.equal(player.key,'3664/2110')
setup();enqueue(player,'heavy');run(132,{...neutral(),heavy:true});assert.equal(enemy.hp,260);run(2);assert.equal(player.level,2);run(118);assert(260-enemy.hp>=58)
setup();enqueue(player,'evade');run(10);assert(player.safe);run(55);assert(!player.safe)
setup();enemy.ki=1;enemy.anim.step(0,enemy.id(2061))
function defend(){
 const input={...neutral(),guard:true}
 for(let i=0;i<90;i++){
  update(player,enemy,neutral(),step);update(enemy,player,input,step);separate(player,enemy);pose(player);pose(enemy)
  const h=contact(player,enemy);if(h){resolve(h);return h}
 }
}
enqueue(player,'light');assert(defend().blocked);assert.equal(enemy.kind,'broken');assert.equal(enemy.hp,260)
setup();enqueue(player,'light');assert(defend().blocked);assert.equal(enemy.kind,'block')
setup();enemy.hp=1;enqueue(player,'light');run(500);assert.equal(enemy.kind,'dead');assert(enemy.anim.ended)
const v=x=>new V(x,0,0)
assert(sweep([v(-2),v(-1)],[v(1),v(2)],v(0),{p:v(0),r:.12},.02))
let events=[]
const inputTest=new Controls(bindings,(...args)=>events.push(args))
inputTest.poll({buttons:Array.from({length:16},(_,i)=>({pressed:[5,3].includes(i)})),axes:[1,-1,0,0]},.01)
assert(inputTest.down('high')&&!inputTest.down('heavy'))
assert(inputTest.read(0,false).move.x<0)
inputTest.poll(null,.01);assert(!inputTest.down('high'))
assert(results.every(r=>r[3]>0))
console.log('combat checks passed')
for(let w=0;w<4;w++)for(let s=0;s<3;s++)for(const type of ['light','heavy']){
 setup(w,s,w===1?1.42:1.7)
 player.velocity.set(0,0,-3)
 enqueue(player,type)
 run(1,{lock:true,move:new V(0,0,-1)})
 const key=player.key
 run(220)
 assert(enemy.hp<260,key+' moving miss')
}
setup(0,1,4)
enqueue(player,'evade')
run(35,{lock:true,move:new V(0,0,-1)})
enqueue(player,'light')
run(3)
assert.equal(player.key,'3664/2710')
setup()
enemy.yaw=pi
enter(enemy,enemy.id(2061))
enqueue(player,'light')
for(let i=0;i<80;i++){
 update(player,enemy,neutral(),step);pose(player)
 const c=contact(player,enemy)
 if(c){assert(!c.blocked);resolve(c);break}
}
assert(enemy.hp<260)
setup()
player.ki=.02;run(2,{move:new V(1,0,0),sprint:true,lock:false})
assert.equal(player.kind,'broken')
run(170);assert(player.ki>0)
console.log('moving strikes, dodge links, rear guard and exhaustion passed')
const camera=new T.PerspectiveCamera(46,16/9,.06,480)
setup()
let miss=0,total=0
for(const x of [-7.6,0,7.6])for(const z of [-7.6,0,7.6]){
 player.at.set(x,0,z)
 for(const u of [-7.6,0,7.6])for(const v of [-7.6,0,7.6]){
  if(u===x&&v===z)continue
  enemy.at.set(u,0,v)
  for(offset of [-.92,0,.55,.92]){
   cameraStep(0,true)
   assert(Math.max(Math.abs(camera.position.x),Math.abs(camera.position.z))<8.1)
   for(const obj of [player,enemy]){
    const point=obj.at.clone().add(new V(0,1,0)).project(camera)
    if(Math.abs(point.x)>1||Math.abs(point.y)>1||point.z>1)miss++
    total++
   }
  }
 }
}
console.log('static framing, offscreen torsos',miss,'/',total)
assert.equal(miss,0)
setup()
dummy=false
let biggest=0
const origRandom=Math.random
let seed=811
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(let w=0;w<4;w++){
 setup(w,1,5)
 enemy.w=(w+1)%4
 for(let i=0;i<3600&&enemy.hp&&player.hp;i++){
  if(i%125===0)enqueue(player,'light')
  if(i%373===0)enqueue(player,'evade')
  tick({lock:true,move:forward(angle(enemy.at.clone().sub(player.at))+1.1),guard:i%370>300})
  cameraStep(step)
  for(const a of [player,enemy]){
   biggest=Math.max(biggest,a.root.length())
   assert(a.pose.every(Number.isFinite)&&a.at.length()<11&&a.ki>=0&&a.ki<=100)
  }
  assert(Math.max(Math.abs(camera.position.x),Math.abs(camera.position.z))<8.13)
 }
 assert(player.hp<260||enemy.hp<260)
}
Math.random=origRandom
// Restore the passive opponent for isolated contact fixtures after AI stress.
dummy=true
console.log('AI movement and duel stress passed, max root step',biggest)
setup()
assert.equal(enemy.ki,100)
assert.equal(player.ki,100)
enter(enemy,enemy.id(2061))
enemy.timer=.09
enter(player,player.id(2100))
resolve({a:player,b:enemy,dir:new V(0,0,-1),blocked:true,big:false,damage:21,point:new V(),zone:'胸'})
assert.equal(player.kind,'block')
assert.equal(enemy.ki,96)
assert.equal(player.ki,77)
assert(feedback.startsWith('弹开'))
console.log('timed guard redirects an elite strike')
setup()
run(32,{...neutral(),guard:true})
for(let n=0;n<2;n++){
 if(n)enter(player,player.id(2061))
 resolve({a:enemy,b:player,dir:new V(0,0,1),blocked:true,big:false,damage:12,point:new V(),zone:'胸'})
 assert(!feedback.startsWith('弹开'))
}
console.log('continuous guard cannot renew parry')

// Captured against the pre-migration source, independent of render frames.
// Six decimal places keep insignificant differences in transcendentals out of the digest.
{
 const rounded=(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v
 const snap=a=>[a.key,a.frame,a.hp,a.ki,a.active,a.safe,a.at.x,a.at.z,a.yaw,a.anim.weight]
 const logs=[]
 dummy=true
 for(let w=0;w<4;w++)for(let s=0;s<3;s++)for(const type of ['light','heavy'])for(const gap of [1.4,1.75,2.25]){
  setup(w,s,gap)
  enqueue(player,type)
  for(let i=0;i<210;i++){
   if(i===48||i===78)enqueue(player,type)
   if(i===128)enqueue(player,'evade')
   tick(neutral())
   logs.push([clock,freeze,...snap(player),...snap(enemy)])
  }
 }
 assert.equal(logs.length,15120)
 assert.equal(createHash('sha256').update(JSON.stringify(logs,rounded)).digest('hex'),
  '33269f7574c60a09fa17364e46ad332a1429f4ad5419bb2c546433a4675a95d7')
 console.log('72 legacy duel trajectories passed')
}

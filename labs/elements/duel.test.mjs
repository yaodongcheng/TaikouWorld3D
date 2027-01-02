import {register} from 'node:module'
register('../../tools/combat-loader.mjs',{parentURL:import.meta.url,data:{lab:true}})
import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group,PerspectiveCamera} from 'three'
const {createDuelEffects}=await import('./dojo-fx.js')
import {assignRival,chooseCut,readWindup} from '../../src/ai/training.mjs'
const {makeKit,unpack,order,shape,nextCut}=await import('../../src/combat/armory.mjs')
import {fieldWeapons} from './field-weapons.mjs'
import {dojoSound,impactCue} from './dojo-sound.js'
import {createDojoView} from './dojo-view.js'
const {locomotion,strideSpeed}=await import('../../src/combat/locomotion.mjs')
const {createKamaRig,previewKama}=await import('../../src/combat/kama.mjs')
import {inflateSync} from 'node:zlib'
const {createArena}=await import('./arena.js')
import {makeWorld} from './world.js'
const {createDuel,sweepBlade,sweepChain,duelClips}=await import('../../src/combat/duel.mjs')
import {readFileSync,existsSync} from 'node:fs'
const local=existsSync('../front/assets.json')&&existsSync('../emberfall/cast.json')
const practice=local?test:test.skip
let set,clips
if(local){
  set=JSON.parse(readFileSync('../front/assets.json'))
  clips=JSON.parse(readFileSync('../emberfall/cast.json')).army
  for(const [name,id] of Object.entries(duelClips)){
    clips[name]=set.clips[(id>=30000?'3661/':'3664/')+id]
  }
  clips.pairedReady=set.clips['3667/4000']
  Object.assign(clips,JSON.parse(readFileSync('dojo-local/kaykit-motion.json')).clips)
  for(const c of Object.values(clips))c.data=new Float32Array(Uint8Array.from(Buffer.from(c.data,'base64')).buffer)
}
function duelRun(gap,stop=false){
  const w=makeWorld(),events=[],p=w.player,duel=createDuel(clips,set.parents)
  const b=createArena(w,(kind,a,value)=>events.push([b.age,kind,a.id,value?.part]),duel)
  const enemy=b.foes[0]
  if(gap!=null){enemy.x=0;enemy.z=p.z-gap;enemy.yaw=0}
  if(stop)enemy.delay=10000
  const tick=(n,input={})=>{for(let j=0;j<n;j++)b.step(input)}
  p.gripMode='single'
  b.start()
  return {w,b,p,enemy,tick,events,duel}
}

test('dojo draw interpolates the last step without changing simulation or blending a teleport',()=>{
  const view=createDojoView(),a={x:0,z:0,yaw:Math.PI-.1,poseVersion:1,
    duelPose:new Float32Array([0,0,0,0,0,0,1])}
  const people=[a]
  view.capture(people)
  a.x=.1;a.poseVersion++;a.duelPose[0]=.2
  view.capture(people)
  a.x=.2;a.yaw=-Math.PI+.1;a.lift=.4;a.poseVersion++;a.duelPose[0]=.4
  for(const t of [.25,.5,.75]){
    view.present(people,t)
    const draw=view.actor(a)
    assert.ok(Math.abs(draw.x-(.1+.1*t))<1e-6)
    assert.ok(Math.abs(draw.duelPose[0]-2*draw.x)<1e-6)
    assert.ok(Math.abs(draw.yaw-Math.PI)<.1)
    assert.equal(draw.lift,.4*t)
  }
  assert.equal(a.x,.2)
  assert.equal(a.duelPose[0],Math.fround(.4))
  view.capture(people)
  view.present(people,.5)
  assert.equal(view.actor(a),a,'no pose change during hit stop')
  a.x=3;a.poseVersion++
  view.present(people,.5)
  assert.equal(view.actor(a),a)
})

test('a pivot with a counter-rotating root keeps its world orientation between draws',()=>{
  const view=createDojoView(),a={x:0,z:0,yaw:0,poseVersion:1,
    duelPose:new Float32Array([.1,0,0,0,0,0,1])}
  view.capture([a])
  a.yaw=Math.PI;a.poseVersion++
  a.duelPose.set([-.1,0,0,0,1,0,0])
  for(const t of [.25,.5,.75]){
    view.present([a],t)
    const d=view.actor(a)
    assert.equal(d.yaw,Math.PI)
    assert.ok(Math.abs(d.duelPose[0]+.1)<1e-6)
    assert.ok(Math.abs(d.duelPose[4])>.999)
  }
})

test('sweep accounts for fast blades, moving bodies, height and opposing weapons',()=>{
  const edge=(x,y=1)=>({base:new Vector3(x,y,-.4),tip:new Vector3(x,y,.4)})
  const body=x=>({j:Array.from({length:22},()=>new Vector3(x,1,0)),...edge(0)})
  const cut=(l,r,h,b,c,guard=false)=>sweepBlade(edge(l,h),edge(r,h),body(b),body(c),guard)
  assert.equal(cut(-1,-1,1,0,0),null)
  assert.equal(cut(1,1,1,0,0),null)
  const hit=cut(-1,1,1,0,0)
  assert.ok(hit.t>0&&hit.t<1&&hit.point.x<0)
  assert.equal(cut(-1,1,1.5,0,0),null)
  assert.ok(cut(0,0,1,-1,1))
  assert.equal(cut(-1,1,1,2,2),null)
  assert.equal(cut(-1,1,1,2,2,true).part,'blade')
})

test('chain follows the bent path, skips folded links and sweeps between frames',()=>{
  const v=(x,z)=>new Vector3(x,1,z)
  const body=x=>({j:Array.from({length:22},()=>v(x,0)),base:v(0,-.1),tip:v(0,.1)})
  const target=body(0)
  const bent=[v(-1,0),v(0,1),v(1,0)]
  assert.equal(sweepChain(bent,bent,target,target),null,'empty space inside the loop')
  const folded=[v(0,0),v(.001,0)]
  assert.equal(sweepChain(folded,folded,target,target),null)
  const span=x=>[v(x,-1),v(x,1)]
  const hit=sweepChain(span(-2),span(2),target,target)
  assert.ok(hit.t>.4&&hit.t<.5&&Math.abs(hit.point.z)<.001)
  assert.equal(hit.chainJoint,3)
  assert.ok(sweepChain(span(0),span(0),body(-1),body(1)))
  assert.equal(sweepChain(span(-1),span(1),body(3),body(3),true).part,'blade')
  assert.equal(sweepChain(span(-1),span(1),body(3),body(3)),null)
})

practice('dojo movement and jutsu reach the four corners without crossing the mat border',()=>{
  for(const x of [-1,1])for(const z of [-1,1]){
    const {w,p,enemy,tick}=duelRun(4,true)
    Object.assign(p,{x:x*11.8,z:z*13.8})
    Object.assign(enemy,{x:-x*13,z:-z*15})
    tick(1)
    assert.deepEqual([enemy.x,enemy.z],[-12*x,-14*z])
    tick(14,{move:{x:x*.7,z:z*.7}})
    assert.deepEqual([p.x,p.z],[12*x,14*z])
    Object.assign(p,{x:x*10,z:z*10})
    assert.ok(w.jutsu('torrent',x*17,z*18))
    tick(100)
    assert.equal(w.grid.kind[w.index(x*12,z*14)],2)
    assert.equal(w.grid.kind[w.index(-x*12,-z*14)],0)
  }
})

practice('one partner, physical contact once, then buffered dodge during hit stop',()=>{
  const {w,b,p,enemy,tick,events}=duelRun(1.6,true)
  assert.equal(w.people.filter(a=>a.team).length,1)
  b.lock();b.order('light');tick(13)
  assert.equal(enemy.hp,150)
  tick(5)
  assert.equal(enemy.hp,124)
  assert.ok(enemy.action.reaction&&b.frozen)
  assert.ok(['flinch','reelLeft','reelRight'].includes(enemy.action.name))
  assert.equal(events.find(e=>e[1]==='hit')[3],'arm')
  const pose=p.duelPose.slice()
  b.order('evade');tick(3)
  assert.deepEqual(p.duelPose,pose)
  tick(12)
  assert.ok(p.action.roll)
  assert.equal(b.hits,1)
})

practice('out of reach, behind a wall or outside the swing receives no damage',()=>{
  for(const kind of ['distance','wall','behind']){
    const {b,p,enemy,tick}=duelRun(kind==='distance'?4.6:1.6,true)
    if(kind==='wall')b.walls.push({x:0,z:2.1,c:1,s:0,yaw:0,life:200})
    if(kind==='behind')enemy.z=p.z+1.6
    b.order('light',{x:p.x,z:p.z-2});tick(45)
    assert.equal(enemy.hp,150,kind)
  }
})

practice('weapon choice changes reach, clip and reaction',()=>{
  for(const [key,clip,range,hp] of [['offhand','quickCut',1.5,131],['offhand','quickCut',2.1,150],
    ['heavy','strong',2.1,106],['iai','drawCut',2.1,99]]){
    const {b,p,enemy,tick}=duelRun(range,true)
    p.leftBlade=p.leftKnife=true
    b.lock();b.order(key);tick(2)
    assert.equal(p.clip,clip)
    assert.equal(p.action.leftHand,key==='offhand')
    tick(30)
    assert.equal(enemy.hp,hp)
    if(key!=='offhand')assert.equal(enemy.action.name,'stagger')
  }
})

practice('partner hits, held guard costs stamina, last-moment guard staggers attacker',()=>{
  for(const response of ['hurt','block','deflect']){
    const {p,b,enemy,events,tick}=duelRun()
    b.lock()
    if(response==='deflect')tick(76)
    tick(88-b.age,{guard:response!=='hurt'})
    assert.ok(events.some(e=>e[1]===response&&e[2]===p.id))
    assert.equal(p.hp,response==='hurt'?131:150)
    assert.equal(b.stamina,response==='block'?88:100)
    if(response==='block')assert.equal(enemy.stamina,78)
    if(response==='deflect'){
      assert.equal(enemy.stamina,46)
      assert.equal(enemy.action.name,'stagger')
    }
    if(response==='hurt')assert.ok(p.action.reaction)
  }
})

practice('a blocked chain invites a riposte that can be dodged',()=>{
  for(const evade of [false,true]){
    const {p,b,enemy,events,tick}=duelRun()
    b.lock()
    tick(15) // Enter early enough for a normal block instead of the later deflection.
    for(let i=0;i<500&&b.phase==='running';i++){
      const parried=events.some(([t,k,id])=>k==='block'&&id===enemy.id&&b.age-t<40)
      b.order(parried&&evade?'evade':'light')
      b.step()
    }
    assert.equal(b.phase,'won')
    assert.ok(events.some(e=>e[1]==='block'&&e[2]===enemy.id))
    assert.equal(events.some(e=>e[1]==='roll'),evade)
    assert.equal(p.hp===150,evade)
  }
})

practice('a missed opener still allows dodging the immediate riposte, later swings cost stamina',()=>{
  const {p,b,enemy,events}=duelRun()
  b.lock()
  while(b.age<209&&b.phase==='running'){
    const blocked=events.some(e=>e[1]==='block'&&e[2]===enemy.id)
    b.order(blocked?'evade':'light')
    b.step()
  }
  assert.ok(events.some(e=>e[1]==='roll'))
  assert.equal(p.hp,150)
  assert.ok(b.stamina<12)
})

practice('partner guard uses the same costs and timing when the player attacks',()=>{
  for(const timed of [false,true]){
    const {p,b,enemy,tick,events}=duelRun(1.55,true)
    b.lock();b.order('light')
    if(timed)tick(11)
    enemy.bracing=true;enemy.braceAge=1
    tick(timed?10:21)
    assert.ok(events.some(e=>e[1]===(timed?'deflect':'block')&&e[2]===enemy.id))
    assert.equal(p.stamina,timed?46:78)
    assert.equal(enemy.stamina,timed?100:88)
    assert.equal(enemy.hp,150)
  }
})

practice('guard halts recovery from the first held frame, including after a guard break',()=>{
  const {p,b,enemy,tick,events}=duelRun()
  b.lock();p.stamina=10
  tick(82,{guard:true})
  assert.equal(b.stamina,10)
  tick(1,{guard:true})
  assert.equal(b.stamina,0)
  assert.equal(p.hp,150)
  assert.equal(p.action.name,'broken')
  assert.equal(enemy.stamina,78)
  enemy.delay=500
  tick(80,{guard:true})
  assert.equal(b.guard,false)
  assert.equal(b.stamina,0)
  assert.equal(events.filter(e=>e[1]==='guardBreak').length,1)
  tick(10)
  const recovered=b.stamina
  assert.ok(recovered>0)
  tick(30,{guard:true})
  assert.equal(b.stamina,recovered)
  tick(5)
  assert.ok(b.stamina>recovered)
})

practice('zero stamina lasts through the whole break, including a punish and hit stop',()=>{
  const {b,p,tick,events}=duelRun(2)
  b.lock();p.stamina=10
  tick(82,{guard:true})
  assert.ok(b.broken)
  const action=p.action,at=b.age
  let frames=0
  while(b.broken&&frames++<100){
    assert.equal(b.guard,false)
    assert.equal(b.stamina,0)
    assert.equal(p.action,action)
    b.order('jump');b.order('light');b.order('evade')
    b.step()
  }
  assert.equal(frames,78+7+5) // Guard crush, then a heavy punish.
  assert.equal(b.age-at,78)
  assert.equal(b.stamina,0)
  assert.equal(p.action,null)
  assert.equal(events.filter(e=>e[1]==='hurt').length,1)
  assert.ok(p.hp<150)
  tick(1)
  assert.equal(b.stamina,.46)
  assert.equal(events.some(e=>['roll','tired','jump'].includes(e[1])),false)
})

practice('heavy tap, partial hold and full charge resolve through one sweep each',()=>{
  for(const hold of [0,15,60]){
    const {b,p,enemy,events}=duelRun(1.6,true)
    b.lock();b.order('heavy')
    for(let i=0;i<80;i++)b.step({charge:i<hold})
    assert.equal(events.filter(e=>e[1]==='charged').length,Number(hold===60))
    assert.equal(events.filter(e=>e[1]==='hit').length,1)
    assert.equal(enemy.hp,hold===60?90:106)
    assert.ok(p.stamina>=77)
  }
})

test('windup reads depend on rank, line of sight, readiness and resources',()=>{
  for(const rank of [0,1,2]){
    const a={stamina:90},p={stamina:100,action:{attack:true,frame:10,on:19,heavy:true}}
    assignRival(a,rank)
    a.delay=0
    assert.equal(readWindup(a,p,1.8,55,false),undefined)
    assert.equal(readWindup(a,p,1.8,56,true),rank===2?'sidestep':undefined)
    assert.equal(readWindup(a,p,1.8,57,true),undefined)
    p.action={...p.action}
    assert.equal(readWindup(a,p,1.8,105,true),rank?'guard':undefined)
    assert.equal(chooseCut(a,p,1.4,1.1,true,110),null)
    assert.equal(chooseCut(a,p,4,0,true,110),null)
    a.stamina=9
    assert.equal(chooseCut(a,p,1.4,0,true,110),null)
  }
})

test('effect batches copy live sockets, distinguish misses, hits and breaks and expire without redrawing',()=>{
  const scene=new Group(),camera=new PerspectiveCamera(),fx=createDuelEffects(scene)
  const edge=scene.getObjectByName('dojo-edge'),ink=scene.getObjectByName('dojo-ink')
  const from={base:new Vector3(),tip:new Vector3(0,1,0)}
  const to={base:new Vector3(),tip:new Vector3(1,1,0)}
  fx.feedback('blade',{team:0},{from,to,act:{}})
  to.tip.x=99
  fx.feedback('miss',{})
  fx.draw(camera)
  assert.ok(edge.visible&&!ink.visible)
  assert.ok(Math.max(...edge.geometry.attributes.position.array)<=1)
  const hit={point:new Vector3(),velocity:new Vector3(1,1,0),result:'break'}
  fx.feedback('block',{},hit);fx.draw(camera)
  const count=edge.geometry.drawRange.count
  fx.feedback('guardBreak',{},hit);fx.draw(camera)
  assert.equal(count,edge.geometry.drawRange.count)
  assert.ok(!ink.visible)
  fx.feedback('hurt',{},{...hit,result:'hit'});fx.draw(camera)
  assert.ok(ink.visible)
  for(let i=0;i<28;i++)fx.tick()
  fx.draw(camera)
  assert.ok(!edge.visible&&!ink.visible)
  fx.dispose()
  assert.equal(scene.children.length,0)
})

test('blade strokes curve within a swing and never bridge attacks or teleports',()=>{
  const scene=new Group(),camera=new PerspectiveCamera(),fx=createDuelEffects(scene)
  const geo=scene.getObjectByName('dojo-edge').geometry
  const actor={slot:0},act={}
  const pose=(x,y)=>({base:new Vector3(),tip:new Vector3(x,y,0)})
  function mark(from,to,move=act){
    fx.feedback('blade',actor,{from,to,act:move})
    fx.draw(camera)
    return geo.drawRange.count
  }
  const a=pose(-1,0),b=pose(0,1),c=pose(1,0)
  const single=mark(a,b)
  fx.tick()
  const curved=mark(b,c)
  assert.ok(curved>2*single)
  const p=geo.attributes.position
  assert.ok(Array.from({length:curved},(_,i)=>[p.getX(i),p.getY(i)])
    .some(([x,y])=>x<-.1&&x>-.9&&y>1+x+.04))
  const peak=()=>Math.max(...Array.from({length:geo.drawRange.count},(_,i)=>geo.attributes.color.getW(i)))
  const hero=peak()
  fx.clear();actor.slot=2
  assert.equal(mark(a,b),single)
  assert.ok(peak()<hero)
  fx.tick()
  assert.equal(mark(b,c,{}),2*single)
  assert.equal(mark(c,pose(80,12)),2*single)
  fx.clear()
  assert.equal(mark(b,c),single)
  fx.dispose()
})

practice('repeated timed deflections break the attacker without spending defender stamina',()=>{
  const {p,b,enemy,tick,events}=duelRun()
  b.lock()
  tick(76);p.stamina=57
  tick(12,{guard:true})
  assert.equal(b.stamina,57)
  assert.equal(enemy.stamina,46)
  tick(69)
  const before=b.stamina
  tick(9,{guard:true})
  assert.equal(b.stamina,before)
  assert.equal(events.filter(e=>e[1]==='deflect').length,2)
  assert.ok(events.some(e=>e[1]==='guardBreak'&&e[2]===enemy.id))
  assert.equal(enemy.stamina,0)
  assert.equal(enemy.action.name,'broken')
  assert.equal(p.hp,150)
})

practice('continuously holding guard through a second attack never refreshes perfect timing',()=>{
  const {b,enemy,tick,events}=duelRun()
  b.lock();tick(76);tick(96,{guard:true})
  assert.equal(b.stamina,77)
  assert.ok(enemy.stamina<10)
  assert.deepEqual(events.filter(e=>e[1]==='block'||e[1]==='deflect').map(e=>e[1]),['deflect','block'])
  tick(38,{guard:true})
  assert.equal(b.stamina,77)
  tick(10)
  assert.ok(b.stamina>77)
})

practice('delayed entry lets the partner deflect a close chain',()=>{
  const {b,enemy,tick,events}=duelRun()
  b.lock();tick(25)
  for(let i=0;i<150;i++){b.order('light');tick(1)}
  assert.ok(events.some(e=>e[1]==='deflect'&&e[2]===enemy.id))
})

practice('KayKit transfers preserve the rigid hilt and use different blade paths',()=>{
  const duel=createDuel(clips,set.parents,null,true)
  const sample=(clip,pose,gripMode)=>duel.bake({clip,pose,gripMode,hp:150,x:0,z:0,yaw:0}).current
  const gap=s=>s.j[18].distanceTo(s.j[19])
  assert.ok(gap(sample('ready',0,'single'))>.48)
  assert.ok(gap(sample('ready',0,'both'))<.2)
  assert.ok(gap(sample('ready',0,'dual'))>.7)
  for(const clip of ['slash1','slash2','slash3','strong']){
    const one=clips['kk_single_'+clip],both=clips['kk_both_'+clip],pair=clips['kk_dual_'+clip]
    assert.match(one.source,/^1H_/)
    assert.match(both.source,/^2H_/)
    assert.match(pair.source,/^Dualwield_/)
    let separation=0
    for(let t=0;t<one.n;t++){
      const a=sample(clip,t,'single'),b=sample(clip,t,'both')
      assert.ok(gap(a)>.26)
      assert.ok(Math.abs(gap(b)-.15067)<.001) // Calibrated wrist spacing on the rigid gloves.
      separation=Math.max(separation,a.tip.distanceTo(b.tip))
    }
    assert.ok(separation>.5)
  }
  for(const clip of ['walk','run','left','right','back']){
    for(let t=0;t<Math.min(48,clips[clip].n);t++){
      const one=sample(clip,t,'single'),both=sample(clip,t,'both')
      assert.ok(gap(one)>.26,clip+' '+t)
      assert.ok(one.tip.distanceTo(both.tip)<1e-5)
      assert.ok(one.base.distanceTo(both.base)<1e-5)
    }
  }
})

practice('each grip connects once per strike with real rig poses, including left blade only',()=>{
  for(const grip of ['single','both','dual','left']){
    for(const name of ['slash1','slash2','slash3','strong']){
      const {p,b,duel,enemy,tick,events}=duelRun(1.6,true)
      p.gripMode=grip==='left'?'single':grip
      p.unarmed=grip==='left'
      p.leftBlade=p.leftKnife=grip==='left'||grip==='dual'
      b.lock()
      const act=duel.attack(p,name,enemy,26)
      act.leftHand=p.unarmed
      tick(act.end)
      assert.equal(events.filter(e=>e[1]==='hit').length,1,grip+' '+name)
      assert.equal(enemy.hp,124)
    }
  }
})

practice('a reversed grip chord cancels only the first five ticks, never a committed hit',()=>{
  for(const key of ['light','offhand']){
    for(const delay of [1,5,6,12]){
      const {p,b,enemy,tick,events}=duelRun(1.5,true)
      p.leftBlade=p.leftKnife=key==='offhand'
      b.lock();b.order(key);tick(delay)
      const hand=Number(key==='light')
      assert.equal(b.prepareGrip(1-hand),false)
      assert.equal(b.prepareGrip(hand),delay<=5)
      if(delay<=5){
        assert.equal(b.stamina,100)
        assert.equal(p.action,null)
        tick(25)
        assert.equal(enemy.hp,150)
        assert.ok(!events.some(e=>e[1]==='swing'))
      }else{
        tick(20)
        assert.ok(enemy.hp<150)
        assert.ok(b.stamina<100)
      }
    }
  }
})

practice('the dojo uses Manny full-body motion by default and can replay KayKit on the same rig',()=>{
  for(const [name,source] of Object.entries({slash1:'LiteAtk1',slash2:'LiteATK2',slash3:'LiteAtk1',strong:'ThrustATK1'})){
    const cat=clips['cat_single_'+name],knight=clips['kk_single_'+name]
    assert.ok(cat.fullBody&&knight.fullBody)
    assert.equal(cat.source,source)
    for(const study of [false,true]){
      const actor={clip:name,pose:14,gripMode:'single',hp:150,x:0,z:0,yaw:0}
      const duel=createDuel(clips,set.parents,null,study)
      duel.bake(actor)
      const src=(study?knight:cat).data.subarray(14*392,15*392)
      // Sampling normalizes quaternions, even at an integral frame.
      assert.ok(actor.duelPose.every((v,i)=>Math.abs(v-src[i])<1e-6))
      assert.notDeepEqual(src.slice(7,56),clips[name].data.slice(14*392+7,14*392+56))
    }
  }
})

const hasCatalog=existsSync('dojo-local/arsenal/catalog.json')
const arsenalTest=local&&hasCatalog?test:test.skip
const soundFile='dojo-local/nioh/manifest.json'
const audioTest=existsSync(soundFile)?arsenalTest:test.skip
audioTest('135 cuts and seven specials follow the sound index without changing windows or root travel',()=>{
  const {tracks}=JSON.parse(readFileSync(soundFile))
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  let count=0
  for(const {key,special} of [{key:'katana',special:5003},{key:'dual',special:5010},...fieldWeapons]){
    const pack=movementLibrary(catalog,key),kit=makeKit(catalog,key,pack,2000,special,true)
    const duel=createDuel(clips,set.parents,null,false,tracks),old=createDuel(clips,set.parents)
    for(const move of [special,...Object.values(kit.table).flat(2)]){
      const motion=pack.get(move),name=motion.row[2]+'/'+move,expected=tracks[name]
      assert.ok(expected?.length,name)
      const a={kit,x:0,z:0,yaw:0},b={...a},foe={x:0,z:14}
      const act=duel.attack(a,'slash1',null,26,false,motion)
      old.attack(b,'slash1',null,26,false,motion)
      const heard=[]
      while(a.action){
        duel.step(a,foe,(event,actor,v)=>heard.push([act.frame,v.cue]))
        old.step(b,foe,()=>{})
        assert.deepEqual([a.x,a.z,a.pose,a.action?.open],[b.x,b.z,b.pose,b.action?.open])
      }
      assert.deepEqual(heard,expected.map(([frame,cue])=>[Math.max(1,frame),cue]),name)
      count++
    }
  }
  assert.equal(count,142)
})

test('impact comes from the striking socket and reactions do not double a block',()=>{
  assert.equal(impactCue({weapon:'kama'}),'kama')
  assert.equal(impactCue({weapon:'kama',secondary:true}),'weight')
  assert.equal(impactCue({weapon:'kama',chainJoint:24}),'weight')
  assert.equal(impactCue({weapon:'tonfa',thrust:true}),'tonfa')
  assert.equal(impactCue({weapon:'yari',thrust:true}),'pierce')
  const cues=[],sound=dojoSound({},cue=>cues.push(cue))
  const p={hp:100},hit={point:{},weapon:'axe',heavy:true}
  for(const [age,event] of [[1,'hurt'],[9,'hurt'],[28,'block'],[31,'deflect'],[70,'hurt']])
    sound.feedback(event,p,hit,[0,0,1],age)
  assert.deepEqual(cues,['axe','hurt','axe','brace','axe','hurt'])
})

test('wood steps follow fractional frames through wrap and skip idle, wall and airborne steps',()=>{
  const heard=[],sound=dojoSound({'3720/2020':[[0,'RUN_L'],[16,'RUN_R']]},cue=>heard.push(cue))
  const motion={id:2020,row:[2020,30,3720]},a={hp:150,x:0,z:0}
  function step(age,frame,moving=true,travel=.05){
    a.gait={motion,frame,moving,kind:'run'}
    a.z+=travel
    sound.step(a,age)
  }
  step(1,14.8);step(2,16.2);step(15,29.4);step(16,.6)
  step(32,16.1,false);step(45,29);step(47,0,true,0)
  a.lift=.3;step(63,16.2);a.lift=0;step(82,.1)
  assert.deepEqual(heard,['RUN_R','RUN_L','land'])
})
function movementLibrary(catalog,key){
  const raw=inflateSync(Buffer.from(readFileSync('dojo-local/arsenal/'+key+'.js','utf8').split('"')[1],'base64'))
  return unpack(catalog.groups[key],new Float32Array(raw.buffer,raw.byteOffset,raw.length/4))
}
const comboPacks=new Map()
function comboRun(key='katana',gap=7,stance=2000){
  const run=duelRun(gap),{p,b}=run
  if(key){
    if(!comboPacks.has(key)){
      const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
      comboPacks.set(key,{catalog,pack:movementLibrary(catalog,key)})
    }
    const {catalog,pack}=comboPacks.get(key)
    p.kit=makeKit(catalog,key,pack,stance,stance+100,gap===7)
    p.gripMode=p.kit.paired?'dual':'both'
  }
  b.lock()
  return run
}
arsenalTest('a buffered close heavy punishes a real guard break once per weapon, without restoring enemy stamina',()=>{
  for(const key of [null,'katana','dual','yari','kama','axe','odachi','tonfa']){
    const {b,enemy,events,tick}=comboRun(key,2)
    tick(76);tick(12,{guard:true});tick(69);tick(9,{guard:true})
    assert.ok(b.exposed,key)
    b.order('heavy')
    tick(70,{charge:true})
    assert.equal(events.filter(e=>e[1]==='execute').length,1,key)
    assert.equal(enemy.hp,64,key)
    assert.equal(enemy.stamina,0,key)
    assert.ok(enemy.action.broken&&!b.exposed,key)
  }
})

arsenalTest('one odachi light returns to its own live stance, with movement and the last link still available',()=>{
  for(const [stance,close] of [[2000,55],[3000,70],[4000,45]]){
    for(const mode of ['idle','move','late']){
      const {p,b,duel}=comboRun('odachi',1.6,stance)
      const state=duel.bake(p)
      b.order('light')
      const at=mode==='move'?close-9:close
      while(b.age<at)b.step()
      assert.equal(b.hits,1)
      assert.equal(p.action.motion.id,stance+100)
      if(mode==='late'){
        b.order('light');b.step()
        assert.equal(p.action.motion.id,stance+110)
        continue
      }
      const intent=mode==='move'?{move:{x:1,z:0}}:{}
      b.step(intent)
      assert.equal(p.action,null)
      assert.equal(p.gait.kind,mode==='move'?'run':'idle')
      assert.equal(state.native,p.gait.motion)
      assert.equal(state.native.row[2],3682)
      if(mode==='idle'){
        assert.equal(state.native.id,stance)
        for(let j=1;j<14;j++)b.step()
        assert.equal(state.fade,0)
        const src=p.kit.pack.get(stance).data.subarray(13*392,14*392)
        for(let k=0;k<src.length;k+=7){
          for(let i=k;i<k+3;i++)assert.ok(Math.abs(p.duelPose[i]-src[i])<1e-5)
          // A blend may end on -q, which represents the same rotation.
          let dot=0
          for(let i=k+3;i<k+7;i++)dot+=p.duelPose[i]*src[i]
          assert.ok(Math.abs(1-Math.abs(dot))<1e-5)
        }
        const pose=p.duelPose.slice()
        b.step()
        assert.notDeepEqual(p.duelPose,pose)
      }
      assert.equal(b.hits,1)
    }
  }
})
arsenalTest('hit-confirm at seven distances, held light and a tap during stop have distinct lifetimes',()=>{
  for(const key of [null,'katana']){
    for(let i=0;i<7;i++){
      const {b,p,events}=comboRun(key,1.3+.15*i)
      b.order('light')
      let first,second
      for(let j=0;j<75;j++){
        b.step()
        if(b.hits&&!first)first=b.age
        if(b.age===first+6)b.order('light')
        if(p.action?.index===1)second??=b.age
      }
      assert.equal(second,key?35:27)
      assert.equal(events.filter(e=>e[1]==='hit').length,2)
    }
    for(const mode of ['release','tap','hold','evade']){
      const {b,p,tick}=comboRun(key,1.6)
      b.order('light');tick(12,{autoLight:{}})
      for(let i=0;i<15&&!b.frozen;i++)b.step()
      assert.ok(b.frozen)
      const age=b.age
      if(mode==='tap'||mode==='evade')b.order('light')
      if(mode==='evade')b.order('evade')
      tick(3)
      assert.equal(b.age,age)
      tick((key?35:27)-age,mode==='hold'?{autoLight:{}}:{})
      if(mode==='evade')assert.ok(p.action.roll)
      else assert.equal(p.action.index,mode==='release'?0:1)
      assert.equal(p.stamina,mode==='release'?88:mode==='evade'?70:76)
    }
  }
})
arsenalTest('katana 2100 inclusive buffer, late restart, independent cancels and branch priority',()=>{
  for(const at of [18,19,31,34,35,48,49]){
    const {b,p,tick}=comboRun()
    b.order('light');tick(at);b.order('light');tick(Math.max(35-at,1))
    assert.equal(p.action.motion.id,at>=19&&at<=48?2110:2100)
    assert.equal(p.action.frame,at===18?35:1)
    assert.equal(b.hits,0)
  }
  for(const [at,input] of [[32,'evade'],[33,'guard'],[39,'move']]){
    const {b,p,tick}=comboRun()
    b.order('light');tick(at-1)
    if(input==='evade')b.order('evade')
    const intent=input==='move'?{move:{x:1,z:0}}:{guard:true}
    b.step(intent);assert.equal(p.action.motion.id,2100)
    b.step(intent)
    if(input==='evade')assert.ok(p.action.roll)
    else {assert.equal(p.action,null);assert.equal(b.guard,input==='guard')}
  }
  for(const enough of [true,false]){
    const {b,p,tick}=comboRun()
    b.order('light');tick(26)
    if(!enough)p.stamina=14
    b.order('light');b.order('heavy');tick(9,{move:{x:1,z:0}})
    assert.equal(p.action.motion.id,enough?2300:2110)
    assert.equal(p.stamina,enough?65:2)
  }
})
arsenalTest('all field routes consume the actual segment once, finish and restart from the first cut',()=>{
  let count=0
  for(const key of Object.keys(shape))for(const stance of order)for(const type of ['light','heavy']){
    const {b,p,tick,events}=comboRun(key,7,stance)
    const seq=p.kit.table[stance][Number(type==='heavy')]
    b.order(type);b.step()
    for(const [index,id] of seq.entries()){
      const act=p.action
      assert.equal(act.motion.id,id)
      assert.equal(act.index,index)
      assert.equal(act.final,index===seq.length-1)
      assert.equal(act.damage,type==='heavy'?44:act.final?35:26)
      assert.ok(act.charted&&act.on<act.off&&act.off<act.dodge&&act.dodge<=act.guardAt&&
        act.guardAt<=act.link&&act.link<act.move&&act.move<=act.end)
      while(p.action===act&&!act.chain)b.step()
      assert.equal(p.action,act)
      b.order(type);b.step()
      count++
    }
    if(seq.length===4&&type==='heavy'){
      assert.equal(p.stamina,8)
      assert.equal(p.action.motion.id,4330)
      assert.equal(events.at(-1)[1],'tired')
      tick(90)
      assert.ok(!p.action&&p.stamina>=23)
      b.order(type);b.step()
    }
    assert.equal(p.action.motion.id,seq[0])
    assert.ok(!p.action.linked)
  }
  assert.equal(count,135)
})
arsenalTest('every regular segment can physically reach a stationary partner across five starting distances',()=>{
  let checked=0
  for(const key of Object.keys(shape))for(const stance of order)for(const type of ['light','heavy']){
    for(const gap of [1.1,1.3,1.55,1.8,2.15]){
      const {b,p}=comboRun(key,gap,stance)
      p.kit.passive=true
      for(const id of p.kit.table[stance][Number(type==='heavy')]){
        const before=b.hits
        b.order(type);b.step()
        const act=p.action
        assert.equal(act.motion.id,id)
        while(p.action===act&&!act.chain)b.step()
        assert.equal(b.hits,before+1,[key,stance,type,id,gap].join('/'))
        checked++
      }
    }
  }
  assert.equal(checked,675)
})
arsenalTest('the partner can guard or dodge after recovering, a fast counter can be interrupted',()=>{
  for(const key of [null,'katana'])for(const response of ['guard','roll','counter']){
    const {b,enemy,events,duel}=comboRun(key,1.6)
    b.order('light')
    let ready,submitted=false
    for(let i=0;i<80;i++){
      if(!submitted&&b.hits){b.order('light');submitted=true}
      if(b.hits&&!enemy.action&&!ready){
        ready=b.age+1
        if(response==='guard'){enemy.bracing=true;enemy.braceAge=0}
        if(response==='roll')duel.roll(enemy,{x:1,z:0})
        if(response==='counter'){enemy.counter=true;enemy.delay=0}
      }
      b.step()
    }
    assert.equal(ready,key?44:39)
    assert.equal(b.hits,response==='counter'?2:1)
    assert.equal(events.some(e=>e[1]==='deflect'),response==='guard')
    if(response==='counter')assert.ok(events.some(e=>e[0]===ready&&e[1]==='warn'))
  }
})
practice('single sword transfer plants the supporting ankle and finishes before the next sweep',()=>{
  const {b,p,duel,tick}=duelRun(1.6)
  const rig=duel.bake(p)
  b.lock();b.order('light');tick(27);b.order('light')
  while(b.age<26)b.step()
  const ankle=rig.current.j[7].clone()
  for(let i=0;i<12;i++){
    b.step()
    assert.equal(p.action.name,'slash2')
    assert.ok(!p.action.open)
    if(i<3)assert.ok(rig.current.j[7].distanceTo(ankle)<.03)
    assert.ok(rig.current.tip.distanceTo(rig.last.tip)<.6)
  }
})
practice('contact shows load immediately, freezes without rebaking or changing the recorded sweep',()=>{
  for(const type of ['light','heavy']){
    const {b,p,duel,enemy,tick}=duelRun(1.55,true)
    const rig=duel.bake(enemy)
    b.lock();b.order(type)
    for(let i=0;i<45&&!b.frozen;i++)b.step()
    assert.ok(b.frozen&&p.action.spent)
    const pose=enemy.duelPose.slice(),tip=rig.current.tip.clone()
    assert.notDeepEqual(pose,rig.pose)
    assert.equal(enemy.action.frame,0)
    tick(type==='heavy'?5:3)
    assert.deepEqual(rig.current.tip,tip)
    assert.deepEqual(enemy.duelPose,pose)
    b.step()
    assert.deepEqual(rig.from,pose)
    assert.equal(b.hits,1)
  }
})
arsenalTest('P1400 / 2000 follows both source sockets and the recorded weight through the loop',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama'),rig=createKamaRig(set.parents,pack),c=pack.get(2000)
  assert.equal(c.weapon.length,100*33*7)
  const body=c.data.slice(),weapon=c.weapon.slice()
  const seek=f=>previewKama(rig,c.data.subarray(Math.floor(f)*392,Math.floor(f)*392+392),c,f)
  // In-place P3673, independently accumulated with the decoded P1400 track in metres.
  const keys=new Map([[0,[-.336,1.684,-.470]],[6,[-.121,1.001,-1.032]],
    [12,[-.681,.412,-.547]],[18,[-.903,1.036,.103]],[99,[-.437,1.674,-.330]]])
  const start=seek(0).ball.clone(),last=start.clone()
  let peaks=0
  for(let i=0;i<=200;i++){
    const f=i/2%100,{pose,eye,left,right,ball,blade,joints}=seek(f)
    assert.equal(joints.length,33)
    assert.ok(new Vector3().setFromMatrixPosition(joints[10]).distanceTo(right)<.003,'right grip '+f)
    assert.ok(new Vector3().setFromMatrixPosition(blade).distanceTo(left)<1e-6)
    assert.ok(new Vector3(0,0,-.14225).applyMatrix4(blade).distanceTo(eye)<.0001)
    assert.ok(ball.distanceTo(right)>.52&&ball.distanceTo(right)<.76)
    assert.ok(ball.distanceTo(last)<.095,'weight discontinuity '+f)
    if(last.y<1.5&&ball.y>=1.5)peaks++
    last.copy(ball)
    if(keys.has(f))assert.ok(ball.distanceTo(new Vector3(...keys.get(f)))<.0015,'source frame '+f)
    if(Number.isInteger(f))assert.ok(pose.subarray(0,24*7).every((v,j)=>Math.abs(v-body[392*f+j])<1e-6))
  }
  assert.equal(peaks,4)
  assert.deepEqual(last,start)
  const paused=seek(26.5).weight.clone()
  previewKama(rig,pack.get(3000).data.subarray(0,392),pack.get(3000),0)
  assert.equal(rig.joints.length,33)
  assert.deepEqual(seek(26.5).weight,paused)
  assert.deepEqual(c.data,body)
  assert.deepEqual(c.weapon,weapon)
  const {p,tick}=duelRun(4,true)
  p.kit=makeKit(catalog,'kama',pack,2000,2000,true)
  for(let i=0;i<110;i++){
    tick(1)
    assert.ok(p.kamaRig.joints)
    if(i>5)assert.ok(p.kamaRig.ball.distanceTo(seek(p.gait.frame).ball)<1e-5)
  }
})
arsenalTest('P1400 covers every take, folded links, draw scales and both kinds of throw',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama'),rig=createKamaRig(set.parents,pack)
  const at=(id,f)=>previewKama(rig,null,pack.get(id),f)
  let frames=0
  const p=new Vector3(),q=new Vector3(),peak=new Map()
  assert.equal(pack.size,198)
  for(const c of pack.values()){
    assert.equal(c.weapon.length,c.n*231)
    const first=at(c.id,0).weight.clone()
    let reach=-Infinity
    for(let i=0;i<c.n;i++){
      const {joints,right,ball,blade,eye}=at(c.id,i)
      const tag=c.id+'/'+i
      frames++
      assert.ok(ball.y>=.055&&p.set(-.265,0,.36).applyMatrix4(blade).y>.023,tag)
      if([2007,3007].includes(c.id))assert.ok(ball.y>.49,tag)
      if(c.id===1161)assert.ok(ball.distanceTo(right)<.32,tag)
      if(['移动','待机','防御','普攻','强攻击'].includes(c.row[5]))
        assert.ok(p.setFromMatrixPosition(joints[10]).distanceTo(right)<.015,tag)
      assert.ok(q.setFromMatrixPosition(joints[32]).distanceTo(ball)<1e-6,tag)
      // 5210–12 explicitly animate the eye within the 21 mm ferrule.
      const error=p.set(0,0,-.14225).applyMatrix4(blade).distanceTo(eye)
      assert.ok(error<([5210,5211,5212].includes(c.id)?.021:.0001),tag)
      let rings=0
      for(let j=3;j<33;j++){
        const d=p.setFromMatrixPosition(joints[j]).distanceTo(q.setFromMatrixPosition(joints[j-1]))
        assert.ok(Number.isFinite(d),tag)
        if(d>=.005)rings+=Math.max(1,Math.round(d/.025))
      }
      assert.ok(rings<=640,tag)
      reach=Math.max(reach,ball.z)
    }
    assert.deepEqual(at(c.id,0).weight,first)
    peak.set(c.id,reach)
  }
  assert.equal(frames,15617)
  for(const [id,z] of [[3000,.770],[2020,-.344],[2100,2.862],[3300,8.196],[5010,.706],[5211,2.724]]){
    assert.ok(Math.abs(peak.get(id)-z)<.003,id+' '+peak.get(id))
  }
  const cast=at(5010,56)
  assert.ok(p.setFromMatrixPosition(cast.blade).z>9.16&&cast.ball.z<.43)
  assert.ok(at(2004,0).blade.determinant()<.27)
  assert.ok(at(2004,71).blade.determinant()>.99)
})
arsenalTest('regular dojo keeps the equipped kama in camp and enables hits only after departure',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const {key,special}=fieldWeapons.find(w=>w.key==='kama')
  const pack=movementLibrary(catalog,key),raw=createKamaRig(set.parents,pack)
  const w=makeWorld(),p=w.player,events=[]
  const b=createArena(w,kind=>events.push(kind),createDuel(clips,set.parents))
  b.prepare()
  p.kit=makeKit(catalog,key,pack,2000,special,false)
  p.gripMode='dual'
  for(const command of ['light','heavy','study']){
    b.order(command)
    b.step()
    assert.ok(!p.action)
  }
  for(let i=0;i<22;i++)b.step({move:{x:0,z:-1}})
  assert.equal(p.gait.motion.id,2020)
  assert.ok(p.kamaRig.ball.distanceTo(previewKama(raw,null,p.gait.motion,p.gait.frame).ball)>.04)
  assert.equal(b.stamina,100)
  assert.ok(!events.includes('hit'))
  const previous=p.kamaRig
  b.start()
  assert.equal(p.gait,null)
  assert.notEqual(p.kamaRig,previous)
  assert.equal(p.kit.stance,2000)
  b.lock()
  b.order('study')
  b.step()
  assert.equal(p.action.motion.id,5211)
  for(let i=0;i<127;i++)b.step()
  assert.ok(events.includes('hit')&&b.foes[0].hp<150)
  assert.ok(events.includes('hurt')&&p.hp<150)
})
arsenalTest('kama fractional movement frames follow adjacent authored endpoints, including folded joints',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama'),rig=createKamaRig(set.parents,pack)
  for(const c of pack.values()){
    if(!['移动','防御'].includes(c.row[5]))continue
    const seek=f=>previewKama(rig,null,c,f).ball.clone()
    let prev=seek(0)
    for(let i=1;i<c.n;i++){
      const next=seek(i),half=seek(i-.5)
      assert.ok(half.distanceTo(prev.lerp(next,.5))<(c.row[5]==='移动'?.02:.08),c.id+'/'+i)
      assert.ok(rig.right.distanceTo(new Vector3().setFromMatrixPosition(rig.joints[10]))<.003)
      prev=next
    }
  }
})
arsenalTest('dojo draw samples the kama and tether together without feeding back into contacts',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const {p,tick}=duelRun(7,true),view=createDojoView()
  p.kit=makeKit(catalog,'kama',movementLibrary(catalog,'kama'),2000,5211,true)
  tick(12)
  const from=p.kamaRig.ball.clone()
  view.capture([p])
  tick(1,{move:{x:1,z:0}})
  const to=p.kamaRig.ball.clone(),pose=p.duelPose.slice()
  for(const t of [.2,.5,.8]){
    view.present([p],t)
    const rig=view.actor(p).kamaRig,expected=from.clone().lerp(to,t)
    for(const m of [rig.weight,rig.joints[32]])
      assert.ok(new Vector3().setFromMatrixPosition(m).distanceTo(expected)<1e-6)
    assert.ok(rig.blade.elements.every(Number.isFinite))
    assert.deepEqual(p.duelPose,pose)
    assert.deepEqual(p.kamaRig.ball,to)
  }
  p.kit=null
  view.present([p],.9)
  assert.equal(view.actor(p),p)
})
arsenalTest('kama weight trails a strafe, swings through, reverses and returns to the stance',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama'),raw=createKamaRig(set.parents,pack)
  const {p,b,tick}=duelRun(6,true)
  p.kit=makeKit(catalog,'kama',pack,2000,5211,true)
  p.gripMode='dual';p.leftBlade=true;b.lock();tick(36)
  const up=new Vector3(0,1,0),at=m=>new Vector3().setFromMatrixPosition(m)
  let previous=p.kamaRig.ball.clone()
  for(let t=0;t<145;t++){
    tick(1,t<108?{move:{x:t<56?.85:-.85,z:0}}:{})
    const {motion,frame}=p.gait
    previewKama(raw,null,motion,frame)
    const {ball,joints,eye,weight,right}=p.kamaRig
    assert.ok(ball.distanceTo(at(weight))<1e-6&&ball.y>=.055)
    assert.ok(right.distanceTo(at(joints[10]))<.004)
    if(t>=5&&t<108){
      assert.ok(ball.distanceTo(previous)<.21,'jump '+t)
      if(t<56||t>=61){
        assert.ok(eye.distanceTo(raw.eye)<1e-5,'haft drift '+t)
        const lag=ball.clone().sub(raw.ball).applyAxisAngle(up,p.yaw)
        const loop=at(joints[6]).sub(at(raw.joints[6])).applyAxisAngle(up,p.yaw)
        if(t===10)assert.ok(lag.x<-.15&&loop.x<-.04)
        if(t===36)assert.ok(lag.x>.06)
        if(t===64)assert.ok(lag.x>.15&&loop.x>.04)
        if(t===90)assert.ok(lag.x<-.08)
        for(const i of [3,4,5,6,7,8,9,10,30,31,32]){
          const length=chain=>at(chain[i]).distanceTo(at(chain[i-1]))
          assert.ok(Math.abs(length(joints)-length(raw.joints))<.015,'stretch '+t+'/'+i)
        }
      }
    }
    previous.copy(ball)
    if(t>132){
      assert.equal(motion.id,2000)
      assert.ok(ball.distanceTo(raw.ball)<1e-5)
    }
  }
})
arsenalTest('kama movement and throws keep both live contact segments on the rendered rig',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama'),rig=createKamaRig(set.parents,pack)
  const {p,duel,b,tick}=duelRun(7,true)
  p.kit=makeKit(catalog,'kama',pack,2000,5010,true)
  const forward={move:{x:0,z:-1}}
  for(const input of [{},forward,{...forward,guard:true},{guard:true},{}]){
    for(let i=0;i<12;i++){
      tick(1,input)
      const {joints,right}=p.kamaRig
      assert.ok(new Vector3().setFromMatrixPosition(joints[10]).distanceTo(right)<.004)
    }
    const {motion,frame}=p.gait
    const displacement=p.kamaRig.ball.distanceTo(previewKama(rig,null,motion,frame).ball)
    if(input.move)assert.ok(displacement>.04&&displacement<.41)
    else assert.ok(displacement<.001)
  }
  b.order('study');tick(56)
  assert.equal(p.action.motion.id,5010)
  assert.ok(p.kamaRig.eye.z>8)
  p.yaw=.78;p.x=1.2;p.z=-2
  const hit=duel.bake(p).current
  const world=(point,matrix)=>point.applyMatrix4(matrix).applyAxisAngle(new Vector3(0,1,0),p.yaw).add(new Vector3(p.x,0,p.z))
  assert.ok(hit.tip.distanceTo(world(new Vector3(-.265,0,.36),p.kamaRig.blade))<1e-6)
  assert.ok(hit.off.tip.distanceTo(world(new Vector3(0,0,.045),p.kamaRig.weight))<1e-6)
})
arsenalTest('kama hits once on either side of the hand when both end pieces miss',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama')
  for(const [stance,command,gap,frame,side] of [
    [2000,'light',2,28,'weight'],[3000,'heavy',2,40,'weight'],
    [4000,'light',1.6,15,'sickle'],[2000,'study',5,24,'sickle']
  ]){
    const {p,b,enemy,tick,duel,events}=duelRun(gap,true)
    p.kit=makeKit(catalog,'kama',pack,stance,5041,true)
    p.gripMode='dual';p.leftBlade=true
    b.lock();tick(7)
    const src=duel.bake(p),dst=duel.bake(enemy)
    const hits=()=>events.filter(e=>e[1]==='hit')
    b.order(command);tick(frame-1)
    assert.equal(hits().length,0)
    tick(1)
    assert.equal(sweepBlade(src.last,src.current,dst.last,dst.current),null)
    assert.equal(sweepBlade(src.last.off,src.current.off,dst.last,dst.current),null)
    const chain=sweepChain(src.last.chain,src.current.chain,dst.last,dst.current)
    assert.equal(chain.chainJoint<11?'sickle':'weight',side)
    assert.equal(hits().length,1)
    assert.equal(hits()[0][3],chain.part)
    assert.ok(p.action.spent)
    tick(p.action.motion.n)
    assert.equal(hits().length,1)
  }
})
arsenalTest('kama heavy reach follows the recorded path independently of target distance',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const pack=movementLibrary(catalog,'kama')
  for(const [id,near,far] of [[4300,2.5,3],[3300,8,10],[5010,9,12]]){
    let recorded
    for(const gap of [near,far]){
      const {p,b,tick,events}=duelRun(gap,true)
      p.kit=makeKit(catalog,'kama',pack,id===5010?2000:id-300,id,true)
      p.gripMode='dual';p.leftBlade=true
      b.lock();tick(7);b.order(id===5010?'study':'heavy')
      // Hit stop can repeat a tick. Compare the same source frames.
      const path=new Map()
      for(let i=0;i<pack.get(id).n+15;i++){
        tick(1)
        if(p.action?.attack)path.set(p.pose,[...p.kamaRig.eye.toArray(),...p.kamaRig.ball.toArray()])
      }
      assert.equal(events.filter(e=>e[1]==='hit').length,gap===near?1:0,id+'/'+gap)
      assert.equal(path.size,pack.get(id).n-2)
      if(recorded)assert.deepEqual(path,recorded)
      recorded=path
    }
  }
})
arsenalTest('all 21 weapon stances have directional walks, runs, stops, guard steps, sprints and turns',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  for(const key of Object.keys(shape)){
    const pack=movementLibrary(catalog,key)
    for(const stance of order){
      const k=makeKit(catalog,key,pack,stance,stance+100,true)
      const idle=locomotion(k,null,0,0,false,false,0)
      assert.equal(idle.motion.id,stance)
      for(const [i,angle] of [0,Math.PI,Math.PI/2,-Math.PI/2].entries()){
        const walk=locomotion(k,idle,.3,angle,false,false,0)
        const run=locomotion(k,walk,1,angle,false,false,0)
        assert.equal(walk.motion.id,stance+30+i)
        assert.equal(run.motion.id,stance+[20,24,26,28][i])
        assert.ok(strideSpeed(walk.motion)>.4&&strideSpeed(run.motion)>1.5)
        assert.equal(locomotion(k,run,1,angle,false,true,0).motion.id,1160+i)
        const stop=locomotion(k,walk,0,0,false,false,0)
        assert.ok([stance+40+i*2,stance+41+i*2].includes(stop.motion.id))
        assert.equal(locomotion(k,stop,1,angle,false,false,0).kind,'run')
        const pivot=locomotion(k,idle,1,angle,false,false,Math.PI)
        assert.equal(pivot.motion.id,stance+2)
      }
      assert.equal(locomotion(k,idle,1,0,true,false,0).motion.id,1020)
      const {p,b,tick}=duelRun(7,true)
      p.kit=k
      const forward={move:{x:0,z:-1}}
      tick(8,forward);assert.equal(p.gait.motion.id,stance+20)
      const {frame,motion}=p.gait
      tick(1,forward)
      const speed=((p.gait.frame-frame+motion.n)%motion.n)*strideSpeed(motion)
      assert.ok(Math.abs(speed-4.18)<.03)
      tick(1);assert.equal(p.gait.motion.id,stance+21)
      tick(34);assert.equal(p.gait.kind,'idle')
      tick(8,{...forward,sprint:true});assert.equal(p.gait.motion.id,1020)
      tick(8,{...forward,guard:true});assert.equal(p.gait.motion.id,1160)
      assert.ok(p.duelPose.every(Number.isFinite))
      tick(1);b.order('light');tick(1)
      assert.equal(p.gait,null)
      assert.equal(p.action.motion.id,stance+100)
    }
  }
})
arsenalTest('unarmed, neutral and one-handed carries use their own poses without changing the attack set',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  const common=movementLibrary(catalog,'common')
  const poses=[]
  for(const [key,stance] of [['common',0],['unarmed',2000],['sword_b',2000],['sword',0],['sword_b',3000]]){
    const {p,b,tick}=duelRun(7,true)
    p.travelProfile={key,stance,common,pack:movementLibrary(catalog,key)}
    tick(10)
    poses.push(p.duelPose.slice())
    assert.equal(p.gait.motion.id,stance)
    tick(10,{move:{x:0,z:-.3}})
    assert.equal(p.gait.motion.id,stance+30)
    tick(10,{move:{x:0,z:1}})
    assert.equal(p.gait.kind,'turn')
    tick(32,{move:{x:0,z:1}})
    assert.equal(p.gait.kind,'run')
    assert.ok(p.duelPose.every(Number.isFinite))
    b.order('light');tick(1)
    assert.equal(p.gait,null)
    assert.equal(p.action.motion,undefined)
  }
  for(let i=0;i<poses.length;i++)for(const other of poses.slice(i+1))assert.notDeepEqual(poses[i],other)
})
arsenalTest('offline roster, 21 stances, native attack tracks, close hits and distant misses',()=>{
  const catalog=JSON.parse(readFileSync('dojo-local/arsenal/catalog.json'))
  let actions=0,light=0,heavy=0
  for(const [key,rows] of Object.entries(catalog.groups)){
    const js=readFileSync('dojo-local/arsenal/'+key+'.js','utf8')
    const raw=inflateSync(Buffer.from(js.split('"')[1],'base64'))
    const pack=unpack(rows,new Float32Array(raw.buffer,raw.byteOffset,raw.length/4))
    actions+=pack.size
    if(!shape[key])continue
    for(const stance of order){
      const k=makeKit(catalog,key,pack,stance,stance+100,true)
      assert.equal(k.pack.get(stance).id,stance)
      const seq=k.table[stance]
      light+=seq[0].length;heavy+=seq[1].length
      for(const type of ['light','heavy']){
        for(const [index,id] of seq[Number(type==='heavy')].entries()){
          const motion=nextCut(k,type,index)
          assert.equal(motion.id,id)
          assert.equal(motion.data.length,392*motion.n)
        }
        for(const gap of [1.25,8]){
          const {p,b,events,tick}=duelRun(gap,true)
          p.kit=makeKit(catalog,key,pack,stance,stance+100,true)
          p.gripMode=k.paired?'dual':'both';p.leftBlade=k.paired
          b.lock();tick(7);b.order(type);tick(1)
          assert.equal(p.action.motion,pack.get(stance+(type==='heavy'?300:100)))
          tick(p.action.motion.n+8)
          const longThrow=key==='kama'&&stance===3000&&type==='heavy'
          assert.equal(events.filter(e=>e[1]==='hit').length,gap===8&&!longThrow?0:1,[key,stance,type,gap].join('/'))
        }
      }
    }
    const {b,p,tick,events}=duelRun(1.3,true)
    p.kit=makeKit(catalog,key,pack,2000,2000,true)
    b.order('study');tick(15)
    assert.equal(p.action.motion,pack.get(2000))
    tick(p.action.motion.n)
    assert.ok(!events.some(e=>e[1]==='hit'))
  }
  assert.deepEqual([actions,light,heavy],[2524,80,55])
})

// Compare the same ordered commands with the pre-migration 0.10.0 gameplay trace.
arsenalTest('63 legacy trajectories preserve action timing, travel, stamina, contacts and freeze',()=>{
  const digest=createHash('sha256')
  const rounded=(_,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v
  const values=a=>[a.hp,a.stamina,a.x,a.z,a.yaw,a.clip,a.pose,a.action?.name,a.action?.frame,a.action?.spent,a.action?.open]
  for(const key of ['katana','dual','yari','kama','axe','odachi','tonfa']){
    for(const stance of [2000,3000,4000])for(const gap of [1.25,2,3.4]){
      const {p,b,enemy,events}=comboRun(key,gap,stance),frames=[]
      for(let i=0;i<205;i++){
        if([0,19,35,137,163].includes(i))b.order('light')
        if(i===84)b.order('heavy')
        if(i===60)b.order('evade')
        b.step({charge:i>=84&&i<114,guard:i>=120&&i<130})
        frames.push([b.age,b.frozen,...values(p),...values(enemy)])
      }
      digest.update(JSON.stringify([frames,events],rounded))
    }
  }
  assert.equal(digest.digest('hex'),'c88a20e7fb50eb62a429a6c13081cd33478103873f8daed83fead34304111143')
})

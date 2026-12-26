import {register} from 'node:module'
register('../../tools/combat-loader.mjs',{parentURL:import.meta.url,data:{lab:true}})
import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorld,arts} from './world.js'
const {createArena,slots}=await import('./arena.js')

function exercise(){
  const events=[],w=makeWorld()
  const b=createArena(w,(name,a)=>events.push([name,a.id]))
  const tick=(n,input)=>{for(let i=0;i<n;i++)b.step(input)}
  b.start()
  return {w,b,p:w.player,events,tick}
}
test('ten combatants pursue, telegraph and finish an unguarded player',()=>{
  const {w,b,p,tick,events}=exercise()
  assert.equal(b.live().length,10)
  const z=b.foes[0].z
  tick(100)
  assert.ok(b.foes[0].z>z)
  assert.equal(p.hp,150)
  assert.ok(events.some(([name])=>name==='warn'))
  tick(1800)
  assert.equal(b.phase,'lost')
  assert.equal(p.hp,0)
  const f=w.frame
  tick(200)
  assert.equal(w.frame,f)
})
test('view toggle and target cycling preserve a cast, the battlefield and its resources',()=>{
  const {w,b,p,tick}=exercise()
  const first=b.lock()
  assert.equal(first,b.foes[0])
  b.order('katon')
  tick(17)
  const before=[w.frame,p.hp,b.stamina,...b.cool,...w.grid.kind]
  b.rig.setMode('overhead')
  assert.deepEqual([w.frame,p.hp,b.stamina,...b.cool,...w.grid.kind],before)
  assert.notEqual(b.lock(1),first)
  b.rig.setMode('follow')
  tick(60)
  assert.ok(first.hp<70)
  assert.ok(w.grid.kind.includes(3))
  assert.ok(b.cool[0]>0)
})
test('guard, timed dodge and substitution alter real enemy attack windows',()=>{
  for(const kind of ['guard','evade','decoy']){
    const {b,tick,events,p}=exercise()
    tick(115)
    if(kind!=='guard')b.order(kind)
    tick(25,{guard:kind==='guard'})
    assert.equal(p.hp,150,kind)
    if(kind==='guard')assert.ok(events.some(([id])=>id==='block'))
    if(kind==='evade')assert.ok(p.z>3.5)
    if(kind==='decoy'){
      assert.equal(b.substitute,0)
      assert.equal(b.logs.length,1)
      assert.ok(p.z<b.foes[0].z)
    }
  }
})
test('each hotkey spends stamina, has a finite cooldown and uses the shared scheduler',()=>{
  assert.equal(slots.length,10)
  for(const key of slots){
    const {b,w,tick}=exercise()
    b.lock();b.order(key);tick(1)
    assert.equal(w.magic.size,key==='phoenix'?5:1)
    assert.ok(b.cool[slots.indexOf(key)]>0)
    assert.ok(b.stamina<100)
    tick(115)
    assert.equal(w.magic.size,0,key)
    if(key==='rampart')assert.equal(b.walls.length,1)
    if(key==='darkfire')assert.ok(b.foes[0].dark>0)
    if(key==='shadow')assert.equal(w.copies.length,2)
    assert.ok(w.history.some(e=>e.label.includes(arts[key].title)))
  }
})
test('roll cancels windup without a hit, walls expire and the player stays in bounds',()=>{
  const {w,b,p,tick}=exercise()
  b.order('spiral');tick(11);b.order('evade')
  tick(32,{move:{x:0,z:1}})
  assert.ok(p.z<=4.74)
  assert.equal(w.magic.size,0)
  assert.equal(b.hits,0)
  tick(21)
  b.order('rampart',{x:0,z:2})
  tick(24)
  assert.equal(b.walls.length,1)
  tick(310)
  assert.equal(b.walls.length,0)
})
test('a locked combat run can win without resetting and transfers focus after kills',()=>{
  const {w,b,tick}=exercise()
  b.lock();b.order('shadow')
  for(let i=1;i<2000&&b.phase==='running';i++){
    if(i%55===0)b.order('heavy')
    if(i%115===0)b.rig.setMode(b.rig.mode==='follow'?'overhead':'follow')
    tick(1)
    if(b.target)assert.ok(b.target.hp)
  }
  assert.equal(b.phase,'won')
  assert.equal(b.live().length,0)
  assert.ok(w.player.hp>0)
})

test('camp permits movement and jumps but no combat until departure',()=>{
  const w=makeWorld(),b=createArena(w),p=w.player
  b.prepare()
  assert.equal(b.phase,'camp')
  assert.equal(w.visitors.length,2)
  assert.ok(b.foes.every(a=>a.hidden))
  b.order('katon')
  for(let i=0;i<200;i++)b.step()
  assert.equal(p.hp,150)
  assert.equal(w.magic.size,0)
  b.order('jump')
  for(let i=0;i<19;i++)b.step({move:{x:1,z:0}})
  assert.ok(p.lift>.8&&p.x>0)
  assert.equal(b.jumping,true)
  b.order('jump')
  for(let i=0;i<20;i++)b.step()
  assert.equal(p.lift,0)
  assert.equal(b.jumping,false)
  b.start()
  assert.equal(b.phase,'running')
  assert.equal(w.visitors,null)
  assert.equal(b.age,0)
  assert.equal(b.live().length,10)
  assert.ok(b.foes.every(a=>!a.hidden))
  assert.equal(p.x,0)
})

test('queued loadout actions are revalidated before stamina or cooldown is consumed',()=>{
  const {w,b,tick}=exercise()
  b.order('rampart',{x:2,z:.5},()=>false)
  tick(1)
  assert.equal(w.magic.size,0)
  assert.equal(b.stamina,100)
  assert.ok(b.cool.every(n=>!n))
  b.order('iai')
  b.clearOrder()
  tick(1)
  assert.equal(b.stamina,100)
  b.order('jump')
  tick(1)
  assert.ok(b.jumping)
  assert.equal(b.stamina,90)
})

test('offhand, sword arts and healing modify the running game',()=>{
  for(const [type,damage] of [['offhand',19],['iai',51],['riposte',37],['counter',40]]){
    const {b,p,tick}=exercise()
    const target=b.lock(0,b.foes[1])
    assert.equal(target,b.foes[1])
    target.x=p.x;target.z=p.z-1.3
    target.delay=200
    b.order(type,target)
    tick(38)
    assert.equal(target.hp,70-damage,type)
  }
  const {p,b}=exercise()
  assert.equal(b.take(6),false)
  p.hp=83
  assert.equal(b.take(6),true)
  assert.equal(p.hp,133)
  assert.equal(b.take(15),false)
})

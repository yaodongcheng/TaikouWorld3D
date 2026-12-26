import {register} from 'node:module'
register('../tools/combat-loader.mjs',{parentURL:import.meta.url,data:{lab:false}})
// Local asset checks, run after the Owari build verifies the source fingerprints.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createFixedClock} from '@astra/engine/simulation'
const {fieldCombat}=await import('../src/combat/pose.mjs')
import {fighter,melee} from '../src/combat/melee.mjs'
import {stepFront} from '../src/web/sim/personal.mjs'

const pack=JSON.parse(readFileSync(new URL('../labs/front/assets.json',import.meta.url)))
const special=JSON.parse(execFileSync(process.execPath,['tools/world-motion.mjs','--field'],{maxBuffer:2000000}))
const clips={stand:special[0],iai:special[5003],hurt:pack.army.hurt,fallBack:pack.army.fallBack}
for(const [name,c] of Object.entries(pack.clips)){
  if(name.startsWith('3664/')||/^3661\/300(02|12|14|16)$/.test(name))clips[name.slice(5)]={n:c.n,data:c.data}
}
for(const c of Object.values(clips))c.data=new Float32Array(Uint8Array.from(Buffer.from(c.data,'base64')).buffer)
const combat=fieldCombat(clips,pack.parents)
function setup(){
  const actors=[fighter('oda',1,0,-4,8),fighter('a',1,-2.6,-1,4),fighter('b',1,2.6,-1,4),
    fighter('v',-1,0,6,4),fighter('e',-1,-3,7.5,3),fighter('f',-1,3,7.5,3)]
  actors[3].pressLeader=true
  combat.reset(actors,false)
  return {actors,limit:55,t:0,parries:0,hits:0}
}
test('an enemy in the deployed roster actually defends an upper cut with the live blade',()=>{
  const f=setup(),defenders=[]
  combat.trace={record(tick,kind,data){
    if(kind==='exchange'&&['block','deflect','break'].includes(data.result))defenders.push(data.target)
  }}
  try{
    for(let i=0;i<850&&f.actors[0].hp&&f.actors.some(a=>a.side<0&&a.hp);i++)
      melee(f,{stance:3000,attack:true},1/60,combat)
    assert.ok(f.actors.some(a=>a.side<0&&defenders.includes(a.id)))
  }finally{delete combat.trace}
})
test('a short-lived ally covers the visible slow windup through real blade contact',()=>{
  const f=setup(),[p,a,,b]=f.actors
  f.actors=[p,a,b]
  p.x=4;p.y=-4;a.x=b.x=0;a.y=0;b.y=1.55;b.pressLeader=false;a.wait=10
  combat.reset(f.actors,false)
  const events=[]
  combat.trace={record(tick,kind,data){events.push(data)}}
  try{
    for(let i=0;i<330&&a.hp;i++)stepFront(f,{},combat)
    assert.ok(events.some(d=>d.target===a.id&&d.result==='hit'))
    assert.ok(events.some(d=>d.target===a.id&&d.result==='block'))
    assert.equal(f.alliedBlocks,1)
  }finally{delete combat.trace}
})
test('all catalog branches play their own poses, including held and released charge',()=>{
  const matrix=JSON.parse(readFileSync(new URL('../labs/elements/dojo-local/arsenal/catalog.json',import.meta.url))).matrix[3664]
  for(const [stance,chains] of Object.entries(matrix))for(const [heavy,sequence] of chains.entries()){
    const f=setup(),p=f.actors[0],seen=new Set()
    for(let i=0;i<200;i++){
      melee(f,{stance:+stance,attack:!heavy,heavy:!!heavy},1/60,combat)
      if(p.cut){
        seen.add(p.cut.id)
        assert.equal(combat.read(0,1).action,String(p.cut.id))
      }
    }
    assert.deepEqual([...seen],sequence)
  }
  for(const hold of [9,36]){
    const f=setup(),p=f.actors[0]
    for(let i=0;i<36;i++)melee(f,{heavy:true,charge:i<hold},1/60,combat)
    assert.equal(!!p.cut.charged,hold===36)
    assert.equal(p.cut.damage,hold===36?4:3)
  }
})
test('simultaneous targets resolve by sweep time, then stable identity across roster permutations',()=>{
  function hit(order){
    const f=setup(),[p,,,left,right]=f.actors
    f.actors=order?[p,right,left]:[p,left,right]
    for(const a of [left,right]){a.x=p.x;a.y=p.y+1.55}
    combat.reset(f.actors,false)
    const ids=[]
    for(let frame=1;frame<=34;frame++){
      p.cut={id:2100,frame,damage:2}
      combat.contacts(f.actors,(a,b)=>ids.push(b.id))
    }
    assert.equal(ids.length,1)
    return ids
  }
  assert.deepEqual(hit(true),hit(false))
})
test('all stances can move in four directions with guard held and release into a strike',()=>{
  for(const stance of [2000,3000,4000])for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){
    const f=setup(),p=f.actors[0]
    for(let i=0;i<30;i++){
      melee(f,{stance,x,y,guard:true},1/60,combat)
      assert.ok(p.block)
      assert.ok(combat.read(0,.5).pose.every(Number.isFinite))
    }
    assert.equal(p.stance,stance)
    assert.ok(Math.hypot(p.dx,p.dy)>0)
    melee(f,{attack:true},1/60,combat)
    assert.ok(!p.block&&p.cut)
  }
})
test('30, 60 and 144 Hz present the same 120 walking ticks without idle flashes',()=>{
  function run(hz){
    const f=setup(),clock=createFixedClock({hz:60,epsilon:1e-9})
    let y=6
    for(let i=0;i<2*hz;i++){
      clock.advance(1/hz,1,dt=>melee(f,{},dt,combat))
      const display=combat.read(3,clock.alpha)
      if(clock.index)assert.equal(display.action,'walk')
      assert.ok(display.y<=y+1e-7&&y-display.y<=2.05/hz+1e-6)
      y=display.y
      const first=display.pose.slice()
      assert.deepEqual(combat.read(3,clock.alpha).pose,first)
    }
    assert.equal(clock.index,120)
    const end=combat.read(3,1)
    return [end.y,end.frame,end.pose.slice()]
  }
  const reference=run(60)
  for(const hz of [30,144])assert.deepEqual(run(hz),reference)
})
test('six fighters preserve all contacts, stop frames and poses across render rates and stalls',()=>{
  function play(intervals){
    const f=setup(),clock=createFixedClock({hz:60,epsilon:1e-9}),events=[],snapshots=[]
    combat.trace={record(t,kind,data){events.push([t,kind,data])}}
    try{
      for(let n=0;clock.index<720;n++){
        clock.advance(intervals[n%intervals.length],1,()=>{
          if(snapshots.length>=720)return
          stepFront(f,{attack:true,stance:3000},combat)
          snapshots.push([f.combatTick,f.stop,f.outcome,...f.actors.map((a,i)=>{
            const pose=combat.read(i,1)
            return [a.hp,a.stamina,a.x,a.y,pose.action,pose.frame]
          })])
        })
        for(let i=0;i<f.actors.length;i++){
          const display=combat.read(i,clock.alpha)
          assert.ok(display.pose.every(Number.isFinite))
        }
      }
    }finally{delete combat.trace}
    assert.ok(events.some(([,k,d])=>k==='exchange'&&d.target==='v'&&d.result==='break'))
    assert.ok(snapshots.some(([,stop])=>stop>0))
    return {events,snapshots}
  }
  const baseline=play([1/60])
  for(const intervals of [[1/30],[1/144],[.007,.03,.12,.008,.014]])
    assert.deepEqual(play(intervals),baseline)
})
test('dojo contacts use the actual blade and a single contact budget across six bodies',()=>{
  for(const [index,range] of [[3,1.55],[4,1.55],[5,1.55],[5,2.3]]){
    const {actors}=setup(),p=actors[0]
    actors[index].y=p.y+range;actors[index].x=p.x
    combat.reset(actors,false)
    const hits=[]
    for(let frame=1;frame<=34;frame++){
      p.cut={id:2100,frame,damage:2}
      combat.contacts(actors,(a,b,act,hit)=>hits.push([b.id,hit.frame,hit.part]))
    }
    if(range===2.3)assert.deepEqual(hits,[])
    else{
      assert.equal(hits.length,1)
      assert.equal(hits[0][0],actors[index].id)
      assert.ok(hits[0][1]>12&&hits[0][1]<=31)
      assert.ok(hits[0][2])
    }
  }
})
test('a second target crossing one blade cannot consume an already spent cut',()=>{
  const {actors}=setup(),p=actors[0]
  for(const a of actors.slice(3,5)){a.x=p.x;a.y=p.y+1.55}
  combat.reset(actors,false)
  let hits=0
  for(let frame=1;frame<=34;frame++){
    p.cut={id:2100,frame,damage:2}
    combat.contacts(actors,()=>hits++)
  }
  assert.equal(hits,1)
})
test('turns use the short arc, collisions do not advance walking, and a new camp clears previous poses',()=>{
  const {actors}=setup(),p=actors[0]
  p.dir=Math.PI
  p.x+=.22
  combat.sample(actors)
  const display=combat.read(0,1)
  assert.ok(Math.abs(display.yaw-Math.PI)<=.431)
  assert.equal(display.action,'idle')
  p.dx=.08
  combat.sample(actors)
  assert.equal(combat.read(0,1).action,'run')
  const camp=[fighter('oda',1,0,-5,8),fighter('zen',1,0,2,4)]
  combat.reset(camp,true)
  assert.equal(combat.read(0,0).action,'idle')
  assert.equal(combat.read(1,0).action,'stand')
  assert.deepEqual(combat.read(0,0).pose.slice(),combat.read(0,1).pose)
})

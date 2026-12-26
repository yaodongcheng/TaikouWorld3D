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

const pack=JSON.parse(readFileSync(new URL('../labs/front/assets.json',import.meta.url)))
const special=JSON.parse(execFileSync(process.execPath,['tools/world-motion.mjs','--field'],{maxBuffer:2000000}))
const clips={stand:special[0],iai:special[5003],hurt:pack.army.hurt,fallBack:pack.army.fallBack}
for(const [name,c] of Object.entries(pack.clips)){
  if(name.startsWith('3664/'))clips[name.slice(5)]={n:c.n,data:c.data}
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

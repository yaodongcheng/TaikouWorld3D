import test from 'node:test'
import {readFileSync} from 'node:fs'
import {readAtlases,checkAtlas,joinViews} from './atlas-build.mjs'
import {createAtlasLayer} from './atlas.js'
import {Scene} from 'three'
import {createSpells} from './spells.js'
import bank from './spell-bank.json' with {type:'json'}
import assert from 'node:assert/strict'
import {makeWorld,dt,iceLife,iceCover,scorchLife,fireHeat} from './world.js'
import {makeRipples} from './puddles.js'
import {createFX} from '@astra/engine/fx'
function run(w,n){for(let i=0;i<n;i++)w.step()}
test('walk transfers fire across dry ground, lights timber, steam then wet',()=>{
  function play(hz,capacity){
    const fx=capacity&&createFX({capacity})
    const w=makeWorld(()=>fx&&fx.spawn({burst:30}))
    w.demo()
    let t=0
    const result=[]
    for(let i=0;i<10*hz;i++){
      t+=1/hz
      while(t+1e-10>=dt){
        w.step()
        if(fx)fx.update(dt)
        t-=dt
        if(w.frame%30===0) result.push([w.progress,w.player.hp,w.grid.active.size,w.people[3].hp,w.clouds.length])
      }
    }
    assert.ok(result.some(([p])=>p===3))
    assert.ok(result.some(([p,,,,steam])=>p===5&&steam))
    assert.ok(w.player.hp<100&&w.player.status.get('wet')&&!w.player.status.get('burn'))
    assert.ok(w.people[3].hp<100)
    assert.equal(w.queue.dropped,0)
    if(capacity===1)assert.ok(fx.dropped)
    return [result,w.history,w.grid.kind]
  }
  assert.deepEqual(play(30,0),play(60,1))
  assert.deepEqual(play(60,1),play(120,4096))
})
test('wet freeze stops pose and input, thaw leaves shock intact',()=>{
  const w=makeWorld(),a=w.people[1]
  w.paint(a.x,a.z,1.2,2)
  run(w,3)
  w.cast('frost',a.x,a.z)
  run(w,92)
  const pose=a.pose
  run(w,15)
  assert.ok(a.status.get('ice') && a.pose===pose)
  assert.equal(w.grid.kind[w.index(a.x,a.z)],5)
  w.apply(a,'shock');w.apply(a,'burn')
  assert.ok(!a.status.allows('cast')&&a.status.get('wet')&&!a.status.get('ice'))
  run(w,100)
  assert.ok(a.status.allows('move'))
})
test('conduct only through connected water then decay',()=>{
  const w=makeWorld()
  for(let x=-1;x<=3;x+=.5)w.paint(x,-3,.55,2)
  w.paint(-6.6,0,.8,2)
  w.cast('bolt',-1,-3)
  run(w,105)
  assert.ok(w.people[1].status.get('shock')&&w.people[2].status.get('shock'))
  assert.ok(!w.player.status.get('shock'))
  run(w,400)
  assert.ok(!w.people[1].status.get('shock')&&!w.grid.kind.includes(6))
})
test('wind carries fog, poison lingers outside, cleanse and long idle',()=>{
  const w=makeWorld()
  w.cast('mist',-6.6,0)
  run(w,245)
  assert.ok(w.clouds[0].x>-5&&w.player.status.get('poison'))
  w.cast('clean',-6.6,0)
  run(w,60)
  assert.ok(!w.player.status.get('poison'))
  run(w,36000)
  assert.equal(w.queue.pending+w.magic.size+w.clouds.length,0)
})
test('carry no heat through water and ignore stale contact after extinguishing',()=>{
  const w=makeWorld(),a=w.player
  w.cast('fire',-3.6,0)
  run(w,150)
  assert.equal(w.grid.kind[w.index(1,0)],1)
  a.goal=[-3.5,0]
  run(w,90)
  assert.ok(a.status.get('burn'))
  w.cast('water',a.x,a.z)
  run(w,35)
  assert.ok(!a.status.get('burn')&&a.status.get('wet'))
  w.paint(-2.4,0,1.2,2)
  a.goal=[1,0]
  run(w,170)
  assert.equal(w.grid.kind[w.index(1,0)],1)
  assert.ok(!a.status.get('burn'))
})
test('freeze interrupts windup, locks movement and leaves the other instances alone',()=>{
  const w=makeWorld(),a=w.player
  w.cast('fire',-3.6,0)
  w.apply(a,'ice')
  for(let i=0;i<120;i++)w.step(1,0)
  assert.equal(w.magic.size,0)
  assert.equal(w.grid.kind[w.index(-3.6,0)],1)
  assert.equal(a.x,-6.6)
  assert.equal(a.pose,0)
  assert.ok(w.people[1].pose>0)
  w.revive(a)
  w.step(1,0)
  assert.ok(a.x>-6.6)
  a.hp=1
  w.apply(a,'burn')
  run(w,66)
  assert.equal(a.hp+a.status.size,0)
  w.revive(a)
  assert.equal(a.hp,100)
  assert.ok(!a.status.size)
})
test('rain, freeze and fire on the same wet ground',()=>{
  const w=makeWorld(),a=w.people[2]
  w.rain=true
  run(w,36)
  assert.ok(a.status.get('wet'))
  w.rain=false
  w.cast('frost',a.x,a.z)
  run(w,80)
  assert.ok(a.status.get('ice'))
  w.cast('fire',a.x,a.z)
  run(w,80)
  assert.equal(w.grid.kind[w.index(a.x,a.z)],2)
  assert.ok(a.status.get('wet')&&a.status.allows('move'))
})
test('a blood pool freezes, thaws back to blood and carries current across a water boundary',()=>{
  const w=makeWorld(),at=x=>w.grid.kind[w.index(x,2)]
  for(let x=-4;x<0;x+=.31)w.paint(x,2,.57,x< -2?7:2)
  w.paint(2,2,.41,7)
  w.cast('frost',-3,2)
  run(w,70)
  assert.equal(at(-3),8)
  w.cast('fire',-3,2)
  run(w,70)
  assert.equal(at(-3),7)
  w.cast('bolt',-.5,2)
  run(w,108)
  assert.equal(at(-3),9)
  assert.equal(at(-1),6)
  assert.equal(at(2),7)
  run(w,240)
  assert.equal(at(-3),7)
  assert.equal(at(-1),2)
  w.cast('frost',-3,2)
  run(w,810)
  assert.equal(at(-3),7)
  w.cast('water',-3,2)
  run(w,70)
  assert.equal(at(-3),2)
})
test('shock transfer stops at a frozen strip and tearing down a pool cancels propagation',()=>{
  const w=makeWorld()
  for(let x=-4;x<=1;x+=.3)w.paint(x,2,.49,7)
  w.paint(-2,2,.89,8)
  w.cast('bolt',-3.5,2)
  run(w,87)
  assert.equal(w.grid.kind[w.index(-3.5,2)],9)
  assert.equal(w.grid.kind[w.index(0,2)],7)
  for(const i of w.grid.active)w.grid.set(i,0)
  run(w,300)
  assert.equal(w.grid.active.size,0)
  assert.equal(w.queue.pending,0)
})
test('ripples follow connected water, stop at dry or frozen tiles and settle at rest',()=>{
  const field=makeRipples(7,3,.32)
  const terrain={kind:new Uint8Array(21)}
  terrain.kind.set([2,2,6,5,2,0,2],7)
  const saved=terrain.kind.slice()
  field.sync(terrain)
  const energy=x=>{
    let total=0
    for(let y=0;y<field.height;y++)for(let i=0;i<8;i++){
      const index=2*(y*field.width+x*8+i)
      total+=Math.abs(field.slopes[index]-128)+Math.abs(field.slopes[index+1]-128)
    }
    return total
  }
  assert.ok(!field.impulse(0,0,.14,.02))
  assert.ok(field.impulse(-.64,0,.14,.02))
  field.advance()
  assert.ok(energy(1)>0&&field.consume()&&!field.consume())
  for(let i=0;i<12;i++)field.advance()
  assert.ok(energy(2)>0)
  assert.equal(energy(3)+energy(4)+energy(6),0)
  assert.deepEqual(terrain.kind,saved)
  terrain.kind[8]=5
  field.sync(terrain)
  assert.equal(energy(1),0)
  for(let i=0;i<130;i++)field.advance()
  assert.ok(field.slopes.every(v=>v===128))
})
test('ripples cannot wrap across a row or survive reset',()=>{
  const field=makeRipples(3,2,.32)
  const terrain={kind:Uint8Array.of(0,0,2,2,0,0)}
  field.sync(terrain)
  assert.ok(field.impulse(.46,-.16,.13,.01))
  for(let i=0;i<6;i++)field.advance()
  const bottom=field.width*field.height
  assert.ok(field.slopes.subarray(0,bottom).some(v=>v!==128))
  assert.ok(field.slopes.subarray(bottom).every(v=>v===128))
  field.clear()
  field.advance()
  assert.ok(field.slopes.every(v=>v===128))
})
test('wading uses a live water cast and foot contact, and can be taken over',()=>{
  const hits=[]
  const w=makeWorld((kind,x,z)=>hits.push([kind,x,z]))
  w.demo(true)
  run(w,90)
  assert.equal(w.player.x,-6.6)
  assert.equal(w.player.status.get('wet'),undefined)
  assert.equal(hits[0][0],'water')
  run(w,105)
  assert.equal(w.grid.kind[w.index(w.player.x,w.player.z)],2)
  assert.ok(w.player.status.get('wet'))
  const x=w.player.x,z=w.player.z
  w.take()
  run(w,220)
  assert.equal(w.auto,false)
  assert.equal(w.player.x,x)
  assert.equal(w.player.z,z)
  const other=makeWorld()
  other.demo(true)
  run(other,400)
  assert.ok(!other.auto&&other.player.status.get('wet'))
  assert.equal(other.player.hp,100)
  assert.equal(other.queue.dropped,0)
})
test('burnout holds an inert stain then retires it exactly on simulation time',()=>{
  const w=makeWorld(),i=w.index(0,2)
  w.grid.set(i,3,{duration:4})
  run(w,120)
  const heat=fireHeat(w.grid.ttl[i])
  run(w,119)
  assert.ok(fireHeat(w.grid.ttl[i])<heat)
  run(w,1)
  assert.equal(w.grid.kind[i],4)
  assert.equal(w.grid.ttl[i],scorchLife)
  w.player.x=0;w.player.z=2
  run(w,scorchLife*60-1)
  assert.equal(w.grid.kind[i],4)
  assert.equal(w.player.hp,100)
  assert.ok(!w.player.status.get('burn'))
  run(w,1)
  assert.equal(w.grid.kind[i],0)
  assert.ok(w.grid.ttl[i]===0&&!w.grid.active.has(i))
})
test('water or relighting replaces the residue timer',()=>{
  for(const spell of ['water','fire']){
    const w=makeWorld(),i=w.index(-4,2)
    w.grid.set(i,4,{duration:1.2})
    w.cast(spell,-4,2)
    run(w,90)
    assert.equal(w.grid.kind[i],spell==='water'?2:3)
    run(w,270)
    assert.equal(w.grid.kind[i],spell==='water'?2:4)
  }
})
test('poison on stone persists without a cloud, ticks after leaving and can be cleansed',()=>{
  const w=makeWorld(),a=w.player,x=a.x,z=a.z
  w.paint(x,z,.55,10)
  run(w,9)
  assert.ok(a.status.get('poison'))
  assert.equal(w.clouds.length,0)
  for(let j=0;j<66;j++)w.step(0,1)
  assert.equal(a.hp,97)
  assert.equal(w.grid.kind[w.index(x,z)],10)
  w.cast('clean',a.x,a.z)
  run(w,40)
  assert.ok(!a.status.get('poison'))
  w.cast('clean',x,z)
  run(w,60)
  assert.equal(w.grid.kind[w.index(x,z)],0)
})
test('flame crosses connected poison, water clears it and blocks spread',()=>{
  const w=makeWorld(),at=x=>w.grid.kind[w.index(x,2)]
  for(let x=-6;x<0;x+=.3)w.paint(x,2,.48,10)
  w.cast('water',-3,2)
  run(w,66)
  assert.equal(at(-3),2)
  w.cast('fire',-6,2)
  run(w,95)
  assert.equal(at(-4.9),3)
  assert.equal(at(-1),10)
  run(w,260)
  assert.equal(at(-4.9),4)
})
test('comparison casts real spells and allows manual interruption',()=>{
  const w=makeWorld()
  w.compare()
  run(w,209)
  assert.ok(w.people[1].status.get('shock'))
  assert.ok(w.people[2].status.get('poison'))
  assert.equal(w.grid.kind[w.index(0,1)],5)
  assert.equal(w.grid.kind[w.index(4.55,.28)],6)
  run(w,205)
  assert.equal(w.grid.kind[w.index(4.55,.28)],2)
  assert.equal(w.grid.kind[w.index(0,1)],5)
  const manual=makeWorld()
  manual.compare()
  manual.take()
  run(manual,209)
  assert.equal(manual.grid.kind[manual.index(0,1)],2)
  assert.ok(!manual.people[1].status.get('shock'))
})
test('ice cover thickens, holds and thins before the underlying liquid returns',()=>{
  assert.equal(iceCover(iceLife),0)
  assert.ok(Math.abs(iceCover(iceLife-.27)-.5)<1e-6)
  assert.equal(iceCover(iceLife-1),1)
  assert.equal(iceCover(2),1)
  assert.equal(iceCover(.59),.5)
  assert.equal(iceCover(0),0)
})

const entries=readAtlases()
function fixture(mode,capacity){
  const air=new Scene(),layer=createAtlasLayer(air,entries)
  const scene=new Scene(),v=createSpells(scene,bank,layer),fx=createFX({capacity:capacity||1})
  const hits=[],w=makeWorld((name,x,z)=>{
    hits.push([name,x,z])
    v.hit(name,[x,-z,.1])
  })
  v.reset(fx,capacity,mode,33)
  function step(n){
    for(let i=0;i<n;i++){
      w.step();v.sync(w.magic,()=>[-6.6,0,1]);fx.update(dt);v.tick(dt)
    }
  }
  function finish(){
    assert.equal(layer.count,0)
    assert.ok(air.children.every(m=>!m.visible))
    assert.equal(v.stats().active,0)
    assert.equal(v.stats().systems,0)
    assert.equal(v.stats().particles,0)
    assert.equal(v.lamp,undefined)
    assert.equal(fx.count,0)
    assert.equal(scene.children.length,1)
    v.dispose();fx.dispose()
    assert.equal(air.children.length,0)
    assert.equal(scene.children.length,0)
  }
  return {v,w,fx,step,finish,hits,air}
}
test('mixed, native and disabled effects give identical hits, damage and ground states',()=>{
  function play(mode,cap){
    const {v,w,fx,step,finish,hits}=fixture(mode,cap)
    const a=w.people[1],samples=[]
    for(const element of ['frost','fire']){
      w.paint(a.x,a.z,1.8,element==='fire'?1:2)
      w.cast(element,a.x,a.z,true)
      step(32)
      assert.equal(!!v.lamp,mode!=='off'&&!!cap)
      if(v.lamp)assert.equal(v.lamp.userData.color.b>1/2,element==='frost')
      assert.equal(fx.count>0,mode!=='off'&&!!cap)
      assert.equal(v.stats().systems>0,mode==='mixed'&&!!cap)
      for(let i=0;i<13;i++){
        step(16);samples.push([a.hp,w.grid.kind.slice(),a.status.size])
      }
    }
    assert.equal(hits.filter(([name])=>name==='frost').length,3)
    assert.equal(hits.filter(([name])=>name==='fire').length,3)
    assert.ok(a.hp<100)
    finish()
    return [hits,w.history,samples]
  }
  const ref=play('off',8192)
  for(const config of [['mixed',8192],['mixed',512],['native',8192],['mixed',0]])
    assert.deepEqual(play(...config),ref)
})
test('cancel detaches the light and drains trails without a hit',()=>{
  for(const at of [9,31]){
    const {w,v,hits,step,finish}=fixture('mixed',8192)
    w.cast('frost',5,0)
    step(at)
    assert.ok(v.lamp)
    if(at===31)assert.ok(v.stats().particles)
    w.magic.clear();v.sync(w.magic)
    assert.equal(v.lamp,undefined)
    step(180)
    assert.deepEqual(hits,[])
    finish()
  }
})
test('bad edits preserve the previous asset, low quality limits simultaneous mesh bursts',()=>{
  const {v,step,finish}=fixture('mixed',512)
  const bad=structuredClone(bank.fire)
  bad.tracks.find(t=>t.renderer==='mesh').settings.count=9999
  assert.throws(()=>v.set('fire',bad))
  for(let i=0;i<12;i++)v.hit('fire',[1,0,.2])
  step(2)
  assert.equal(v.stats().systems,8)
  assert.equal(v.stats().dropped,4)
  assert.ok(v.stats().particles>0)
  step(240)
  finish()
})
test('atlas metadata validates actual file bytes, channel format and dimensions',()=>{
  for(const entry of entries){
    const png=readFileSync('atlases/'+entry.id+'.png')
    assert.throws(()=>checkAtlas({...entry,width:entry.width+1},png))
    assert.throws(()=>checkAtlas({...entry,alpha:'premultiplied'},png))
    png[png.length-1]^=1
    assert.throws(()=>checkAtlas(entry,png),/hash/)
  }
})
test('sheet reuse, frame advance, import failure, visibility and shutdown',()=>{
  const {air,v,step,finish}=fixture('native',8192)
  const bad=structuredClone(bank.fire)
  bad.tracks.find(t=>t.renderer==='flipbook').settings.asset='missing'
  assert.throws(()=>v.set('fire',bad))
  for(let i=0;i<3;i++)v.hit('fire',[i,0,0])
  step(1)
  const mesh=air.children.find(m=>m.visible)
  assert.equal(mesh.geometry.instanceCount,3)
  const rect=mesh.geometry.attributes.rectA.array.slice(0,4)
  step(19)
  assert.notDeepEqual(mesh.geometry.attributes.rectA.array.slice(0,4),rect)
  assert.equal(v.stats().sheets,6)
  assert.equal(air.children.filter(m=>m.visible).length,2)
  step(160)
  finish()
})
test('steam follows its cloud with spell visuals off, capacity and clear affect only drawing',()=>{
  const {v,air,step,finish}=fixture('off',512)
  v.hit('fire',[0,0,0])
  assert.equal(v.stats().sheets,0)
  for(let i=0;i<10;i++)v.cloud('steam',[0,0,0]).move([i+1,2,3])
  step(1)
  assert.equal(v.stats().sheets,8)
  assert.equal(v.stats().sheetDrops,2)
  assert.equal(air.children.find(m=>m.visible).geometry.attributes.anchor.array[0],1)
  v.clear()
  finish()
})
test('burnout shares a drifting plume across adjacent cells, then releases the patch',()=>{
  const {v,step,finish,air}=fixture('mixed',512)
  for(const x of [0,.32,.64,2,4])v.afterburn(x,0)
  v.tick(dt,1)
  assert.equal(v.stats().sheets,2)
  assert.ok(air.children.find(m=>m.visible).geometry.attributes.anchor.array[0]>0)
  step(150)
  assert.equal(v.stats().sheets,0)
  v.afterburn(0,0)
  assert.equal(v.stats().sheets,1)
  step(150)
  finish()
})
test('angle sets require synchronized views, single-view assets still work',()=>{
  const [primary]=entries
  const {low,high,...base}=primary
  assert.equal(joinViews([base]).length,1)
  assert.throws(()=>joinViews([low,high]))
  assert.throws(()=>joinViews([base,low]))
  assert.throws(()=>joinViews([base,low,{...high,frames:high.frames+1}]))
  assert.equal(joinViews([base,low,high])[0].high.sha256,high.sha256)
})
test('lifetime curves and blend choices are per instance and reject malformed replacements',()=>{
  const {v,air,finish,step}=fixture('mixed',8192)
  const track=structuredClone(bank.fire.tracks.find(t=>t.renderer==='flipbook'))
  const def={version:1,tracks:[track]}
  const constant=v=>({keys:[[0,v],[1,v]]})
  Object.assign(track.settings,{color:[1,1,1],opacity:1,size:[1,3],rise:2,blend:'add',
    curves:{opacity:constant(.6),size:constant(.25),brightness:constant(1.5),rise:constant(.5)}})
  track.offset=[0,0,0]
  v.set('fire',def)
  v.hit('fire',[0,0,0])
  track.settings.blend='over'
  track.settings.curves.brightness=constant(.5)
  v.set('fire',def)
  for(const change of [{blend:'bad'},{curves:{typo:constant(.3)}},
    {curves:{opacity:constant(1.1)}},{curves:{size:{keys:[[0,0],[.001,1],[1,1]]}}}]){
    const bad=structuredClone(def)
    Object.assign(bad.tracks[0].settings,change)
    assert.throws(()=>v.set('fire',bad))
  }
  v.hit('fire',[1,0,0])
  step(1)
  const {anchor,shade,extinction}=air.children.find(m=>m.visible).geometry.attributes
  assert.equal(anchor.getY(0),1)
  assert.equal(anchor.getW(0),1.5)
  assert.equal(shade.getX(0),1.5)
  assert.equal(shade.getX(1),.5)
  assert.ok(Math.abs(shade.getW(0)-.6)<1e-6)
  assert.equal(extinction.getX(0),0)
  assert.equal(extinction.getX(1),1)
  step(45)
  finish()
})
test('dojo abilities resolve the same way with and without their renderers',()=>{
  for(const mode of ['mixed','native','off'])for(const [name,hp] of Object.entries({katon:73,shadow:68,spiral:58,chidori:65})){
    const {v,w,step,finish,hits}=fixture(mode,8192)
    assert.equal(w.jutsu(name,2,1.25),false)
    w.dojo()
    assert.equal(w.jutsu(name,2,1.25),true)
    assert.equal(w.jutsu('shadow',2,1.25),false)
    step(46)
    const dash=['chidori','spiral'].includes(name)
    assert.equal([...v.forms].length,+(dash&&mode!=='off'))
    assert.equal(w.copies.length,name==='shadow'?2:0)
    step(name==='shadow'?94:44)
    const target=w.people[1]
    assert.equal(target.hp,hp)
    assert.equal(w.magic.size,0)
    if(name==='katon'){
      assert.equal(w.grid.kind[w.index(2,1.25)],3)
      assert.ok(target.status.get('burn'))
    }
    if(name==='shadow')assert.equal(hits.filter(h=>h[0]==='strike').length,2)
    if(name==='spiral'){
      assert.ok(target.x>2&&target.push>0)
      step(30)
      assert.ok(target.x>3.6&&target.x<3.7)
    }
    if(name==='chidori')assert.ok(target.status.get('shock'))
    assert.ok(Math.abs(w.player.x-(dash?1.32:-3.2))<1e-5)
    step(360)
    assert.equal(w.copies.length,0)
    assert.equal([...v.forms].length,0)
    if(name==='katon')assert.equal(w.grid.kind[w.index(2,1.25)],4)
    finish()
  }
})
test('interrupting a hand effect clears attached forms, does not teleport, damage or summon',()=>{
  const {w,v,step,finish}=fixture('mixed',512)
  w.dojo()
  for(const name of ['spiral','chidori','shadow']){
    w.jutsu(name,2,1.25);step(16)
    w.magic.clear();step(70)
    assert.equal([...v.forms].length,0)
    assert.equal(w.player.x,-3.2)
    assert.equal(w.people[1].hp,100)
    assert.equal(w.copies.length,0)
  }
  const bad=structuredClone(bank.chidori)
  bad.tracks[0].settings.count=17
  assert.throws(()=>v.set('chidori',bad))
  w.jutsu('chidori',2,1.25);step(58)
  const before=w.player.x
  assert.ok(before>-3.2&&before<1.32)
  w.magic.clear();step(180)
  assert.equal(w.player.x,before)
  assert.equal(w.people[1].hp,100)
  finish()
})
test('lightning contact charges the wet flank and can paralyze the attacker in the water',()=>{
  const w=makeWorld()
  w.dojo()
  const {x,z}=w.people[2]
  w.jutsu('chidori',x,z)
  run(w,83)
  assert.equal(w.grid.kind[w.index(x,z)],6)
  assert.ok(w.people[2].status.get('shock'))
  assert.ok(w.player.status.get('shock'))
  assert.equal(w.jutsu('katon',1,0),false)
})

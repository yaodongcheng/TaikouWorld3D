// Local only. Do not rebuild the product, run embedded code or touch player saves.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import survey from './world-grid.cjs'
import {opening,day} from '../src/web/sim/scenario.mjs'
import {world} from '../src/web/sim/world.mjs'

const read=path=>readFileSync(new URL('../'+path,import.meta.url))
const normalize=text=>text.replaceAll('\r\n','\n')
test('军令样本与现有尾张包的沙盘模块、地图指纹和通行数据一致',()=>{
  const html=read('dist/太阁世界.html')
  console.log('尾张 SHA-256',createHash('sha256').update(html).digest('hex'))
  function section(start,end){
    const i=html.indexOf(start),j=html.indexOf(end,i+start.length)
    assert.ok(i>=0&&j>i,start)
    return JSON.parse(html.toString('utf8',i+start.length,j))
  }
  const imports=section('<script type="importmap">','</script>').imports
  assert.equal(normalize(Buffer.from(imports['@ai/owari'].split('base64,')[1],'base64').toString()),
    normalize(read('src/ai/owari.mjs').toString()))
  for(const name of ['desk','world','corps','signals','scenario','battle','formations','personal']){
    const source=normalize(read('src/web/sim/'+name+'.mjs').toString())
      .replace("from '../../ai/owari.mjs'","from '@ai/owari'")
      .replace(/from '\.\/(\w+)\.mjs'/g,"from '@owari/$1'")
      .replace(/from '\.\.\/\.\.\/combat\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
    const packed=Buffer.from(imports['@owari/'+name].split('base64,')[1],'base64')
    assert.ok(normalize(packed.toString())===source,'模块不一致 '+name)
  }
  const meta=section('const meta = ','\n')
  assert.equal(meta.owariPlay,true)
  assert.equal(meta.owariHash,survey.hash)
  for(const file of ['fields.gz','main-roads.gz','surface/far.gz'])
    assert.ok(html.includes(read('assets/world/'+file).toString('base64')),file)
  for(const file of ['campaign','travel','settlements'])
    assert.ok(html.includes(normalize(read('src/web/world/'+file+'.js').toString())),file)
})

test('子时义元召回外队，受令与收到回执分离，在途重读不多派一人',()=>{
  const map=opening(survey.grid,survey.roster,survey.hash)
  const g=world(map)
  assert.ok(g.act('接管','ima').ok)
  const state=game=>JSON.parse(game.save())
  const roster=game=>game.view().houses[0].roster.find(r=>r.id==='wing')
  const before=state(g).units.ima.roll
  assert.ok(g.act('召回').ok)
  const sent=state(g),order=sent.orders[0],runner=sent.mail.find(m=>m.id===order.mail).carrier
  assert.deepEqual(sent.units.ima.roll,before.filter(id=>id!==runner))
  assert.equal(order.state,'在途')
  assert.ok(g.request(sent.inputs.at(-1)).ok)
  assert.equal(state(g).orders.length,1)
  const step=(game,n)=>{
    game.pause('decision',false)
    game.advance(n)
  }
  step(g,3600)
  assert.equal(state(g).units.wing.path.goal,'north')
  const checkpoint=g.save()
  const run=game=>{
    const waiting=()=>{
      assert.equal(roster(game).order.answer,'待回执')
      assert.equal(roster(game).post,undefined)
      assert.equal(game.view().orders.length,0)
      assert.ok(!game.view().events.some(e=>e.kind==='受令'||e.detail.type==='回执'))
    }
    waiting()
    const probe=world(map,{},game.save())
    step(probe,3600)
    const {answer,received}=roster(probe).order
    assert.equal(answer,'受令')
    const accepted=state(probe).orders[0].answer
    assert.ok(accepted>game.time&&accepted<received)
    step(game,accepted-game.time)
    const s=state(game)
    assert.equal(s.units.wing.path.goal,'pass')
    assert.equal(s.units.wing.executing,order.seq)
    assert.ok(s.events.some(e=>e.kind==='受令'&&e.actor==='wing'&&e.detail.seq===order.seq))
    assert.ok(s.mail.some(m=>m.active&&m.type==='回执'&&m.carrier===runner))
    waiting()
    step(game,received-game.time-1)
    waiting()
    step(game,1)
    assert.equal(roster(game).order.answer,'受令')
    assert.equal(roster(game).order.received,received)
    assert.deepEqual(state(game).units.ima.roll,before)
    const arrival=s.units.wing.path.end
    assert.ok(arrival>received&&arrival<=day)
    while(game.time<arrival){
      const time=game.time
      step(game,arrival-time)
      assert.ok(game.time>time)
    }
    const end=state(game)
    assert.equal(end.units.wing.at,'pass')
    assert.equal(end.orders[0].state,'完成')
    for(const type of ['军令','回执'])
      assert.equal(end.events.filter(e=>e.kind==='收到'&&e.detail.type===type&&e.detail.seq===order.seq).length,1)
    console.log({accepted,received,arrival})
    return end
  }
  assert.deepEqual(run(g),run(world(map,{},checkpoint)))
})

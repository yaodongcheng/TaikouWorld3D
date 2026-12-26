import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {companies} from '../src/web/sim/formations.mjs'
import {position} from '../src/web/sim/scenario.mjs'

test('Owari routes roster models and picking through the map renderer',()=>{
  const source=name=>readFileSync(new URL('../src/web/'+name,import.meta.url),'utf8')
  const desk=source('sim/desk.mjs')
  assert.match(desk,/drawCompany\(models,frame\)/)
  assert.match(desk,/figures\.filter/)
  assert.match(source('world/campaign.js'),/drawMember\(actor,matrix/)
  assert.match(source('world/map-cast.js'),/mesh\(company.oda\)/)
  assert.match(source('world/map-cast.js'),/mesh\(company.foot\)/)
})
const camera={pixels:130,right:{x:1,y:0},selected:'oda',debug:false}
const path={start:0,end:2000,legs:[{x:10,y:10,t:0},{x:10,y:12,t:1000},{x:13,y:12,t:2000}]}
const unit={id:'oda',side:'oda',name:'织田信长',fit:161,ready:40,delay:900}
const idle={...unit,x:10,y:10,at:'zen'}
function march(now){
  return {...unit,path,...position(path,now),tail:position(path,now-unit.delay)}
}
test('the commander stays on his route and the column trails around the bend',()=>{
  const now=1500
  const view={units:[march(now)],now,mail:[]}
  const copy=structuredClone(view)
  const [company]=companies(view,camera)
  const [leader,...foot]=company.actors
  assert.equal(leader.commander,'oda')
  assert.equal(leader.mounted,true)
  assert.equal(leader.heading,0)
  assert.equal(leader.x,11.5)
  assert.ok(foot.length>=4&&foot.every(a=>!a.mounted&&a.goal))
  assert.equal(foot.at(-1).y,view.units[0].tail.y)
  assert.equal(foot.at(-1).heading,Math.PI/2)
  assert.deepEqual(companies(view,camera),[company])
  assert.deepEqual(view,copy)
  const [rest]=companies({units:[idle],now,mail:[]},camera)
  assert.ok(rest.actors.every(a=>!a.goal&&!a.phase))
  assert.ok(companies(view,{...camera,pixels:18})[0].actors.length<company.actors.length)
})
test('reported units stay at their last observation and a rider carries each in-flight order',()=>{
  const report={id:'wing',x:18,y:11,source:'目击',seen:150,side:'ima'}
  const mail={id:'m4',from:'oda',carrier:'oda-8',path,x:13,y:10}
  const view={now:800,units:[idle,report],mail:[mail]}
  const list=companies(view,camera)
  assert.equal(list.length,3)
  const sighting=list.find(p=>p.u===report)
  assert.equal(sighting.report,true)
  assert.equal(sighting.actors[0].x,18)
  assert.ok(sighting.actors.every(a=>!a.goal))
  const runner=list.find(p=>p.courier)
  assert.equal(runner.actors.length,1)
  assert.ok(runner.actors[0].mounted&&runner.actors[0].goal)
  assert.equal(companies({...view,units:[idle],mail:[]},camera).length,1)
})
test('opponents in contact face each other, and separate formations do not move the simulation',()=>{
  const enemy={id:'ima',x:10,y:10,side:'ima',source:'同阵'}
  const camp={units:[enemy,{...idle,battle:'b1'}],now:500,mail:[]}
  const [a,b]=companies(camp,camera)
  assert.equal(a.center.x,10)
  assert.ok(b.center.x>a.center.x)
  assert.ok(a.actors.every(p=>p.fighting&&Math.cos(p.heading)>0))
  assert.ok(b.actors.every(p=>p.fighting&&Math.cos(p.heading)<0))
  assert.equal(enemy.x,10)
})

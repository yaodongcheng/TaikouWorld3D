import './combat.test.mjs'
import {fieldCall,fieldHour} from '../src/web/shared/field-status.mjs'
import {fixtureContact} from './fixture-contact.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fighter,melee} from '../src/combat/melee.mjs'

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
test('E21 follows each speaker, keeps the pointer on its owner and yields overlapping space',t=>{
  const nodes=[]
  const parent={clientWidth:1280,clientHeight:720,querySelector:()=>({offsetHeight:70}),append:n=>nodes.push(n)}
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement:tag=>({
    style:{},offsetHeight:90,offsetWidth:tag==='b'?80:300,
    toggleAttribute(key,on){this[key]=on},
    append(words,name){this.firstChild=words;this.lastChild=name}
  })}
  const draw=fieldCall(parent)
  const calls=[{speaker:5,name:'敌将',words:'迎战'},{speaker:2,name:'近卫',words:'示警'}]
  const paint=x=>draw(calls,id=>id===5?{x:650,y:310,locked:true}:x&&{x,y:300})
  paint(150)
  assert.deepEqual(nodes.map(n=>n.lastChild.textContent),['敌将','近卫'])
  assert.ok(nodes.every(n=>!n.hidden))
  assert.deepEqual(nodes.map(n=>n['data-locked']),[true,false])
  paint(75)
  assert.equal(nodes[1].style.transform,'translate(-75px,210px)')
  assert.equal(nodes[1].firstChild.style.transform,'translateX(75px)')
  paint(645)
  assert.deepEqual(nodes.map(n=>n.hidden),[false,true])
  paint(null)
  assert.ok(nodes[1].hidden)
  draw(calls,id=>({x:id===5?110:1170,y:120}))
  assert.ok(nodes.every(n=>n.hidden))
  draw(calls.slice(0,1),()=>({x:505,y:168}))
  assert.equal(nodes[0].style.transform,'translate(355px,84px)')
  assert.ok(!nodes[0].hidden)
  draw(calls.slice(0,1),()=>({x:505,y:140,marked:true}))
  assert.equal(nodes[0].firstChild.style.transform,'translateX(80px)')
  assert.ok(!nodes[0].hidden)
  paint(1000)
  assert.ok(nodes.every(n=>!n.hidden))
  draw(null)
  assert.ok(nodes.every(n=>n.hidden))
  assert.equal(nodes.length,2)
})
test('scene and campaign clocks agree across noon and midnight',()=>{
  assert.equal(fieldHour(0,8),'辰时')
  assert.equal(fieldHour(3*3600,8),'午时')
  assert.equal(fieldHour(23*3600),'子时')
  assert.equal(fieldHour(86400*81+3*3600,8),fieldHour(11*3600))
})
test('Owari enters the shared Kiyosu and dojo interaction path',()=>{
  const field=read('src/web/sim/field.js'),controls=read('src/web/sim/interaction.mjs')
  assert.match(field,/return bindField\(/)
  for(const call of ['mountField(','createDojoMeters(','utterance(','createViewRig(','field.vitals(','field.inputMap','field.view(','fieldActions('])
    assert.ok(controls.includes(call),call)
  assert.doesNotMatch(field+controls,/live-help|live-life|live-talk|<meter|KeyJ|KeyK/)
  const adapter=read('src/web/shared/visit-field.js')
  assert.doesNotMatch(controls+read('src/web/sim/field.css'),/\bpoise\b|meters\.paint\([^,]+,\s*null\s*,/)
  assert.match(controls,/field\.vitals\(a\.hp,a\.max,Math\.ceil\(a\.stamina\)/)
  assert.match(controls,/meters\.paint\(label\.firstChild,b\.hp\/b\.max,1-b\.stamina\/100/)
  assert.doesNotMatch(controls+adapter+read('src/web/life/main.mjs'),/stanceWheel|stancePrompt|stancePick|createStanceWheel|field\.pick\(|选段|releaseModifier/)
  assert.doesNotMatch(controls,/goal\.onclick|className='ink goal'/)
  for(const entry of [controls,read('src/web/life/main.mjs')]){
    assert.match(entry,/taskStrip\(/)
    assert.match(entry,/fieldDial\(/)
  }
  const build=read('tools/world_preview.py')
  for(const entry of ['dojo_field(root)','career/\'field.css\'','field_cast(root)','interaction.mjs','dojo-hud.js','field-status.mjs','field-status.css'])
    assert.ok(build.includes(entry),entry)
  assert.match(build,/checks = \['tests\/owari-interaction\.test\.mjs', 'tests\/owari-companies\.test\.mjs'\]/)
  assert.match(build,/subprocess.run\(\['node','--test',\*checks\].*check=True/)
  const scripts=JSON.parse(read('package.json')).scripts
  assert.ok(scripts['test:core'].includes('owari-interaction.test.mjs'))
  assert.ok(scripts['test:owari:play'].includes('owari-browser.py --field'))
  assert.match(read('src/web/career/map.js'),/return utterance\(/)
  assert.ok(read('AGENTS.md').includes('docs/design/BASELINE.md'))
  for(const [,file] of read('docs/design/BASELINE.md').matchAll(/\]\(([^)]+)\)/g))
    assert.ok(read('docs/design/'+file).length,file)
})
function bout(){
  const p=fighter('oda',1,0,0,8),e=fighter('foe',-1,0,1.5,10)
  const f={actors:[p,e],limit:55,t:0,hits:0,parries:0}
  return {p,e,f,tick:(input={},n=1)=>{while(n--)melee(f,input,1/60,fixtureContact)}}
}
test('a late tap survives to the next branch, holding guard or releasing auto cancels it',()=>{
  for(const kind of ['tap','release','guard']){
    const {tick,p,e}=bout()
    e.y=20
    tick({attack:true})
    tick({},22)
    if(kind!=='release')tick({attack:true,tap:true})
    else tick()
    tick({guard:kind==='guard'},11)
    if(kind==='tap')assert.equal(p.cut.id,2110)
    else assert.equal(p.cut,null)
  }
})
test('roll directions and an exposed target are bound to the selected action',()=>{
  for(const [x,y,id] of [[0,1,1090],[0,-1,1091],[-1,0,1092],[1,0,1093]]){
    const {p,tick}=bout()
    tick({x,y,roll:true})
    assert.equal(p.rollClip,id)
  }
  const {p,e,tick}=bout()
  e.broken=1.15
  tick({attack:true})
  assert.equal(p.cut.id,3300)
  assert.equal(p.cut.execute,true)
})
test('katana contact respects the dojo frames, stance, heavy attack and iai',()=>{
  for(const [input,on,damage] of [[{attack:true},12,2],[{heavy:true},22,3],[{stance:3000,attack:true},23,3],[{stance:4000,attack:true},10,1],[{skill:true},32,5]]){
    const {p,e,tick,f}=bout()
    tick(input,on-1);assert.equal(e.hp,10)
    tick();assert.equal(e.hp,10-damage)
    assert.ok(p.stamina<100)
    tick({},10);assert.equal(f.hits,1)
  }
})
test('timed parry, sustained block, break, recovery, dodge and limited medicine',()=>{
  const {p,e,tick,f}=bout()
  e.wind=.01;tick({guard:true})
  assert.equal(f.deflects,1);assert.equal(p.hp,8)
  tick({guard:true},12);e.hit=0;e.wind=.01;tick({guard:true})
  assert.equal(f.parries,2);assert.equal(f.deflects,1);assert.ok(p.stamina<100)
  p.stamina=5;e.wind=.01;tick({guard:true});assert.ok(p.broken)
  tick({attack:true},35);assert.equal(p.stamina,0);assert.equal(p.cut,null)
  tick({},40);assert.ok(p.stamina>0)
  const b=bout()
  b.e.wind=.01;b.tick({roll:true});assert.equal(b.p.hp,8);assert.ok(b.p.y<0)
  b.tick({},33);b.p.hp=2;b.tick({use:true})
  assert.equal(b.p.hp,5);assert.equal(b.p.medicine,2)
})

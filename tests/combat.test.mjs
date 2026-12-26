import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fighter,melee} from '../src/combat/melee.mjs'
import {createSparring} from '../src/combat/sparring.mjs'

const root=new URL('../',import.meta.url)
const read=name=>readFileSync(new URL(name,root),'utf8')
test('combat belongs to the game, with no dependencies on a lab, browser or scenario',()=>{
  for(const file of readdirSync(new URL('src/combat/',root),{recursive:true})){
    if(!/\.[cm]?js$/.test(file))continue
    const code=read('src/combat/'+file)
    for(const [,id] of code.matchAll(/(?:from\s*|import\s*(?:\(\s*)?|require\(\s*)['"]([^'"]+)['"]/g)){
      assert.ok(/^(@astra\/engine\/[\w-]+|three|\.\/[\w-]+\.mjs)$/.test(id),file+' imports '+id)
    }
    assert.doesNotMatch(code,/\b(document|window|localStorage|globalThis)\s*[.[]\w|fetch\(/,file)
  }
  for(const file of readdirSync(new URL('src/web/',root),{recursive:true})){
    if(/\.[cm]?js$/.test(file))assert.doesNotMatch(read('src/web/'+file),/labs\/|fixture-contact/,file)
  }
  const arena=read('labs/elements/arena.js'),field=read('src/web/sim/personal.mjs')
  assert.match(arena,/createSparring\(/)
  assert.match(field,/melee\(f,input,/)
  assert.doesNotMatch(arena+field,/function (contact|sweepBlade|recover|melee|strikeTiming)\(/)
  assert.match(read('src/combat/pose.mjs'),/duel\.contacts\(/)
  assert.match(read('src/web/sim/interaction.mjs'),/combat\.read\(i,clock.alpha\)/)
  assert.ok(JSON.parse(read('package.json')).scripts['test:owari:play'].includes('owari-dojo.test.mjs'))
})
test('a missing weapon controller fails before a field tick can change state',()=>{
  const f={actors:[fighter('p',1,0,0,8)]},before=structuredClone(f)
  assert.throws(()=>melee(f,{},1/60),/接触判定/)
  assert.deepEqual(f,before)
})
test('sparring and field resolve the same contact at both edges of the parry window, on break and behind',()=>{
  for(const [ticks,stamina,behind,expected] of [[8,100,false,'deflect'],[9,100,false,'block'],[9,10,false,'break'],[9,100,true,'hit']]){
    const p=fighter('p',1,0,0,8),a=fighter('a',-1,0,behind?-1:1,8)
    Object.assign(p,{stamina,guardTime:(ticks-1)/60,block:true})
    const act={damage:1,heavy:false}
    const f={actors:[p,a],hits:0,parries:0}
    const d={...p,z:0,yaw:0},e={...a,z:a.y,yaw:Math.PI}
    const noop=()=>{},hit={}
    const duel={contacts(player,enemy,guard,line,resolve){resolve(enemy,player,act,hit)},
      recoil(b){b.action={duration:60}}}
    const spar=createSparring({p:d,duel,defense:()=>({guard:true,guardTime:ticks}),
      now:()=>1,broken:()=>false,freeze:noop,escape:noop,emit:noop,observe:noop,
      stopGuard:noop,clearOrder:noop,interrupt:noop})
    spar.step(e,true,1)
    melee(f,{guard:true},1/60,{contacts(actors,resolve){
      if(behind)p.dir=0
      resolve(a,p,act)
    }})
    assert.equal(hit.result,expected)
    assert.equal(p.hp,d.hp)
    assert.equal(p.stamina,d.stamina)
    assert.equal(a.stamina,e.stamina)
    assert.equal(!!p.broken,expected==='break')
    assert.equal(!!f.deflects,expected==='deflect')
  }
})

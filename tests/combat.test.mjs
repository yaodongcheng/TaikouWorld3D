import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fighter,melee} from '../src/combat/melee.mjs'
import {createSparring} from '../src/combat/sparring.mjs'
import {applyDamage,defenseResult,guardFacing,recordExchange,consumeStrike,landProjectile} from '../src/combat/exchange.mjs'
import {commitWounds} from '../src/web/sim/battle.mjs'
import {stepFront} from '../src/web/sim/personal.mjs'
import {selectOpponent,fieldSight,viewClearance,searchDue} from '../src/combat/spatial.mjs'
import {animationGraph,compileAnimationController,samplePoseRows} from '@astra/engine/animation'
import {weapon,armyWeapon,siegeWeapon} from '../src/combat/weapon-mesh.mjs'
import {createHash} from 'node:crypto'
import {createEventTrace} from '@astra/engine/simulation'

const root=new URL('../',import.meta.url)
const read=name=>readFileSync(new URL(name,root),'utf8')
test('an in-flight arrow survives a tier change and round trip, never retargets or lands twice',()=>{
  const shot={life:1,tx:2,tz:3,targetId:'a'},a={id:'a',x:2,z:3,hp:1}
  assert.equal(landProjectile(shot,.99,a,.71),null)
  const copy=JSON.parse(JSON.stringify(shot))
  assert.equal(landProjectile({...copy},1,{...a,x:8},.71),false)
  assert.equal(landProjectile({...copy},1,{...a,id:'b'},.71),false)
  assert.equal(landProjectile(copy,1.02,a,.71),true)
  assert.equal(landProjectile(structuredClone(copy),2,a,.71),null)
})
test('strategic and physical losses use a single ledger and reject a stale batch atomically',()=>{
  const w={units:{u:{side:'oda',roll:['a','b']}},people:{a:{},b:{}}}
  const b={id:'east',units:['u'],front:{u:['a','b']},losses:{oda:0,ima:0}}
  for(const batch of [['a','a'],['a','c']]){
    assert.throws(()=>commitWounds(w,b,batch))
    assert.equal(w.people.a.wound,undefined)
  }
  assert.deepEqual(commitWounds(w,b,['b']),{oda:1,ima:0})
  assert.deepEqual(b.front.u,['a'])
  assert.throws(()=>commitWounds(w,b,['a','b']))
  assert.equal(w.people.a.wound,undefined)
  assert.equal(b.losses.oda,1)
})
test('hit stop preserves action and one queued evade while campaign seconds advance',()=>{
  const p=fighter('p',1,0,0,8),foe=fighter('e',-1,0,4,3)
  const f={actors:[p,foe],stop:4,t:0,limit:55}
  let held=0
  const combat={contacts(){},hold(){held++}}
  for(let i=0;i<4;i++)stepFront(f,i?{}:{roll:true},combat)
  assert.equal(held,4);assert.equal(f.t,4/60);assert.equal(p.stamina,100)
  stepFront(f,{},combat)
  assert.equal(p.stamina,82);assert.equal(p.rollClip,1091)
  assert.equal(f.deferred,undefined)
})
test('阵前真实动作表按实例重入，连续同令与显示换档不重开命中',()=>{
  const src=read('labs/front/army.js')
  const factory=new Function('compileAnimationController','clips',
    src.slice(src.indexOf('const hitFrames='),src.indexOf('let roster=[]'))+';return spawnAnim')(
    compileAnimationController,{idle:{n:60},cut:{n:60},hurt:{n:30}})
  const marks=[],a=factory(e=>marks.push([a.instance,e.key])),b=factory()
  for(let tick=0;tick<91;tick++){
    a.step(1/30,{want:tick<60?'cut':tick===60?'hurt':'idle'})
    for(const stride of [1,4,1])samplePoseRows({},{first:0,n:60},a.time*60,{stride})
  }
  assert.deepEqual(marks,[[2,'cut'],[3,'cut']])
  assert.equal(a.state,'move/idle')
  assert.equal(b.time,0)
})

test('烬关实装动作时钟随积雪减速，静止弓与限时动作分离',()=>{
  const src=read('labs/emberfall/company.js')
  const program=src.slice(src.indexOf('const companyRows='),src.indexOf('for(const side of [-1,1])post'))+
    src.slice(src.indexOf('function frameFor('),src.indexOf('function startAssault('))
  const {a,advance,play,frameFor}=new Function('compileAnimationController','samplePoseRows',`
    const troops=[],clips={ready:{first:0,n:24},run:{first:24,n:36},bow:{first:60,n:90}}
    let time=0
    const between=()=>0,pi=Math.PI,strideRow=(a,c)=>c.first
    ${program}
    return {a:post(0,0,0,'run'),advance(a,dt){time+=dt;syncMotion(a)},play,frameFor}
  `)(compileAnimationController,samplePoseRows)
  advance(a,.25);a.since+=.125;advance(a,.25)
  assert.equal(frameFor(a),22.5)
  play(a,'bow');advance(a,.25)
  assert.equal(frameFor(a),0)
  play(a,'bow',3);a.drawing=true;advance(a,.25)
  assert.equal(frameFor(a),15)
  const instance=a.anim.instance
  play(a,'bow',3)
  assert.equal(a.anim.instance,instance+1)
  assert.equal(a.last,75)
  assert.equal(frameFor(a),0)
})

test('soldier keeps the committed target and one hit while crossing search tiers',()=>{
  const source=read('labs/front/army.js'),events=[]
  const {engage,queueStrike}=new Function('consumeStrike','events',`
    const time=1,clips={cut:{n:30}},between=()=>0,face=()=>{}
    ${source.slice(source.indexOf('function engage('),source.indexOf('function gunEvent('))}
    return {engage,queueStrike}`)(consumeStrike,events)
  const player={x:0,z:0,hp:4},other={hp:8},a={id:1,x:22,z:0,target:other,clip:'ready',cool:0}
  a.anim=animationGraph({initial:'ready',states:{ready:{duration:1},cut:{duration:.5,
    events:[{key:'cut',at:.2},{key:'cut',at:.3}]}},edges:[{from:'ready',to:'cut',when:()=>a.want==='cut'}]})(
      e=>queueStrike(a,e))
  assert.equal(searchDue(a,player,2,21),false)
  a.x=4
  assert.ok(searchDue(a,player,3,21))
  engage(a,player,'cut')
  a.anim.step(.1,a)
  a.x=6
  searchDue(a,player,4,21)
  assert.equal(a.searchTier,0)
  a.x=22
  searchDue(a,player,5,21)
  assert.equal(a.searchTier,2)
  a.anim.step(.25,a)
  assert.equal(events.length,1)
  assert.equal(events[0][2],player)
  assert.equal(events[0][3],a.anim.instance)
  assert.equal(a.target,other)
  other.hp=0
  assert.ok(searchDue(a,player,6,21))
})
test('weapon mesh migration preserves elite grips, infantry weapons and animated siege bow',()=>{
  for(const [make,slots,expected] of [
    [weapon,[[0],[1],[2],[2,56],[3]],'b8a1f828bf4711b6e3d7de06a4f028712fc9b5ef6ded25008707b93c1612af07'],
    [armyWeapon,[[0],[1],[2],[4]],'129f0bd4d746945437aa597b46e7639f11727ba4f01af43fcfa5ed8846e3d645'],
    [siegeWeapon,[[0],[1],[2],[4]],'2d7159599cdd467e266dfe10d4ee10c861b0afdd9d302211034e5cd14553f1f9']
  ]){
    const digest=createHash('sha256')
    for(const slot of slots)for(const bytes of make(...slot))digest.update(bytes)
    assert.equal(digest.digest('hex'),expected)
  }
})
test('shared target ordering, sight, camera and damage preserve physical boundaries',()=>{
  const a={x:0,z:0,hp:3},b={x:0,z:2,hp:4},c={...b}
  const wall=(x,z,r)=>Math.abs(z-1)<.12+r&&Math.abs(x)<.3+r
  assert.equal(fieldSight(wall)(a,b),false)
  assert.equal(fieldSight(wall)(a,{x:3,z:2}),true)
  assert.ok(viewClearance(wall)([0,0],[0,-1],4)<1)
  assert.equal(viewClearance(wall)([0,0],[0,1],4),4)
  assert.equal(selectOpponent(a,[a,{hp:0},b,c],()=>1),b)
  assert.equal(selectOpponent(a,[a,b],()=>Infinity),null)
  assert.equal(applyDamage(b,9,1),3)
  assert.equal(applyDamage(b,9),1)
  assert.equal(applyDamage(b,2,1),0)
  assert.equal(b.hp,0)
  assert.equal(guardFacing(true,.22,.22),false)
  assert.equal(defenseResult(true,.14,.14),'block')
  assert.equal(defenseResult(true,.139,.14),'deflect')
  assert.equal(defenseResult(true,.01,.14,false),'block')
  const log=createEventTrace(2)
  for(const hz of [60,120])recordExchange(log,hz/2,hz,'a','b',{instance:3},null,'hit',1)
  assert.deepEqual(log.snapshot().map(e=>e.data.seconds),[.5,.5])
})
test('ally and enemy read committed windups, never rear, hidden or exhausted threats',()=>{
  for(const ally of [true,false])for(const reason of ['front','behind','blocked','empty']){
    const p=fighter('p',1,0,0,10),friend=fighter('friend',1,0,1,10),enemy=fighter('e',-1,0,2.5,10)
    const observer=ally?friend:enemy,source=ally?enemy:p
    if(!ally)friend.x=10
    if(reason==='behind')observer.dir+=Math.PI
    if(reason==='empty'){observer.stamina=0;observer.rest=100}
    const f={actors:[p,friend,enemy],hits:0,parries:0}
    observer.wait=10
    const required=ally?5:2
    for(let i=0;i<required;i++){
      if(ally){source.wind=.15;source.telegraph=null}
      else source.cut={attack:true,id:2100,frame:7,on:12,link:30}
      melee(f,{},1/60,{contacts(){},visible:()=>reason!=='blocked'})
      assert.equal(observer.block,reason==='front'&&i===required-1,reason+' '+observer.id)
    }
  }
})
test('combat belongs to the game, with no dependencies on a lab, browser or scenario',()=>{
  for(const file of readdirSync(new URL('src/combat/',root),{recursive:true})){
    if(!/\.[cm]?js$/.test(file))continue
    const code=read('src/combat/'+file)
    for(const [,id] of code.matchAll(/(?:from\s*|import\s*(?:\(\s*)?|require\(\s*)['"]([^'"]+)['"]/g)){
      assert.ok(file==='melee.mjs'&&id==='../ai/encounter.mjs'||/^(@astra\/engine\/[\w-]+|three|\.\/[\w-]+\.mjs)$/.test(id),file+' imports '+id)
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
test('exhausted infantry step back, recover their reserve and pay once per visible attack',()=>{
  for(const visible of [true,false]){
    const p=fighter('p',1,0,0,8),a=fighter('a',-1,0,1.4,8)
    const f={actors:[p,a]},combat={contacts(){},visible:()=>visible}
    a.stamina=10
    melee(f,{},1/60,combat)
    assert.ok(a.y>1.4&&a.defense.regroup&&!a.wind)
    for(let i=0;i<90&&!a.wind;i++)melee(f,{},1/60,combat)
    assert.equal(!!a.wind,visible)
    if(visible){
      const paid=a.stamina
      assert.ok(paid>=14&&paid<26)
      melee(f,{},1/60,combat)
      assert.equal(a.stamina,paid)
    }
  }
})
test('近战只记录让体力归零的那一次实际接触，不以主控或前一次命中代领',()=>{
  const p=fighter('p',1,0,0,8),ally=fighter('ally',1,1,0,8),foe=fighter('foe',-1,0,1,2)
  const f={actors:[p,ally,foe],hits:0,parries:0}
  melee(f,{},1/60,{contacts(_,resolve){
    resolve(p,foe,{damage:1})
    assert.equal(foe.downedBy,undefined)
    resolve(ally,foe,{damage:1})
  }})
  assert.equal(f.hits,1)
  assert.equal(foe.hp,0)
  assert.equal(foe.downedBy,ally.id)
})

test('sparring and field resolve the same contact at both edges of the parry window, on break and behind',()=>{
  for(const [ticks,stamina,behind,expected] of [[8,100,false,'deflect'],[9,100,false,'block'],[9,10,false,'break'],[9,100,true,'hit']]){
    const p=fighter('p',1,0,0,8),a=fighter('a',-1,0,behind?-1:1,8)
    Object.assign(p,{stamina,guardTime:(ticks-1)/60,block:true})
    const act={damage:1,heavy:false}
    const f={actors:[p,a],hits:0,parries:0}
    // Sparring injects an already committed light cut. Melee starts it here.
    const d={...p,z:0,yaw:0},e={...a,stamina:a.stamina-12,z:a.y,yaw:Math.PI}
    const noop=()=>{},hit={}
    const duel={contacts(player,enemy,guard,line,resolve){resolve(enemy,player,act,hit)},
      recoil(b){b.action={duration:60}}}
    const spar=createSparring({p:d,duel,defense:()=>({guard:true,guardTime:ticks}),
      now:()=>1,broken:()=>false,freeze:noop,escape:noop,emit:noop,observe:noop,
      stopGuard:noop,clearOrder:noop,interrupt:noop})
    spar.step(e,true,1)
    melee(f,{guard:true},1/60,{contacts(actors,resolve){
      assert.equal(a.stamina,88)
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

test('field pressure spaces two commitments per target and replaces a fallen lead without reading inputs',()=>{
  const build=reverse=>{
    const p=fighter('player',1,0,0,8)
    const group=[-1,0,1].map((x,i)=>fighter('e'+i,-1,x,1,8))
    const f={actors:[p,...(reverse?[...group].reverse():group)]}
    const tick=()=>melee(f,{},1/60,{contacts(){}})
    tick()
    assert.deepEqual(group.map(a=>a.role),['flank','lead','flank'])
    assert.deepEqual(group.map(a=>!!a.wind),[false,true,false])
    for(let i=0;i<18;i++)tick()
    assert.equal(group.filter(a=>a.wind).length,2)
    assert.equal(group[0].wind>0,true)
    group[1].hp=0
    tick()
    assert.equal(group[0].role,'lead')
    const ally=fighter('ally',1,1,1.95,8)
    f.actors.push(ally)
    tick()
    assert.equal(group[2].pursuit,'ally')
    assert.equal(group[2].role,'lead')
    assert.equal(group[0].pursuit,'player')
  }
  build(false);build(true)
})

import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document={documentElement:{dataset:{dwelling:'ferryman'}}}
const {experience}=await import('../src/web/life/experience.mjs')
delete globalThis.document
import {sunrise} from '../src/web/life/sunrise.mjs'
import survey from './world-grid.cjs'

function settle(game){
  for(let i=0;i<600;i++){
    if(game.area.phase!=='sleep'&&!Object.values(game.area.people).some(p=>p.approach))return
    game.tick(.05)
  }
  assert.fail('未抵达 '+game.area.phase+JSON.stringify(Object.values(game.area.people).filter(p=>p.approach)))
}
function play(game,...buttons){
  for(const b of buttons){game.act(b);settle(game)}
}
function walk(game,x,y){
  for(let i=0;i<400;i++){
    const dx=x-game.player.x,dy=y-game.player.y,d=Math.hypot(dx,dy)
    if(d<.13)return
    game.tick(.05,dx/d,dy/d)
  }
  assert.fail('步行受阻 '+JSON.stringify(game.snapshot()))
}
function summon(game){
  settle(game)
  assert.equal(game.area.phase,'free')
  assert.equal(game.context.action,'交谈')
  assert.equal(game.context.subject,'忍者')
  game.act('ok','stale')
  assert.equal(game.area.phase,'free')
  game.act('ok',game.context.id)
  assert.equal(game.context,null)
  assert.equal(game.partner.name,'忍者')
  const t=game.now
  game.tick(1)
  assert.equal(game.now,t)
  assert.equal(game.switchTo('nobunaga'),false)
  play(game,'ok','ok')
  assert.equal(game.guide.role,'lord')
  const {x,y}=game.player
  play(game,'places','ok')
  for(let i=0;i<180;i++)game.tick(.05)
  assert.deepEqual([game.player.x,game.player.y],[x,y])
  assert.equal(game.area.phase,'free')
  assert.ok(game.now>t)
}
function audience(game){
  summon(game)
  walk(game,-.44,31.35)
  assert.equal(game.place,'御殿')
  assert.equal(game.player.rank,'足轻组头')
  play(game,'ok','ok','ok','ok')
  assert.equal(game.area.phase,'free')
  assert.equal(game.place,'御殿')
  assert.equal(game.guide.role,'friend')
  walk(game,-.44,9.52)
  play(game,'ok')
  assert.equal(game.partner.name,'前田利家')
}
function first(game,answers=[0,1]){
  audience(game)
  for(const role of ['friend','elder','friend','neighbor']){
    if(role==='elder')walk(game,-.44,10.57)
    if(role==='neighbor')walk(game,-.44,6.8)
    if(game.area.phase==='free'){
      assert.equal(game.guide.role,role)
      assert.ok(game.context)
      play(game,'ok')
    }
    for(let i=0;i<22&&game.area.phase==='dialogue';i++){
      if(game.area.text.choices.length&&answers.shift())game.act('down')
      play(game,'ok')
    }
    assert.equal(game.area.phase,'free')
  }
  assert.equal(game.place,'清洲町')
  assert.equal(game.player.relations.sassa,'对手')
  assert.equal(game.player.rank,'足轻组头')
  assert.equal(game.area.log.filter(x=>x.event==='第一次自由行动').length,1)
}
test('开局传召、问答、请教、退出、回家拒绝讲解、在宅醒来',()=>{
  const game=experience(survey)
  first(game)
  assert.deepEqual(game.area.answers,{评定问答:'不知道',余暇问答:'知道'})
  walk(game,-.44,31.35)
  play(game,'ok','ok')
  assert.ok(game.player.facts.includes('主君方针是守备尾张'))
  play(game,'ok')
  assert.equal(game.area.text.choices[game.area.focus],'请教战略')
  play(game,'back')
  assert.equal(game.place,'御殿')
  walk(game,-.44,2.8)
  walk(game,-7.25,2.8)
  play(game,'ok','down','ok','ok','ok')
  assert.equal(game.area.phase,'rest')
  play(game,'ok','ok','ok')
  assert.equal(game.now,86400)
  assert.equal(game.place,'自宅')
  const resumed=experience(survey,game.save())
  assert.deepEqual(resumed.snapshot(),game.snapshot())
  assert.equal(resumed.save().world,game.save().world)
})
test('切人只转移控制，原角色恢复行动，切回保留心声和关系',()=>{
  const game=experience(survey)
  first(game,[1,0])
  assert.deepEqual(game.area.answers,{评定问答:'知道',余暇问答:'不知道'})
  const then=game.snapshot()
  assert.equal(game.switchTo('nene'),false)
  const people=structuredClone(game.area.people)
  for(const id of ['nobunaga','maeda_toshiie','mori_shinsuke']){
    assert.ok(game.switchTo(id))
    assert.equal(game.now,then.time)
    assert.equal(game.snapshot().person.facts.includes('想向宁宁提亲'),false)
    if(id==='nobunaga')assert.ok(game.player.facts.some(f=>f.includes('已任命')))
    assert.deepEqual(game.player,people[id])
    assert.ok(id==='nobunaga'?game.place==='御殿':['清洲城门','清洲城内'].includes(game.place))
  }
  for(let i=0;i<40;i++)game.tick(.05)
  assert.ok(game.switchTo('hideyoshi'))
  assert.notEqual(game.player.y,then.person.y)
  assert.deepEqual(game.player.facts,then.person.facts)
  assert.equal(game.snapshot().epoch,4)
  assert.ok(game.now>then.time)
})
test('对白中存读保留焦点、时间和未提交选择',()=>{
  const game=experience(survey)
  audience(game)
  play(game,'ok','ok','ok','down')
  const restored=experience(survey,game.save())
  assert.equal(restored.area.focus,1)
  assert.deepEqual(restored.area.answers,{})
  play(restored,'ok')
  assert.equal(restored.area.answers.评定问答,'知道')
  assert.equal(restored.now,game.now)
  assert.equal(sunrise(survey).sc.endAt,null)
})
test('途中存读、反向行走和主控交换不替玩家赴约或泄露传召',()=>{
  const game=experience(survey)
  summon(game)
  walk(game,-.44,5)
  const saved=game.save(),restored=experience(survey,saved)
  assert.equal(restored.guide.title,game.guide.title)
  assert.equal(restored.context,null)
  assert.ok(restored.switchTo('mori_shinsuke'))
  assert.equal(restored.guide,undefined)
  assert.equal(restored.context,null)
  assert.ok(restored.switchTo('hideyoshi'))
  assert.equal(restored.guide.role,'lord')
  assert.equal(restored.player.y,game.player.y)
})
test('道路图只承认实际同名导出',async()=>{
  const {analyze}=await import('../tools/reuse.mjs')
  const file='src/web/world/travel.js'
  assert.ok(analyze(file,'function travelRoutes(){};module.exports={travelRoutes}').exports.has('travelRoutes'))
  assert.ok(!analyze(file,'function travelRoutes(){};module.exports={alias:travelRoutes}').exports.has('travelRoutes'))
})

test('日轮不附带五月作战任务，町人不入军籍',()=>{
  const {sc,local}=sunrise(survey)
  assert.equal(sc.muster,false)
  assert.equal(sc.people.nene.unit,null)
  assert.equal(local.nene.audience,false)
  assert.equal(sc.people.maeda_toshiie.unit,sc.people.nobunaga.unit)
  assert.equal(sc.opportunities[0].window[0],86400)
  assert.equal(sc.units.oda.goal,sc.units.oda.home)
})

test('清洲桥市用原城通行和地面，利家自行返桥，主控与读档保持原位',async()=>{
  const {bridgeMarket}=await import('../src/web/life/district.mjs')
  const {houses}=await import('../src/web/towns/plan.mjs')
  const market=bridgeMarket({
    ground:(x,y)=>x<81?.125:x+y,
    free:(x,y)=>y<84||y>98||Math.abs(x-85)<1.83
  },houses.find(l=>l.id==='ferryman'))
  assert.equal(market.ground({x:1,y:3}),161)
  assert.ok(Math.abs(market.ground({x:-7.6,y:2.8})-.198)<1e-6)
  const probe={x:0,y:15}
  market.walk(probe,7,0)
  assert.ok(probe.x>1&&probe.x<1.83)
  const game=experience(survey,null,sunrise(survey),market)
  summon(game)
  walk(game,-.44,31.35)
  assert.equal(game.place,'清洲城内')
  assert.equal(game.context,null)
  for(const y of [54,76,91.8])walk(game,-.44,y)
  assert.equal(game.place,'御殿')
  assert.equal(game.context.action,'拜见')
  for(let i=0;i<4;i++)game.act('ok')
  const y=game.player.y
  const friend=game.area.people.maeda_toshiie
  assert.equal(game.guide.target,friend)
  game.tick(.05)
  assert.ok(friend.y<92.8)
  const restored=experience(survey,game.save(),sunrise(survey),market)
  assert.equal(restored.guide.target.y,friend.y)
  for(let i=0;i<630;i++)restored.tick(.05)
  assert.equal(restored.player.y,y)
  const guide=restored.area.people.maeda_toshiie
  assert.ok(guide.approach&&guide.y>y-3.4&&guide.y<y-2.7)
  for(const y of [76,54,31,9.8])walk(restored,-.44,y)
  settle(restored)
  assert.equal(guide.approach,undefined)
  assert.equal(restored.context.subject,'前田利家')
})

import {fieldControl,shiftGesture,mouseLook} from '../src/web/life/field-control.mjs'

function field(){
  const p={id:'traveller',x:0,y:0,heading:Math.PI,stamina:100,hp:3}
  const control=fieldControl({reset(){},contacts(){}})
  control.bind(p)
  function advance(n,input={},x=0,y=0){
    for(let i=0;i<n;i++)control.step(p,(a,u,v)=>{a.x+=u;a.y+=v},1/60,x,y,{heading:Math.PI,...input})
    return control.state()
  }
  return {p,control,advance,press:control.command}
}
test('清洲步行、疾跑、气力恢复与四向闪避走近战的固定时步',()=>{
  const {p,advance}=field()
  advance(60,{},0,1)
  assert.ok(Math.abs(p.y-2.65)<1e-6)
  assert.equal(advance(60,{sprint:true},0,1).sprint,true)
  assert.ok(Math.abs(p.y-9.25)<1e-6&&Math.abs(p.stamina-80)<1e-6)
  assert.equal(advance(1).sprint,false)
  advance(120)
  assert.ok(p.stamina>80)
  const clips=new Set()
  for(const [x,y] of [[1,0],[-1,0],[0,-1],[0,1]]){
    const f=field()
    f.press('evade')
    clips.add(f.advance(1,{},x,y).roll)
    assert.equal(f.p.stamina,82)
    f.advance(60)
    assert.ok(x*f.p.x+y*f.p.y>1)
  }
  assert.deepEqual([...clips].sort(),[1090,1091,1092,1093])
})
test('第一次普攻拔刀，按第二下才出招，防御、重击、收刀和对话交接独立',()=>{
  const {control,press,advance,p}=field()
  press('down')
  assert.ok(advance(1).draw>0)
  assert.equal(advance(31).cut,0)
  assert.equal(p.stamina,100)
  press('down')
  assert.equal(advance(2).cut,2100)
  advance(90)
  assert.ok(advance(1,{guard:true}).guard)
  advance(3)
  press('heavy')
  assert.ok(advance(2).cut)
  advance(120)
  press('cancel')
  assert.ok(advance(3).sheathe)
  assert.equal(advance(32).armed,false)
  press('down')
  control.reset()
  assert.equal(advance(1).armed,false)
})
test('瞄准、切景、挡线与取消不耗箭，松手成功只扣本人一箭，换人清掉待发输入',()=>{
  const {p,press,advance,control}=field()
  press('aim')
  assert.ok(advance(24).close)
  press('zoom')
  assert.equal(advance(2).close,false)
  press('nock')
  assert.equal(advance(36).charge,1)
  press('up')
  const n=p.arrows
  advance(1,{shoot:()=>false})
  assert.equal(p.arrows,n)
  press('nock')
  advance(36)
  press('up');press('up')
  advance(2,{shoot:c=>c===1})
  assert.equal(p.arrows,n-1)
  assert.equal(advance(11).motion.renocking,true)
  assert.equal(advance(9).motion.renocking,false)
  press('nock');advance(20);press('cancel');press('up')
  assert.equal(advance(1,{shoot:()=>true}).aim,false)
  assert.equal(p.arrows,n-1)
  press('aim');press('nock');advance(30)
  control.bind({...p,id:'other',arrows:4})
  assert.equal(control.state().held,false)
  assert.equal(control.state().arrows,4)
  control.bind(p)
  assert.equal(control.state().arrows,n-1)
})

test('鼠标微调立即响应，合并大位移平滑回正，不跨对话残留',()=>{
  for(const hz of [30,60,120]){
    const mouse=mouseLook(),frames=[]
    const step=()=>mouse.step(1/hz,(x,y)=>frames.push([x,y]))
    mouse.move(1,-1);step()
    assert.deepEqual(frames.pop(),[.005,-.004])
    mouse.move(70,-10);mouse.move(105,60)
    for(let i=0;i<hz;i++)step()
    assert.ok(frames.length>=3&&frames[0][0]<.5)
    assert.ok(Math.abs(frames.reduce((s,p)=>s+p[0],0)-.875)<1e-8)
    assert.ok(Math.abs(frames.reduce((s,p)=>s+p[1],0)-.2)<1e-8)
    mouse.move(-175,-50);mouse.clear()
    mouse.step(1/hz,()=>assert.fail('对话后不允许补转'))
  }
})
test('第四刀后原片继续，站立、步行和疾跑在同一拍接管，收势不锁输入',()=>{
  for(const [base,y,sprint] of [['ground/idle',0,false],['ground/walk',1,false],['ground/run',1,true]]){
    const {p,advance,press}=field()
    press('down');advance(35)
    press('down')
    for(const [id,link] of [[2100,34],[2110,32],[2120,36],[2130,48]]){
      assert.equal(advance(link-4).cut,id)
      if(id!==2130)press('down')
      const end=advance(4)
      assert.equal(end.frame,link)
      assert.equal(end.motion.recovery,null)
    }
    const origin=p.y
    const first=advance(1,{sprint},0,y)
    assert.equal(first.cut,0)
    assert.equal(first.motion.base,base)
    assert.equal(first.motion.recovery.id,2130)
    assert.equal(first.motion.recovery.frame,49)
    assert.ok(Math.abs(first.motion.recovery.feet-1/(y?14:22))<1e-9)
    assert.ok(Math.abs((p.y-origin)*60-(sprint?6.6:y*2.65))<1e-6)
    assert.equal(advance(15,{sprint},0,y).motion.recovery.frame,64)
    assert.equal(advance(16,{sprint},0,y).motion.recovery,null)
  }
})
test('收势期间立刻攻击、防御、闪避、跳跃、开弓或换人均退出旧刀轨迹',()=>{
  for(const key of ['down','guard','evade','jump','aim','take']){
    const {p,control,advance,press}=field()
    press('down');advance(35);press('down')
    assert.equal(advance(37).motion.recovery.id,2100)
    if(key==='take')control.bind({...p,id:'other'})
    else if(key!=='guard')press(key)
    const s=key==='take'?control.state():advance(1,{guard:key==='guard'})
    assert.equal(s.motion.recovery,null)
    if(key!=='take')assert.ok(s[{down:'cut',guard:'guard',evade:'roll',jump:'jump',aim:'aim'}[key]])
  }
})
test('按住跑动耗尽后保持常跑，松开再按可重新疾跑',()=>{
  const {p,advance}=field()
  const input={sprint:true}
  const state=advance(300,input,0,1)
  assert.equal(state.motion.base,'ground/jog')
  const start=p.y
  for(let i=0;i<300;i++){
    const next=advance(1,input,0,1)
    assert.ok(next.jog&&!next.sprint)
    assert.equal(next.motion.base,'ground/jog')
  }
  assert.ok(Math.abs(p.y-start-4.7*5)<1e-6)
  assert.equal(advance(1,{},0,1).motion.base,'ground/walk')
  assert.equal(advance(1,input,0,1).motion.base,'ground/run')
  assert.equal(advance(1,input).motion.base,'ground/idle')
})
test('相同按住时间下，8、60 和 120 Hz 的清洲跑动累计相同，碰墙退出跑姿',()=>{
  let reference
  for(const hz of [60,8,120]){
    const {p,control}=field()
    const input={sprint:true}
    for(let i=0;i<hz*10;i++)control.step(p,(a,x,y)=>{a.y+=y},1/hz,0,1,input)
    reference??=p.y
    assert.ok(p.y>56&&p.y<57&&Math.abs(p.y-reference)<1e-6)
    assert.equal(control.state().motion.base,'ground/jog')
    control.step(p,()=>{},1/60,0,1,input)
    assert.equal(control.state().motion.base,'ground/idle')
  }
})
test('Shift 起跑不用等到长按判定，前半程仍可短按闪避',()=>{
  const g=shiftGesture(),{p,advance}=field()
  g.down(50)
  assert.equal(g.ramp(90),0)
  const runUp=g.ramp(170)
  assert.ok(runUp>0&&runUp<1)
  assert.equal(advance(1,{runUp},0,1).motion.base,'ground/jog')
  assert.ok(p.y*60>2.65&&p.y*60<4.7)
  assert.equal(p.stamina,100)
  assert.ok(g.up(178))
  assert.equal(g.ramp(310),0)
})
test('Shift 两个边沿都按实际按键时间判定，长按与失焦不补闪避',()=>{
  const g=shiftGesture()
  g.down(1);assert.equal(g.sprint(180),false)
  assert.equal(g.up(180),true)
  assert.equal(g.up(182),false)
  g.down(200);g.down(220)
  assert.equal(g.sprint(380),true)
  assert.equal(g.up(380),false)
  g.down(410);g.clear()
  assert.equal(g.up(445),false)
  assert.equal(g.sprint(670),false)
})
test('原地跳和助跑跳使用同一落点时钟。不能空中再跳、闪避、攻击或穿过墙体',()=>{
  const {p,press,advance,control}=field()
  press('jump')
  const start=advance(1)
  assert.equal(start.jump,42)
  assert.equal(start.motion.base,'jump/gather')
  assert.equal(start.lift,0)
  assert.equal(p.stamina,90)
  press('jump');press('evade');press('down')
  const toe=advance(6)
  assert.equal(toe.jump,36)
  assert.equal(toe.motion.frame,74)
  const top=advance(18)
  assert.ok(Math.abs(top.lift-.81)<1e-6&&control.busy&&!top.roll&&!top.armed)
  assert.equal(top.motion.base,'jump/fall')
  const landed=advance(18)
  assert.equal(landed.lift,0)
  assert.equal(landed.motion.base,'jump/land')
  assert.equal(landed.motion.frame,113)
  assert.equal(p.y,0)
  advance(30,{sprint:true},0,1)
  const y=p.y
  press('jump')
  advance(36)
  assert.ok(Math.abs(p.y-y-3.96)<1e-6)
  assert.equal(advance(7).jump,0)
  press('jump')
  const limit=p.y+.26
  for(let i=0;i<44;i++)control.step(p,(a,x,y)=>{a.y=Math.min(limit,a.y+y)},1/60,0,1,{})
  assert.equal(p.y,limit)
  p.stamina=1
  control.reset();control.bind(p)
  press('jump');assert.equal(advance(1).jump,0)
})
test('持刀举弓后松开瞄准恢复双手握刀，取消与失焦不误放箭，不触发轻击',()=>{
  const {press,advance,p}=field()
  press('down');advance(36)
  const count=p.arrows
  press('aim');press('nock')
  const bow=advance(45)
  assert.ok(bow.aim&&bow.held&&!bow.armed)
  assert.equal(bow.motion.weapon,'bow/hold')
  press('lower');press('up')
  const blade=advance(4,{shoot:()=>assert.fail('取消后不得射箭')})
  assert.ok(blade.armed&&!blade.aim&&!blade.cut)
  assert.equal(blade.motion.weapon,'blade/ready')
  assert.ok(blade.motion.redraw>0)
  assert.equal(p.arrows,count)
  press('down')
  const attack=advance(1)
  assert.equal(attack.cut,2100)
  assert.equal(attack.motion.lowering,false)
  assert.equal(attack.motion.redraw,0)
  assert.equal(advance(10).motion.lowering,false)
  press('aim');advance(1);press('lower')
  assert.equal(advance(100).aim,false)
  press('aim');advance(20);press('cancel');press('nock')
  assert.equal(advance(3).cut,0)
  assert.equal(p.arrows,count)
})
import {shoulderCamera} from '../src/web/shared/character-control.mjs'

test('取消带俯仰的近景瞄准时镜臂、俯仰与视角一起回退，反向输入不跳帧',()=>{
  const rig=shoulderCamera((p,dir,d)=>d)
  const sample=(dt,aim,close=true)=>{
    rig.step(dt,aim,close)
    const view={eye:[-3.4,0,1.93],center:[0,0,1.33]}
    const fov=rig.compose(view,[0,-.14,1.52],0,1.89,49)
    return [...view.eye,Math.atan2(view.eye[2]-view.center[2],view.center[0]-view.eye[0]),fov]
  }
  const rest=sample(0,false)
  rig.look(-.8)
  const near=sample(.26,true)
  assert.ok(Math.abs(near[3]+.384)<1e-6&&near[4]===39)
  assert.deepEqual(sample(0,false),near)
  const middle=sample(.16,false)
  assert.equal(middle[4],44)
  assert.deepEqual(sample(0,true),middle)
  let prev=middle
  for(let i=0;i<11;i++){
    const current=sample(1/60,false)
    assert.ok(Math.hypot(...current.slice(0,3).map((v,j)=>v-prev[j]))<.25)
    assert.ok(Math.abs(current[3]-prev[3])<.052)
    assert.ok(current[4]>=prev[4]&&current[4]-prev[4]<.81)
    prev=current
  }
  assert.deepEqual(prev,rest)
  assert.equal(rig.pitch,0)
  sample(.25,true)
  assert.equal(sample(.25,true,false)[4],49)
  rig.reset()
  assert.deepEqual(sample(0,false),rest)
})
test('肩后过渡按时长推进，镜臂受阻时不会穿越障碍',()=>{
  for(const fps of [25,50,100]){
    const rig=shoulderCamera(()=>.7)
    for(let i=0;i<fps;i++)rig.step(1/fps,true,true)
    for(let i=0;i<fps*.16;i++)rig.step(1/fps,false,false)
    assert.ok(Math.abs(rig.weight-.5)<1e-6)
    const view={eye:[-3,0,2],center:[0,0,1.3]}
    rig.compose(view,[0,0,1.5],0,1.9,49)
    assert.equal(view.eye[0],-.7)
  }
})

import {characterMotion,characterLayers,recoveryTicks} from '../src/combat/character-motion.mjs'

test('动作图实例隔离，连续刀各发一次观察事件，控制权中断立刻清收势',()=>{
  const events=[],first=characterMotion(e=>events.push(e)),other=characterMotion()
  const dt=1/60
  for(const layer of Object.values(characterLayers)){
    assert.equal(new Set(layer.map(s=>s.name)).size,layer.length)
    assert.ok(layer.every(s=>s.label&&s.condition&&s.fade>=0))
  }
  for(const cut of [2100,2110,2120,2130]){
    for(let frame=1;frame<=20;frame++){
      const m=first(dt,{armed:true,cut,frame})
      assert.equal(m.base,'combat/attack')
      assert.equal(other(dt,{moving:true}).sequence,0)
    }
  }
  assert.deepEqual(events.filter(e=>e.type==='strike').map(e=>e.sequence),[1,2,3,4])
  const a=first(dt,{armed:true,sprint:true,moving:true})
  assert.equal(a.base,'ground/run')
  assert.equal(a.recovery.id,2130)
  assert.equal(a.recovery.frame,21)
  assert.equal(other(dt,{}).recovery,null)
  const b=first(dt,{armed:true,hurt:true,cut:2100,frame:4})
  assert.equal(b.base,'combat/hurt')
  assert.equal(b.recovery,null)
  assert.equal(first(dt,{armed:true}).recovery,null)
  assert.equal(first(dt,{down:true,hurt:true,broken:true,roll:1}).base,'combat/down')
  assert.deepEqual(events.filter(e=>e.type==='recovery').map(e=>e.active),[true,false])
})
test('动作图收势按固定时钟结束，拔刀、举弓和闪避打断不复播',()=>{
  for(const command of [{draw:4},{aim:true},{roll:1},{}]){
    const graph=characterMotion()
    graph(1/60,{armed:true,cut:2100,frame:21})
    for(let i=1;i<=recoveryTicks.end+1;i++){
      const s=graph(1/60,{armed:true,...(i===2?command:{})})
      assert.equal(!!s.recovery,i===1||(!Object.keys(command).length&&i<recoveryTicks.end))
    }
  }
})

test('角色分别携带刀弓，旧档升级、换人和存读保留明确空槽',()=>{
  const game=experience(survey)
  summon(game)
  const save=game.save()
  delete save.town.people.hideyoshi.equipment
  const restored=experience(survey,save)
  assert.deepEqual(restored.player.equipment,{melee:'katana',ranged:'bow'})
  restored.player.equipment.clothes={torso:'a01_1936',head:null}
  restored.player.equipment.ranged=null
  assert.equal(restored.area.people.nene.equipment.melee,null)
  assert.ok(restored.switchTo('mori_shinsuke'))
  assert.equal(restored.player.equipment.ranged,'bow')
  const next=restored.save()
  assert.equal(JSON.parse(next.world).people.hideyoshi.equipment.ranged,null)
  const resume=experience(survey,next)
  assert.ok(resume.switchTo('hideyoshi'))
  assert.deepEqual(JSON.parse(next.world).people.hideyoshi.equipment.clothes,{torso:'a01_1936',head:null})
  assert.deepEqual(resume.player.equipment.clothes,{torso:'a01_1936',head:null})
  assert.equal(resume.player.equipment.ranged,null)
})
test('无刀不能拔刀或格挡，无弓不能开弓',()=>{
  const {p,advance,press}=field()
  p.equipment={melee:null,ranged:null}
  press('down');press('aim')
  const state=advance(40,{guard:true})
  assert.equal(state.armed,false)
  assert.equal(state.aim,false)
  assert.equal(state.cut,0)
  assert.equal(state.guard,false)
})

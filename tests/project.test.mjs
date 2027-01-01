import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {checkAdapter,checkCatalog,checkSource,combatRows,checkRenderBoundary} from '../tools/project.mjs'
import {buildIndex,checkScreens,select,scanReuse} from '../tools/integration.mjs'
import {auditDevices} from '../tools/audit-input.mjs'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const cli=(...args)=>execFileSync(process.execPath,['tools/project.mjs',...args],{encoding:'utf8'})
test('主工程与三个实验场独立锁定同一个离线 Astra 动画与装配包',async()=>{
  const {createHash}=await import('node:crypto')
  const version=JSON.parse(read('package-lock.json')).packages['node_modules/@astra/engine'].version
  const archive='vendor/astra-engine-'+version+'.tgz'
  const digest=dir=>'sha512-'+createHash('sha512').update(readFileSync(new URL('../'+dir+archive,import.meta.url))).digest('base64')
  const reference=digest('')
  for(const dir of ['','labs/elements/','labs/front/','labs/emberfall/']){
    const pkg=JSON.parse(read(dir+'package.json')),lock=JSON.parse(read(dir+'package-lock.json')).packages
    const id='@astra/engine',dep=lock['node_modules/'+id]
    assert.equal(pkg.dependencies[id],'file:'+archive,dir)
    assert.equal(lock[''].dependencies[id],pkg.dependencies[id],dir)
    assert.equal(dep.version,version,dir)
    assert.equal(dep.resolved,pkg.dependencies[id],dir)
    assert.equal(dep.integrity,reference,dir)
    assert.equal(digest(dir),reference,dir)
    // A fresh offline checkout installs only the root. Verify every archive
    // and also check each installed lab for stale runtime files.
    const tarball=fileURLToPath(new URL('../'+dir+archive,import.meta.url))
    for(const file of ['animation','assembly']){
      const path='node_modules/@astra/engine/src/'+file+'.js'
      const source=execFileSync('tar',['-xOf',tarball,'package/src/'+file+'.js'],{encoding:'utf8'})
      assert.equal(source,read(path),dir+archive+' '+file)
      if(existsSync(new URL('../'+dir+'node_modules/',import.meta.url)))
        assert.equal(read(dir+path),source,dir+path)
    }
  }
})

const ledger=read('docs/COMBAT-AUDIT.md')
const rows=combatRows(ledger)
test('从源文件发现未手工列出的跨模块接口，变更反查其余调用方',()=>{
  const [newUse]=scanReuse(['labs/front/one.js','src/web/sim/other.mjs'],{},()=> 'const x=createNewFeature()')
  assert.equal(newUse.key,'createNewFeature')
  assert.equal(newUse.lines.length,2)
  assert.match(cli('reuse','createGamepadReader'),/labs\/elements\/battle\.js:\d+/)
  assert.match(cli('reuse','事件轨迹'),/labs\/elements\/arena\.js:\d+.*labs\/front\/combat\.js:\d+/)
  assert.match(cli('impact','src/web/sim/interaction.mjs'),/同接口复核 createViewRig .*labs\/elements\/arena\.js.*src\/web\/kiyosu\/play\.js/)
  assert.match(cli('find','震动'),/labs\/front\/pad\.js:/)
})
test('设备探针保留单手柄对照与活动手柄参照，未达一致时不得签收交互',()=>{
  const [one,two]=auditDevices()
  assert.ok(one.pass)
  assert.equal(two.selected,1)
  assert.ok(two.pass,'活动设备的按键须传至开卷与现场且只触发一次')
})
test('策略有公共归属，调用方不得自建策略，公共库不依赖场景或镜头',()=>{
  const list=cli('ai')
  for(const entry of ['partner','coordinateAttackers','stepOpponents','eliteDecision','formationStep',
    'chooseThreat','fightLane','orderVolley','dispatchGoal','history','decide']){
    assert.ok(list.includes(entry),entry)
    if(entry!=='history')assert.throws(()=>checkSource('src/web/sim/desk.mjs','function '+entry+'(){}'),/重复实现/)
  }
  for(const code of ["import '../web/sim/world.mjs'","import {start} from '../web/sortie/rules.mjs'",
      "document.querySelector('button')",'if(actor.lod>1)return','camera.position.x']){
    assert.throws(()=>checkSource('src/ai/example.mjs',code))
  }
})
test('跨模式对照区分显示与仿真，不让画面档位直接决定伤害或选敌',()=>{
  const report=cli('layers')
  for(const key of ['partner','brain','soldier','resolveContact','woundPlayer','显示 LOD','仿真 LOD','在途弹体'])
    assert.ok(report.includes(key),key)
  const file='labs/front/army.js',army=read(file)
  checkRenderBoundary(file,army)
  for(const failure of ['if(a.lod>1)return','if(camera.position.z>1)b.hp--','if(a.viewDepth>20)a.target=null'])
    assert.throws(()=>checkRenderBoundary(file,army+'\n'+failure),/引用显示档位/)
  assert.throws(()=>checkRenderBoundary('src/combat/exchange.mjs','b.hp -= a.lod ? 1 : 2'),/引用显示档位/)
})
function reject(change,reason){
  const data=JSON.parse(read('docs/registry.json'))
  change(Object.fromEntries(data.能力.map(r=>[r.id,r])),data)
  assert.throws(()=>checkCatalog(data,rows),reason)
}
test('仓内交接能定位范围、职责、入口、资源、失败项和复查命令',()=>{
  const summary=cli('start')
  for(const word of ['当前目标','暂停范围','下一步','BASELINE.md','ARCHITECTURE.md','audit:orders','audit:armies','audit-combat.mjs --labs'])
    assert.ok(summary.includes(word),word)
  for(const row of rows)if(row[1]!=='已核')assert.ok(summary.includes(row[0]))
  assert.match(cli('find','军令'),/signals\.mjs/)
  assert.match(cli('find','createAudioMixer'),/labs\/elements\/battle\.js @astra\/engine\/audio/)
  assert.match(cli('find','移动格挡'),/COMBAT-AUDIT\.md/)
  assert.match(cli('find','animation/dojo/katana'),/resources\.lock\.json animation\/dojo\/katana \S+ [a-f0-9]{64}/)
})
test('按野战、兵种和攻城找回源场景、各自的实际回归和主线接入位置',()=>{
  for(const query of ['野战','兵种']){
    const result=cli('find',query)
    assert.match(result,/^army · .* → front /m)
    assert.match(result,/labs\/front\/verify_field\.py/)
    assert.match(result,/^owari-field · .* → owari /m)
  }
  const siege=cli('find','攻城')
  assert.match(siege,/^breach · .* → front /m)
  assert.match(siege,/labs\/front\/verify\.py/)
  assert.match(siege,/^siege · .* → emberfall /m)
  assert.match(siege,/labs\/emberfall\/company\.js/)
  assert.match(siege,/^owari-siege · .* → owari /m)
  reject(r=>r['owari-siege'].参照='siege',/缺少战场参照/)
})
test('缺登记、断链、旧设计冒充接入和错报阶段均被拒绝',()=>{
  reject(r=>delete r.orders.阶段.资源,/阶段字段/)
  reject(r=>r.orders.调用=[],/缺少 调用/)
  reject(r=>r.orders.回归=['tests/not-present.xyz'],/断链/)
  reject(r=>r.orders.依据='README.md#不存在的定稿',/锚点/)
  reject(r=>r.march.参照='missing',/无效参照/)
  reject((_,d)=>d.入口.owari[3]='不存在',/资源未登记/)
  reject((_,d)=>d.入口.world[0]='--world',/构建分支/)
  reject(r=>r.cloth.阶段.接入='部分',/废弃冲突/)
  reject(r=>Object.assign(r.orders.阶段,{实机:'样本',资源:'缺失'}),/实机证据冲突/)
  reject(r=>r.orders.阶段.玩家='已核',/缺目标凭证/)
  reject(r=>r.gate.阶段.发行='已发',/缺目标凭证/)
})
test('尾张旧启动台限历史回归，不能移除登记或恢复为玩家入口',()=>{
  const id='owari-launch'
  reject((_,d)=>{d.能力=d.能力.filter(r=>r.id!==id)},/缺能力 owari-launch/)
  for(const change of [{设计:'试验'},{接入:'部分'},{发行:'阻塞'}])
    reject(r=>Object.assign(r[id].阶段,change),/owari-launch 废弃冲突/)
  assert.match(cli('find','直进战场'),/owari-launch/)
})
test('个人现场右下架势盘只能作为历史对照',()=>{
  const id='field-wheel'
  reject((_,d)=>{d.能力=d.能力.filter(r=>r.id!==id)},/缺能力 field-wheel/)
  for(const change of [{设计:'试验'},{接入:'部分'},{发行:'阻塞'}])
    reject(r=>Object.assign(r[id].阶段,change),/field-wheel 废弃冲突/)
  assert.match(cli('find','右下常驻架势盘'),/field-wheel/)
})
test('玩家下方架势条只供追溯，耐力由左上绿条显示',()=>{
  const id='field-poise'
  reject((_,d)=>{d.能力=d.能力.filter(r=>r.id!==id)},/缺能力 field-poise/)
  for(const change of [{设计:'试验'},{接入:'部分'},{发行:'阻塞'}])
    reject(r=>Object.assign(r[id].阶段,change),/field-poise 废弃冲突/)
  assert.match(cli('find','玩家下方架势条'),/field-poise/)
})
test('专项不得删行或冒用他处的验证',()=>{
  assert.throws(()=>combatRows(ledger.replace(/^\| C01 .*$/m,'')),/专项缺行/)
  const missing=ledger.replace(/^\| C01 \| [^|]+ \|/m,'| C01 | 已核 |').replace(/^- 复核 C01 .*$/gm,'')
  assert.throws(()=>combatRows(missing),/关闭缺凭证/)
  const open=rows.map(row=>row[0]==='C01'?[row[0],'阻塞',...row.slice(2)]:row)
  const data=JSON.parse(read('docs/registry.json'))
  data.能力.find(r=>r.id==='combat').阶段.接入='部分'
  assert.throws(()=>checkCatalog(data,open),/专项未关闭/)
})
test('拒绝直接复制判定、反向导入和规则层操作浏览器',()=>{
  assert.throws(()=>checkSource('src/web/sim/desk.mjs','function melee(){}'),/重复实现/)
  assert.throws(()=>checkSource('src/web/sim/desk.mjs','navigator.getGamepads?.()[0]'),/createGamepadReader/)
  for(const fn of ['sweepEdges','chargeStep','landProjectile','createDuelEffects','defenseIntent','commitWounds'])
    assert.throws(()=>checkSource('src/web/sim/field.js','function '+fn+'(){}'),/重复实现/)
  assert.throws(()=>checkSource('src/web/sim/field.js','function applyDamage(){}'),/重复实现/)
  assert.throws(()=>checkSource('src/web/sim/desk.mjs',"import '../../../labs/elements/arena.js'"))
  assert.throws(()=>checkAdapter('preview.py',"(root/'labs/elements/arena.js').read_text()"))
  assert.throws(()=>checkAdapter('preview.py','(lab / "duel-tactics.js").read_text()'))
  assert.throws(()=>checkSource('src/web/sim/signals.mjs',"import './desk.mjs'"))
  assert.throws(()=>checkSource('src/web/sim/pledge.js',"import 'D:/Astra/src/geometry.js'"))
  assert.throws(()=>checkSource('src/web/sim/world.mjs','localStorage.getItem(key)'))
  checkSource('src/web/sim/world.mjs','if(w.now > w.window)expire()')
})
test('从仓库反查未登记文件，所有能力须有去向且整合次序无环',()=>{
  const data=JSON.parse(read('docs/registry.json'))
  const unknown=['src/web/sim/new-rule.mjs','docs/design/future/new-layout.html']
  assert.deepEqual(buildIndex(data,unknown).missing,unknown)
  data.能力.push({id:'forgotten'})
  assert.throws(()=>buildIndex(data,[]),/未安排去向 forgotten/)
  data.能力.pop()
  data.整合.world.前置='siege'
  assert.throws(()=>buildIndex(data,[]),/前置缺失或次序成环/)
})
test('已有大文件里增加页面、丢失按钮、改战场模式均须复核',()=>{
  const flows=JSON.parse(read('docs/registry.json')).整合
  const changed=(file,edit)=>()=>checkScreens(flows,f=>f===file?edit(read(f)):read(f))
  assert.throws(changed('src/web/career/map.js',s=>s+"\ncase 'new_page':"),/未归类操作 new_page/)
  assert.throws(changed('src/web/world/world.html',s=>s.replace('id="enter"','')),/原操作已变化 enter/)
  assert.throws(changed('labs/front/front.js',s=>s.replace('攻城 · 破关','新模式')),/未归类操作 新模式/)
})
test('从交互原稿、源码和规则改动追到目标与下游，禁止把原型直接复制进主线',()=>{
  const index=buildIndex(JSON.parse(read('docs/registry.json')),[])
  for(const name of ['visit-field','stance-wheel','utterance','dojo-hud'])
    assert.ok(select(index,['src/web/shared/'+name+'.js']).direct.has('controls'),name)
  assert.throws(()=>checkAdapter('preview.py',"(lab/'stance-wheel.js').read_text()"))
  const path=select(index,['docs/ui/night-raid/controls.js'])
  assert.ok(path.direct.has('controls'))
  for(const id of ['field','siege'])assert.ok(path.affected.has(id))
  assert.match(cli('find','quickFocus'),/src\/web\/career\/map\.js:\d+/)
  assert.match(cli('plan','audience'),/career_audience\.py/)
  assert.equal([...select(index,['评定']).direct][0],'audience')
  assert.equal([...select(index,['兵种']).direct][0],'field')
  assert.match(cli('impact','src/combat/exchange.mjs'),/直接复核.*duel.*field.*siege/)
  for(const code of ['function createArmy(scene){}','const siegeAction=(a,dt)=>{}','function mountField(){}'])
    assert.throws(()=>checkSource('src/web/sim/desk.mjs',code),/重复实现/)
})

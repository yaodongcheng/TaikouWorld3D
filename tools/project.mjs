// Offline inventory. No Git history, installed labs, local art or HTML required.
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {posix as path,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {buildIndex,report,select,showReuse,printUI,print3C} from './integration.mjs'
import {auditDevices} from './audit-input.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=file=>readFileSync(resolve(root,file),'utf8').replaceAll('\r\n','\n')
const json=file=>JSON.parse(read(file))
const words=s=>s.trim().split(/\s+/)
const has=s=>typeof s==='string'&&s.trim().length>0
const ledger='docs/COMBAT-AUDIT.md'
const baseline='docs/design/BASELINE.md'
const progress='docs/PROGRESS.md'
const guide='docs/MANAGEMENT-HANDOFF.md'
const registry='docs/registry.json'
const axes={设计:'定稿 试验 废弃 提案',源码:'有 无',接入:'部分 专项 历史 待核 未接 已核',
  资源:'待核 样本 专项 缺失 已核',实机:'待核 历史 样本 专项 失败 已核',玩家:'未验 局部 未过 已核',发行:'未发 阻塞 已发'}
const retired=words('dispatch cloth owari-launch field-wheel field-poise')
const required=[...words('clock history corps orders intel frontline owari-field owari-siege save travel march land dojo feedback combat field interaction book street kit study elemental army breach siege atlas gate'),...retired]
const labs=readdirSync(resolve(root,'labs')).map(n=>'labs/'+n).filter(d=>existsSync(resolve(root,d+'/package.json')))
const docs=['AGENTS.md','README.md',progress,guide,ledger,baseline,'docs/ARCHITECTURE.md','src/combat/README.md',
  ...words('README SIMULATION LIVING-HISTORY HISTORY-PLAN BATTLE-RULES BATTLE-EVIDENCE TWO-BATTLES EVENTS-01 atlas/EVENTS-01-UI PLAYER-EXPERIENCE OWARI-OPENING OWARI-SIMULATION OWARI-HANDOFF').map(n=>'docs/design/'+n+'.md')]
function link(ref,from=''){
  assert.ok(has(ref),'空路径 '+from)
  const [target,anchor]=ref.split('#')
  const file=target?path.join(path.dirname(from),target.split('?')[0]):from
  if(from&&(file==='../AGENTS.md'||/^(dist\/|docs\/(\.local|design\/reference-study)\/|labs\/[\w-]+\/(candidate|dojo-local)\/)/.test(file)))return
  assert.ok(!file.startsWith('..')&&!/[:\\]|^\//.test(file)&&existsSync(resolve(root,file)),from+' 断链 '+ref)
  if(anchor&&file.endsWith('.md')){
    const ids=[...read(file).matchAll(/^#+ (.+)$/gm)].map(m=>m[1].trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replace(/\s/g,'-'))
    assert.ok(ids.includes(anchor),from+' 锚点失效 '+ref)
  }
}
function checkDocs(rows){
  for(const file of docs){
    for(const [,ref] of read(file).matchAll(/\]\(([^)\n]+)\)/g))
      if(!/^<?(?:https?:|file:|[A-Za-z]:[/\\])/.test(ref))link(ref,file)
  }
  for(const ref of [baseline,progress,guide,'docs/ARCHITECTURE.md',registry])
    assert.ok(read('AGENTS.md').includes('('+ref+')'),'根入口缺少 '+ref)
  const top=scope()
  for(const key of ['当前目标','暂停范围','未关闭','下一步','COMBAT-AUDIT.md','registry.json'])
    assert.ok(top.includes(key),'进度顶部缺少 '+key)
  if(rows.some(row=>row[1]!=='已核')){
    assert.doesNotMatch(top.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'),/尾张(?:个人战斗|亲战|近战)[^。\n]{0,15}(?:已通过|全部完成|已验收|已交付)/,'进度与专项冲突')
  }
  assert.ok(read(baseline).includes('registry.json')&&read(baseline).includes('COMBAT-AUDIT.md'),'定稿索引缺复核入口')
  assert.ok(read('.github/workflows/core.yml').includes('run: npm run test:core'),'核心检查未进入 CI')
}
function scope(){return read(progress).split(/^## /m)[1].trim()}
// Keep one comparison table in the architecture guide. List it without a browser.
function combatLayers(){
  const title='战斗公共底座与分层验证'
  const section=read('docs/ARCHITECTURE.md').split('## '+title+'\n')[1]?.split('\n## ')[0]
  const rows=section?.split('\n').filter(l=>/^\| (AI |动画|命中|显示 LOD|仿真 LOD)/.test(l))||[]
  const names=['AI 与决策频率','动画与动作事件','命中与伤害判定','显示 LOD','仿真 LOD 与结算']
  assert.deepEqual(rows.map(line=>line.split('|')[1].trim()),names,'缺少战斗分层复核')
  return section.replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g,'$1 ($2)').trim()
}
export function combatRows(source){
  const rows=source.split('\n').filter(l=>/^\|\s*C\d+/.test(l)).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()))
  for(let i=1;i<=21;i++)assert.ok(rows.some(r=>r[0]==='C'+String(i).padStart(2,'0')),'专项缺行 C'+i)
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,'专项重复')
  for(const row of rows){
    const [id,state]=row
    assert.ok(/^C\d{2,}$/.test(id)&&row.length===5&&row.every(has)&&words('阻塞 缺失 部分 待核 已核').includes(state),'专项字段 '+id)
    // Existing baseline samples C19–21 carry their evidence in the table.
    if(state==='已核'&&!['C19','C20','C21'].includes(id)){
      const line=source.split('\n').find(l=>l.startsWith('- 复核 '+id+' '))
      assert.ok(line&&/\d{4}-\d\d-\d\d/.test(line)&&/\b[a-f0-9]{64}\b/.test(line)&&
        ['输入','结果','回归','音画'].every(k=>line.includes(k)),'关闭缺凭证 '+id)
    }
  }
  return rows
}
export function checkCatalog(data,rows){
  const ids=new Set(data.能力.map(r=>r.id))
  assert.equal(ids.size,data.能力.length,'重复能力')
  for(const id of required)assert.ok(ids.has(id),'缺能力 '+id)
  const flags=[]
  for(const [id,[mode,file,out,assets]] of Object.entries(data.入口)){
    assert.ok([mode,file,out,assets].every(has)&&data.能力.some(r=>r.目标===id),'入口字段 '+id)
    link(file)
    if(mode.startsWith('--'))flags.push(...words(mode))
    else assert.ok(mode==='labs/'+id&&file.startsWith(mode+'/'),'实验入口 '+id)
    for(const key of words(assets))assert.ok(Object.hasOwn(data.资源,key),'资源未登记 '+key)
  }
  const options=[...read('tools/build.py').matchAll(/modes\.add_argument\(['"](--[\w-]+)/g)].map(m=>m[1])
  assert.deepEqual(flags.sort(),options.sort(),'构建分支未登记')
  assert.deepEqual(Object.values(data.入口).map(v=>v[0]).filter(m=>m.startsWith('labs/')).sort(),labs.slice().sort(),'实验场未登记')
  for(const [key,[ref,inputs,policy]] of Object.entries(data.资源)){
    link(ref)
    assert.ok(has(inputs)&&['本机','代码','可发行'].includes(policy),'来源或用途 '+key)
  }
  for(const r of data.能力){
    const s=r.阶段,id=r.id
    assert.ok([id,r.能力,r.证据,r.关闭].every(has)&&Object.hasOwn(data.入口,r.目标),'登记不全 '+id)
    link(r.依据)
    for(const k of ['归属','调用','回归']){
      assert.ok(Array.isArray(r[k])&&r[k].length,id+' 缺少 '+k)
      for(const file of r[k])link(file)
    }
    if(r.参照)for(const ref of words(r.参照))assert.ok(ids.has(ref)&&ref!==id,'无效参照 '+ref)
    const origins={'owari-field':['army'],'owari-siege':['breach','siege']}[id]
    if(origins)assert.ok(r.目标==='owari'&&origins.every(ref=>words(r.参照||'').includes(ref)),id+' 缺少战场参照')
    assert.deepEqual(Object.keys(s).sort(),Object.keys(axes).sort(),id+' 阶段字段')
    for(const [axis,values] of Object.entries(axes)){
      assert.ok(words(values).includes(s[axis]),id+' 无效阶段 '+axis)
      if(['已核','已发'].includes(s[axis])){
        const p=r.凭证?.[axis]
        assert.ok(p&&/^[a-f0-9]{64}$/.test(p.sha256)&&/^\d{4}-\d\d-\d\d$/.test(p.日期)
          &&p.目标===r.目标&&has(p.结论),id+' 缺目标凭证 '+axis)
        link(p.记录)
      }
    }
    if(r.记录||Object.values(s).some(v=>['历史','样本','局部','专项','阻塞','失败','未过'].includes(v))){
      assert.ok(has(r.记录),id+' 缺少记录')
      link(r.记录)
    }
    if(Object.values(s).includes('专项'))assert.ok(r.记录.includes('.md#'),id+' 专项缺少定位')
    if(s.接入==='已核')assert.ok(s.源码==='有'&&s.设计==='定稿',id+' 接入无依据')
    if(id==='interaction'&&s.接入==='已核')assert.ok(auditDevices().every(r=>r.pass),'双设备确认存在差异，复核 C16')
    if(s.源码==='无')assert.ok(['未接','待核'].includes(s.接入),id+' 无源码')
    if(s.设计==='废弃'||retired.includes(id))assert.ok(s.设计==='废弃'&&s.接入==='历史'&&s.发行==='未发',id+' 废弃冲突')
    if(['已核','样本'].includes(s.实机))assert.ok(s.源码==='有'&&['已核','部分'].includes(s.接入)&&['已核','样本'].includes(s.资源),id+' 实机证据冲突')
    if(s.玩家==='已核')assert.equal(s.实机,'已核',id+' 缺实机证据')
    if(s.发行==='已发'){
      assert.ok(s.设计==='定稿'&&['接入','资源','实机','玩家'].every(k=>s[k]==='已核'&&r.凭证[k].sha256===r.凭证.发行.sha256),id+' 发行证据冲突')
      assert.ok(words(data.入口[r.目标][3]).every(k=>data.资源[k][2]!=='本机'),id+' 本机资源')
    }
    if(id==='combat'){
      assert.ok(r.记录===ledger+'#逐项登记'&&r.参照?.includes('dojo'),'战斗专项丢失')
      if(rows.some(row=>row[1]!=='已核'))assert.ok(['接入','资源','实机'].every(k=>s[k]==='专项')&&s.玩家!=='已核'&&s.发行!=='已发','专项未关闭')
    }
  }
}
function assets(){
  const list=[]
  for(const file of ['resources.lock.json','architecture.lock.json']){
    const rows=json(file).resources,ids=new Set(rows.map(r=>r.id))
    assert.equal(ids.size,rows.length,file)
    for(const r of rows){
      assert.ok(has(r.id)&&has(r.version)&&[r.sha256,r.metadata].every(v=>/^[a-f0-9]{64}$/.test(v))
        &&r.deps.every(d=>ids.has(d)&&d!==r.id),'资源锁 '+r.id)
      list.push([file,r.id,r.version,r.sha256,...r.deps].join(' '))
    }
  }
  for(const [id,group] of Object.entries(json('labs/inputs.json'))){
    for(const [name,hash] of Object.entries(group.inputs)){
      assert.match(hash,/^[a-f0-9]{64}$/)
      list.push('labs/inputs.json labs/'+id+'/'+name+' '+hash)
    }
  }
  return list
}
function versions(){
  const info=[]
  for(const dir of ['',...labs.map(d=>d+'/')]){
    const pkg=json(dir+'package.json'),lock=json(dir+'package-lock.json').packages
    for(const name of ['@astra/engine','@astra/resource-kit',...(dir?[]:['acorn'])]){
      const spec=pkg.dependencies?.[name]??pkg.devDependencies?.[name]
      if(!spec&&name.endsWith('kit'))continue
      const item=lock['node_modules/'+name]
      assert.ok(spec?.startsWith('file:')&&item?.resolved===spec&&spec.endsWith('-'+item.version+'.tgz'),dir+name)
      const file=path.join(dir,spec.slice(5))
      assert.match(file,/^(labs\/[\w-]+\/)?vendor\/(?:astra|acorn)-[\w.-]+\.tgz$/)
      const digest=createHash('sha512').update(readFileSync(resolve(root,file))).digest('base64')
      assert.equal(item.integrity,'sha512-'+digest,file)
      info.push((dir||'主工程')+' '+name+' '+item.version)
    }
  }
  return info
}
// Direct usage hints only. Shared sources can be repacked by different entries.
function engineUses(){
  const lines=[]
  for(const dir of ['src',...labs]){
    const files=readdirSync(resolve(root,dir),{recursive:dir==='src'})
    for(const f of files){
      if(!/\.[cm]?js$/.test(f)||f.includes('test.'))continue
      const file=dir+'/'+f.replaceAll('\\','/')
      for(const [,symbols,api] of read(file).matchAll(/import\s+([^;'"]+?)\s+from\s*['"](@astra\/[\w/-]+)['"]/g))
        lines.push([file,api,symbols.trim().replace(/\s+/g,' ')].join(' '))
    }
    const build=dir+'/build.py'
    if(!existsSync(resolve(root,build)))continue
    for(const [,api] of read(build).matchAll(/engine\('([\w-]+)'\)/g))lines.push(build+' @astra/engine/'+api)
    for(const [,api,symbols] of read(build).matchAll(/^ +['"](\w+)['"]:\s*['"]([\w,]+)['"],$/gm))
      lines.push(build+' @astra/engine/'+api+' '+symbols)
  }
  return lines
}
export function checkSource(file,code){
  assert.doesNotMatch(code,/\bgetGamepads\s*\??\.?\s*\(/,file+' 设备选择必须走 Astra createGamepadReader')
  assert.doesNotMatch(code,/(?:[a-z]:[\\/]Astra[\\/]|(?:\.\.\/)+Astra\/|labs[\\/]|fixture-(?:kit|contact))/i,file)
  if(/^src\/web\/sim\/(world|signals|corps|plans|scenario|battle|personal)\.mjs$/.test(file)){
    assert.doesNotMatch(code,/(?<!\.)\b(document|window|localStorage)\s*[.[]|\bfetch\s*\(|['"]\.\/(desk|interaction|actors|field|formations)\./,file)
  }
  if(file.startsWith('src/ai/')){
    checkRenderBoundary(file,code)
    assert.doesNotMatch(code.replace(/\/\/[^\n]*/g,''),/(?<!\.)\b(?:document|window|localStorage|globalThis|navigator)\b\s*[.[]|\bfetch\s*\(/,file+' AI 引用浏览器')
    for(const [,dep] of code.matchAll(/\b(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g))
      assert.match(dep,/^(?:\.\/[\w-]+\.mjs|\.\.\/combat\/(?:exchange|spatial)\.mjs|@astra\/engine\/[\w-]+)$/,file+' AI 反向依赖 '+dep)
  }
  checkOwnership(file,code)
}
export const owners=new Map([
    ...['scanContacts','advanceWorld','priorReceipt','transferControl'].map(fn=>[fn,'web/sim/world.mjs']),
    ...['mobilize','validateCorps'].map(fn=>[fn,'web/sim/corps.mjs']),
    ['withinReach','web/sim/signals.mjs'],['agentDecision','ai/chronicle.mjs'],
    ['nextCaptain','ai/tactics.mjs'],['validateRelays','ai/chronicle.mjs'],
    ['staffOrder','web/sim/corps.mjs'],['travelRoutes','web/world/travel.js'],
    ['stepFront','web/sim/personal.mjs'],['utterance','web/shared/utterance.js'],
    ['melee','combat/melee.mjs'],['createSparring','combat/sparring.mjs'],
    ...['applyDamage','resolveContact','consumeStrike','recordExchange','landProjectile'].map(fn=>[fn,'combat/exchange.mjs']),
    ...['sweepBlade','sweepEdges','sweepSegment','sweepSphere'].map(fn=>[fn,'combat/blade.mjs']),
    ...['chargeStep','evadeDirection','queueCut'].map(fn=>[fn,'combat/swordplay.mjs']),
    ['fittedModel','web/sim/actors.mjs'],
    ['fieldEquipment','combat/armory.mjs'],['characterMotion','combat/character-motion.mjs'],['characterAudio','combat/character-audio.mjs'],
    ...['characterPose','characterGrip','characterOverlay','checkCharacterClips','battlePresentation'].map(fn=>[fn,'combat/character-pose.mjs']),
    ['createDuelEffects','combat/effects.mjs'],['deployRanks','web/sim/battle.mjs'],['commitWounds','web/sim/battle.mjs'],
    ['attackRanks','ai/tactics.mjs'],['pressureWindow','ai/tactics.mjs'],['regrouping','ai/tactics.mjs'],['defenseIntent','ai/tactics.mjs'],
    ...['searchDue','selectOpponent','viewClearance','fieldSight'].map(fn=>[fn,'combat/spatial.mjs']),
    ['dojoSound','combat/sound.mjs'],['readWindup','ai/tactics.mjs'],
    ['fieldActions','web/shared/field-actions.mjs'],
    ...['taskStrip','fieldDial','fieldHour','fieldCall'].map(fn=>[fn,'web/shared/field-status.mjs']),
    ['mountField','web/shared/visit-field.js'],['quickFocus','web/career/map.js'],
    ['campaignDesk','web/sim/desk.mjs'],
    ['createArmy','labs/front/army.js'],
    ...['formationStep','fieldAction','siegeAction','soldier','chooseThreat','wallAction','threatScore'].map(fn=>[fn,'ai/army.mjs']),
    ...['assignRival','partner','chooseCut','coordinateAttackers'].map(fn=>[fn,'ai/training.mjs']),
    ...['fightLane','advanceReserve','orderVolley','escortGuard'].map(fn=>[fn,'ai/assault.mjs']),
    ['eliteDecision','ai/elite.mjs'],['stepOpponents','ai/encounter.mjs'],['dispatchGoal','ai/dispatch.mjs'],
    ['decide','ai/owari.mjs'],['regressGoals','ai/owari.mjs'],['searchPlan','ai/owari.mjs'],['forecastObjectives','ai/chronicle.mjs'],['prepareObjectives','ai/chronicle.mjs'],
    ['createStanceWheel','web/shared/stance-wheel.js'],['createDojoMeters','web/shared/dojo-hud.js'],
    ...['characterWardrobe','infantryLoadouts','skinnedCharacter','makeAtlas','decodeSheet','poseTexture','characterBatch','prepareMaterials'].map(fn=>[fn,'web/shared/character-render.mjs']),
    ['registerCues','combat/sound.mjs'],['staffView','web/sim/corps.mjs'],['signals','web/sim/signals.mjs'],
    ['createDuel','combat/duel.mjs'],
    ...['bindInfantry','bakeInfantry'].map(fn=>[fn,'web/shared/character-render.mjs']),
    ...['placeCharacterCamera','shoulderCamera','menuButton'].map(fn=>[fn,'web/shared/character-control.mjs'])
  ])
function checkOwnership(file,code){
  for(const [fn,owner] of owners){
    const path=owner.startsWith('labs/')?owner:'src/'+owner
    if(file!==path)assert.ok(!new RegExp('\\b(?:function\\s+'+fn+'\\s*\\(|(?:const|let|var)\\s+'+fn+'\\s*=\\s*(?:async\\s+)?(?:function\\b|\\([^)]*\\)\\s*=>|\\w+\\s*=>))').test(code),'检查重复实现 '+file+' '+fn+' 参照 '+path)
  }
}
// A visual tier must not become an input to hit tests or AI. This catches
// direct reads of the current draw fields, not aliases or dynamic dispatch.
export function checkRenderBoundary(file,code){
  if(file==='labs/front/army.js'){
    const start=code.indexOf('function draw('),end=code.indexOf('function canReach(')
    assert.ok(start>=0&&end>start,'阵前绘制边界已变，复核显示和仿真分工')
    code=code.slice(0,start)+code.slice(end)
  }
  assert.doesNotMatch(code,/\.(?:lod|viewDepth)\b|\banimationLOD\s*\(|\bcamera\s*\./,file+' 判定或决策引用显示档位')
}
export function checkAdapter(file,code){
  // The Python preview builders also read JS outside the JS import graph.
  for(const [,source] of code.matchAll(/(?:\blabs?\s*\/\s*['"]|['"]labs\/)([\w./-]+\.[cm]?js)['"]/g)){
    assert.ok([
      'elements/node_modules/three/examples/jsm/objects/Reflector.js'].includes(source),'复核实验场装配 '+file+' '+source)
  }
}
function architecture(data){
  for(const dir of labs)for(const name of readdirSync(resolve(root,dir))){
    if(!/\.[cm]?js$/.test(name)||name.includes('test.'))continue
    const file=dir+'/'+name
    checkOwnership(file,read(file))
  }
  for(const file of ['labs/front/army.js','labs/front/combat.js','src/combat/duel.mjs','src/combat/melee.mjs',
    'src/combat/exchange.mjs','src/combat/sparring.mjs','src/combat/blade.mjs','src/ai/tactics.mjs',
    'src/combat/pose.mjs','src/combat/swordplay.mjs','src/web/sim/personal.mjs','src/web/sim/battle.mjs'])
    checkRenderBoundary(file,read(file))
  for(const f of readdirSync(resolve(root,'tools')).filter(f=>f.endsWith('.py')))checkAdapter(f,read('tools/'+f))
  for(const f of readdirSync(resolve(root,'src'),{recursive:true})){
    const file='src/'+f.replaceAll('\\','/')
    if(/\.[cm]?js$/.test(file))checkSource(file,read(file))
  }
  for(const name of readdirSync(resolve(root,'src/web'),{withFileTypes:true})){
    if(name.isDirectory())assert.ok(data.能力.some(r=>[...r.归属,...r.调用].some(p=>p.startsWith('src/web/'+name.name+'/'))),'新场景未登记 '+name.name)
  }
  for(const [file,tokens] of [
    ['tools/audit-armies.py',["'verify_field.py', '--contact'","'verify.py'"]],
    ['src/web/sim/personal.mjs',['combat.hold','stow(w,f.actors[0])']],
    ['src/web/sim/desk.mjs',['game.act(action,target)','game.view(scope)','o.answer']],
    ['src/web/sim/signals.mjs',['entry.seq===m.claim.seq','entry.answer=']],
    ['tools/visit_preview.py',['shared/utterance.js','shared/visit-field.js','shared/stance-wheel.js']],
    ['labs/elements/build.mjs',['shared/stance-wheel.js','shared/dojo-hud.js']],
    ['tools/world_preview.py',['shared/utterance.js','shared/dojo-hud.js',"'signals'","'corps'","'desk'","'@owari/utterance'"]],
    ['tests/owari-browser.py',['--orders',"answer('待回执')","answer('受令')"]],
    ['tests/owari-interaction.test.mjs',['combat.test.mjs']]
  ])for(const token of tokens)assert.ok(read(file).includes(token),file+' 缺少接线 '+token)
  const scripts=json('package.json').scripts
  assert.equal(scripts['audit:reuse'],'node tools/project.mjs check && node tools/reuse.mjs')
  for(const name of ['precandidate','precheck','prerelease'])assert.equal(scripts[name],'npm run audit:reuse')
  assert.ok(scripts['test:core'].startsWith('npm run audit:reuse && '))
  for(const token of ['owari-interaction.test.mjs','project.test.mjs','ai.test.mjs','reuse.test.mjs'])
    assert.ok(scripts['test:core'].includes(token),'核心检查缺少 '+token)
  assert.match(scripts['audit:armies'],/labs\/front run check && .*labs\/emberfall run check && .*audit-armies\.py/)
  assert.match(scripts['audit:ui'],/audit-input\.mjs && .*career-volume\.test\.cjs .*career-plates\.test\.cjs && .*career_profiles\.py && .*owari-browser\.py --career/)
  assert.match(scripts['audit:orders'],/orders-package\.test\.mjs && .*owari-browser\.py --orders/)
}
function main([mode='start',...args]){
  const data=json(registry),rows=combatRows(read(ledger)),open=rows.filter(r=>r[1]!=='已核')
  checkDocs(rows)
  checkCatalog(data,rows)
  const index=buildIndex(data)
  const layers=combatLayers()
  if(mode==='ui'){
    if(!printUI(index,args.join(' '))){console.log('没有直接对应画面，按玩家动作查阅同类参照与公共组件。');process.exitCode=1}
    return
  }
  if(mode.toLowerCase()==='3c')return print3C(data,args.join(' '))
  if(mode==='layers')return console.log(layers)
  if(mode==='reuse'){
    console.log('按实际文件反查技术线索。相同接口不能证明规则相同或目标已接通。')
    if(!showReuse(index,args.join(' ')))console.log('未找到静态接口线索，继续查 find、构建和 Astra 待办。')
    return
  }
  if(['plan','impact','find'].includes(mode)&&(!args.length||/战斗|野战|千人|兵种|攻城|攻防|道馆|AI|动画|判定|伤害|LOD|combat|duel|army|field|siege|front|emberfall|elements/i.test(args.join(' '))))
    console.log('跨入口对照 npm run project -- layers （AI、动画、命中与伤害、显示 LOD、仿真 LOD）')
  if(mode==='plan'||mode==='impact')return report(index,mode,args)
  if(index.missing.length){
    const message='未归类文件，请查来源与复用关系 '+index.missing.join(' ')
    if(mode!=='find')assert.fail(message)
    console.warn(message)
  }
  if(mode==='start'||mode==='check')for(const r of index.reuse)
    assert.ok(r.files.length,'原接口线索消失，请核对迁移 '+r.key)
  architecture(data)
  const policies=readdirSync(resolve(root,'src/ai')).filter(n=>n.endsWith('.mjs')).sort()
  for(const name of policies){
    const file='src/ai/'+name
    const users=data.能力.filter(r=>r.归属.includes(file))
    assert.ok(users.length,'未登记 AI 策略 '+file)
    if(mode==='ai')console.log(file,'→',users.map(r=>r.id+'@'+r.目标).join(' '),'\n ',
      [...read(file).matchAll(/export function (\w+)/g)].map(m=>m[1]).join(' '))
  }
  if(mode==='ai')return
  const locks=assets(),pins=versions()
  if(mode==='find'){
    const q=args.join(' ').toLowerCase()
    const match=x=>JSON.stringify(x).toLowerCase().includes(q)
    const matches=[...locks,...engineUses(),...pins].filter(match)
    const hits=rows.filter(match)
    const {direct,clues}=select(index,q?[q]:[])
    const plans=[...direct]
    if(clues.length)console.log('源码或模板命中（需核查）',...clues)
    if(plans.length)console.log('整合路径（npm run project -- plan 路径名）',...plans)
    const pending=read(progress).split('\n').filter(l=>l.startsWith('- [ ] [Astra]')&&match(l))
    for(const line of pending)console.log(line)
    let found=matches.length+hits.length+plans.length+pending.length+showReuse(index,q)+(q?printUI(index,q):0)
    for(const r of data.能力){
      const entry=data.入口[r.目标],materials=words(entry[3]).map(k=>[k,...data.资源[k]])
      if(!match([r,entry,materials])&&!(hits.length&&r.id==='combat'))continue
      found++
      console.log('\n'+r.id+' · '+r.能力+' → '+r.目标,entry.slice(0,3).join(' · '))
      console.log(Object.entries(r.阶段).map(pair=>pair.join(' ')).join(' / '))
      console.log('依据',r.依据,'参照',r.参照||'—')
      if(r.阶段.接入==='未接')console.log('核查位置（未接入）',...r.归属,...r.调用)
      else console.log('归属',...r.归属,'\n调用',...r.调用)
      for(const a of materials)console.log(...a)
      console.log('回归',...r.回归,'\n范围',r.证据,r.记录||'','\n关闭',r.关闭)
    }
    for(const row of hits)console.log(...row)
    for(const line of matches)console.log(line)
    if(!found)console.log('无匹配。继续查原入口、构建依赖和 Astra 公开接口，不能据此认定不存在。')
    return
  }
  assert.ok(['start','check'].includes(mode),'用法 node tools/project.mjs [start|check|find 关键词|plan 路径名|impact 文件|layers|reuse 关键词]')
  if(mode==='start'){
    console.log(scope(),'\n'+pins.join(' · '))
    console.log('界面内容与交互 npm run project -- ui | 相机、动画、角色输入 npm run project -- 3c | npm run audit:ui')
    console.log('改动前 npm run review:reuse -- 关键词或路径 | 交接 npm run review:reuse | 强制检查 npm run audit:reuse')
    console.log('整合顺序 npm run project -- plan | 技术反查 npm run project -- reuse | 变更影响 npm run project -- impact')
    console.log('反查',index.total,'个仓内文件，',index.operations,'个已扫描操作或模式。未归类',index.missing.length)
    console.log('定稿',baseline,'分工 docs/ARCHITECTURE.md','验收',guide)
    console.log(data.能力.map(r=>r.id+' '+r.能力).join('\n'))
    console.log('npm run project -- ai | node tools/project.mjs find 关键词 | npm run test:core | npm run audit:orders | npm run audit:armies | node tools/audit-combat.mjs --labs')
    for(const row of open)console.log(...row.slice(0,3))
  }
  console.log('登记检查通过',Object.keys(data.入口).length,'入口组',data.能力.length,'能力',locks.length,'资源索引项。战斗未关闭',open.length+'/'+rows.length,'。未执行实包、玩家或发行验收。')
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2))

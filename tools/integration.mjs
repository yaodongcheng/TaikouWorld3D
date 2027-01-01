// Derive the review from real files and UI entry points. No generated manifest.
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=file=>readFileSync(resolve(root,file),'utf8')
const words=s=>s.trim().split(/\s+/).filter(Boolean)
const inGit=existsSync(resolve(root,'.git'))
function git(...args){
  assert.ok(inGit,'没有 Git 工作树，请给出变更文件路径')
  return execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/').replace(/\/$/,''),...args],
    {cwd:root,encoding:'utf8'}).split('\0').filter(Boolean)
}
const untracked=['ls-files','--others','--exclude-standard','-z']
// Discover shared call sites independently of the capability/scene labels.
// Only lexical hints. Calls can still differ in arguments, ownership or wiring.
export function scanReuse(files,notes,source=read){
  const sites=new Map()
  for(const file of files){
    if(!/^(src|labs|docs\/ui)\/.*\.[cm]?js$/.test(file)||/\/vendor\/|\.test\.|\/(?:test|checks)\./.test(file))continue
    if(source===read&&!existsSync(resolve(root,file)))continue
    const lines=source(file).split('\n')
    const aliases=new Map()
    for(const line of lines){
      if(!/^\s*import\s*\{/.test(line))continue
      for(const [,key,alias] of line.matchAll(/\b(\w+)\s+as\s+(\w+)\b/g))aliases.set(alias,key)
    }
    for(const [i,line] of lines.entries()){
      if(/^\s*(?:\/\/|import\b)/.test(line))continue
      for(const match of line.matchAll(/\b([a-zA-Z_$][\w$]*)\s*(?:(?:\?\.)?\(|=\s*\[)/g)){
        const key=aliases.get(match[1])??match[1]
        if(!Object.hasOwn(notes,key)&&(!/^create[A-Z]/.test(key)||line[match.index-1]==='.'||key==='createHash'))continue
        if(!sites.has(key))sites.set(key,new Map())
        if(!sites.get(key).has(file))sites.get(key).set(file,i+1)
      }
    }
  }
  return [...new Set([...Object.keys(notes),...sites.keys()])].flatMap(key=>{
    const uses=sites.get(key)||new Map()
    const areas=new Set([...uses.keys()].map(f=>f.split('/').slice(0,f.startsWith('src/web/')?3:2).join('/')))
    if(!notes[key]&&areas.size<2)return []
    return [{key,note:notes[key]||'多文件出现，核对是否同一实现',files:[...uses.keys()],
      lines:[...uses].map(([file,n])=>file+':'+n)}]
  })
}
export function showReuse(index,query=''){
  const hits=index.reuse.filter(r=>JSON.stringify(r).toLowerCase().includes(query.toLowerCase()))
  for(const r of hits)console.log(r.key,r.note,'\n ',r.lines.length?r.lines.join(' '):'原调用未找到，复核迁移或改名')
  return hits.length
}
export function inventory(){
  // ls-files --cached retains old paths after a move until staging.
  // Deletions remain in impact. Broken registry paths fail link validation.
  if(inGit)return git(...untracked,'--cached').filter(path=>existsSync(resolve(root,path)))
  // A source-only handoff can also run offline without .git.
  function walk(dir){
    return readdirSync(resolve(root,dir),{withFileTypes:true}).flatMap(item=>{
      if(item.isSymbolicLink()||['node_modules','.local','.git','__pycache__','candidate','dist','release'].includes(item.name))return []
      const path=dir?dir+'/'+item.name:item.name
      return item.isDirectory()?walk(path):[path]
    })
  }
  return walk('')
}
// The screen number is the page in the approved-direction Kiyosu review.
// Only the source and the design decisions travel with the offline checkout.
export const characterAPIs={
  assembly:['compileAssembly'],
  wind:['createWindField'],
  cloth:['createCloth','clothGrid'],
  controls:['createViewRig'],
  animation:['createPoseWriter','createLimbIK','createContactIK','compilePoseLayers','compileAnimationController','compilePoseTransitions','createPoseSampler','createPosePipeline','samplePoseRows','samplePose','mixPose','rootDelta','animationGraph','animationLOD'],
  focus:['createFocusTracker'],
  timeline:['createTrackCursor'],
  input:['createGamepadReader','createCommandBuffer','radialStick','triggerPressed']
}
export const gameAPIs={
  assembly:['fieldEquipment','fittedModel','characterWardrobe','skinnedCharacter','infantryLoadouts'],
  wind:[],cloth:[],focus:[],timeline:[],
  controls:['placeCharacterCamera','fieldSight','viewClearance','rig.move','rig.look','rig.step'],
  animation:['characterMotion','characterAudio','characterGrip','characterOverlay','checkCharacterClips','battlePresentation','characterPose','bindInfantry','bakeInfantry','poseTexture','decodeSheet'],
  input:['menuButton','taskStrip','fieldDial','fieldHour','fieldActions','mountField','createStanceWheel','utterance']
}
export function experience(data,files,source=read){
  const usage=new Map(),mapped=new Set()
  const pages=data.界面范例.map(([title,area,ref,content,action],i)=>{
    const [path,anchor]=ref.split('#')
    assert.ok(anchor&&path,'缺少界面实现位置 '+title)
    const line=source(path).split('\n').findIndex(l=>l.includes(anchor))+1
    assert.ok(line&&title&&content&&action&&Object.hasOwn(data.整合,area),'界面参照失效 '+ref)
    return {number:i+1,title,area,path,line,content,action}
  })
  assert.ok(pages.length>=26&&new Set(pages.map(p=>p.title)).size===pages.length,'清洲界面参照缺失或重复')

  for(const [label,refs,dir,names,policy] of data.界面与3C入口){
    const ids=words(refs).map(Number)
    assert.ok(ids.length&&label&&policy&&words(names).length,'缺少界面或 3C 复核要求 '+label)
    for(const n of ids){
      assert.ok(pages[n-1],'缺少界面参照 '+label+' '+n)
      mapped.add(n)
    }
    for(const name of words(names)){
      const file=dir+'/'+name
      assert.ok(existsSync(resolve(root,file))&&!usage.has(file),'界面与 3C 入口丢失或重复 '+file)
      usage.set(file,{label,ids,policy})
    }
  }
  for(const p of pages)assert.ok(mapped.has(p.number),'未关联的界面范例 '+p.title)
  const ui=/\.innerHTML\s*=|\.insertAdjacentHTML\(|(?:createElement|\bmake)\(\s*['"](?:button|dialog|section|select|label|div|input|aside|form|article|nav)|<(?:button|dialog|input)\b/
  const character=/new (?:\w+\.)?(?:PerspectiveCamera|OrthographicCamera|AnimationMixer)\(|camera\.lookAt\(|\bonkeydown\b|addEventListener\(['"](?:keydown|keyup)|\.requestPointerLock\(/
  for(const file of files){
    if(source===read&&!existsSync(resolve(root,file)))continue
    if(!/^(?:src|labs)\/.*\.(?:[cm]?js|html|css)(?:\.in)?$/.test(file)||/\/vendor\/|\.test\.|\/(test|checks)\./.test(file))continue
    const code=source(file)
    if(file.endsWith('.css')||ui.test(code)||character.test(code))
      assert.ok(usage.has(file),'新界面或 3C 入口未说明复用参照 '+file)
  }
  return {pages,usage}
}
export function uiMatches(index,q){
  const query=q.toLowerCase(),ids=new Set()
  for(const [file,{label,ids:refs}] of index.experience.usage)
    if((file===q||label.includes(q))&&q)for(const n of refs)ids.add(n)
  return index.experience.pages.filter(p=>!q||ids.has(p.number)||p.number===+q||
    [p.title,p.area,p.content,p.action,p.path].some(v=>v.toLowerCase().includes(query)))
}
export function printUI(index,q=''){
  const hits=uiMatches(index,q)
  if(hits.length)console.log('从古书走进战国 · docs/design/VISUAL-LANGUAGE.md · docs/design/career.md · 参照编号沿用清洲对照册。旧任务只供回归。')
  for(const p of hits)console.log(p.number,p.title,p.path+':'+p.line,'→',p.area,'\n  内容',p.content,'\n  交互',p.action)
  return hits.length
}
export function print3C(data,query=''){
  const labels={assembly:'角色 装配 换装 装备 分件 挂点',wind:'风场 遮风 阵风',cloth:'布料 袖子 衣装',controls:'相机 镜头 跟随 俯视 遮挡',animation:'角色 动画 动作 骨骼 姿势 IK',focus:'注视 头颈跟踪',timeline:'动作通知 音轨',input:'输入 角色控制 手柄 焦点'}
  for(const [area,apis] of Object.entries(characterAPIs)){
    const names=[...apis,...gameAPIs[area]]
    const heading=labels[area]+' · @astra/engine/'+area
    const uses=[]
    for(const [file,contract] of Object.entries(data.公共调用)){
      const hits=words(contract).filter(key=>names.includes(key.split('@')[0]))
      if(hits.length)uses.push(file+' → '+hits.join(' '))
    }
    const match=s=>s.toLowerCase().includes(query.toLowerCase())
    if(!match(heading)&&!uses.some(match))continue
    console.log(heading,...apis,'\n  游戏适配',...gameAPIs[area])
    for(const row of uses)if(match(heading)||match(row))console.log(' ',row)
  }
  console.log('按入口选策略，镜头手感、动作段与按键含义另验。核查 docs/ARCHITECTURE.md 与 npm run audit:ui')
}

const screens=[
  ['src/web/journey/map.js',/\bid\s*===\s*['"]([^'"]+)['"]/g,'行旅页面'],
  ['src/web/career/map.js',/\bcase\s+['"]([^'"]+)['"]\s*:/g,null],
  ['src/web/sim/desk.mjs',/data-do=["']([^"'$]+)["']/g,'沙盘操作'],
  ['src/web/sim/desk.mjs',/btn\(\s*box,\s*'[^']+',\s*'([^']+)'\s*\)/g,'军令按钮'],
  ['src/web/world/world.html',/<button\b[^>]*?\bid=["']([^"']+)["']/g,'世界地图操作'],
  ['src/web/world/world.html',/<button\b[^>]*?\bdata-piece=["']([^"']+)["']/g,'行旅图标'],
  ['labs/elements/page.html',/<button\b[^>]*?\bid=["']([^"']+)["']/g,'元素试验操作'],
  ['labs/emberfall/main.js',/\bkey===['"]([^'"]+)['"]/g,'烬关发射、号令、镜头与暂停'],
  ['labs/emberfall/weather.js',/(?<![.\w])key\s*===\s*['"]([^'"]+)['"]/g,'烬关天气与时辰'],
  ['labs/front/front.js',/['"]([^'"]+)['"]/g,'阵前模式']
]
export function checkScreens(flows,source=read){
  const groups=screens.map(([, ,name])=>name)
  let count=0
  for(const [file,re,group] of screens){
    const text=source(file)
    const body=group==='阵前模式'?text.match(/\btitles\s*=\s*\[([^\]]+)\]/)?.[1]:text
    assert.ok(body,file+' 无法提取入口')
    const actual=new Set([...body.matchAll(re)].map(m=>m[1]))
    const listed=new Set()
    for(const flow of Object.values(flows)){
      for(const [label,names] of Object.entries(flow.操作||{})){
        if(group?label===group:!groups.includes(label)){
          for(const name of group==='阵前模式'?[names]:words(names))listed.add(name)
        }
      }
    }
    assert.ok(actual.size,file+' 入口为空')
    for(const name of actual)assert.ok(listed.has(name),file+' 未归类操作 '+name)
    for(const name of listed)assert.ok(actual.has(name),file+' 原操作已变化 '+name)
    count+=actual.size
  }
  return count
}
const support=words('AGENTS.md CLAUDE.md docs/GIT-MAINTENANCE.md docs/registry.json tools/project.mjs tools/integration.mjs tools/reuse.mjs tools/reuse-python.py tests/reuse.test.mjs tests/project.test.mjs .github/workflows/core.yml requirements.txt')
export function buildIndex(data,files=inventory()){
  const mapping=new Map(),flows=data.整合,rows=new Map(data.能力.map(r=>[r.id,r]))
  const used=new Set(),seen=new Set()
  for(const [id,flow] of Object.entries(flows)){
    const add=ref=>{
      const file=ref.split('#')[0]
      if(!mapping.has(file))mapping.set(file,new Set())
      mapping.get(file).add(id)
    }
    for(const dep of words(flow.前置))assert.ok(seen.has(dep),id+' 前置缺失或次序成环 '+dep)
    for(const path of words(flow.本机待纳入||''))if(files.includes(path))add(path)
    seen.add(id)
    assert.ok(flow.处理?.trim()&&flow.验收?.trim()&&words(flow.对照).length,id+' 需要整合和验收方法')
    for(const key of words(flow.对照)){
      const r=rows.get(key)
      assert.ok(r,id+' 未知能力 '+key)
      used.add(key)
      const [mode,build,,assets]=data.入口[r.目标]
      for(const file of [r.依据,r.记录,...r.归属,...r.调用,...r.回归,build].filter(Boolean))add(file)
      const base=mode.startsWith('labs/')?mode+'/':''
      add(base+'package.json')
      add(base+'package-lock.json')
      for(const a of words(assets))add(data.资源[a][0])
    }
    for(const [dir,names] of Object.entries(flow.补充)){
      for(const name of words(names)){
        const path=dir+'/'+name
        assert.ok(existsSync(resolve(root,path)),id+' 整合索引断链 '+path)
        add(path)
      }
    }
  }
  for(const id of rows.keys())assert.ok(used.has(id),'能力未安排去向 '+id)
  const sources=files.filter(f=>!/\.(?:gitattributes|gitignore|tgz)$/i.test(f))
  const missing=sources.filter(f=>!mapping.has(f)&&!support.includes(f))
  return {flows,rows,mapping,missing,total:sources.length,operations:checkScreens(flows),
    experience:experience(data,sources),reuse:scanReuse(sources,data.技术复核)}
}
export function select(index,queries){
  const {mapping,flows,rows}=index
  const primary=new Set(),direct=new Set(),affected=new Set(),clues=[]
  for(const query of queries){
    const key=query.replaceAll('\\','/').replace(/^\.\//,'')
    if(mapping.has(key)){
      for(const id of mapping.get(key))direct.add(id)
    }else if(Object.hasOwn(flows,key))direct.add(key)
    else if((key.length>1||/\p{Script=Han}/u.test(key))&&!key.includes('/')){
      for(const p of uiMatches(index,key))direct.add(p.area)
      for(const [id,f] of Object.entries(flows)){
        const match=terms=>JSON.stringify(terms).toLowerCase().includes(key.toLowerCase())
        if(match([f.范围,f.操作]))primary.add(id)
        const terms=[f.处理,f.验收,f.补充,...words(f.对照).map(k=>rows.get(k).能力)]
        if(primary.has(id)||words(f.对照).includes(key)||match(terms))direct.add(id)
      }
      // Existing files can contain unlisted submodes. Include textual clues
      // even when the manual index already found a different implementation.
      for(const [file,ids] of mapping){
        if(!/\.(?:[cm]?js|py|html|css)$/.test(file)||/^(?:tests\/)|\/(?:verify[_.]|test[_.])|\.test\./.test(file))continue
        const n=read(file).split('\n').findIndex(l=>key.toLowerCase()==='lod'
          ?/\blod\b|animationLOD|textureLod|[A-Za-z]LOD\b/.test(l)||l.includes('LOD')
          :l.toLowerCase().includes(key.toLowerCase()))
        if(n<0)continue
        clues.push(file+':'+(n+1))
        for(const id of ids)direct.add(id)
      }
    }
  }
  for(const [id,f] of Object.entries(flows)){
    if(direct.has(id)||words(f.前置).some(dep=>affected.has(dep)))affected.add(id)
  }
  return {direct:new Set([...primary,...direct]),affected,clues}
}
export function changedFiles(base){
  return base?git('diff','--name-only','-z','--no-renames',base,'HEAD'):
    [...new Set([...git('diff','--name-only','-z','HEAD'),...git(...untracked)])]
}
export function report(index,mode,args){
  const {flows,rows,mapping,missing,total,operations}=index
  console.log('反查',total,'个仓内文件，',operations,'个已扫描操作或模式，未归类',missing.length)
  if(missing.length)console.log(missing.join('\n'))
  const summary=mode==='impact'&&!args.length
  if(summary){
    args=changedFiles()
    for(const file of args)console.log(file,'→',mapping.has(file)?[...mapping.get(file)].join(' '):support.includes(file)?'管理或工具':'核查删除、改名或未登记文件')
  }
  const {direct,affected,clues}=select(index,args)
  if(clues.length)console.log('原文命中，须核实调用',...clues)
  if(mode==='plan'&&args.length&&!direct.size){
    console.log('没有定位到整合项。先查源码、装配、设计和 Astra，补齐归属后再评估新增。')
    process.exitCode=1
    return
  }
  if(mode==='impact')console.log('直接复核',...direct,'\n下游需评估',...[...affected].filter(k=>!direct.has(k)))
  if(mode==='impact')for(const row of index.reuse){
    if(row.files.some(file=>args.some(arg=>arg.replaceAll('\\','/').replace(/^\.\//,'')===file)))
      console.log('同接口复核',row.key,...row.lines)
  }
  const ordered=mode==='plan'&&!args.length?Object.keys(flows):[...direct]
  for(const id of summary?[]:ordered){
    const f=flows[id]
    console.log('\n'+id+' · '+f.范围+'  前置 '+(f.前置||'无'))
    console.log('处理',f.处理,'\n复核',f.验收)
    if(mode==='plan'&&!args.length)continue
    const tests=new Set()
    for(const key of words(f.对照)){
      const r=rows.get(key)
      console.log(' ',key,'→',r.目标,r.阶段.设计,r.阶段.接入,r.依据)
      console.log('   ',...r.归属,...r.调用)
      for(const test of r.回归)tests.add(test)
    }
    for(const [name,keys] of Object.entries(f.操作||{}))console.log(name,keys)
    for(const [dir,files] of Object.entries(f.补充))console.log('关联',dir,files)
    console.log('回归入口',...tests)
  }
  if(mode==='plan'&&direct.size)console.log('下游需评估',...[...affected].filter(k=>!direct.has(k)))
  console.log('仅列复用与复核范围。历史和废弃项限追溯。本次未执行所列回归。')
  if(missing.length)process.exitCode=1
}

// Offline structural checks. Source-only project discovery stays dependency-free.
import {parse} from 'acorn'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {posix,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {owners} from './project.mjs'
import {inventory,buildIndex,select,changedFiles,characterAPIs} from './integration.mjs'

const read=file=>readFileSync(file,'utf8')
const engine='@astra/engine@'
const canonical=new Map([...owners].map(([k,v])=>[k,v.startsWith('labs/')?v:'src/'+v]))
for(const [key,value] of Object.entries({
  history:'src/ai/owari.mjs',
  range:'labs/elements/atlas.js',vector:'labs/elements/atlas.js'
}))canonical.set(key,value)
for(const [module,names] of Object.entries(characterAPIs))
  for(const name of names)canonical.set(name,'@astra/engine/'+module)
const virtual={
  '@shared/field-status':'src/web/shared/field-status.mjs',
  '@shared/field-actions':'src/web/shared/field-actions.mjs',
  '@shared/character-control':'src/web/shared/character-control.mjs',
  'dojo-field':'src/web/shared/visit-field.js','dojo-meters':'src/web/shared/dojo-hud.js',
  'stance-wheel':'src/web/shared/stance-wheel.js','@owari/utterance':'src/web/shared/utterance.js',
  '@shared/character-render':'src/web/shared/character-render.mjs',
  'labs/elements/dojo-hud.js':'src/web/shared/dojo-hud.js',
  'labs/elements/stance-wheel.js':'src/web/shared/stance-wheel.js',
  ANIM_URL:'@astra/engine/animation'
}
function target(file,ref){
  const path=ref.startsWith('.')?posix.join(posix.dirname(file),ref):ref.replace(/^@(combat|ai)\/(.*)$/,'src/$1/$2.mjs')
  return Object.hasOwn(virtual,path)?virtual[path]:path
}
const isFn=n=>/^(?:Arrow)?Function/.test(n.type)
function bind(scope,node){
  if(!node)return
  if(node.type==='Identifier')scope.set(node.name,null)
  if(node.type==='AssignmentPattern')bind(scope,node.left)
  if(node.type==='RestElement')bind(scope,node.argument)
  for(const p of node.properties||[])bind(scope,p.value||p)
  for(const e of node.elements||[])bind(scope,e)
}
function member(n){
  if(!n.computed)return n.property.name
  if(n.property.type==='Literal')return n.property.value
  if(n.property.type==='TemplateLiteral'&&!n.property.expressions.length)return n.property.quasis[0].value.cooked
}
function lower(tokens,start){
  let lo=0,hi=tokens.length
  while(lo<hi){const i=(lo+hi)>>1;if(tokens[i].start<start)lo=i+1;else hi=i}
  return lo
}
// Keep field accesses, operators, alias relationships and shader templates.
// Ignore the spelling of locals, quote style, tuning constants and comments.
function signature(tokens,code){
  const names=new Map()
  return tokens.map((t,i)=>{
    const label=t.type.label
    if(label==='name'&&!['.','?.'].includes(tokens[i-1]?.type.label)){
      if(!names.has(t.value))names.set(t.value,names.size)
      return '$'+names.get(t.value)
    }
    return ['num','string'].includes(label)?label:code.slice(t.start,t.end)
  }).join(' ')
}
function scripts(file,text){
  if(file==='src/web/sim/field.js')return ['export async function theater(host){'+text]
  if(!file.includes('.html'))return [text]
  return [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m=>!/src\s*=|importmap|application\/(?:json|ld\+json)|text\/(?:plain|template)/i.test(m[1]))
    .map(m=>'\n'.repeat(text.slice(0,m.index).split('\n').length-1)+m[2])
}
export function analyze(file,text){
  const calls=[],definitions=[],exports=new Map(),imports=new Map(),errors=[],streams=[]
  for(const code of scripts(file,text)){
    const tokens=[]
    let tree
    try{tree=parse(code,{ecmaVersion:'latest',sourceType:'module',allowReturnOutsideFunction:true,onToken:tokens,locations:true})}
    catch(e){throw Error(file+' 语法检查失败 '+e.message)}
    streams.push({tokens,code})
    // Look up bindings after traversal, including declarations below the call.
    const enclosing=new Map()
    function visit(n,parent,scopes,live){
      if(!n?.type)return
      let scope=scopes.at(-1)
      if(n.type==='ImportDeclaration'){
        for(const s of n.specifiers){
          const ref={from:target(file,n.source.value),name:s.imported?.name??'*'}
          scope.set(s.local.name,ref)
          imports.set(s.local.name,ref)
        }
      }
      // Named CommonJS shorthands used by the road graph in Node and its browser module.
      if(n.type==='AssignmentExpression'&&n.operator==='='&&n.left.type==='MemberExpression'&&
        n.left.object.name==='module'&&member(n.left)==='exports'&&n.right.type==='ObjectExpression'){
        for(const prop of n.right.properties)if(prop.shorthand&&!prop.computed&&prop.value.type==='Identifier')
          exports.set(prop.value.name,file)
      }
      if(n.type==='ExportNamedDeclaration'){
        const d=n.declaration
        if(d?.id)exports.set(d.id.name,file)
        for(const v of d?.declarations||[])exports.set(v.id.name,file)
        for(const s of n.specifiers)if(s.local.name===s.exported.name)
          exports.set(s.exported.name,n.source?target(file,n.source.value):file)
      }
      if(n.type==='VariableDeclarator'||n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')bind(scope,n.id)
      if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init?.type==='Identifier'&&parent.kind==='const'){
        const ref=scopes.findLast(s=>s.has(n.init.name))?.get(n.init.name)
        if(ref)scope.set(n.id.name,ref)
        else if(!scopes.some(s=>s.has(n.init.name))&&canonical.has(n.init.name))
          scope.set(n.id.name,{from:null,name:n.init.name})
      }
      if(isFn(n)||['BlockStatement','CatchClause','ForStatement','ForOfStatement','ForInStatement'].includes(n.type)){
        scope=new Map()
        scopes=[...scopes,scope]
        for(const p of n.params||[])bind(scope,p)
        if(n.type==='CatchClause')bind(scope,n.param)
      }
      if(isFn(n)){
        bind(scope,n.id)
        const name=n.id?.name??parent.id?.name??parent.key?.name??parent.left?.property?.name??'<callback>'
        const body=tokens.slice(lower(tokens,n.body.start),lower(tokens,n.body.end))
        enclosing.set(scope,name)
        definitions.push({file,name,line:n.loc.start.line,size:body.length,key:signature(body,code),body})
      }
      if(live&&n.type==='CallExpression'){
        const c=n.callee,object=c.type==='MemberExpression'?c.object.name:null
        const local=object||c.name
        if(local==='reviewPad'&&!['docs/ui/night-raid/preview.js','docs/design/owari/game.js'].includes(file))
          errors.push(file+' 不能从游戏调用独立评审手柄')
        if(local)calls.push({local,property:object?member(c):null,scopes,line:n.loc.start.line,via:scopes.map(s=>enclosing.get(s)).filter(Boolean).at(-1)})
      }
      if(!file.startsWith(engine)&&file!=='docs/ui/review-pad.js'&&n.type==='MemberExpression'&&member(n)==='getGamepads')
        errors.push(file+':'+n.loc.start.line+' 手柄必须经 Astra createGamepadReader')
      if(n.type==='IfStatement'||n.type==='ConditionalExpression'){
        visit(n.test,n,scopes,live)
        const known=n.test.type==='Literal'
        visit(n.consequent,n,scopes,live&&(!known||!!n.test.value))
        visit(n.alternate,n,scopes,live&&(!known||!n.test.value))
        return
      }
      if(n.type==='LogicalExpression'&&n.left.type==='Literal'){
        const value=n.left.value
        visit(n.right,n,scopes,live&&(n.operator==='&&'?!!value:n.operator==='||'?!value:value==null))
        return
      }
      for(const a of Object.values(n)){
        if(Array.isArray(a)){
          let reachable=live
          for(const b of a){
            visit(b,n,scopes,reachable)
            if(['ReturnStatement','ThrowStatement','BreakStatement','ContinueStatement'].includes(b?.type))reachable=false
          }
        }else if(a?.type)visit(a,n,scopes,live)
      }
    }
    visit(tree,null,[new Map()],true)
  }
  const uses=calls.map(({local,property,scopes,line,via})=>{
    const scope=scopes.findLast(s=>s.has(local)),binding=scope?.get(local)
    if(binding)return {via,name:binding.name==='*'?property:property?null:binding.name,from:binding.from,line}
    return {via,name:property?local+'.'+property:local,from:scope?file:null,line}
  })
  return {file,uses,definitions,exports,imports,errors,streams}
}

// Detect full copies even when a common body is wrapped in extra statements.
// Index the first rare token to avoid comparing every possible window.
function embedded(files){
  const wanted=new Map(),errors=[]
  for(const {file,definitions} of files.values())for(const fn of definitions){
    if(canonical.get(fn.name)!==file||fn.size<30)continue
    const body=fn.body[0].type.label==='{'?fn.body.slice(1,-1):fn.body
    const offset=body.findIndex((t,i)=>t.type.label==='name'&&body[i-1]?.type.label==='.')
    if(offset<0)continue
    const key=body[offset].value
    if(!wanted.has(key))wanted.set(key,[])
    wanted.get(key).push({fn,offset,size:body.length,key:signature(body,files.get(file).streams[0].code)})
  }
  for(const {file,streams} of files.values())for(const {tokens,code} of streams){
    if(file.startsWith(engine))continue
    for(let i=1;i<tokens.length;i++){
      if(tokens[i-1].type.label!=='.'||!wanted.has(tokens[i].value))continue
      for(const {fn,offset,size,key} of wanted.get(tokens[i].value)){
        const start=i-offset
        if(start<0||start+size>tokens.length||fn.file===file&&fn.body.includes(tokens[i]))continue
        if(signature(tokens.slice(start,start+size),code)===key)
          errors.push(file+':'+tokens[start].loc.start.line+' 内嵌公共逻辑，请复用 '+fn.file+' '+fn.name)
      }
    }
  }
  return errors
}
export function clones(files,python=[]){
  const groups=new Map(),errors=embedded(files)
  for(const fn of [...files.values()].flatMap(f=>f.definitions).concat(python)){
    if(fn.size<30)continue
    if(!groups.has(fn.key))groups.set(fn.key,[])
    groups.get(fn.key).push(fn)
  }
  for(const group of groups.values())if(group.length>1&&group.some(f=>!f.file.startsWith(engine)))
    errors.push('重复函数，先复用或提取公共实现 '+group.map(f=>f.file+':'+f.line+' '+f.name).join(' ↔ '))
  return errors
}

// A concatenated script can receive a binding from another fragment or
// from an import emitted by a builder. Never accept arbitrary free names.
function injected(file,name,owner,files,source){
  if(file==='src/web/career/map.js'&&name==='utterance')return source('tools/visit_preview.py').includes("js += '\\n'+(feature.parent/'shared/utterance.js')")
  const dir=posix.dirname(file)
  const supplied=other=>{
    const ref=files.get(other)?.imports.get(name)
    return ref?.name===name&&ref.from===owner
  }
  if(file==='src/web/kiyosu/play.js')return supplied('src/web/kiyosu/street.js')&&
    source('tools/kiyosu_preview.py').includes("'street.js','collision.js','trees.js',*town,'play.js'")
  if(file==='labs/elements/ninja.js'||file==='labs/elements/scene.js'){
    const build=source('labs/elements/build.mjs')
    return supplied('labs/emberfall/cast.js')&&build.includes("source('../emberfall/cast.js')")&&
      build.includes("source('"+posix.basename(file)+"')")&&build.includes(",cast,")&&build.includes(",scene,source('ninja.js')")
  }
  if(!['labs/front','labs/emberfall'].includes(dir))return false
  const build=source(dir+'/build.py').replace(/^\s*#.*$/gm,'')
  const parts=build.match(/^files='([^']+)'/m)?.[1].split(' ')||[]
  if(!parts.includes(posix.basename(file,'.js')))return false
  if(['characterBatch','bakeInfantry','infantryLoadouts','characterWardrobe'].includes(name)||owner==='@astra/engine/animation'){
    const actors=dir+(dir==='labs/front'?'/actors.js':'/cast.js')
    return parts.includes(posix.basename(actors,'.js'))&&supplied(actors)
  }
  if(owner==='@astra/engine/input')return build.match(/'input':'([^']+)'/)?.[1].split(',').includes(name)&&build.includes('url(engine(name))')
  if(dir==='labs/front'&&owner==='src/combat/exchange.mjs')
    return /\('exchange','[^']+'\)/.exec(build)?.[0].split("'")[3].split(',').includes(name)&&build.includes("Path('../../src/combat')/(module+'.mjs')")
  for(const line of build.split('\n').filter(l=>l.startsWith('js="import ')))for(const m of line.matchAll(/import \{([^}]+)\} from '([^']*(?:'\.\.\/\.\.\/[^']+')?)/g)){
    if(!m[1].split(',').includes(name))continue
    if(m[2].startsWith('@ai/'))return target(file,m[2])===owner
    if(m[2].includes('../../'+owner+"'"))return true
  }
  return false
}
export function verifyCalls(files,contracts,source=read){
  const errors=[],edges=[]
  for(const [file,names] of Object.entries(contracts)){
    const consumer=files.get(file)
    if(!consumer){errors.push('缺少调用方 '+file);continue}
    for(const key of names.split(/\s+/)){
      const [name,caller]=key.split('@')
      const owner=canonical.get(name)
      const edge=consumer.uses.find(use=>{
        if(use.name!==name||(caller&&caller!==use.via))return false
        if(name.includes('.'))return true
        if(!owner)return false
        if(use.from===null)return injected(file,name,owner,files,source)
        return use.from===owner||files.get(use.from)?.exports.get(name)===owner
      })
      if(edge&&owner&&owner!==file&&edge.from!==null&&!owner.startsWith('@')&&!files.get(owner)?.exports.has(name)&&name!=='utterance')
        errors.push(owner+' 没有导出 '+name)
      else if(!edge)errors.push(file+' 缺少有效调用 '+key+' → '+(owner||'核对对象调用'))
      else if(owner&&!owner.startsWith('@')&&owner!==file&&!files.get(owner)?.definitions.some(fn=>fn.name===name))
        errors.push(owner+' 缺少公共实现 '+name)
      else edges.push({file,name,owner,line:edge.line,via:edge.via})
    }
  }
  for(const [file,unit] of files){
    if(!/^(src|labs)\//.test(file))continue
    for(const {name,from,line} of unit.uses){
      if(!from||from===file||!canonical.has(name)||['range','vector','history'].includes(name))continue
      if(!edges.some(e=>e.file===file&&e.name===name))
        errors.push(file+':'+line+' 未登记或绕开公共调用 '+name+' → '+canonical.get(name))
    }
  }
  return {errors,edges}
}
export function pythonScan(paths,archives=[]){
  return JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',
    ['-I','-B','-X','utf8','tools/reuse-python.py'],{input:JSON.stringify({paths,archives}),encoding:'utf8',maxBuffer:8*1024*1024}))
}
export function audit(){
  const data=JSON.parse(read('docs/registry.json')),paths=inventory(),index=buildIndex(data,paths)
  const js=paths.filter(f=>/\.(?:[cm]?js|html(?:\.in)?)$/.test(f)&&!/^tests\/|\/vendor\/|\.test\.|\/(?:test|checks)\./.test(f))
  const py=paths.filter(f=>f.endsWith('.py')&&!f.startsWith('tests/'))
  for(const file of index.mapping.keys())if(/\.(?:[cm]?js|html|py|css)$/.test(file)&&!paths.includes(file))
    throw Error('登记源码不在交接清单，检查忽略规则 '+file)
  const archives=paths.filter(f=>/^(?:labs\/[^/]+\/)?package-lock\.json$/.test(f)).map(file=>{
    const pin=JSON.parse(read(file)).packages['node_modules/@astra/engine']
    return posix.join(posix.dirname(file),pin.resolved.slice('file:'.length))
  })
  const {modules,functions:python}=pythonScan(py,archives)
  const files=new Map(js.map(f=>[f,analyze(f,read(f))]))
  for(const [file,code] of Object.entries(modules))files.set(file,analyze(file,code))
  const {edges,errors}=verifyCalls(files,data.公共调用)

  errors.push(...index.missing.map(f=>'文件未归类 '+f),...[...files.values()].flatMap(f=>f.errors),...clones(files,python))
  console.log('公共调用',edges.length,'条，JS / HTML',js.length,'份，锁定 Astra 模块',Object.keys(modules).length,'份，Python',py.length,'份，未归类',index.missing.length)
  if(errors.length)throw Error('\n'+errors.join('\n'))
  return {files,index,edges}
}
// Review evidence belongs in the change description. Do not grow a parallel ledger.
export function review(index,edges,paths,body){
  const changed=new Set(paths.map(p=>p.replaceAll('\\','/').replace(/^\.\//,'')))
  const {mapping,flows,rows}=index
  const affected=new Map()
  for(const file of changed){
    if(!/^(?:src|labs|tools|docs\/ui|docs\/design)\/.*\.(?:[cm]?js|py|html(?:\.in)?|css)$/.test(file))continue
    for(const id of mapping.get(file)||[]){
      if(!affected.has(id))affected.set(id,new Set())
      affected.get(id).add(file)
    }
  }
  const lines=[],errors=[]
  for(const edge of edges)if(changed.has(edge.owner)||changed.has(edge.file))
    lines.push((edge.owner||'对象')+' '+edge.name+' → '+edge.file+':'+edge.line+(edge.via?' '+edge.via:''))
  const checks=new Set()
  for(const file of changed){
    const info=index.experience.usage.get(file)
    if(info)checks.add(info.label+' 参照 '+info.ids.join(' ')+' · '+info.policy)
  }
  if(checks.size)lines.push('查 npm run project -- ui 编号 / npm run project -- 3c',...checks)
  for(const [id,targets] of affected){
    const flow=flows[id],all=flow.对照.split(/\s+/).map(k=>rows.get(k))
    const direct=all.filter(r=>[...r.归属,...r.调用].some(f=>targets.has(f)))
    const records=direct.length?direct:all
    const tests=new Set(records.flatMap(r=>r.回归))
    const sources=new Set(records.flatMap(r=>[...r.归属,...r.调用]))
    for(const e of edges)if(targets.has(e.file)&&e.owner)sources.add(e.owner)
    lines.push(id+' · '+flow.范围+' · '+[...targets].join(' '),'可对照 '+[...sources].join(' '),
      '验收 '+flow.验收,'回归 '+[...tests].join(' '))
    if(body===undefined)continue
    const found=body.split(/\r?\n/).some(line=>{
      const [tag,area,origin,target,test,result]=line.split('|').map(s=>s.trim())
      return tag==='复用核对'&&area===id&&sources.has(origin)&&targets.has(target)&&tests.has(test)&&
        result?.length>=8&&!/^(?:待填|TODO|示例|占位)/i.test(result)
    })
    if(!found)errors.push('缺少有效复用核对 '+id)
  }
  if(affected.size)lines.push('每组记录一行，来源和目标可为同一文件的原地修改。\n复用核对 | 组名 | 原实现路径 | 改动路径 | 回归路径 | 沿用行为、验证结果与未验差异')
  return {lines,errors}
}
function main([mode,...args]){
  const {index,edges}=audit()
  if(!mode)return
  let paths=args,body
  if(mode==='--pr'){
    const pr=JSON.parse(read(process.env.GITHUB_EVENT_PATH)).pull_request
    if(!/^[\da-f]{40}$/.test(pr?.base?.sha))throw Error('需要 PR 基线')
    paths=changedFiles(pr.base.sha)
    body=pr.body??''
  }else if(mode==='--review'){
    if(!paths.length)paths=changedFiles()
    else for(const query of args){
      if(index.mapping.has(query.replaceAll('\\','/')))continue
      const {direct}=select(index,[query])
      if(!direct.size)throw Error('未定位到 '+query+'，先查原型、构建与 Astra')
      paths=paths.concat([...direct].flatMap(id=>index.flows[id].对照.split(/\s+/).flatMap(k=>index.rows.get(k).归属)))
    }
  }else throw Error('用法 node tools/reuse.mjs [--review 路径或关键词 | --pr]')
  const result=review(index,edges,paths,body)
  for(const line of result.lines)console.log(line)
  if(result.errors.length)throw Error(result.errors.join('\n'))
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2))

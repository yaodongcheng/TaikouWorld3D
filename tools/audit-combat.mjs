// Read-only review. Inspect local products, but never execute embedded scripts.
// Replays use the matching source files and ONLY animations in the Owari product.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {register} from 'node:module'
import {gunzipSync} from 'node:zlib'
import {applyDamage} from '../src/combat/exchange.mjs'
import {deploy,stepFront} from '../src/web/sim/personal.mjs'

const root=new URL('../',import.meta.url)
const read=file=>readFileSync(new URL(file,root))
const normalize=s=>s.replaceAll('\r\n','\n')
function section(bytes,tag){
  const start=bytes.indexOf(tag),end=bytes.indexOf('</script>',start)
  if(start<0||end<0)throw Error('未找到 '+tag)
  return JSON.parse(bytes.toString('utf8',bytes.indexOf('>',start)+1,end))
}
function checkPolicies(map,names,file){
  for(const name of names){
    const path='src/ai/'+name+'.mjs'
    const source=normalize(read(path).toString())
      .replace("from './tactics.mjs'","from '@ai/tactics'")
      .replace(/from '\.\.\/combat\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
    const data=map['@ai/'+name]?.split('base64,')[1]
    if(!data||normalize(Buffer.from(data,'base64').toString())!==source)
      throw Error(file+' 缺少或未更新 '+path)
  }
  console.log('公共 AI',...names)
}
function inspect(file,field=false){
  const bytes=read(file)
  const fingerprint=createHash('sha256').update(bytes).digest('hex')
  console.log(file,fingerprint)
  const map=section(bytes,'<script type="importmap"').imports
  checkPolicies(map,field?['tactics','encounter','owari']:['tactics','training'],file)
  if(!field){
    const arena=Buffer.from(map['./arena.js'].split('base64,')[1],'base64').toString()
    if(!arena.includes("from '@ai/training'")||!arena.includes('coordinateAttackers(')||!arena.includes('partner('))
      throw Error('道馆或十人战策略未接入')
  }
  const view=key=>normalize(Buffer.from(map[key].split('base64,')[1],'base64').toString('utf8'))
  if(view('@astra/engine/assembly')!==normalize(read('node_modules/@astra/engine/src/assembly.js').toString()))
    throw Error(file+' 角色装配运行时不一致')
  if(view('@astra/engine/animation')!==normalize(read('node_modules/@astra/engine/src/animation.js').toString()))
    throw Error(file+' 未嵌入主工程锁定的动画模块')
  const shared=name=>normalize(read('src/web/shared/'+name+'.js').toString('utf8'))
  if(view('@shared/character-render')!==normalize(read('src/web/shared/character-render.mjs').toString('utf8')))
    throw Error(file+' 角色绘制模块过期')
  if(!field){
    const spells=view('./spells.js')
    if(map['lab/atlas']!==map['./atlas.js']||!spells.includes("from 'lab/atlas'")||
       view('lab/atlas')!==normalize(read('labs/elements/atlas.js').toString()))
      throw Error('内嵌特效找不到共用图集校验')
  }
  if(field&&view('dojo-field').includes('reviewPad('))throw Error('历史评审页轮询进入主游戏')
  const controller=normalize(read('src/web/shared/character-control.mjs').toString('utf8'))
  if(view('@shared/character-control')!==controller)throw Error(file+' 相机与菜单控制过期')
  const wheel=view(field?'stance-wheel':'./stance-wheel.js')
  const meters=view(field?'dojo-meters':'./dojo-hud.js')
  if(wheel!==shared('stance-wheel')||meters!==shared('dojo-hud'))throw Error(file+' 架势盘或表盘过期')
  if(field){
    const adapter=view('dojo-field')
    let cursor=0
    for(const part of shared('visit-field').split(/null \/\* RAID_STYLE \*\/|\/\* RAID_COMPONENTS \*\//)){
      const at=adapter.indexOf(part,cursor)
      if(at<0)throw Error('现场控件和源码不符')
      cursor=at+part.length
    }
    if(view('@owari/utterance')!=='export '+shared('utterance'))throw Error('尾张对白过期')
    if(process.argv.includes('--career')){
      const street=read('dist/career-street.html'),tag="atob('H4sI"
      const at=street.indexOf(tag)
      if(at<0)throw Error('清洲现场包不完整')
      const start=at+6,end=street.indexOf("'",start)
      const [ui]=JSON.parse(gunzipSync(Buffer.from(street.toString('ascii',start,end),'base64')))
      if(normalize(ui['@shared/character-control'])!==controller||!ui.street.includes('placeCharacterCamera(camera,view)'))
        throw Error('清洲镜头未接入')
      const careerImports=section(read('dist/career.html'),'<script type="importmap"').imports
      if(normalize(Buffer.from(careerImports['@shared/character-control'].split('base64,')[1],'base64').toString())!==controller)
        throw Error('清洲菜单控制过期')
      if(normalize(ui['dojo-field'])!==adapter||normalize(ui['stance-wheel'])!==wheel||
        !read('dist/career.html').includes(shared('utterance')))throw Error('清洲与尾张现场控件或对白不一致')
      console.log('清洲和尾张现场控件、架势盘与对白一致，道馆与尾张表盘和架势盘一致')
    }
  }
  console.log('模块',Object.keys(map).filter(id=>/^@combat\/|audio|sound|dojo-fx|tactics/.test(id)).join(' '))
  const modules=new Map()
  for(const [id,url] of Object.entries(map)){
    if(!id.startsWith('@combat/')&&!['@owari/personal','@owari/world','@owari/battle','@owari/interaction','@owari/actors'].includes(id))continue
    const name=id.split('/')[1],common=id.startsWith('@combat/')
    const path=(common?'src/combat/':'src/web/sim/')+name+'.mjs'
    let source=read(path).toString('utf8')
      .replace("from '../ai/encounter.mjs'","from '@ai/encounter'")
      .replace("from '../../ai/owari.mjs'","from '@ai/owari'")
    if(common)source=source.replace(/from '\.\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
    if(['personal','world','battle'].includes(name))source=source.replace(/from '\.\.\/\.\.\/combat\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
      .replace(/from '\.\/(\w+)\.mjs'/g,"from '@owari/$1'")
    const actual=Buffer.from(url.split('base64,')[1],'base64').toString('utf8')
    if(normalize(source)!==normalize(actual))throw Error(file+' 与 '+path+' 不一致，停止核对')
    modules.set(id,actual)
  }
  if(field){
    for(const id of ['@owari/personal','@owari/world','@owari/battle','@owari/actors','@owari/interaction','@combat/pose','@combat/character-motion','@combat/character-pose','@combat/character-audio','@combat/melee',
      '@combat/duel','@combat/armory','@combat/locomotion','@combat/exchange','@combat/kama',
      '@combat/spatial','@combat/sound','@combat/weapon-mesh',
      '@combat/effects','@combat/blade','@combat/swordplay'])
      if(!modules.has(id))throw Error('需重新检查入口 '+id)
  }
  if(!modules.has('@combat/sound')||!map['@astra/engine/audio'])throw Error(file+' 缺少音频模块')
  if(!field)return {modules}
  const {field:pack,combatAudio:{tracks,cues}}=section(bytes,'id="owari-materials"')
  for(const key of ['guard','brace','cut','pierce','fall','deflect','hurt','roll','break',
    ...Object.values(tracks).flat().map(([,cue])=>cue)]){
    if(!cues[key]?.length||cues[key].some(s=>!s.length))throw Error('缺少战斗音效 '+key)
  }
  console.log('本机声音轨道和采样组',Object.keys(tracks).length,Object.keys(cues).length)
  return {modules,pack,fingerprint}
}
if(process.argv.includes('--labs')){
  for(const [lab,files,modules] of [
    ['front',['army','combat','pad','rules','actors'],['exchange','weapon-mesh','spatial','blade']],
    ['emberfall',['company','cast','footsteps','winch','fires'],['exchange','weapon-mesh']]
  ]){
    const file='labs/'+lab+'/candidate/index.html',html=read(file)
    const bindings=section(html,'<script type="importmap"').imports
    const assembly=read('labs/'+lab+'/node_modules/@astra/engine/src/assembly.js')
    if(!bindings['@astra/engine/assembly']?.endsWith(assembly.toString('base64'))||
       !assembly.equals(read('node_modules/@astra/engine/src/assembly.js')))
      throw Error(file+' 角色装配运行时不一致')
    if(!bindings['@astra/engine/animation']?.endsWith(read('labs/'+lab+'/node_modules/@astra/engine/src/animation.js').toString('base64')))
      throw Error(file+' 动画运行时不一致')
    if(!read('labs/'+lab+'/node_modules/@astra/engine/src/animation.js').equals(read('node_modules/@astra/engine/src/animation.js')))
      throw Error(file+' 实验场与主工程的动画模块不同')
    const shared=bindings['@shared/character-render']
    if(!shared?.endsWith(read('src/web/shared/character-render.mjs').toString('base64'))||!html.includes("from '@shared/character-render'"))
      throw Error(file+' 角色绘制模块过期')
    if(lab==='front'){
      const map=section(html,'<script type="importmap"').imports
      checkPolicies(map,['tactics','elite','army'],file)
      if(!html.includes("from '@ai/elite'")||!html.includes("from '@ai/army'")||
         !map['@combat/spatial']?.endsWith(read('src/combat/spatial.mjs').toString('base64')))
        throw Error('阵前策略或选敌模块未装配')
    }else if(!html.includes("from 'data:text/javascript;base64,"+read('src/ai/assault.mjs').toString('base64')+"'"))
      throw Error('烬关补位或齐射策略未更新')
    for(const module of modules){
      const link="from 'data:text/javascript;base64,"+read('src/combat/'+module+'.mjs').toString('base64')+"'"
      if(!html.includes(link))throw Error(file+' 未导入当前 '+module)
    }
    for(const js of files){
      const code=normalize(read('labs/'+lab+'/'+js+'.js').toString('utf8')).trim()
      for(const part of code.split(/ANIM_URL|ASSETS_JSON/)){
        if(!html.includes(part)&&!html.includes(part.replaceAll('\n','\r\n')))throw Error(file+' 入口过期 '+js)
      }
    }
    console.log(file,createHash('sha256').update(html).digest('hex'),...modules)
  }
}
const dojo=inspect('labs/elements/candidate/index.html')
const {pack,modules,fingerprint}=inspect('dist/太阁世界.html',true)
console.log('同源模块',Array.from(modules.keys()).filter(k=>dojo.modules.has(k)).join(' '))
console.log('尾张动作数',Object.keys(pack.clips).length)
register('./combat-loader.mjs',{parentURL:import.meta.url,data:{lab:false}})
const {fieldCombat}=await import('../src/combat/pose.mjs')
for(const clip of Object.values(pack.clips)){
  const bytes=Buffer.from(clip.data,'base64')
  clip.data=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
}
const combat=fieldCombat(pack.clips,pack.parents)
function fresh(){
  const front={oda:['a','b'],ima:['c','d','e']}
  const w={control:'oda',now:0,people:Object.fromEntries(['oda','a','b','c','d','e'].map(id=>[id,{}])),
    units:{oda:{id:'oda',side:'oda',battle:'cross',roll:['oda','a','b']},ima:{id:'ima',side:'ima'}},
    battles:{cross:{id:'cross',units:['oda','ima'],front,next:480}}}
  const f=deploy(w)
  combat.reset(f.actors,false)
  return f
}
function run(label,input,steps=3300){
  const f=fresh(),npcs=f.actors.slice(1),enemies=npcs.filter(a=>a.side<0)
  const blocks=[]
  combat.trace={record(tick,kind,data){
    if(kind==='exchange'&&['block','deflect','break'].includes(data.result))blocks.push(data.target)
  }}
  let i=0,guards=0,rolls=0,swings=0,broken=0,old=new Set()
  const cuts=new Set()
  let maxRead=0
  try{
    for(;i<steps&&!f.outcome;i++){
      stepFront(f,input(i),combat)
      if(f.actors[0].cut)cuts.add(f.actors[0].cut.id)
      for(const a of enemies){
        maxRead=Math.max(maxRead,a.defense?.reads??0)
        if(a.block)guards++
        if(a.roll)rolls++
        if(a.swing&&!old.has(a))swings++
        if(a.broken&&a.hp)broken++
      }
      old=new Set(enemies.filter(a=>a.swing))
    }
  }catch(e){
    console.log(label,'第'+(i+1)+'步异常',e.message,e.stack.split('\n')[1])
    return false
  }
  console.log(label,JSON.stringify({ticks:i,result:f.outcome,playerHP:f.actors[0].hp,playerCuts:[...cuts],
    playerHits:f.hits,guardsTotal:f.parries,enemyAttacks:swings,enemyGuardTicks:guards,
    maxRead,defenders:blocks,enemyRollTicks:rolls,enemyBrokenTicks:broken,enemyHP:enemies.map(a=>a.hp)}))
  if(label==='上段轻击'&&(!guards||!blocks.some(id=>enemies.some(a=>a.id===id))))
    throw Error('默认六人开局失去敌方主动格挡，玩家防守不能代替敌方防守')
  return true
}
console.log('固定开局，模拟输入，不含浏览器、设备、听感或玩家验收')
let ok=true
for(const [name,input,ticks] of [
  ['站立',()=>({})],['持防',()=>({guard:true})],['前移持防',()=>({guard:true,y:1}),30],
  ['持续轻击',()=>({attack:true})],['持续重击',()=>({heavy:true})],
  ['上段轻击',()=>({stance:3000,attack:true})],['下段轻击',()=>({stance:4000,attack:true})],
  ['持续居合',()=>({skill:true})],['先防后攻',i=>i<300?{guard:true}:{attack:true}]
])if(!run(name,input,ticks))ok=false
const failures=[]
for(const stance of [2000,3000,4000]){
  for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){
    const f=fresh()
    try{
      for(let i=0;i<30;i++)stepFront(f,{stance,x,y,guard:true},combat)
      for(let i=0;i<15;i++)stepFront(f,{stance,x:-y,y:x,guard:true},combat)
      for(let i=0;i<20;i++)stepFront(f,{stance,attack:true},combat)
      if(!f.actors[0].cut||f.actors[0].block)throw Error('松防未能出刀')
    }catch(e){
      failures.push([stance,x,y,e.message])
    }
  }
}
console.log('三段四向移动格挡发生异常的组合',failures.length,'/ 12')
if(failures.length)console.log(failures)
// Isolate observation from the short battle. Hold the opponent's attack
// cooldown and raise HP only in this fixture. Geometry and input stay live.
{
  const f=fresh(),[player,,,enemy]=f.actors
  f.actors=[player,enemy]
  Object.assign(player,{x:0,y:0})
  Object.assign(enemy,{x:0,y:1.55,hp:80,max:80,wait:30})
  combat.reset(f.actors,false)
  let held=0
  for(let i=0;i<420;i++){
    stepFront(f,{attack:true,stance:4000},combat)
    if(enemy.block)held++
  }
  console.log('受控双人样本，下段轻击，敌方延迟出刀、增加生命，非默认开局',JSON.stringify({held,parries:f.parries,hits:f.hits,reads:enemy.defense?.reads}))
  if(!held||!f.parries||!f.hits)throw Error('受控样本未同时发生命中和敌兵主动格挡')
}
// Controlled observers. A rear sample fixes the observer's heading at decision time.
for(const ally of [false,true])for(const reason of ['front','rear','empty','wall']){
 const f=fresh(),[p,a,,b]=f.actors
 const observer=ally?a:b,source=ally?b:p
 f.actors=ally?[p,a,b]:[p,b]
 p.x=4;p.y=-4
 source.x=observer.x=0
 source.y=ally?1.55:0;observer.y=ally?0:1.55
 b.pressLeader=false;observer.wait=10
 if(reason==='empty'){observer.stamina=0;observer.rest=500}
 const field=fieldCombat(pack.clips,pack.parents,()=>reason!=='wall')
 const events=[]
 field.trace={record(t,k,d){if(d.target===observer.id)events.push([t,d.result])}}
 field.reset(f.actors,false)
 let held=0
 for(let i=0;i<(ally?330:60)&&observer.hp;i++){
   if(reason==='rear')observer.dir=ally?Math.PI:0
   stepFront(f,ally?{}:{stance:3000,attack:true},field)
   if(observer.block)held++
 }
 const block=events.some(([,r])=>r==='block')
 if(reason==='front'?(!held||!block):held||block||reason==='wall'&&events.length)
   throw Error('主动防御或视线回归 '+observer.id+' '+reason)
 console.log(ally?'ally':'enemy',reason,held,JSON.stringify(events))
}
// The package must play each selected pose. One press in hit stop survives
// recovery. A held auto attack must leave no extra command on release.
for(const [style,ids,hp] of [
  ['single',[2100],78],['tap',[2100,2110],78],['held',[2100,2110],78],
  ['roll',[2100,1091],78],['heavy',[2300],77],['full',[2300],76],
  ['execution',[3300],76],['late',[3300,2100],80],['miss',[2100],80]
]){
 const f=fresh(),[p,,,enemy]=f.actors
 f.actors=[p,enemy]
 Object.assign(p,{x:0,y:0})
 Object.assign(enemy,{x:0,y:style==='miss'?5:1.55,hp:80,max:80,wait:30})
 if(['execution','late','miss'].includes(style))enemy.broken=style==='late'?.1:1.15
 combat.reset(f.actors,false)
 let ordered=false,events=[]
 combat.trace={record(t,kind,d){events.push([t,d.result,d.damage])}}
 const cuts=[]
 let last
 for(let i=0;i<116;i++){
   let next=!ordered&&!!f.stop
   if(next)ordered=true
   let heavy=['heavy','full'].includes(style)
   stepFront(f,{attack:!heavy&&(i===0||i===70&&style==='late'||style==='tap'&&next||style==='held'&&i<40),tap:next&&style==='tap',roll:next&&style==='roll',heavy:heavy&&i===0,charge:style==='full'&&i<36},combat)
   let id=p.roll?p.rollClip:p.cut?.id
   if(id&&last!==id)cuts.push([id,i,Math.round(p.stamina*100)/100,combat.read(0,1).action])
   last=id
 }
 console.log(style,JSON.stringify(cuts),JSON.stringify(events),enemy.hp)
 if(cuts.length!==ids.length||cuts.some(([id,,energy,pose],i)=>id!==ids[i]||pose!==String(id)||
   energy!==(['heavy','full'].includes(style)?72:i===0?82:style==='late'?70.44:64))||enemy.hp!==hp)
   throw Error('包内出招、精力或扣血回归 '+style)
}
delete combat.trace
// Isolate actual pose contacts from movement and steering. Feed a fixed
// cut clock, a line-of-sight predicate and a real nonlethal reaction.
for(const mode of ['front','reverse','wall','ally','dual','double']){
 const f=fresh(),[p,a,,b,c]=f.actors
 f.actors=mode==='reverse'?[p,c,b]:mode==='dual'||mode==='double'?[p,b]:[p,b,c]
 if(mode==='ally')f.actors=[p,a,b]
 for(const x of f.actors){x.x=x.y=0;x.wait=10}
 a.y=1.45;b.y=1.55;c.y=1.85
 const field=fieldCombat(pack.clips,pack.parents,()=>mode!=='wall')
 const events=[]
 field.reset(f.actors,false)
 for(let i=1;i<=36;i++){
    p.cut={id:2100,frame:i,damage:2}
    if(mode==='dual'||mode==='double')b.cut={id:2100,frame:i+(mode==='double'?-1:0),damage:2}
    field.contacts(f.actors,(a,b,act,h)=>{
      events.push([i,a.id,b.id,h.t])
      if(mode==='dual'||mode==='double'){a.cut=b.cut=null;applyDamage(b,act.damage);return {result:'hit'}}
    })
    if(events.length&&(mode==='dual'||mode==='double'))break
 }
 const [first]=events
 if(mode==='wall'?events.length:events.length!==1||
   (mode==='dual'?first[1]!=='c'||first[2]!=='oda':first[1]!=='oda'||first[2]!=='c'))
   throw Error('多人扫掠次序异常 '+mode)
 console.log(mode,JSON.stringify(events))
}
const ledger=read('docs/COMBAT-AUDIT.md').toString('utf8')
const rows=ledger.split(/\r?\n/).filter(line=>/^\| C\d+ \|/.test(line))
  .map(line=>line.split('|').slice(1,4).map(s=>s.trim()))
if(!rows.length||new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('审计清单缺失或编号重复')
const pending=rows.filter(([,state])=>state!=='已核')
for(const [id,status] of rows){
  if(status!=='已核'||['C19','C20','C21'].includes(id))continue
  const proof=ledger.split(/\r?\n/).find(line=>line.startsWith('- 复核 '+id+' '))
  if(!proof?.includes(fingerprint)){
    console.log(id,'已核凭证与目标包不符，需重验')
    ok=false
  }
}
console.log('尚未关闭',pending.length,'/',rows.length,pending.map(r=>r[0]).join(' '))
console.log('回放只提供证据。未关闭项或运行异常均阻止完整接入声明。')
if(!ok||failures.length||pending.length)process.exitCode=2

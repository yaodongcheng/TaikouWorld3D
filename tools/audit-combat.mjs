// Read-only review. Inspect local products, but never execute embedded scripts.
// Replays use the matching source files and ONLY animations in the Owari product.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {register} from 'node:module'
import {deploy,stepFront} from '../src/web/sim/personal.mjs'

const root=new URL('../',import.meta.url)
const read=file=>readFileSync(new URL(file,root))
const normalize=s=>s.replaceAll('\r\n','\n')
function section(bytes,tag){
  const start=bytes.indexOf(tag),end=bytes.indexOf('</script>',start)
  if(start<0||end<0)throw Error('未找到 '+tag)
  return JSON.parse(bytes.toString('utf8',bytes.indexOf('>',start)+1,end))
}
function inspect(file,field=false){
  const bytes=read(file)
  console.log(file,createHash('sha256').update(bytes).digest('hex'))
  const map=section(bytes,'<script type="importmap"').imports
  console.log('模块',Object.keys(map).filter(id=>/^@combat\/|audio|sound|dojo-fx|tactics/.test(id)).join(' '))
  const modules=new Map()
  for(const [id,url] of Object.entries(map)){
    if(!id.startsWith('@combat/')&&!['@owari/personal','@owari/interaction','@owari/actors'].includes(id))continue
    const name=id.split('/')[1],common=id.startsWith('@combat/')
    const path=(common?'src/combat/':'src/web/sim/')+name+'.mjs'
    let source=read(path).toString('utf8')
    if(common)source=source.replace(/from '\.\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
    if(name==='personal')source=source.replace(/from '\.\.\/\.\.\/combat\/([\w-]+)\.mjs'/g,"from '@combat/$1'")
    const actual=Buffer.from(url.split('base64,')[1],'base64').toString('utf8')
    if(normalize(source)!==normalize(actual))throw Error(file+' 与 '+path+' 不一致，停止核对')
    modules.set(id,actual)
  }
  if(field){
    for(const id of ['@owari/personal','@owari/actors','@owari/interaction','@combat/pose','@combat/melee',
      '@combat/duel','@combat/armory','@combat/locomotion','@combat/exchange','@combat/kama'])
      if(!modules.has(id))throw Error('需重新检查入口 '+id)
  }
  return {modules,pack:field?section(bytes,'id="owari-materials"').field:null}
}
const dojo=inspect('labs/elements/candidate/index.html')
const {pack,modules}=inspect('dist/太阁世界.html',true)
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
  let i=0,guards=0,rolls=0,swings=0,broken=0,old=new Set()
  const cuts=new Set()
  try{
    for(;i<steps&&!f.outcome;i++){
      stepFront(f,input(i),combat)
      if(f.actors[0].cut)cuts.add(f.actors[0].cut.id)
      for(const a of enemies){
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
    enemyRollTicks:rolls,enemyBrokenTicks:broken,enemyHP:enemies.map(a=>a.hp)}))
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
    }catch(e){
      failures.push([stance,x,y,e.message])
    }
  }
}
console.log('三段四向移动格挡发生异常的组合',failures.length,'/ 12')
if(failures.length)console.log(failures)
const ledger=read('docs/COMBAT-AUDIT.md').toString('utf8')
const rows=ledger.split(/\r?\n/).filter(line=>/^\| C\d+ \|/.test(line))
  .map(line=>line.split('|').slice(1,4).map(s=>s.trim()))
if(!rows.length||new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('审计清单缺失或编号重复')
const pending=rows.filter(([,state])=>state!=='已核')
console.log('尚未关闭',pending.length,'/',rows.length,pending.map(r=>r[0]).join(' '))
console.log('回放只提供证据。未关闭项或运行异常均阻止完整接入声明。')
if(!ok||failures.length||pending.length)process.exitCode=2

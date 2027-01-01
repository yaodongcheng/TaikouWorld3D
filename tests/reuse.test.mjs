import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {analyze,clones,verifyCalls,pythonScan,review} from '../tools/reuse.mjs'
import {buildIndex,experience,uiMatches,checkScreens} from '../tools/integration.mjs'
import {menuButton,placeCharacterCamera} from '../src/web/shared/character-control.mjs'
import {bindInfantry,bakeInfantry} from '../src/web/shared/character-render.mjs'
import {decodeSheet,makeAtlas,poseTexture} from '../src/web/shared/character-render.mjs'
const read=file=>readFileSync(file,'utf8')
const data=JSON.parse(read('docs/registry.json'))
const parse=rows=>new Map(Object.entries(rows).map(([file,code])=>[file,analyze(file,code)]))
const owner='src/combat/exchange.mjs', desk='src/web/sim/desk.mjs'
const damage=read(owner).match(/export function applyDamage\([\s\S]+?\n}/)[0]

test('清洲界面可按文件及内容反查，新入口、掉页和失效参照会失败',()=>{
  const index={experience:experience(data,[])}
  assert.equal(index.experience.pages[21].title,'场景常驻战斗 HUD')
  assert.ok(uiMatches(index,'交易').some(p=>p.number===23))
  assert.ok(uiMatches(index,'src/web/sim/interaction.mjs').some(p=>p.number===22))
  for(const [name,code] of [['shop.js',"document.createElement('dialog')"],['map.css','body{}'],
    ['follow.js','new T.PerspectiveCamera(45)'],['input.js',"window.addEventListener('keydown',move)"],
    ['walk.js','new T.AnimationMixer(hero)']]){
    const path='src/web/future/'+name
    assert.throws(()=>experience(data,[path],f=>f===path?code:read(f)),/未说明复用参照/)
  }
  assert.throws(()=>checkScreens(data.整合,f=>read(f)+(f==='src/web/journey/map.js'?"\nif(id==='new_shop'){}":'')),/未归类操作 new_shop/)
  const stale=structuredClone(data)
  stale.界面范例[21][2]='src/web/shared/visit-field.js#missingImplementation'
  assert.throws(()=>experience(stale,[]),/界面参照失效/)
})
test('镜头转换保留朝向和震动，菜单按键保留优先级与断开语义',()=>{
  const calls=[]
  placeCharacterCamera({position:{set:(...p)=>calls.push(p)},lookAt:(...p)=>calls.push(p)},
    {eye:[2,3,4],center:[-1,-2,0]},.25)
  assert.deepEqual(calls,[[2,4.25,-3],[-1,0,2]])
  const pad={buttons:Array.from({length:16},(_,i)=>({pressed:[0,13,15].includes(i)}))}
  assert.deepEqual(menuButton(pad),{index:0,key:'Enter'})
  assert.deepEqual(menuButton(pad,true),{index:13,key:'ArrowDown'})
  assert.deepEqual(menuButton(null),{})
})
test('兵员动画共用 56 关节和 2 个持物插槽，预烘焙不覆盖保留行',()=>{
  const inverse=new Float32Array(56*16),pose=new Float32Array(392)
  for(let i=0;i<56;i++){
    for(const j of [0,5,10,15])inverse[i*16+j]=1
    pose[i*7+6]=1
    pose[i*7]=i
  }
  const pack={parents:Array(56).fill(-1),bind:Buffer.from(inverse.buffer).toString('base64')}
  const {poseWriter,bones}=bindInfantry(pack,class{elements=new Float64Array(16)})
  const stride=58*16,rows=new Float32Array(stride*3)
  rows.fill(37,0,stride)
  bakeInfantry(poseWriter,rows,{guard:{first:1,n:2,data:new Float32Array([...pose,...pose])}})
  assert.equal(bones.length,56)
  assert.ok(rows.slice(0,stride).every(x=>x===37))
  for(const i of [1,2])for(const j of [56,57])assert.equal(rows[stride*i+16*j+12],j-36)
})
test('绕开相机、动画和输入调用会破坏原入口约束',()=>{
  for(const [path,name] of [['src/web/sim/interaction.mjs','createViewRig'],['src/web/world/map-cast.js','createPoseWriter'],
    ['src/web/life/breeze.mjs','createWindField'],['src/web/life/sleeves.mjs','clothGrid'],
    ['src/web/life/sleeves.mjs','createCloth'],['src/web/career/map.js','menuButton'],['labs/front/army.js','bakeInfantry']]){
    const code=read(path).replaceAll(name+'(','privateImplementation(')+'\n// '+name+'('
    const result=verifyCalls(parse({[path]:code}),{[path]:data.公共调用[path]})
    assert.ok(result.errors.some(e=>e.includes('缺少有效调用 '+name)),name)
  }
})

test('renaming, changing constants or padding a real damage calculation cannot hide a second copy',()=>{
  const copy=damage.replaceAll('target','actor').replaceAll('amount','wounds')
    .replace('applyDamage','pay').replace('<0','<2')
  for(const code of [copy,copy.replace('{','{ const extra=1;')])
    assert.match(clones(parse({[owner]:read(owner),'labs/new/play.js':code})).join(),/applyDamage/)
  assert.deepEqual(clones(parse({[owner]:read(owner),'labs/new/play.js':'// '+copy.replaceAll('\n',' ')})),[])
})
test('same recovery applies to noncombat callbacks, HTML and renamed Python helpers',()=>{
  const fn='(item,n)=>{const next=item.price+n; if(next<0)throw Error("balance"); item.total=next; return item.total}'
  const files=parse({'src/a.js':'const total='+fn,'docs/ui/new.html':'<script>rows.map('+fn.replaceAll('item','v')+')</script>'})
  assert.match(clones(files).join(),/重复函数/)
  const dir=mkdtempSync(join(tmpdir(),'tk-review-')),file=join(dir,'copy.py')
  try{
    const block='def charge(value):\n    if value < 0: raise ValueError("invalid")\n    cost = value * 12 + value / 5\n    if cost > 10: return max(value, cost)\n    return min(value, cost)\n'
    writeFileSync(file,block+block.replaceAll('value','x').replace('charge','total').replace('12','30'))
    assert.match(clones(new Map(),pythonScan([file]).functions).join(),/copy.py/)
  }finally{unlinkSync(file);rmdirSync(dir)}
})
test('a binding must resolve to the actual owner even after aliasing or local shadowing',()=>{
  const line="import {applyDamage as hit} from '../../combat/exchange.mjs'\n"
  const check=code=>verifyCalls(parse({[owner]:damage,[desk]:code}),{[desk]:'applyDamage'}).errors
  assert.deepEqual(check(line+'hit(a,2)'),[])
  for(const code of ['// hit(a,2)','"hit(a,2)"','function f(hit){hit(a,2)}','if(false)hit(a,2)',
    'false && hit(a,2)','function f(){return; hit(a,2)}','{ const hit=()=>0; hit(a,2) }'])
    assert.match(check(line+code).join(),/缺少有效调用/)
  assert.match(check(line.replace('exchange','private')+'hit(a,2)').join(),/缺少有效调用/)
  assert.throws(()=>analyze(desk,'function missing('),/语法检查失败/)
})
test('changing a real desk or army call and leaving the old spelling as a comment fails',()=>{
  const army='labs/front/army.js'
  for(const [file,name] of [[desk,'createGamepadReader'],[army,'formationStep']]){
    const code=read(file).replaceAll(name+'(','privateVersion(')+'\n// '+name+'('
    const result=verifyCalls(parse({[file]:code}),{[file]:name})
    assert.ok(result.errors.some(m=>m.includes('缺少有效调用 '+name)))
  }
  const bait=read(desk).replace('createGamepadReader()','localPad()')+'\nfunction unused(){createGamepadReader()}'
  const missing=verifyCalls(parse({[desk]:bait}),{[desk]:data.公共调用[desk]})
  assert.ok(missing.errors.some(m=>m.includes('createGamepadReader@campaignDesk')))
  assert.match(analyze(desk,'reviewPad()').errors.join(),/评审手柄/)
  assert.match(analyze(desk,"navigator['getGamepads']?.()").errors.join(),/Astra/)
})
test('an army binding cannot be satisfied by a comment in the Python packer',()=>{
  const file='labs/emberfall/company.js',build='labs/emberfall/build.py'
  const files=parse({[file]:read(file),[owner]:read(owner)})
  const result=verifyCalls(files,{[file]:'applyDamage'},f=>f===build?read(f).replace(/^js="import \{applyDamage/m,'#js="import {applyDamage'):read(f))
  assert.ok(result.errors.some(m=>m.includes('缺少有效调用 applyDamage')))
})
test('PR evidence needs a matching group, implementation, changed target, regression and result',()=>{
  const index=buildIndex(data),source='src/ai/dispatch.mjs'
  const check=body=>review(index,[],[source],body).errors
  const rows=[...index.mapping.get(source)].map(id=>{
    const record=index.flows[id].对照.split(/\s+/).map(k=>index.rows.get(k)).find(r=>r.归属.includes(source))
    return ['复用核对',id,source,source,record.回归[0],'沿用既有目标选择，已跑离线用例，未验画面'].join(' | ')
  }).join('\n')
  assert.ok(check('').length)
  assert.ok(check(rows.replaceAll(source,'src/unrelated.js')).length)
  assert.deepEqual(check(rows),[])
})
test('mixed dojo sheets preserve the PNG slot, bone palette size and source decoding',async t=>{
  const urls=[]
  const canvas={getContext:()=>({drawImage(){}})}
  t.after(()=>{delete globalThis.document;delete globalThis.Image})
  globalThis.document={createElement:()=>canvas}
  globalThis.Image=class{decode(){urls.push(this.src)}}
  const T={CanvasTexture:class{},DataTexture:class{constructor(data,width,height){Object.assign(this,{data,width,height})}}}
  const cast=read('labs/emberfall/cast.js')
  assert.match(cast,/3072,k=>k===10\?'png':'webp'/)
  const atlas=await makeAtlas(T,{capabilities:{getMaxAnisotropy:()=>16}},Array(11).fill('A'),3072,k=>k===10?'png':'webp')
  assert.deepEqual([canvas.width,canvas.height,atlas.anisotropy],[4096,3072,8])
  assert.ok(urls.slice(0,10).every(u=>u.includes('webp'))&&urls[10].includes('png'))
  assert.equal(poseTexture(T,[],10).width,58*4)
  assert.deepEqual([...decodeSheet('AQI=',Uint8Array)],[1,2])
})

import {characterWardrobe,infantryLoadouts,skinnedCharacter} from '../src/web/shared/character-render.mjs'

test('装配沿用分件引用，换装、遮蔽、手持互斥和不同骨架隔离',()=>{
  const skin={},blade={},cap={},hair={},bow={}
  const dress=characterWardrobe({
    body:{actor:[skin]},head:{helmet:{parts:[cap],hide:['hair'],mask:4}},hair:{bun:[hair]},
    melee:{katana:{parts:[blade],uses:['left','right']}},
    ranged:{bow:[bow]},tool:{torch:{parts:[{}],uses:['left']}}
  })
  const a=dress({body:'actor',head:'helmet',hair:'bun',melee:'katana',ranged:'bow'})
  assert.equal(a.bySlot.hair,undefined)
  assert.equal(a.mask,4)
  assert.equal(a.bySlot.body[0],skin)
  assert.equal(a.bySlot.melee[0],blade)
  assert.equal(a.bySlot.ranged[0],bow)
  const b=a.change({head:null,melee:null,tool:'torch'})
  assert.equal(b.bySlot.hair[0],hair)
  assert.deepEqual(dress(JSON.parse(JSON.stringify(b.selection))).selection,b.selection)
  assert.throws(()=>a.change({tool:'torch'}),/occupied/)
  assert.throws(()=>a.change({melee:'bow'}),/invalid/)
  assert.throws(()=>characterWardrobe({body:{wrong:{parts:[skin],rig:'other'}}}),/rig mismatch/)
  assert.throws(()=>skinnedCharacter({},Array(68)),/JP56/)
})
test('整军各档复用同一套兵器。徒手、双持、骑射不能污染原批次',()=>{
  const near={},far={},bow={},right={},left={}
  const {foot}=infantryLoadouts({foot:[[near],[far]]},{dual:[right,left],bow:[bow]})
  assert.equal(foot.dual[0][0],near)
  assert.equal(foot.dual[1][0],far)
  for(const level of [0,1]){
    assert.equal(foot.dual[level][1],right)
    assert.equal(foot.dual[level][2],left)
    assert.equal(foot.bow[level][1],bow)
    assert.equal(foot.empty[level].length,1)
  }
})

if(import.meta.resolve('#astra-human').endsWith('/tests/fixture-human.mjs')){
  test('无素材环境禁止用测试矩阵替代真实骨架',async()=>{
    const {standardHuman}=await import('../src/web/shared/character-render.mjs')
    assert.equal(standardHuman.rig.hash,'fixture-only')
    assert.throws(()=>standardHuman.rig.bind,/requires a local asset test/)
    assert.throws(()=>standardHuman.native(),/requires a local asset test/)
  })
}else test('统一骨架校验本机资源、68 骨参考姿势、批量取帧和武器挂点',async()=>{
  const {createHash}=await import('node:crypto')
  const {standardHuman,humanWriter}=await import('../src/web/shared/character-render.mjs')
  const bytes=readFileSync(new URL(import.meta.resolve('#astra-human')))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'4f38541545bacebfaf22ed0483ac79b961bea9754447e644e77319c198a241f3')
  const {rig}=standardHuman
  assert.equal(rig.hash,'56b3da7853ef0e5b0ba46ac6ae6d42776bcd7c26d6b39fe78fa2a97668a9daec')
  assert.equal(rig.names.length,68)
  const out=new Float32Array(68*16)
  standardHuman.native().write(out,0,rig.rest)
  assert.ok(out.every((x,i)=>Math.abs(x-+(i%16%5===0))<1e-5))
  const parents=[-1,0,1,1,2,3,4,5,1,8,9,10,9,9,12,13,14,15,16,17,18,19,6,7,
    18,19,18,19,18,19,18,19,24,25,26,27,28,29,30,31,30,31,32,33,34,35,36,37,38,39,40,41,48,49,50,51]
  const bind=Float32Array.from({length:56*16},(_,i)=>+(i%16%5===0))
  const writer=humanWriter(parents,bind,[20,21])
  const rows=new Float32Array(2*writer.stride).fill(17)
  const pose=rig.rest.slice()
  pose[0]+=.25
  const clip={human:rig.hash,n:1,first:1,data:pose}
  bakeInfantry(writer,rows,{salute:clip})
  assert.ok(rows.subarray(0,writer.stride).every(x=>x===17))
  for(let i=0;i<58;i++)assert.ok(Math.abs(rows[writer.stride+16*i+12]+.25)<1e-5)
  assert.throws(()=>bakeInfantry(writer,rows,{bad:{...clip,human:'wrong'}}),/Incompatible/)
  assert.throws(()=>humanWriter(parents.with(11,1),bind),/parent/)
})

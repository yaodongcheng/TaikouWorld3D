// Local-only. Exercise the actual offline module map and interleaved meshes.
// Run after npm run build -- --life. No texture decode or GPU is needed.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'

const bytes=readFileSync('dist/life.html')
function payload(marker){
  const k=bytes.indexOf(marker)
  assert.ok(k>=0,marker)
  return JSON.parse(bytes.toString('utf8',k+marker.length,bytes.indexOf('</script>',k)))
}
const {imports}=payload('type="importmap">')
const installedURLs=new Map(['assembly','animation','timeline'].map(key=>[key,new URL(import.meta.resolve('@astra/engine/'+key))]))
test('清洲实包的装配、动画与通知实现必须来自当前锁包',()=>{
  for(const key of ['assembly','animation','timeline']){
    const entry='@astra/engine/'+key
    const installed=readFileSync(installedURLs.get(key),'utf8')
    const packed=Buffer.from(imports[entry].split('base64,')[1],'base64').toString('utf8')
    assert.equal(packed.replaceAll('\r\n','\n')===installed.replaceAll('\r\n','\n'),true,entry)
  }
})
const {actors}=payload('id="data">')
registerHooks({resolve(id,ctx,next){
  return Object.hasOwn(imports,id)?{url:imports[id],shortCircuit:true}:next(id,ctx)
}})
const T=await import('three')
const {fitSleeves}=await import('src/web/life/sleeves.mjs')
const {model}=await import('src/web/sim/actors.mjs')
const {unpackTokichiro}=await import('src/web/career/traveller.js')
const {decodeSheet:decode}=await import('src/web/shared/character-render.mjs')
const {createPoseWriter,samplePose}=await import('@astra/engine/animation')
const writer=createPoseWriter(actors.parents,decode(actors.bind))
const clip=actors.clips[30],walk=decode(clip.data)
const {hero}=actors
const traveller={rows:unpackTokichiro(hero.mesh),stride:24,
  groups:[{faces:Uint32Array.from(decode(hero.mesh.indices,Uint16Array))}]}

for(const id of ['hero','0806','0808','0810','0840','0868','foot','oda']){
  test('life sleeves '+id,async()=>{
    const {geom}=await model(id==='hero'?traveller:actors[id],async()=>({}))
    const mesh=new T.SkinnedMesh(geom)
    mesh.skeleton=new T.Skeleton(actors.parents.map(()=>new T.Bone()))
    if(id==='0868')mesh.scale.setScalar(1/1.08)
    const update=fitSleeves(mesh,id)
    if(id==='foot'||id==='oda'){
      assert.equal(update,null)
      assert.equal(mesh.geometry,geom)
      return
    }
    const original=geom.attributes.position,attr=mesh.geometry.attributes
    const pose=new Float32Array(56*7)
    const moving=new Set()
    let start
    for(let i=0;i<=30;i++){
      samplePose(pose,walk,clip.n,i%30*clip.n/30,true)
      writer.write(mesh.skeleton.boneMatrices,0,pose)
      mesh.rotation.y=i===30?0:Math.min(i/8,1)*1.57
      mesh.position.x=i===30?0:Math.min(i/20,1)
      update(1/30,i%30===0)
      const p=attr.position.array
      if(i===0)start=p.slice()
      if(i===10)assert.notDeepEqual(p,start)
      if(i===30)assert.deepEqual(p,start,'reset must clear history')
      if(i%5)continue
      assert.ok(attr.normal.array.every(Number.isFinite))
      for(let j=0;j<original.count;j++){
        const x=original.getX(j),y=original.getY(j),z=original.getZ(j)
        const d=Math.hypot(p[3*j]-x,p[3*j+1]-y,p[3*j+2]-z)
        assert.ok(d<(id==='hero'?.041:.36),'displacement bounds '+j)
        if(d<1e-6)continue
        assert.ok(y>.8&&y<1.61&&Math.abs(x)>.1)
        moving.add(j)
      }
    }
    assert.equal(geom.attributes.position,original)
    assert.equal(attr.skinWeight,geom.attributes.skinWeight)
    assert.equal(attr.uv,geom.attributes.uv)
    for(const sign of [-1,1])assert.ok([...moving].some(j=>sign*original.getX(j)>0))
    if(id==='hero'){
      // Only the connected yellow jacket should move. UV overlap used
      // to catch vertices from the black lining underneath it.
      const triangles=geom.index.array,parents=Int32Array.from({length:original.count},(_,i)=>i)
      const root=i=>parents[i]===i?i:(parents[i]=root(parents[i]))
      for(let i=0;i<triangles.length;i+=3){
        const a=root(triangles[i])
        parents[root(triangles[i+1])]=a;parents[root(triangles[i+2])]=a
      }
      assert.equal(new Set([...moving].map(root)).size,1)
      assert.ok(moving.size>=240&&moving.size<=270)
    }
  })
}


const {townWind}=await import('src/web/life/breeze.mjs')
test('life wind crosses the bridge and clears roofs, but not interiors',()=>{
  const wind=townWind(5,-3,0)
  assert.deepEqual(wind.sample(0,[0,1.2,-9]),[5,0,3])
  for(const point of [[-7.45,1,-2.8],[0,1.5,-33]]){
    assert.equal(wind.exposure(point),0)
    assert.equal(wind.exposure([point[0],20,point[2]]),1)
  }
  assert.ok(wind.exposure([-4.7,3.8,-24])<.5)
  assert.equal(wind.exposure([4.7,3.8,-24]),1)
})

for(const id of ['hero','0806','0808','0810','0840','0868']){
  test('life fixed pose, opposite winds '+id,async t=>{
    const {geom}=await model(id==='hero'?traveller:actors[id],async()=>({}))
    const mesh=new T.SkinnedMesh(geom)
    mesh.skeleton=new T.Skeleton(actors.parents.map(()=>new T.Bone()))
    mesh.position.set(0,0,-9)
    if(id==='0868')mesh.scale.setScalar(1/1.08)
    const pose=new Float32Array(56*7)
    samplePose(pose,walk,clip.n,0,true)
    writer.write(mesh.skeleton.boneMatrices,0,pose)
    let wind
    const update=fitSleeves(mesh,id,(point,out)=>wind.sample(0,point,out),true)
    function settle(speed,reset){
      wind=townWind(speed,-speed*.6,0)
      for(let i=0;i<36;i++)update(1/30,reset&&i===0)
      const {position,normal}=mesh.geometry.attributes
      assert.ok(normal.array.every(Number.isFinite))
      assert.ok(position.array.every(Number.isFinite))
      return position.array.slice()
    }
    const calm=settle(0,true),east=settle(5,false),west=settle(-5,false)
    assert.deepEqual(settle(0,true),calm)
    const max=[0,0,0],base=geom.attributes.position
    for(let i=0;i<base.count;i++){
      const k=i*3,y=base.getY(i)
      const diff=Math.hypot(east[k]-west[k],east[k+1]-west[k+1],east[k+2]-west[k+2])
      if(diff<1e-6)continue
      assert.ok(y<.59||y>.8&&y<1.61)
      const part=y<.59?2:base.getX(i)<0?0:1
      max[part]=Math.max(max[part],diff)
    }
    t.diagnostic('peak left/right/hem wind difference (mm) '+max.map(x=>Math.round(x*1000)))
    for(const d of max.slice(0,2))assert.ok(d>.002&&d<.36)
    if(id==='hero')assert.equal(max[2],0)
    else assert.ok(max[2]>.005&&max[2]<.18)
  })
}

async function equipped(){
  const {fieldGear}=await import('src/web/life/field-gear.mjs')
  const {fieldControl}=await import('src/web/life/field-control.mjs')
  const {fieldCombat}=await import('src/combat/pose.mjs')
  const clips=Object.fromEntries(Object.entries(actors.clips).map(([id,c])=>[id,{...c,data:decode(c.data)}]))
  const {parents}=actors
  const control=fieldControl(fieldCombat({...clips},parents))
  const gear=fieldGear(new T.Scene(),clips,()=>0,()=>100,parents)
  const mesh=new T.SkinnedMesh()
  mesh.skeleton=new T.Skeleton(parents.map(()=>new T.Bone()))
  const dress=gear.wardrobe({actor:mesh})
  const player={id:'test',x:0,y:0,hp:3,stamina:100,heading:Math.PI}
  control.bind(player)
  const {characterPose,checkCharacterClips}=await import('src/combat/character-pose.mjs')
  checkCharacterClips(clips,parents)
  const sample=characterPose(clips)
  let x=player.x,y=player.y
  function draw(){
    gear.attach(mesh,writer,sample(1/60,Math.hypot(player.x-x,player.y-y),control),dress({body:'actor',...player.equipment}))
    x=player.x;y=player.y
  }
  return {control,gear,mesh,player,clips,draw}
}

test('清洲实包手弓只在瞄准与收弓过渡可见，拔刀和普攻完整隐藏弓弦与箭',async()=>{
  const {control,gear,mesh,player,clips,draw}=await equipped()
  function tick(key){
    if(key)control.command(key)
    control.step(player,()=>{},1/60,0,0,{shoot:()=>true})
    draw()
    const bow=mesh.getObjectByName('handBow')
    assert.ok(bow)
    const drawn=[]
    mesh.traverseVisible(o=>{if(o.isMesh&&o!==mesh)drawn.push(o)})
    // A loose bow mesh must also fail, even if its former group is hidden.
    const weapons=drawn.filter(o=>o.geometry.type==='BufferGeometry')
    assert.ok(weapons.length>=1)
    assert.equal(weapons.length,bow.visible?2:1)
    return drawn.some(o=>o.parent===bow)
  }
  assert.equal(tick(),false)
  assert.equal(tick('aim'),true)
  assert.equal(tick('lower'),true)
  assert.equal(tick('down'),false)
  for(let i=0;i<35;i++)assert.equal(tick(),false)
  assert.equal(tick('aim'),true)
  assert.equal(tick('nock'),true)
  tick('lower')
  assert.equal(tick('down'),false)
  assert.equal(control.state().cut,2100)
  for(let i=0;i<60;i++)assert.equal(tick(),false)
  tick('aim')
  for(let i=0;i<20;i++)tick()
  tick('nock');tick('up')
  assert.equal(player.arrows,11)
  const bow=mesh.getObjectByName('handBow')
  const arrow=bow.children.find(o=>o.isGroup)
  assert.equal(arrow.visible,false)
  for(let i=0;i<12;i++)tick()
  assert.equal(control.state().motion.renocking,true)
  assert.equal(arrow.visible,false)
  for(let i=0;i<10;i++)tick()
  assert.equal(arrow.visible,true)
  const limb=bow.children.find(o=>o.geometry?.type==='BufferGeometry')
  const orientation=limb.quaternion.clone(),origin=limb.position.clone()
  let carried=0
  for(let i=0;i<13;i++){
    if(!tick(i===0?'lower':null))continue
    assert.ok(orientation.angleTo(limb.quaternion)<.002)
    assert.ok(origin.distanceTo(limb.position)>0)
    assert.equal(arrow.visible,false)
    carried++
  }
  assert.ok(carried>1&&carried<10)
  assert.ok(control.state().motion.redraw>0&&control.state().motion.redraw<29)
  for(let i=0;i<20;i++)assert.equal(tick(),false)
  assert.equal(control.state().motion.redraw,0)
})

test('清洲实包第四刀收势期间的刀尖轨迹连续，原地、步行与疾跑分别核对',async t=>{
  for(const mode of ['idle','walk','run']){
    const {control,gear,mesh,player,clips,draw}=await equipped()
    const input={sprint:mode==='run'}
    function step(n,move=false){
      for(let i=0;i<n;i++){
        control.step(player,(a,x,y)=>{a.y+=y},1/60,0,move&&mode!=='idle'?1:0,move?input:{})
        draw()
      }
    }
    control.command('down');step(37)
    control.command('down')
    for(const link of [34,32,36]){
      step(link-4);control.command('down');step(4)
    }
    step(48)
    assert.equal(control.state().cut,2130)
    const sword=mesh.children[0].children.find(o=>o.isMesh)
    const tip=()=>new T.Vector3(0,0,1).applyQuaternion(sword.quaternion).add(sword.position)
    let prev=tip(),peak=0
    for(let i=0;i<33;i++){
      step(1,true)
      assert.equal(control.state().motion.base,'ground/'+mode)
      const point=tip()
      peak=Math.max(peak,prev.distanceTo(point))
      prev=point
    }
    t.diagnostic(mode+' peak blade travel (cm/tick) '+Math.round(peak*100))
    assert.ok(peak<(mode==='run'?.34:.17),mode+' '+peak)
  }
})

test('清洲疾跑中拔刀、收刀和抬弓不会重置腿部过渡或冻结步相',async()=>{
  const {characterPose}=await import('src/combat/character-pose.mjs')
  const {characterMotion}=await import('src/combat/character-motion.mjs')
  const {clips}=await equipped()
  const sample=characterPose(clips),reference=characterPose(clips)
  const armed=characterMotion(),bare=characterMotion()
  const dt=1/60
  let changed=false
  for(let i=0;i<42;i++){
    const ground={sprint:i>=1,moving:i>=1}
    const action=i<2?{}:i<15?{draw:30-i}:i<25?{sheathe:30-i}:{aim:true,raise:.65}
    const a=sample(dt,.08,{state:()=>({...action,motion:armed(dt,{...ground,...action})})})
    const b=reference(dt,.08,{state:()=>({motion:bare(dt,ground)})})
    assert.deepEqual(a.stride,b.stride)
    for(const j of [2,3,4,5,6,7,22,23])
      assert.deepEqual(a.pose.slice(j*7,j*7+7),b.pose.slice(j*7,j*7+7))
    if(a.pose.slice(56,154).some((v,k)=>Math.abs(v-b.pose[56+k])>.01))changed=true
  }
  assert.ok(changed)
})

test('清洲 JP56 疾跑中转头、独立手臂、世界接触与中断不改基础步态',async t=>{
  const {characterOverlay,checkCharacterClips}=await import('src/combat/character-pose.mjs')
  const {parents}=actors
  const {clips}=await equipped()
  const wrong=parents.slice();wrong[10]=8
  assert.throws(()=>checkCharacterClips(clips,wrong),/JP56/)
  const overlay=characterOverlay(parents),other=characterOverlay(parents)
  const model={position:[3,1,-2],rotation:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.8).toArray(),scale:1/1.08}
  const world=v=>v.multiplyScalar(model.scale).applyQuaternion(new T.Quaternion().fromArray(model.rotation))
    .add(new T.Vector3(...model.position))
  const run=clips[10],base=new Float32Array(392),bones=new Float32Array(56*16)
  const ready=clips[2000].data.slice(0,392)
  const matrix=i=>new T.Matrix4().fromArray(writer.matrices[i])
  let worst=0
  for(let i=0;i<run.n;i++){
    samplePose(base,run.data,run.n,i)
    const pose=base.slice()
    writer.write(bones,0,base)
    const point=world(new T.Vector3(.11,.03,.32).applyMatrix4(new T.Matrix4()
      .makeTranslation(...writer.matrices[14].slice(12,15)))).toArray()
    const normal=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion().fromArray(model.rotation)).toArray()
    const view=overlay.apply(pose,1/60,model,{layers:{right:{pose:ready}},
      left:{point,normal},gaze:{yaw:.53,pitch:.1}})
    assert.ok(view.left.reachable)
    assert.deepEqual(pose.slice(0,70),base.slice(0,70))
    assert.deepEqual(pose.slice(154,168),base.slice(154,168))
    assert.notDeepEqual(pose.slice(70,84),base.slice(70,84))
    if(i>9){
      writer.write(bones,0,pose)
      const palm=world(new T.Vector3(.06,0,0).applyMatrix4(matrix(18)))
      worst=Math.max(worst,palm.distanceTo(new T.Vector3(...point)))
      assert.equal(view.weights.right,1)
      assert.ok(Math.abs(new T.Quaternion().fromArray(pose,19*7+3)
        .dot(new T.Quaternion().fromArray(ready,19*7+3)))>.9999)
    }
    assert.equal(other.apply(base,1/60,model),null)
  }
  t.diagnostic('maximum world palm error (m) '+worst)
  assert.ok(worst<1e-5)
  const far=overlay.apply(base.slice(),1/60,model,{left:{point:[20,1,-2]}})
  assert.ok(!far.left.reachable&&far.left.error>10)
  const partial=overlay.apply(base.slice(),.04,model)
  assert.ok(partial.left.weight>0&&partial.left.weight<1)
  const released=base.slice()
  assert.equal(overlay.apply(released,.3,model),null)
  assert.deepEqual(released,base)
  overlay.apply(base.slice(),.1,model,{right:{point:[3,1,-2]}})
  overlay.reset()
  assert.equal(overlay.apply(base,.01,model),null)
})

test('清洲同一角色从居民到主控再交回，步态缓存、装备和动作表按实例隔离',async()=>{
  const {characterPose,checkCharacterClips}=await import('src/combat/character-pose.mjs')
  const {control,clips,player}=await equipped()
  const small={0:clips[0],30:clips[30]}
  checkCharacterClips(small,actors.parents,'resident')
  assert.throws(()=>checkCharacterClips(small,actors.parents),/jog/)
  assert.throws(()=>checkCharacterClips(clips,actors.parents.slice(1)),/56/)
  assert.throws(()=>checkCharacterClips({...clips,150:{n:136,data:new Float32Array(136*392)}},actors.parents),/jump/)
  const sample=characterPose(clips),other=characterPose(small)
  const walk=other(.02,.04,null),before=walk.pose.slice()
  assert.equal(walk.state.motion.base,'ground/walk')
  assert.equal(sample(.02,0,null).state.motion.base,'ground/idle')
  control.command('aim')
  control.step(player,()=>{},1/60,0,0,{})
  assert.equal(sample(.02,0,control).state.motion.weapon,'bow/raise')
  const released=sample(.02,.04,null)
  assert.equal(released.state.motion.weapon,'empty')
  assert.equal(released.state.motion.base,'ground/walk')
  assert.ok(released.pose.every(Number.isFinite))
  assert.deepEqual(walk.pose,before)
})

test('松弓接刀的最后一拍回到当前持刀姿势，跑跳接地期间腿部恢复迈步',async t=>{
  const {control,player,draw,mesh}=await equipped()
  function tick(move=false){
    control.step(player,(a,x,y)=>{a.x+=x;a.y+=y},1/60,0,+move,{sprint:move})
    draw()
    return control.state()
  }
  control.command('down')
  for(let i=0;i<37;i++)tick()
  control.command('aim')
  for(let i=0;i<30;i++)tick()
  control.command('lower')
  const sword=mesh.children[0].children.find(o=>o.isMesh)
  const tip=()=>new T.Vector3(0,0,1).applyQuaternion(sword.quaternion).add(sword.position)
  let prev=tip(),last,exit
  for(let i=0;i<40;i++){
    const s=tick()
    if(last&&!s.motion.redraw)exit=prev.distanceTo(tip())
    prev=tip();last=s.motion.redraw
  }
  t.diagnostic('redraw last tick (cm) '+Math.round(exit*100))
  assert.ok(exit<.16)
  for(let i=0;i<25;i++)tick(true)
  control.command('jump')
  const legs=[]
  for(let i=0;i<68;i++){
    const s=tick(true)
    if(s.motion.base==='jump/land'){
      assert.equal(s.motion.landingGait,'ground/run')
      legs.push(mesh.skeleton.boneMatrices.slice(2*16,8*16))
    }
  }
  assert.equal(legs.length,10)
  assert.ok(legs.at(-1).some((v,i)=>Math.abs(v-legs.at(-3)[i])>.01))
})

test('JP56 实包音轨覆盖每个槽位，起跳、收势和换人不重播，挥空没有碰撞',async()=>{
  const {characterAudio}=await import('src/combat/character-audio.mjs')
  const {audio}=actors
  assert.equal(audio.version,'1.1.4')
  assert.deepEqual(Object.keys(audio.tracks).sort(),Object.keys(actors.clips).sort())
  for(const [key,t] of Object.entries(audio.tracks)){
    assert.match(t.id,/^A-[A-F0-9]{16}$/)
    assert.equal(t.n,actors.clips[key].n)
    for(const marker of t.events){
      assert.ok(marker.frame>=0&&marker.frame<t.n)
      assert.ok(audio.cues[marker.cue][0].rate>0)
    }
  }
  const events=[],track=characterAudio(audio,(_,opts,e)=>events.push(e))
  const a={id:'a',x:1,y:2},b={...a,id:'b'}
  const jump=frame=>track.fixed(a,{frame,base:'jump/fall'}, {})
  jump(60);jump(76);jump(76);jump(125)
  assert.deepEqual(events.filter(e=>e.group==='step').map(e=>[e.frame,e.event]),[[75,'FT_GROUND_RELEASE'],[112,'FT_GROUND_LAND']])
  assert.ok(events.every(e=>e.id==='A-6F947710B89470BD'))
  events.length=0
  for(const sample of [1,20,20,34])
    track.fixed(a,{base:'combat/attack',cut:2100,sequence:1,sample},{})
  track.fixed(a,{base:'ground/idle',sequence:1,recovery:{id:2100,frame:64}},{})
  assert.equal(events.filter(e=>e.event==='WPN_KATANA_SWING_S').length,1)
  assert.ok(!events.some(e=>e.group==='contact'))
  assert.ok(events.some(e=>e.frame===60))
  events.length=0
  track.stride(a,{id:30,frame:29})
  track.stride(b,{id:30,frame:37})
  track.stride(a,{id:30,frame:106})
  track.stride(a,{id:30,frame:106})
  assert.deepEqual(events.filter(e=>e.group==='step').map(e=>[e.actor,e.frame]),[['a',31],['a',64],['a',31]])
  track.reset(a)
  track.stride(a,{id:30,frame:130})
  assert.equal(events.filter(e=>e.group==='step').length,3)
})
test('声轨检测反向拔刀、收刀和放箭零帧，同拍双响均保留，空槽不借音',async()=>{
  const {characterAudio}=await import('src/combat/character-audio.mjs')
  const events=[],track=characterAudio(actors.audio,(_,opts,e)=>events.push(e.event))
  const a={id:'p',x:0,y:0}
  function tick(id,frame,reverse=false){
    track.fixed(a,{base:'ground/idle',item:{id,frame,reverse}}, {})
  }
  tick(1006,52,true);tick(1006,0,true)
  assert.equal(events.filter(e=>e==='WPN_BATTOU').length,1)
  assert.ok(!events.includes('WPN_NOUTOU'))
  tick(1006,0);tick(1006,52)
  assert.equal(events.filter(e=>e==='WPN_NOUTOU').length,1)
  assert.equal(events.filter(e=>e==='WPN_BATTOU').length,1)
  events.length=0
  tick(20001,0);tick(20001,36)
  assert.deepEqual(events,[])
  tick(20002,0);tick(20002,0);tick(20002,1)
  assert.deepEqual(events.sort(),['MOV_LIGHT_RUN_L','WPN_BOW_SHOOT'])
})

test('敌方前摇到同一次出招不重复起步声，收尾随后被闪避打断',async()=>{
  const {characterAudio}=await import('src/combat/character-audio.mjs')
  const events=[],track=characterAudio(actors.audio,(_,opts,e)=>events.push(e))
  const actor={id:'opponent',x:1,z:-2}
  for(const pose of [2,4,10])track.fixed(actor,{base:'combat/wind',sequence:0},{sourceClip:'2100',pose})
  for(const sample of [12,16,26,34])track.fixed(actor,{base:'combat/attack',sequence:1,cut:2100,sample},{})
  assert.equal(events.filter(e=>e.frame===2&&e.event==='FT_GROUND_RELEASE').length,1)
  assert.equal(events.filter(e=>e.event==='WPN_KATANA_SWING_S').length,1)
  track.fixed(actor,{base:'ground/idle',sequence:1,recovery:{id:2100,frame:38}},{})
  track.fixed(actor,{base:'combat/evade',sequence:1},{sourceClip:'1090',pose:4})
  assert.equal(events.at(-1).clip,'1090')
  assert.ok(!events.some(e=>e.frame===66))
})

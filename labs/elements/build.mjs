import {register} from 'node:module'
register('../../tools/combat-loader.mjs',{parentURL:import.meta.url,data:{lab:true}})
import {motionSource} from './resource-bridge.mjs'
const {duelClips}=await import('../../src/combat/duel.mjs')
import {fieldWeapons,emblem} from './field-weapons.mjs'
const {unpack,makeKit,order,nextCut,strikeTiming}=await import('../../src/combat/armory.mjs')
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import {deflateSync,inflateSync} from 'node:zlib'
import {spawnSync} from 'node:child_process'
import {readAtlases} from './atlas-build.mjs'
import {createAtlasLayer} from './atlas.js'
import {imports as threeImports} from '../three.mjs'
import {existsSync,readFileSync,writeFileSync,realpathSync,mkdirSync} from 'node:fs'
import {resolve,sep as pathSeparator} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=p=>readFileSync(p,'utf8')
const source=p=>read(p).replaceAll('\r\n','\n')
const url=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64')
const inputs=JSON.parse(read('../inputs.json')).emberfall.inputs
function asset(name){
  const bytes=readFileSync('../emberfall/'+name)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),inputs[name],name)
  return bytes.toString()
}
const lock=JSON.parse(read('package-lock.json')).packages['node_modules/@astra/engine']
const local='node_modules/@astra/engine'
assert.equal(JSON.parse(read('package.json')).dependencies['@astra/engine'],lock.resolved)
assert.equal(JSON.parse(read(local+'/package.json')).version,lock.version)
assert.equal(lock.integrity,'sha512-'+createHash('sha512').update(readFileSync(lock.resolved.slice(5))).digest('base64'))
const imports={...threeImports}
for(const name of ['controls','audio','animation','fx','abilities','elements','effects','flipbook','curves','geometry','simulation','timeline','input','motion']){
  const id='@astra/engine/'+name
  const file=realpathSync(fileURLToPath(import.meta.resolve(id)))
  assert.ok(file.startsWith(realpathSync(local)+pathSeparator),id)
  imports[id]=url(read(file))
}
for(const pkg of ['quarks.core','three.quarks']){
  const dir='node_modules/'+pkg
  const file=realpathSync(fileURLToPath(import.meta.resolve(pkg)))
  assert.equal(file,resolve(dir+'/dist/'+pkg+'.esm.js'))
  assert.equal(JSON.parse(read(dir+'/package.json')).version,'0.18.0')
  assert.equal(JSON.parse(read('package-lock.json')).packages['node_modules/'+pkg].version,'0.18.0')
  imports[pkg]=url('/*'+read(dir+'/LICENSE')+'*/\n'+read(file))
}
imports['./atlas.js']=url(read('atlas.js'))
const atlases=readAtlases()
imports['./spells.js']=url(read('spells.js'))
const bank=JSON.parse(read('spell-bank.json'))
const {combatEffects}=await import('./combat-effects.js')
Object.assign(bank,combatEffects(bank))
// Blade contact coordinates already include the height of the contact point.
for(const [id,count,life] of [['touch',7,.105],['clash',19,.18],['deflect',35,.26]]){
  const effect=bank[id]=structuredClone(bank.strike)
  for(const t of effect.tracks){
    t.offset=[0,0,0]
    Object.assign(t.settings,{burst:count,life})
  }
}
const {createSpells}=await import('./spells.js')
const {Scene}=await import('three')
createSpells(new Scene(),bank,createAtlasLayer(new Scene(),atlases)).dispose()
imports['./puddles.js']=url(read('puddles.js'))
// The source graph is shared. Browser modules use this entry's pinned dependencies.
const combatImports=text=>text.replace(/from '(?:\.\.\/\.\.\/src\/combat\/|\.\/)([\w-]+)\.mjs'/g,"from '@combat/$1'")
for(const name of ['armory','exchange','swordplay','spatial','sparring','elemental','kama','duel','locomotion'])
  imports['@combat/'+name]=url(combatImports(read('../../src/combat/'+name+'.mjs')))
imports['three/addons/libs/fflate.module.js']=url(read('node_modules/three/examples/jsm/libs/fflate.module.js'))
imports['./rack.js']=url(combatImports(read('rack.js')))
imports['./hall.js']=url(read('hall.js'))
imports['./stance-wheel.js']=url(read('stance-wheel.js'))
imports['./dojo-hud.js']=url(read('dojo-hud.js'))
imports['./dojo-view.js']=url(read('dojo-view.js'))
imports['./dojo-fx.js']=url(read('dojo-fx.js'))
imports['./dojo-save.js']=url(read('dojo-save.js'))
imports['./dojo-sound.js']=url(read('dojo-sound.js'))
imports['lab/tactics']=url(combatImports(read('duel-tactics.js')))
imports['./arena.js']=url(combatImports(read('arena.js')).replace("'./world.js'","'lab/world'").replace("'./duel-tactics.js'","'lab/tactics'"))
imports['lab/world']=imports['./world.js']=url(read('world.js'))
// Private preview only. Keep the ten-soldier scene's original bank separate.
function dojoBank(){
  const bank={}
  loadBank('../emberfall/local-audio/',{parry:1,fall:2,charge:2,chips:2})
  loadBank('dojo-local/',{swing:3,cut:3,pierce:2,guard:3})
  const dir='dojo-local/nioh/'
  if(existsSync(dir)){
    const {samples,tracks,catalogSHA256}=JSON.parse(read(dir+'manifest.json'))
    assert.equal(createHash('sha256').update(readFileSync('dojo-local/arsenal/catalog.json')).digest('hex'),
      catalogSHA256,'Rebuild with python -B prepare-sound.py')
    const pairs=['KATANA_S','KATANA_L','SPEAR_S','SPEAR_L','AXE_S','AXE_L','KAMA_S','KAMA_L',
      'WEIGHT_S','WEIGHT_M','WEIGHT_L','TACHI_S','TACHI_L','TONFA_S','TONFA_L',
      'KATANA_STAB','TACHI_STAB','TONFA_STAB','spin','pierce','axe','kama','weight','tonfa',
      'brace','chain','roll','break','WALK_L','WALK_R','RUN_L','RUN_R']
    const groups={...Object.fromEntries(pairs.map(c=>[c,2])),iai:1,land:1,hurt:3,cut:3,guard:3}
    assert.equal(samples.length,Object.values(groups).reduce((a,b)=>a+b))
    loadBank(dir,groups,'nioh/')
    for(const seq of Object.values(tracks)){
      assert.ok(seq.length)
      for(const [frame,cue] of seq)assert.ok(Number.isInteger(frame)&&frame>=0&&Object.hasOwn(groups,cue),cue)
    }
    castData.dojoTracks=tracks
    console.log('Dojo local audio:',samples.length,'clips,',Object.keys(tracks).length,'timelines')
  }else console.log('Dojo uses classic audio. Run python -B prepare-sound.py for the local Nioh set.')
  return bank
  function loadBank(dir,groups,prefix=''){
    const manifest=dir+'manifest.json'
    if(!existsSync(manifest))throw Error('Missing '+manifest+' — see labs/elements/README.md')
    const {samples}=JSON.parse(read(manifest))
    for(const [cue,count] of Object.entries(groups)){
      for(let i=0;i<count;i++){
        const file=cue+'-'+i+'.wav'
        const sample=samples.find(s=>s.cue===cue&&s.file===file)
        assert.ok(sample,'Missing local cue: '+file)
        const wav=readFileSync(dir+file)
        assert.equal(createHash('sha256').update(wav).digest('hex'),sample.processedSHA256,file)
        // prepare_audio.py writes a 44-byte PCM header. Refuse other layouts.
        assert.equal(wav.toString('ascii',0,4),'RIFF',file)
        assert.equal(wav.toString('ascii',8,16),'WAVEfmt ',file)
        assert.deepEqual([wav.readUInt32LE(16),wav.readUInt16LE(20),wav.readUInt16LE(22),
          wav.readUInt32LE(24),wav.readUInt16LE(34)],[16,1,1,32000,16],file)
        assert.equal(wav.toString('ascii',36,40),'data',file)
        assert.equal(wav.readUInt32LE(40),wav.length-44,file)
        assert.ok(wav.length>44&&wav.length%2===0,file)
        // Reserve the longer, distinct guard sample for a timed deflection.
        const key=prefix+(cue==='parry'?'deflect':cue)
        bank[key]??=[]
        bank[key].push(wav.toString('base64',44))
      }
    }
  }
}
const castData=JSON.parse(asset('cast.json'))
if(existsSync('ninja.local.json')){
  const data=readFileSync('ninja.local.json')
  assert.equal(createHash('sha256').update(data).digest('hex'),'aa835a5dbd4c0a373b1914edb4e2c060429b3d2aa8c0250ee63aea63b2d03fb8')
  const ninja=JSON.parse(data)
  assert.deepEqual([castData.meshes.length,castData.textures.length,castData.normals.length],[3,10,10])
  castData.textures.push(ninja.color);castData.normals.push(ninja.normal)
  castData.meshes.push(ninja.mesh)
  const front=JSON.parse(read('../inputs.json')).front.inputs
  function file(name){
    const bytes=readFileSync('../front/'+name)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),front[name],name)
    return bytes
  }
  const set=JSON.parse(file('assets.json'))
  assert.equal(set.bind,castData.bind)
  assert.deepEqual(set.parents,castData.parents)
  for(const [name,id] of Object.entries(duelClips)){
    const {data,n,root}=set.clips[(id>=30000?'3661/':'3664/')+id]
    assert.equal(Buffer.from(data,'base64').length,n*392*4)
    assert.equal(root.length,n*2)
    castData.army[name]={data,n,root}
  }
  const {n,data:paired}=set.clips['3667/4000']
  assert.equal(Buffer.from(paired,'base64').length,n*392*4)
  castData.army.pairedReady={n,data:paired}
  const motion=JSON.parse(read('dojo-local/kaykit-motion.json'))
  assert.equal(motion.sha256,'60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168')
  for(const mode of ['single','both','dual','left']){
    for(const move of ['slash1','slash2','slash3','strong',...(mode==='left'?['quickCut']:[])]){
      const key='kk_'+mode+'_'+move,c=motion.clips[key]
      assert.ok(c?.source&&c.n>0&&Buffer.from(c.data,'base64').length===c.n*392*4,key)
      castData.army[key]=c
    }
  }
  for(const name of ['slash1','slash2','slash3','strong']){
    const key='cat_single_'+name,c=motion.clips[key]
    assert.ok(c?.fullBody&&Buffer.from(c.data,'base64').length===c.n*392*4,key)
    castData.army[key]=c
  }
  castData.dojoSounds=dojoBank()
  const palette=readFileSync('dojo-local/hud.rgb')
  assert.equal(createHash('sha256').update(palette).digest('hex'),'25bf7013c83ad70f8a52e4bc8e8985403e77fefe89884277528caa0459acafe2')
  castData.dojoHud=palette.toString('base64')
  castData.sounds={}
  for(const key of ['blade','armor','evade','fall','charge','break'])
    castData.sounds[key]=file('original/'+key+'-0.wav').toString('base64')
}
const cast=source('../emberfall/cast.js').replace('ANIM_URL','@astra/engine/animation')
  .replace("'data:image/webp;base64,'","(k===10?'data:image/png;base64,':'data:image/webp;base64,')")
  .replace('ASSETS_JSON',()=>JSON.stringify(castData))
const {stone_floor,weathered_planks,rock_wall_03}=JSON.parse(asset('mats.json'))
const scene=source('scene.js').replace('MATERIALS_JSON',()=>JSON.stringify([stone_floor,weathered_planks,rock_wall_03]))
// Reuse the inventory model and authored view components. No scene screenshot is loaded in combat.
const ui='../../docs/ui/night-raid/'
const raidStyle=(source(ui+'review.css')+'\n'+source('raid.css')).replace(/url\(art\/(\S+\.png)\)/g,(_,name)=>
  name==='follow0.png'||name==='oblique0.png'?'none':'url(data:image/png;base64,'+readFileSync(ui+'art/'+name).toString('base64')+')')
const raid=source('raid.js')
  .replace('null /* RAID_STYLE */',()=>JSON.stringify(raidStyle))
  .replace('/* RAID_COMPONENTS */',()=>['loadout.js','controls.js','review.js'].map(file=>source(ui+file)).join('\n'))
const catalogFile='dojo-local/arsenal/catalog.json'
const legacyMotion=process.env.TAIKOU_LEGACY_MOTION==='1'
const sharedMotion=castData.dojoHud&&!legacyMotion?motionSource():null
const arsenal=sharedMotion?.catalog??(existsSync(catalogFile)&&castData.dojoHud?JSON.parse(read(catalogFile)):null)
if(arsenal)assert.ok(arsenal.groups.kama.length===198&&arsenal.groups.kama.every(row=>row[10]===33),
  'Missing P1400 weapon tracks. Rebuild with python -B prepare-arsenal.py')
// Regular matches must switch stances synchronously, including on file://.
function fieldMoves(key,stances,special){
  const raw=sharedMotion?null:inflateSync(Buffer.from(read('dojo-local/arsenal/'+key+'.js').split('"')[1],'base64'))
  const group=arsenal.groups[key]
  const available=new Set(group.map(r=>r[0]))
  const ids=new Set([10,1020,1160,1161,1162,1163].filter(i=>available.has(i)))
  if(key==='unarmed')ids.add(2061)
  if(key==='sword_b')ids.add(2022)
  if(special)for(const i of [2061,2063,2064,2066,1090,1091,1092,1093,special])ids.add(i)
  for(const stance of stances){
    for(const offset of [0,2,3,20,21,23,24,26,28,30,31,32,33,40,41,42,43,44,45,46,47]){
      if(available.has(stance+offset))ids.add(stance+offset)
    }
    if(special)for(const id of arsenal.matrix[group[0][2]][stance].flat())ids.add(id)
  }
  const rows=[],parts=[]
  let offset=0
  for(const row of group){
    const end=offset+row[1]*(392+7*(row[10]??0))*4
    if(ids.has(row[0])){rows.push(row);if(raw)parts.push(raw.subarray(offset,end))}
    offset=end
  }
  if(raw)assert.equal(offset,raw.length)
  else parts.push(sharedMotion.bank(key,rows))
  assert.equal(rows.length,ids.size)
  // Keep the seven move sets local and independently decodable on first use.
  return {rows,special,data:deflateSync(Buffer.concat(parts),{level:2}).toString('base64')}
}
if(arsenal)arsenal.fieldMoves={
  dual:fieldMoves('dual',[2000,3000,4000],5010),katana:fieldMoves('katana',[2000,3000,4000],5003),
  common:fieldMoves('common',[0]),unarmed:fieldMoves('unarmed',[2000]),
  sword_b:fieldMoves('sword_b',[2000,3000]),sword:fieldMoves('sword',[0])
}
if(arsenal)arsenal.fieldWeapons=fieldWeapons.map(w=>{
  const moves=fieldMoves(w.key,[2000,3000,4000],w.special)
  arsenal.fieldMoves[w.key]=moves
  const row=moves.rows.find(r=>r[0]===w.special)
  assert.equal(row[5],'武技',w.key)
  return {...w,art:row[6].split(' · ')[0],icon:emblem(w.key),artIcon:emblem(w.key,true)}
})
if(arsenal&&process.argv.includes('--verify')){
  for(const [key,{special,data,rows}] of Object.entries(arsenal.fieldMoves)){
    if(!special)continue
    const raw=unzlibSync(Buffer.from(data,'base64'))
    const pack=unpack(rows,new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4))
    if(key==='kama'){
      // Check the smaller regular dojo bank independently of the full rack.
      for(const id of [5211,1020,1160,1161,1162,1163,...order.flatMap(n=>[n,n+20,n+24,n+26,n+28])])
        assert.ok(pack.get(id)?.weapon,'Missing dojo P1400 motion '+id)
    }
    for(const stance of order){
      const kit=makeKit(arsenal,key,pack,stance,special,false)
      assert.ok(pack.has(stance)&&pack.has(2061),key)
      for(const type of ['light','heavy']){
        for(const [index,id] of kit.table[stance][Number(type==='heavy')].entries()){
          const move=nextCut(kit,type,index)
          assert.equal(move.id,id,key)
          assert.ok(strikeTiming(move).charted,key+'/'+id)
        }
      }
      assert.equal(nextCut(kit,'study',1).id,special,key)
      assert.ok(strikeTiming(kit.special).charted,key+'/'+special)
    }
  }
}
const script=combatImports(['const armoryCatalog='+JSON.stringify(arsenal).replaceAll('<','\\u003c'),source('gear-study.js'),source('../emberfall/surface.js'),cast,'const atlasData='+JSON.stringify(atlases).replaceAll('<','\\u003c'),'const spellBank='+JSON.stringify(bank).replaceAll('<','\\u003c'),source('surfaces.js'),scene,source('ninja.js'),source('mantle.js'),source('cues.js'),source('optics.js'),raid,source('battle.js').replace('/* FRONT_INPUT */',()=>source('../front/controls.js')),source('play.js'),source('curve-editor.js'),source('workshop.js')].join('\n'))
// Sources share one browser module. Reject duplicate bindings before writing the candidate.
const syntax=spawnSync(process.execPath,['--input-type=module','--check'],{input:script,encoding:'utf8',windowsHide:true})
if(syntax.status!==0)throw syntax.error??Error(syntax.stderr.slice(-1000))
const html=source('page.html').replace('IMPORTS',()=>JSON.stringify({imports})).replace('MODULE',()=>script)
// Standalone local interaction review. Never replace the ordinary lab candidate.
if(process.argv.includes('--journey')){
  if(!castData.dojoHud)throw new Error('The local sword dojo data is required')
  const bridge=source('../../src/web/journey/dojo.js')
  const page=source('page.html').replace('IMPORTS',()=>JSON.stringify({imports}))
    .replace('MODULE',()=>bridge+'\n'+script)
  writeFileSync('../../dist/journey-dojo.html',page)
  process.exit(0)
}
const output='candidate/index.html'
const direct='candidate/battle.html'
const entry='<!doctype html><meta charset="utf-8"><title>引火 · 十人战场</title><script>location.replace("index.html#battle")</script>'
const raidFile='candidate/raid.html',dojoFile='candidate/kenjutsu.html'
const raidEntry=entry.replace('#battle','#raid').replace('引火 · 十人战场','剑术道馆')
const dojoEntry=raidEntry.replace('#raid','#kenjutsu')
const classicFile='candidate/kenjutsu-classic.html'
const classicEntry=dojoEntry.replace('index.html#kenjutsu','index.html?sound=classic#kenjutsu')
const kaykitFile='candidate/kenjutsu-kaykit.html'
const kaykitEntry=dojoEntry.replace('index.html#kenjutsu','index.html?motion=kaykit#kenjutsu')
const studyFile='candidate/combat-study.html'
let study
if(castData.dojoHud){
  const glb=readFileSync(process.env.COMBAT_STUDY?resolve(process.env.COMBAT_STUDY,'KayKit/Knight.glb'):'dojo-local/KayKit-Knight.glb')
  assert.equal(createHash('sha256').update(glb).digest('hex'),'60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168')
  const addon=path=>source('node_modules/three/examples/jsm/'+path)
  const extra={...threeImports,loader:url(addon('loaders/GLTFLoader.js').replaceAll('../utils/','utils/'))}
  for(const file of ['utils/BufferGeometryUtils.js','utils/SkeletonUtils.js'])extra[file]=url(addon(file))
  study=source('combat-study.html.in').replace('IMPORTS',()=>JSON.stringify({imports:extra})).replace('KNIGHT_GLB',()=>glb.toString('base64'))
}
if(process.argv.includes('--serve-arsenal')){
  if(!sharedMotion)throw Error('The local shared motion index is required')
  const service=await sharedMotion.serve(html)
  console.log(service.url+'index.html?armory=1#kenjutsu')
  process.once('SIGINT',service.close)
  process.once('SIGTERM',service.close)
  await new Promise(resolve=>process.once('beforeExit',resolve))
  process.exit(0)
}
if(arsenal){
  const verify=process.argv.includes('--verify')
  const menu=dojoEntry.replace('index.html#kenjutsu','index.html?armory=1#kenjutsu')
  const kamaEntry=menu.replace('armory=1','armory=kama')
  if(!verify){
    mkdirSync('candidate/arsenal',{recursive:true})
    writeFileSync('candidate/arsenal.html',menu)
    writeFileSync('candidate/kama.html',kamaEntry)
  }else{
    assert.equal(read('candidate/arsenal.html'),menu)
    assert.equal(read('candidate/kama.html'),kamaEntry)
  }
  const sha=b=>createHash('sha256').update(b).digest('hex')
  for(const [group,digest] of Object.entries(arsenal.hashes)){
    assert.match(group,/^[a-z_]+$/)
    const path='arsenal/'+group+'.js',file='candidate/'+path
    const src=sharedMotion?sharedMotion.bank(group):readFileSync('dojo-local/'+path)
    assert.equal(sha(src),digest,group)
    if(verify)assert.equal(sha(readFileSync(file)),digest,group)
    else if(!existsSync(file)||sha(readFileSync(file))!==digest)writeFileSync(file,src)
  }
}
if(process.argv.includes('--verify')){
  if(castData.dojoHud)assert.equal(read(classicFile),classicEntry)
  if(study&&(read(studyFile)!==study||read(kaykitFile)!==kaykitEntry))throw Error('Rebuild the KayKit study')
  if(read(output)!==html||(castData.sounds&&(read(direct)!==entry||read(raidFile)!==raidEntry||read(dojoFile)!==dojoEntry)))throw Error('Rebuild the lab with npm run build')
  console.log('Lab matches sources and pinned package')
}else{
  mkdirSync('candidate',{recursive:true})
  if(castData.dojoHud)writeFileSync(classicFile,classicEntry)
  if(study){writeFileSync(studyFile,study);writeFileSync(kaykitFile,kaykitEntry)}
  writeFileSync(output,html)
  if(castData.sounds){writeFileSync(direct,entry);writeFileSync(raidFile,raidEntry);writeFileSync(dojoFile,dojoEntry)}
}

// Register existing private conversion outputs by reference only. No game data in the package.
import {library,libraryRoot} from '@astra/resource-kit'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const repo=library(libraryRoot(root))
const dest=join(root,'resources.lock.json')
const local='labs/elements/dojo-local/'
const source=local+'arsenal/'
const version='1.0.0'
function register(id,file,expected,options={}){
  assert.match(expected,/^[a-f0-9]{64}$/)
  return repo.register({id,version,path:join(root,file),expected,scope:'local',reference:true,
    origin:'Taikou3d / MotionTransfer 955e0c5d36a1 / '+id,license:'local research and prototype only',...options})
}
const catalog=register('animation/dojo/catalog',source+'catalog.json','fcccf38b9c48562337087cd7536d053274ee5260f565d43124d8acef632cc922')
const meta=JSON.parse(repo.get(repo.lock([catalog]),catalog.id))
const groups=Object.entries(meta.groups)
assert.equal(groups.length,20)
assert.equal(groups.reduce((sum,[,rows])=>sum+rows.length,0),2524)
const pins=[catalog]
for(const [group,rows] of groups){
  assert.match(group,/^[a-z_]+$/)
  let offset=0
  const segments=rows.map(([id,n,pack,,,,,,,,weapon=0])=>{
    assert.equal(weapon,group==='kama'?33:0)
    const bytes=n*(56+weapon)*7*4,start=offset
    offset+=bytes
    return {name:pack+'-'+id,start,bytes}
  })
  pins.push(register('animation/dojo/'+group,source+group+'.js',meta.hashes[group],
    {codec:'script-deflate',decodedBytes:offset,segments,deps:[catalog]}))
}
const sound=JSON.parse(readFileSync(join(root,local+'nioh/manifest.json')))
assert.equal(sound.catalogSHA256,catalog.sha256,'Sound catalog mismatch')
const extra=[
  ['animation/front/mixed','labs/front/assets.json','5df8d0e262c1b7df815dc285872f461a264208033424d89d0de067a925136bfc'],
  ['animation/emberfall/mixed','labs/emberfall/cast.json','b68b21a3fe05d36ab0fd2594498335af6723a7cedffe22f9f69d4affba92c966'],
  ['characters/study/knight',local+'KayKit-Knight.glb','60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168'],
  ['animation/study/cat',local+'cat-motion.json','23e87de5e937a08b0c79565734436bd02be272a42024539aea0b9c681fbaab2a'],
  ['animation/study/kaykit',local+'kaykit-motion.json','01dbfb281db5dea3cc6bbfe6c0705a0a3445d6ed8117cbd4f4324247593bc287']
]
for(const row of extra)pins.push(register(...row))
const lock=repo.lock(pins)
if(existsSync(dest))assert.deepEqual(JSON.parse(readFileSync(dest)),lock,'Existing lock differs. Review versions before changing it.')
else writeFileSync(dest,JSON.stringify(lock,null,2)+'\n',{flag:'wx'})
console.log(repo.check(lock))
console.log('Sound catalog binding verified')

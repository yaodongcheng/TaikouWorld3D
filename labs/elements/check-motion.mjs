import {register} from 'node:module'
register('../../tools/combat-loader.mjs',{parentURL:import.meta.url,data:{lab:true}})
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inflateSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {library,libraryRoot,sha256} from '@astra/resource-kit'
import {skeleton,splitTracks,previewFrame} from '@astra/resource-kit/motion'
import {samplePose,rootDelta} from '@astra/engine/animation'
import {motionSource} from './resource-bridge.mjs'
import {actorRig} from '../../tools/dojo-groups.mjs'
const {unpack}=await import('../../src/combat/armory.mjs')
const {createKamaRig,previewKama}=await import('../../src/combat/kama.mjs')

const {bank,catalog,index}=motionSource()
if(process.argv[2]==='search'){
  const hits=index.search(process.argv.slice(3).join(' '))
  console.log(hits.length,'matches')
  console.table(hits.slice(0,50).map(({key,label,frames,fps,loop,pair})=>({key,label,frames,fps,loop,weapon:pair?.id})))
  process.exit(0)
}
const local=path=>readFileSync(new URL(path,import.meta.url))
const lock=JSON.parse(local('../../resources.lock.json'))
const repo=library(libraryRoot(fileURLToPath(new URL('../../',import.meta.url)))),load=id=>JSON.parse(repo.get(lock,id))
const front=load('animation/front/mixed'),ember=load('animation/emberfall/mixed')
function floats(b){return new Float32Array(Uint8Array.from(b).buffer)}
for(const actor of [front,ember]){
  assert.deepEqual(skeleton({parents:actor.parents,bind:floats(Buffer.from(actor.bind,'base64')),unit:1,up:'Y'}),actorRig)
}
assert.equal(Object.keys(front.clips).length,318)
assert.equal(Object.keys(ember.army).length,14)
const converted=load('animation/study/kaykit')
assert.equal(converted.sha256,sha256(repo.get(lock,'characters/study/knight')))
for(const c of Object.values(converted.clips)){
  const data=floats(Buffer.from(c.data,'base64'))
  assert.equal(data.length,c.n*392)
  assert.ok(data.every(Number.isFinite))
}
const clips=index.search()
assert.equal(clips.length,2524)
const outside=clips.filter(c=>c.outside.length)
console.log('Clips',clips.length,'source marker warnings',outside.length,'KayKit',Object.keys(converted.clips).length)
const sound=JSON.parse(local('dojo-local/nioh/manifest.json'))
assert.equal(sound.catalogSHA256,sha256(repo.get(lock,'animation/dojo/catalog')))
function legacy(key){
  const bytes=local('dojo-local/arsenal/'+key+'.js')
  return inflateSync(Buffer.from(bytes.toString().split('"')[1],'base64'))
}
const world=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../../tools/world-motion.mjs',import.meta.url))]))
for(const key of ['common','kama']){
  const rows=catalog.groups[key],all=bank(key,rows)
  assert.deepEqual(all,legacy(key))
  const dojo=unpack(rows,floats(all))
  let offset=0,total=0
  for(const row of rows){
    const [id,n,pack]=row
    const c=index.find('dojo/'+pack+'/'+id)
    const size=n*(56+(row[10]??0))*28
    const raw=all.subarray(offset,offset+size)
    offset+=size
    if(key==='common'&&![0,30].includes(id))continue
    const t=splitTracks(c,raw,actorRig,[0,2]),old=dojo.get(id)
    assert.deepEqual(t.pose,old.data)
    assert.deepEqual(t.root,old.root)
    assert.deepEqual(t.weapon,old.weapon)
    total+=n
    if(key==='common'){
      assert.deepEqual(raw,Buffer.from(world[id].data,'base64'))
      assert.equal(world[id].n,n)
      const last=previewFrame(samplePose,c,t,n-1),first=previewFrame(samplePose,c,t,0)
      const seam=previewFrame(samplePose,c,t,n-.5)
      assert.deepEqual(seam.pose,samplePose(new Float32Array(392),old.data,n,n-.5,true))
      assert.deepEqual(previewFrame(samplePose,c,t,n).pose,first.pose)
      const delta=rootDelta(new Float32Array(2),t.root,0,n-1)
      console.log('3661',id,n,'root XZ',Array.from(delta),'first/last max component',Math.max(...first.pose.map((x,i)=>Math.abs(x-last.pose[i]))))
    }else{
      const track=sound.tracks[pack+'/'+id]
      if(track)assert.ok(track.every(([f])=>f>=0&&f<n))
      if(![2000,5211].includes(id))continue
      const rig=createKamaRig(front.parents,dojo)
      let maxGrip=0,minWeight=Infinity
      for(let f=0;f<n;f++){
        const pair=previewFrame(samplePose,c,t,f)
        assert.deepEqual(pair.pose,old.data.subarray(f*392,(f+1)*392))
        assert.deepEqual(pair.weapon,old.weapon.subarray(f*231,(f+1)*231))
        previewKama(rig,null,old,f)
        const grip=rig.right.clone().setFromMatrixPosition(rig.joints[10])
        maxGrip=Math.max(maxGrip,grip.distanceTo(rig.right))
        minWeight=Math.min(minWeight,rig.ball.y)
        assert.ok(Number.isFinite(maxGrip)&&Number.isFinite(minWeight)&&rig.left.toArray().every(Number.isFinite))
      }
      if(id===5211)assert.deepEqual(track.map(([f])=>f),[4,4,10,23,23,33])
      console.log('3673',id,n,{maxGrip,minWeight,cues:track?.length??0,rootXZ:Array.from(t.root.slice(-2))})
    }
  }
  assert.equal(offset,all.length)
  console.log(key,'frames verified',total)
}
assert.equal(index.search().filter(c=>c.pair).length,198)
const pair=index.select(lock,['dojo/3673/2000','dojo/3673/5211'])
assert.throws(()=>repo.backup(pair.lock,'unused',pair.ids),/Restricted source/)
console.log('Local motion checks OK')
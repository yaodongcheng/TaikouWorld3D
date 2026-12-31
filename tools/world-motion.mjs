// Local-only map selection. The independent dojo entry locks the same build tool.
import {motionIndex} from '@astra/resource-kit/motion'
import {dojoGroups} from './dojo-groups.mjs'
import {library,libraryRoot,sha256} from '@astra/resource-kit'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'

const root=fileURLToPath(new URL('../',import.meta.url))
const repo=library(libraryRoot(root))
const lock=JSON.parse(readFileSync(join(root,'resources.lock.json')))
const id='animation/dojo/common'
const catalog=JSON.parse(repo.get(lock,'animation/dojo/catalog'))
const rows=catalog.groups.common.filter(r=>r[2]===3661&&[0,30].includes(r[0]))
assert.deepEqual(rows.map(r=>r.slice(0,3)),[[0,100,3661],[30,71,3661]])
const index=motionIndex(dojoGroups(catalog,lock,sha256))
const selected=index.select(lock,['dojo/3661/0','dojo/3661/30'])
const data=repo.get(selected.lock,id)
let cursor=0
const clips={}
for(const [key,n] of rows){
  const stop=cursor+n*56*7*4
  clips[key]={n,data:data.subarray(cursor,stop).toString('base64')}
  cursor=stop
}
assert.equal(cursor,data.length)
if(process.argv.includes('--field')){
  const key='animation/dojo/katana'
  const selection=index.select(lock,['dojo/3664/5003'])
  const data=repo.get(selection.lock,key)
  assert.equal(data.length,61*56*7*4)
  clips[5003]={n:61,data:data.toString('base64')}
}
if(process.argv.includes('--life')){
  // Selected at build time against the same local catalog and rig as the dojo.
  for(const [group,pack,ids] of [['common',3661,[10,20,150]],['katana',3664,[1006]],['archery',3661,[20000,20001,20002]]]){
    // Astra general-1.1.4 A-6F947710B89470BD, jp56. Use the hash-locked
    // equivalent of its first 137 samples, without the duplicated GLB end key.
    if(group==='common')assert.ok(catalog.groups[group].some(([id,n,p])=>p===3661&&id===150&&n===137))
    const subset=index.select(lock,ids.map(n=>'dojo/'+pack+'/'+n))
    const raw=repo.get(subset.lock,'animation/dojo/'+group)
    let offset=0
    for(const [id,n,p] of catalog.groups[group])if(p===pack&&ids.includes(id)){
      const end=offset+n*56*7*4
      clips[id]={n,data:raw.subarray(offset,end).toString('base64')}
      offset=end
    }
    assert.equal(offset,raw.length)
    for(const id of ids)assert.ok(clips[id])
    if(group==='common')assert.equal(sha256(Buffer.from(clips[150].data,'base64')),
      '2cae7df870565e01354fe41cdc77bfa5c86fdf2d70d922994287e3795c1976bf')
  }
}
process.stdout.write(JSON.stringify(clips))
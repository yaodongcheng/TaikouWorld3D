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
process.stdout.write(JSON.stringify(clips))
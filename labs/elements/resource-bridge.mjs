import {motionIndex} from '@astra/resource-kit/motion'
import {dojoGroups} from '../../tools/dojo-groups.mjs'
import {library,libraryRoot,sha256} from '@astra/resource-kit'
import {preview} from '@astra/resource-kit/preview'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'

const root=fileURLToPath(new URL('../../',import.meta.url))
const path=join(root,'resources.lock.json')
const prefix='animation/dojo/'
export function motionSource(){
  const repo=library(libraryRoot(root))
  const lock=JSON.parse(readFileSync(path))
  const catalog=JSON.parse(repo.get(lock,prefix+'catalog'))
  const index=motionIndex(dojoGroups(catalog,lock,sha256))
  function bank(key,rows){
    const id=prefix+key
    const selected=rows?index.select(lock,rows.map(([clip,,pack])=>'dojo/'+pack+'/'+clip)).lock:lock
    if(rows&&!selected.resources.find(r=>r.id===id)?.select)throw Error('Wrong motion group '+key)
    const bytes=repo.get(selected,id)
    if(rows)assert.equal(bytes.length,rows.reduce((n,r)=>n+r[1]*(56+(r[10]??0))*28,0))
    return bytes
  }
  function serve(html){
    return preview(repo,lock,{pages:{'index.html':html},resources:Object.fromEntries(
      Object.keys(catalog.groups).map(key=>['arsenal/'+key+'.js',prefix+key]))})
  }
  return {catalog,bank,serve,index}
}
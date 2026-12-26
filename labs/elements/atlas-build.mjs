import {readdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createFlipbook} from '@astra/engine/flipbook'

export function checkAtlas(meta,png){
  assert.equal(meta.version,1)
  assert.match(meta.id,/^[a-z][a-z0-9_-]{0,47}$/)
  for(const k of ['source','author','license'])assert.ok(typeof meta[k]==='string'&&meta[k].trim(),k)
  assert.match(meta.sourceHash,/^[0-9a-f]{64}$/)
  assert.equal(meta.alpha,'straight')
  assert.equal(meta.colorSpace,'srgb')
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16),meta.width)
  assert.equal(png.readUInt32BE(20),meta.height)
  assert.equal(png[24],8)
  assert.equal(png[25],6)
  assert.ok(meta.width<=4096&&meta.height<=4096&&meta.padding>=2&&meta.fps<=240)
  assert.equal(createHash('sha256').update(png).digest('hex'),meta.sha256,'atlas hash '+meta.id)
  createFlipbook(meta)
}

export function readAtlases(dir='atlases'){
  const files=readdirSync(dir).sort(),seen=new Set(),entries=[]
  for(const file of files.filter(x=>x.endsWith('.json'))){
    const meta=JSON.parse(readFileSync(dir+'/'+file,'utf8'))
    assert.equal(meta.id+'.json',file)
    const png=readFileSync(dir+'/'+meta.id+'.png')
    checkAtlas(meta,png)
    assert.ok(!seen.has(meta.sha256),'duplicate atlas '+meta.id)
    seen.add(meta.sha256)
    entries.push({...meta,url:'data:image/png;base64,'+png.toString('base64')})
  }
  assert.equal(files.filter(f=>f.endsWith('.png')).length,entries.length,'unlisted PNG')
  return joinViews(entries)
}

// _low / _high are synchronized views of the parent simulation, never separate effects.
export function joinViews(entries){
  const base=new Map(entries.filter(e=>! /_(low|high)$/.test(e.id)).map(e=>[e.id,{...e}]))
  for(const entry of entries){
    const suffix=entry.id.match(/_(low|high)$/)
    if(!suffix)continue
    const primary=base.get(entry.id.slice(0,-suffix[0].length))
    assert.ok(primary,'missing primary view '+entry.id)
    for(const field of ['colorSpace','alpha','width','height','columns','rows','padding','frames','fps','loop'])
      assert.deepEqual(entry[field],primary[field],'incompatible '+field+' '+entry.id)
    primary[suffix[1]]=entry
  }
  for(const entry of base.values())assert.equal(!!entry.low,!!entry.high,'incomplete views '+entry.id)
  return [...base.values()]
}

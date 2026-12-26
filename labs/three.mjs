// Invoked from each lab's root. Never resolve Three.js from a parent project.
import {readFileSync,realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=p=>readFileSync(p,'utf8')
const url=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64')
// r188 splits core and renderer. A data URL has no base for relative imports.
const three='node_modules/three'
assert.equal(realpathSync(three),resolve(three))
const threeVersion=JSON.parse(read('package-lock.json')).packages['node_modules/three'].version
assert.equal(threeVersion,'0.188.0')
assert.equal(JSON.parse(read('package.json')).dependencies.three,threeVersion)
assert.equal(JSON.parse(read(three+'/package.json')).version,threeVersion)
function threeSource(name,expected){
  const file=three+'/build/'+name
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),expected,file)
  return read(file)
}
export const imports={}
imports['three/core']=url(threeSource('three.core.js','d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7'))
const renderer=threeSource('three.module.js','39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d')
imports.three=url('/*'+read(three+'/LICENSE')+'*/\n'+renderer.replaceAll("from './three.core.js'","from 'three/core'"))

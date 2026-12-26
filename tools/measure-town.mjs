// Measure geometry buffers without a GPU. No frame, screenshot or proxy material is rendered.
import {register} from 'node:module'
import {statSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const file=name=>fileURLToPath(new URL('../'+name,import.meta.url))
const arg=process.argv[2]
if(!arg){
  for(const mode of ['kiyosu','lane','valley']){
    const run=spawnSync(process.execPath,[file('tools/measure-town.mjs'),mode],{stdio:'inherit'})
    if(run.status!==0)process.exit(1)
  }
  process.exit(0)
}
if(!['kiyosu','lane','valley'].includes(arg))throw Error('Expected kiyosu, lane or valley')
globalThis.location={search:arg==='valley'?'?walk=valley':'?layout='+arg}
const moduleURL=new URL('../labs/elements/node_modules/three/build/three.module.js',import.meta.url)
const hook='export function resolve(name,ctx,next){return name==="three"?{url:'+JSON.stringify(moduleURL.href)+',shortCircuit:true}:next(name,ctx)}'
register('data:text/javascript,'+encodeURIComponent(hook),import.meta.url)
const T=await import(moduleURL.href)
const {townscape}=await import('../src/web/towns/machiya.mjs')
const {houses}=await import('../src/web/towns/plan.mjs')
const scene=new T.Scene(),texture=new T.Texture()
townscape(scene,texture)
const hashes=new Map()
let triangles=0,bytes=0,indexBytes=0,shop
for(const g of scene.children){
  let count=0
  for(const m of g.children){
    const geom=m.geometry
    count+=geom.index.count/3
    indexBytes+=geom.index.array.byteLength
    const hash=createHash('sha256')
    let n=0
    for(const attr of [...Object.values(geom.attributes),geom.index]){
      hash.update(attr.array)
      n+=attr.array.byteLength
    }
    hashes.set(hash.digest('hex'),n)
    bytes+=n
    geom.dispose()
  }
  if(g.name==='indigo'||g.name==='merchant')shop=count
  triangles+=count
}
const ground=JSON.parse(readFileSync(file('labs/front/mats.json')))
const maps=[['brown_mud_03','color'],['brown_mud_03','normal'],['forest_ground_04','color'],['rock_wall_03','color']]
const groundBytes=maps.reduce((n,[id,key])=>n+Buffer.from(ground[id][key].split(',').at(-1),'base64').length,0)
console.log(JSON.stringify({layout:arg,houses:houses.length,shop,triangles,bytes,indexBytes,
  uniqueBufferBytes:[...hashes.values()].reduce((a,b)=>a+b,0),groundBytes,craftBytes:statSync(file('assets/materials/kiyosu-craft.webp')).size}))

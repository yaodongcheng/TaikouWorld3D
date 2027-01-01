// Local preview only. Bake the verified Astra study into data, never ship its
// page, observer camera, UI or script. Sections below refer to that exact hash.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {join} from 'node:path'
import {createHeightField} from '@astra/engine/terrain'

const source=readFileSync(join(process.argv[2],'input/okehazama/field/index.html'))
const sha=createHash('sha256').update(source).digest('hex')
if(sha!=='1b58a85d3adc8ed0b8fa1da265115844e8ad97407e5fbb22a06796c4c5200e98')
  throw Error('Astra 今川大营版本变化，需重新核对地形、营具与织物')
const lines=source.toString().split('\n')
const part=(a,b)=>lines.slice(a-1,b).join('\n')
const study=runInNewContext(part(1629,1841)+'\nOKE',{atob,sceneLife:{hold:x=>x}})
const kit=runInNewContext(`
  const lean=false
  ${part(5210,5477)}
  ${part(2953,3180)}
  const w=workshop(1864,true),groups={}
  function make(k,box,build){
    const start=w.indices()
    build()
    groups[k]=[start,w.indices()-start]
  }
  passModels(make,w)
  {
    const {post,beam,rail,round,turn}=w
    let seed=999
    const r=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    ${part(2696,2696)}
    ${part(2749,2754)}
    ${part(2773,2781)}
    ${part(2815,2845)}
    ${part(3589,3599)}
  }
  ;({groups,storage:w.finish()})
`,{})
const {groups,storage}=kit
const [count,n]=new Uint32Array(storage,0,2)
const vertices=new Float32Array(storage,8,count*9),indices=new Uint32Array(storage,8+count*36,n)
const [east,north]=study.camp
// Look south from the approach, along the original lane to the two red flags.
// Local Three +X is west, +Z north, +Y up. No horizontal or vertical scaling.
const center=north+25,base=study.ground(east,center),span=72,size=2*span+1
const ground=(x,z)=>study.ground(east-x,center+z)-base
const land=study.paint(),heights=new Float32Array(size*size),mud=new Uint8Array(size*size)
const terrain=createHeightField({columns:size,rows:size,origin:[-span,-span],height(x,z){
  const i=(z+span)*size+x+span
  mud[i]=land.data[4*study.ix(east-x,center+z)]
  return heights[i]=ground(x,z)
}})
const items=[]
// 20 cm cells and 25 cm height bands. Keep the gap below awnings and the
// opening in the curtain. Small litter is decorative. Solids use the actual
// model triangles, including thin poles, rather than a radius per building.
const pitch=5,radius=34,width=radius*pitch*2
const masks=new Uint32Array(width*width)
const cell=x=>Math.floor((x+radius)*pitch)
function occupy(a,b,c){
  const x0=cell(Math.min(a[0],b[0],c[0])),x1=cell(Math.max(a[0],b[0],c[0]))
  const z0=cell(Math.min(a[1],b[1],c[1])),z1=cell(Math.max(a[1],b[1],c[1]))
  if(x1<0||z1<0||x0>=width||z0>=width)return
  // Subdivide long diagonals to avoid filling a rotated screen's bounding box.
  if(x1-x0>1||z1-z0>1){
    const mid=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2,(u[2]+v[2])/2]
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
    occupy(a,ab,ca);occupy(ab,b,bc);occupy(ca,bc,c);occupy(ab,bc,ca)
    return
  }
  for(let j=Math.max(0,z0);j<=Math.min(width-1,z1);j++)
    for(let i=Math.max(0,x0);i<=Math.min(width-1,x1);i++){
      const floor=terrain.heightAt((i+.5)/pitch-radius,(j+.5)/pitch-radius)
      const lo=Math.max(0,Math.floor(4*(Math.min(a[2],b[2],c[2])-floor)))
      const hi=Math.min(31,Math.floor(4*(Math.max(a[2],b[2],c[2])-floor)))
      for(let k=lo;k<=hi;k++)masks[j*width+i]|=1<<k
    }
}
for(const [key,u,v,degrees,s,d] of study.stage){
  const x=east-u,z=v-center
  if(Math.max(Math.abs(x),Math.abs(z))>span-4)continue
  const y=terrain.heightAt(x,z)+d,angle=degrees*Math.PI/180
  const [from,total]=groups[key]
  items.push([key,x,y,z,angle,s])
  if(Math.max(Math.abs(x),Math.abs(z))>radius+7||key==='jinTwigs'||key==='rushLitter')continue
  const co=s*Math.cos(angle),si=s*Math.sin(angle)
  function point(i){
    const j=indices[i]*9
    return [x-co*vertices[j]+si*vertices[j+1],z+si*vertices[j]+co*vertices[j+1],y+s*vertices[j+2]]
  }
  for(let i=from;i<from+total;i+=3)occupy(point(i),point(i+1),point(i+2))
}
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
process.stdout.write(JSON.stringify({sha,span,size,items,pitch,radius,groups,
  heights:encode(heights),mud:encode(mud),masks:encode(masks),
  vertices:encode(vertices),indices:encode(indices),cloth:part(4835,4863)}))

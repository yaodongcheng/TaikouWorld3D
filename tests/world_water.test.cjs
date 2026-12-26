const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const {runInNewContext}=require('node:vm')

// The offline page concatenates the map fragments in one module scope.
const source=readFileSync(require.resolve('../src/web/world/ocean.js'),'utf8')
const waterBanks=runInNewContext(source+'\nwaterBanks',{waterSurfaceGLSL:''})

test('rivers, lakes and seas share banks without introducing seams between water types',()=>{
  const types=[0,85,170,255,255, 85,170,255,255,255, 170,170,170,85,0]
  const survey=Uint8Array.from(types.flatMap(k=>[17,34,k]))
  const marks=Uint8Array.from(types.flatMap(()=>[19,70,255,0]))
  const original=survey.slice()
  waterBanks(survey,marks,5)
  assert.deepEqual(survey,original)
  assert.deepEqual(Array.from(marks.filter((_,i)=>i%4===3),v=>v-96),
    [0,5,10,12,10, 5,7,12,7,5, 10,12,10,5,0])
  for(let i=0;i<marks.length;i+=4)assert.deepEqual([...marks.slice(i,i+3)],[19,70,255])
})

test('the actual survey has inland lake depth independent of the ocean current atlas',()=>{
  // surfaceTextures stores the delta-coded survey after the RGB overview.
  const stride=3960*3
  const survey=gunzipSync(readFileSync(require.resolve('../assets/world/surface/far.gz'))).subarray(stride*2520)
  assert.equal(survey.length,3960*2520*3)
  for(let row=0;row<survey.length;row+=stride)
    for(let j=row+5;j<row+stride;j+=3)survey[j]+=survey[j-3]
  const marks=new Uint8Array(3960*2520*4)
  waterBanks(survey,marks,3960)
  let shallows=0,deep=0
  for(let i=0;i<marks.length/4;i++){
    if(survey[3*i+2]!==170)continue
    const depth=marks[4*i+3]-96
    if(depth===5)shallows++
    if(depth>=90)deep++
  }
  assert.ok(shallows>0&&deep>0)
})

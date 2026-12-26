const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const code=readFileSync(require.resolve('../src/web/career/volume.js'),'utf8')
const {volumeLeaf,volumeBinding,volumeWriting,paperBands}=runInNewContext(code+'\n;({volumeLeaf,volumeBinding,volumeWriting,paperBands})')
const close=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)

test('Right-bound leaf opens to the right, with illustration facing up only at the end',()=>{
 const pose=volumeLeaf()
 for(const [a,sign] of [[0,-1],[Math.PI,1]]){
  const m=pose(a)
  close(m[0],7.64)
  close(m.at(-10),7.64+sign*15.22)
  close(m.at(-8),1.067+sign*.017)
  close(m.at(-5),sign)
  close(m[6],0);close(m.at(-4),1)
 }
 const m=pose(Math.PI/2)
 assert.ok(m.at(-10)<m[0]&&m.at(-8)>14)
})

test('Arc length, unit normals, UVs and page width survive reversal',()=>{
 const pose=volumeLeaf(),half=pose(Math.PI/2).slice()
 for(let frame=0;frame<=120;frame++){
  const points=pose(frame*Math.PI/120)
  let arc=0
  for(let i=0;i<points.length;i+=20){
   const [x,y,z,nx,ny,nz,u,v]=points.subarray(i,i+8)
   close(Math.hypot(nx,ny,nz),1)
   close(y,-9.91);close(points[i+11],9.91)
   close(points[i+10],x);close(points[i+12],z)
   close(points[i+16],u);close(v,0);close(points[i+17],1)
   if(i>0){
    assert.ok(u>points[i-14])
    arc+=Math.hypot(x-points[i-20],z-points[i-18])
   }
  }
  close(arc,15.22,.015)
 }
 assert.deepEqual(pose(Math.PI/2),half)
})

test('The label, cover and cords rotate with the upper signatures, the writing stays down',()=>{
 const mesh=volumeBinding()
 assert.equal(mesh.length%30,0)
 const movable=new Set(),fixed=new Set()
 for(let i=0;i<mesh.length;i+=10){
  const data=mesh.subarray(i,i+10)
  assert.ok(data.every(Number.isFinite))
  ;(data[9]===1?movable:fixed).add(data[8])
 }
 for(const m of [1,7,8])assert.ok(movable.has(m)&&!fixed.has(m))
 assert.ok(fixed.has(0)&&!movable.has(0))
 assert.ok(!fixed.has(2)&&!movable.has(2))
 const paper=volumeWriting()
 for(let i=0;i<paper.length;i+=10){
  assert.equal(paper[i+8],2)
  assert.equal(paper[i+9],0)
  close(paper[i],(paper[i+6]-.5)*15.21)
  close(paper[i+2],.994)
 }
})

test('Instanced strips share the same material coordinates along every joint',()=>{
 assert.ok(paperBands>=64)
 for(const strip of [volumeWriting(),volumeLeaf()(1.28)]){
  for(let i=0;i<strip.length;i+=20){
   close(strip[i+6],strip[i+16])
   assert.equal(strip[i+7],0)
   assert.equal(strip[i+17],1)
   for(let row=1;row<paperBands;row++){
    assert.equal((row-1+strip[i+17])/paperBands,(row+strip[i+7])/paperBands)
   }
  }
 }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {approach} from '../src/web/life/okehazama.mjs'
import {melee,fighter} from '../src/combat/melee.mjs'
import {viewClearance} from '../src/combat/spatial.mjs'
import {readFileSync} from 'node:fs'

function curtain(){
  const encode=a=>Buffer.from(a.buffer).toString('base64')
  const span=32,size=65,pitch=5,radius=30,width=2*pitch*radius
  const heights=Float32Array.from({length:size*size},(_,i)=>(Math.floor(i/size)-span)*.1)
  const mask=new Uint32Array(width**2)
  for(let j=-12;j<=12;j++)mask[(width/2+j)*width+width/2]=255
  return approach({span,size,pitch,radius,heights:encode(heights),masks:encode(mask)})
}
test('坡面高差、幕墙挡刀、弓弧越幕、相机避障与贴地移动',()=>{
  const s=curtain()
  assert.ok(Math.abs(s.height(-2,3.5)-.35)<1e-5)
  const a={x:-3,z:0},b={x:3,z:0}
  assert.equal(s.clear(a,b),false)
  assert.equal(s.clear(a,b,5),true)
  assert.equal(s.blocked(0,0),true)
  assert.equal(s.blocked(0,4),false)
  assert.ok(viewClearance((x,z,r,y)=>s.occluded(x,z,y,r))([-2,0,1.3],[1,0],4)<2)
  assert.equal(viewClearance((x,z,r,y)=>s.occluded(x,z,y,r))([-2,0,3.3],[1,0,0],4),4)
  assert.ok(!s.blocked(s.place(0,0).x,s.place(0,0).z))
  const actor=fighter('a',1,-.5,0,5),front={actors:[actor]}
  for(let i=0;i<35;i++)melee(front,{x:1,y:0},1/60,{contacts(){},site:s})
  assert.ok(actor.x<0&&!s.blocked(actor.x,-actor.y))
})
test('营幕近身锁定不会把相机抬上帐顶，俯视、开阔地和敌我视线不变',()=>{
  const site=curtain(),origin=[-1,0,0]
  const view={center:[-1,0,1.36],eye:[-.5,0,6],shortening:4,yaw:Math.PI}
  const high=structuredClone(view),free={...structuredClone(view),shortening:0}
  site.frameView(high,origin,true)
  assert.deepEqual(high,view)
  site.frameView(free,origin,false)
  assert.deepEqual(free.eye,view.eye)
  site.frameView(view,origin,false)
  assert.ok(view.eye[0]>2.5&&view.eye[2]<3.6)
  assert.equal(site.clear({x:-1,z:0},{x:1,z:0}),false)
})
test('士兵沿可通行网格绕过屏障，不被推挤穿幕',()=>{
  const site=curtain(),a={x:-3,z:0}
  assert.deepEqual(site.slide(-1,0,1,0),{x:-1,z:0})
  for(let i=0;i<200;i++){
    const next=site.steer(a,a.x,a.z,3,0,i)
    const d=Math.max(.1,Math.hypot(next.x-a.x,next.z-a.z))
    Object.assign(a,site.slide(a.x,a.z,a.x+.1*(next.x-a.x)/d,a.z+.1*(next.z-a.z)/d))
    assert.ok(!site.blocked(a.x,a.z))
    if(Math.hypot(a.x-3,a.z)<.3)break
  }
  assert.ok(Math.hypot(a.x-3,a.z)<.3)
})
if(process.env.OKE_FIELD)test('阵门开放、侧幕遮挡、三维地表和战场存档同坐标',()=>{
  const site=approach(JSON.parse(readFileSync(process.env.OKE_FIELD)))
  assert.ok(site.height(0,-20)-site.height(0,24)>3)
  assert.ok(site.data.items.some(([k])=>k==='jinPavilion'))
  assert.ok(site.clear({x:0,z:-11},{x:0,z:-16}))
  assert.ok(!site.clear({x:-8,z:-11},{x:-8,z:-16}))
  if(process.env.OKE_SAVE){
    const save=JSON.parse(readFileSync(process.env.OKE_SAVE))
    const {actors,army}=JSON.parse(save.world).field.front
    for(const a of actors)assert.ok(!site.blocked(a.x,-a.y),a.id)
    for(const a of army.ranks)if(a.active)assert.ok(!site.blocked(a.x,a.z),a.pid)
    assert.ok(army.contacts>0)
  }
})

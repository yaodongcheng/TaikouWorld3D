const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const {travelRoutes,journey}=require('../src/web/world/travel.js')
const groundPoint=require('../src/web/world/campaign.js')
const mapSites=require('../src/web/world/settlements.js')
const roster=mapSites(require('../assets/world/world.json').places,require('../assets/world/settlements-1560.json'))
const load=file=>gunzipSync(readFileSync(__dirname+'/../assets/world/'+file+'.gz'))
const surface=load('surface/far').subarray(3960*2520*3)
for(let i=3;i<surface.length;i++)if(i%(3960*3)>=3)surface[i]+=surface[i-3]
const roads=load('fields').subarray(2200*1400*6)
for(let i=0;i<roads.length;i+=3){
  roads[i+2]=roads[i]&2
  roads[i]&=1
}
const strokes=load('main-roads')
const main=strokes.subarray(64,64+3960*2520)
const key=p=>Math.floor(p.y*9)*3960+Math.floor(p.x*9)
const grid=travelRoutes(surface,roads,roster,main)
const gate=i=>grid.landing(roster[i-1])
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
test('domestic landings lie outside buildings, overseas map cannot be walked to',()=>{
  for(const s of roster){
    const p=grid.landing(s)
    if(s.chart){assert.equal(p,null);continue}
    assert.ok(grid.at(p.x,p.y)&&!grid.afloat(p.x,p.y))
    assert.equal(grid.at(s.x,s.y),0)
  }
})
test('Kiyosu to Okazaki, including a mapped river crossing without diagonal corner cuts',()=>{
  let bridges=0
  for(const [a,b] of [[81,206],[206,82],[82,205],[205,78],[81,78],[78,81]]){
    const path=grid.plan(gate(a),gate(b))
    assert.ok(path?.length)
    assert.deepEqual(path.at(-1),gate(b))
    let prev=gate(a)
    for(const p of path){
      assert.ok(grid.at(p.x,p.y))
      assert.ok(grid.at(p.x,prev.y)&&grid.at(prev.x,p.y))
      const k=Math.floor(p.y*9)*3960+Math.floor(p.x*9)
      assert.ok(surface[k*3+2]<=85)
      if(surface[k*3+2]===85){
        assert.ok(main[k]||roads[3*(Math.floor(p.y*5)*2200+Math.floor(p.x*5))])
        bridges++
      }
      prev=p
    }
  }
  assert.ok(bridges>0)
  assert.equal(grid.plan(gate(81),{x:-1,y:0}),null)
})
test('JapanMap strokes are preferred over both old links and bare terrain',()=>{
  const old=travelRoutes(surface,roads,roster,new Uint8Array(main.length))
  const share=g=>{
    const path=g.plan(gate(81),gate(78))
    return path.filter(p=>main[key(p)]).length/path.length
  }
  assert.ok(share(grid)>.5&&share(grid)>share(old)+.20)
  const mask=strokes.subarray(64+main.length)
  let land=0,sea=0
  for(let i=0;i<main.length;i++){
    if(mask[i*2]>100&&main[i])land++
    if(mask[i*2+1]>60&&surface[3*i+2]===255)sea++
  }
  assert.ok(land>40000&&sea>1000)
})
test('sail to a clicked point in Ise Bay, reroute afloat and return to shore',()=>{
  const bay={x:239.5,y:189.5}
  assert.equal(surface[key(bay)*3+2],255)
  for(const mounted of [false,true]){
    const trip=journey(gate(81),grid.afloat),p=trip.actor
    p.mounted=mounted
    trip.set(grid.plan(p,bay),{name:'bay'})
    assert.ok(!p.sailing&&p.waterLeft>0)
    const eta=trip.eta()
    trip.advance(eta-.2)
    assert.ok(p.sailing)
    near(trip.eta(),.2)
    trip.advance(.3)
    assert.ok(p.sailing&&!p.goal)
    near(p.x,bay.x);near(p.y,bay.y)
    trip.set(grid.plan(p,gate(81)),{id:81})
    trip.advance(.2)
    assert.ok(p.sailing)
    trip.set(grid.plan(p,gate(82)),{id:82})
    trip.advance(trip.eta()+.01)
    assert.ok(!p.sailing&&!p.goal)
    assert.equal(p.mounted,mounted)
    near(p.x,gate(82).x);near(p.y,gate(82).y)
  }
})
test('unmarked rivers, lakes and sea require boats even near road marks',()=>{
  for(const kind of [85,170,255]){
    const map=new Uint8Array(9*9*3),main=new Uint8Array(81)
    for(let i=0;i<9;i++)map[(9*i+4)*3+2]=kind
    if(kind!==85)main.fill(1,36,45)
    const start={x:1.5/9,y:.5},end={x:7.5/9,y:.5}
    const g=travelRoutes(map,new Uint8Array(75),[],main,1,1)
    const run=journey(start,g.afloat),p=run.actor
    run.set(g.plan(start,end),{id:1})
    near(p.waterLeft,1/9)
    const eta=run.eta()
    run.advance(eta/2)
    assert.ok(p.sailing)
    near(p.x,.5)
    p.paused=true;run.advance(10);near(p.x,.5)
    p.paused=false;run.advance(eta/2+.01)
    assert.ok(!p.sailing&&!p.goal)
    near(p.x,end.x)
  }
})
test('both road crossings at the Ise Bay mouth stay fordable on foot and on horseback',()=>{
  const cell=(x,y)=>({x:(x+.5)/9,y:(y+.5)/9})
  const left=cell(2136,1686),right=cell(2156,1689)
  for(const mounted of [false,true]){
    const [a,b]=mounted?[left,right]:[right,left]
    const path=grid.plan(a,b)
    const crossing=path.filter(p=>grid.ford(p.x,p.y))
    assert.ok(crossing.some(p=>p.x<238.5)&&crossing.some(p=>p.x>238.5))
    const trip=journey(a,grid.afloat)
    trip.actor.mounted=mounted
    trip.set(path,{id:1})
    assert.equal(trip.actor.waterLeft,0)
    trip.advance(trip.eta()+.01)
    assert.equal(trip.actor.arrived.id,1)
    assert.equal(trip.actor.mounted,mounted)
  }
  let fords=0
  for(let k=0;k<main.length;k++){
    if(!main[k]||!surface[k*3+2])continue
    const p=cell(k%3960,Math.floor(k/3960))
    const river=surface[k*3+2]===85
    assert.equal(grid.ford(p.x,p.y),river)
    assert.equal(grid.afloat(p.x,p.y),!river)
    if(river)fords++
  }
  assert.ok(fords>0)
})
test('all 270 domestic landings are reachable from Kiyosu with automatic transfers',()=>{
  let visited=0
  for(const site of roster){
    if(site.chart)continue
    const trip=journey(gate(81),grid.afloat),p=trip.actor
    const dest=grid.landing(site)
    const path=grid.plan(p,dest)
    assert.ok(path,site.name)
    trip.set(path,{id:site.id})
    trip.advance(trip.eta()+.01)
    assert.equal(p.arrived?.id,site.id)
    assert.ok(!p.sailing)
    near(p.x,dest.x);near(p.y,dest.y)
    visited++
  }
  assert.equal(visited,270)
})
test('changing pace, pausing and rerouting preserve position and stop exactly on arrival',()=>{
  const run=journey({x:0,y:0}),p=run.actor
  run.set([{x:4,y:0},{x:4,y:2}],{id:1})
  run.advance(1);near(p.x,.72)
  p.mounted=true;p.paused=true;run.advance(100);near(p.x,.72)
  p.paused=false;run.advance(1);near(p.x,2.37)
  assert.equal(run.set(null,{}),false)
  assert.equal(p.goal.id,1);near(p.remaining,6-2.37)
  run.set([{x:2.37,y:1},{x:3,y:1}],{id:2})
  near(p.x,2.37);near(p.y,0)
  run.advance(1)
  near(p.x,3);near(p.y,1);near(p.remaining,0)
  assert.equal(p.goal,null);assert.equal(p.arrived.id,2)
  assert.ok(p.paused)
  run.advance(5);near(p.x,3)
  run.set([{x:4,y:1}],{id:3})
  assert.equal(p.paused,false)
})
test('mounted facing follows the road across alternating grid steps and turns on reroute',()=>{
  const run=journey({x:0,y:0}),p=run.actor
  p.mounted=true
  const path=Array.from({length:50},(_,i)=>({x:(i+1)/9,y:Math.floor((i+1)/2)/9}))
  run.set(path,{id:1})
  for(let i=0;i<120;i++){
    const before=p.heading
    run.advance(1/60)
    assert.ok(Math.abs(p.heading-before)<.1)
    if(i>20)assert.ok(Math.abs(p.heading-Math.atan(.5))<.12)
  }
  const old=p.heading
  run.set([{x:p.x-3,y:p.y}],{id:2})
  run.advance(.03)
  assert.ok(Math.abs(p.heading-old)<.18)
  run.advance(.7)
  near(Math.cos(p.heading),-1)
})
test('mounted fast travel caps the gallop cadence and freezes on pause',()=>{
  for(const pace of [1,2,4]){
    const run=journey({x:0,y:0}),p=run.actor
    p.mounted=true
    run.set([{x:10,y:0}],{id:1})
    run.advance(pace,pace)
    near(p.x,1.65*pace)
    assert.ok(p.phase>10&&p.phase<14)
    const phase=p.phase,heading=p.heading
    p.paused=true
    run.advance(1,pace)
    near(p.phase,phase);near(p.heading,heading)
  }
})
test('screen ray takes the near side of a ridge over the valley behind it',()=>{
  const m=[1,0,0,0, 0,1,0,0, 0,1,0,0, -5,-270,0,1]
  const p=groundPoint(m,0,0,(x,y)=>y>11?2:0,4)
  near(p.x,5)
  assert.ok(Math.abs(p.y-12)<.0001)
  assert.equal(groundPoint(m,-10,0,()=>0,4),null)
})

import {fieldArmy} from '../src/combat/field-army.mjs'
import {fighter,melee} from '../src/combat/melee.mjs'
import {commandRanks} from '../src/ai/battle-line.mjs'
import {companyFront} from '../src/ai/chronicle.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSlots} from '@astra/engine/motion'
import {chooseThreat,formationStep} from '../src/ai/army.mjs'
import {eliteDecision} from '../src/ai/elite.mjs'
import {fightLane,orderVolley,advanceReserve,escortGuard} from '../src/ai/assault.mjs'
import {coordinateAttackers} from '../src/ai/training.mjs'
import {defenseMemory,readWindup} from '../src/ai/tactics.mjs'

test('training profiles share perception, not tactics or actor memory',()=>{
  const basic=defenseMemory(0),master=defenseMemory(2)
  const seen={action:{attack:true,heavy:true,on:22,frame:10}}
  for(const a of [basic,master]){
    a.stamina=100
    assert.equal(readWindup(a,seen,1.5,10,false),undefined)
    assert.equal(a.reads,0)
  }
  assert.equal(readWindup(master,seen,1.5,11,true),'sidestep')
  assert.equal(readWindup(basic,seen,1.5,11,true),undefined)
  assert.equal(basic.evadeAt,0)
  assert.equal(readWindup(master,seen,1.5,12,true),undefined)
})

test('group pressure keeps two attack slots and assigns distinct roles independently of scene',()=>{
  const p={hp:1,x:0,z:0,stamina:10}
  const foes=Array.from({length:5},(_,i)=>({id:i,slot:i,x:0,z:1+i*.1,yaw:0,delay:0,
    status:{allows:()=>true}}))
  const picked=[]
  coordinateAttackers(foes,p,[...foes].reverse(),{attackers:createSlots(2),age:120,dt:1/60,
    line:()=>true,actionStep:()=>false,start:a=>picked.push(a.id),emit:()=>{}})
  assert.deepEqual(picked,[0,1])
  assert.deepEqual(foes.map(a=>a.role),['lead','flank','flank','reserve','reserve'])
})

test('elite awareness is delayed and cannot borrow the next opponent command',()=>{
  const a={think:0,side:1,free:true,ki:80}
  const actions=[]
  function step(time,attack){
    a.think=0
    return eliteDecision(a,{attack,active:false,ki:100},1.6,2,1/120,time,{},
      (_,cmd)=>actions.push(cmd),()=>.5)
  }
  step(0,false)
  step(.02,true)
  assert.equal(a.ai,'拉开')
  assert.ok(step(.22,true).guard)
  assert.equal(a.ai,'架刀')
  a.ki=10
  step(.25,true)
  assert.equal(a.ai,'退步调息')
  assert.deepEqual(actions,[])
})

test('field and siege run the same soldier planner against supplied actors and gate',()=>{
  for(const [role,action] of ['cut','stab','bow','stab','volley'].entries()){
    const a={id:1,hp:1,x:0,z:2,team:0,role,cool:0}
    const b={id:2,hp:1,x:0,z:1,team:1}
    const orders=[],record=(actor,target,key)=>orders.push([actor.id,target.id,key])
    const ports={locked:()=>false,commit:record,engage:record}
    const run=formationStep({mode:1,roster:[a,b],tick:5,time:6,champion:{hp:0}},ports)
    run(a,1/30)
    assert.deepEqual(orders,[[1,2,action]])
    if(role>1)continue
    const gateTarget={id:'gate',gate:true},lane={...a,route:'gate'}
    formationStep({mode:2,roster:[lane,b],gateTarget,gateHP:1000,time:7},ports)(lane,1/30)
    assert.deepEqual(orders[1],[1,'gate',action])
    assert.equal(a.target,b)
  }
})
test('a committed challenger keeps the slot even when another soldier gets closer',()=>{
  const a={hp:1,x:0,z:2,team:1,role:1},b={...a,z:1}
  const ports={locked:p=>p===a,free:()=>true,canReach:()=>true}
  assert.equal(chooseThreat([a,b],{x:0,z:0},a,true,true,ports),a)
  assert.equal(chooseThreat([a,b],{x:0,z:0},null,true,true,ports),b)
  assert.equal(chooseThreat([a,b],{x:0,z:0},null,false,true,ports),null)
})
test('relief, reserve timing, guard intent and volley order require no renderer or clock globals',()=>{
  const replacement={hp:1,team:0,until:20}
  const lane={blue:{hp:0,since:0},red:{hp:1,until:20},secondBlue:replacement}
  let count=0
  const ports={windup(){},relieve(){count++}}
  fightLane(lane,1/30,1,ports)
  assert.equal(count,0)
  fightLane(lane,1/30,2,ports)
  fightLane(lane,1/30,3,ports)
  assert.equal(count,1)
  assert.equal(lane.blue,replacement)
  assert.equal(advanceReserve({z:4,stop:0},false),false)
  assert.equal(escortGuard('swing',.56,0),'guard')
  const guards=[{hp:1,until:0},{hp:1,until:10}]
  assert.equal(orderVolley(guards,[{hp:0},replacement],0,4,()=>.2),1)
  assert.equal(guards[0].target,replacement)
  assert.equal(guards[0].volley,4.2)
  assert.equal(guards[1].target,undefined)
})

test('分块和显隐不改变千人军阵的命令、局部选敌与补位',()=>{
  function fixture(chunk){
    const army={ranks:[]}
    const columns=[0,1].map(team=>{
      const unit='unit'+team
      const rows=['spear','spear','bow','gun','horse'].map((arm,i)=>{
        const number=i+1
        const members=Array.from({length:100},(_,j)=>{
          const id=army.ranks.length,pid=unit+'-'+number+'-'+j
          const x=(i-2)*7+(j%7-3)
          army.ranks.push({id,pid,team,number,unit,role:[1,1,2,4,3][i],hp:4,
            x,home:x,z:(team?-1:1)*(2+Math.floor(j/7)*1.5),clip:'ready',frame:0,
            active:j===0,detail:id===100,command:i===0&&j===0,visible:chunk===1})
          return pid
        })
        return {number,leader:members[0],arm,members}
      })
      return {unit,team,rows,width:50,stance:team?'强攻':'常'}
    })
    const hits=[]
    const ai=commandRanks(army,columns,army.ranks[100],{
      move(a,x,z,speed,dt){
        const t=Math.min(1,speed*dt/Math.hypot(x-a.x,z-a.z))
        a.x+=(x-a.x)*t;a.z+=(z-a.z)*t
      },
      engage(a,b,key){
        assert.ok(b.active&&b.hp&&!b.detail&&a.team!==b.team)
        hits.push([a.id,b.id,key])
        a.want=key
      }
    },chunk)
    ai.step(1,[12,13])
    for(const team of [0,1])assert.equal(army.ranks.filter(a=>a.team===team&&a.active).length,12+team)
    const [own,enemy]=army.sides
    assert.deepEqual(own.companies.map(g=>g.order),['advance','escort','cover','cover','flank'])
    assert.equal(enemy.order,'assault')
    for(let t=2;t<=90;t++)ai.step(t,[500,500])
    assert.equal(army.decisions.charges,2)
    assert.ok(army.decisions.targets>0&&army.decisions.candidates<army.decisions.targets*101)
    for(const team of [0,1])assert.ok(hits.some(([id])=>army.ranks[id].team===team))
    const down=army.ranks[600]
    down.hp=0
    ai.step(105,[500,500])
    const acting=enemy.companies[1].leader
    assert.ok(acting!==down.pid&&columns[1].rows[1].members.includes(acting))
    assert.equal(army.decisions.reliefs,1)
    assert.equal(ai.canTransfer(army.ranks.find(a=>a.pid===acting)),false)
    enemy.morale=15
    own.stance='坚守'
    ai.step(120,[500,500])
    assert.ok(own.companies.every(g=>g.order==='hold'))
    assert.ok(enemy.companies.every(g=>g.order==='withdraw'))
    for(const a of army.ranks){
      if(a.team&&a.active&&a.hp)assert.equal(a.mark,null)
      delete a.visible
    }
    // The campaign limits frontage. Exercise all rows at once here to
    // isolate batch behaviour from the visual and campaign budgets.
    for(const a of army.ranks)a.active=true
    for(const col of columns)col.width=500
    for(let t=121;t<=130;t++)ai.step(t,[500,500])
    assert.equal(army.ranks.filter(a=>a.active).length,1000)
    assert.ok(army.ranks.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.z)))
    return {army,hits}
  }
  assert.deepEqual(fixture(1),fixture(64))
})

test('本阵警戒服从目击与遮挡，步骑回援，远射掩护，失去目标不再追踪',()=>{
  const {ranks,front}=skirmishFixture([[0,0,0,1,{detail:true}],
    [1,0,-23,1,{command:true}],[1,1,-20,1,{guard:1}],[1,-1,-20,1,{guard:-1}],
    [1,4,-8,2],[1,8,-5,3],[1,1,-8,4]])
  const column={unit:'side',team:1,commander:'s1',width:6,rows:['spear','bow','horse','gun'].map((arm,i)=>{
    const members=ranks.filter(a=>a.team&&a.number===i+1).map(a=>a.pid)
    return {number:i+1,leader:members[0],members,arm}
  })}
  const units=[{unit:'us',team:0,width:1,rows:[{number:1,leader:'s0',members:['s0'],arm:'spear'}]},column]
  let open=false
  const moves=new Map()
  const ai=commandRanks(front.army,units,ranks[0],{
    visible:()=>open,move:(a,x,z)=>moves.set(a.id,{x,z}),engage:()=>{}
  })
  const tick=t=>ai.step(t,[1,6])
  tick(1)
  const side=front.army.sides[1]
  ranks[0].z=-15
  tick(15)
  assert.equal(side.alarm,undefined)
  open=true
  tick(30)
  assert.deepEqual(side.alarm,{x:0,z:-15,tick:30})
  assert.deepEqual(side.companies.map(g=>g.order),['rescue','cover','rescue','cover'])
  assert.ok(moves.get(1).z<-23)
  assert.ok(moves.get(5).z<-5)
  assert.ok(moves.get(2).x*moves.get(3).x<0)
  open=false;ranks[0].x=6
  tick(60)
  assert.equal(side.alarm.x,0)
  tick(120)
  assert.equal(side.alarm,undefined)
  assert.equal(side.companies[0].order,'advance')
  assert.equal(front.army.decisions.alarms,1)
  assert.equal(front.army.decisions.recalls,2)
})

test('本阵两列步兵和骑兵分用两翼，避开营具和中间的退路，重新分块仍选同一位置',()=>{
  function reserve(size){
    const {ranks,front}=skirmishFixture([[0,0,-17,1,{detail:true}],[1,0,-23,1,{command:true}],
      ...Array.from({length:12},(_,i)=>[1,i%2?-1:1,-2,i>=8?3:1,{number:1+Math.floor(i/4)}])])
    const column={team:1,unit:'them',commander:'s1',width:13,rows:[1,2,3].map(number=>{
      const members=ranks.filter(a=>a.team&&a.number===number).map(a=>a.pid)
      return {number,arm:number===3?'horse':'spear',leader:members[0],members}
    })}
    const us={unit:'us',team:0,width:1,rows:[{number:1,leader:'s0',members:['s0'],arm:'spear'}]}
    const orders=new Map()
    const blocked=(x,z)=>x>4&&z<-15
    const ai=commandRanks(front.army,[us,column],ranks[0],{
      blocked,move(a,x,z){if(a.id>1)orders.set(a.id,[x,z])},engage(){assert.fail()}
    },size)
    ai.step(1,[1,13])
    assert.equal(orders.size,12)
    const posts=[...orders.values()]
    assert.ok(posts.some(([x])=>x<0)&&posts.some(([x])=>x>0))
    for(const [i,[x,z]] of posts.entries()){
      assert.ok(Math.abs(x)>2&&!blocked(x,z))
      for(const [u,v] of posts.slice(0,i))assert.ok(Math.hypot(x-u,z-v)>1.3)
    }
    return orders
  }
  assert.deepEqual(reserve(1),reserve(64))
})

test('营内同一目标的第二把刀等待前一人挥出，首人受击后可以立刻接替',()=>{
  const p=fighter('p',1,0,0,8),lead=fighter('a',-1,0,1,8),flank=fighter('b',-1,1,1,8)
  p.stamina=5
  const front={actors:[p,flank,lead]}
  const combat={site:{slide:(x,z,u,v)=>({x:u,z:v})},visible:()=>true,contacts(){}}
  const tick=()=>melee(front,{},1/60,combat)
  tick()
  assert.ok(lead.wind>0&&!flank.wind)
  const restored=structuredClone(front)
  restored.actors[2].wind=0
  restored.actors[2].hit=.5
  melee(restored,{},1/60,combat)
  assert.ok(restored.actors[1].wind>0)
  for(let i=0;i<36;i++){
    tick()
    assert.ok(lead.wind>0&&!flank.wind)
  }
  assert.ok(flank.x>1)
  for(let i=0;i<60&&!flank.wind;i++)tick()
  assert.ok(flank.wind>0&&!lead.wind)
})

test('部队依既有备号轮换，伤员、尚未到达者及上一时段已结算者不能填补阵线',()=>{
  const rows=['spear','spear','horse','bow','gun'].map((arm,i)=>{
    const members=Array.from({length:8},(_,j)=>i+'-'+j)
    return {number:i+1,leader:members[0],members,arm}
  })
  const command={companies:rows.map(({number,leader,arm})=>({number,leader,arm,changes:0,order:'advance'}))}
  const fit=rows.flatMap(r=>r.members).filter(id=>id!=='1-0')
  const ready=fit.filter(id=>!['0-3','3-7'].includes(id))
  const args={rows,command,commander:'0-0',fit,ready,limit:14,round:0,stance:'强攻',morale:95}
  const first=companyFront(args)
  assert.equal(new Set(first).size,14)
  assert.ok(first.every(id=>ready.includes(id)&&id!=='0-0'))
  assert.deepEqual(command.companies.map(g=>g.order),['advance','advance','flank','cover','cover'])
  assert.equal(command.companies[1].leader,'1-1')
  const horses=command.companies[2].deployed
  const second=companyFront({...args,round:1})
  assert.notDeepEqual(first,second)
  assert.ok(command.companies[2].deployed>horses)
  companyFront({...args,round:2,morale:39})
  assert.equal(command.order,'hold')
  assert.deepEqual(companyFront({...args,round:3,stance:'撤退'}),[])
  assert.equal(command.companies[1].changes,1)
  const remnant=rows.map(row=>row.members[1])
  assert.deepEqual(companyFront({...args,round:4,morale:30,fit:remnant,ready:remnant}),[])
  assert.equal(command.order,'withdraw')
  assert.ok(command.companies.every(g=>g.order==='withdraw'))
})

test('二备护卫按来向留在各翼，前列伤亡不会让后列穿过队长',()=>{
  const ranks=[0,-3.7,3.7,-4.95,4.95].map((x,id)=>({
    pid:'p'+id,id,team:0,number:2,active:true,detail:!id,role:1,
    x,home:x,z:0,hp:3,clip:'ready',frame:0
  }))
  const row={number:2,arm:'spear',leader:'p0',members:ranks.map(a=>a.pid)}
  const orders=[]
  const ai=commandRanks({ranks},[{unit:'own',team:0,rows:[row],width:5}],ranks[0],{
    move(a,x){orders.push(a.id);assert.equal(Math.sign(x),Math.sign(a.home))},
    engage(){assert.fail('无敌军时不能交战')}
  })
  ai.step(1,[5])
  ranks[1].hp=0
  ranks[2].detail=true
  ai.step(15,[5])
  assert.deepEqual(orders,[1,2,3,4,3,4])
})

function skirmishFixture(positions){
  const ranks=positions.map(([team,x,z,role=1,extra],id)=>({
    pid:'s'+id,id,team,role,number:role,active:true,detail:false,home:x-3*(role===3?1.58:1.24),
    x,z,hp:8,frame:0,clip:'ready',yaw:team?0:Math.PI,...extra
  }))
  const columns=[0,1].map(team=>({
    team,unit:'u'+team,width:24,rows:[1,2,3,4].flatMap(number=>{
      const members=ranks.filter(a=>a.team===team&&a.number===number).map(a=>a.pid)
      return members.length?[{number,arm:['','spear','bow','horse','gun'][number],members,leader:members[0]}]:[]
    })
  }))
  const focus=ranks[0]
  const front={army:{tick:0,shots:[],moves:0,contacts:0,ranks},labels:{},start:0,t:0,
    actors:[{id:focus.pid,x:focus.x,y:-focus.z,hp:8,dir:0}],combatTick:0}
  const roster=Object.fromEntries(ranks.map(a=>[a.pid,{max:8}]))
  function run(state,n){
    const driver=fieldArmy(state,columns,roster,()=>100,commandRanks)
    for(let k=0;k<n;k++){
      state.combatTick+=2;state.t+=1/30
      driver.step({})
    }
  }
  return {front,ranks,run}
}

test('同一目标留出攻击间隔，旁边的枪兵掩护，个人战目标不受外围伤害',()=>{
  const {front,ranks,run}=skirmishFixture([[0,12,12,1,{detail:true}],
    [0,0,1.55],[0,-1.1,1.65],[0,1.1,1.65],[1,0,0],[1,12,10]])
  run(front,1)
  assert.equal(ranks.filter(a=>a.aim===4).length,1)
  assert.equal(ranks.filter(a=>a.intent==='support').length,2)
  assert.equal(ranks[5].intent,'screen')
  run(front,7)
  assert.equal(ranks.filter(a=>a.aim===4).length,1)
  assert.equal(ranks[0].hp,8)
  assert.equal(ranks[5].aim,undefined)
})

test('可见枪刺才会引发闪身，回避中存读保持同一伤情和冷却',()=>{
  function attempt(yaw){
    const f=skirmishFixture([[0,9,8,1,{detail:true}],[0,0,1.95,1,{yaw}],
      [1,0,0,1,{clip:'stab',aim:1,frame:8}]])
    f.run(f.front,1)
    return f
  }
  const {front,ranks,run}=attempt(Math.PI)
  assert.equal(ranks[1].intent,'evade')
  const save=JSON.parse(JSON.stringify(front))
  run(front,18);run(save,18)
  assert.deepEqual(save.army,front.army)
  assert.equal(ranks[1].hp,8)
  const behind=attempt(0)
  assert.notEqual(behind.ranks[1].intent,'evade')
  behind.run(behind.front,15)
  assert.equal(behind.ranks[1].hp,6)
})

test('受伤者脱离后归阵，原伤情保留，撤退军令打断再接敌',()=>{
  const {front,ranks,run}=skirmishFixture([[0,12,8,1,{detail:true}],[0,0,1,1,{hp:2}],[1,0,-1]])
  run(front,1)
  assert.equal(ranks[1].intent,'recover')
  const saved=JSON.parse(JSON.stringify(front))
  run(front,37);run(saved,37)
  assert.deepEqual(saved.army,front.army)
  assert.equal(ranks[1].hp,2)
  assert.notEqual(ranks[1].intent,'recover')
  front.army.sides[0].stance='撤退'
  run(front,70)
  assert.equal(ranks[1].mark,null)
  assert.equal(ranks[1].intent,'withdraw')
})

test('射手遇贴身危险脱离，友军临射入线时取消，离开后只记一次弹道',()=>{
  for(const role of [2,4]){
    const shoot=role===2?'bow':'volley'
    const field=skirmishFixture([[0,0,9,1,{detail:true}],[0,0,10,role,
      {clip:shoot,aim:2,frame:role===2?60:2}],[1,0,-10,1,{clip:'stab',aim:1}]])
    const {front,run,ranks}=field
    run(front,1)
    assert.equal(front.army.blockedReleases,1)
    assert.equal(front.army.shots.length,0)
    assert.ok(['sidestep','holdFire'].includes(ranks[1].intent))
    front.actors[0].x=6
    run(front,34)
    assert.equal(front.army.shots.length+(front.army.contacts||0),1)
    run(front,30)
    assert.equal(front.army.contacts,1)
    assert.equal(ranks[2].hp,role===2?7:5)
    const rush=skirmishFixture([[0,12,9,1,{detail:true}],[0,0,10,role],[1,0,7]])
    rush.run(rush.front,1)
    assert.equal(rush.ranks[1].intent,'disengage')
    assert.ok(rush.ranks[1].z>10)
    assert.equal(rush.ranks[1].aim,undefined)
  }
})

test('中箭者按来向踉跄和散开，射手倒地不改变在途伤害或读档结果',()=>{
  const {front,ranks,run}=skirmishFixture([[0,10,4,1,{detail:true}],[0,0,0],[1,0,-15,2,{hp:0}]])
  front.army.shots.push({source:2,target:1,x:0,z:-15,tx:0,tz:0,age:9,life:10,power:1})
  run(front,1)
  assert.equal(ranks[1].hp,7)
  assert.equal(ranks[1].clip,'hurt')
  assert.equal(ranks[1].impact.dz,1)
  assert.equal(front.army.shots.length,0)
  const saved=structuredClone(front)
  run(front,38);run(saved,38)
  assert.deepEqual(saved.army,front.army)
  assert.equal(ranks[1].intent,'scatter')
  assert.ok(Math.abs(ranks[1].x)>.5)
  assert.equal(front.army.contacts,1)
})

test('新射手优先选择未被同伴在途箭矢覆盖的敌人',()=>{
  function choose(inFlight){
    const {front,run,ranks}=skirmishFixture([[0,12,10,1,{detail:true}],[0,0,10,4],
      [1,0,-2],[1,3,-2],[0,-3,10,2,{clip:"bow",frame:66,aim:2}]])
    if(inFlight)front.army.shots.push({source:4,target:2,x:-3,z:10,tx:0,tz:-2,age:0,life:15,power:1})
    run(front,1)
    return ranks[1].aim
  }
  assert.equal(choose(false),2)
  assert.equal(choose(true),3)
})

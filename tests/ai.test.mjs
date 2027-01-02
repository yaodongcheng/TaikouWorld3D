import {fieldArmy} from '../src/combat/field-army.mjs'
import {fighter,melee} from '../src/combat/melee.mjs'
import {commandRanks} from '../src/ai/battle-line.mjs'
import {companyFront,planCompanyAwards,courtDuty} from '../src/ai/chronicle.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSlots} from '@astra/engine/motion'
import {chooseThreat,formationStep} from '../src/ai/army.mjs'
import {eliteDecision} from '../src/ai/elite.mjs'
import {fightLane,orderVolley,advanceReserve,escortGuard} from '../src/ai/assault.mjs'
import {coordinateAttackers} from '../src/ai/training.mjs'
import {defenseMemory,readWindup} from '../src/ai/tactics.mjs'

test('战后职分只根据当事人所知，胜利、通报和交涉不互相代替',()=>{
  assert.equal(courtDuty({duty:'commander',victory:true,atBattle:true}),'return')
  assert.equal(courtDuty({duty:'herald',victory:true,atCourt:true}),null)
  assert.equal(courtDuty({duty:'herald',received:true,atCourt:true}),'announce')
  const host={duty:'host',atCourt:true,offer:true,confirmed:true}
  assert.equal(courtDuty(host),'accept')
  for(const k of ['offer','confirmed','atCourt'])assert.equal(courtDuty({...host,[k]:false}),null)
})

test('战后按各备战功拟赏，同功同额，不能动用超过现有军费的二十分之一',()=>{
  const rows=[['chief',50,false],['one',8,true],['two',4,true],['three',4,true],['four',null,true]]
    .map(([leader,score,eligible])=>({leader,score,eligible}))
  const view={won:true,canPay:true,balance:900,rows}
  assert.deepEqual(planCompanyAwards(view),{one:8,two:4,three:4})
  assert.deepEqual(planCompanyAwards({...view,rows:[...rows].reverse(),balance:160}),{one:4,two:2,three:2})
  for(const change of [{won:false},{canPay:false},{balance:19},{balance:0},{rows:[]}]){
    assert.deepEqual(planCompanyAwards({...view,...change}),{})
  }
})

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
  assert.equal(front.army.calls,undefined)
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
  assert.deepEqual(front.army.calls,[{team:1,kind:'rally',tick:30,speaker:1,intruder:0}])
  open=true
  tick(135)
  assert.equal(front.army.calls.length,1)
  ranks[0].z=-20
  tick(150)
  assert.equal(front.army.calls[1].kind,'resist')
  assert.equal(front.army.calls[1].intruder,0)
  side.morale=10
  tick(151)
  assert.equal(front.army.calls[2].kind,'withdraw')
  assert.ok(side.companies.every(g=>g.order==='withdraw'))
})

test('本阵喊话按实际目击者和闯阵者选择，主将由人接管只听到近卫，换边不改判据',()=>{
  function stage(team,player,guards=true,wall=false){
    const {front,columns,ranks}=skirmishFixture([[team,0,0,1,{command:true}],
      [team,1,0,1,{guard:1}],[1-team,3,0],[1-team,8,0]])
    columns[team].commander='s0'
    if(!guards)ranks[1].hp=0
    if(guards==='distant')ranks[1].x=25
    commandRanks(front.army,columns,ranks[player],{
      move:()=>{},engage:()=>{},visible:a=>!wall||a!==ranks[1]
    }).step(1,[4,4])
    return front.army.calls
  }
  for(const team of [0,1]){
    const first=stage(team,3)
    assert.equal(first[0].intruder,2)
    assert.equal(first[0].speaker,0)
    assert.deepEqual(first,stage(team,2))
    assert.equal(stage(team,0)[0].speaker,1)
    assert.equal(stage(team,0)[0].kind,'guard')
    assert.equal(stage(team,0,false),undefined)
    assert.equal(stage(team,0,'distant'),undefined)
    assert.equal(stage(team,0,true,true),undefined)
  }
})

test('同一警戒只交给当时在场的听者，隔幕、远处、延迟到场、换人和读档均不补播',()=>{
  function hear(x,wall){
    const {front,ranks,columns}=skirmishFixture([[0,x,0,1,{detail:true}],[1,0,0,1,{command:true}],
      [1,1,1,1,{guard:1}],[0,5,0,1,{detail:true}]])
    columns[1].commander='s1'
    front.actors.push({id:'s3',x:5,y:0,hp:8,dir:0})
    const site={clear:(a,b)=>!wall||b.pid!=='s0',place:(x,z)=>({x,z}),
      slide:(x,z,u,v)=>({x:u,z:v}),steer:(a,x,z,u,v)=>({x:u,z:v})}
    const people=Object.fromEntries(ranks.map(a=>[a.pid,{max:8}]))
    const mount=f=>fieldArmy(f,columns,people,()=>10,commandRanks,site)
    const driver=mount(front)
    front.combatTick=2
    driver.step({})
    assert.equal(front.army.calls[0].intruder,3)
    const resumed=structuredClone(front),again=mount(resumed)
    resumed.actors[0].x=8
    resumed.combatTick=4
    again.step({})
    assert.deepEqual(resumed.army.calls,front.army.calls)
    assert.deepEqual(resumed.army.heard,front.army.heard)
    resumed.actors.reverse()
    resumed.combatTick=6
    again.step({})
    assert.equal(resumed.army.heard,undefined)
    return front.army.heard
  }
  assert.deepEqual(hear(10,false),{index:0,listener:0})
  assert.equal(hear(18,false),undefined)
  assert.equal(hear(10,true),undefined)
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

function jointBattle(stance='常',terrain=false){
  const actors=[fighter('p',1,0,0,8),fighter('a',-1,0,1,8),fighter('b',-1,1,1,8)]
  const front={actors,roster:actors.map(a=>a.id),labels:{},start:0,t:0,combatTick:0}
  const columns=[['p'],['chief','a','b']].map((members,team)=>({
    team,unit:'u'+team,width:3,stance:team?stance:'常',
    rows:[{arm:'spear',number:1,leader:members[0],members}]
  }))
  const people=Object.fromEntries(['p','a','b','chief'].map(pid=>[pid,{max:8,hp:8,weapon:'katana'}]))
  const site=terrain?{place:(x,z)=>({x,z}),slide:(x,z,u,v)=>({x:u,z:v}),
    clear:()=>true,blocked:()=>false,steer:(a,x,z,u,v)=>({x:u,z:v})}:undefined
  const combat={contacts(){},visible:()=>true,site}
  const mount=f=>fieldArmy(f,columns,people,()=>3,commandRanks,site)
  const army=mount(front)
  function run(n){
    const strikes=[]
    for(let i=0;i<n;i++){
      const before=actors.map(a=>a.wind)
      melee(front,{},1/60,combat)
      army.step(combat)
      for(const [j,a] of actors.entries())if(!before[j]&&a.wind)strikes.push([front.combatTick,a.id])
    }
    return strikes
  }
  return {front,run,mount,army,combat}
}

test('备队撤退在首帧和追击中均能约束近战，已起手的刀完成后才脱离',()=>{
  for(const terrain of [false,true]){
    const retreat=jointBattle('撤退',terrain)
    assert.deepEqual(retreat.run(60),[])
    assert.equal(retreat.front.army.sides[1].companies[0].order,'withdraw')
    assert.ok(retreat.front.actors[1].y>1)
    assert.equal(retreat.front.actors[0].y,0)
    const {front,run}=jointBattle('常',terrain)
    assert.deepEqual(run(12),[[1,'a']])
    front.army.sides[1].stance='撤退'
    assert.deepEqual(run(38),[])
    assert.ok(front.actors[1].swing>0)
    assert.deepEqual(run(125),[])
    assert.ok(front.actors[1].y>2)
  }
})

test('起手后原目标倒下仍按原朝向挥完，不能把同一刀预约给新目标',()=>{
  for(const spare of [false,true]){
    const {front,run}=jointBattle()
    const [p,a,b]=front.actors
    run(1)
    p.hp=0
    if(spare)b.side=1
    const dir=a.dir
    run(42)
    assert.equal(a.wind,0)
    assert.ok(a.swing>0)
    assert.equal(a.pursuit,p.id)
    assert.equal(a.dir,dir)
  }
})

test('同一备队换地形适配器不改变出手节奏，低气力也不重复预约',()=>{
  const trace=terrain=>{
    const {front,run}=jointBattle('常',terrain)
    front.actors[0].stamina=5
    const result=run(70)
    assert.equal(result[0][0],1)
    assert.equal(result[1][1],'b')
    assert.ok(result[1][0]>40)
    return result
  }
  assert.deepEqual(trace(false),trace(true))
})

test('近战换回军阵后按战斗时钟保留冷却和防御记忆，中途读档不丢失',()=>{
  const {front,army,mount,combat}=jointBattle()
  const rank=(f,id)=>f.army.ranks.find(r=>r.pid===id)
  const a=front.actors[1],b=rank(front,'b')
  Object.assign(a,{x:9,wait:.8,stamina:66,lastThreat:4,defense:{...defenseMemory(1),reads:2,guardAt:96,evadeAt:90}})
  Object.assign(b,{detail:false,x:2,z:1})
  front.actors.pop();front.roster.pop()
  function step(f,driver){
    for(let i=0;i<4;i++){f.combatTick+=2;driver.step(combat)}
  }
  step(front,army)
  assert.equal(front.actors[1].id,'b')
  const saved=JSON.parse(JSON.stringify(front))
  for(const f of [front,saved]){
    const driver=f===front?army:mount(f)
    f.actors[1].x=9
    Object.assign(rank(f,'a'),{x:2,z:1})
    step(f,driver)
    const returned=f.actors[1]
    assert.equal(returned.id,'a')
    assert.ok(Math.abs(returned.wait-40/60)<1e-6)
    assert.equal(returned.lastThreat,4)
    assert.equal(returned.stamina,66)
    assert.equal(returned.defense.reads,2)
    assert.equal(returned.defense.guardAt,96)
    assert.equal(returned.defense.evadeAt,90)
  }
})

test('营内同一目标的第二把刀等待前一人挥出，首人受击后可以立刻接替',()=>{
  const {front,combat}=jointBattle('常',true)
  const [p,lead,flank]=front.actors
  p.stamina=5
  front.actors=[p,flank,lead]
  front.roster=front.actors.map(a=>a.id)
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
  command.companies[0].manual={kind:'charge',by:rows[0].leader}
  const first=companyFront(args)
  assert.equal(command.companies[0].manual,undefined,'现场坐标不能作为下一合的军令')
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

test('接旗按原编成，收拢要求连续目击，已经撤开的阵列不因换将立刻折返',()=>{
  for(const retreat of [false,true]){
    const ranks=Array.from({length:8},(_,id)=>({
      pid:'soldier'+id,id,team:0,number:4,active:true,detail:true,role:1,
      x:id,home:id,z:0,hp:4,clip:'ready',frame:0
    }))
    // The first detailed fighter is neither the captain nor next in line.
    const row={number:4,arm:'spear',leader:'soldier3',
      members:[3,4,0,1,2,5,6,7].map(i=>ranks[i].pid)}
    let clear=true
    const army={ranks},columns=[{unit:'own',team:0,rows:[row],width:8}]
    const ai=commandRanks(army,columns,ranks[3],{visible:()=>clear,move(){},engage(){}})
    const file=army.sides[0].companies[0],step=n=>{army.tick=n;ai.step(n,[8])}
    step(1)
    assert.ok(ai.issue(retreat?'withdraw':'hold'))
    ranks[3].hp=0
    step(15)
    assert.equal(file.leader,'soldier4')
    assert.equal(file.manual,undefined)
    assert.equal(ai.company(),null)
    assert.equal(file.order,retreat?'withdraw':'regroup')
    if(retreat){
      step(75)
      assert.equal(ai.directive(ranks[2]).order,'withdraw')
      assert.ok(ai.directive(ranks[2]).y<0)
      continue
    }
    assert.equal(file.rallyAt,15)
    clear=false;step(45)
    assert.equal(file.rallyAt,undefined)
    clear=true;step(60);step(105)
    assert.equal(file.order,'regroup')
    step(120)
    assert.equal(file.reforming,undefined)
    assert.equal(file.order,'advance')
    assert.equal(file.changes,1)
  }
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

test('主将倒下当刻由目击者报信，受阻时不补喊，读档不重扣士气',()=>{
  for(const clear of [true,false]){
    const {front,columns,ranks}=skirmishFixture([[0,0,0],[1,1,0],[1,2,0],[1,4,0],[1,5,0]])
    columns[1].commander='s1'
    const actions={move:()=>{},engage:()=>{},visible:()=>clear}
    const ai=commandRanks(front.army,columns,ranks[0],actions)
    ai.step(1,[1,4])
    assert.equal(front.army.sides[1].order,clear?'hold':'advance')
    ranks[1].hp=0
    ai.step(2,[1,4])
    const state=structuredClone(front.army)
    const losses=()=>state.calls?.filter(c=>c.kind==='loss')??[]
    assert.equal(state.sides[1].morale,45)
    assert.equal(state.sides[1].lostAt,2)
    assert.equal(losses().length,Number(clear))
    if(clear)assert.equal(losses()[0].speaker,2)
    commandRanks(state,columns,state.ranks[0],{...actions,visible:()=>true}).step(15,[1,4])
    assert.equal(state.sides[1].morale,45)
    assert.equal(losses().length,Number(clear))
  }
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
  return {front,ranks,columns,run}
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

test('外围枪兵等同伴刺出才接替，换层冷却尚未到期时继续掩护',()=>{
  function decide(frame,readyAt){
    const {front,ranks,run}=skirmishFixture([[0,12,12,1,{detail:true}],
      [0,0,1.55,1,{clip:'stab',frame,aim:3}],[0,-1.1,1.65,1,{readyAt}],
      [1,0,0,1,{evadeAfter:100,hp:20}]])
    front.army.tick=20;front.combatTick=40
    ranks[3].lastThreat=40-frame
    run(front,1)
    return ranks[2]
  }
  assert.equal(decide(20,0).intent,'support')
  assert.equal(decide(36,44).intent,'support')
  assert.equal(decide(36,42).aim,3)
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
  run(front,1)
  assert.equal(front.army.sides[0].companies[0].order,'withdraw')
  run(front,69)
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

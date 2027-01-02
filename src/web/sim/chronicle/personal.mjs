import {companyName,formedCount} from '../battle.mjs'
import {fieldEquipment} from '../../../combat/armory.mjs'
// Bridge from a chronicle skirmish into the already-shared six-person field
// controller. It does not own a second combat loop: stepFront/melee from
// src/combat resolve every contact, while the campaign lock keeps the
// strategic double ledger from also resolving the same skirmish.
import {fighter} from '../../../combat/melee.mjs'
import {stepFront} from '../personal.mjs'

export function createPersonal(g, sc, controlId, deployArmy) {
  const state = g.state()
  const person = state.people[controlId]
  if (!person?.alive || person.wounded) return {error:'当前无法亲自出阵'}
  const unitId = person.unit
  const sk = Object.values(state.skirmishes).find(s => s.status === 'active' && s.units.includes(unitId))
  if (!sk) return {error:'尚未接敌，不能进入个人现场'}
  if (sk.personal?.[controlId] || sk.participated?.includes(controlId)) return {error:'本场接战已亲自出阵过'}
  if ((state.forts?.[sk.site]?.gate || 0) > 0) return {error:'城门未破，尚不能近身接战'}
  if (state.field && (state.field.skirmish !== sk.id || state.field.controlId !== controlId))
    return {error:'另一场亲战尚未结束'}
  if (controlId!==g.control || state.pause.decision) return {error:'请先接管并答复军令'}
  const saved = state.field?.skirmish === sk.id && state.field?.controlId === controlId ? state.field.front : null
  const enemy=sk.units.find(id=>sc.units[id].side!==sc.units[unitId].side)
  const columns=deployArmy&&state.companies?.[unitId]&&state.companies[enemy]?
    [unitId,enemy].map((unit,team)=>({unit,team,rows:state.companies[unit],
      commander:state.units[unit].acting??sc.units[unit].leader,
      stance:sk.stances?.[sc.units[unit].side]??'常',morale:sk.morale?.[sc.units[unit].side]??100,
      formed:state.units[unit].formed,width:sk.width||24})):null
  const camp=sc.sites[sk.site]?.headquarters
  const defending=!!camp&&columns?.[0].unit===camp.unit
  const commanding=!!camp&&columns?.[0].commander===controlId
  const post=columns?.find(c=>c.unit===camp?.unit)
  if(post)post.post=camp
  const squad=columns?.[0].rows.find(c=>c.members.includes(controlId))
  const member=state.mode==='career'&&squad&&squad.leader!==controlId&&!commanding
  const eligible=id=>state.people[id]?.alive&&!state.people[id].wounded&&!state.riders[id]&&!sk.physical?.includes(id)
  let front
  if (saved?.actors?.length === 6) {
    front = JSON.parse(JSON.stringify(saved))
  } else {
    const own = sc.units[unitId]
    // Keep commanders with their standards in a career vanguard. Taking the
    // first three entries would put both daimyo within sword reach every time.
    const rankers=u=>{
      const rows=columns?.find(c=>c.unit===u.id)?.rows
      if(rows)return rows.filter(c=>c.arm==='spear').sort((a,b)=>Number(b===squad)-Number(a===squad))
        .flatMap(c=>c.members.filter(id=>id!==c.leader&&eligible(id)&&sc.people[id].role==='ashigaru'))
      return u.members.filter(id=>state.mode!=='career'||sc.people[id].role==='ashigaru')
    }
    const mates=member?squad.members.filter(id=>id!==squad.leader&&eligible(id)&&
      fieldEquipment(state.people[id]).melee==='katana'):[]
    const allyPool = [...new Set([...mates,...rankers(own)])].filter(id => id !== controlId && state.people[id]?.alive && !state.people[id].wounded && !state.riders[id]).slice(0, 2)
    const enemyUnits = sk.units.filter(id => sc.units[id].side !== own.side)
    const enemies = enemyUnits
      .flatMap(id => rankers(sc.units[id]).filter(pid => state.people[pid]?.alive && !state.people[pid].wounded && !state.riders[pid])).slice(0, 3)
    if (allyPool.length < 2 || enemies.length < 3) return {error:'身边可上前的人数不足'}
    const actors = [controlId,...allyPool,...enemies].map((id,i)=>{
      const p=state.people[id]
      const [x,y]=defending?[[camp.x,-camp.z],[-1.6,20],[1.6,20],[0,14],[-1,12.5],[1,12.5]][i]:[[0,-4],[-2.6,-1],[2.6,-1],[0,6],[-3,7.5],[3,7.5]][i]
      const a=fighter(id,i<3?1:-1,x,y,p.max)
      if(defending)a.dir=i<3?Math.PI:0
      a.equipment=fieldEquipment(p)
      for(const key of ['hp','medicine','stamina','stance']) a[key]=p[key]
      return a
    })
    actors[0].hero = controlId === 'nobunaga'
    actors[3].pressLeader = !member
    actors[3].leader = enemyUnits.length > 0 && enemies[0] === sc.units[enemyUnits[0]].leader
    const honnojiLabels = {
      honnoji: {title:'本能寺', blurb:'明智军已入寺。守住回廊，护住主公，再寻出路。', objective:'本能寺　守住回廊'},
      nijo: {title:'二条新御所', blurb:'门外是进逼的军势，门内还有可守的回廊与庭院。', objective:'二条新御所　争夺御所'},
      myokakuji: {title:'妙觉寺', blurb:'信忠众宿所。守住此处，再图京都。', objective:'妙觉寺　守住宿所'},
      kyoto_streets: {title:'京都街巷', blurb:'街巷里人马交杂，夺路者先得先机。', objective:'京都街巷　争夺街口'},
    }
    const labels = sk.point ? {title:'途中遭遇',blurb:'两军在行军途中接触。伤员归入本队名册。',
      objective:sk.point.ford?'渡口　稳住阵线':'途中　稳住阵线'} : sc.id === 'honnoji1582'
      ? {...(honnojiLabels[sk.site] || {title:sc.sites[sk.site]?.name || '接战', blurb:'此刻收队，双方伤员仍计入军阵。', objective:(sc.sites[sk.site]?.name || '接战') + '　本队接战'})}
      : sk.site === 'pass'
        ? {title:'东丘前线', blurb:'击退今川前锋。此刻收队，双方伤员仍计入军阵。', objective:'东丘　击退前锋'}
        : {title:sc.sites[sk.site]?.name || '东丘前线', blurb:'此刻收队，双方伤员仍计入军阵。',
          objective:(sc.sites[sk.site]?.name || '东丘') + '　本队接战'}
    if(state.mode==='career'){
      labels.objective='本队　击退前锋'
    }
    labels.speaker = controlId === 'nobunaga' ? '近侍' : '同伴'
    labels.address = controlId === 'nobunaga' ? '殿下，' : ''
    front = {
      actors, roster:actors.map(a => a.id), battle:sk.id, round:sk.round, start:g.time, t:0, limit:55,
      outcome:null, hits:0, parries:0, deflects:0, alliedBlocks:0, enemyBlocks:0,
      bounds:{minX:-6, maxX:6, minY:-8, maxY:10}, deferred:null, labels,
    }
  }
  const labels = front.labels || {title:'东丘前线', blurb:'击退今川前锋。此刻收队，双方伤员仍计入军阵。', objective:'东丘　击退前锋'}
  if(state.mode==='career'){
    labels.defending=defending
    labels.commanding=commanding
    labels.company=true
    labels.rescue='同伴将你救下，本队仍在交战。'
  }
  const identity=(id,post,separator='　')=>{
    const name=member?g.memberName(id,squad):sc.people[id].name
    return post&&!name.startsWith(post)?name+separator+post:name
  }
  let army
  if(columns&&squad){
    const name=companyName(squad.number)
    labels.identity=identity(controlId,commanding?'军团长':name+(squad.leader===controlId?'队长':''))
    labels.objective=commanding?(defending?'守住本阵':'突入敌军本阵'):name+'　击退前锋'
    const ranks=columns.flatMap(c=>c.rows.flatMap(r=>r.members)).filter(eligible)
    if(!front.army)front.limit=Math.max(1,Math.min(115,sk.next-front.start))
    army=deployArmy(front,columns,Object.fromEntries(ranks.map(id=>[id,state.people[id]])),formedCount)
  }
  const idle = actor => !!actor && actor.hp > 0 && !actor.cut && !actor.wind && !actor.swing &&
    !actor.hit && !actor.roll && !actor.broken && !actor.block
  g.lockField(sk.id)
  const sync = () => {
    const {army,...near}=front
    g.syncField({skirmish:sk.id,controlId,front:JSON.parse(JSON.stringify(near))},army)
  }
  front.drivers ||= [controlId]
  const available = i => idle(front.actors[i]) && !sk.participated?.includes(front.actors[i].id) && !sk.personal?.[front.actors[i].id]
  front.canSwitch = () => state.mode==='free' && !front.stop && !front.deferred &&
    idle(front.actors[0]) && [1,2].some(available)
  front.switchActor = () => front.canSwitch() && transfer([1,2].find(available))
  const currentFile=()=>front.army?.sides?.[0]?.companies.find(file=>file.number===squad?.number)
  function takeCompanion(target){
    if(currentFile()?.leader===controlId||currentFile()?.leader===target)return false
    if(!member||!army||front.outcome||front.stop||front.deferred||!idle(front.actors[0])||
       !squad.members.includes(target)||target===squad.leader)return false
    const i=[1,2].find(j=>front.actors[j].id===target&&available(j))
    if(!i)return false
    const [a,b]=[front.actors[0],front.actors[i]]
    if(Math.hypot(a.x-b.x,a.y-b.y)>10)return false
    return transfer(i,true)
  }
  function transfer(i,crew=false){
    const next = front.actors[i]
    if (!g.switchField(next.id,crew)) return false
    if(crew){
      front.actors[0].sprinting=false
      const totals=front.byDriver??={}
      const previous=totals[controlId]={}
      for(const key of ['hits','parries','deflects']){
        previous[key]=front[key]||0
        front[key]=totals[next.id]?.[key]||0
      }
    }
    controlId=next.id
    if (!front.drivers.includes(controlId)) front.drivers.push(controlId)
    labels.speaker = controlId==='nobunaga'?'近侍':'同伴'
    labels.address = controlId==='nobunaga'?'殿下，':''
    if(front.army)delete front.army.heard
    front.actors[i] = front.actors[0]
    front.actors[0] = next
    if(crew){
      delete next.formation
      labels.identity=identity(controlId,companyName(squad.number))
      army.refocus()
    }
    front.roster = front.actors.map(a=>a.id)
    front.actors[0].hero = front.actors[0].id === 'nobunaga'
    sync()
    return next.id
  }
  sync()
  // Promotion to close combat is a simulation detail, not an introduction.
  function knownEnemy(pid){
    const lines=sc.people[pid].battleLines, {ranks,calls}=front.army
    return calls?.some(e=>ranks[e.speaker].pid===pid&&ranks[e.recipient]?.pid===controlId&&
      lines?.[e.kind]?.includes('{name}'))
  }
  function allyName(id){
    const row=columns[0].rows.find(c=>c.members.includes(id))
    return g.memberName(id,row)
  }
  function bearing(target,yaw){
    const p=front.actors[0]
    const a=(yaw??Math.PI/2-p.dir)-Math.atan2(target.y-p.y,target.x-p.x)
    return ['前方','右前','右侧','右后','身后','左后','左侧','左前'][(Math.round(a*4/Math.PI)%8+8)%8]
  }
  function battleCall(index,armyController){
    const army=front.army,heard=army?.heard
    if(!heard||front.outcome||controlId!==g.control)return
    const event=army.calls[index],source=army.ranks[event.speaker]
    const listener=army.ranks[heard.listener]
    if(listener.pid!==controlId||!source.hp||!listener.hp||army.tick-event.tick>=84)return
    if(front.actors.some(a=>a.id===source.pid&&(!a.hp||a.hit)))return
    const person=sc.people[source.pid],same=source.team===listener.team
    if(event.kind==='pressed'){
      const foe=army.ranks[event.intruder]
      const incident=armyController.nearbyFight()
      if(!same||incident?.ally.id!==source.pid||incident.enemy.id!==foe.pid)return
      return {name:allyName(source.pid),words:'这边！替我挡一挡！',speaker:event.speaker}
    }
    const recognized=same||knownEnemy(source.pid)
    const guard=event.kind==='guard'
    const name=event.kind==='loss'?(source.guard?(same?'近卫':'敌方近卫'):(same?'友军':'敌兵')):
      guard?(same?'近卫':'敌方近卫'):recognized?person.name:'敌将'
    const words=person.battleLines?.[event.kind]??{
      rally:'敌兵闯阵！速来接应！',resist:'休得近前！',
      guard:'小心！护住大将！',withdraw:'各队撤下，莫要恋战！',
      loss:event.retreat?'我军大将倒下了！快撤！':'我军大将倒下了！稳住阵脚！'
    }[event.kind]
    return {name,words:words.replace('{name}',person.name),speaker:event.speaker}
  }
  const sideText = side => sc.factions?.[side]?.name || side
  const livery=unit=>sc.units[unit]?.house??sc.units[unit]?.side
  const game = {
    get time() { return g.time },
    // Recompute from the columns on every entry, including older in-battle saves.
    fieldHouses:columns?.map(({unit})=>livery(unit)),
    fieldHouse:id=>livery(state.people[id]?.unit??sc.people[id]?.unit),
    companyStatus(){
      const info=army?.company()
      if(!info||controlId!==info.leader||controlId!==g.control)return null
      return {...info,name:member?allyName(controlId):sc.people[controlId].name,label:companyName(info.number)}
    },
    commandRoster(){
      if(!commanding||front.outcome||controlId!==g.control)return null
      return army?.roster?.()?.map(row=>{
        const captain=sc.people[row.leader],label=companyName(row.number)
        return {...row,label,name:captain&&captain.role!=='ashigaru'?captain.name:label}
      })
    },
    previewCompany(kind,point,number){
      return controlId===g.control&&(commanding||army?.company()?.leader===controlId)?army.preview(kind,point,number):null
    },
    issueCompany(kind,point,number){
      if(controlId!==g.control||!army?.issue(kind,point,number))return false
      sync()
      return true
    },
    companionName(id){
      if(member&&front.actors.some(a=>a.id===id&&a.side>0))return allyName(id)
    },
    fieldStatus(yaw) {
      // Only the controlled unit's command and the player's own company
      // belong on this slip. Individual soldiers' AI phases are not orders.
      const unit=state.people[controlId].unit
      const led=state.units[unit]?.acting||sc.units[unit]?.leader
      const commander=sc.people[led]
      const row=state.companies?.[unit]?.find(c=>c.members.includes(controlId))
      const file=currentFile()
      const captain=(file?file.leader:row?.leader)===controlId
      const post=led===controlId?'军团长':row?companyName(row.number)+(captain?'队长':''):(led===controlId?'军团长':'')
      const titleName=identity(controlId,post,'　·　')
      const offset=state.mode==='career'?8:0
      if(!front.army||!row)return {identity:titleName,offset}
      const side=front.army.sides?.find(s=>s.unit===unit)
      const command=side?.order
      const enemyLeader=front.actors.find(a=>a.side<0&&a.leader)
      const foe=enemyLeader&&knownEnemy(enemyLeader.id)?sc.people[enemyLeader.id].name:'敌将'
      const retreatHeard=front.army.calls?.some(e=>e.kind==='withdraw'&&e.team!==0&&
        front.army.ranks[e.recipient]?.pid===controlId)
      const title=command==='withdraw'?'撤回后阵':commanding&&defending?'守阵或从后帐撤离':
        enemyLeader?(enemyLeader.hp?'迎战'+foe:'暂停后可收队'):
        commanding&&retreatHeard?'截击退敌或收队':
        commanding?(Math.hypot(front.actors[0].x-camp.x,front.actors[0].y+camp.z)<10?
          '寻敌将，截断退路':'突入敌军本阵'):command==='hold'?'坚守阵位':sk.site==='pass'&&front.actors[0].y>5?'穿过阵门，突入本阵':'击退前锋'
      const assignment=command==='withdraw'?'撤回后阵':({
        cover:'掩护前锋',regroup:'收拢阵形',withdraw:'撤回后阵',rescue:'回援本阵',
        hold:'坚守阵位',charge:'随队冲锋',flank:'随队包抄',advance:'随队推进'
      })[file?.order]??'随队接敌'
      const task=led===controlId?{kind:'目标',title,detail:defending?'沿帐后通道撤出即令全军撤退。':
        enemyLeader&&!enemyLeader.hp?'敌将已倒下，收拢人马，等候查报。':retreatHeard?
        '听见敌军撤令。可追至后帐，或收队归阵。':'亲领'+companyName(row.number)+'，各备可分头进攻。'}:
        !captain?{kind:'随队',title:companyName(row.number)+' · '+assignment,
          detail:!member&&commander?'军团长　'+commander.name:assignment==='掩护前锋'?'守住弓队，拦下逼近的敌兵。':labels.arm+'　'+post}:
        {kind:'军令',title,detail:commander?'军团长　'+commander.name:post}
      if(enemyLeader&&!enemyLeader.hp&&task.title===title)task.regroup=true
      if(command!=='withdraw'&&file?.leader===controlId&&file.manual?.by===controlId){
        const action={move:'移动',follow:'跟随',charge:'冲锋',hold:'坚守',withdraw:'撤兵'}[file.manual.kind]
        task.detail+='\n'+companyName(file.number)+'已接令·'+action
      }
      const status={identity:titleName,offset,task}
      const heard=front.army.heard
      if(heard){
        const calls=[heard.index,...(heard.others??[])].map(i=>battleCall(i,army)).filter(Boolean)
        if(calls.length)status.calls=calls
      }
      const successor=member&&file?.changes>0&&file.leader&&file.leader!==row.leader
      const retiring=command==='withdraw'||file?.order==='withdraw'
      if(captain&&!commanding&&(successor||retiring)){
        const company=army.company()
        const action=retiring?'撤回后阵':file.reforming?'收拢本备':file.manual?
          ({move:'移动',hold:'坚守',charge:'冲锋',follow:'跟随'})[file.manual.kind]:assignment
        const compulsory=retiring&&(!file.manual||command==='withdraw')
        const why=command==='withdraw'?'全军撤退':file.spirit<25?'本备溃退':'继续后撤'
        const local=file.manual&&!compulsory
        const label=compulsory?why:local?'已令'+action:company?.nearby?action:
          company?'靠拢同伴':'暂无部下'
        task.title=(successor?'接旗 ':companyName(row.number)+' ')+label
        const instruction=compulsory?why+'，停止发令。':
          company?.nearby?(local?'可向本备改令。':'可向本备下令。'):company?'靠近同备方能传令。':'暂无可令之兵。'
        task.detail+=(successor?'\n队长负伤，由你接旗。':'\n')+instruction
        if(local&&file.manual.kind==='withdraw'){
          // A local order is not proof of arrival. Report only visible
          // companions and measure against their own assigned positions.
          for(const ally of front.actors.slice(1,3)){
            const goal=ally.formation
            if(!ally.hp||goal?.order!=='withdraw'||!goal.assigned||
              !row.members.includes(ally.id)||!army.visibleAlly(ally.id))continue
            const remaining=Math.hypot(ally.x-goal.x,ally.y-goal.y)
            task.detail+='\n'+allyName(ally.id)+(remaining<=.5?'已到后阵。':'距后阵'+Math.ceil(remaining)+'米。')
          }
        }
      }
      if(member&&!captain&&!front.outcome){
        const recent=front.army.interventions?.findLast(e=>e.by===controlId&&front.combatTick-e.tick<120)
        const pressure=army.nearbyFight()
        const captainAt=army.visibleAlly(file?.leader)
        if(pressure){
          const {ally,enemy}=pressure
          const player=front.actors[0]
          const close=Math.hypot(player.x-ally.x,player.y-ally.y)<=2.4
          task.title=(close?'身边':bearing(ally,yaw))+' 接应'+allyName(ally.id)
          task.detail=companyName(row.number)+'　'+assignment+'。可拦敌，也可留阵。'
          status.opponent=enemy.id
        }else if(captainAt){
          const name=allyName(file.leader)
          task.detail=(successor?'队长负伤，'+name+'接旗。':'本备队长　'+name)+'　'+bearing(captainAt,yaw)
          if(Math.hypot(captainAt.x-front.actors[0].x,captainAt.y-front.actors[0].y)>6)
            task.title=assignment+' 旗在'+bearing(captainAt,yaw)
          if(successor){
            const speaker=front.army.ranks.find(a=>a.pid===file.leader)
            if(front.army.tick-file.relays?.at(-1)?.tick<84&&!front.actors.some(a=>a.id===file.leader&&a.hit)){
              const others=(status.calls??[]).filter(c=>c.speaker!==speaker.id)
              status.calls=[{name,speaker:speaker.id,words:retiring?'我来接旗，往后撤！':'旗在我这儿，跟上！'},...others]
            }
            if(!retiring&&file.reforming)task.title=bearing(captainAt,yaw)+' 随旗整队'
          }
        }
        if(recent){
          const speaker=front.army.ranks.find(a=>a.pid===recent.ally)
          if(speaker?.hp&&army.visibleAlly(speaker.pid)&&!front.actors.some(a=>a.id===speaker.pid&&a.hit)){
            const others=(status.calls??[]).filter(c=>c.speaker!==speaker.id)
            status.calls=[{name:allyName(speaker.pid),words:recent.kind==='block'?'替我挡了这一刀，多谢！':'拦得好，多谢了！',speaker:speaker.id},...others]
          }
        }
      }
      if(!retiring&&!file?.reforming&&(led===controlId||captain)&&enemyLeader?.hp)
        status.opponent=enemyLeader.id
      return status
    },
    pause(reason, on) { return g.pause(reason, on) },
    play() {},
    fight(input, combat) {
      if (front.outcome) return {actors:front.actors, result:front.result}
      const tick=front.combatTick
      const carrying=member&&currentFile()?.leader===controlId
      stepFront(front, input, combat,member?army?.onContact:null)
      if(army&&tick!==front.combatTick)army.step(combat)
      const actor=front.actors[0]
      if(commanding&&defending&&!front.outcome&&actor.hp&&input.y>0&&-actor.y<=camp.rear&&
        Math.abs(actor.x-camp.x)<=camp.width/2)front.outcome='突围'
      const escaped=!front.outcome&&army?.escape?.()
      if(escaped)front.outcome='交锋结束'
      if (Math.floor(front.t + 1e-8) > g.time - front.start) {
        if (g.fieldAdvance) g.fieldAdvance(1)
        else g.advance(1, {inspect:true})
        if (g.paused && !front.outcome) front.outcome='军情有变'
      }
      if (front.outcome) {
        army?.copyNear()
        const deployed=front.army?.ranks.filter(a=>a.active&&!a.detail)??[]
        const woundedIds = [...front.actors.filter(a=>!a.hp).map(a=>a.id),...deployed.filter(a=>!a.hp).map(a=>a.pid)]
        const fallen = front.actors.slice(3).filter(a => !a.hp && a.leader &&
          sk.units.some(id=>sc.units[id].leader===a.id))
        const fallenIds=fallen.map(a=>a.id)
        const downed=fallen.filter(a=>a.downedBy===controlId).map(a=>a.id)
        const observed=id=>!member||downed.includes(id)||front.army.loss?.witnesses.includes(controlId)
        const report=army?fallenIds.filter(observed).map(id=>{
          const name=knownEnemy(id)?sc.people[id].name:'敌将'
          return downed.includes(id)?'你击倒了'+name+'。':name+'已倒下。'
        }).join(''):''
        const losses = {}
        for (const id of woundedIds) {
          const side = sc.people[id].side
          losses[side] = (losses[side] || 0) + 1
        }
        const lossText = army?(front.outcome==='突围'?'已越过后帐，传令全军撤离。':'')+'本队及友军负伤 '+(losses[sc.people[controlId].side]||0)+' 人。':Object.entries(losses).map(([side, n]) => sideText(side) + '负伤 ' + n + ' 人').join('，') ||
          '此战无人倒下。'
        const file=currentFile()
        const tookFlag=carrying||member&&file?.changes&&file.leader===controlId&&actor.hp
        // The rescue line already names the new bearer when we fall.
        const duty=tookFlag&&actor.hp?'接掌'+companyName(file.number)+'旗，'+(file.order!=='withdraw'?'收队归阵。':
          file.manual?.by===controlId?'已令本备后撤。':front.army.sides[0].order==='withdraw'?
            '全军撤退。':file.spirit<25?'本备溃退。':'本备后撤。'):''
        const aid=front.army?.interventions?.findLast(e=>e.by===controlId)
        const cover=aid?'为'+allyName(aid.ally)+(aid.kind==='block'?'挡下一击。':'打断敌兵起手。'):''
        // A shout need not lead to an intervention. Only report callers heard
        // by this fighter and still visible at disengagement.
        const callers=[]
        if(member&&actor.hp)for(const e of front.army.calls??[]){
          if(e.kind!=='pressed'||front.army.ranks[e.recipient]?.pid!==controlId)continue
          const pid=front.army.ranks[e.speaker].pid
          if(pid!==aid?.ally&&army.visibleAlly(pid))callers.push(allyName(pid))
        }
        const standing=callers.length?callers.slice(-2).join('、')+'仍在阵中。':''
        front.result = {
          outcome:front.outcome, at:g.time, start:front.start, losses,
          hits:front.hits || 0, parries:front.parries || 0, deflects:front.deflects || 0,
          alliedBlocks:front.alliedBlocks || 0, enemyBlocks:front.enemyBlocks || 0,
          bodies:[...front.roster,...deployed.map(a=>a.pid)], title:labels.title,
          lossText:report+duty+cover+standing+lossText,downed,
        }
        if(tookFlag)front.result.ledCompany=file.number
        if(escaped)front.result.escaped=escaped
        front.result.fallen = fallenIds
        sync()
        front.result=g.commitPersonal(sk.id, front.actors, front.result, front.drivers)
      } else {
        sync()
      }
      return {actors:front.actors, result:front.result}
    },
  }
  if(state.mode==='career'){
    delete front.switchActor
    delete front.canSwitch
  }
  return {game, front, skirmish:sk, takeCompanion}
}

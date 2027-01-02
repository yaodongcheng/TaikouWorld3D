// 日轮之章 · 三月复命之后。所有游玩进度归本局评定记录，界面只消费意图。
import {MARCH_COUNCIL,createCouncilState,grantMission,missionById} from '../sim/council.mjs'
import {day} from '../sim/scenario.mjs'

const may=61*day
const missions=[
  ['recruit','劝诱','金森长近','家老','辩才'],
  ['procure','外交・朝廷','京之町','部将','算术、礼法'],
  ['rumor','流言','长岛城','侍大将','忍术'],
  ['fire','放火','长岛城','侍大将','忍术'],
  ['damage','破坏','长岛城','侍大将','忍术'],
  ['scout','调查据点','大垣城','足轻大将','忍术'],
  ['talent','调查人才','不限','足轻组头','忍术']
].map(([id,title,target,minimum,skills])=>({id,title,target,minimum,skills,days:60,
  summary:title+' · '+target,publicCost:'—',...(id==='rumor'?{issue:{gold:3000}}:{})}))
missions.push(missionById('training'))
const session={...MARCH_COUNCIL,missions,id:'kiyosu-may-1560',agenda:{...MARCH_COUNCIL.agenda,strategy:'长岛城',policy:'计略'}}
// DX-play-02 082–084, 089–096. Alternate outcomes use the commander's
// witnessed report. The historical epilogue is not knowledge in the house.
const welcome=['spouse','您回来啦！',null,82]
const congratulations=['spouse','恭喜主公！',null,84]
const court={
  triumph:[welcome,['lord','归蝶，赢了！我亲手打倒了义元！',null,83],congratulations],
  victory:[welcome,['lord','归蝶，我成功了！我军打倒了今川义元！'],congratulations],
  escape:[welcome,['lord','今川军虽败，义元却走脱了。'],['spouse','您能平安回来，我就放心了。']],
  returnHome:[welcome,['lord','归蝶，我回来了。'],['spouse','一路辛苦了。']],
  restHome:[[null,'自宅',['歇息至明晨','返回']]],
  receive:[['envoy','我是鸣海城代冈部元信。此番奉使而来，烦请通报。']],
  settlement:[['lord','我已将义元首级交还冈部元信。鸣海城归我织田家了。']],
  overnight:[[null,'御殿',['歇息至明晨','返回']]],
  visitor:[['guard','主公，今川家的使者冈部元信在此求见。',null,89]],
  petition:[['envoy','在下冈部元信，奉今川家之命镇守鸣海。',null,90],
    ['envoy','恳请大人将先主首级交还在下。',null,91],
    ['envoy','我军虽败，做臣下的，岂能把主公弃在异乡？',null,92],
    ['envoy','蒙大人应允，在下愿以鸣海相让，领兵护送先主归骏府。',null,93],
    ['lord','不答应，又当如何？',null,94],
    ['envoy','那便请大人来攻鸣海。在下与城共存亡。',null,95],
    ['lord','好个冈部！就依你。带义元回去，郑重埋葬。',null,96]]
}
const dialogue={
  ...court,
  rumor:[['courier','木下大人，小牧山城近来怪话四起，城里人心惶惶。']],
  revolt:[['courier','明日评定，请大人入城。另有消息，胜瑞城的百姓已经起事了。']],
  select:[['lord','想领哪一桩差事，自己说吧。']],
  visit:[['friend','猴子，差事办妥了？得空再来，咱们练练带兵的本事。']],
  wake:[['courier','木下大人，今日评定。请早些入城。']],
  review:[['lord','猴子，三千石换来这么多军用钱，干得漂亮！这块石见银，赏你了。'],
    ['retainer','谢主公！'],['lord','成政，清洲的治安，你可还差些火候。'],
    ['rival','……这回算我输了，猴子。'],['lord','长岛城不好硬取。此番要在计略上用些心思。']],
  issued:[['lord','去磨炼一门本事。下回评定前，叫我瞧瞧你的长进。']],
  adjourn:[['lord','成政，给你三千贯，往长岛城去。'],['rival','猴子，下回可别想再赢我！']],
  study:[['friend','想学足轻用兵？陪我操练二十日。至于能不能升段，可得看你自己了。',['开始修业','改日再来']]],
  learned:[['friend','阵脚一乱，先叫自家弟兄振作起来。这一手「奋斗」，你已经学会了。'],
    ['retainer','可惜足轻还没升段……这可怎么向主公交代？']],
  report:[['retainer','还没升段，就这样复命吗？',['复命','再等等']]],
  rebuke:[['lord','叫你去长本事，竟连一段也没长？猴子，回去好好想想！']],
  alert:[['courier','木下大人！今川义元率大军压境，主公急召诸将入城军议！'],
    ['retainer','今川来了？我这就去！']],
  promise:[['neighbor','藤吉郎大人，怎么走得这么急？'],
    ['retainer','今川打来了。宁宁，等我活着回来，你肯不肯嫁给我？'],
    ['neighbor','这种时候还说这些……您先平安回来。到那时，我再好好想想。']],
  council:[['elder','主公，今川大军已至。此战该如何迎敌？'],
    ['guard','报！松平元康已经动兵，正攻打鸣海！'],
    ['retainer','主公！再迟疑，只怕要误了战机！'],
    [null,'村井贞胜主张固守清洲。柴田胜家当即反对，请求出城迎敌。'],
    ['elder','若只顾缩在城里，岂不正中义元下怀？'],['lord','够了。今日到此，都回去歇着吧。']],
  summons:[['courier','木下大人！主公有令，即刻披甲，随军出阵！'],
    ['retainer','原来如此……主公打算在城外决一胜负！']],
  reunion:[['neighbor','藤吉郎大人！一听说得胜了，大家都跑去看主公。我却数着一面面队旗，怎么也找不着您。'],
    ['retainer','嘿嘿，我还欠你一句话呢。那天我问你的事……可想好了？'],
    ['neighbor','这回可听仔细了。宁宁愿意嫁给藤吉郎大人。'],
    ['retainer','当真？哎哟！……这下可知道不是做梦了！']],
  refuge:[['neighbor','藤吉郎大人！听说咱们撤了，我还当您……'],
    ['retainer','答应了你要回来，便是爬，我也得爬回清洲呀！'],
    ['neighbor','嗯。我等您。咱们说好的事，宁宁还记着呢。']]
}
export function dispatch({s,g,sc,script,hero,me,person,home,spots,show,phase,resume,dist,turn,know,meet,note,release,seatCourt,control}){
  const c=s.council
  const d=c.dispatch??={stage:'leisure'}
  const current=()=>c.assignments[hero.id]
  const enabled=()=>me()===hero&&(d.stage!=='leisure'||current()?.missionId==='sell-rice'&&current().status==='completed')
  const yard={x:2.4,y:2.8}
  function place(role,x,y,work){
    const a=person(role)
    Object.assign(a,{x,y,onStage:true,moving:false})
    delete a.approach
    a.duty.work=work
    turn(a,hero)
  }
  function next(stage){
    if(['practice','resting'].includes(d.stage)){
      d.elapsed=0
      control?.reset()
    }
    d.stage=stage;delete d.scene;delete d.index
    resume()
  }
  function say(scene,index=0){
    d.scene=scene;d.index=index
    const [role,line,choices,frame]=dialogue[scene][index]
    if(scene==='report')s.partner='lord'
    if(scene==='council'&&!role)s.partner='elder'
    if(court[scene]){
      if(s.partner){
        const b=person(s.partner)
        turn(me(),b);turn(b,me());meet(me(),b)
      }
    }else if(scene==='adjourn'&&index===0){
      s.partner='rival'
      turn(person('lord'),person('rival'));turn(person('rival'),person('lord'))
      turn(hero,person('rival'))
    }else if(role&&role!=='retainer'){
      s.partner=role
      turn(hero,person(role));turn(person(role),hero)
      meet(hero,person(role))
    }
    show(role,frame?(script.court?.[frame]??line):line,choices??[],'dispatch')
  }
  function awaitReturn(){
    const h=d.homecoming
    if(!h||h.step)return
    h.step='welcome'
    const a=person('spouse')
    place('spouse',spots.palace.x+1.25,spots.palace.y+1.6,'在御殿内候归')
    a.outside=false
    a.careerSite=person('lord').careerSite
    turn(a,spots.gate)
  }
  awaitReturn()
  function homeTask(h){
    const a=me(),hall={...spots.palace,name:'御殿'}
    const near=dist(a,hall)<2.6
    function talk(role,title,detail){
      const b=person(role),ready=dist(a,b)<2.6&&!b.approach
      return {kind:role==='spouse'?'归城':'来使',title:ready?'与'+b.name+'交谈':title,
        detail:ready?({spouse:'归蝶在殿里等你回来。',guard:'近侍正等候禀报。',envoy:'听听今川家使者的来意。'})[role]:detail,
        target:!ready&&role!=='guard'?hall:b,action:'交谈',subject:b.name,role,ready}
    }
    if(h.step==='welcome')return talk('spouse','清洲城 · 回御殿','各备已解散休整。穿过城门，直行回御殿。')
    if(h.step==='rest')return {kind:'日程',title:'在御殿歇息',detail:'可在殿内歇息至明晨。',
      target:near?a:hall,action:'歇息',subject:'御殿',ready:near}
    if(h.step==='granted')return {kind:'归城',title:'鸣海城归织田家',detail:'已将义元首级交还冈部元信。他将返回鸣海，率守军撤离。'}
    if(h.step==='notice')return talk('guard','到城门听取禀报','城门的近侍有事禀报。')
    if(h.step==='audience')return talk('envoy','回殿接见冈部元信','鸣海城代在御殿等候接见。')
  }
  function attend(h,t){
    if(t.role)s.partner=t.role
    if(h.step==='welcome'){
      const r=g.battleReport(d.battle)
      return say(r?.heirloom?(r.defeated.includes(r.heirloom.owner)?'triumph':'victory'):
        r?.escapeReported?'escape':'returnHome')
    }
    if(h.step==='rest')return say('overnight')
    if(g.petitionView(d.battle)===h.step)say(h.step==='notice'?'visitor':'petition')
  }
  function greetHousehold(h){
    const chief=person('lord'),spouse=person('spouse')
    if(dist(chief,spouse)>=2.6||spouse.outside)return
    spouse.careerSite??=chief.careerSite
    const news=g.shareHomecoming(d.battle,chief.id,spouse.id)
    if(!news)return
    know(spouse,'夫君已从桶狭间归来')
    if(news.fallen)know(spouse,'义元战死')
    if(news.escaped)know(spouse,'义元脱身')
    turn(chief,spouse);turn(spouse,chief)
    spouse.duty.work='在殿内休息'
    h.greeted=true
    if(h.step==='welcome')h.step='rest'
  }
  function finishCourt(h,scene){
    if(scene==='receive'){
      if(g.receiveEnvoy(d.battle))know(me(),'冈部元信以今川家使者身份来访')
    }else if(scene==='settlement'){
      know(me(),'主公告知鸣海城归织田家')
    }else if(scene==='overnight'||scene==='restHome'){
      h.since=g.time
      h.until=(Math.floor(g.time/day)+1)*day
      h.step='sleep'
      me().duty.work='歇息'
    }else if(scene==='visitor'){
      if(g.announceEnvoy(d.battle)){
        h.step='audience'
        stageVisitors(h)
      }
    }else if(scene==='petition'){
      if(g.grantPetition(d.battle)){
        note('接收鸣海城')
        h.step='granted'
        h.reportUntil=g.time+15
      }else h.step='done'
      stageVisitors(h)
    }else{
      greetHousehold(h)
    }
    next(d.stage)
    if(h.step==='sleep')phase('sleep')
  }
  function stageVisitors(h){
    const scene=g.courtScene(d.battle),envoy=person('envoy'),guard=person('guard')
    if(h.visitors===scene)return
    h.visitors=scene
    if(scene==='gate'){
      if(guard!==me()){
        place('guard',spots.gate.x+1.15,spots.gate.y+1.3,'等候禀报来使')
        turn(guard,spots.palace)
      }
      place('envoy',spots.gate.x-1.15,spots.gate.y-.8,'等候通报')
      envoy.outside=false
      turn(envoy,guard)
      h.step='notice'
    }else if(scene==='hall'){
      know(person('lord'),'冈部元信以今川家使者身份来访')
      know(guard,'已向主公禀报冈部元信来访')
      release('guard')
      guard.duty.work='巡视城门'
      // Keep the visitor walking when the controlled actor is at the gate.
      const goal={x:spots.palace.x-1.1,y:spots.palace.y+1.25}
      if(envoy.outside||dist(envoy,me())>6)place('envoy',goal.x,goal.y,'奉使请还主君首级')
      else envoy.approach=goal
      envoy.outside=false
      envoy.duty.work='奉使请还主君首级'
      turn(envoy,spots.gate)
      h.step='audience'
    }else{
      if(h.step==='notice'||h.step==='audience')release('guard')
      if(!envoy.outside){
        envoy.approach={...spots.gate}
        envoy.duty.work='返回鸣海'
      }
      if(scene==='departed'){
        know(guard,'已向主公禀报冈部元信来访')
        for(const a of [person('lord'),envoy])know(a,'归还义元首级，鸣海城归织田家')
        h.reportUntil??=g.time+15
        h.step='granted'
      }else if(h.step==='notice'||h.step==='audience')h.step='done'
    }
  }
  function updateCourt(h){
    if(me().id!==h.leader&&!h.greeted&&['welcome','sleep'].includes(h.step))greetHousehold(h)
    if(h.step==='granted'&&g.time>=h.reportUntil)h.step='done'
    if(h.step==='sleep'){
      me().moving=false
      g.advance(Math.min(900,Math.max(0,h.until-g.time)))
      if(g.time-h.since>=(h.until-h.since)/2)person('spouse').outside=true
      if(g.time<h.until)return true
      me().duty.work=me()===hero?'在家休整':'在殿内处理政务'
      h.step='morning'
      resume()
      note('翌晨起身')
    }
    stageVisitors(h)
    return false
  }
  function assembling(){
    const a=me()
    return a!==hero&&a!==person('lord')&&['equip','muster'].includes(d.stage)&&
      a.onStage&&!a.outside&&a.equipment.melee==='katana'&&
      sc.people[a.id].unit===sc.people[person('lord').id].unit&&a.facts.includes('奉命随军出阵')
  }
  function task(){
    if(s.phase==='free'&&assembling()){
      const target=spots.gate
      return {kind:'出阵',title:'到城门集结',detail:d.error||'随本队出阵。',target,
        subject:'织田本队',action:'随军出阵',ready:dist(me(),target)<2.6}
    }
    if(s.phase==='free'&&d.homecoming){
      const h=d.homecoming,a=me()
      if(h.leader===a.id)return homeTask(h)
      if(a===person('guard')){
        const duty=g.petitionView(d.battle)
        if(duty==='receive'||duty==='report'){
          const target=duty==='receive'?{...person('envoy'),name:'来使'}:person('lord')
          return {kind:'来使',title:duty==='receive'?'到城门问明来意':'入殿禀报来使',
            detail:duty==='receive'?'有人在城门等候通报。':'将冈部元信来访一事禀报主公。',
            target,subject:target.name,action:'交谈',ready:!target.outside&&dist(a,target)<2.6,duty}
        }
      }
      if(a===hero&&d.stage==='returned'&&['welcome','rest'].includes(h.step)&&dist(a,home)<2.2)
        return {kind:'日程',title:'回家歇息',detail:'可回自宅歇息至明晨。',target:{...home,name:'自宅'},
          subject:'自宅',action:'歇息',ready:dist(a,home)<2.2,duty:'restHome'}
    }
    if(!enabled()||s.phase!=='free')return
    const gate=spots.gate,lord=person('lord'),friend=person('friend'),messenger=person('courier'),nene=person('neighbor')
    const step=(kind,title,detail,target,action,subject=target.name,r=2.6)=>({
      kind,title,detail,target:target.name?target:{...target,name:subject},action,subject,ready:dist(hero,target)<r
    })
    switch(d.stage){
      case 'leisure':
        if(dist(hero,yard)<1.6&&dist(hero,friend)<2.6)return step('日程','拜访前田利家','可以与利家交谈，也可以回家歇息。',friend,'交谈')
        return step('日程','自由行动','五月初一再次评定。可拜访利家，或回自宅歇息到评定。',home,'歇息','自宅',2.2)
      case 'visit':return step('日程','回家歇息','五月初一再次评定。',home,'歇息','自宅',2.2)
      case 'resting':return step('日程','歇息至五月初一','可以提前起身。',hero,'起身','自宅')
      case 'wake':case 'alert':case 'summons':
        return step('传话','听取来意','有人在自宅门口等候。',messenger,'交谈')
      case 'review':return step('评定','入殿参加评定','前往御殿，听取主君评议。',lord,'入席','评定',3.8)
      case 'study':return step('主命','向利家请教','到自宅对面的院前，向利家请教足轻用兵。',friend,'修业')
      case 'practice':return step('修业','足轻　'+d.days+' / 20 日','中止后可以接着修业。',friend,'中止修业')
      case 'report':return step('主命','未升段，回殿复命','学会了奋斗，足轻尚未升段。',lord,'复命',lord.name,3.8)
      case 'home':case 'dismissed':return step('日程','返回自宅','从御殿南行，过桥回自宅。',home,'回家','自宅',2.2)
      case 'promise':return step('军议','与宁宁交谈','出门时遇到了宁宁。',nene,'交谈')
      case 'council':return step('军议','前往御殿','主公召集家臣商议迎敌之策。',lord,'入席','军议',3.8)
      case 'equip':return step('出阵','回家披甲','到自宅穿戴甲胄，带上自己的兵器。',home,'披甲','自宅',2.2)
      case 'muster':return step('出阵','到城门集结',d.error||'过木桥，在清洲城门加入本队。',gate,'随军出阵','织田本队')
      case 'reunion':case 'refuge':return step('归城','向宁宁报平安','宁宁在城门外等着。',nene,'交谈')
    }
  }
  function rest(){
    control?.reset()
    next('resting')
  }
  function begin(){
    const t=task()
    if(!t?.ready)return false
    const stage=d.stage
    note(t.action+' · '+t.subject)
    if(t.duty){
      if(t.duty!=='restHome')s.partner=t.target.role
      say(t.duty==='report'?'visitor':t.duty)
    }else if(d.homecoming?.leader===me().id)attend(d.homecoming,t)
    else if(stage==='leisure'&&t.action==='交谈')say('visit')
    else if(['leisure','visit'].includes(stage))show('','五月初一　辰时',['休息到评定','返回'],'rest')
    else if(stage==='resting')next('visit')
    else if(stage==='home'||stage==='dismissed'){
      place('courier',-4.2,3.25,'在门前传达主君口信')
      next(stage==='home'?'alert':'summons')
    }else if(stage==='practice')next('study')
    else if(stage==='equip'&&!assembling()){
      const gear=hero.equipment
      d.previousClothes=gear.clothes??{}
      gear.clothes={...gear.clothes,head:'J2-a01_0574',torso:'a01_1936',arms:'a01_1936',legs:'a01_1936',feet:'a01_1936',back:null}
      next('muster')
    }else if(stage==='muster'||assembling()){
      const result=g.depart(person('lord').id,'atsuta')
      if(!result.ok){d.error=result.error;return true}
      d.order=result.order.id
      d.stage='march'
      s.trip={actor:me().id,from:sc.units[sc.people[me().id].unit].home,order:d.order}
      note('随军出阵 · 清洲')
      phase('travel')
    }else{
      if(stage==='review'){
        const previous={...c}
        delete previous.dispatch
        Object.assign(c,createCouncilState(session,g.time),{previous,active:true,status:'session',openedAt:g.time})
        hero.assignment=null
      }
      say(stage)
    }
    return true
  }
  function advanceScene(key){
    const scene=d.scene
    if(key==='back'){
      if(s.text?.choices.length)next(d.stage)
      return
    }
    if(s.focus===1)return next(d.stage)
    if(dialogue[scene][d.index+1])return say(scene,d.index+1)
    if(court[scene])return finishCourt(d.homecoming,scene)
    switch(scene){
      case 'reunion':case 'refuge':{
        const nene=person('neighbor')
        know(nene,'藤吉郎已从桶狭间归来')
        if(scene==='reunion'){
          for(const a of [hero,nene])know(a,'清洲城门定下婚约')
          hero.relations[nene.id]=nene.relations[hero.id]='已订婚'
          note('与宁宁定下婚约')
        }
        // Let her see him off before turning back to the street.
        d.farewell=true
        return next('returned')
      }
      case 'rumor':case 'revolt':
        know(hero,scene==='rumor'?'小牧山城流言':'胜瑞城起事')
        release('courier');return next('resting')
      case 'select':delete s.text;return phase('volunteer',missions.length-1)
      case 'visit':return next('visit')
      case 'wake':release('courier');return next('review')
      case 'review':{
        hero.valuables=[...(hero.valuables??[]),'石见银']
        know(hero,'五月评定获赏石见银')
        const order=c.previous.assignments[person('rival').id]
        if(order){order.status='failed';order.completedAt=g.time}
        c.stage='volunteer'
        delete s.text
        return phase('volunteer',missions.length-1)
      }
      case 'issued':delete s.text;return phase('decree')
      case 'adjourn':{
        const rival=person('rival')
        const result=grantMission(c,rival.id,'rumor',g.time,'chair',session)
        if(result.ok){
          rival.assignment=result.assignment
          rival.publicFunds=result.assignment.resources.gold
        }
        c.active=false;c.status='adjourned';c.stage='';c.adjournedAt=g.time
        place('friend',yard.x,yard.y,'在自宅门前等候切磋')
        release('elder');release('rival')
        return next('study')
      }
      case 'study':
        d.days??=0
        control?.reset()
        next('practice')
        // Retain the teacher's two-shot until the lesson ends. A free follow
        // camera can otherwise sit directly behind the teacher's helmet.
        s.partner='friend'
        return
      case 'learned':return next('report')
      case 'report':
        Object.assign(current(),{status:'failed',completedAt:g.time})
        note('修业复命 · 未升段')
        return say('rebuke')
      case 'rebuke':
        know(person('lord'),'今川来攻')
        know(person('courier'),'召集军议')
        return next('home')
      case 'alert':
        know(hero,'今川来攻');know(hero,'召集军议')
        release('courier')
        place('neighbor',-1.45,3.3,'在门外迎面遇见藤吉郎')
        seatCourt(true)
        place('guard',1.8,spots.palace.y-.55,'传报前线军情')
        return next('promise')
      case 'promise':
        know(person('neighbor'),'今川来攻')
        for(const a of [hero,person('neighbor')])know(a,'平安归来再谈婚事')
        hero.relations[person('neighbor').id]=person('neighbor').relations[hero.id]='约定归来再议'
        release('neighbor')
        return next('council')
      case 'council':
        for(const role of ['lord','friend','elder','retainer','guard','rival'])know(person(role),'军议未定，主君命散会')
        know(hero,'鸣海军报')
        for(const role of ['guard','friend','elder','rival'])release(role)
        return next('dismissed')
      case 'summons':{
        know(hero,'奉命随军出阵')
        release('courier')
        const {x,y}=spots.gate
        for(const [role,u,v] of [['lord',0,1.65],['friend',1.18,1],['guard',-1.15,.8],['elder',1.56,2.35]]){
          place(role,x+u,y+v,'在清洲城门列队出阵')
          person(role).careerSite=sc.units[sc.people[person(role).id].unit].home
          know(person(role),'奉命随军出阵')
        }
        return next('equip')
      }
    }
  }
  function tick(dt){
    if(d.homecoming&&!d.homecoming.arrived&&dist(person('lord'),spots.palace)<2.6){
      d.homecoming.arrived=true
      person('lord').duty.work='在殿内处理政务'
    }
    if(d.homecoming&&updateCourt(d.homecoming))return true
    if(d.farewell&&dist(hero,person('neighbor'))>5){
      delete d.farewell
      release('neighbor')
    }
    if(!enabled())return false
    if(d.stage==='leisure'&&!d.visiting){
      d.visiting=true
      person('friend').onStage=true
      person('friend').approach={...yard}
    }
    if(!['practice','resting'].includes(d.stage))return false
    hero.moving=false
    const training=d.stage==='practice'
    // Drill in place. The lesson does not move the player or resolve attacks on residents.
    if(training&&control){
      const heading=hero.heading
      control.step(hero,()=>{},dt,0,0,{guard:d.days%5<3,heading})
      turn(hero,person('friend'))
    }
    d.elapsed=(d.elapsed??0)+dt
    if(d.elapsed<(training ? .38 : .12))return true
    d.elapsed=0
    const duration=training?day:Math.min(day,may-g.time)
    if(duration>0)g.advance(duration)
    if(training){
      d.days++
      hero.condition=Math.max(0,(hero.condition??100)-1)
      current().progress.days=d.days
      if(d.days===20){
        control?.reset()
        hero.skills={...hero.skills,奋斗:true}
        current().progress.technique='奋斗'
        note('足轻修业二十日 · 习得奋斗，未升段')
        say('learned')
      }
    }else if((g.time>=25*day&&!d.rumor)||(g.time>=60*day&&!d.revolt)){
      const report=d.rumor?'revolt':'rumor'
      d[report]=true
      // Speak from the street beyond the lintel, including when the listener
      // stopped at the first valid interaction position just inside the door.
      place('courier',-4.15,report==='rumor'?3.25:2.8,'在自宅送信')
      say(report)
    }else if(g.time>=may){
      seatCourt(true)
      place('courier',-4.2,3.25,'传达评定召集')
      next('wake')
    }
    return true
  }
  // Orders belong to the commander. Reading a dispatch never accepts, declines
  // or changes it. Record only what was actually said in the player's presence.
  function column(){
    const point=g.column(s.trip?.post?.order??d.order)
    if(!point)return null
    const waiting=d.stage==='gather'
    point.regroup=d.stage==='regroup'||d.stage==='frontNews'
    point.waiting=waiting||point.regroup
    point.engaging=!!point.contact&&(d.stage==='contact'||point.regroup)
    point.status=point.regroup?(d.result?.outcome==='负伤'?'负伤归队':'本队交锋')+' · 第'+(point.round+1)+'合':d.stage==='returning'?
      (d.after.won?'班师':'撤回')+' · '+point.goalName:point.contact?'两军接战':
      waiting?'热田 · 等候后队':point.arrived?point.siteName+' · 候命':'随军赴'+point.goalName
    if(d.stage==='station')point.status=(point.siteName??'野外')+' · 整队'
    if(s.trip.post?.detached){
      point.waiting=d.stage==='awaitNews'||d.stage==='flankFight'||d.stage==='gateScout'
      if(point.waiting)point.status=me().reports?.length?'等候续报':'等候本阵军报'
      const gate=g.inquiryFor()
      if(gate){
        const halt=sc.operation.detachments[point.unit].succession.halt
        point.postLabel=d.stage==='gateScout'?halt:point.siteName+'外'
        if(gate.state==='accepted'){
          point.postLabel='大名 · '+gate.house
          point.status=gate.house+' · '+point.siteName
          point.receivedSeat={id:sc.sites[point.site].gate,owner:gate.house}
        }else point.status=d.stage==='gateScout'?halt+' · 等候探报':point.siteName+'外 · 驻军'
      }
      if(point.contact){
        point.engaging=true
        point.status='途中接战'
      }
      if(d.stage==='station'&&!point.moving)point.arrived=true
      if(d.stage==='fallback')point.status='撤往'+point.goalName
    }
    return point
  }
  // Statements must come from local witnesses or delivered mail.
  function flankBriefing(point){
    const a=me(),plan=sc.operation.detachments[a.unit]
    const line=(speaker,words,choices)=>({speaker,words,choices,stage:d.stage,index:d.read??0})
    const last=a.reports?.at(-1)
    if(d.stage==='localVictory'){
      const won=g.battleReport(a.local)
      const lord=sc.people[sc.units[sc.units[a.unit].boss].leader]
      return d.read?line(a.name,'好！把伤员安顿下来。'+lord.name+'大人那边，可有消息？'):
        line('备大将',point.siteName+'拿下了！我军尚有'+won.fit+'人能战。')
    }
    if(d.stage==='flankNews'){
      if(last.checking)return line('传令兵',last.site+'来报！本阵还在，主公的下落尚在查问。')
      if(!last.retreated&&!last.condition)return line('传令兵',last.site+'来报！本阵守住了！')
      if(!last.condition)return line('传令兵',last.site+'的本阵已退！小人离阵时，没见着主公。')
      const word={fallen:'亲眼见主公阵亡了！',alive:'撤阵时，主公尚在人世。此后的事，小人不知。',
        wounded:'撤阵时，主公负了伤。此后的事，小人不知。',unknown:'主公的下落，小人也没能打听到。'}
      return line('本阵足轻',last.site+'来的。'+word[last.condition])
    }
    if(d.stage==='flankOrder'){
      const question=!last?'本阵还没消息。要再等等么？':last.checking?'可要等后队的消息？':!last.condition?
        '只听得本阵退了，主公安危尚不明。咱们怎么办？':
        last.condition==='fallen'?'主公竟然……弟兄们都在等您的号令。':'本阵已经退了。大人，我军是去是留？'
      const goals=[...new Set([a.from,plan.refuge])].filter(id=>id&&id!==point.site)
      const choices=goals.map(to=>({to,label:'撤往'+sc.sites[to].name}))
      if(!last?.condition)choices.unshift({wait:true,label:'再等半个时辰'})
      choices.push({hold:true,label:last?.condition?'留守'+point.siteName:'不再等报，留守此砦'})
      return line('备大将',a.error??question,choices)
    }
    if(d.stage==='flankClash')return line('足轻','大人，前路有敌！各队已停下迎战！')
    if(d.stage==='flankResult'){
      const r=a.result
      return line('备大将',(r.won?'挡路的敌兵退了。先在此整队。':r.draw?'两军都退下了。':'我军不支，正在收拢人马。')+'本部尚有'+r.fit+'人能战。')
    }
    if(d.stage==='flankArrived')return line('备大将','已到'+point.siteName+(g.inquiryFor()?'外':'')+'。随军到此的，还有'+point.count+'人能战。')
    if(d.stage==='gateHalt')return line(a.name,'全军止步！先在'+plan.succession.halt+'歇马。派人去探一探，代官还在不在城里？')
    if(d.stage==='gateReport'){
      const report=g.inquiryFor()?.state
      if(report==='vacant'){
        const lord=sc.people[sc.units[sc.units[a.unit].boss].leader]
        return line('斥候','代官听到'+lord.name+'大人阵亡的消息，已经弃城逃了。城门无人把守！')
      }
      if(report==='loyal')return line('斥候','代官还在城里。他说没有主家的命令，不能把城交给咱们。')
      if(report==='guarded')return line('斥候','城里另有兵马，眼下不可贸然入城。')
      return line('备大将','还没探清城里的情形，咱们先守住营地。')
    }
    if(d.stage==='gateDecision')return line('备大将','若接下'+point.siteName+'，自此便要自立门户，以这里为我'+plan.succession.name+'的本城。大人，您意下如何？',
      [{label:'接收'+point.siteName,order:'接收空城'},{label:'暂驻城外',order:'城外待命'}])
    if(d.stage==='gateReceived')return line(a.name,'传令，分兵守住四门，不许惊扰百姓。自今日起，'+point.siteName+'就是我'+plan.succession.name+'的本城了！')
    return null
  }
  function waitForNews(){
    const a=me()
    a.reports??=[]
    const next=g.detachmentReports(d.battle).find(r=>!a.reports.some(v=>v.mail===r.mail))
    if(next){
      a.reports.push(next)
      d.stage='flankNews'
    }else if(g.time>=a.until)d.stage='flankOrder'
    else d.stage='awaitNews'
  }
  function readFlank(line,index){
    const a=me()
    if(line.choices){
      const choice=line.choices[index]
      if(!choice)return false
      delete a.error
      if(choice.order){
        if(!g.act(choice.order).ok)return false
        const accepted=g.inquiryFor()?.state==='accepted'
        if(accepted)a.rank='大名'
        d.stage=accepted?'gateReceived':'station'
      }else if(choice.wait){a.until=g.time+3600;waitForNews()}
      else if(choice.hold){
        if(!g.holdDetachment(d.battle))return false
        d.stage='station'
      }
      else{
        const move=g.act('行军',{unit:a.unit,to:choice.to})
        if(!move.ok){a.error=move.error;return true}
        a.order=g.state().units[a.unit].order
        d.stage='fallback'
      }
      note(choice.label)
    }else{
      know(a,line.words)
      if(d.stage==='localVictory'){
        if(!d.read){d.read=1;return true}
        a.until=g.time+3600;waitForNews()
      }else if(d.stage==='flankNews'){
        const last=a.reports.at(-1)
        d.stage=last.retreated||last.checking||last.condition==='fallen'?'flankOrder':'station'
      }
      else if(d.stage==='flankClash')d.stage='flankFight'
      else if(d.stage==='flankResult')d.stage=column().moving?'fallback':'station'
      else if(d.stage==='flankArrived')d.stage=g.inquiryFor()?.state==='ready'?'gateHalt':'station'
      else if(d.stage==='gateHalt')d.stage=g.act('侦察城门').ok?'gateScout':'gateReport'
      else if(d.stage==='gateReport')d.stage=g.inquiryFor()?.state==='vacant'?'gateDecision':'station'
      else if(d.stage==='gateReceived')d.stage='station'
    }
    d.read=0;d.fraction=0
    return true
  }
  function briefing(){
    if(!s.trip?.order||s.phase!=='travel')return null
    const point=column()
    if(s.trip.post?.detached)return flankBriefing(point)
    const chief=person('lord').name
    let lines
    if(d.stage==='station'){
      const post=s.trip.post,report=g.battleReport(d.battle)
      if(!post||post.defending||post.id!==person('lord').id||post.id!==point.commander||
         !report?.won||point.moving||point.contact||point.site===s.trip.from)return null
      const gift=report.heirloom,home=sc.sites[s.trip.from].name
      lines=[]
      if(gift)lines.push(['近侍','殿下，这是'+gift.owner+'的佩刀「'+gift.item+'」。请您收下！'],
        [chief,'嗯，那我就收下了。大家干得很好！'])
      lines.push(['近侍',(gift?'「'+gift.item+'」已收妥。':'')+'各备已齐，伤员也安顿好了。请殿下下令班师。'])
      const index=d.read??0
      if(!lines[index])throw Error('班师进度与战报不符')
      const [speaker,words]=lines[index]
      return {speaker,words,index,total:lines.length,stage:d.stage,
        gift:index===1?gift?.item:null,choices:index===lines.length-1?[{label:'返回'+home}]:null}
    }
    // The column hears public orders. A private thought or a report to
    // the issuing commander is not the experience of every ranker.
    const member=!s.trip.post&&me()!==hero
    if(member&&['halt','news','zen','naka','contact'].includes(d.stage)){
      const orders={
        halt:'全军止步！在热田等后队赶上来。',
        news:'往善照寺砦去，跟紧本队！',
        zen:'从中岛绕过去，跟上！',
        naka:'过了中岛砦，直取敌军本阵！不许为争首级掉队！',
        contact:(point.company||'本队')+'跟上，别让敌兵冲散了队伍！'
      }
      lines=[[d.stage==='contact'?'同伴':point.commanderName,orders[d.stage]]]
    }else if(d.stage==='halt'){
      lines=[[chief,'全军止步！在热田祈胜，等后队赶上来。'],
        [hero.name,'一路跑得喘不过气来……主公倒连气儿也没乱。']]
    }else if(d.stage==='news'){
      lines=[]
      if(d.joined)lines.push(['足轻','后队也到了！木下大人，快归队！'])
      if(d.report)lines.push(['传令兵',d.report.site+'守军来报，敌军已攻到砦下！'])
      lines.push([chief,d.report?'再去救丸根就迟了！先上善照寺砦，探清敌军本阵的去向。':'跟紧我的马，往善照寺砦去！'])
    }else if(d.stage==='zen'){
      lines=[[chief,point.weather==='rain'?'善照寺砦到了。好雨！借雨遮住行迹，从中岛绕过去。':'莫教鸣海的守军看见。走中岛，跟上！']]
    }else if(d.stage==='naka'){
      lines=[[chief,'过了中岛砦，直取义元本阵！不许为争首级掉队！'],
        [hero.name,'（宁宁还等着我回去呢……得活着挣下这份功劳！）']]
    }else if(d.stage==='contact'){
      lines=s.trip.post?.defending===false?
        [['近侍',point.weather==='rain'?'殿下，这阵雨来得正好！过了前面的坡，就是敌军本阵。':'殿下，前队已在坡上接敌，营门就在前面！'],
         [chief,'不要贪图首级！跟紧我的旗，直取敌人本阵！']]:
        s.trip.post?[['忍者','报！织田军趁雨杀入本阵了！'],['近卫','主公，诸队还在收拢！请随我等守住阵门，后帐尚有退路！']]:
        [['足轻','木下大人，今川的前锋就在前面！'+(point.company||'本队')+'跟上，护住队旗！']]
    }else if(d.stage==='frontNews'){
      lines=[['传令兵',d.frontNews.ours?'报！咱们的前队已转入守势！大伙儿还在撑着！':
        '报！敌军正收拢阵脚，转入守势。前头还在厮杀！']]
    }else if(d.stage==='reportBattle'){
      const r=d.after
      lines=member?[['传令兵',r.won?'敌军退了，随本队收拢人马，带上伤员！':
        r.draw?'两军都撤了，先收拢人马。':'随本队撤离，护送伤兵！']]:
        s.trip.post?.defending===false?[['传令兵',r.won?'殿下，敌军已退！各备正在清点人马。':
        r.draw?'殿下，两军都已撤离。':'殿下，前队败了！请随近侍退回清洲！']]:
        s.trip.post?[['传令兵',r.won?'主公，敌军退了！各备正收拢人马。':
        r.draw?'两军都撤了，先收拢散兵！':'主公，各备已退！请随近卫撤离！']]:[['传令兵',r.won?'木下大人，敌军退了！信长殿下有令，收拢各备，带上伤员回清洲！':
        r.draw?'两边都撤了！收拢人马，回清洲！':'阵脚散了！各备收拢人马，护送伤兵撤回清洲！']]
      if(r.escapeReported&&!r.fallen.length)lines.push(['传令兵','前队有人看见敌将从后帐脱身，去向还未探明。'])
      for(const name of r.fallen)lines.push(['传令兵',r.defeated?.includes(name)?
        '前队已查明，您亲手讨取的正是'+name+'！':name+'已在本阵战死！'])
      const file=r.company,first=d.result?.relief
      const changed=first&&first.leader!==file?.leader
      const reason=file?.reliefWounded?'先前接旗的也负伤了。':''
      let captain=''
      if(file?.name&&file.leader!==me().id){
        captain=changed&&file.name==='同备的足轻'?'又换了人带队，':'现由'+file.name+'带队，'
      }
      const strength=s.trip.post?.defending===false?'五备合计尚有'+r.fit+'人能战。':file?reason+file.label+captain+'还有'+file.fit+'人能战。':'全军尚有'+r.fit+'人能战。'
      lines.push(['足轻',(s.trip.post?.defending===false?'殿下，':s.trip.post?'主公，':member?'':'木下大人，')+strength+
        (r.wounded?(s.trip.post?'近卫已替您裹好伤了。':'您的伤已裹好了，回程可别再逞强。'):r.credit&&!s.trip.post?'您随军得胜，记武士功勋一点。':'')])
    }else return null
    const [speaker,words]=lines[d.read??0]
    const line={speaker,words,index:d.read??0,total:lines.length,stage:d.stage}
    if(d.stage==='reportBattle'&&line.index===line.total-1){
      const roll=line.roll=g.companyRoll(d.battle)
      if(roll?.canPay){
        roll.total=0
        for(const row of roll.rows){
          row.offer=row.eligible?d.grants?.[row.leader]??0:0
          roll.total+=row.offer
        }
        roll.remaining=roll.balance-roll.total
      }
    }
    return line
  }
  function proposeAward(target,amount){
    const roll=briefing()?.roll
    const row=roll?.rows.find(r=>r.leader===target)
    if(!roll?.canPay||!row?.eligible||!Number.isSafeInteger(amount)||amount<0||
       amount>roll.remaining+row.offer)return false
    d.grants??={}
    if(amount)d.grants[target]=amount
    else delete d.grants[target]
    return true
  }
  function issueAwards(){
    const roll=briefing()?.roll
    if(!roll?.canPay||!roll.total||!g.payCompanies(d.battle,d.grants))return false
    delete d.grants
    know(me(),'本役发赏'+roll.total+'贯，尚余军费'+roll.remaining+'贯')
    return true
  }
  function gather(){
    const info=g.musterReport(d.order,'rear','owari_alarm')
    if(!info)return
    if(info.joined&&info.report||g.time>=d.until){
      d.joined=info.joined
      d.report=info.report?.state==='under_attack'?info.report:null
      d.stage='news'
    }
  }
  function disband(){
    const post=s.trip.post,actor=s.people[s.trip.actor]
    const body=g.disbandAtHome(d.battle,hero.id)
    if(!body||!actor)return false
    const chief=person('lord')
    if(post||d.after.won&&g.state().people[chief.id].alive){
      Object.assign(chief,g.disbandAtHome(d.battle,chief.id),spots.gate,{facts:post?.facts??chief.facts,moving:false,heading:0})
      turn(chief,spots.palace)
      d.homecoming={leader:chief.id,arrived:false,visitors:null}
      awaitReturn()
      know(chief,'率军返回'+sc.sites[s.trip.from].name)
    }
    s.trip=null
    Object.assign(hero,body,spots.gate,{moving:false,heading:0})
    if(post||actor!==hero){hero.x+=1.95;hero.y-=1.3}
    control?.reset()
    if(d.previousClothes)hero.equipment.clothes=d.previousClothes
    for(const a of Object.values(s.people)){
      if(!['lord','friend','guard','elder','ashigaru'].includes(a.role))continue
      if(a.role==='ashigaru')a.onStage=false
      else release(a.role)
      const returned=g.disbandAtHome(d.battle,a.id)
      if(returned)Object.assign(a,returned,{moving:false})
      if(!post&&a===actor){
        Object.assign(a,spots.gate,{heading:0})
        a.duty.work='归城休整'
        continue
      }
      if(d.homecoming&&a===chief){
        a.duty.work='班师归城'
        if(!post){
          a.x+=1.25
          a.approach={...spots.palace}
        }
        continue
      }
      ;[a.x,a.y]=a.duty.stations[0]
      a.duty.work='归城休整'
    }
    note('回到清洲城门')
    if(!hero.facts.includes('平安归来再谈婚事')){
      next('returned')
      return true
    }
    place('neighbor',spots.gate.x+1.1,spots.gate.y-3.2,'等候藤吉郎归来')
    if(post||actor!==hero)hero.onStage=true
    turn(hero,person('neighbor'))
    next(d.after.won?'reunion':'refuge')
    return true
  }
  function readDispatch(index){
    const line=briefing()
    if(!line)return false
    if(line.roll?.total)return false
    const paid=line.roll?.rows.find(r=>r.leader===me().id)?.paid
    if(paid)know(me(),'本役领赏'+paid+'贯')
    if(s.trip.post?.detached)return readFlank(line,index)
    if(line.stage==='station'){
      if(line.gift){
        if(!g.acceptHeirloom(d.battle))return false
        know(me(),'收下了'+line.gift)
      }
      if(line.choices){
        if(index!==0)return false
        const result=g.depart(me().id,s.trip.from,d.battle)
        if(!result.ok){d.error=result.error;return false}
        hero.careerSite=null
        d.order=s.trip.order=me().order=result.order.id
        d.stage='returning';d.read=0;d.fraction=0
        note('下令班师')
        return true
      }
    }
    if(line.stage==='news'&&line.speaker==='传令兵')know(hero,d.report.site+'告急')
    if(line.stage==='frontNews'||line.stage==='reportBattle'||line.stage==='contact'&&s.trip.post)know(me(),line.words)
    if(line.index+1<line.total){d.read=line.index+1;return true}
    d.read=0
    if(line.stage==='halt'){
      d.stage='gather'
      d.until=g.time+7800
      gather()
    }else if(line.stage==='contact'){
      d.stage='personal'
    }else if(line.stage==='frontNews'){
      d.stage='regroup'
    }else if(line.stage==='reportBattle'){
      const point=column()
      if(s.trip.post){
        d.stage=point.moving?'returning':'station';d.fraction=0
        return true
      }
      // Control may have come back after our column already reached home.
      if(!point.moving&&point.site===s.trip.from&&!point.contact)return disband()
      if(!point.moving){
        const result=g.depart(point.commander,s.trip.from)
        if(!result.ok){d.error=result.error;d.read=line.index;return false}
        d.order=s.trip.order=result.order.id
      }else me().careerSite=null
      d.stage='returning';d.fraction=0
      note(d.after.won?'随军班师':'随军撤离')
    }else{
      const to={news:'zen',zen:'naka',naka:'pass'}[line.stage]
      const order=g.depart(person('lord').id,to)
      if(!order.ok){d.error=order.error;d.read=line.index;return false}
      d.order=s.trip.order=order.order.id
      d.stage='march';d.fraction=0
      note('奉命随军赴'+column().goalName)
    }
    return true
  }
  function advanceColumn(seconds){
    if(!s.trip?.order||s.phase!=='travel'||!Number.isFinite(seconds)||seconds<=0)return
    if(d.stage==='gateScout'){
      const gate=g.inquiryFor()
      d.fraction+=Math.min(seconds,1)*240
      if(gate?.state==='scouting')d.fraction-=g.advance(Math.min(gate.due-g.time,Math.floor(d.fraction))).elapsed
      if(g.inquiryFor()?.state!=='scouting'){d.stage='gateReport';d.fraction=0}
      return column()
    }
    if(d.stage==='flankFight'){
      d.fraction+=Math.min(seconds,1)*240
      d.fraction-=g.advance(Math.floor(d.fraction),{stop:'skirmish_ended'}).elapsed
      const a=me(),report=g.battleReport(a.clash)
      if(report){a.result=report;d.stage='flankResult';d.fraction=0}
      return column()
    }
    if(d.stage==='awaitNews'){
      d.fraction+=Math.min(seconds,1)*480
      const step=g.advance(Math.min(me().until-g.time,Math.floor(d.fraction)),{stop:'message_arrived'})
      d.fraction-=step.elapsed
      waitForNews()
      return column()
    }
    if(d.stage==='regroup'){
      // Older checkpoints kept only the original outbound order.
      d.battle??=column().contact
      d.fraction=(d.fraction??0)+Math.min(seconds,1)*240
      const step=g.advance(Math.floor(d.fraction),{stop:'skirmish_ended'})
      d.fraction-=step.elapsed
      const report=g.battleReport(d.battle)
      if(report){
        d.after=report;d.read=0;d.stage='reportBattle';d.fraction=0
        if(s.trip.post)me().merit=g.state().people[g.control].merit
        else if(column().moving)me().careerSite=null
        note('桶狭间 · '+(report.won?'胜利':report.draw?'双方撤离':'败退'))
      }else if(!d.frontNews){
        const news=g.frontReport(d.battle)
        if(news){
          d.frontNews=news
          d.stage='frontNews';d.read=0
        }
      }
      return column()
    }
    if(d.stage==='gather'){
      const ticks=Math.min(Math.ceil(Math.min(seconds,1)*600),d.until-g.time)
      if(ticks>0)g.advance(ticks)
      gather()
      return column()
    }
    if(d.stage!=='march'&&d.stage!=='returning'&&d.stage!=='fallback')return
    const before=column()
    if(!before||before.arrived)return
    const speed=Math.max(1,(before.arrival-before.issuedAt)/(before.target==='atsuta'?32:12))
    d.fraction=(d.fraction??0)+Math.min(seconds,1)*speed
    const elapsed=Math.min(Math.floor(d.fraction),before.arrival-g.time)
    if(!elapsed)return
    const step=g.advance(elapsed,{stop:'skirmish_started'})
    d.fraction-=step.elapsed
    const point=column()
    if(point.arrived){
      if(d.stage==='fallback'){
        if(point.contact)me().clash=point.contact
        d.stage=point.contact?'flankClash':'flankArrived';d.fraction=0
        note(point.contact?'本队接敌':'撤至'+point.siteName)
        return column()
      }
      if(d.stage==='returning'&&s.trip.post&&!(s.trip.post.id===person('lord').id&&d.after.won)){
        d.stage='station';d.fraction=0;note('撤回'+point.siteName)
        return column()
      }
      if(d.stage==='returning'&&point.site===s.trip.from&&!point.contact){
        disband()
        return
      }
      me().careerSite=point.site
      d.stage=point.contact?'contact':({atsuta:'halt',zen:'zen',naka:'naka'}[point.site]??'hold')
      note(point.contact?'本队接敌':'随军抵达'+point.siteName+' · 候命')
    }
    return column()
  }
  return {task,begin,tick,rest,advanceScene,advanceColumn,enabled,column,briefing,readDispatch,proposeAward,issueAwards,
    get mayCouncil(){return c.id===session.id},
    get definition(){return session},say}
}

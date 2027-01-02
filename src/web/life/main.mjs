import {registerCues} from '../../combat/sound.mjs'
import {createAudioMixer} from '@astra/engine/audio'
import {mountField} from 'dojo-field'
import {bowSight} from '../shared/bow-sight.mjs'
import {shiftGesture,mouseLook} from './field-control.mjs'
import {taskStrip,fieldDial,fieldHour} from '@shared/field-status'
import {fieldActions} from '../shared/field-actions.mjs'
import {companyCommand} from './company-command.mjs'
import {firstVolume} from './book.mjs'
import {experience} from './experience.mjs'
import {approach,dressApproach} from './okehazama.mjs'
import {sunrise,sunriseDate} from './sunrise.mjs'
import {townScene} from './scene.mjs'
import {councilAgenda,volunteerPaper,decreeSheet,amountPaper} from './council-view.mjs'
import {createGamepadReader,radialStick} from '@astra/engine/input'
import {menuButton} from '../shared/character-control.mjs'
import {utterance} from '../shared/utterance.js'
import {travelRoutes} from '../world/travel.js'
import {mapSites} from '../world/settlements.js'

const $=selector=>document.querySelector(selector)
const data=JSON.parse($('#data').textContent)
$('#data').remove()
$('#ow-theater').style.setProperty('--paper','url('+data.art.paper+')')
const book=$('#book'),field=$('#field'),canvas=$('canvas')
for(const [key,url] of Object.entries(data.art))$('main').style.setProperty('--'+key,'url("'+url+'")')
async function roads({hash,places,atlas,layers}){
  const roster=mapSites(places,atlas)
  const [far,fields,strokes]=await Promise.all(layers.map(async url=>{
    const raw=await fetch(url)
    return new Uint8Array(await new Response(raw.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  }))
  const surface=far.subarray(3960*2520*3),lines=fields.subarray(2200*1400*6)
  for(let i=3;i<surface.length;i++)if(i%(3960*3)>=3)surface[i]+=surface[i-3]
  for(let i=0;i<lines.length;i+=3){lines[i+2]=lines[i]&2;lines[i]&=1}
  return {hash,roster,grid:travelRoutes(surface,lines,roster,strokes.subarray(64,64+3960*2520))}
}
let mixer,ctx
const audible=[]
function startSound(){
  if(!window.AudioContext)return
  if(!mixer){
    ctx=new AudioContext()
    mixer=createAudioMixer(ctx)
    registerCues(ctx,mixer,data.actors.audio.cues)
  }
  if(ctx.state==='suspended')mixer.unlock()?.catch(()=>{})
}
function play(cue,options,marker){
  if(!mixer||document.hidden||game?.area.phase!=='free')return
  if(mixer.play(cue,options)){
    audible.push({...marker,time:performance.now()})
    if(audible.length>384)audible.shift()
  }
}
function listen(){
  if(!mixer)return
  const a=game.player
  mixer.listen([a.x,a.y,1.5],[-Math.cos(a.heading),-Math.sin(a.heading),0])
}
addEventListener('keydown',startSound)
addEventListener('pointerdown',startSound)
document.addEventListener('visibilitychange',()=>{if(document.hidden)mixer?.clear()})
const slot=data.kiyosu?'taikou-life-kiyosu-01':'taikou-life-01'
let saved
try{saved=JSON.parse(localStorage.getItem(slot))}catch{}
let developer=false,game,scene,loading=false,last=0,previous='',lastSave=0,travelFrame=null
const shift=shiftGesture(),mouse=mouseLook()
const keys=new Set(),sample=createGamepadReader()
const prepare=Promise.all([townScene(canvas,data,play),roads(data.roads)])
const date=()=>sunriseDate(game.now)
function checkpoint(force=false){
  if(developer||!game||(!force&&game.area.phase!=='free'))return
  const stamp={...game.save(),label:game.place+'　'+date()}
  try{localStorage.setItem(slot,JSON.stringify(stamp));lastSave=game.now}catch(err){console.warn(err)}
}
function make(tag,parent,cls,words){
  const e=document.createElement(tag);e.className=cls
  if(words)e.textContent=words
  parent.append(e);return e
}
const gear=$('#kit'),meters=mountField(gear,{katana:true,viewport:$('main')})
const sight=bowSight(gear,field)
const hudStyle=document.createElement('style')
hudStyle.textContent='.field :is(.ability,.fieldnav,.fieldTips,.gripHelp,#camp){display:none}.field .vitals{top:118px;left:173px}'
gear.shadowRoot.append(hudStyle)
// 专项 05 r15 J39 / J40. Disclosure changes only the presentation.
const disclosure={expanded:false}
let marker,shown,updateKeycap,deviceHint=null
function hint(device){
  deviceHint=device
  updateKeycap?.(device)
}
function orient(){
  if(!marker)return
  const {target,ready,role}=shown?.target?{target:shown.target,ready:true}:game.guide
  const {x,y,angle}=scene.bearing(target,ready?1.91:undefined)
  const steps=Math.ceil(Math.hypot(target.x-game.player.x,target.y-game.player.y)/.775)
  const name=role==='elder'&&!ready?'武士':target.name
  const text=ready?'':name+'　'+steps+' 步'
  marker.classList.toggle('near',!!ready)
  if(marker.textContent!==text)marker.textContent=text
  marker.style.left=x+'%'
  // Never drag a distant landmark upwards with the traveller's jumping feet.
  // Occlude it briefly if a jump crosses the label or the shoulder is returning.
  const jump=scene.control.state()?.jump
  marker.style.visibility=scene.returning||jump&&Math.abs(x-45)<13?'hidden':''
  marker.style.top=Math.max(12,y)+'%'
  marker.style.setProperty('--angle',angle+'rad')
}
function fieldInfo(a,p){
  const hud=make('div',field,'hud')
  fieldDial(hud)(fieldHour(game.now,8))
  make('b',hud,'',a.name)
  make('span',hud,'',a.role==='retainer'&&!a.eligible?'织田家':'织田家 · '+a.rank)
  make('small',hud,'','永禄三年　'+date()+'日')
  gear.hidden=p==='sleep'||p==='dispatch'||p==='awake'||p==='volunteer'||p==='decree'||p.startsWith('trade-')||p.startsWith('report-')||!!game.councilView?.active
  meters.vitals(a.hp,a.max,a.stamina,a.medicine)
  if(game.councilView?.active)councilAgenda(field,game.councilView,make)
  if(p!=='free')return
  const q=game.guide
  if(q){
    taskStrip(field,disclosure,'taskDetail')(q)
    if(q.target&&q.target!==game.player)marker=make('div',field,'bearing')
  }
  if(shown){
    if(shown.target&&!marker)marker=make('div',field,'bearing')
    updateKeycap=fieldActions(field,shown,id=>send('ok',id))
    updateKeycap(deviceHint)
  }
}
function display(){
  const s=game.area,a=game.player,p=s.phase
  if(p==='travel'){startWorldTrip();return}
  const offer=game.context
  const cv=game.councilView
  const sig=[p,s.line,s.focus,a.id,game.place,offer?.id,game.guide?.title,date(),Math.floor(game.now/3600),s.revision].join('-')
  if(sig===previous)return
  if(field.dataset.mode!==p){
    keys.clear();shift.clear();press=null;anchor=null;mouse.clear();cursor=false
    if(p!=='free')releaseMouse()
  }
  previous=sig;field.dataset.mode=p;marker=null;shown=offer;updateKeycap=null
  field.replaceChildren();gear.hidden=true
  field.classList.toggle('council',!!cv?.active)
  const tradePhases=['trade-menu','trade-qty','trade-quote','trade-sold','report-ask','report-dismiss','report-amount-ask','report-amount','report-confirm','report-ack','report-praise','report-merit']
  if(s.council?.active||p==='volunteer'||p==='decree'||tradePhases.includes(p)||['free','rest','sleep','awake','dispatch'].includes(p)){
    fieldInfo(a,p)
    if(p==='free')checkpoint()
  }
  if(p==='volunteer')return volunteerPaper(field,cv,make,send)
  if(p==='decree')return decreeSheet(field,cv,make,send)
  if(p==='trade-qty')return amountPaper(field,game.tradeView,make,send)
  if(p==='report-amount')return amountPaper(field,game.reportView,make,send)
  if(['free','sleep'].includes(p))return
  const {speaker,words,choices}=s.text
  if(p!=='rest')utterance(make('div',field,''),speaker,words,make,false,!choices.length)
  answerButtons(choices.map((choice,i)=>p==='rest'&&!i?choice+'　'+words:choice),
    s.focus,i=>send('focus',i),i=>{send('focus',i);send('ok')})
}
function answerButtons(labels,current,focus,confirm){
  const parent=make('div',field,'answers')
  labels.forEach((label,i)=>{
    const item=make('button',parent,i===current?'current':'',label)
    item.onpointermove=()=>{if(!item.classList.contains('current'))focus(i)}
    item.onclick=e=>{e.stopPropagation();confirm(i)}
  })
}
const menu=firstVolume(book,saved,data.chapter,async bookmark=>{
  if(loading)return
  loading=true
  const [view,map]=await prepare
  scene=view;game=experience(map,bookmark,sunrise(map,data.dialogue),view.district,view.control)
  if(game.area.trip?.post||game.player.role!=='retainer')developer=true
  if(!game.area.trip?.post){
    view.control.bind(game.player)
    await scene.render(game,.04)
  }
  book.hidden=true;field.hidden=false;keys.clear()
  last=performance.now();loading=false
  display()
  if(game.area.phase==='travel')startWorldTrip()
  Object.defineProperty(window,'taikouInspect',{value:Object.freeze({
    moveYaw:()=>scene.heading-Math.PI/2,shot:scene.shot,wind:scene.breeze.set,windAt:(east,north,height)=>scene.breeze.wind([east,height,-north]),
    outfit:selection=>{
      if(game.area.phase!=='free'||!scene.outfit(game.player,selection))return false
      developer=true
      return true
    },
    battleSave:()=>developer?game.save():null,
    animation:scene.inspectAnimation,previewPose:scene.previewPose,soundTrack:()=>structuredClone(audible),
    action:()=>({...scene.control.state(),blocked:scene.gear.blocked}),current:game.snapshot,sound:()=>mixer?.stats,take:id=>{const previousUnit=game.itinerary()?.column?.unit,ok=game.switchTo(id);if(ok){developer=true;keys.clear();shift.clear();press=null;anchor=null;mouse.clear()
      if(inField)theater.reseat()
      else if(travelFrame&&previousUnit===game.itinerary()?.column?.unit){routeKey='';updateRoute()}
      else if(travelFrame)closeMap()
      else display()
    };return ok}
  })})
})
let theater,approachSite,inField=false,routeKey=''
async function enterBattle(){
  if(inField)return
  const site=game.itinerary().column?.site==='pass'?
    (approachSite??=approach(data.stage.okehazama)):null
  const session=game.engage(site)
  if(!session)return
  inField=true
  checkpoint(true)
  const host=$('#ow-theater')
  const {theater:build}=await import('@owari/theater')
  const assets={...data.stage,site,dressApproach,actionAudio:data.actors.audio,
    companyUI:ui=>companyCommand({...ui,portraits:data.chapter.portraits,save:()=>checkpoint(true)}),
    weather:game.itinerary().column.weather,
    field:{...data.actors,people:{...data.actors.people,[Object.values(game.area.people).find(a=>a.role==='retainer').id]:data.stage.retainer}}}
  theater??=await build(host,assets)
  const fight=session.game.fight
  session.game.fight=(input,combat)=>{
    const result=fight(input,combat)
    if(result.result||game.now-lastSave>=2)checkpoint(true)
    return result
  }
  travelFrame.blur()
  theater.run(session.game,session.front,()=>{
    inField=false
    checkpoint(true)
    updateRoute()
  },disclosure)
}
let routeFocus=0
// Special 05 N11/N14. Editing one proposal never authorizes the batch.
function showRoll(line,focus){
  const {site,won,draw,rows,canPay,balance,settled,total,remaining}=line.roll
  const cash=value=>value.toLocaleString('zh-CN')+' 贯'
  const nameOf=row=>row.name==='同备的足轻'?row.label+'队长':row.name
  const layer=make('div',field,'paper-layer army-roll')
  const sheet=make('section',layer,'paper-view roll-sheet')
  const header=make('div',sheet,'paper-head')
  make('i',header,'paper-icon')
  make('h2',header,'',won?'战报与论功':'收兵点名')
  const seat=rows.find(row=>row.member)
  const role=seat?.member.acting||seat?.member.former?seat.label+'代将 ':seat&&game.player.role!=='ashigaru'?seat.label+'队员 ':''
  const identity=(balance!==null?'主将 ':role)+game.player.name
  make('span',header,'paper-byline',identity+'　·　'+site+'　·　'+(won?'得胜':draw?'两军撤离':'败退'))
  const head=make('div',sheet,'roll-line roll-head')
  for(const word of ['统领','出阵','伤亡','归队','战功','功勋',settled?'实赏':'拟赏'])make('span',head,'',word)
  const detail=make('section',layer,'paper-view roll-detail')
  make('h2',detail,'',won?'论功行赏':'各备点名')
  const subject=make('div',detail,'roll-lord')
  const action=make('p',detail,'')
  const award=make('p',detail,'roll-message')
  const grant=make('button',detail,'roll-grant')
  grant.hidden=true
  if(balance!==null){
    detail.classList.add('funded')
    const funds=make('div',detail,'roll-funds')
    make('span',funds,'',total?'拟赏后余':'剩余军费')
    make('strong',funds,'',cash(remaining??balance))
    if(settled)make('p',detail,'roll-issued','本役已发赏 '+cash(rows.reduce((sum,r)=>sum+r.paid,0)))
  }
  function refresh(){
    checkpoint(true)
    layer.remove()
    showRoll(game.briefing,routeFocus)
  }
  grant.onclick=()=>{
    const row=rows[routeFocus]
    if(!row.eligible||layer.inert)return
    const max=remaining+row.offer
    layer.inert=true
    amountPaper(field,{kind:'award',title:nameOf(row)+'　·　赏金',min:0,max,value:row.offer,
      prompt:'可调 0 至 '+cash(max),hint:'',unit:''},make,(action,value)=>{
      if(action==='amount'&&!game.proposeAward(row.leader,value))return
      field.querySelector('.award-layer').remove()
      layer.inert=false
      if(action==='amount')refresh()
      else layer.focus({preventScroll:true})
    })
  }
  const portrait=(node,row)=>{
    const image=data.chapter.portraits?.[row.leader]??Object.values(data.chapter.portraits??{}).find(p=>p.names.includes(row.name))
    const face=make('i',node,'',image?'':row.label)
    if(image)face.style.backgroundImage='url('+image.url+')'
    make('strong',node,'',nameOf(row))
  }
  function select(i){
    routeFocus=(i+rows.length)%rows.length
    const row=rows[routeFocus]
    buttons.forEach((node,n)=>node.classList.toggle('current',n===routeFocus))
    subject.replaceChildren()
    portrait(subject,row)
    const service=[row.rounds?'列阵交锋'+row.rounds+'合':'',row.downs?'击倒'+row.downs+'人':'',
      row.trophies?(row.defeated.length?'亲讨'+row.defeated.join('、'):'部下讨取敌将')+'，另计'+row.trophies*4+'功':''].filter(Boolean)
    action.textContent=row.label+(row.place?'　战功第'+row.place:'')+'　归队'+row.fit+'人。'+
      (row.wounded?(row.member?.former?'本人接旗后负伤，'+(row.successor?'由'+row.successor+'接替。':'交还指挥。'):
          row.member?.acting?'统领负伤，本人接旗，战毕交还指挥。':
          row.successor?'统领负伤，'+row.successor+'接旗。':'统领负伤。'):'')+
      (service.length?(row.firstRound>1?'自第'+row.firstRound+'合起，':'')+service.join('、')+'。':'')
    const recognition=row.merit?'得胜归队，已记武士功勋一点。':
      won&&row.wounded?'本备战功照录。统领负伤，未记个人随军功勋。':'本次未记随军功勋。'
    award.textContent=recognition+
      (row.paid?'已领赏金 '+cash(row.paid)+'。'+(row.leader===game.player.id?'现有私财 '+cash(game.player.money)+'。':''):
        settled&&balance!==null&&row.own?'主将不自赏。各备赏额由主将裁定。':
        canPay&&row.own?'主将不自赏。可择部将拟赏。':
        row.defeated.length?'讨取之功另录。':'')
    if(row.member){
      const {hits,credit,wounded,defeated,cover}=row.member
      const personal=defeated.length?'亲讨'+defeated.join('、')+'。':'命中不单计战功。'
      const extra=cover?'替'+cover.name+(cover.kind==='block'?'挡下一击。':'打断敌兵起手。'):''
      award.textContent=extra+'本人命中'+hits+'次，'+personal+
        (credit?'随军功勋加一。':wounded?'负伤，未记随军功勋。':'未得胜，未记随军功勋。')
    }
    grant.hidden=!row.eligible
    if(row.eligible){
      grant.replaceChildren()
      make('span',grant,'','拟赏')
      make('strong',grant,'',cash(row.offer)+'  ›')
    }
  }
  const buttons=rows.map((r,i)=>{
    const button=make('button',sheet,'roll-line')
    portrait(make('div',button,'roll-lord'),r)
    const amount=r.paid||r.offer
    const shown=amount?cash(amount):settled&&r.paid===undefined?'未详':'—'
    for(const v of [r.mustered,r.losses,r.fit,r.score??'未录',r.merit?'＋'+r.merit:'—',shown])
      make('span',button,'',String(v))
    button.onclick=()=>select(i)
    button.onpointermove=()=>select(i)
    button.onfocus=()=>select(i)
    return button
  })
  const totals=make('div',sheet,'roll-line roll-total')
  make('strong',totals,'','全军')
  for(const key of ['mustered','losses','fit'])make('strong',totals,'',String(rows.reduce((n,r)=>n+r[key],0)))
  const close=make('button',layer,'roll-done',total?'确认发赏 '+cash(total):'返回军阵')
  close.onclick=()=>{
    if(!total)return readRoute()
    if(game.issueAwards())refresh()
  }
  layer.tabIndex=-1
  layer.focus({preventScroll:true})
  layer.route=action=>{
    if(layer.inert){
      const paper=field.querySelector('.award-layer')
      if(action==='back')paper.querySelector('.amount-actions button').click()
      if(action==='ok')paper.querySelector('.primary').click()
      return
    }
    if(action==='up'||action==='down'){
      layer.focus({preventScroll:true})
      select(routeFocus+(action==='up'?-1:1))
    }else if(action==='list')close.focus()
    else if(action==='back'){
      if(total)layer.focus({preventScroll:true})
      else readRoute()
    }else if(action==='ok'){
      if(document.activeElement===close)close.click()
      else if(!grant.hidden)grant.click()
      else if(total)close.focus()
      else readRoute()
    }
  }
  const first=rows.findIndex(r=>r.eligible)
  select(focus??(first>=0?first:Math.max(0,rows.findIndex(r=>r.own))))
}
function focusRoute(i){
  const items=field.querySelectorAll('.answers button')
  if(!items.length)return
  routeFocus=(i+items.length)%items.length
  items.forEach((item,n)=>item.classList.toggle('current',n===routeFocus))
}
function routeInput(action){
  const sheet=field.querySelector('.army-roll')
  if(sheet)return sheet.route(action)
  if(action==='up'||action==='down')focusRoute(routeFocus+(action==='up'?-1:1))
  else if(action==='ok')readRoute(routeFocus)
}
function updateRoute(){
  if(!travelFrame?.dataset.ready)return
  const route=game.itinerary()
  if(!route)return closeMap()
  const line=game.briefing,stage=game.area.council.dispatch.stage
  const {column:p,actor,name,money,rice}=route
  if(!p)return
  travelFrame.contentWindow.postMessage({type:'life:column',column:p,date:date(),actor,name,money,rice},'*')
  const key=[stage,line?.index,line?.words,p.target,p.weather,p.status].join('/')
  if(key===routeKey)return
  routeKey=key
  field.replaceChildren();gear.hidden=true
  field.dataset.mode='column'
  field.dataset.stage=stage
  field.classList.toggle('reading',!!line)
  travelFrame.inert=!!line||stage==='personal'
  if(line){
    routeFocus=0
    if(line.roll)return showRoll(line)
    const slip=utterance(make('div',field,''),line.speaker,line.words,make,false,!line.choices)
    const portrait=Object.values(data.chapter.portraits??{}).find(x=>x.names.includes(line.speaker))
    if(portrait)make('i',slip,'portrait').style.backgroundImage='url("'+portrait.url+'")'
    slip.tabIndex=0
    slip.focus({preventScroll:true})
    if(line.choices)answerButtons(line.choices.map(c=>c.label),routeFocus,focusRoute,readRoute)
    else slip.onclick=()=>readRoute()
  }else if(stage==='personal'){
    enterBattle()
  }else{
    const result=game.area.council.dispatch.result
    const relief=result?.relief
    taskStrip(field,disclosure,'taskDetail')({kind:'军令',title:p.status,detail:p.regroup?
      (result?.outcome==='负伤'?'同伴将你救下。':'')+(relief?relief.name+'接过了'+relief.label+'的队旗。':'')+
      (result?.lossText??'')+'随队等候战报。':
      p.commanderName+'　'+(p.arrived?'在原地等候后令':'随本队自动行军，可移镜观察。')})
    travelFrame.focus()
  }
}
function readRoute(index){
  if(!inField&&game.readDispatch(index)){
    checkpoint(true)
    updateRoute()
  }
}
function startWorldTrip(){
  if(travelFrame||!game.itinerary())return
  releaseMouse();keys.clear();mouse.clear();shift.clear();press=null;anchor=null
  checkpoint(true)
  travelFrame=document.createElement('iframe')
  travelFrame.title='天下舆图'
  travelFrame.src='world.html?life=1'
  if(game.area.trip.order){
    scene.leaveSite()
    routeKey=''
    field.replaceChildren()
    gear.hidden=true
    $('main').append(travelFrame)
  }else document.body.append(travelFrame)
}
function closeMap(){
  travelFrame.remove();travelFrame=null
  last=performance.now();previous='';display()
}
addEventListener('message',event=>{
  if(!travelFrame||event.source!==travelFrame.contentWindow)return
  const data=event.data
  if(data?.type==='life:request'){
    event.source.postMessage({type:'life:route',route:{...game.itinerary(),date:date()}},'*')
  }else if(data?.type==='life:ready'){
    travelFrame.dataset.ready='1';travelFrame.focus()
    if(game.area.trip.order)updateRoute()
  }else if(data?.type==='life:advance'){
    const column=game.advanceColumn(data.seconds)
    if(!game.itinerary()){checkpoint(true);closeMap();return}
    if(column){
      updateRoute()
      // On a rout the unit has already started moving when the report opens.
      // Persist that boundary before waiting for the reader's next input.
      if(game.briefing||column.arrived&&!column.waiting||game.now-lastSave>=120)checkpoint(true)
    }
  }else if(data?.type==='life:position'&&game.navigate(data)){
    if(data.enter)closeMap()
    else if(data.position.id||data.position.paused||game.now>lastSave)checkpoint(true)
  }
})
function send(action,id){
  if(!action||loading)return
  if(!game)return menu(action)
  if(game.area.phase==='free'){
    if(id&&id!==shown?.id)return
    if(action==='ok'&&!shown)return
  }
  game.act(action,id??shown?.id);display()
}
const binds={Enter:'ok',' ':'ok',Escape:'back',Backspace:'back',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'up',ArrowRight:'down',
  e:'ok',E:'ok',Tab:'list'}
addEventListener('keydown',event=>{
  if(inField){theater?.key(event);return}
  if(travelFrame){
    if(field.querySelector('.award-layer')&&event.key!=='Escape')return
    if(game.briefing&&binds[event.key]){
      event.preventDefault()
      if(!event.repeat)routeInput(binds[event.key])
    }
    return
  }
  if(event.target.closest('.amount-paper')&&(event.key==='Tab'||event.target.matches('button')&&['Enter',' '].includes(event.key)))return
  if(event.target.matches('input,select')&&event.key!=='Escape')return
  hint(null)
  if(event.repeat)return
  if(event.target.closest('.quest')&&event.key==='Enter')return
  keys.add(event.code)
  if(game?.area.phase==='decree'&&event.code==='Space'){
    event.preventDefault();send('list');return
  }
  if(game?.area.phase==='free'&&!loading){
    if(event.code==='Escape'){
      cursor=true;anchor=null;mouse.clear();releaseMouse()
    }else if(cursor&&['KeyW','KeyA','KeyS','KeyD','AltLeft','AltRight'].includes(event.code)){
      captureMouse()
    }
    if(event.code==='ShiftLeft'||event.code==='ShiftRight'){
      shift.down(event.timeStamp);return
    }
    if(event.code==='Tab'){event.preventDefault();return}
    const action={Space:'jump',AltLeft:'aim',AltRight:'aim',KeyX:'cancel',Escape:'cancel',
      KeyF:aimInput()?'zoom':'heavy'}[event.code]
    if(action){event.preventDefault();scene.control.command(action);return}
  }
  if(binds[event.key]){event.preventDefault();send(binds[event.key])}
})
function aimInput(){
  return keys.has('AltLeft')||keys.has('AltRight')||padKeys[6]
}
addEventListener('keyup',e=>{
  if(!keys.delete(e.code)||game?.area.phase!=='free'||loading)return
  if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')){
    if(shift.up(e.timeStamp)){
      const dir=scene.move(keys.has('KeyD')-keys.has('KeyA'),keys.has('KeyW')-keys.has('KeyS'))
      scene.control.command('evade',dir)
    }
  }
  if((e.code==='AltLeft'||e.code==='AltRight')&&!aimInput()){
    e.preventDefault();scene.control.command('lower')
  }
})
addEventListener('blur',()=>{
  keys.clear();shift.clear();scene?.control.command('cancel');press=null;anchor=null;mouse.clear();releaseMouse()
})
addEventListener('pagehide',checkpoint)
addEventListener('contextmenu',e=>{e.preventDefault();if(!travelFrame&&game?.area.phase!=='free')send('back')})
addEventListener('pointerdown',()=>hint(null),true)
addEventListener('pointermove',e=>{if(e.movementX||e.movementY)hint(null)})
let press=null,anchor=null,cursor=false
function releaseMouse(){
  if(document.pointerLockElement===canvas)document.exitPointerLock()
}
function captureMouse(){
  cursor=false
  if(document.pointerLockElement)return
  // Some embedded browsers deny pointer lock. Keep ordinary mouse look live.
  try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
}
document.addEventListener('pointerlockchange',()=>{
  anchor=null
  if(game?.area.phase!=='free'||document.hidden){releaseMouse();return}
  cursor=document.pointerLockElement!==canvas
  if(cursor)mouse.clear()
})
canvas.onmouseleave=()=>{anchor=null}
canvas.onmousemove=e=>{
  if(game?.area.phase!=='free'||loading||cursor)return
  const locked=document.pointerLockElement===canvas
  const x=locked?e.movementX:anchor?e.clientX-anchor.x:0
  const y=locked?e.movementY:anchor?e.clientY-anchor.y:0
  anchor={x:e.clientX,y:e.clientY}
  if(x||y)mouse.move(x,y)
}
canvas.onpointerdown=e=>{
  if(!game||loading)return
  const free=game.area.phase==='free'
  if(free&&e.pointerType==='mouse'&&(e.button===0||e.button===2))captureMouse()
  if(e.button===2){
    if(free)scene.control.command(aimInput()?'zoom':'heavy')
    return
  }
  if(e.button!==0)return
  if(e.pointerType!=='mouse'||!free)canvas.setPointerCapture(e.pointerId)
  press={x:e.clientX,y:e.clientY,phase:game.area.phase,aim:free&&!!aimInput()}
  if(press.aim)scene.control.command('nock')
  else if(free&&e.pointerType==='mouse')scene.control.command('down')
}
canvas.onpointermove=e=>{
  if(e.pointerType==='mouse'||game?.area.phase!=='free'||!press)return
  if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press.drag=true
  if(press.drag)scene.look(e.movementX*.005,e.movementY*.004)
}
addEventListener('pointerup',e=>{
  if(e.button!==0||!press)return
  const start=press
  press=null
  if(start.phase!==game.area.phase)return
  if(start.aim)scene.control.command('up')
  else if(start.phase!=='free'){
    if(!game.area.text?.choices.length)send('ok')
  }else if(e.pointerType!=='mouse'&&!start.drag)scene.control.command('down')
})
canvas.onpointercancel=()=>{press=null;scene?.control.command('cancel')}
canvas.onwheel=e=>{if(game?.area.phase==='free')scene.zoom(Math.exp(Math.sign(e.deltaY)*.08))}
let held,padKeys=[]
async function frame(t){
  // Keep the 60 Hz street simulation in real time through short render stalls.
  // Still bound catch-up on tab resume, loading and dialogue transitions.
  if(travelFrame){
    if(!inField&&game.briefing){
      const {device}=sample(),button=menuButton(device).key
      if(button&&button!==held)routeInput(binds[button])
      held=button
    }
    requestAnimationFrame(frame);return
  }
  const cap=game?.area.phase==='free'&&!loading&&!document.hidden ? .2 : .1
  const dt=Math.max(0,Math.min(cap,(t-last)/1000));last=t
  const {device,disconnected}=sample(),button=menuButton(device).key
  if(disconnected)hint(null)
  if(device&&(button||device.axes.some(v=>Math.abs(v)>.25)))hint(device)
  const pad=device?.buttons.map(b=>b.pressed)??[]
  const free=game?.area.phase==='free'&&!loading
  if(game?.area.phase==='decree'&&pad[2]&&!padKeys[2])send('list')
  if(free){
    const edge=i=>pad[i]&&!padKeys[i]
    const command=scene.control.command
    if(disconnected)command('cancel')
    if(edge(6))command('aim')
    if(!pad[6]&&padKeys[6]&&!keys.has('AltLeft')&&!keys.has('AltRight'))command('lower')
    if(edge(0)&&!shown)command('jump')
    if(edge(2)||edge(7))command(pad[6]?'nock':'down')
    if(!pad[2]&&!pad[7]&&(padKeys[2]||padKeys[7]))command('up')
    if(edge(3))command(pad[6]?'zoom':'heavy')
    if(edge(1)&&!shown)command('evade')
  }
  if(button&&button!==held&&(!free||button==='Enter'))send(binds[button])
  held=button;padKeys=pad
  if(game&&!loading){
    const axes=device?.axes||[],[x,y]=radialStick(axes[0],axes[1]),[u,v]=radialStick(axes[2],axes[3])
    if(free){
      mouse.step(dt,scene.look)
      scene.look(u*dt*2.7,v*dt*2.3)
    }
    const [dx,dy]=scene.move(x+keys.has('KeyD')-keys.has('KeyA'),-y+keys.has('KeyW')-keys.has('KeyS'))
    listen()
    game.tick(dt,dx,dy,{sprint:shift.sprint(t)||pad[10],runUp:shift.ramp(t),
      guard:keys.has('KeyQ')||keys.has('Tab')||pad[4],heading:scene.heading,shoot:scene.gear.fire})
    display()
    if(game.area.phase==='sleep'){
      const h=game.area.council.dispatch.homecoming
      const progress=h?.step==='sleep'?(game.now-h.since)/(h.until-h.since):game.now/86400
      const fade=Math.abs(1-progress*2)
      canvas.style.filter='brightness('+(h?.step==='sleep'?Math.pow(fade,4):.08+.92*fade)+')'
    }else canvas.style.filter=game.now>=86400?'brightness(1.08)':''
    if(game.now-lastSave>=8)checkpoint()
    await scene.render(game,dt)
    meters.stamina(game.player.stamina)
    field.classList.toggle('aiming',scene.control.aiming)
    sight(scene.control.state(),scene.gear.blocked)
    orient()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

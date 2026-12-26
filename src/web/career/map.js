import {radialStick as careerStick} from '@astra/engine/input'

function careerProfiles(){
 // Keep the original save indices and starting funds separate from the transcribed text.
 const cash=[18,16,8,15,24],icons=[845,855,849,540,865]
 return careerText[4].people.map(([name,age,story,goal,work],i)=>
  [name,story.slice(0,-3),story,cash[i],age,goal,work,icons[i]])
}
// Small cutout motifs remain legible when four ranks share a single cell.
const careerMarks={
 足轻:'M12 1L23 8 20 10H4L1 8ZM5 11H19L22 19 17 22 12 17 7 22 2 19ZM11 11V16H13V11Z',
 骑马:'M4 22L5 15 12 10 7 12 4 11 1 9 6 4 6 1 10 3 14 2 18 5 22 12 20 22 16 16 12 19 9 22ZM7 6V8H9V6Z',
 火枪:'M1 19L7 13 6 11 10 9 11 10 20 1 23 4 13 14 10 14 6 23ZM13 7L10 4 8 6 10 9Z',
 水军:'M1 15L8 16 23 14 19 20 6 21ZM11 2H13V14H11ZM14 3L20 5 21 13H14ZM3 13L9 5V13Z',
 弓术:'M2 4L11 2 19 5 22 13 20 22 17 20 19 13 17 8 11 5 4 7ZM1 21L16 6 18 8 4 22ZM2 7L17 22 19 21 3 5Z',
 武艺:'M4 21L2 19 7 14 4 11 6 9 9 12 21 1 23 1 21 6 12 15 15 18 13 20 10 17Z',
 军学:'M1 3Q7 2 11 5V22Q7 19 1 20ZM13 5Q18 2 23 3V20Q18 19 13 22ZM5 7V16H7V7ZM17 7V16H19V7Z',
 忍术:'M3 2L12 7 22 2 17 12 22 22 12 17 2 22 7 12ZM12 9L9 12 12 15 15 12Z',
 建筑:'M12 1L21 6H3ZM6 7H18L23 12H1ZM5 13H19V17L23 20V22H1V20L5 17ZM10 14V19H14V14Z',
 开垦:'M2 20L16 3 19 5 5 23ZM8 4L11 1 23 12 20 19 14 13 16 10Z',
 矿山:'M1 21L9 3 16 15 19 8 24 21ZM6 17L10 9 12 12Z',
 算术:'M1 3H23V21H1ZM4 6V10H7V6ZM10 6V10H14V6ZM17 6V10H20V6ZM4 13V18H7V13ZM10 13V18H14V13ZM17 13V18H20V13Z',
 礼法:'M1 8Q12 -3 23 8L13 20H11ZM6 7L10 15 8 6ZM11 5L12 15 13 5ZM16 6L14 15 18 7ZM10 21H14V23H10Z',
 辩才:'M4 22V17L1 14 3 12V8C4 0 17 -1 19 8L23 13 19 14 18 18 14 18 14 22ZM13 8V10H16V8Z',
 茶道:'M1 7H23Q22 17 16 18H8Q2 17 1 7ZM7 19H17V22H7ZM8 1L11 5H9L6 1ZM14 1L17 5H15L12 1Z',
 医术:'M1 9H23Q22 18 15 20H9Q2 18 1 9ZM12 8L18 1Q22 0 21 4L17 8ZM8 21H16V23H8Z'
}
function careerEdition(g){
 const {body,dialog,make,button,profiles,load,library,start,fresh,back,panel,next,close,save,go,city,town,api,street,walk,endStreet}=g
 const {travel,desk}=api
 body.classList.add('career')
 // Numbers refer to the supplied captures in input/太阁UI参考.
 const t=careerText,chapter=t[2],record=t[5],menu=t[16]
 const volume=careerVolume()
 const cards=[['刀法三段','武艺',849],['河仓引见','人物',865],['鸣海道中','名所',540],['城中差使','主命',845],['道馆初胜','武艺',855]]
 let lastHero=0,padMode=false,titleCard=4
 function turnProfile(dir){
  const item=g.stack.at(-1)
  if(item?.id!=='profile')return false
  lastHero=(item.arg+profiles.length+dir)%profiles.length
  item.arg=lastHero
  item.focus=dialog.querySelector('.choice:focus')?.id||'j-start'
  g.stack.at(-2).focus='j-hero'+lastHero
  g.draw()
  return true
 }
 function leafTurn(code){
  if(code!=='ArrowLeft'&&code!=='ArrowRight')return false
  const option=dialog.querySelector('.settingsSwitch:focus')
  if(option){
   if(option.getAttribute('aria-checked')!==String(code==='ArrowRight'))option.click()
   return true
  }
  return turnProfile(code==='ArrowLeft'?-1:1)
 }
 function photo(el,src,alt=''){
  const img=make('img',el,'still');img.src='./career-art/'+src;img.alt=alt;return img
 }
 function symbol(el,n){const i=make('i',el,'sprite');i.style.background='var(--s'+n+')';return i}
 function ranks(el,label,value,count){
  if(value==null){el.textContent='－－－';return}
  el.setAttribute('role','img')
  el.setAttribute('aria-label',label+' '+value+'/'+count)
  el.title=label+'　'+value+' / '+count
  const path=careerMarks[label]
  for(let i=0;i<count;i++){
   const pip=make('i',el,i<value?'earned':'')
   if(!path)continue
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.setAttribute('viewBox','0 0 24 24')
   svg.setAttribute('aria-hidden','true')
   const cut=document.createElementNS(svg.namespaceURI,'path')
   cut.setAttribute('fill-rule','evenodd')
   cut.setAttribute('d',path)
   svg.appendChild(cut);pip.appendChild(svg)
  }
 }
 function headshot(el,i){
  const p=make('div',el,'oldFace')
  p.style.backgroundPosition='-'+396/120+'em -'+(149+165*i)/120+'em'
  p.setAttribute('aria-label',profiles[i][0])
 }
 function abilities(info,person){
  make('div',info,'sectionName',record.ability)
  const stats=make('div',info,'aptitudes')
  for(const [label,value] of Object.entries(person.ratings)){
   const stat=make('div',stats,'rating')
   make('span',stat,'',label)
   const track=make('div',stat,'track')
   make('i',track).style.width=value+'%'
   make('strong',stat,'',value)
  }
  make('div',info,'sectionName',record.skill)
  const row=make('div',info,'crafts')
  for(const [label,level] of Object.entries(person.skills)){
   const skill=make('div',row,'craft')
   make('span',skill,'',label)
   ranks(make('div',skill,'marks'),label,level,4)
  }
 }
 // Read the opening and council as successive shots. The stack owns the selected
 // answer, so looking up a retainer never accepts a commission.
 function dayband(parent,s,hero,place){
  const band=make('div',parent,'dayband')
  const lines=make('div',band)
  make('b',lines,'',hero[0].replaceAll(' ',''))
  make('span',lines,'',s.who?t.profiles?.[hero[0].replaceAll(' ','')]?.rank||hero[1]:record.rank)
  make('span',lines,'','永禄三年 五月'+(s.day===12?'十二':'十三')+'日')
  make('span',lines,'',s.cash+' 文')
  make('div',band,'whereSeal',place)
  return band
 }
 const meeting=t.meeting
 function court({id,arg,page,action,jump}){
  const s=g.state
  if(!s)return false
  const hero=profiles[s.who]
  const stage=shot=>{
   dialog.classList.add('court')
   if(shot==='gate'&&!t.gateStill){
    const gate=make('iframe',page,'still')
    gate.src='./career-street.html?title=gate'
    gate.inert=true;gate.tabIndex=-1;gate.title='清洲城'
   }else photo(page,shot==='gate'?'seiza-gate.jpg':'audience-'+shot+'.jpg')
   dayband(page,s,hero,'清洲城')
  }
  function line(key,speaker,words,fn){
   const box=fn?action(key,'',fn):make('div',page)
   box.classList.add('utterance')
   if(fn)box.replaceChildren()
   if(speaker)make('b',box,'speaker',speaker)
   if(speaker===t[7].speaker)make('i',box,'messenger')
   make('span',box,'words',words)
   if(fn)make('i',box,'carry')
   return box
  }
  function ledger(title,context){
   const sheet=make('div',page,'ledger')
   const header=make('header',sheet,'ledgerTitle')
   make('h1',header,'',title)
   make('span',header,'',context)
   return sheet
  }
  function columns(row,labels){
   row.replaceChildren()
   for(const v of labels)make('span',row,'',v)
  }
  switch(id){
  case 'brief':
   stage('gate')
   line('audience','',s.who?hero[5]+hero[6]:t[9],()=>next(s.who?'commission':'message'))
   action('roam',menu.close,close)
   break
  case 'message':
   stage('gate')
   line('summons',t[7].speaker,t[7].line,()=>next('policy'))
   jump('retainers',t[10])
   break
  case 'policy':
   stage('lord')
   line('orders',t[8].speaker,t[8].line,()=>next('orders'))
   jump('retainers',t[10])
   break
  case 'orders':{
   stage('hall')
   const sheet=ledger('评定','织田家')
   for(const [name,value] of Object.entries(t[13])){
    const row=make('div',sheet,'policyLine')
    make('span',row,'',name);make('b',row,'',value)
   }
   line('',record.name,meeting.thought)
   jump('propose',meeting.propose)
   action('silent',meeting.silent,()=>next('commission'))
   jump('retainers',t[10])
   break
  }
  case 'propose':{
   stage('hall')
   const sheet=ledger(t[14],record.name+'　'+record.rank)
   columns(make('div',sheet,'ruling'),meeting.columns)
   const entries=[...meeting.duties,['采买白布','清洲町','－－－','－－－']]
   entries.forEach((row,i)=>{
    const study=row[0]==='修业',cloth=i===meeting.duties.length
    const item=study||cloth?button(sheet,study?'study':'nominate','',()=>next('commission',study?'study':'cloth')):make('div',sheet,'closed')
    columns(item,row)
    if(!study&&!cloth)make('small',item,'',i<4?'身份不足':'未开放')
   })
   break
  }
  case 'commission':{
   const study=arg==='study'
   stage(s.who?'gate':study?'lord':'hall')
   if(s.who)dialog.classList.add('outside')
   if(study){
    line('',t[8].speaker,meeting.study)
    jump('practice','剑术道馆')
   }else{
    const sheet=ledger('采买白布',s.who?'市川':t[8].speaker)
    for(const [k,v] of [['承办人',hero[0]],['白布','十二匹'],['公款','120 文'],['期限',s.day===12?'明日午前':'今日午前']]){
     const row=make('div',sheet,'policyLine')
     make('span',row,'',k);make('b',row,'',v)
    }
    action('accept',record.accept,()=>{if(s.accepted)return;s.accepted=true;save();panel('quest')})
   }
   break
  }
  case 'retainers':{
   stage(g.stack.some(e=>e.id==='orders')?'hall':'gate')
   const sheet=ledger(t[10],'清洲城　织田家')
   columns(make('div',sheet,'ruling'),['名字','茶席','送礼','喜好','身份','据点','所属','亲密','名声'])
   const rows=make('div',sheet,'houseRows')
   for(const [i,[name,rank,bond,fame]] of t.houses.entries()){
    const item=button(rows,'house'+i,'',()=>next('retainer',i))
    columns(item,[name+'宅','×','×','×',rank,'清洲城','织田家'])
    const hearts=make('span',item,'hearts')
    hearts.setAttribute('aria-label','亲密 '+bond+'/3')
    for(let j=0;j<3;j++)make('i',hearts,j<bond?(bond<1?'half':'full'):'','♥')
    ranks(make('span',item,'standing fame'),'名声',fame,10)
   }
   break
  }
  case 'retainer':{
   stage('hall')
   const [name,rank,bond,fame]=t.houses[arg]
   const sheet=ledger(name,'织田家　清洲城　'+rank)
   const known=t.retainers?.[name]
   if(known)abilities(sheet,known)
   else{
    make('p',sheet,'', '亲密　'+bond+' / 3')
    ranks(make('div',sheet,'standing fame'),'名声',fame,10)
   }
   break
  }
  default:return false
  }
  return true
 }
 function show({id,arg,page,head,say,pair,action,jump,who,act}){
  if(id!=='chapter'&&id!=='history')volume.release()
  const s=g.state
  if(court({id,arg,page,action,jump}))return true
  switch(id){
  case 'title':{
   volume.prepare()
   const recent=load('auto')
   make('h1',page,'mast','太阁世界')
   const desk=make('div',dialog,'writingDesk')
   desk.setAttribute('aria-hidden','true')
   function entry(key,label,print,fn){
    const b=action(key,label,fn||(()=>next(key)))
    const card=photo(desk,'desk-'+print+'.jpg')
    b.onpointermove=()=>{if(document.activeElement!==b)b.focus({preventScroll:true})}
    b.onfocus=()=>{
     titleCard=print
     desk.querySelector('.exposed')?.classList.remove('exposed')
     card.classList.add('exposed')
    }
   }
   if(recent)entry('continue','继续',1,()=>start(recent))
   entry('chapter',t[1].newGame,4)
   if(library().some(r=>r.s))entry('load',menu.load,2)
   entry('cards',t[1].cards,0)
   entry('controls',t[6].controls,6)
   entry('settings',t[1].options,3)
   if(!g.local)say('本次行程仅在当前页保留。')
   break
  }
  case 'chapter':
  case 'history':{
   const choosing=id==='chapter'
   volume.display(page,!choosing,g.prefs.motion,chapter.chapter,()=>next('history'))
   const label=make('div',page,'volumeLabel')
   symbol(label,choosing?723:715)
   make('h1',label,'',t[1].newGame)
   if(choosing){
    const b=action('owari',chapter.chapter,()=>next('history'))
    b.prepend(make('strong',b,'',chapter.year))
    symbol(b,231)
   }else{
    make('p',page,'era',chapter.year+'　'+chapter.chapter)
    make('p',make('div',page,'chronicle'),'',t[3])
    action('new',record.accept,()=>{lastHero=0;next('new')})
   }
   break
  }
  case 'new':{
   make('div',page,'garden')
   const portrait=make('div',page,'portrait'),aside=make('div',page,'identity')
   make('h1',page,'selectHead',t[4].title);make('div',page,'eraLine',chapter.year+'　'+chapter.chapter)
   const tray=make('div',page,'tray')
   function pick(i){
    lastHero=i
    const p=profiles[i]
    portrait.replaceChildren();aside.replaceChildren()
    if(!i)photo(portrait,'figureB.png',p[0]);else headshot(portrait,i)
    symbol(aside,i?p[7]:1509).classList.toggle('clan',!i);make('h2',aside,'',p[0])
    make('div',aside,'',p[5]);make('div',aside,'',p[6])
   }
   profiles.forEach(([name,,story,,age],i)=>{
    const b=button(tray,'hero'+i,'',()=>next('profile',i))
    b.replaceChildren();make('strong',b,'',story)
    make('div',b,'personName',name);make('small',b,'',age+'岁')
    b.onfocus=()=>pick(i)
   })
   pick(lastHero)
   button(page,'decide',record.accept,()=>next('profile',lastHero))
   break
  }
  case 'horse':{
   head('坐骑',who[0])
   action('wearHorse','马',()=>{s.horse=true;travel.equipHorse(true);back()},s.horse?'已装备':'')
   action('removeHorse',s.horse?'卸下':'无',()=>{s.horse=false;travel.equipHorse(false);back()},s.horse?'':'当前')
   break
  }
  case 'party':{
   const v=travel.snapshot()
   head('队伍','一人')
   jump('personal',who[0],identity(s).rank)
   pair('体力',s.vitality??100)
   pair('行旅',travel.course.sailing?'乘船':travel.course.ford?'涉水':v.mounted?'骑马':'步行')
   jump('equipment','装备')
   break
  }
  case 'family':{
   const {name}=identity(s),relatives=t.kin?.[name]||[]
   head('家族',name)
   pair('本人',name)
   for(const [relative,label] of relatives)pair(label,relative)
   if(!relatives.length)pair('亲族','未载')
   break
  }
  case 'forces':{
   const {owner}=identity(s),counts=new Map()
   for(const {owner,chart} of desk.roster){
    if(!owner||owner==='-'||chart)continue
    counts.set(owner,(counts.get(owner)||0)+1)
   }
   head('势力',counts.size+' 势力')
   pair('所属',owner)
   const list=make('div',page,'forceList')
   const ordered=[...counts].sort(([a,n],[b,m])=>Number(b===owner)-Number(a===owner)||m-n)
   for(const [i,[force,count]] of ordered.entries()){
    button(list,'force'+i,force,()=>next('atlas',force),count+' 据点')
   }
   break
  }
  case 'personal':
   arg=s.who
   dialog.classList.add('profile')
   // Share the complete sheet, never the new-game confirmation.
  case 'profile':{
   const [name,role,story,,age,goal,work,icon]=profiles[arg]
   make('div',page,'garden')
   const person=arg?t.profiles?.[name.replaceAll(' ','')]:record
   const image=make('div',page,'portrait')
   if(!arg)photo(image,'figureB.png',record.name)
   else headshot(image,arg)
   make('h1',page,'selectHead',record.title)
   const info=make('div',page,'record')
   const title=make('header',info,'nameLine')
   symbol(title,icon)
   make('h2',title,'',person?.name||name)
   make('small',title,'',age+'岁'+(person?'　'+person.life:''))
   if(person){
    const details=make('div',info,'detailGrid')
    for(const [k,v] of Object.entries({官位:person.facts.官位,身份:person.rank,...person.facts})){
     make('span',details,'',k)
     const val=make('strong',details,v==null?'unknown':'')
     if(k==='名声'||k==='恶名'){
      val.classList.add('standing',k==='名声'?'fame':'infamy')
      ranks(val,k,v,10)
     }else val.textContent=v??'－－－'
    }
    make('p',page,'biography',person.bio)
    abilities(info,person)
   }else{
    make('div',info,'rank',story)
    make('p',info,'memo',goal)
    make('p',info,'memo',work)
   }
   if(id==='personal'){
    jump('people',t[12].info)
    jump('cards',t[1].cards)
    break
   }
   if(load('auto'))make('small',info,'replaceSave','出发会替换最近行程，手动存档保留。')
   action('start',record.accept,()=>start(fresh(arg)))
   jump('settings',t[6].settings)
   const carousel=make('div',page,'turner')
   for(const dir of [-1,1]){
    const b=make('button',carousel,dir===1?'nextHero':'prevHero')
    b.tabIndex=-1;b.ariaLabel=dir===1?'下一位主角':'上一位主角'
    b.onclick=()=>turnProfile(dir)
    if(dir===-1)make('span',carousel,'',role+'　'+(arg+1)+' / '+profiles.length)
   }
   break
  }
  case 'visitors':
   head(arg===81?'清洲城':'清洲町',t[10])
   if(arg===81){
    action('clerk','市川',()=>next('visit',0),'纳户役')
    if(!s.who)jump('retainers',t[10],t.houses.length+'人')
    action('teacher','道馆师范',()=>next('visit',2),'剑术道馆')
   }else{
    action('seller','弥七',()=>next('visit',1),s.rapport>0?'相熟':s.rapport<0?'疏远':'布店掌柜')
    action('host','旅宿掌柜',()=>next('visit',3),'旅宿')
   }
   break
  case 'visit':{
   head(['市川','弥七','道馆师范','旅宿掌柜'][arg],arg===1||arg===3?'清洲町':'清洲城')
   say(t[12].greeting)
   if(arg===0)action('work',s.delivered?'查看功勋':s.paid?'复命':s.accepted?'问差事':'领命',()=>panel(s.delivered?'people':s.paid?'deliver':s.accepted?'quest':'brief'))
   if(arg===1&&s.accepted)action('buy',s.paid?'查看收条':t[23].buy,()=>{close();api.trade()})
   if(arg===2)jump('practice',t[12].match)
   if(arg===3)jump('inn','投宿')
   action('chat',t[12].info,()=>next('rumor',arg))
   break
  }
  case 'rumor':
   head(t[12].info,s.day===12?'五月十二日':'五月十三日')
   pair(...[['市川','清洲城　纳户役'],['弥七','清洲町　布店'],['师范','剑术道馆'],['鸣海　驮队',s.day===12?'明日':'今日']][arg])
   break
  case 'cards':{
   const owned=new Set(s?s.cards:library().flatMap(r=>r.s?.cards||[]))
   head(t[1].cards,owned.size+1+' / '+cards.length)
   const tray=make('div',page,'collection')
   for(const [i,[name,kind,icon]] of cards.entries()){
    const known=!i||owned.has(name)
    const b=button(tray,'card'+i,known?name:'未获得',()=>next(known?'card':'clue',name),kind)
    b.classList.toggle('unknown',!known);b.prepend(symbol(b,icon))
   }
   break
  }
  case 'clue':
   head('未获得','绘札线索')
   pair('未获得',{'河仓引见':api.options[0].name,'鸣海道中':api.options[2].name,'城中差使':api.options[1].name,'道馆初胜':'剑术道馆'}[arg])
   break
  case 'controls':
   head(t[6].controls,'键鼠　／　手柄')
   pair('选择','方向键　／　左摇杆或方向键')
   pair('决定与返回','Enter · Esc　／　A · B')
   pair('手札与菜单','J · Esc　／　X · Menu')
   pair('行旅','G 据点　／　Y')
   pair('途中','空格 暂停　／　A 暂停 · LB 定位')
   pair('町内','WASD · 拖动　／　左摇杆 · 右摇杆')
   pair('办事与视角','E · Tab　／　A · Y')
   pair('选段','按住 E 或 RB ＋ 方向键')
   pair('道馆离场','F10　／　按住 View ＋ Menu')
   break
  default:return false
  }
  return true
 }

 function mode(pad){
  if(padMode===pad)return
  padMode=pad
 }
 function atlas(page){
  const chart=make('div',page,'provinceMap'),map=make('div',chart,'mainland')
  const caption=make('div',chart,'mapName')
  const marks=new Map()
  for(const site of desk.roster){
   if(site.chart)continue
   const marker=make('button',map,'pin')
   marker.tabIndex=-1;marker.title=site.name;marker.ariaLabel=site.name
   marker.style.left=site.x/4.4+'%';marker.style.top=site.y/2.8+'%'
   marker.onclick=()=>next('destination',site)
   marker.onmouseenter=()=>highlight(site)
   marks.set(site.id,marker)
  }
  function highlight(site){
   caption.textContent=site.province+'　'+site.name+(site.chart?'　海外':'')
   map.querySelector('.selected')?.classList.remove('selected')
   marks.get(site.id)?.classList.add('selected')
  }
  function follow(){
   const el=page.querySelector('.sites :focus')||page.querySelector('.sites button')
   if(el)highlight(desk.roster[+el.id.slice(6)-1])
   else{caption.textContent='没有相符的据点';map.querySelector('.selected')?.classList.remove('selected')}
  }
  page.onfocusin=follow;page.querySelector('input').addEventListener('input',follow);follow()
 }
 function decorate(id,page){
  if(!g.state&&g.stack[0]?.id==='title'&&g.stack[1]?.id!=='chapter'&&id!=='title'){
   photo(dialog,'desk-'+titleCard+'.jpg').className='deskBackdrop'
  }
  if(!g.state&&g.stack.some(item=>item.id==='profile')&&(id==='controls'||id==='settings')){
   make('div',dialog,'garden')
  }
  if(['bag','equipment','equip','horse','forces','party','family','receipt'].includes(id))dialog.classList.add('book')
  if(id==='receipt'&&g.state.unreadReceipt){
   g.state.unreadReceipt=false
   save()
  }
  if(id==='personal'){
   const controls=make('div',page,'recordActions')
   controls.append($('j-people'),$('j-cards'),$('j-back'))
  }
  if(id==='profile'){
   const controls=make('div',page,'recordActions')
   controls.append($('j-start'),$('j-settings'),$('j-back'))
   page.querySelector('.turner').before(controls)
  }
  if(id==='settings'){
   for(const [key,left,right] of [['large','标准','大字'],['motion','即时','标准'],['show','收起','显示']]){
    const b=$('j-'+key), value=b.querySelector('small')
    b.classList.add('settingsSwitch');b.setAttribute('role','switch')
    b.setAttribute('aria-checked',String(!!g.prefs[key]))
    b.setAttribute('aria-label',b.querySelector('span').textContent+'　'+value.textContent)
    value.replaceChildren()
    for(const [i,name] of [left,right].entries()){
     const part=make('span',value,'',name)
     part.classList.toggle('current',!!i===!!g.prefs[key])
     part.onclick=e=>{
      if(e.detail&&!!i===!!g.prefs[key])e.stopPropagation()
     }
    }
   }
  }
  if(dialog.classList.contains('court')||['profile','chapter','history','settings','pause','quest','practice'].includes(id)){
   page.querySelectorAll('.choice').forEach(b=>{b.onpointermove=()=>{if(document.activeElement!==b)b.focus({preventScroll:true})}})
  }
  if(id==='atlas')atlas(page)
  if(id==='new')page.querySelectorAll('.tray .choice').forEach(b=>{b.onpointermove=()=>{if(document.activeElement!==b)b.focus({preventScroll:true})}})
  if(dialog.classList.contains('court')){
   const rail=make('div',page,'answers')
   for(const b of page.querySelectorAll(':scope > .choice:not(.utterance)'))rail.append(b)
   page.querySelector('.utterance .words')?.setAttribute('role','status')
   const advance=page.querySelector('button.utterance')
   if(advance)page.onclick=e=>{if(e.target===page)advance.click()}
  }
  if(id==='card'){
   const name=g.stack.at(-1).arg
   symbol(page,cards.find(v=>v[0]===name)?.[2]||845)
   const source={'河仓引见':api.options[0].name,'鸣海道中':api.options[2].name,'城中差使':api.options[1].name}
   make('p',page,'prose',source[name]||'剑术道馆')
  }
  if(id==='people')headshot(page,g.state.who)
  if(id==='quest'&&g.state.who===1&&g.state.accepted&&!g.state.paid){
   const b=button(page,'intel','打听驮队',()=>next('rumor',3),'忍者')
   $('j-back').before(b)
  }
  if(id==='destination')pairOwner(page,g.stack.at(-1).arg)
 }
 function pairOwner(page,site){
  const row=make('div',page,'pair')
  make('span',row,'','所属');make('strong',row,'',site.owner&&site.owner!=='-'?site.owner:'无所属')
  page.querySelector('.choice')?.before(row)
 }
 const list=()=>[...dialog.querySelectorAll('.choice,input')].filter(b=>b.getClientRects().length)
 function move(dir,step=1){
  const items=list(),at=items.indexOf(document.activeElement)
  const n=step>1?Math.max(0,Math.min(items.length-1,at+dir*step)):(at+dir+items.length)%items.length
  items[n]?.focus({preventScroll:true});items[n]?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function quickFocus(dir){
  if(dir==='ArrowUp'){
   const news=fieldHud.querySelector('.courier:not([hidden])')
   if(!news)return false
   news.focus({preventScroll:true})
   return true
  }
  if(dir==='ArrowDown'&&document.activeElement.matches('.courier')){
   document.activeElement.blur()
   return true
  }
  if(dir!=='ArrowLeft'&&dir!=='ArrowRight')return false
  const entries=[...fieldHud.querySelectorAll('.quickEntry')]
  const at=entries.indexOf(document.activeElement),step=dir==='ArrowLeft'?-1:1
  entries[at<0?(step===1?0:entries.length-1):(at+step+entries.length)%entries.length].focus({preventScroll:true})
  return true
 }
 function keyboard(e){
  if(e.isTrusted){mode(false);dialog.classList.add('keynav')}
  if(!dialog.open){
   if(fieldHud&&g.state&&!street()&&!body.classList.contains('observing')&&quickFocus(e.code)){
    e.preventDefault();e.stopImmediatePropagation();return true
   }
   if(e.code==='Escape'&&body.classList.contains('observing')&&!street()&&!api.active()){
    e.stopImmediatePropagation();e.preventDefault()
    if(!e.repeat)$('returnMap').click()
    return true
   }
   return false
  }
  if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','PageUp','PageDown'].includes(e.code)){
   if(e.target.tagName==='INPUT'&&['ArrowLeft','ArrowRight'].includes(e.code))return false
   e.preventDefault();e.stopImmediatePropagation()
   if(leafTurn(e.code))return true
   move(['ArrowRight','ArrowDown','PageDown'].includes(e.code)?1:-1,e.code.startsWith('Page')?7:1)
   return true
  }
  return false
 }
 const send=a=>api.frame()?.contentWindow.postMessage({type:'pad',...a},'*')
 const key=key=>(document.activeElement||body).dispatchEvent(new KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true}))
 let before=[],held='',repeat=0,previous=0,combo=0,stream=false
 const stop=()=>{if(stream)send({stop:true});stream=false}
 function gamepad(now){
  requestAnimationFrame(gamepad)
  const dt=Math.min(.06,(now-previous)/1000);previous=now
  let p
  try{p=Array.from(navigator.getGamepads?.()||[]).find(b=>b?.mapping==='standard')}catch{}
  if(!p||document.hidden||!document.hasFocus()){
   stop();before=p?p.buttons.map(b=>b.pressed):[];held='';combo=0;return
  }
  const down=p.buttons.map(b=>b.pressed),edge=i=>down[i]&&!before[i]
  const [lx,ly]=careerStick(p.axes[0],p.axes[1],.22),[rx,ry]=careerStick(p.axes[2],p.axes[3],.22)
  const dpad=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].find((_,i)=>down[12+i])
  const arrow=dpad||(Math.max(Math.abs(lx),Math.abs(ly))>.55?(Math.abs(ly)>Math.abs(lx)?ly<0?'ArrowUp':'ArrowDown':lx<0?'ArrowLeft':'ArrowRight'):'')
  const dir=arrow&&(arrow!==held||now>repeat)?arrow:''
  if(dir)repeat=now+(held===dir?140:370)
  held=arrow
  const [a,b,x,y,lb,rb]=[0,1,2,3,4,5].map(edge),menu=edge(9),edgeFast=edge(7)
  const tap=dpad&&!before[12+['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(dpad)]
  before=down
  if(g.dojo){
   combo=down[8]&&down[9]?combo+dt:0
   if(combo>.8){combo=0;g.finishDojo('retreat')}
   return
  }
  combo=0
  if(dir||a||b||x||y||lb||rb||menu||Math.hypot(rx,ry)>.1)mode(true)
  if(!dialog.open&&street()&&!api.atCounter()){
   if(padMode){
    stream=true
    send({lx,ly,rx,ry,dt,arrow:tap?dpad:null,interact:a,back:b,book:x,view:y,menu,stance:down[5]})
   }else stop()
   return
  }
  stop()
  if(dialog.open){
   if(b)return back()
   if(a)return (document.activeElement.tagName==='INPUT'?dialog.querySelector('.sites button'):dialog.querySelector('.choice:focus')||list()[0])?.click()
   if(leafTurn(dir))return
   if(lb||rb)return move(rb?1:-1,7)
   if(dir)move(['ArrowUp','ArrowLeft'].includes(dir)?-1:1)
   return
  }
  if(!g.state)return
  if(body.classList.contains('observing')){
   if(b){if(api.active())key('Escape');else $('returnMap').click();return}
   if(dir)key(['ArrowLeft','ArrowUp'].includes(dir)?'ArrowUp':'ArrowDown')
   else if(a)key('Enter')
   if(api.active())return
  }else{
   if(fieldHud&&quickFocus(dir))return
   if(document.activeElement.matches('.quickEntry,.courier')){
    if(a)return document.activeElement.click()
    if(b)return document.activeElement.blur()
   }
   if(edgeFast)$('j-speed')?.click()
   if(a)(travel.snapshot().goal?$('j-halt'):$('j-track')||$('j-atlas'))?.click()
   if(lb)$('j-where')?.click()
   if(y)panel('atlas')
   if(b)panel('quest')
  }
  if(x)panel('book')
  else if(menu)panel('pause')
 }
 // The inset uses the same terrain and the remaining legs of the active route.
 const mini=make('button',body,'littleMap')
 mini.setAttribute('aria-label',t[21]);mini.onclick=()=>panel('atlas')
 const region=make('div',mini,'region')
 // Ink a small cutout from the navigation survey. Cache it until the
 // traveller leaves its centre; the figure and active path move independently.
 const paper=make('canvas',region)
 paper.width=480;paper.height=300
 const wash=paper.getContext('2d')
 const tile=document.createElement('canvas')
 let inset
 function sketch(x,y,w,h,focus){
  const {terrain,mainRoads,flags}=travel.survey
  tile.width=Math.ceil(w*9);tile.height=Math.ceil(h*9)
  const ctx=tile.getContext('2d'),image=ctx.createImageData(tile.width,tile.height)
  const ox=Math.round(x*9),oy=Math.round(y*9)
  for(let j=0,i=0;j<tile.height;j++)for(let k=0;k<tile.width;k++,i+=4){
   const u=ox+k,v=oy+j,n=v*3960+u
   const wet=terrain[n*3+2],way=mainRoads[n]
   const path=flags[3*(Math.floor((v+.5)*5/9)*2200+Math.floor((u+.5)*5/9))]&1
   if(wet)image.data.set([46,93,110,wet===85?168:195],i)
   else if(way||path)image.data.set([93,47,21,way?137:64],i)
   else{
    const slope=u&&v?2*terrain[n*3]-terrain[(n-1)*3]-terrain[(n-3960)*3]:0
    image.data.set([65,78,47,Math.max(0,Math.min(136,terrain[n*3]*1.5+slope*5))],i)
   }
  }
  ctx.putImageData(image,0,0)
  wash.setTransform(3,0,0,3,0,0)
  wash.clearRect(0,0,160,100)
  wash.drawImage(tile,0,0,160,100)
  const labels=[[72,50,88]]
  wash.textBaseline='middle';wash.lineJoin='round'
  wash.font='bold 12px KaiTi,STKaiti,serif'
  const local=desk.roster.filter(s=>!s.chart&&s.x>x&&s.x<x+w&&s.y>y&&s.y<y+h)
  const priority=s=>s.id===focus?-1:Math.hypot(s.x-x-w/2,s.y-y-h/2)
  for(const site of local.sort((a,b)=>priority(a)-priority(b))){
   const a=(site.x-x)*160/w,b=(site.y-y)*100/h
   if(a<3||b<3||a>157||b>97)continue
   wash.fillStyle=site.type===3?'#20505b':'#39281a'
   wash.fillRect(a-2.5,b-2.5,5,5)
   const length=wash.measureText(site.name).width
   const row=[b,b+8,b-8].map(y=>[y,[a+6,a-6-length].find(l=>l>2&&l+length<158&&
    !labels.some(([u,v,r])=>Math.abs(v-y)<15&&u<l+length&&l<r))])
    .find(([y,l])=>y>=8&&y<=92&&l!==undefined)
   if(labels.length>=5||!row)continue
   const [baseline,left]=row
   labels.push([left,baseline,left+length])
   wash.lineWidth=2.5;wash.strokeStyle='#edd9b3'
   wash.strokeText(site.name,left,baseline);wash.fillText(site.name,left,baseline)
  }
 }
 const svg=(parent,tag,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
  parent.appendChild(el);return el
 }
 const chart=svg(region,'svg',{viewBox:'0 0 160 100','aria-hidden':true})
 const track=svg(chart,'polyline',{fill:'none',stroke:'#9f2c16','stroke-width':2.2,'stroke-linejoin':'round'})
 const goal=svg(chart,'path',{d:'M0 -5 L4 0 0 5 -4 0Z',fill:'#b73824',stroke:'#ffe8ae'})
 const here=svg(chart,'circle',{r:3.4,fill:'#fff2cd',stroke:'#172f41','stroke-width':1.6})
 let seal,tileKey='',leg,width
 const fieldHud=$('mapHud')
 const controls=name=>fieldHud.querySelector('[data-piece="'+name+'"]')
 function bind(name,label,run){
  const el=controls(name)
  el.removeAttribute('title');el.setAttribute('aria-label',label)
  el.onclick=run
 }
 if(fieldHud){
  body.classList.add('campaignHud')
  const trigger=id=>()=>$('j-'+id)?.click()
  const quick=$('quick')
  quick.replaceChildren($('dispatch'))
  for(const [key,label,glyph] of [
   ['personal','个人','person'],['bag','背包','purse'],['equipment','装备','blade'],
   ['quest','任务','scroll'],['party','队伍','party'],['family','家族','clan'],['forces','势力','standards']
  ]){
   const b=make('button',quick,'quickEntry')
   b.dataset.section=key
   b.append(mapHud.paper.icon(glyph))
   b.setAttribute('aria-label',label)
   b.onclick=()=>panel(key)
  }
  make('span',controls('speed'),'rate').id='legRate'
  bind('camp','菜单',trigger('pause'))
  bind('moon','局部舆图',toggleMap)
  bind('pause','暂停',()=>{if(!travel.snapshot().paused)trigger('halt')()})
  bind('play','继续',()=>{
   for(let i=0;i<2&&travel.snapshot().mode!==1;i++)trigger('speed')()
   if(travel.snapshot().paused)trigger('halt')()
  })
  bind('speed','行进倍率',()=>{
   trigger('speed')()
   if(travel.snapshot().paused)trigger('halt')()
  })
  $('account').hidden=true
  const moon=controls('moon')
  mini.hidden=true
  moon.setAttribute('aria-expanded','false')
  function toggleMap(){
   mini.hidden=!mini.hidden
   moon.setAttribute('aria-expanded',String(!mini.hidden))
   if(!mini.hidden){tileKey='';locate(travel.snapshot())}
  }
  const strip=make('div',fieldHud,'missionSlip')
  strip.append(body.querySelector('.itinerary'))
  const news=make('button',strip,'courier')
  news.hidden=true
  news.setAttribute('aria-label','弥七的收条')
  make('span',news,'dispatchText')
  news.append(mapHud.paper.icon('letter'))
  news.onclick=()=>panel('receipt')
  const fold=controls('fold')
  strip.append(fold)
  fold.removeAttribute('title');fold.setAttribute('aria-label','收展任务')
  fold.onclick=()=>{
   const folded=strip.classList.toggle('folded')
   fold.setAttribute('aria-expanded',String(!folded))
  }
  $('ledger').setAttribute('aria-label','个人属性')
  const personal=make('button',$('ledger'),'personal')
  personal.setAttribute('aria-label','个人')
  personal.onclick=()=>panel('personal')
 }
 function identity(s){
  const hero=profiles[s.who],name=hero[0].replaceAll(' ','')
  const sheet=s.who?t.profiles?.[name]:record
  return {name,rank:sheet?.rank||hero[1],owner:sheet?.facts.所属||'无所属'}
 }
 function roadHud(){
  const s=g.state,hero=profiles[s.who],{name,rank,owner}=identity(s)
  body.dataset.traveller=s.who===0?'a01_1996':'dojo'
  const task=$('j-track')
  if(task){
   task.replaceChildren()
   const title=make('b',task,'mission',g.current())
   const detail=make('span',task,'objective',s.paid?'白布':'前往清洲町，向弥七取布。')
   // Each purchase option supplies the whole order. Reporting is a separate
   // objective, so the fraction always belongs to cloth, never to the trip.
   make('span',s.paid?detail:title,'progress',g.clothProgress())
   if(s.paid)detail.append('　收条一张')
   make('span',task,'limit','期限　'+(s.day===12?'明日':'今日')+'午前')
  }
  if(!fieldHud){
   seal?.parentElement.remove()
   seal=dayband(body,s,hero,'').lastElementChild
  }else{
   const personal=fieldHud.querySelector('.personal')
   personal.replaceChildren()
   const news=fieldHud.querySelector('.courier')
   const report=s.unreadReceipt&&!s.delivered&&g.mark()
   news.hidden=!report
   news.classList.toggle('slideIn',!!g.prefs.motion)
   news.querySelector('.dispatchText').textContent=report?report.outcome:''
   const info=make('div',personal,'travellerStats')
   make('b',info,'',name)
   const duty=make('span',info,'duty')
   make('span',duty,'faction',owner)
   make('span',duty,'rank',rank)
   const funds=make('span',info,'pocket')
   funds.append(mapHud.pieces.coins,document.createTextNode((s.cash>=1000?Math.floor(s.cash/1000)+'贯 ':'')+s.cash%1000+'文'))
   const health=make('span',info,'vitality','体力 '+(s.vitality??100))
   make('i',health).style.setProperty('--full',(s.vitality??100)+'%')
   $('datePlate').replaceChildren()
   make('span',$('datePlate'),'','永禄三年　'+(s.day===12?'未时':'卯时'))
   make('span',$('datePlate'),'','五月'+(s.day===12?'十二':'十三')+'日')
  }
  tileKey=''
 }
 function route(line,v){
  line.hidden=!v.goal
  if(!fieldHud)return
  $('legRate').textContent='×'+v.mode
  for(const k of ['pause','play','speed'])controls(k).disabled=!v.goal
 }
 function locate(pos){
  if(dialog.open||street()||body.classList.contains('observing'))return
  const {points,next,sailing,ford}=travel.course
  const mode=sailing?'乘船':ford?'涉水':pos.mounted?'骑马':'步行'
  if(seal&&seal.textContent!==mode)seal.textContent=mode
  if(mini.hidden)return
  const key=[pos.x.toFixed(3),pos.y.toFixed(3),pos.goal?.name,next].join()
  if(tileKey===key&&leg===points)return
  tileKey=key
  if(leg!==points||!pos.goal||!inset){
   leg=points
   width=pos.goal&&pos.end?Math.min(42,Math.max(10,Math.hypot(pos.x-pos.end.x,pos.y-pos.end.y)*2.7)):20
   inset=null
  }
  const height=width/1.6
  if(!inset||Math.abs(pos.x-inset.cx)>width*.32||Math.abs(pos.y-inset.cy)>height*.32){
   const pair=pos.goal&&pos.end&&Math.hypot(pos.x-pos.end.x,pos.y-pos.end.y)<width*.45
   const cx=pair?(pos.x+pos.end.x)/2:pos.x,cy=pair?(pos.y+pos.end.y)/2:pos.y
   inset={cx,cy,x:Math.max(0,Math.min(440-width,cx-width/2)),y:Math.max(0,Math.min(280-height,cy-height/2))}
   sketch(inset.x,inset.y,width,height,pos.goal?.id||pos.id)
  }
  const {x,y}=inset
  const point=p=>[((p.x-x)*160/width).toFixed(2),((p.y-y)*100/height).toFixed(2)]
  const [a,b]=point(pos)
  here.setAttribute('cx',a);here.setAttribute('cy',b)
  const line=[[a,b]]
  if(pos.goal){
   for(let i=next;i<points.length;i++){
    const xy=point(points[i]);line.push(xy)
    if(xy[0]<0||xy[0]>160||xy[1]<0||xy[1]>100)break
   }
  }
  track.setAttribute('points',line.join(' '))
  goal.setAttribute('transform','translate('+(pos.goal&&pos.end?point(pos.end):[-10,-10])+')')
 }
 addEventListener('pointermove',()=>{mode(false);dialog.classList.remove('keynav')})
 addEventListener('blur',stop)
 requestAnimationFrame(gamepad)
 return {show,decorate,keyboard,roadHud,locate,route}
}

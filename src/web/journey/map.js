// Offline, single-player chapter. All panels address the same traveller and order.
function createAdventure(api){
 const {desk,travel,reset,releaseKeys,view,frameView,frame,walk,row,note,options,setReceipt,atCounter,active}=api
 const body=document.body,city=desk.roster[80],town=desk.roster[205]
 const make=(tag,parent,cls,text)=>{
   const el=document.createElement(tag);el.className=cls||''
   if(text!==undefined)el.textContent=text
   parent.append(el);return el
 }
 const button=(parent,id,text,fn,detail)=>{
   const b=make('button',parent,'choice')
   b.id='j-'+id;make('span',b,'',text)
   if(detail)make('small',b,'',detail)
   b.onclick=fn;return b
 }
 const dialog=make('dialog',body,'folio'),strip=make('div',body,'itinerary')
 const mapbar=make('div',body,'roadKeys')
 const kind=make('div',$('commands'),'siteKeys'),notice=make('div',body,'briefNote')
 notice.setAttribute('role','status')
 const career=typeof careerEdition==='function'
 const copy=career?careerText:null
 const profiles=career?careerProfiles():[
   ['青木宗介','足轻','持有城中手令，可优先取货。',18],
   ['川濑千代','行商','熟悉河仓的运价，脚钱只收六文。',18],
   ['野原新八','浪人','有自己的马，凭城里的委托替人跑腿。',8]
 ]
 const names=['短刀','忍印','青晶杖'],weapons=['打刀','十手'],items=['伤药','解毒药']
 const slots=['auto','first','second'],prefix=career?'taikou3d.career.1.':'taikou3d.journey.1.'
 const memory=new Map()
 let local=true
 function read(key){
   try{return JSON.parse(localStorage.getItem(prefix+key))}catch{local=false;return memory.get(key)}
 }
 function write(key,data){
   memory.set(key,structuredClone(data))
   try{localStorage.setItem(prefix+key,JSON.stringify(data));return true}catch{local=false;return false}
 }
 function load(key){
   const s=read(key)
   return s&&s.v===1&&profiles[s.who]&&Number.isFinite(s.cash)&&s.pos&&Number.isFinite(s.pos.x)&&Number.isFinite(s.pos.y)&&s.view&&Array.isArray(s.gear)&&Array.isArray(s.cards)?s:null
 }
 let prefs=read('prefs')||{large:false,motion:true,show:true}
 let state=null,stack=[],profile=0,returnFocus,toastTime,dojo=null,pose=null,door='',reloadPose=null,roadMode=''
 const street=()=>!!frame()
 const mark=()=>state?.paid?options.find(o=>o.id===state.paid):null
 const place=()=>street()?'清洲町 · 街道':desk.roster[travel.arrived-1]?.name||'在途'
 const stamp=s=>'五月'+s.day+'日　'+(s.day>12?'清晨':'午后')
 const wallet=()=>state.cash+' 文'
 const current=()=>!state.accepted?'前往清洲城领命':state.delivered?'自由行旅':state.paid?'回清洲城复命':'采买白布十二匹'
 const clothRequired=12
 const clothProgress=()=>'（'+(mark()?clothRequired:0)+'/'+clothRequired+'）'
 const target=()=>state.accepted&&!state.paid?town:city
 function toast(message){
   clearTimeout(toastTime);notice.textContent=message;notice.hidden=false
   toastTime=setTimeout(()=>notice.hidden=true,2500)
 }
 function apply(){
   body.classList.toggle('largeType',!!prefs.large);body.classList.toggle('noMotion',!prefs.motion)
 }
 function save(key='auto'){
   if(!state)return
   const snapshot={...state,v:1,at:Date.now(),pos:travel.snapshot(),view:view(),
     inspect:body.classList.contains('observing')?desk.selected.id:0,street:street(),pose,door,place:place()}
   return write(key,snapshot)
 }
 function fresh(who){
   return {who,day:12,cash:profiles[who][3],accepted:false,delivered:false,paid:null,gear:[1,0,0,0],
     visits:0,wins:0,losses:0,rapport:0,merit:0,cards:[],rested:false}
 }
 function showTitle(){
   if(street())$('leave').click()
   state=null;pose=null;setReceipt(null)
   body.classList.add('opening','clean')
   reset(9,city)
   frameView({cx:city.x,cy:city.y,yaw:-51,pitch:26,radius:city.scale*2.38})
   panel('title')
 }
 function start(s){
   if(street())$('leave').click()
   state=s;pricing();pose=null;door='';setReceipt(s.paid)
   body.classList.remove('opening','clean')
   reset(12)
   if(career){
     frameView({cx:city.x,cy:city.y,yaw:-35,pitch:33,radius:10.6})
     $('sun').value=294;$('elevation').value=16
   }
   const position=s.pos||{...initial,id:81,heading:0,mounted:s.who===2}
   if(career){
     s.horse??=!!position.mounted
     travel.equipHorse(s.horse)
   }
   travel.resume(career?{...position,mounted:s.horse}:position)
   if(s.view&&!s.inspect)frameView(s.view)
   if(s.inspect){
     reset(9,desk.roster[s.inspect-1]);frameView(s.view)
   }
   close()
   if(s.street&&s.pos.id===206){reloadPose=s.pose;walk(s.door||'')}
   if(!s.pos){save();panel('brief')}
 }
 function go(site){
   if(street())$('leave').click()
   if(body.classList.contains('observing'))$('returnMap').click()
   close()
   if(travel.arrived===site.id)reset(9,site)
   else travel.go(null,site)
   sync()
 }
 function endStreet(){
   if(street())$('leave').click()
   close()
 }
 const shortcut=key=>career?undefined:key
 function sync(){
   if(!state)return
   strip.replaceChildren()
   if(prefs.show&&!state.delivered&&(!career||state.accepted))
     button(strip,'track',current(),()=>panel('quest'),state.accepted?(state.day===12?'明日午前':'今日午前'):'清洲城')
   kind.replaceChildren()
   button(kind,'siteBook','手札',()=>panel('book'),shortcut('J'))
   button(kind,'siteMenu','菜单',()=>panel('pause'),shortcut('Esc'))
   mapbar.replaceChildren()
   button(mapbar,'where','定位',()=>$('locate').click(),shortcut('F'))
   button(mapbar,'atlas',career?copy[21]:'据点',()=>panel('atlas'),shortcut('G'))
   if(!career)button(mapbar,'mount',travel.snapshot().mounted?'下马':'上马',()=>{ $(travel.snapshot().mounted?'walk':'ride').click();sync() },shortcut('M'))
   button(mapbar,'book','手札',()=>panel('book'),shortcut('J'))
   button(mapbar,'pause','菜单',()=>panel('pause'),shortcut('Esc'))
   edition?.roadHud()
   roadMode='';refreshRoad()
 }
 function refreshRoad(){
   if(!state)return
   const v=travel.snapshot(),key=[v.goal?.name,v.mode,v.paused,v.id,v.mounted,career&&travel.course.sailing].join('|')
   edition?.locate(v)
   if(key===roadMode)return
   roadMode=key
   $('roadState')?.remove()
   const travelLine=make('div',mapbar,'roadState');travelLine.id='roadState'
   make('span',travelLine,'',v.goal?'往 '+v.goal.name:stamp(state)+'　'+place())
   if(v.goal){
     button(travelLine,'halt',v.paused?'继续':'暂停',()=>{$('halt').click();refreshRoad()},shortcut('空格'))
     button(travelLine,'speed','×'+v.mode,()=>{$('pace').click();refreshRoad()})
   }
   const mount=career?null:$('j-mount')
   if(mount)mount.firstChild.textContent=v.mounted?'下马':'上马'
   if(edition)edition.route(travelLine,v)
 }
 function library(){
   return slots.map((id,i)=>({id,label:['最近行程','存档一','存档二'][i],s:load(id)}))
 }
 function panel(id,arg,sub=false){
   if(!dialog.open){
     releaseKeys();returnFocus=document.activeElement;desk.suspended=true
     if(street())frame().inert=true
     dialog.showModal()
   }
   if(!sub)stack=[]
   else if(stack.length)stack.at(-1).focus=document.activeElement?.id
   stack.push({id,arg})
   draw()
 }
 function next(id,arg){panel(id,arg,true)}
 function close(){
   dialog.close();stack=[];desk.suspended=false;travel.stopClock()
   if(!state)return
   sync()
   if(street()&&!atCounter()){
     const f=frame();f.inert=false
     f.contentWindow.postMessage({type:'resume',gear:state.gear,show:prefs.show,instant:!prefs.motion,large:prefs.large,morning:state.day===13},'*')
     f.contentWindow.focus()
   }else if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true})
 }
 function back(){
   if(stack.length>1){stack.pop();draw();return}
   if(!state)return
   close()
 }
 const initial=travel.snapshot()
 function draw(){
   const {id,arg,focus}=stack.at(-1)
   dialog.className='folio '+id
   dialog.replaceChildren()
   const page=make('div',dialog,'leaf')
   const action=(key,text,fn,hint)=>button(page,key,text,fn,hint)
   const jump=(key,text,hint)=>action(key,text,()=>next(key),hint)
   const head=(t,side)=>{
     const h=make('header',page,'folioHead')
     make('h1',h,'',t);if(side)make('small',h,'',side)
   }
   // Non-canonical prose belongs to the older journey preview only.
   const say=t=>{
     if(career&&['quest','deliver','reward','items','equipment','person','card','destination','practice','result'].includes(id))return
     return make('p',page,'prose',t)
   }
   const pair=(a,b)=>{const d=make('div',page,'pair');make('span',d,'',a);make('strong',d,'',b)}
   const who=profiles[state?.who??profile]
   const act=(to,verb)=>action('destination',verb,()=>go(to),to.province)
   const record=s=>profiles[s.who][0]+'　'+s.place+'　五月'+s.day+'日'
   if(edition?.show({id,arg,page,head,say,pair,action,jump,who,act})){
     // The local edition supplies this scene and uses the same save and navigation stack.
   }else if(id==='title'){
     const logo=make('div',page,'gameTitle')
     make('h1',logo,'','太阁世界');make('span',logo,'seal','清洲')
     const recent=load('auto')
     if(recent)action('continue','继续行旅',()=>start(recent),recent.place)
     action('new','开始新章',()=>{profile=0;next('new')})
     if(library().slice(1).some(v=>v.s))jump('load','读取存档')
     jump('settings','环境设定')
     make('p',page,'signature',local?'永禄三年　·　尾张国':'本地存储不可用，本次行程仅在当前页保留')
   }else if(id==='new'){
     head('选择身份','永禄三年　五月')
     profiles.forEach(([name,role,desc,money],i)=>{
       const b=action('hero'+i,name,()=>next('profile',i),role+'　'+money+'文')
       make('em',b,'',desc)
     })
   }else if(id==='profile'){
     profile=arg
     const [name,role,desc,cash]=profiles[arg]
     head(name,role)
     say(desc);pair('出发地','尾张国　清洲城');pair('随身',cash+' 文　·　打刀')
     if(load('auto'))say('出发后将替换最近行程。手动存档不受影响。')
     action('start','从清洲城出发',()=>start(fresh(arg)))
   }else if(id==='brief'){
     head('城中的差事','纳户役　市川')
     say('“明日午前，得有十二匹白布送到城里。这一百二十文交给你。去柳井边找弥七，认准靛色门帘。”')
     pair('公款','一百二十文');pair('交付地','清洲城')
     action('accept','接下差事',()=>{state.accepted=true;save();panel('quest')})
     action('roam','暂不领命，自行游历',()=>{close();toast('随时可从手札回清洲城领命')})
   }else if(id==='quest'){
     head(current(),state.delivered?'已交付':'差事')
     if(!state.accepted){
       say('清洲城纳户役正在找一位可靠的人，替城里跑一趟。')
       if(travel.arrived===81)action('claim','见纳户役',()=>panel('brief'))
       else act(city,'返回清洲城')
     }else if(state.delivered){
       say('布料已交到纳户役手中。你可以继续游历，或去剑术道馆拜访师范。')
       jump('cards',career?copy[1].cards:'查看所得',(state.cards.length+Number(career))+' 枚')
       jump('practice','前往剑术道馆')
     }else{
       pair('期限',state.day===12?'明日午前':'今日午前')
       pair(career?'白布'+clothProgress():'白布',state.paid?'十二匹已齐':'尚未取货')
       say(state.paid?mark().outcome:career?'进清洲町，沿街向北，认准街东的靛帘。也可到町后直接交易。':'走过柳井，向挂着靛帘的铺子问价。也可在抵达清洲町后直接交易。')
       if(street()&&!state.paid)action('findCloth','走到布店门前',()=>{endStreet();walk('cloth')})
       else if(state.paid&&travel.arrived===81)action('deliver','交付十二匹白布',()=>panel('deliver'))
       else act(target(),state.paid?'回清洲城复命':'前往清洲町')
       action('trackSwitch',prefs.show?'取消追踪':'追踪此事',()=>{prefs.show=!prefs.show;write('prefs',prefs);draw()})
     }
   }else if(id==='deliver'){
     head('呈交白布','清洲城　纳户役')
     say(mark().outcome);pair('交付','白布十二匹　·　收条一张');pair('私财结余',wallet())
     action('hand','交付并复命',()=>{
       if(state.delivered||!state.paid||travel.arrived!==81)return
       if(career)state.unreadReceipt=false
       state.delivered=true;state.merit=mark().id==='tradeWait'?8:10
       state.cards.push(mark().id==='tradeCarry'?'河仓引见':mark().id==='tradeWait'?'鸣海道中':'城中差使')
       if(body.classList.contains('observing'))desk.show(city)
       save();panel('reward')
     })
   }else if(id==='reward'){
     head('差事已结','清洲城')
     say(['“连河堤上的那份也保住了。弥七托我给你捎了张引见帖。”','“布数正好。修堤的人还等着我回话呢。”','“刚赶上！鸣海来的脚夫说，下回可直接去驿口找他。”'][options.indexOf(mark())])
     pair('功勋','＋'+state.merit);pair('见闻',state.cards.at(-1))
     jump('cards',career?copy[1].cards:'翻看见闻');action('explore','离城游历',()=>{close();if(body.classList.contains('observing'))$('returnMap').click()})
   }
   else if(id==='pause'||id==='book'){
     head(id==='pause'?'暂停':'行旅手札',who[0]+'　'+place())
     if(id==='pause'){
       action('resume',career?copy[16].close:'继续游玩',close)
       jump('book','行旅手札',shortcut('J'))
       if(street())action('outside',career?copy[22].leave:'离开清洲町',endStreet)
       jump('save',career?copy[16].save:'保存进度')
       if(library().some(v=>v.s))jump('load',career?copy[16].load:'读取进度')
       jump('settings','环境设定')
       jump('quit',career?copy[16].exit:'回到标题')
     }else{
       jump('quest','差事',current());jump('people',career?copy[12].info:'人物与交情',who[1]);jump(career?'bag':'items',career?'背包':'行囊与装备',wallet())
       jump('cards',career?copy[1].cards:'见闻与武艺',(state.cards.length+Number(career))+' 枚')
       jump('atlas',career?copy[21]:'天下据点',desk.roster.length+' 处')
       if(!street())jump('practice','剑术道馆','自由研习')
       jump('controls',career?copy[6].controls:'操作一览')
     }
   }else if(id==='quit'){
     head('回到标题');say('当前行程会记入最近进度。手动存档保持不变。')
     action('home','记下行程并返回',()=>{save();showTitle()})
   }else if(id==='items'||id==='bag'||id==='equipment'){
     head({items:'行囊与装备',bag:'背包',equipment:'装备'}[id],who[0])
     if(id!=='equipment'){
       pair('私财',wallet());pair('公款',state.accepted&&!state.paid?'120 文':'无')
       if(state.paid&&!state.delivered)pair('差事物品','十二匹白布　·　弥七收条')
     }
     if(id==='bag'){
       pair('兵器',weapons.join('　'))
       pair('左手',names.join('　'))
       pair('道具',items.join('　'))
       jump('equipment','装备')
     }else{
       say('随行装备　·　左右手各选一件。道馆研习保留自己的整备。')
       ;[names,weapons,items].forEach((list,i)=>action('slot'+i,['左手','右手','快捷道具'][i],()=>next('equip',i),list[state.gear[i]]))
     }
     if(career&&id==='equipment')jump('horse','坐骑',state.horse?'马':'无')
     if(id!=='equipment'&&state.paid)jump('receipt','查阅布店收条')
   }else if(id==='equip'){
     head(['左手装备','右手兵器','随手道具'][arg])
     const notes=[['贴身短兵','持用时可结印','术法媒介'],['可切换上、中、下段','近身招架'],['三份','一份']]
     ;[names,weapons,items][arg].forEach((label,i)=>{
       if(state.gear[arg]===i)pair(label,'当前持用')
       else action('wear'+i,label,()=>{state.gear[arg]=i;if(arg<2)state.gear[3]=0;back()},notes[arg][i])
     })
   }else if(id==='receipt'){
     head('弥七的收条',stamp(state));say(mark().outcome)
     pair('白布十二匹','公款 120 文');pair('脚钱','私财 '+mark().price+' 文')
   }else if(id==='people'){
     head(who[0],who[1]);pair('功勋',state.merit);pair('切磋',state.wins+' 胜　'+state.losses+' 负')
     action('clerk','市川',()=>next('person',0),'清洲城　纳户役')
     action('seller','弥七',()=>next('person',1),state.rapport>0?'相熟':state.rapport<0?'疏远':'布店掌柜')
     action('teacher','师范',()=>next('person',2),'剑术道馆')
   }else if(id==='person'){
     head(['市川','弥七','师范'][arg],['纳户役','布店掌柜','剑术道馆'][arg])
     say([state.delivered?'已验收白布，记下了你的功劳。':'在清洲城经管物资。领命与复命都找他。',mark()?.outcome||'柳井边的布商。铺面挂着靛蓝门帘。',state.wins?'他记得你上次的剑路。':'到道馆可整备兵器，选择对手，再与师范切磋。'][arg])
     if(arg===2)jump('practice',career?copy[12].match:'拜访师范')
     else if(arg===1&&street())action('findCloth','前往布店',()=>{endStreet();walk('cloth')})
     else act(arg?town:city,arg?'前往清洲町':'前往清洲城')
   }else if(id==='cards'){
     head('见闻与武艺','行旅所得')
     if(!state.cards.length)say('尚未记下见闻。复命时，手札会记下这趟差事留下的人情。')
     for(const [i,name] of state.cards.entries())action('card'+i,name,()=>next('card',name),'查阅来历')
     action('stances','刀法三段',()=>next('card','刀法三段'),'剑术入门')
   }else if(id==='card'){
     head(arg,'见闻')
     say(({'河仓引见':'为修堤人留下了四匹布。弥七愿意替你引见河仓的管事。','鸣海道中':'等到次日清晨，记住了鸣海驮队的来路。','城中差使':'你用手令带走了布。弥七往后再遇到你会先问清来意。','刀法三段':'持打刀时按住 E，再按 ↑ 上段、← 中段或 ↓ 下段。右侧人形是常规持用。','道馆初胜':'这是你首次在道馆赢下切磋的记录。'})[arg])
     if(state){
       if(['刀法三段','道馆初胜'].includes(arg))jump('practice','去道馆练习')
       else action('witness','查看相关人物',()=>next('person',1),'弥七')
     }
   }else if(id==='atlas'){
     head(career?copy[21]:'天下据点','按地名或国名查找')
     const search=make('input',page,'search')
     if(career&&typeof arg==='string')search.value=arg
     search.placeholder='清洲、尾张、鸣海…';search.setAttribute('aria-label','查找据点')
     const list=make('div',page,'sites')
     function filter(){
       list.replaceChildren()
       const hits=[city,town,...desk.roster.filter(s=>![81,206].includes(s.id))].filter(s=>(s.name+s.province+s.owner).includes(search.value.trim()))
       for(const site of hits)button(list,'site'+site.id,site.name,()=>next('destination',site),site.province)
       if(!hits.length)make('p',list,'prose','没有相符的地名。可缩短关键词，或改查国名。')
     }
     search.value=arg||'';search.oninput=()=>{stack.at(-1).arg=search.value;filter()};filter()
   }else if(id==='destination'){
     head(arg.name,arg.province)
     say(arg.id===206?career?'街东布店、街西旅宿，北口通往清洲城。':'柳井、布店、旅宿和通往清洲城的北桥。':arg.id===81?'纳户役在这里验收物资。':arg.chart?'暂时没有通往此处的航路，可先查看地形。':'沿途将根据地形选择步行、骑行或渡船。')
     action('inspect',career?copy[18].inspect:'只看周围地形',()=>{if(street())$('leave').click();close();reset(9,arg)})
     if(!arg.chart&&travel.arrived!==arg.id)act(arg,career?copy[18].destination:'动身前往')
   }else if(id==='inn'){
     head(career?copy[22].inn:'南口旅宿',stamp(state))
     if(career&&(state.rested||state.day>=13))pair('清洲町',stamp(state))
     else if(state.rested)say('晨饭已备好，掌柜替你留了临河的位置。')
     else if(state.day>=13)say('已到次日清晨。掌柜正忙着张罗早饭。')
     else{
       if(!career)say('住一晚，次日清晨出发。'+(state.accepted&&!state.delivered?'明日午前要交布，留心时辰。':''))
       pair('房钱','二文　·　现有 '+wallet())
       if(state.cash>=2)action('rest','付二文住下',()=>{state.cash-=2;state.day=13;state.rested=true;if(body.classList.contains('observing'))desk.show(town);save();draw()})
       else say(career?'私财不足':'身上的钱不够，掌柜没有扣款。')
     }
   }else if(id==='practice'){
     head('剑术道馆','自由研习')
     say('先在道馆整备。按 Enter 开始切磋，左键出刀，右键使用左手。按住 E 再点左键双手持刀。F10 可中止并回到原处。')
     action('match',career?copy[12].match:'向师范请教',startDojo,'一对一')
     jump('controls',career?copy[6].controls:'查看操作')
   }else if(id==='result'){
     head(arg==='won'?'切磋取胜':arg==='lost'?'切磋落败':'收刀离场','剑术道馆')
     say(arg==='retreat'?'这次练习不计胜负。':arg==='won'?'师范收刀回礼。胜负已经记入手札。':'师范示意你稳住气力，等对方收刀后再出手。')
     pair('切磋记录',state.wins+' 胜　'+state.losses+' 负')
     action('retry','再战一场',startDojo);action('finish','回到'+place(),close)
   }else if(id==='settings'){
     head('环境设定',local?'本机保存':'仅本次有效')
     for(const [key,title,on,off] of [['large','菜单字号','大字','标准'],['motion','界面过渡',career?'标准':'淡入','即时'],['show','差事提示','显示','收起']]){
       action(key,title,()=>{prefs[key]=!prefs[key];write('prefs',prefs);apply();stack.at(-1).focus='j-'+key;draw()},prefs[key]?on:off)
     }
     jump('controls',career?copy[6].controls:'操作一览')
   }else if(id==='controls'){
     head('操作一览')
     pair('菜单','↑ ↓ 选择　Enter 确认　Esc 返回')
     pair('行旅','J 手札　I 行囊　Esc 菜单')
     pair('舆图','点击地面赶路　拖动移镜　滚轮缩放')
     pair('途中','M 骑乘　F 定位　空格 暂停　G 据点')
     pair('步行','WASD 移动　Shift 快走　拖动转向')
     pair('交互','轻按 E 办事　按住 E 与方向键选段')
     pair('切磋','Enter 开始　左键攻击　F10 离场')
   }else if(id==='save'||id==='load'){
     head(career?copy[16][id]:id==='save'?'保存行程':'读取行程',local?'本机档案':'仅本次有效')
     for(const {id:key,label,s} of library()){
       if(id==='save'&&key==='auto'||id==='load'&&!s)continue
       action(key,label,()=>next(id==='save'?'overwrite':'restore',{key,label,s}),s?record(s):'空位')
     }
   }else if(id==='overwrite'||id==='restore'){
     head(arg.label,id==='restore'?'读取':'写入')
     if(arg.s){say(record(arg.s));pair('记录时间',new Date(arg.s.at).toLocaleString('zh-CN'))}
     if(id==='restore'){
       if(state)say('读取会放弃当前尚未保存的进度。')
       action('read','读取此处行程',()=>start(structuredClone(arg.s)))
     }else{
       if(arg.s)say('原有记录将被覆盖。最近行程和另一份存档不受影响。')
       action('write',arg.s?'确认覆盖':'写入此处',()=>{const ok=save(arg.key);close();toast(ok?'已保存至'+arg.label:'浏览器未开放存储，仅本次有效')})
     }
   }
   if(!['title','brief','pause','result','reward'].includes(id))action('back',career?(stack.length===1||id==='visit'?copy[16].close:copy[5].back):stack.length===1?'返回游戏':'返回',back,shortcut('Esc'))
   edition?.decorate(id,page)
   const preferred=focus&&$(focus)
   ;(preferred||page.querySelector('input,button'))?.focus({preventScroll:true})
   if(preferred)preferred.scrollIntoView({block:'nearest'})
   if(edition&&!preferred&&id==='title')requestAnimationFrame(()=>{if(page.isConnected)page.querySelector('button')?.focus()})
 }
 function startDojo(){
   if(dojo)return
   dialog.close();stack=[];desk.suspended=true;releaseKeys()
   dojo=make('div',body,'training')
   const exit=button(dojo,'retreat','离场',()=>finishDojo('retreat'),'F10')
   make('p',dojo,'waiting','正在打开剑术道馆…')
   const f=make('iframe',dojo,'practiceFrame')
   f.title='剑术道馆';f.allow='fullscreen'
   f.onload=()=>f.contentWindow.focus()
   f.src=career?'./journey-dojo.html?career=1#kenjutsu':'./journey-dojo.html#kenjutsu'
 }
 function finishDojo(phase){
   if(!dojo)return
   dojo.remove();dojo=null;document.exitPointerLock?.()
   if(phase==='won'){state.wins++;if(!state.cards.includes('道馆初胜'))state.cards.push('道馆初胜')}
   if(phase==='lost')state.losses++
   save();panel('result',phase)
 }
 window.addEventListener('message',e=>{
   const d=e.data
   if(!d||typeof d!=='object')return
   if(dojo&&e.source===dojo.querySelector('iframe').contentWindow&&d.type==='practice'){
     if(['won','lost','retreat'].includes(d.phase))finishDojo(d.phase)
     return
   }
   if(!state||!frame()||e.source!==frame().contentWindow||!['street','pose','open'].includes(d.type))return
   if(!dialog.open&&!dojo){pose=d.pose;state.gear=d.gear}
   if(d.type==='open'){
     if(d.tab==='task'&&career)panel('quest')
     else if(['pause','quest','items','inn'].includes(d.tab))panel(d.tab==='quest'?'book':d.tab)
   }
   if(d.type==='street'){
     frame().contentWindow.postMessage({type:'resume',gear:state.gear,show:prefs.show,instant:!prefs.motion,large:prefs.large,morning:state.day===13},'*')
     save()
   }
 })
 function keys(e){
   if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
   if(dojo){if(e.code==='F10')finishDojo('retreat');return}
   if(edition?.keyboard(e))return
   if(dialog.open){
     e.stopImmediatePropagation()
     if(e.key==='Escape'){
       e.preventDefault();if(!e.repeat)back()
     }else if(['ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault()
       const keys=Array.from(dialog.querySelectorAll('button,input'))
       const i=keys.indexOf(document.activeElement)
       keys[(i+(e.key==='ArrowDown'?1:-1)+keys.length)%keys.length]?.focus()
     }else if(e.key==='Enter'){
       e.preventDefault()
       if(!e.repeat)(e.target.tagName==='INPUT'?dialog.querySelector('.sites button'):dialog.querySelector(':focus'))?.click()
     }
     return
   }
   if(!state||street()||active()||e.target.matches('input,select,textarea'))return
   const k={KeyJ:'book',KeyI:career?'bag':'items',KeyG:'atlas',Escape:'pause'}[e.code]
   if(k){
     e.stopImmediatePropagation();e.preventDefault()
     if(!e.repeat)panel(k)
   }
 }
 dialog.oncancel=e=>e.preventDefault()
 window.addEventListener('keydown',keys,true)
 $('leave').addEventListener('click',()=>{pose=null;if(state){sync();save()}})
 window.addEventListener('pagehide',()=>{if(state)save()})
 function here(site,local){
   if(!state)return true
   if(!local){
     if(site.id===81&&travel.arrived===81){
       note.textContent=state.delivered?'城里的差事已经办妥，随时可以再出发。':state.paid?'布已备齐。纳户役正在等你复命。':state.accepted?'白布要在明日午前送入城中。出南门，沿河往清洲町。':'纳户役正在找人替城中采买。'
       if(!state.accepted)row('receive','flag','拜见纳户役',()=>panel('brief'))
       else if(!state.delivered&&state.paid)row('deliver','flag','交付十二匹白布',()=>panel('deliver'))
       else if(!state.delivered)row('outbound','move','前往清洲町',()=>go(town))
       if(career)row('castlePeople','door',copy[10],()=>panel('visitors',81))
       row('training','door','剑术道馆',()=>panel('practice'))
     }else if(travel.arrived===site.id){
       note.textContent=site.name+'的路标已记入行程。可查看周边地势，再选择下一处去向。'
       row('roads','move','选择下一站',()=>panel('atlas'))
     }
     if(career)note.textContent=site.province+(site.owner&&site.owner!=='-'?'　'+site.owner:'')
     if(travel.arrived===site.id){
       make('span',api.ledger,'',stamp(state))
       make('span',api.ledger,'','私财　'+wallet())
     }
     return true
   }
   if(!state.accepted){
     note.textContent=career?town.province:'井边是布店，南口有旅宿。纳户役在清洲城等人领命。'
     $('enter').textContent='在町内走走'
     row('innDoor','inn',career?copy[22].inn:'前往旅宿',()=>walk('inn'))
     row('toCastle','move','前往清洲城',()=>go(city))
     row('training','door','剑术道馆',()=>panel('practice'))
     return true
   }
   return false
 }
 const ownPrice=options[0]
 const initialPrice={...ownPrice}
 function pricing(){
   Object.assign(ownPrice,initialPrice)
   if(career&&state.who===3)Object.assign(ownPrice,{price:8,amount:'自付八文'})
   if(state.who===(career?4:1))Object.assign(ownPrice,{price:6,amount:'自付六文',say:'您是老行商，脚钱就收六文。日落之前，四匹布一定送到。'})
 }
 function boot(){
   document.title='太阁世界 · 清洲'
   body.classList.add('adventure');apply()
   if(career){
     const label=[...$('returnMap').childNodes].find(n=>n.nodeType===3&&n.textContent.trim()==='离开')
     if(label)label.textContent=copy[22].leave
   }
   showTitle()
   setInterval(refreshRoad,250)
 }
 const edition=career?careerEdition({api,body,dialog,make,button,profiles,load,library,start,fresh,back,panel,next,close,save,
   go,city,town,walk,street,endStreet,toast,mark,current,clothProgress,draw,finishDojo,get state(){return state},get stack(){return stack},
   get prefs(){return prefs},get local(){return local},get dojo(){return dojo}}):null
 return {boot,copy,village:here,streetPage:edition?'./career-street.html?':null,
   morning:()=>career&&state.day>=13,
   canBuy:o=>o===options[1]&&state.who!==0?career?'须持织田家手令':'只有足轻持令':o.price>state.cash?'私财不足':null,
   money:wallet,accepted:()=>state.accepted,
   beforeWalk(q){
     if(career&&!prefs.motion)q.set('instant','1')
     door=q.get('door')
     if(career){
       q.set('career','1')
       q.set('who',state.who)
       if(!prefs.show)q.set('untracked','1')
       if(prefs.large)q.set('large','1')
       if(state.day===13)q.set('morning','1')
     }
     if(!state.accepted)q.delete('order')
     else if(state.paid&&!state.delivered)q.set('order','return')
     q.set('gear',state.gear.join(','))
     if(reloadPose){q.set('pose',reloadPose.join(','));reloadPose=null}
   },
   townActions(){
     if(state.delivered)note.textContent='白布差事已了。柳井边的布店仍在营业，南口的旅宿可以歇脚。'
     if(career){
       note.textContent=town.province+(town.owner&&town.owner!=='-'?'　'+town.owner:'')
       row('townPeople','door',copy[10],()=>panel('visitors',206))
     }
     if(state.paid&&!state.delivered)row('report','flag','回城复命',()=>go(city))
     row('training','door','剑术道馆',()=>panel('practice'))
   },
   ledger(){
     api.ledger.firstChild.textContent=state.delivered?'差事已结':state.paid?'白布　十二匹':'差事　采买白布'
     api.ledger.lastChild.textContent='私财　'+wallet()
   },
   arrive(site){state.visits++;sync();save()},
   buy(o){
     if(career)state.unreadReceipt=true
     state.paid=o.id;state.cash-=o.price;state.rapport=o===options[0]?1:o===options[1]?-1:0
     if(o===options[2])state.day=13
     sync();save()
   }}
}

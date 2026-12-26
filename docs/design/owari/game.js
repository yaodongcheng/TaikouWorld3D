'use strict'
// UI review only. No game saves or runtime globals are shared.
const $=sel=>document.querySelector(sel)
const ui=$('#ui'), land=$('#land')
function fit(){document.documentElement.style.setProperty('--size',Math.min(innerWidth/1600,innerHeight/900))}
fit()
window.addEventListener('resize',fit)
const mon='<svg class="mon" aria-hidden="true"><use href="#mon"/></svg>'
const face=i=>'<i class="face" style="--x:'+i*50+'%"></i>'
const item=i=>'<i class="item" style="--x:'+i%4*100/3+'%;--y:'+Math.floor(i/4)*50+'%"></i>'
let padMode=false
const padLabel={Esc:'B',Enter:'A','↑ ↓':'十字键',E:'Y',D:'X',J:'View',Q:'LB',R:'RB',Space:'X',F1:'Menu'}
const key=k=>'<kbd>'+(padMode&&screen!=='command'&&padLabel[k]||k)+'</kbd>'
const btn=(action,label,cls='',tip='')=>'<button data-do="'+action+'" class="'+cls+'" '+(tip?'title="'+tip+'" aria-label="'+tip+'"':'')+'>'+label+'</button>'
const opt=(a,t,n='')=>btn(a,t+(n?'<small>'+n+'</small>':''),'choice')
const primary=(a,t)=>btn(a,t,'primary')
const row=(a,b)=>'<div class="pair"><span>'+a+'</span><b>'+b+'</b></div>'
const cap=t=>'<div class="cap">'+mon+t+'</div>'
const bottom=(label='返回',extra='')=>'<div class="hint">'+extra+btn('back',key('Esc')+label)+'</div>'
const shade=c=>'<div class="shade '+c+'"></div>'
const tabs=(pairs,current)=>'<div class="tabbar">'+pairs.map(([a,t])=>btn(a,t,a===current?'on':'')).join('')+'</div>'
const atlas={panel:[1,711,2934,484,836],paper:[1,2932,2875,618,798],rule:[1,4,2993,429,3],
 door:[3,2979,83],sub:[2,87,2387],inn:[3,2787,83],trade:[2,4,2388],leave:[2,588,2887],
 move:[3,2915,182],flag:[2,1082,2795],visit:[2,4,4050],bag:[2,298,3148],hammer:[3,3043,196]}
function sprite(id){
 const [f,x,y,w=56,h=42]=atlas[id]
 return '<i class="sprite '+id+'"><img draggable="false" alt="" src="../../../input/织丰UI图集/ui_sho_group1_'+f+'.png" style="width:'+409600/w+'%;height:'+(f===3?204800:409600)/h+'%;left:'+-100*x/w+'%;top:'+-100*y/h+'%"></i>'
}
const line=(a,icon,t,n='')=>btn(a,sprite(icon)+t+'<small>'+n+'</small>','line')
const roles=[
 ['足轻','织田家','一纸手令能开城里的门，也能叫掌柜让出旁人订下的布。',18,[62,73,48,66,81],[3,2,1,1,2,2,1,3]],
 ['行商','堀川屋','替城里送货，沿途认得几个脚夫。急调四匹布，脚钱只收六文。',36,[40,51,82,74,77],[1,1,4,3,3,1,2,2]],
 ['浪人','无所属','刀法练得好，行囊却轻。今晨听说，城里肯给跑腿的人一笔谢礼。',8,[48,88,36,61,65],[4,3,1,1,1,3,2,1]]
]
const pages={title:'卷首',chapter:'剧本选择',hero:'人物与出身',hall:'城主召见',council:'评定方针',orders:'选择差事',assign:'分派人选',map:'尾张行旅',atlas:'天下舆图',town:'清洲町',people:'人物一览',trade:'布店快办',bill:'交易核账',street:'街头探索',talk:'掌柜会面',duel:'道馆切磋',buildings:'町中绘札',wharf:'河仓引荐',command:'野战指挥',book:'手札',cards:'习得卡牌',report:'回城复命',pause:'系统',settings:'环境设置'}
const storeKey='owari.review.1'
let memory=null,unit=0,commands=[1,0,0]
function read(){try{return JSON.parse(localStorage.getItem(storeKey))||memory}catch{return memory}}
let s,screen='title',stack=[],focus=0,role=0,selected=0,plan=0,person=0,whichCard=0,marks=true,instant=false,big=false,zoom=1,arrival=null,held=0,toastID
function fresh(i=0){
 return {role:i,cash:roles[i][3],job:0,stage:0,paid:-1,day:12,place:0,won:false,stance:1,hp:860,ki:94,enemy:100,items:[3,2,1,4],gear:0,known:false,intro:false,speed:1}
}
s=fresh()
const purse=()=>s.stage===1&&!s.job?120:0
const due=()=>s.day===12?'明日午前':'今日午前'
const when=()=>s.day===12?'五月十二日　昼':'五月十三日　朝'
const where=()=>s.place?'清洲町':'清洲城'
const taskName=()=>s.stage===2?'回清洲城复命':s.job?'与师范试手':'采买白布十二匹'
const jobName=()=>s.job?'请教兵法':'军需采买'
const fee=()=>s.role===1?6:12
const goods=()=>s.stage===2&&!s.job
const historyText=()=>['工匠另寻货源。掌柜往后只收现钱。','修堤用的布保住了。掌柜愿引见河仓领队。','黎明取齐了布。师范已趁夜离町。'][s.paid]
function notify(t){
 clearTimeout(toastID);$('#msg').textContent=t;$('#msg').classList.add('show')
 toastID=setTimeout(()=>$('#msg').classList.remove('show'),2350)
}
function bg(name){
 const src=name?'art/'+name+'.png':''
 if(land.dataset.src===src)return
 land.dataset.src=src
 if(!src){land.replaceChildren();return}
 const image=new Image()
 image.alt=''
 image.src=src
 land.replaceChildren(image)
}
function title(){
 bg('dawn')
 return shade('leftShade')+'<div class="titleLogo" role="img" aria-label="人在战国"></div><span class="seal titleSeal">立<br>志</span>'+
 '<div class="home"><div class="ribbon">尾张风云</div>'+opt('chapter','初入乱世')+(read()?opt('load','继续旅程'):'')+opt('settings','环境设置')+opt('gallery','界面图录')+'</div>'+
 '<div class="credit">永禄三年　·　尾张国</div><div class="hint">'+btn('gallery',key('F1')+'图录')+'<span>'+key('↑ ↓')+'选择</span><span>'+key('Enter')+'决定</span></div>'
}
function chapter(){
 bg('province')
 return shade('leftShade')+cap('选择剧本')+'<div class="chapter"><div class="row"><span class="seal">壹</span><b>永禄三年　·　1560</b></div><h1>尾张风云</h1><div class="ribbon">清洲城下　五月</div><p>东边传来消息，今川的旗已过了三河。<br>清洲城里，连一匹白布都有人争着要。<br><br>城门就在眼前。怀里的荐书已被汗浸透。</p>'+primary('hero','选择出身')+'</div>'+bottom()
}
function profile(create){
 bg('')
 const i=create?role:s.role, r=roles[i]
 const stats=['统率','武艺','政务','智谋','魅力'].map((a,j)=>'<div class="stat"><span>'+a+'</span><div class="bar"><i style="width:'+r[4][j]+'%"></i></div><b class="num">'+r[4][j]+'</b></div>').join('')
 const skills=['刀法','骑术','算术','口才','茶道','弓术','医术','足轻'].map((a,j)=>{
  const n=Math.min(4,r[5][j]+(!create&&s.won&&!j?1:0))
  return '<span>'+a+'<i>'+'◆'.repeat(n)+'<em>'+'◆'.repeat(4-n)+'</em></i></span>'
 }).join('')
 return '<div class="fill heroBG texture"></div><div class="heroArt"></div>'+cap(create?'选择出身':'人物详情')+
 '<div class="heroFoot"><b>'+r[1]+'　·　'+r[0]+'</b><h1>青木 宗介</h1></div><div class="heroText"><div class="pair"><h2>青木宗介 <span class="seal">'+r[0]+'</span></h2><small>尾张国　清洲　／　二十六岁</small></div>'+
 (create?tabs(roles.map(([n],j)=>['role:'+j,n]),'role:'+i):'<hr>')+
 '<p>'+r[2]+'</p><div class="row">'+item(10)+'私财　<b>'+(create?r[3]:s.cash)+' 文</b>　　　 功绩　<b>'+(!create&&s.stage===3&&!s.role?30:0)+'</b></div>'+
 '<div class="stats"><div><h3>基本能力</h3>'+stats+'</div><div><h3>所习技艺</h3><div class="skills">'+skills+'</div></div></div>'+
 (create?primary('begin','以此身份启程'):primary('cards','查看卡牌'))+'</div>'+bottom()
}
function speech(who,job,text,choices,right=false){
 return '<div class="reply '+(right?'right':'')+'">'+choices+'</div><div class="speech"><h2>'+who+'<small>'+job+'</small></h2><p>'+text+'</p></div>'
}
function council(){
 bg('hall')
 const ret=s.role!==0
 const heading=cap('清洲城　／　'+(ret?'会见':'五月评定'))
 const lord=['织田信长','尾张国　城主']
 const base=shade('bottomShade')+heading
 if(screen==='hall'||screen==='report'){
  const report=screen==='report',done=s.stage===3
  const words=report?(s.job?'他肯与你过招，看来你没白跑。往后操练新兵，你也来。':'十二匹，一匹不差。来得正好，河边也在等着开工呢。'):
    done?'差事办妥了。今日余下的时辰，你自己安排。':s.stage?'去吧，别误了时辰。':ret?'你就是荐书上说的那个人？城下有两桩事，挑件能办的吧。':'听说你在清洲町有几个熟人。眼下军需吃紧，你愿替我跑一趟么？'
  return base+speech(...lord,words,report?opt('deliver','呈交复命',s.role?'谢礼 30 文':'功绩 30'):s.stage?opt('map!','退下'):opt('council',ret?'打听城中所需':'听取方针')+opt('map!','改日再来'))
 }
 const label=screen==='council'?'本月方针':screen==='orders'?(ret?'受托事宜':'选择主命'):'分派差事'
 let body
 if(screen==='council')body='<div class="row">'+item(11)+'<h3>固守尾张</h3></div><p>先备军需，再整兵卒。城门外的堤也得修，莫叫两边为难。</p>'+row('军备','补齐十二匹白布')+row('练兵','拜访町中师范')+'<hr>'+primary('orders','查看差事')
 if(screen==='orders')body='<p>两件事都在清洲町。明日午前，只需办妥其中一件。</p>'+opt('job:0','军需采买','白布十二匹　公款 120 文')+opt('job:1','请教兵法','道馆试手　木刀一本')+'<hr><small>未领的差事由同席家臣承接。</small>'
 if(screen==='assign')body='<div class="row">'+item(selected?1:9)+'<h3>'+(selected?'请教兵法':'军需采买')+'</h3></div><p>'+(selected?'请道馆师范指点，学得一招再回城。':'去清洲町布店采买十二匹白布。领公款一百二十文，私财另记。')+'</p>'+row('青木宗介',selected?'道馆试手':'采买白布')+row('佐久间清次',selected?'采买白布':'道馆试手')+'<hr>'+primary('accept',ret?'接下委托':'领命出城')
 return base+'<div class="pane texture"><h2>'+label+'</h2><hr>'+body+'</div>'+bottom()
}
function task(){
 return marks&&[1,2].includes(s.stage)?btn('book',taskName()+'<small>'+due()+'　·　'+(s.stage===2?'清洲城':'清洲町')+'</small>','task'):''
}
const path='M616 350 Q500 399 614 430 L648 479 Q769 499 841 527 L997 651'
function province(side){
 bg('')
 const dest=s.place?0:1
 const pin='<div class="pin">'+face(0)+'</div>'
 let out='<div class="world" style="transform:scale('+zoom+')"><svg width="1600" height="900" class="fill" aria-hidden="true"><path id="road" d="'+path+'" stroke="#ffdd95" stroke-width="3" fill="none" stroke-dasharray="5 7" opacity="'+(arrival?1:0)+'"/></svg>'+
 '<div style="position:absolute;left:35%;top:18%">'+btn('site:0',mon+'清洲城','flag')+'</div>'+
 '<div style="position:absolute;left:71%;top:43%">'+btn('site:1',mon+'清洲町','flag town')+'</div>'+pin+'</div>'+shade('sceneShade')
 if(side)return out.replace('class="world"','class="world" inert')+task()
 return out+btn('profile',face(0)+'<div>青木宗介　<b>'+roles[s.role][0]+'</b><small>永禄三年　'+when()+'</small></div>','date')+task()+
 '<div class="dock"><div class="actions">'+btn('profile',item(2)+'人物')+btn('book',item(8)+'手札')+btn('atlas',item(11)+'舆图')+'</div>'+
 '<div class="clock">'+mon+['Ⅱ','▶','▶▶'].map((t,j)=>btn('speed:'+j,t,s.speed===j?'on':'',['暂停','常速','四倍速'][j])).join('')+'</div><div class="actions"><span>'+item(10)+'私财 '+s.cash+' 文</span><span>公款 '+purse()+' 文</span>'+btn('pause',key('Esc')+'系统')+'</div></div>'+
 '<div class="mapMenu">'+btn('zoom',zoom===1?'近观 ＋':'全景 －')+'</div>'+
 '<div class="mapHint">'+(arrival?btn('cancel','前往'+(dest?'清洲町':'清洲城')+'　·　取消行程'):btn('site:'+dest,'前往'+(dest?'清洲町':'清洲城')+'　'+key('Enter')))+'</div>'
}
function pin(){
 const road=$('#road')
 if(!road)return
 const t=arrival?.progress||0
 const pos=road.getPointAtLength(road.getTotalLength()*(s.place?1-t:t))
 $('.pin').style.cssText='left:'+pos.x+'px;top:'+pos.y+'px'
}
function tick(now,trip){
 if(!arrival||arrival!==trip)return
 const dt=Math.min(100,now-arrival.last)
 arrival.last=now
 if(screen==='map')arrival.progress+=dt*[0,1,4][s.speed]/3500
 if(arrival.progress>=1){
  arrival=null;s.place=1-s.place;zoom=1
  reset(s.place?'town':'castle')
 }else{pin();scheduleTick()}
}

// The two ways of visiting the cloth seller share the same offers and settlement.
function plans(quick){
 const action=(id,txt,note)=>quick?line('plan:'+id,'trade',txt,note):opt('plan:'+id,txt,note)
 return (!s.role?action(0,'出示手令','今日取齐'):'')+action(1,'从河仓调货','自付 '+fee()+' 文')+action(2,'等明早取货','照价 120 文')
}
function tradeText(){
 if(s.intro)return '领队说了，等下一船货到，就来叫你。'
 if(s.paid>=0)return ['这回可没有手令了。您若还想拿货，咱们一手交钱，一手交货。','河仓的领队刚到，正想见见替工匠留布的那位客人呢。','昨夜师范出城前还问起你。布是齐了，可惜你们没遇上。'][s.paid]
 return s.stage===1&&!s.job?'现货八匹。红绳下这四匹，答应留给修堤的师傅了。':'城里要的白布还没来人取。您是来打听行情的？'
}
const buying=()=>s.stage===1&&!s.job
function bill(){
 const charge=plan===1?fee():0
 return '<div class="row">'+item(9)+'<div><h3>白布　十二匹</h3><small>'+['凭手令取货','河仓补齐四匹','明日清晨取货'][plan]+'</small></div></div><hr>'+
 row('店内现货　8 × 10','80 文')+row((plan===1?'河仓 4 匹＋脚钱 '+charge:'补足余货　4 × 10'),40+charge+' 文')+
 '<div class="balance">'+row('合计',120+charge+' 文')+row('公款','120 → 0 文')+row('私财',s.cash+' → '+(s.cash>=charge?s.cash-charge:'不足')+' 文')+'</div><p>'+
 ['拿走红绳下的布，工匠就得另找货源。','替工匠保住留布。脚钱由你自己出。','师范今晚就走。明早拿了布，得径直回城。'][plan]+'</p>'+
 (charge>s.cash?'<p class="warn">还差 '+(charge-s.cash)+' 文，请改选取货办法。</p>':primary('pay',plan===2?'等到明早并付清':'付清取货'))
}
function sidePanel(){
 const town=s.place
 let sub='尾张国　·　织田家',title=where(),body='',exit='返回沙盘'
 if(['town','castle'].includes(screen)){
  if(town)body='<p>五条川畔，商旅辐辏。靛帘下的布店刚开了门，街尾传来木刀相击的声音。</p>'+
   line('street','door','在町内走走','亲自前往')+line('trade','trade','布店',buying()?'主命':'问价')+
   (s.day===12?line('duel','hammer','剑术道馆',s.job&&s.stage===1?'委托':'切磋'):line('empty','inn','剑术道馆','师范已离町'))+
   line('people','visit','拜访人物','名录')+line('book','bag','翻阅手札')+line('site:0','move','回清洲城',s.stage===2?'复命':'')
  else body='<p>城门口的足轻认出了你。城主还在广间，眼下正好能见上一面。</p>'+
   (s.stage===2?line('report','flag','呈报差事','复命'):line('hall','flag',s.stage?'拜见城主':'参加评定'))+
   line('profile','visit','查看人物')+line('book','bag','翻阅手札')+line('site:1','move','往清洲町')
 }else if(screen==='trade'){
  title='堀川布店';sub='清洲町　／　交易';exit='返回町内'
  body='<div class="row">'+face(1)+'堀川宗吉 <small>掌柜</small></div><p>「'+tradeText()+'」</p>'+
   row('白布　每匹','10 文')+row('私财　'+s.cash+' 文','公款　'+purse()+' 文')+'<hr>'+
   (buying()?plans(true):line('people','visit','打听町中人物'))+line('talk','door','亲自会面')
 }else if(screen==='bill'){
  sub='堀川布店　／　交易';title='核对账目';body=bill();exit='改选取货办法'
 }else if(screen==='receipt'){
  sub='堀川布店　／　收讫';title='白布已齐';body='<div class="row">'+item(9)+'白布　十二匹</div><hr>'+row('公款结余','0 文')+row('私财',s.cash+' 文')+'<p>'+historyText()+'</p>'+line('site:0','move','回清洲城复命')+line('town!','visit','留在町内');exit='返回沙盘'
 }else if(screen==='people'){
  sub='清洲町　／　人物一览';title='寻访';exit='返回'
  body='<div class="pair"><small>姓名　／　身份</small><small>所在</small></div>'+['堀川宗吉','野原新八'].map((n,j)=>btn('person:'+j,face(j+1)+n+'<small>'+(j?(s.day===12?'道馆':'已离町'):'布店')+'</small>','line resident')).join('')+
   '<hr><h3>'+(person?'野原新八':'堀川宗吉')+'</h3><p>'+(person?(s.won?'已授你一式。':'游历至此的剑客，今夜便要离开。'):(s.paid>=0?historyText():'经营布店十余年，认得河仓的脚夫。'))+'</p>'+
   (!person?line('talk','door','登门拜访'):s.day===12?line('duel','hammer','请教刀法'):line('empty','inn','打听去向'))
 }
 return province(true)+'<div class="side">'+sprite('paper')+sprite('panel')+'<header><small>'+sub+'</small><h2>'+title+'</h2></header>'+sprite('rule')+body+line(['town','castle','receipt'].includes(screen)?'map!':'back','leave',exit,'Esc')+'</div>'
}
function seller(){
 bg('shop')
 const options=(buying()?plans(false):s.paid===1&&!s.intro?opt('wharf','请掌柜引荐','河仓'):'' )+opt('rumor','打听消息')+opt('back','告辞')
 return shade('bottomShade')+cap('清洲町　／　堀川布店')+speech('堀川宗吉','布店掌柜',screen==='rumor'?(s.day===12?'街尾的剑客黄昏就走。想跟他学两手，可得趁早。':'师范往东去了。临走叮嘱我，把这四匹布留给你。'):tradeText(),screen==='rumor'?opt('back','多谢掌柜'):options,true)
}
function meter(v,max,cls=''){
 return '<div class="meter '+cls+'"><i style="width:'+100*v/max+'%"></i>'+(max!==100?'<small>'+v+' / '+max+'</small>':'')+'</div>'
}
function scene(){
 const fight=screen==='duel'
 bg(fight?'duel':'street')
 let enemy=fight?'<div class="enemy">野原新八'+meter(s.enemy,100)+'<div class="posture"><i style="width:'+(100-s.enemy)+'%"></i></div></div><div class="lock"></div>':btn('talk',key('E')+'堀川布店　·　交谈','prompt')
 const items=s.items.map((n,i)=>btn('use:'+i,item(i+4)+'<strong>'+n+'</strong>',i===0?'on':'',['伤药','饭团','绷带','手里剑'][i])).join('')
 const gear=fight?1:s.gear
 return shade('sceneShade')+'<div class="meters"><div class="medal">'+mon+'</div><div class="vitals">'+meter(s.hp,1000)+meter(s.ki,120,'sta')+'</div></div>'+task()+enemy+
 '<div class="cross">'+items+'</div><div class="equip"><div class="wheel">'+['上','中','下'].map((n,i)=>btn('stance:'+i,n,s.stance===i?'on':'',n+'段')).join('')+item(gear)+'</div><div>'+btn('gear',item(gear),'gear',gear?'木刀':'打刀')+btn('profile',item(2),'gear','装备与人物')+'</div></div>'+
 '<div class="sceneBack">'+(fight?btn('strike',key('Space')+'出招')+btn('guard',key('R')+'格挡调息'):s.day===12?btn('duel',key('D')+'前往道馆'):'')+(fight?'':btn('buildings',key('Q')+'町中绘札'))+btn('book',key('J')+'手札')+btn('back',key('Esc')+(fight?'收刀':'返回'))+'</div>'
}
function earned(){
 bg('duel')
 return shade('leftShade')+'<div class="chapter"><b>清洲道馆　／　一本</b><h1>见切</h1><p>「眼睛别盯着刀。看我的肩。」<br><br>野原新八把木刀交还到你手里。<br>你已经记下了他的起手。</p><hr>'+primary('back','收刀致意')+'　　 '+btn('cards','查看技艺卡')+'</div>'
}
function record(){
 bg('province')
 const list=[['book','差事'],['cards','卡牌'],['pack','行囊']]
 let inner=''
 if(screen==='book')inner='<div class="pair"><h2>'+(s.stage?jobName():'尚未领命')+'</h2><span class="stamp">'+['空闲','在办','待复命','已了'][s.stage]+'</span></div><hr>'+
 '<p>'+(s.stage===0?'清洲城内正在评定。进城听一听，也可以先往町里寻访故人。':s.job?'在清洲町剑术道馆与野原新八切磋，学得一式后回城复命。':'五月十三日午前，将十二匹白布送回清洲城。城里拨付公款一百二十文。')+'</p>'+
 '<div class="balance">'+row('所在',where())+row('公款　'+purse()+' 文','私财　'+s.cash+' 文')+row('随身白布',goods()?'十二匹':'无')+'</div>'+
 '<h3>见闻</h3><p>'+(s.paid>=0?historyText():s.known?'剑客野原新八只在清洲住一晚。':'清洲城正筹备军需。')+(s.won?'　野原新八传授了见切。':'')+(s.intro?'　领队答应捎来货讯。':'')+'</p>'+primary('profile','查看人物')
 if(screen==='cards'){
  const cards=[['城中手令',8,'资格','清洲城　五月十二日','足轻领受军需采买时获得。可在布店先取留布，采买后交还。',!s.role&&!s.job&&s.stage>0],
  ['见切',1,'技艺','清洲道馆　野原新八','切磋取胜后习得。刀法升一阶，最高四阶。再次切磋时格挡能多恢复二十点耐力。',s.won],
  ['河仓引荐',11,'人脉','堀川布店　堀川宗吉','自付脚钱，替工匠保留白布。再去布店，掌柜会替你引见驮队领队。',s.paid===1]]
  const [name,,type,from,desc,has]=cards[whichCard]
  inner='<div class="cards">'+cards.map(([n,i,t,,,ok],j)=>btn('card:'+j,'<small>'+t+'</small>'+item(i)+'<h3>'+n+'</h3><small>'+(ok?j===0&&s.stage!==1?'已交还':'已获得':'未获得')+'</small>','card '+(j===whichCard?'pick ':'')+(ok?'':'dim'))).join('')+'</div><hr><b>'+name+'　／　'+(has?from:'取得条件')+'</b><p>'+desc+'</p>'
 }
 if(screen==='pack')inner='<h2>随身物品</h2><hr><div class="pack">'+['伤药','饭团','绷带','手里剑','白布','私财'].map((n,i)=>'<div class="row">'+item([4,5,6,7,9,10][i])+n+'　<b>'+(i<4?s.items[i]:i===4?goods()?'12 匹':'0 匹':s.cash+' 文')+'</b></div>').join('')+'</div><hr>'+row('佩刀',s.gear?'木刀':'打刀')+row('架势','上中下'[s.stance]+'段')
 return shade('veil')+'<div class="folio texture"><div class="pair"><h2>手札</h2><b>永禄三年　'+when()+'</b></div>'+tabs(list,screen)+inner+'</div>'+bottom()
}

let filter=0,region=81
function country(){
 bg('')
 const dots=sites.filter(([id,type])=>!filter||(filter===1?type<3:type>=3)).map(([id,type,x,y,name])=>
  '<button data-do="look:'+id+'" aria-label="'+name+'" title="'+name+'" class="dot '+(type<3?'fort':'')+(region===id?' pick':'')+'" style="left:'+x/4.4+'%;top:'+y/2.8+'%"></button>').join('')
 const [id,,,,name,owner,province]=sites.find(r=>r[0]===region)
 return '<div class="chart">'+dots+'</div>'+cap('天下舆图')+'<div class="pane texture country">'+
 tabs([['filter:0','全部'],['filter:1','城'],['filter:2','町等']],'filter:'+filter)+
 '<h2>'+name+'</h2><p>'+province+'　·　'+owner+'</p>'+
 ([81,206].includes(id)?primary('site:'+(id===206?1:0),where()===name?'进入据点':'前往此地'):'<small>此行限于清洲城与清洲町。</small>')+
 '<hr>'+opt('look:81','清洲城','尾张')+opt('look:206','清洲町','尾张')+'</div>'+bottom()
}
function menu(){
 bg('dawn')
 let body
 if(screen==='gallery'){
  return shade('veil')+'<div class="gallery texture"><div class="pair"><h2>界面图录</h2><small>选一幕直接试走　／　使用示例进度，不覆盖手动存档</small></div><hr><div class="grid">'+Object.entries(pages).map(([a,t],i)=>btn('review:'+a,'<b class="num">'+String(i+1).padStart(2,'0')+'</b>'+t,'choice')).join('')+'</div></div>'+bottom()
 }
 if(screen==='settings')body=opt('marks','任务指引',marks?'显示':'隐藏')+opt('big','对白字号',big?'大':'标准')+opt('instant','沙盘行程',instant?'立即到达':'沿路移动')+opt('back','完成')
 if(screen==='pause')body=opt('back','继续旅程')+opt('save','记录行程','手动一栏')+(read()?opt('load','读取记录'):'')+opt('settings','环境设置')+opt('gallery','界面图录')+opt('quit','返回卷首')
 if(screen==='quit')body='<p>尚未记录的行程会丢失。</p>'+opt('saveExit','记录后退出')+opt('title!','直接退出')+opt('back','留下')
 return shade('leftShade')+'<div class="pane texture"><h2>'+(pages[screen]||'返回卷首')+'</h2><hr>'+body+'</div>'+bottom()
}
const draw={command,buildings,wharf,title,chapter,hero:()=>profile(true),profile:()=>profile(false),map:()=>province(false),atlas:country,street:scene,duel:scene,earned,book:record,pack:record,cards:record,talk:seller,rumor:seller}
for(const k of ['castle','town','people','trade','bill','receipt'])draw[k]=sidePanel
for(const k of ['hall','orders','council','assign','report'])draw[k]=council
function render(prefer){
 ui.className=(big?'large ':'')+'page-'+screen
 ui.innerHTML=(draw[screen]||menu)()
 ui.dataset.page=screen
 pin()
 const first=prefer||({buildings:'talk',command:'unit:'+unit,trade:buying()?'plan:1':'people',people:'person:'+person,receipt:'site:0',map:'site:'+(1-s.place),hero:'begin',street:'talk',duel:'strike',town:buying()?'trade':'street',bill:'pay',castle:s.stage===2?'report':'hall',cards:'card:'+whichCard,atlas:'site:0'})[screen]
 const list=buttons()
 mark(Math.max(0,list.findIndex(b=>b.dataset.do===first)))
}
function buttons(){return [...ui.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('[inert]'))}
function mark(i){
 const list=buttons()
 if(!list.length)return
 if(document.activeElement.matches('button'))document.activeElement.blur()
 ui.querySelector('.active')?.classList.remove('active')
 focus=(i+list.length)%list.length
 list[focus].classList.add('active')
}
function push(next){
 stack.push([screen,buttons()[focus]?.dataset.do])
 screen=next
 render()
}
function reset(next){
 stack=[];screen=next;arrival=null
 render()
}
function back(){
 if(screen==='title')return
 if(screen==='map'){if(arrival){arrival=null;render()}else push('pause');return}
 if(['receipt','town','castle'].includes(screen))return reset('map')
 const [prev,id]=stack.pop()||[['hero','chapter','gallery','settings'].includes(screen)?'title':'map']
 screen=prev;render(id)
}
function scheduleTick(){const trip=arrival;requestAnimationFrame(t=>tick(t,trip))}
function visit(i){
 if(i===s.place){reset(i?'town':'castle');return}
 if(instant){s.place=i;reset(i?'town':'castle');return}
 reset('map')
 if(!s.speed)s.speed=1
 arrival={last:performance.now(),progress:0}
 render('speed:2')
 scheduleTick()
}
function review(page){
 $('#msg').classList.remove('show')
 unit=0;commands=[1,0,0];role=selected=plan=person=0;zoom=1;region=81;filter=0;whichCard=0
 s=fresh()
 s.stage=['title','chapter','hero','hall','council','orders','assign'].includes(page)?0:1
 if(['town','trade','bill','people','talk','street','duel','cards','report'].includes(page))s.place=1
 if(page==='report'||page==='wharf'){s.paid=1;s.stage=2;s.cash=6;s.place=page==='wharf'?1:0}
 if(page==='buildings')s.place=1
 if(page==='duel')s.job=1
 if(page==='bill')plan=1
 const parent={buildings:'street',wharf:'buildings',people:'town',talk:'street',trade:'town',duel:'town',street:'town',bill:'trade',hero:'chapter',assign:'orders',orders:'council',council:'hall',settings:'title'}
 reset(page)
 for(let p=parent[page];p;p=parent[p])stack.unshift([p])
}
function act(action){
 if(!action)return
 $('#msg').classList.remove('show')
 const [a,arg]=action.split(':'),n=Number(arg)
 if(a.endsWith('!'))return reset(a.slice(0,-1))
 switch(a){
 case 'review':return review(arg)
 case 'back':return back()
 case 'role':role=n;break
 case 'begin':s=fresh(role);zoom=1;return reset('hall')
 case 'job':selected=n;return push('assign')
 case 'accept':s.job=selected;s.stage=s.job&&s.won?2:1;reset('map');return notify(s.job?'请教兵法　·　清洲道馆':'领取公款　一百二十文')
 case 'site':return visit(n)
 case 'speed':s.speed=n;break
 case 'cancel':arrival=null;break
 case 'zoom':zoom=zoom===1?1.28:1;break
 case 'person':person=n;break
 case 'unit':unit=n;break
 case 'order':commands[unit]=n;notify('军令已传达　·　'+['枪足轻','弓足轻','骑马队'][unit]);break
 case 'meet':s.intro=true;notify('结识河仓领队　·　已记入手札');break
 case 'look':region=n;if(filter&&n===(filter===1?206:81))filter=0;break
 case 'filter':filter=n
  if(n)region=n===1?81:206
  break
 case 'plan':plan=n;return push('bill')
 case 'pay':
  if(!buying()||(plan===0&&s.role!==0)||(plan===1&&s.cash<fee()))return
  s.stage=2;s.paid=plan
  if(plan===1)s.cash-=fee()
  if(plan===2)s.day=13
  return reset('receipt')
 case 'deliver':
  if(s.stage!==2||s.place)return
  s.stage=3
  if(s.role)s.cash+=30
  reset('castle');return notify(s.role?'委托完成　·　谢礼三十文':'主命完成　·　功绩三十')
 case 'rumor':s.known=true;return push('rumor')
 case 'empty':return notify('师范已往东去，今日不再授业')
 case 'gear':
  if(screen==='duel')return notify('切磋只用木刀')
  s.gear=1-s.gear;notify(s.gear?'换上木刀':'换上打刀');break
 case 'stance':s.stance=n;notify('上中下'[n]+'段');break
 case 'duel':
  if(s.day!==12)return notify('师范已离町')
  s.enemy=100;s.ki=94;return push('duel')
 case 'strike':{
  const cost=[48,32,18][s.stance]
  if(s.ki<cost)return notify('耐力不足　按 '+(padMode?'RB':'R')+' 格挡调息')
  s.ki-=cost;s.enemy=Math.max(0,s.enemy-[48,34,20][s.stance])
  if(!s.enemy){
   s.won=true
   if(s.stage===1&&s.job)s.stage=2
   screen='earned';return render()
  }
  notify('上中下'[s.stance]+'段命中');break
 }
 case 'guard':s.ki=Math.min(120,s.ki+(s.won?80:60));notify('格挡　·　耐力恢复');break
 case 'use':
  if(n===3)return notify('此处不能投掷手里剑')
  if(!s.items[n])return notify('已经用尽')
  if(n===1?s.ki>=120:s.hp>=1000)return notify('无需使用')
  s.items[n]--
  if(n===1)s.ki=Math.min(120,s.ki+60)
  else s.hp=Math.min(1000,s.hp+(n===0?100:50))
  notify(['服下伤药','吃下饭团','包扎伤处'][n]);break
 case 'card':whichCard=n;break
 case 'book':case 'cards':case 'pack':
  if(['book','cards','pack'].includes(screen)){screen=a;break}
  return push(a)
 case 'marks':marks=!marks;break
 case 'big':big=!big;break
 case 'instant':instant=!instant;break
 case 'save':case 'saveExit':{
  memory=structuredClone(s)
  let saved=true
  try{localStorage.setItem(storeKey,JSON.stringify(s))}catch{saved=false}
  if(a==='saveExit')reset('title')
  else render('back')
  return notify(saved?'已记录　·　'+where():'浏览器限制存储，仅本页有效')
 }
 case 'load':if(read()){s=structuredClone(read());zoom=1;reset('map');return notify('已读取　·　'+where())}return
 default:return push(a)
 }
 render(action)
}
ui.addEventListener('click',e=>act(e.target.closest('button')?.dataset.do))
ui.addEventListener('pointermove',e=>{
 const b=e.target.closest('button')
 if(b&&!b.classList.contains('active'))mark(buttons().indexOf(b))
})
window.addEventListener('keydown',e=>{
 if(e.isTrusted&&padMode){padMode=false;render(buttons()[focus]?.dataset.do)}
 if(e.altKey||e.ctrlKey||e.metaKey)return
 const k=e.key.toLowerCase(),isScene=['duel','street'].includes(screen)
 if(k==='tab')return
 if(k==='f1'){e.preventDefault();if(!e.repeat)screen==='gallery'?back():push('gallery');return}
 if(k==='escape'){if(!e.repeat)back();return}
 if(k==='enter'){e.preventDefault();if(!e.repeat)(document.activeElement.closest('button')||buttons()[focus])?.click();return}
 if(isScene&&k==='e'&&!held){held=performance.now();return}
 if(isScene&&held&&['arrowup','arrowleft','arrowdown'].includes(k)){
  held=-1;act('stance:'+['arrowup','arrowleft','arrowdown'].indexOf(k));return
 }
 if(k.startsWith('arrow')){
  e.preventDefault()
  if(screen==='hero'&&['arrowleft','arrowright'].includes(k)){role=(role+(k==='arrowleft'?2:1))%3;render();return}
  mark(focus+(['arrowdown','arrowright'].includes(k)?1:-1));return
 }
 if(e.repeat)return
 if(k==='j'&&['map','street','duel','town','castle'].includes(screen))return act('book')
 if(screen==='map'&&k===' ')return act('speed:'+(s.speed?0:1))
 if(screen==='map'&&k==='g')return act('atlas')
 if(screen==='command'&&'123'.includes(k))return act('unit:'+(Number(k)-1))
 if(screen==='command'&&'qwer'.includes(k))return act('order:'+'qwer'.indexOf(k))
 if(k==='q'&&screen==='buildings')return back()
 if(screen==='street'&&k==='q')return act('buildings')
 if(screen==='street'&&k==='d')return act('duel')
 if(screen==='duel'&&[' ','r'].includes(k))act(k===' '?'strike':'guard')
})
window.addEventListener('keyup',e=>{
 if(e.key.toLowerCase()!=='e')return
 if(held>0&&screen==='street'&&performance.now()-held<300)act('talk')
 held=0
})
window.addEventListener('blur',()=>held=0)
const initial=location.hash.slice(1)
if(initial==='gallery')reset('gallery')
else if(Object.hasOwn(pages,initial))review(initial)
else render()

// Command review is deliberately separate from the retainer's career.
function command(){
 bg('battle')
 const squads=['枪足轻','弓足轻','骑马队'],orders=['原地待命','守住桥头','随我前进','退至后阵']
 return shade('bottomShade')+cap('五条川　／　守桥之战')+
 '<div class="task">坚守渡口<small>援军到达前　守住南岸</small></div>'+
 '<div class="standard enemyFlag">敌　先阵</div><div class="standard friendly">'+squads[unit]+'　'+[48,24,12][unit]+'</div>'+
 '<div class="command"><div class="troops">'+squads.map((name,i)=>btn('unit:'+i,key(i+1)+'<div>'+name+'　<b>'+[48,24,12][i]+'</b><small>'+orders[commands[i]]+'</small></div>','squad '+(unit===i?'on':''))).join('')+'</div>'+
 '<div class="issue">'+orders.map((txt,i)=>btn('order:'+i,key('QWER'[i])+txt,commands[unit]===i?'on':'')).join('')+'</div></div>'+bottom('离开指挥')
}
function buildings(){
 bg('street')
 const targets=['site:0','talk',s.day===12?'duel':'empty','wharf']
 const status=['返回评定',buying()?'军需采买':'会面',s.day===12?'请教兵法':'师范已离町',s.paid===1?'凭引荐会面':'打听货讯']
 return shade('bottomShade')+cap('清洲町　／　町中绘札')+
 '<div class="fuda">'+['清洲城','布店','剑术道馆','河仓'].map((n,i)=>btn(targets[i],
 '<div class="painting" style="background-position:'+i*100/3+'% center"></div><span>'+n+'</span><small>'+status[i]+'</small>','building')).join('')+'</div>'+bottom('收起绘札')
}
function wharf(){
 bg('')
 const can=s.paid===1
 return '<div class="fill heroBG"></div><div class="wharfArt"></div>'+cap('清洲町　／　河仓')+
 '<div class="chapter"><div class="ribbon">五条川畔</div><h1>河仓</h1><p>'+(s.intro?'领队记下了你的名字，下次运布会先来知会你。':can?'「宗吉说，有位客人宁肯自己掏脚钱，也不动堤上的布。原来是你。」<br><br>驮队领队搁下竹筹，给你让了个座。':'仓门口堆满了修堤的木料。脚夫说，领队忙着点货，只见相熟的客商。')+'</p>'+
 (can&&!s.intro?primary('meet','与领队结识'):primary('back','告辞'))+'</div>'+bottom()
}

// Standard-layout pad review. These inputs operate the mock-up only.
let watching=false,previous=[],padY=false
function readPad(){
 const pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')
 if(!pad){watching=false;previous=[];held=0;padY=false;return}
 const down=pad.buttons.map(b=>b.pressed)
 const keys={0:'Enter',1:'Escape',2:screen==='street'?'d':' ',3:'e',4:'q',5:'r',8:'j',9:'F1',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
 for(const [num,k] of Object.entries(keys)){
  if(down[num]&&!previous[num]){
   if(!padMode){padMode=true;render(buttons()[focus]?.dataset.do)}
   if(num==='3')padY=true
   window.dispatchEvent(new KeyboardEvent('keydown',{key:k}))
  }
 }
 if(padY&&!down[3]){
  window.dispatchEvent(new KeyboardEvent('keyup',{key:'e'}))
  padY=false
 }
 previous=down
 requestAnimationFrame(readPad)
}
function startPad(){
 if(!watching&&navigator.getGamepads){watching=true;readPad()}
}
window.addEventListener('gamepadconnected',startPad)
startPad()

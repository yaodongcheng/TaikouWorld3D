const game=document.querySelector('#game'),layer=document.querySelector('#layer')
const places=[
 ['布店','柳井布店','弥七','买布、问价','井东，靛帘下','弥七留了八匹白布。另有四匹系着红绳。','进店'],
 ['米铺','井西米铺','阿吉','询价','井西，量斗旁','阿吉说，鸣海的驮队明早到。论脚程，得赶在开市前来。','记下消息'],
 ['旅宿','松叶屋','阿绢','问人','南口，赤灯笼下','师范住在里院，日落前就要动身。若要等明早的布，便赶不上与他同行。','记下行期'],
 ['马屋','南街马屋','与平','问路','南口，路西','回清洲城走北桥。布得包紧，桥上风大。','记下路线'],
 ['河仓','柳井河仓','善助','查货','柳树后，沿河西行','仓里还有四匹白布。若要今日送到，脚钱每匹三文，托弥七来调就行。','去找弥七'],
 ['道场','桥畔道场','源次','打听师范','北桥东侧','师范今日不在。门人说他在松叶屋收拾行装。','看旅宿']
]
const goods=[
 ['scroll','出示手令','今日未时','手令在这儿，布您拿去。只是工匠来了，我怎么交代？','凭令取布','工匠今日无布可领。','现钱交易','您又要布？这回，烦请先把钱放在柜上。'],
 ['cart','从河仓调货','今日申时','河仓就有四匹。您要得急，每匹得添三文脚钱。','付清货款','工匠的四匹照旧留在店里。','河仓引见','善助，来见见。这便是那天自己掏脚钱的武士。'],
 ['wait','等明早的驮队','明日巳时','明早第一队马到了，我就差人到旅宿喊您。','约定取货','须留在町里等货，今晚不能与师范同行。','下月之约','您来晚了。师范临走留了话，下月初三，还在桥边等您。']
]
let site=0,mode='town',choice=1,smallList=false,dialog='',returnTarget='',remember=new Set()
const icon=k=>'<svg class="ico" aria-hidden="true"><use href="#'+k+'"/></svg>'
const button=(id,content,cls='',label='')=>'<button type="button" data-go="'+id+'" class="'+cls+'" '+(label?'aria-label="'+label+'"':'')+'>'+content+'</button>'
const wood=i=>'<i class="print" style="--cut:'+(i*20)+'%"></i>'
const card=i=>'<div class="wood">'+wood(i)+'<span>'+places[i][0]+'</span></div>'
const pair=(k,v)=>'<div class="total"><span>'+k+'</span><span>'+v+'</span></div>'
const end=(l,lt,r,rt)=>'<div class="end">'+button(l,lt)+button(r,rt,'primary')+'</div>'
const paper=(title,sub,body)=>'<article class="paper"><div class="binding"></div><h2>'+icon('mark')+title+'<small>'+sub+'</small></h2>'+body+'</article>'
const goBack=()=>button('back',icon('back')+'返回','back subtle')
const paid=()=>['receipt','again'].includes(mode)
const owe=()=>choice===1?12:0
function topbar(){
 const late=paid(),money=late?18-owe():18,day=mode==='again'?'十五':late&&choice===2?'十三':'十二'
 const hour=mode==='town'||mode==='again'?'辰时':late?goods[choice][2].slice(2):'巳时'
 const face=button('player','','face','查看人物　森新八')
 const wing=button('player','<div class="name">森 新八</div><i>足轻组头</i><span>五月'+day+'日　'+hour+'</span><span>'+icon('money')+money+' 文</span>','wing','人物与所持')
 const order=button('order',icon('scroll')+'<div>'+(late?'白布已交<small>清洲城　十二匹</small>':'白布十二匹<small>明日午前交令</small>')+'</div>','mission','查看主命')
 return '<div class="status">'+face+wing+button('order',icon('moon'),'clock','永禄三年　查看手札')+'</div>'+order
}
function town(){
 const deck=places.map((p,i)=>button('s'+i,card(i),'card pick'+(site===i?' sel':''),p[1])).join('')
 const rows=places.map((p,i)=>button('s'+i,'<i class="thumb">'+wood(i)+'</i>'+p[1]+'<small>'+p[2]+'</small>','row pick'+(site===i?' sel':''))).join('')
 const menu=smallList?'<div class="directory menu">'+rows+'</div>'+button('list','◂','fold','收起名录'):'<div class="deck">'+deck+'</div><div class="destination"></div>'
 return '<div class="place">尾张　清洲町</div>'+button('s0','<span>柳井布店</span>','curtain','进柳井布店')+menu+'<div class="tools">'+button('list',icon(smallList?'fan':'list')+(smallList?'设施札':'町内名录')+'<small>Tab</small>')+button('order',icon('scroll')+'手札<small>J</small>')+button('exit',icon('way')+'出町')+'</div>'
}
function markSite(){
 if(mode!=='town')return
 const d=game.querySelector('.destination')
 if(d)d.innerHTML='<h2>'+places[site][1]+'</h2><small>'+places[site][2]+'　'+places[site][3]+'</small>'
}
function words(text){return '<div class="speaker">'+button('owner','<small>布店掌柜</small><h2>弥七</h2>')+'<p>'+text+'</p></div>'}
function shop(){
 const a=goods[choice]
 const sleeve=button('town',card(0),'sleeve',mode==='again'?'重新开始':'回清洲町')
 if(mode==='again')return sleeve+words(a[7])+'<div class="menu">'+button('history',icon('list')+a[6],'row sel')+button('reset',icon('back')+'回到挑布时','row')+button('town',icon('way')+'从头再看','row')+'</div>'
 if(mode==='bill'){
  const table='<table><thead><tr><th>货目</th><th>匹数</th><th>单价</th><th>小计</th></tr></thead><tbody>'+
   (choice===0?'<tr><td>店内白布</td><td>12</td><td>10 文</td><td>120 文</td></tr>':
    '<tr><td>店内白布</td><td>8</td><td>10 文</td><td>80 文</td></tr><tr><td>'+(choice===1?'河仓调入':'鸣海来货')+'</td><td>4</td><td>10 文</td><td>40 文</td></tr>')+
   (choice===1?'<tr><td>脚钱</td><td>4</td><td>3 文</td><td>12 文</td></tr>':'')+
   '<tr class="sum"><td>合计</td><td>12</td><td></td><td>'+(120+owe())+' 文</td></tr></tbody></table>'
  return paper('柳井布店','五月十二日',table+pair('公款　120 文','自付　<strong>'+owe()+' 文</strong>')+pair('回城　'+a[2],'余钱　'+(18-owe())+' 文')+'<p>'+a[5]+'</p>'+end('back','再商量','pay',a[4]))+words(a[3])
 }
 const menu=goods.map((o,i)=>button('d'+i,icon(o[0])+o[1],'row pick'+(choice===i?' sel':''))).join('')
 return sleeve+'<div class="menu">'+menu+button('owner',icon('fan')+'人物情报','row')+'</div>'+words('这八匹，您拿走。<em>系红绳的四匹</em>……<br>修堤的人说好，日落前来取。')+goBack()
}
function draw(focus=''){
 game.className=mode==='town'||mode==='receipt'?'':'shop'
 let body=mode==='town'?town():mode==='receipt'?paper('清洲城收讫',goods[choice][2],pair('入库','白布十二匹')+pair('公款','已销账　120 文')+pair('私财','余 '+(18-owe())+' 文')+'<p>库役清点了布匹，把手令退还给你。</p>'+end('back','回看账单','again','十五日再访弥七')):shop()
 game.innerHTML='<div class="view"></div><div class="shade"></div>'+topbar()+body
 markSite()
 if(focus)(game.querySelector('.pick[data-go="'+focus+'"]')||game.querySelector('[data-go="'+focus+'"]'))?.focus({preventScroll:true})
}
function openPage(type){
 dialog=type
 layer.className=mode==='town'?(smallList?'listed':''):'inside'
 let p=places[site],a=goods[choice],text=''
 const exit=button('close','合上','primary')
 const summary=(title,sub,content)=>paper(title,sub,content+'<div class="end"><span></span>'+exit+'</div>')
 const bio=(portrait,rows)=>'<div class="details">'+portrait+'<div>'+rows+'</div></div>'
 if(type==='player')text=summary('森 新八','三十一岁',bio('<div class="portrait"></div>',pair('身份','足轻组头')+pair('所属','织田家　清洲城')+pair('体力','83 / 100')+pair('所持钱',''+(paid()?18-owe():18)+' 文'))+'<p>清洲城的差役。第一次独自领了采买的差事。</p>')
 if(type==='owner')text=summary('弥七','柳井布店',bio('<div class="portrait owner"></div>',pair('身份','掌柜')+pair('所在','清洲町　井东')+pair('相识','河仓的善助')+pair('往来',mode==='again'?a[6]:'熟客'))+'<p>他记账极细。谁家的布，哪天来取，都用不同颜色的绳结作记。</p>')
 if(type==='order'||type==='exit'||type==='history'){
   const complete=paid()
   text=summary(complete?'复命':'主命','永禄三年　五月',pair('交令处','清洲城　库前')+pair('期限','十三日午前')+pair('采买','白布十二匹')+pair('公款',complete?'交账完毕':'一百二十文')+
    '<p>'+(complete?'十二匹白布已入库。'+(mode==='again'?'与弥七再会，记下「'+a[6]+'」。':''):type==='exit'?'布还没齐，回城之前先去找弥七。':'城里只拨了买布的钱，另雇脚夫得自己付。')+'</p>'+
    [...remember].map(i=>pair(places[i][0],['','明早驮队抵达','师范今晚出发','回城走北桥','脚钱每匹三文','师范在松叶屋'][i])).join(''))
   if(type==='exit')text=paper('清洲城方向','北桥', '<p>差事还没办完。去井边的布店找弥七，凑齐十二匹再回城。</p>'+end('close','留在町里','store','去布店'))
 }
 if(type==='place')text=paper(p[1],p[2],bio(card(site),pair('地点',p[4])+pair('来意',p[3])+'<p>'+p[5]+'</p>')+end('close','返回','remember',p[6]))
 layer.innerHTML=text;layer.hidden=false;game.inert=true
 layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label',layer.querySelector('h2').textContent)
 layer.querySelector('.primary').focus({preventScroll:true})
}
function closePage(){
 layer.hidden=true;dialog='';game.inert=false;
 (game.querySelector('.pick[data-go="'+returnTarget+'"]')||game.querySelector('[data-go="'+returnTarget+'"]'))?.focus({preventScroll:true})
}
function act(id,keyboard=false){
 if(dialog){
  if(id==='remember'||id==='store'){
   const prev=site
   if(id==='remember')remember.add(prev)
   closePage()
   if(id==='store'||prev===4)act('s0',keyboard)
   else if(prev===5){site=2;draw();act('s2',keyboard)}
   else draw(keyboard?'s'+site:'')
  }else closePage()
  return
 }
 if(id==='list'&&mode==='town'){smallList=!smallList;draw(keyboard?'s'+site:'');return}
 if(/^s\d$/.test(id)){
  site=+id[1]
  if(site){returnTarget=id;openPage('place');return}
  mode='ask'
 }else if(/^d\d$/.test(id)){choice=+id[1];mode='bill'}
 else if(id==='pay')mode='receipt'
 else if(id==='again')mode='again'
 else if(id==='town'||id==='reset'){if(mode==='again')remember.clear();mode=id==='town'?'town':'ask'}
 else if(id==='back'){mode=({receipt:'bill',bill:'ask',ask:'town',again:'receipt',town:'town'})[mode]}
 else {returnTarget=id;openPage(id);return}
 draw(keyboard?({town:'s'+site,ask:'d'+choice,bill:'pay',receipt:'again',again:'history'})[mode]:'')
}
function pick(node){
 if(!node)return
 const id=node.dataset.go
 if(id[0]==='s')site=+id[1];else choice=+id[1]
 for(const e of game.querySelectorAll('.pick'))e.classList.toggle('sel',e===node)
 markSite()
}
game.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')pick(e.target.closest('.pick'))})
game.addEventListener('focusin',e=>pick(e.target.closest('.pick')))
document.addEventListener('click',e=>{
 const el=e.target.closest('button')
 if(el)act(el.dataset.go,e.detail===0)
 else if(e.target===layer)closePage()
})
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat&&!e.key.startsWith('Arrow'))return
 const k=e.key
 if(k==='Escape'){e.preventDefault();act('back',true);return}
 if(dialog){
  if(k==='Tab'){e.preventDefault();const els=[...layer.querySelectorAll('button')];els[(els.indexOf(document.activeElement)+1)%els.length].focus()}
  if(e.code==='KeyJ')closePage()
  return
 }
 if(e.code==='KeyJ'){act('order',true);return}
 if(k==='Tab'&&mode==='town'&&!e.shiftKey&&!e.repeat){e.preventDefault();act('list',true);return}
 const sel=[...game.querySelectorAll('.pick')]
 if(sel.length&&k.startsWith('Arrow')){
  e.preventDefault()
  const i=mode==='town'?site:choice
  sel[(i+(['ArrowLeft','ArrowUp'].includes(k)?-1:1)+sel.length)%sel.length].focus()
 }else if(k==='Enter'&&!document.activeElement.matches('button')&&sel.length){e.preventDefault();act(sel[mode==='town'?site:choice].dataset.go,true)}
})
draw()

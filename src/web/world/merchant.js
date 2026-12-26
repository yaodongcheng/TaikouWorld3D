// The map owns this session's order. Walking to the clerk and buying on the
// map share the same rows, confirmation, payment and receipt.
function installVisitReview(api){
 const {desk,travel,reset,releaseKeys}=api
 let story
 const menu=$('commands'),entry=$('enter'),note=$('summaryText'),inside=$('interior'),town=desk.roster[205]
 const heading=document.createElement('header'),rows=document.createElement('div'),ledger=document.createElement('div')
 heading.id='shopHeading';rows.id='visitRows';ledger.id='shopLedger'
 note.before(heading);note.after(rows,ledger)
 const arrived=()=>desk.selected?.id===town.id&&travel.arrived===town.id
 const frame=()=>inside.querySelector('iframe')
 const atCounter=()=>document.body.classList.contains('atCounter')
 const options=[
   {id:'tradeCarry',icon:'bag',name:'请河仓送来四匹',amount:'自付十二文',price:12,
    say:'河仓还有四匹。日落前就能送来，脚钱另算，得劳您垫十二文。',agree:'垫付脚钱，取布',outcome:'河仓送来了四匹。修堤人也取到了自己的布。'},
   {id:'tradeOrder',icon:'flag',name:'出示城里的手令',amount:'今日取布',price:0,
    say:'见了手令，我自然先交给您。只是那四匹布一拿走，河边的工匠得再跑一趟了。',agree:'凭手令取走十二匹',outcome:'弥七解开了红绳。修堤人只得另寻货源。'},
   {id:'tradeWait',icon:'inn',name:'等明早的驮队',amount:'明晨取布',price:0,
    say:'明早鸣海的驮队就到。布钱照旧，只是赶在午前进城，路上可耽误不得。',agree:'约好明早来取',outcome:'次日清晨，鸣海的驮队到了。十二匹布已装好。'}
 ]
 let receipt=null,stage='town',previous='enter',chosen=null
 function line(node,tag,value){
   const el=document.createElement(tag);el.textContent=value;node.append(el);return el
 }
 function title(name,detail,text){
   heading.replaceChildren()
   line(heading,'strong',name);line(heading,'small',detail)
   note.textContent=text
   rows.replaceChildren();ledger.replaceChildren();menu.scrollTop=0
 }
 function row(key,icon,text,fn,hint='',issue=false){
   const b=document.createElement('button')
   b.id=key;b.type='button';b.style.setProperty('--symbol','var(--sho-'+icon+')')
   line(b,'span',text)
   if(hint)line(b,'small',hint)
   b.classList.toggle('issue',issue)
   b.onclick=fn;rows.append(b)
 }
 function focus(id){
   const el=$(id)
   if(!el||!el.getClientRects().length)return
   menu.classList.add('byKey')
   el.focus({preventScroll:true})
   el.scrollIntoView({block:'nearest'})
 }
 function walk(door=''){
   if(!arrived()||frame())return
   previous=door?door+'Door':'enter'
   releaseKeys();travel.stopClock()
   const q=new URLSearchParams({door})
   if(!receipt)q.set('order','cloth')
   if(story)story.beforeWalk(q)
   desk.enter(story?.streetPage?story.streetPage+q:(story?'./journey-street.html?':'./kiyosu-demo-street.html?')+q)
 }
 function village(site){
   const local=arrived()
   stage='town'
   menu.classList.remove('dealing');menu.classList.toggle('inTown',local)
   menu.classList.toggle('arrived',travel.arrived===site.id)
   title(site.name,local?(receipt===options[2]?'尾张　次日清晨':'尾张　永禄三年'):site.province,note.textContent)
   if(story?.village(site,local))return
   if(!local)return
   note.textContent=receipt?'白布已备齐。过了北桥，沿坡道便能回清洲城。':'柳井旁挂靛帘的那家就是布店。城里要的十二匹白布，得在明日午前送到。'
   if(story?.streetPage)note.textContent=receipt?'白布已经备齐。可沿街北行出町，或直接回城复命。':'布店在街东，靛帘上写着「呉服」。对面往南是旅宿。'
   entry.textContent='在町内走走'
   row('clothDoor','sub',story?.copy?.[22].store??'前往布店',()=>walk('cloth'),'',!receipt)
   row('innDoor','inn',story?.copy?.[22].inn??'前往旅宿',()=>walk('inn'))
   row('tradeMenu','trade',receipt?'查看收条':story?.copy?.[23].buy??'交易',()=>trade())
   story?.townActions()
   line(ledger,'span',receipt?'白布　十二匹':'差事　采买白布')
   line(ledger,'span','私财　'+(receipt?.price?'六':'十八')+'文')
   story?.ledger()
 }
 function closeShop(){
   const near=atCounter()
   document.body.classList.remove('atCounter')
   desk.show(town)
   if(near){
     const f=frame()
     if(f){f.inert=false;f.contentWindow.postMessage({kind:'cloth:back',paid:!!receipt},'*');f.contentWindow.focus()}
   }else focus('tradeMenu')
 }
 function trade(backTo){
   menu.classList.add('dealing')
   if(receipt){
     stage='paid'
     title('白布十二匹','弥七　收条',story?.copy?receipt.name:receipt.outcome)
     line(ledger,'span','公款用去　一百二十文')
     line(ledger,'span','私财余　'+(story?story.money():(receipt.price?'六':'十八')+'文'))
     row('tradeBack','leave',atCounter()?'收好布，告辞':'收好布，返回町内',closeShop)
     focus('tradeBack');return
   }
   stage='offer'
   if(story?.copy){
     const labels=story.copy[23]
     title(labels.buy,story.copy[22].store,labels.name+'　白布　　'+labels.stock+'　'+(story.morning()?'十二匹':'八匹'))
   }else title('布店','掌柜　弥七',story?.morning?.()?'“鸣海的驮队到了，十二匹布都替您备好了。”':'“现货只有八匹。系着红绳的另四匹，已经许给修堤的人了。”')
   line(ledger,'span','公款　一百二十文');line(ledger,'span','私财　'+(story?story.money():'十八文'))
   for(const o of options){
     if(story?.morning?.()&&o!==options[2])continue
     const reason=story?.canBuy(o)
     if(reason){line(rows,'div',o.name+'　·　'+reason).className='unavailable';continue}
     if(story?.morning?.())row(o.id,o.icon,'领取驮队送来的布',()=>confirmOrder(o),'十二匹')
     else row(o.id,o.icon,o.name,()=>confirmOrder(o),o.amount)
   }
   row('tradeBack','leave',atCounter()?'暂且告辞':'返回町内',closeShop)
   focus(backTo||rows.querySelector('button').id)
 }
 function confirmOrder(o){
   stage='confirm';chosen=o
   if(story?.copy)title(story.copy[23].buy,story.copy[22].store,story.morning()?'白布　十二匹':o.name+'　'+o.amount)
   else title('布店','掌柜　弥七',story?.morning?.()?'“城里的一百二十文交给我就好。”':'“'+o.say+'”')
   line(ledger,'span','布钱　一百二十文');line(ledger,'span',o.price?(story?'脚钱　'+o.price+' 文':'私财　十八文 → 六文'):'私财不变')
   row('tradeConfirm','trade',story?.morning?.()?'付钱取布':o.agree,()=>{
     if(receipt||stage!=='confirm')return
     receipt=o;story?.buy(o);trade()
   })
   row('reconsider','leave',story?.copy?.[5].back??'再想想',()=>trade(o.id))
   focus('tradeConfirm')
 }
 entry.onclick=()=>walk()
 menu.addEventListener('pointermove',()=>menu.classList.remove('byKey'))
 desk.onSelection=village
 desk.onArrival=site=>{reset(9,site);if(arrived())focus('enter')
   else if(story?.streetPage)focus(rows.querySelector('button')?.id||'returnMap')
   story?.arrive(site)}
 $('leave').addEventListener('click',()=>{if(arrived())focus(previous)})
 window.addEventListener('message',e=>{
   const f=frame()
   if(!f||e.source!==f.contentWindow||!arrived()||e.data!=='cloth:ask'||atCounter())return
   if(story&&!story.accepted()){
     f.contentWindow.postMessage({kind:'cloth:back',paid:false},'*')
     f.contentWindow.postMessage({type:'unclaimed'},'*');return
   }
   f.inert=true
   document.body.classList.add('atCounter');trade()
 })
 window.addEventListener('keydown',e=>{
   if(document.querySelector('.folio[open],.training'))return
   if(!document.body.classList.contains('observing')||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
   if(!inside.hidden&&!atCounter())return
   if(e.key==='Escape'&&stage!=='town'){
     e.preventDefault();e.stopImmediatePropagation()
     if(!e.repeat)stage==='confirm'?trade(chosen.id):closeShop()
     return
   }
   if(atCounter()&&!['ArrowDown','ArrowUp','Enter','Tab',' '].includes(e.key)){
     e.stopImmediatePropagation();return
   }
   if(!['ArrowDown','ArrowUp','Enter'].includes(e.key)||document.body.classList.contains('folded'))return
   menu.classList.add('byKey')
   const list=[entry,...rows.children,$('depart'),$('estate').querySelector('summary'),$('rotateSite'),$('planSite'),$('returnMap')].filter(b=>b.matches('button,summary')&&!b.disabled&&b.getClientRects().length)
   if(!list.length)return
   const i=list.indexOf(document.activeElement)
   if(e.key==='Enter'&&i<0&&e.target!==document.body)return
   e.stopImmediatePropagation();e.preventDefault()
   if(e.key==='Enter'){if(!e.repeat)list[Math.max(i,0)].click();return}
   const b=list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length]
   b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})
 },true)
 if(typeof createAdventure==='function'){
   story=createAdventure({...api,walk,row,title,heading,note,ledger,focus,options,trade,atCounter,frame,
     active:()=>stage!=='town',setReceipt:key=>{receipt=options.find(o=>o.id===key)||null}})
   story.boot()
 }else travel.go(null,town)
}

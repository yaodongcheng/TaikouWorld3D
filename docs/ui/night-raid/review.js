const live=typeof raidBridge!=='undefined'?raidBridge:null
const main=live?.main??document.querySelector('main')
const tabs=['装备','整备','背包','系统']
const [start,preferred]=live?[live.sky?"sky":"battle"]:location.hash.slice(1).split('-')
guide=start==='keys'||start==='skykeys'
let tab=Math.max(0,['equip','prep','bag','system'].indexOf(start))
let field=['','battle','sky'].includes(start),sky=start==='sky'||start==='skykeys',row=0,col=0,prep=0,cat=0,bag=0,setting=0
let modal=null, pad=preferred?preferred==="pad":false, message='',timeout
if(guide){tab=3;setting=1}
if(field)held[0]=1 // 直接战斗入口展示左印右刀。
const wrap=(i,n)=>(i+n)%n
const join=(arr,fn)=>arr.map(fn).join('')
const go=a=>a?' data-act="'+a+'"':''
const focus=b=>b?' focus':''
const key=s=>'<kbd class="'+(['×','○','△','□'].includes(s)?'face':'')+'">'+s+'</kbd>'
const title=(s,n='')=>'<h2>'+s+'<small>'+n+'</small></h2>'
const line=(s,n)=>'<p class="line">'+s+'<span>'+n+'</span></p>'
const hint=s=>'<p class="hint">'+s+'</p>'
const posLabel=(h,i)=>label(h,i)+(held[h]===i?'　'+handState(h):'')
function icon(id){
  if(id==null||id<0)return '<i class="art empty"></i>'
  if(fieldIcons.has(id))return '<i role="img" aria-label="'+name(id)+'" class="art" style="background:url(&quot;'+fieldIcons.get(id)+'&quot;) center / contain no-repeat"></i>'
  if(id===pairedSwords)return '<i class="dual" role="img" aria-label="双刀">'+icon(5)+icon(5)+'</i>'
  if(id===34)return '<i class="dual">'+icon(5)+icon(4)+'</i>'
  const n=({32:4,33:14})[id]??id, j=n>=16?n-16:n%8
  return '<i role="img" aria-label="'+name(id)+'" class="art '+(n>=16?'relic':n>=8?'extra':'')+'" style="--x:'+j%4+';--y:'+Math.floor(j/4)+'"></i>'
}
const controls={guide:['Options','F1'],cancel:['×','F'],ok:['×','Enter'],back:['○','Esc'],alt:['△','F'],prev:['L1','Q'],next:['R1','E'],menu:['Options','Esc'],up:['↑','↑'],down:['↓','↓'],left:['←','←'],right:['→','→'],view:['长按触摸板','Tab']}
const keyFor=a=>key(live&&pad?live.button(controls[a][0]):controls[a][pad?0:1])
const help=(a,t)=>'<span'+go(a)+'>'+keyFor(a)+t+'</span>'
const directions=(a,b,t)=>'<span><i'+go(a)+'>'+keyFor(a)+'</i><i'+go(b)+'>'+keyFor(b)+'</i>'+t+'</span>'
function footer(){
  const ud=directions('up','down','选择'),lr=directions('left','right','手位')
  let out=''
  if(modal){
    const c=modal.options[modal.at]
    out=(modal.kind==='move'||modal.kind==='target'?lr:'')+ud+(c.disabled?'':help('ok',c.action))+help('back','取消')
  }else{
    if(tab===0)out=ud+(row<2?lr:'')+help('ok',row<2?'更换持物':'试穿')+(row<2&&occupied(rack[row]).length?help('alt','调序'):'')
    if(tab===1)out=ud+help('ok',prep<4?'编排忍术':'编排道具')
    if(tab===2)out=directions('left','right','分类')+ud+help('ok',bagVerb())
    if(tab===3)out=ud+help('ok',setting?'查看两套按键':'切换视角')
    out+=help('back','返回战斗')
  }
  return '<footer>'+out+'</footer>'
}
function header(){
  return '<header><i'+go(modal?'':'prev')+'>'+keyFor('prev')+'</i>'+join(tabs,(n,i)=>'<span class="'+(tab===i?'active':'')+'"'+go(modal||tab===i?'':'tab'+i)+'>'+n+'</span>')+'<i'+go(modal?'':'next')+'>'+keyFor('next')+'</i></header>'
}
function vitals(){
  return '<div class="vitals"><section><span>生命</span><b><i></i></b><em>125 / 150</em></section><section><span>气力</span><b><i></i></b><em>60 / 100</em></section></div>'
}
function figure(){
  const model=worn.slice(), trial=modal?.kind==='wear'
  let caption='装束示意', inspect=null
  if(trial){
    const n=modal.options[modal.at].id,z=modal.z
    if(n!==model[z]){
      caption=n<0?'卸下　'+name(worn[z]):'试穿　'+name(n)
      if(z>1||n<0)inspect=n<0?worn[z]:n
      model[z]=n
    }
  }
  const body=inspect!==null?'<div class="inspect">'+icon(inspect)+'</div>':'<div class="figure '+(model[0]===17?'helm ':'')+(model[1]===21?'red':'')+'"></div>'
  return '<section class="studio"><div class="sun"></div>'+body+'<p>'+caption+'</p></section>'
}
function handsPanel(){
  return join(rack,(list,h)=>'<div class="hand"><label>'+hands[h]+'</label>'+join(list,(id,i)=>{
    if(handLocked(h))return '<div class="slot pairLocked" aria-disabled="true"><em>'+numerals[i]+'</em>'+icon(id)+'<span>已禁用</span></div>'
    const here=h===row&&i===col
    return '<div class="slot'+focus(here)+(held[h]===i?' held'+(grip===1-h?' stored':grip===h?' double':''):'')+'"'+go(modal?'':'slot'+h+i)+'><em>'+numerals[i]+'</em>'+icon(id)+'<span>'+name(id)+'</span></div>'
  })+'</div>')
}
function equipment(){
  const body=join(worn,(v,i)=>'<div class="armorrow'+focus(row===i+2)+'"'+go(modal?'':'zone'+i)+'>'+icon(v)+zones[i]+'<small>'+name(v)+'</small></div>')
  let detail=''
  if(modal)detail=picker()
  else if(row<2){
    let id=rack[row][col], seq=occupied(rack[row]).map(i=>name(rack[row][i]))
    if(seq.length<2)seq.push('空手')
    const p=power()
    detail=title(label(row,col),held[row]===col?handState(row):id<0?'未装配':'备选')+
      '<div class="object">'+icon(id)+'</div><h3>'+name(id)+'</h3>'+
      hint(desc[id]||'装入此格后，即可在战斗中切到这件持物。')+
      title('切换顺序',pad?(row?'十字键　→':'十字键　←'):(row?'Shift + 上滚':'Shift + 下滚'))+
      '<p class="order">'+seq.join('　›　')+(seq.length>1?'　↺':'')+'</p>'+
      line('当前'+p.type,p.id<0?'无':name(p.id))+line('能力来源',p.via)
  }else{
    const z=row-2, id=worn[z]
    detail=title(zones[z],id<0?'空位':'已穿戴')+'<div class="object">'+icon(id)+'</div><h3>'+name(id)+'</h3>'+stats(id,z)
  }
  return '<section class="rack">'+title('手持装备','Ⅰ　›　Ⅱ　›　Ⅲ')+handsPanel()+title('防具','全身防护　'+total(worn,protection))+body+'</section>'+figure()+'<aside>'+detail+'</aside>'
}
const total=(list,arr)=>+list.reduce((r,id)=>r+(arr[id-16]||0),0).toFixed(1)
function stats(id,z){
  const projected=worn.slice()
  projected[z]=id
  function compare(arr,label){
    const prior=total(worn,arr),after=total(projected,arr)
    return line(label,prior+(prior===after?'':'　→　<b class="'+((after>prior)===(arr===protection)?'gain':'loss')+'">'+after+'</b>'))
  }
  return line('部位防护',protection[id-16]||0)+line('部位重量',weight[id-16]||0)+compare(protection,'全身防护')+compare(weight,'防具总重')
}
function prepScreen(){
  const id=prep<4?kit[prep]:quick[prep-4]
  const group=(arr,offset)=>join(arr,(v,i)=>'<div class="entry'+focus(i+offset===prep)+'"'+go(modal?'':'prep'+(i+offset))+'><em>'+numerals[i]+'</em>'+icon(v)+name(v)+'<small>'+(offset?(quantity[v]?'× '+quantity[v]:''):'气力　'+cost[v])+'</small></div>')
  return '<section class="rack prep">'+title('忍术',[inHand(0),inHand(1)].includes(26)?'忍印持用中':'需手持忍印')+group(kit,0)+title('快捷道具',pad?'十字键　↓':'下滚')+group(quick,4)+vitals()+'</section>'+figure()+'<aside>'+(modal?picker():title(prep<4?'忍术编排':'道具编排',numerals[prep%4])+'<div class="object">'+icon(id)+'</div><h3>'+name(id)+'</h3>'+hint(desc[id]||'可装入一种道具。')+(prep<4?line('气力消耗',cost[id])+line('施展条件','手持忍印')+hint('收起忍印后保留编排。再次持用时，回到上次选择的忍术。'):line('持有',quantity[id]||0)+hint('在战斗中切换道具。确认装配不会消耗物品。')))+'</aside>'
}
const bagItem=()=>groups[cat][bag]
const bagVerb=()=>zone(bagItem())>=0?'查看防具':items.includes(bagItem())?'选择快捷位':locate(bagItem())?'管理手位':'选择手位'
function backpack(){
  const id=bagItem(), list=groups[cat], offset=Math.max(0,Math.min(bag-4,list.length-8))
  const types=join(categories,(t,i)=>'<div class="category'+focus(i===cat)+'"'+go(modal?'':'cat'+i)+'>'+t+'<em>'+groups[i].length+'</em></div>')
  const rows=join(list.slice(offset,offset+8),(v,i)=>'<div class="bagrow'+focus(bag===offset+i)+'"'+go(modal?'':'bag'+(offset+i))+'>'+icon(v)+name(v)+'<em>× '+(quantity[v]??1)+'</em><small>'+locationOf(v)+'</small></div>')
  return '<section class="categories">'+title('背包')+types+'</section><section class="baglist">'+title(categories[cat]+'物品',(bag+1)+' / '+list.length)+rows+'</section><aside>'+(modal?picker():title(zone(id)>=0?zones[zone(id)]:categories[groups.findIndex((a,i)=>i&&a.includes(id))],locationOf(id)||'未装配')+'<div class="object">'+icon(id)+'</div><h3>'+name(id)+'</h3>'+(zone(id)>=0?stats(id,zone(id)):hint(desc[id])+line(items.includes(id)?'持有数量':'适用手位',items.includes(id)?quantity[id]:allowed(0,id)?'左手 · 右手':'右手')))+'</aside>'
}
function system(){
  const rows=join(['战斗视角','按键一览'],(s,i)=>'<div class="entry'+focus(setting===i)+'"'+go('setting'+i)+'>'+s+'<small>'+(i?'›':sky?'斜俯视':'第三人称')+'</small></div>')
  const info=setting?title('按键一览',sky?'斜俯视':'第三人称')+line('键鼠','F1')+line('手柄','系统 · 按键一览')+hint('查看此视角的两套操作。按键提示会跟随正在使用的设备切换。'):title('战斗视角')+hint('切换后返回战斗即可查看。两种视角共用持物与忍术编排。')
  const save=live?.save
  const note=save?title('本地存档')+line('道馆装备',save.status)+hint(save.status==='仅本页有效'?
    '浏览器未允许保存。再战时可保留设置，刷新或关闭页面后可能丢失。':
    '自动保存武器、段位、防具和编排。切磋重开时恢复体力与补给，研习试装不影响存档。'):''
  return '<section class="rack">'+title('系统')+rows+note+'</section>'+figure()+'<aside>'+info+'<div class="scene '+(sky?'sky':'')+'"></div></aside>'
}
function picker(){
  const m=modal,c=m.options[m.at]
  const off=m.weaponList?Math.max(0,m.at-6):Math.max(0,Math.min(m.at-3,m.options.length-7))
  const rows=join(m.options.slice(off,off+7),(o,i)=>'<div class="choice'+focus(i+off===m.at)+(o.disabled?' muted':'')+'"'+go('pick'+(off+i))+'>'+icon(o.id)+(o.text||name(o.id))+'<small>'+o.note+'</small></div>')
  return title(m.title,m.options.length>7?(m.at+1)+' / '+m.options.length:m.subtitle||'')+rows+(m.kind==='wear'?stats(c.id,m.z):hint(c.explain||desc[c.id]||'卸下后仍保留在背包中。'))
}
function openHand(h,i){
  if(handLocked(h))return flash(gripNotice())
  const old=rack[h][i], list=[...weapons,...relics,-1].filter(v=>allowed(h,v))
  const options=list.map(id=>{
    const src=locate(id), same=id===old, conflict=src&&src[0]!==h
    const action=id<0?'卸下':src?'交换手位':'装配'
    return {id,text:id<0?'卸下':'',disabled:same||conflict,action,
      note:same?'当前格':conflict?label(...src)+'占用':src?'与 '+label(...src)+' 交换':'',
      explain:conflict?'这件物品只有一件。请先从'+label(...src)+'卸下。':null,
      apply:()=>equip(h,i,id)}
  })
  const weaponList=h===1&&fieldGear.length>0
  // Opening an empty or utility slot should also expose the seven weapons.
  let at=list.indexOf(old)
  if(weaponList&&at>=7)at=list.findIndex(id=>!locate(id))
  modal={kind:'hand',title:'更换持物',subtitle:label(h,i),options,at,weaponList}
}
function openOrder(){
  if(handLocked(row))return flash(gripNotice())
  const h=row,i=col
  const options=rack[h].map((id,j)=>({id,action:'确认调序',disabled:i===j||id<0&&rack[h][i]<0,
    note:i===j?'原位置':label(h,j),explain:'与'+label(h,i)+'互换位置。持用的物品保持不变。',
    apply:()=>{if(id<0)equip(h,j,rack[h][i]);else equip(h,i,id);col=j}}))
  modal={kind:'move',title:'交换位置',subtitle:label(h,i),options,at:i}

}
function openArmor(z,id){
  row=z+2
  const options=[...armor[z],-1].map(v=>({id:v,text:v<0?'卸下':'',action:v<0?'确认卸下':'确认穿戴',
    disabled:v===worn[z],note:v===worn[z]?'当前':v<0?'':'可穿戴',apply:()=>{worn[z]=v}}))
  modal={kind:'wear',title:'更换'+zones[z],z,options,at:id===undefined?options.findIndex(o=>!o.disabled):options.findIndex(o=>o.id===id)}
}
function openPrep(){
  const spell=prep<4,list=spell?spells:[...items,-1],arr=spell?kit:quick,i=prep%4
  const options=list.map(id=>{
    const j=id<0?-1:arr.indexOf(id)
    return {id,text:id<0?'卸下':'',disabled:id===arr[i],note:id===arr[i]?'当前格':j>=0?'交换 '+numerals[j]:spell?'气力 '+cost[id]:'',
      action:id<0?'卸下':j>=0?'交换':'替换',apply:()=>swapOrReplace(arr,i,id)}
  })
  modal={kind:'prep',title:spell?'编排忍术':'快捷道具',options,at:list.indexOf(arr[i])}
}
function openBag(){
  const id=bagItem(),src=locate(id),z=zone(id)
  if(z>=0){tab=0;openArmor(z,id);modal.origin=true;return}
  if(src&&handLocked(src[0]))return flash(gripNotice())
  if(src){tab=0;[row,col]=src;openHand(row,col);modal.origin=true;return}
  const isItem=items.includes(id)
  const options=isItem?quick.map((v,i)=>({id:v,action:'装配',note:'快捷 '+numerals[i],disabled:v===id,
    explain:'将'+name(id)+'装入快捷位 '+numerals[i]+'。',apply:()=>swapOrReplace(quick,i,id)})):
    rack.flatMap((l,h)=>!allowed(h,id)?[]:l.map((v,i)=>({id:v,action:'确认装配',note:posLabel(h,i),
      explain:'将'+name(id)+'装入'+label(h,i)+(v<0?'。':'，替换'+name(v)+'。'),apply:()=>equip(h,i,id)})))
  modal={kind:'target',title:name(id),subtitle:isItem?'选择快捷位':'选择手位',options,at:Math.max(0,options.findIndex(o=>o.id===-1))}
}
function flash(s){
  message=s;clearTimeout(timeout)
  timeout=setTimeout(()=>{message='';main.querySelector('.flash')?.remove()},1700)
}
let cueUntil=0
function cue(ms=3000){cueUntil=performance.now()+ms}
function hud(){
  const p=power(), q=quick[itemIndex]??-1
  const ninja=p.type==='忍术', active=focused()
  const slot=(id,style='',extra='')=>'<div class="tile '+style+'">'+icon(id)+extra+'</div>'
  function hand(h){
    if(handLocked(h))return slot(-1,'pairLocked','<small>禁用</small>')
    const dots='<div class="dots">'+join(rack[h],(v,i)=>'<i class="'+(held[h]===i?'live':v<0?'vacant':'')+'"></i>')+'</div>'
    const style=grip===1-h?'sheathed':grip===h?'both':focusHand===h?'litSeal':''
    return slot(selectedHand(h),style,dots)
  }
  const abilitySlot=(id,selected,shortcut='')=>{
    const source=selected&&p.hand>=0?'<small class="source">'+(p.hand?'右':'左')+'</small>':''
    return slot(id,'abilityIcon'+(selected?' chosen':'')+(active&&selected?' litSeal':''),
      shortcut+source+(id>=0?'<i class="remaining" data-cool="'+id+'"></i>':''))
  }
  const selected=abilitySlot(p.id,true)
  const aid=(id,chosen)=>slot(id,chosen?'chosen':'',id<0?'':'<b>'+quantity[id]+'</b>')
  let bar
  if(!sky)bar='<section class="cross">'+selected+hand(0)+hand(1)+aid(q,false)+'<div class="crest">'+icon(7)+'</div></section>'
  else{
    const arts=ninja?join(kit,(id,i)=>abilitySlot(id,i===spellIndex,pad?'':key(i+1))):selected
    bar='<section class="belt">'+hand(0)+hand(1)+'<section>'+arts+'</section>'+join(quick,(id,i)=>aid(id,i===itemIndex))+'</section>'
  }
  const state=guarding?'格挡':sprinting?'冲刺':active?'忍术':requiresBoth()?name(selectedHand(1)):grip>=0?'双手持用':''
  const label=(state?'<em>'+state+'</em>':'')+(p.id<0?'空手':name(p.id))
  const casting=pad?'L2':'左键'
  const exit=focusHand===1?(pad?'×':'F'):(pad?'L1':'右键')
  const hint=active?key(casting)+'施放　'+key(exit)+'退出':
    inHand(0)===26?key(pad?'L1':'右键')+(ninja?'预瞄':'忍术')+'　'+key(pad?'L2':'Shift + 右键')+(ninja?'施放':p.type):
    inHand(1)===26?key(pad?'×':'F')+'预瞄　'+key(pad?'L2':'Shift + 右键')+'施放':
    key(pad?'L1':'右键')+(canGuard()?'格挡':'左手')+'　'+key(pad?'□':'R')+'道具'
  const helper=requiresBoth()?gripNotice():pad?'△ + L1　左手　　△ + R1　右手':'E + 右键　左手　　E + 左键　右手'
  const delay=cueUntil-performance.now()
  const prompts=delay>0?'<div class="fieldnav cue" style="--delay:'+delay+'ms">'+
    (pad?'':help('guide','按键'))+help('view',sky?'第三人称':'斜俯视')+help('menu','菜单')+'</div>':''
  const tips=delay>0?'<div class="fieldTips cue" style="--delay:'+delay+'ms">'+hint+'</div>':''
  return vitals()+bar+(live?'':marker())+'<div class="ability">'+label+'</div>'+tips+prompts+'<div class="gripHelp">'+(requiresBoth()?'':'共持兵器　')+helper+'</div>'
}
function render(){
  if(!live)syncCooldownPause(!field||guide)
  main.dataset.input=pad?'pad':'keyboard'
  if(guide){main.className='menu mapPage';main.innerHTML=live?live.guide():guidePanel();return}
  main.className=field?'field'+(sky?' sky':'')+(focused()?' casting':''):'menu t'+tab+(modal?' modal':'')
  main.innerHTML=(field?hud():header()+[equipment,prepScreen,backpack,system][tab]()+footer())+(message?'<div class="flash" role="status">'+message+'</div>':'')
  if(live)live.draw()
  else if(field)paintCooldowns()
}

// 示意冷却按术的 ID 计时，换手、换槽和换镜都不重置。
const cooldowns=new Map()
const seconds=[2.4,3,7,6,7,3.3,3.8,4,3,6]
let cooldownTimer, pausedSince=null
function syncCooldownPause(paused){
  if(paused){
    clearTimeout(cooldownTimer)
    pausedSince??=performance.now()
  }else if(pausedSince!==null){
    const elapsed=performance.now()-pausedSince
    for(const timer of cooldowns.values())timer.end+=elapsed
    pausedSince=null
  }
}
function paintCooldowns(){
  clearTimeout(cooldownTimer)
  let running=false
  for(const el of main.querySelectorAll('[data-cool]')){
    const {end,duration}=cooldowns.get(+el.dataset.cool)||{}
    const left=end-performance.now()
    el.hidden=!(left>0)
    if(el.hidden)continue
    running=true
    el.style.setProperty('--left',left/duration*360+'deg')
    el.textContent=(left/1000).toFixed(1)
  }
  if(running)cooldownTimer=setTimeout(paintCooldowns,80)
}
function executePower(){
  const p=power()
  if(p.id<0)return flash('无可用能力')
  if(p.type==='战技')return flash('战技　'+name(p.id))
  const now=performance.now()
  if(cooldowns.get(p.id)?.end>now)return flash(name(p.id)+'　冷却中')
  const duration=(seconds[spells.indexOf(p.id)]??3)*1000
  cooldowns.set(p.id,{end:now+duration,duration})
  flash('施放　'+name(p.id))
}
function changeFocus(h){
  if(!toggleSeal(h))return
  cue()
  if(!focused())stopFocus()
  else{
    sprinting=false
    stickPoint=null
    if(pad)stickReady=false
  }
}
function battleAction(a){
  if(a==='menu'||a==='back'){
    clearActions();field=false
    if(handLocked(row))row=1
    if(tab===0&&row<2)col=Math.max(0,held[row])
    return
  }
  if(a==='view'){toggleView();cue();return}
  if(a==='recall'){cue();return}
  if(a==='roll'){stopFocus();guarding=sprinting=false;flash('翻滚');return}
  if(guarding&&!['lock','switch','previous','up','down','upFirst','downFirst','move','north','south','west','east'].includes(a))return
  if(a==='left'||a==='right'){
    const h=Number(a==='right')
    if(handLocked(h))return flash(gripNotice())
    stopFocus();cycle(h);cue()
    const id=inHand(h)
    return flash(hands[h]+'　'+(id<0?'空手':name(id)))
  }
  if(a==='gripLeft'||a==='gripRight'){
    const h=Number(a==='gripRight')
    if(requiresBoth())return flash(gripNotice())
    if(!toggleGrip(h))return flash('此手无可共持兵器')
    stopFocus();cue()
    return flash(grip<0?'恢复分持':'双手持'+name(inHand(h))+'　可格挡')
  }
  if(a==='offhand'){
    if(focused()){stopFocus();cue();return}
    if(inHand(0)===26)return changeFocus(0)
    sprinting=false
    if(canGuard()){guarding=true;return}
    const id=inHand(0)
    return flash(weapons.includes(id)?'左手　'+name(id)+'攻击':'无副手攻击')
  }
  if(a==='cancel'){
    if(focused()){stopFocus();cue()}
    else if(inHand(1)===26)changeFocus(1)
    return
  }
  if(a==='up'||a==='upFirst'||a.startsWith('num')){
    if(power().type!=='忍术')return flash(inHand(0)===26?'点'+(pad?' L1 ':'右键')+'切换忍术':'需手持忍印')
    spellIndex=a==='up'?wrap(spellIndex+1,kit.length):a==='upFirst'?0:Number(a.slice(-1))-1
    return
  }
  if(a==='ability'||a==='light'&&focused()&&!pad){
    if(focused()&&!pad&&a==='ability')return flash('左键施放')
    sprinting=false
    return executePower()
  }
  if(focused()&&!['move','north','south','west','east'].includes(a))return
  if(a==='down'||a==='downFirst'){
    const order=occupied(quick)
    itemIndex=a==='downFirst'?order[0]??-1:next(order,itemIndex)
    return flash(itemIndex<0?'未装配道具':name(quick[itemIndex]))
  }
  if(a==='use'){
    sprinting=false
    return flash(itemIndex<0?'未装配道具':'使用　'+name(quick[itemIndex]))
  }
  if(a==='lock'){locked=locked<0?nearest(previewPoint()):-1;return}
  if(a==='switch'||a==='previous')return switchEnemy(a==='previous'?-1:1)
  if(a==='sprint'){sprinting=!sprinting;return}
  if(a==='heavy'||a==='light'){
    let verb=a==='light'?'轻击':'重击'
    if(a==='light'&&sky&&!pad){
      const pt=previewPoint(),[x,y]=enemies()[nearest(pt)]
      const moving=[...heldKeys].some(code=>/^Key[WASD]$/.test(code))
      if(Math.hypot(x-pt[0],y-pt[1])>=69)return flash(moving?'键盘移动':'点地移动')
      if(!moving)verb='追击'
    }
    sprinting=false
    return flash(weapons.includes(primary())?name(primary())+'　'+verb:'无主手兵器')
  }
  const move={north:'向前',south:'向后',west:'向左',east:'向右',move:'移动'}
  if(move[a])flash(move[a])
}
function act(a){
  message=''
  if(guide){modeAction(a);if(field)cue();return render()}
  if(field){
    if(a==='guide'){clearActions();guide=true;guideOrigin=true}
    else battleAction(a)
    return render()
  }
  const d=a==='up'||a==='left'?-1:1, horizontal=['left','right'].includes(a), vertical=['up','down'].includes(a)
  if(modal){
    const m=modal
    if(a.startsWith('pick')){
      const i=+a.slice(4)
      if(m.at!==i){m.at=i;return render()}
      a='ok'
    }
    if(a==='back'||a==='menu'||a==='ok'){
      const choice=m.options[m.at]
      if(a==='ok'){
        if(choice.disabled)return render()
        choice.apply()
        flash(m.kind==='move'?'切换顺序已更新':m.kind==='target'?'已装配　'+name(bagItem()):choice.id<0?'已卸下':'已装配　'+name(choice.id))
      }
      if(m.origin)tab=2
      modal=null
    }else if(vertical||horizontal&&['move','target'].includes(m.kind))m.at=wrap(m.at+d,m.options.length)
    return render()
  }
  if(a==='back'||a==='menu'){field=true;cue();return render()}
  if(a.startsWith('tab'))tab=+a.slice(3)
  else if(['prev','next'].includes(a))tab=wrap(tab+(a==='prev'?-1:1),4)
  else if(tab===0){
    if(a.startsWith('slot')){
      const h=+a[4],i=+a[5]
      if(row===h&&col===i)openHand(h,i)
      row=h;col=i
    }else if(a.startsWith('zone')){const z=+a[4];if(row===z+2)openArmor(z);row=z+2}
    else if(vertical){
      row=wrap(row+d,7)
      if(handLocked(row))row=wrap(row+d,7)
    }
    else if(horizontal&&row<2)col=wrap(col+d,3)
    else if(a==='ok')row<2?openHand(row,col):openArmor(row-2)
    else if(a==='alt'&&row<2&&occupied(rack[row]).length)openOrder()
  }else if(tab===1){
    if(vertical)prep=wrap(prep+d,6)
    else if(a==='ok'||a==='prep'+prep)openPrep()
    else if(a.startsWith('prep'))prep=+a.slice(4)
  }else if(tab===2){
    if(horizontal||a.startsWith('cat')){cat=horizontal?wrap(cat+d,5):+a.slice(3);bag=0}
    else if(vertical)bag=wrap(bag+d,groups[cat].length)
    else if(a==='ok'||a==='bag'+bag)openBag()
    else if(a.startsWith('bag'))bag=+a.slice(3)
  }else if(tab===3){
    if(vertical)setting=1-setting
    else if(a.startsWith('setting')&&setting!==+a.slice(7))setting=+a.slice(7)
    else if(a==='ok'||a==='setting'+setting){
      if(setting){guide=true;guideOrigin=false}
      else toggleView()
    }
  }
  render()
}
function fit(){main.style.transform='translate(-50%,-50%) scale('+Math.min(innerWidth/1920,innerHeight/1080)+')'}
if(!live){window.addEventListener('resize',fit);fit();cue(6500);render();bindInputs()}

import {menuButton} from '@shared/character-control'
import {companies} from './formations.mjs'
import {createGamepadReader} from '@astra/engine/input'
import {world} from './world.mjs'
import {opening,minute,names,day,troops,gates} from './scenario.mjs'

const people=Object.fromEntries(troops.map(([id,name])=>[id,name]))
const title=id=>people[id]||names[id]||id||'无人'
const place=id=>names[id]||id||'驻留'
const faces=[...Object.keys(people)]
const reasons={manual:'手动',decision:'待决',dialogue:'对话'}
const stamp=t=>minute(t)+'∶'+String(t%60).padStart(2,'0')
const slot='taikou.owari.2'

function description(e){
  const d=e.detail,subject=people[e.actor]||(/^ima-/.test(e.actor)?'今川斥候':'主将')
  const dest=['原令','抵达','行军','改道','整队','玩家行军'].includes(e.kind)?place(e.target):title(e.target)
  if(e.kind.startsWith('机会'))return '拦截'+e.kind+' '+(d.reason||d.missing?.join('、')||'')
  if(e.kind==='接管')return e.actor?subject+' 接管':'交还推演'
  if(e.kind==='交锋')return '第'+d.round+'轮交锋'+(d.hit?'　伤 '+d.hit.length:'　本队伤 '+d.loss)
  if(e.kind==='增援'||e.kind==='接触')return subject+' 与 '+dest+(e.kind==='增援'?' 接战 · 增援到场':' 接触')
  if(e.kind==='停战')return '交锋结束'
  if(e.kind.startsWith('玩家'))return subject+' 下令'+e.kind.slice(2)+(e.target?' · '+dest:'')
  if(d.group)return e.kind+' · '+d.group.map(title).join('、')+' → '+d.to
  if(e.kind==='收到'&&d.type==='回执')return dest+' · '+d.answer+'　赴'+place(d.goal)
  if(e.kind==='收到')return subject+' 收到'+d.type+' · '+(d.answer||d.type==='警报'&&'斥候报'+title(d.claim)||dest)
  if(e.kind==='在途')return (d.type||'传令')+'在途 · '+subject+' → '+dest
  return subject+' '+e.kind+' '+(e.target?dest:'')+(d.goal?' · '+place(d.goal):'')
}
export function campaignDesk({drawCompany,standardCloth,routes,roster,hash,play,refresh,center,pen,standard}){
  const params=new URLSearchParams(location.search)
  const map=opening(routes,roster,hash)
  const mode=params.get('mode')==='career'?'career':'free'
  let debug=params.get('inspect')==='1'
  const control=debug&&params.get('auto')==='1'?null:params.get('as')==='ima'?'ima':'oda'
  let game=world(map,{mode,control})
  let scope=debug?'all':control,selected=control||'oda',follow=null,prior=null,pins=[]
  let stopped=debug,view,focusEvent=0,tab='军情',elapsed=0,logKey='',lastOrder=null
  let menu=(play&&!params.has('owari')||params.has('play'))&&!debug&&mode==='free'
  let started=!menu,late=true,unit='',goal='pass',into=''
  let theater,personal=false,passing=false
  if(menu)document.title='太阁世界 · 尾张一日'
  if(!debug&&mode==='free')game.pause('manual',true)
  const root=document.createElement('div')
  root.id='owari'
  document.body.append(root)
  root.innerHTML=`
    <div class="ink ow-title"><b>尾张一日</b><span>永禄三年　五月十九日</span><button data-do="menu">开卷</button></div>
    <div class="ink ow-head" hidden>
      <label>观察 <select id="ow-view"></select></label>
      <span id="ow-state"></span><button data-do="import">导入</button><button data-do="close">收起</button>
      <input id="ow-file" type="file" accept=".json" hidden>
    </div>
    <div class="paper ow-panel">
      <div class="ow-row"><b id="ow-name"></b><button data-do="follow">跟随</button></div>
      <div id="ow-info"></div><div id="ow-front" hidden></div><div id="ow-tabs" class="ow-row"></div>
      <div id="ow-detail"></div><div id="ow-log"></div>
    </div>
    <div class="ink ow-steps" hidden>
      <button data-do="step">下一事项</button><button data-do="report">下一报</button>
      <button data-do="contact">下一接触</button><button data-do="day">至日终</button>
    </div>
    <div class="paper ow-command">
      <div class="ow-row"><b id="ow-control"></b><select id="ow-role" aria-label="接管人物"></select>
      <button data-do="switch">接管</button></div>
      <div id="ow-task"></div><div id="ow-orders" class="ow-row"></div>
    </div>
    <div class="ink ow-clock"><b id="ow-time"></b><button data-do="next">推进</button><button data-do="pause"></button>
      <button data-do="speed"></button><button data-do="save">存档</button><button data-do="load">读档</button></div>
    <div class="ow-cover" hidden>
      <div class="paper ow-book">
        <div class="ow-date">永禄三年　五月十九日</div>
        <div class="ow-heading">太阁世界 <span>尾张<br>一日</span></div>
        <div id="ow-opening">
          <button data-do="story" class="ow-story">亲自出阵　·　织田信长</button>
          <div class="ow-row ow-choice"><button data-do="late">临阵接管</button><button data-do="early">自子时起</button></div>
          <div id="ow-situation"></div>
          <button class="ow-side" data-do="oda"><b>织田信长</b>　截击今川本阵<span>一百六十人</span></button>
          <button class="ow-side" data-do="ima"><b>今川义元</b>　率军西进东丘<span>二百一十人</span></button>
        </div>
        <div id="ow-ending" hidden></div>
        <div class="ow-row"><button data-do="loadBook">读取存档</button><button data-do="back">返回沙盘</button></div>
      </div>
    </div>
    <div id="ow-theater" hidden></div>
    <div class="ink ow-passage" hidden>东丘行军中</div>
    <div id="ow-note" role="status" class="paper" hidden></div>`
  const find=s=>root.querySelector(s),by=id=>find('#ow-'+id),button=id=>find('[data-do="'+id+'"]')
  button('story').hidden=!play
  async function takeField(camp){
    if(personal)return
    personal=true
    game.pause('manual',true)
    document.getElementById('directory').open=false
    root.classList.add('on-foot')
    try{
      if(!theater){
        note('正在整备军阵…')
        const mod=await import('@owari/theater')
        theater=await mod.theater(by('theater'))
      }
      note('')
      const front=camp?null:game.enterFront()
      if(!camp&&!front){return back('return','本轮已亲战或阵面不足，留在军阵')}
      theater.run(game,front,back)
    }catch(error){
      console.error(error)
      back('return','未能进入现场 · '+error.message)
    }
  }
  function back(reason,message){
    personal=false
    root.classList.remove('on-foot')
    if(reason==='return'){
      sync()
      if(message)note(message)
      return
    }
    if(reason==='wait'){
      game.act('等候')
      advance(1200)
    }
    if(!issue('先行'))return
    note('')
    follow='oda'
    passing=true
    root.classList.add('marching')
    const tag=find('.ow-passage')
    tag.hidden=false
    let last=performance.now()
    function march(now){
      const dt=Math.min(.25,(now-last)/1000)
      if(dt>1/60&&!document.hidden){
        last=now
        game.advance(Math.ceil(dt*240),{inspect:true})
        draw()
        refresh()
        const u=selectedUnit()
        tag.textContent=minute(game.time)+'　织田信长　'+(u.battle?'前方接敌':'进军东丘　预计 '+minute(u.path?.end||game.time)+' 抵达')
        if(!u.path||view.pause.decision){
          passing=false;tag.hidden=true
          root.classList.remove('marching')
          follow=null
          sync()
          if(u.battle)takeField(false)
          else note('军情有变，请决定下一步')
          return
        }
      }
      requestAnimationFrame(march)
    }
    requestAnimationFrame(march)
  }
  const btn=(parent,text,action,on=false)=>{
    const el=document.createElement('button')
    el.textContent=text
    el.dataset.do=action
    if(on)el.setAttribute('aria-pressed','true')
    parent.append(el)
    return el
  }
  for(const id of ['all',...faces])by('view').add(new Option(id==='all'?'全知':people[id],id))
  function note(text){
    by('note').textContent=text
    by('note').hidden=!text
    clearTimeout(note.timer)
    if(text)note.timer=setTimeout(()=>note(''),3200)
  }
  function sync(){
    prior=null
    logKey=''
    draw()
    refresh()
  }
  function clear(){
    follow=null;focusEvent=0;tab='军情';pins=[];lastOrder=null;note('')
    unit='';goal='pass';into=''
    selected=scope==='all'?game.control||'oda':scope
    by('log').replaceChildren()
    by('log').scrollTop=0
    by('detail').replaceChildren()
    document.activeElement?.blur()
    sync()
  }
  let lastPad=-1
  function bookInput(key){
    const items=[...find('.ow-cover').querySelectorAll('button')].filter(el=>el.getClientRects().length&&!el.disabled)
    if(!items.length)return
    const i=items.indexOf(document.activeElement)
    if(key==='Escape'){if(started)button('back').click();return}
    if(key==='Enter'){(items[i]||items[0]).click();return}
    const delta=key==='ArrowUp'||key==='ArrowLeft'?-1:1
    items[i<0?0:(i+items.length+delta)%items.length].focus()
  }
  const bookDevice=createGamepadReader()
  function bookPad(){
    const {device:pad,changed}=bookDevice(navigator)
    if(changed)lastPad=null
    const {index,key}=menuButton(pad)
    if(index!=null&&lastPad!==index)bookInput(key)
    lastPad=index
  }
  function cover(on,ending=false){
    menu=on
    prior=null
    root.classList.toggle('reading',on)
    find('.ow-cover').hidden=!on
    by('opening').hidden=ending
    by('ending').hidden=!ending
    button('back').hidden=!started
    button('late').setAttribute('aria-pressed',late)
    button('early').setAttribute('aria-pressed',!late)
    by('situation').textContent=late?'信长已抵善照寺，后队尚未赶到。义元正沿东道西进。此刻接掌军旗，行止由你。':
      '南线两砦扼守大高城外。自午夜接掌军旗，调动各城守队，等候前线军报。'
    if(ending){
      const u=view.units.find(v=>v.id===game.control)
      const events=view.events
      const count=kind=>events.filter(e=>e.kind===kind).length
      const book=by('ending')
      book.replaceChildren()
      const line=text=>{const p=document.createElement('p');p.textContent=text;book.append(p)}
      line('日终手札　'+u.name+'　'+(u.routed?'退却':u.battle?'仍在交战':u.path?'行军途中':place(u.at)))
      line('本队交锋 '+count('交锋')+' 轮，伤 '+u.wounded+' 人，余 '+u.fit+' 人在列。')
      if(u.attached)line('在列与伤员中有 '+u.attached+' 名他队来使。')
      line('签发 '+count('签发')+' 道军令，收到 '+events.filter(e=>e.detail.type==='回执'&&e.kind==='收到').length+' 封回执。')
      for(const e of events.filter(e=>['收到','停战','抵达','脱离','接触'].includes(e.kind)).slice(-3))line(minute(e.time)+'　'+description(e))
      btn(book,'重开此日','menu')
    }
    note('')
  }
  function begin(id){
    game=world(map)
    if(late)game.advance(day,{stop:'机会成立'})
    game.act('接管',id)
    game.pause('manual',true)
    started=true;scope=id;debug=stopped=false
    cover(false)
    clear()
    center(selectedUnit(),'sortie')
  }
  function advance(seconds){
    game.pause('manual',true)
    game.pause('decision',false)
    elapsed=game.advance(Math.min(seconds,day-game.time),{inspect:true}).elapsed
    focusEvent=0
    sync()
    if(game.time===day&&!debug&&permitted())cover(true,true)
  }
  function inspect(on){
    debug=on
    if(!on)stopped=false
    scope=on?'all':game.control
    clear()
  }
  by('view').onchange=()=>{scope=by('view').value;clear()}
  function load(text){
    const restored=world(map,{},text)
    restored.view('all')
    game=restored
    scope=game.control||(debug?'all':null)
    clear()
  }
  by('file').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file||!debug)return
    try{
      const text=await file.text()
      if(!debug)return
      load(text)
      stopped=true
      sync()
      note('已导入　'+stamp(game.time))
    }catch(error){note('导入失败 · '+error.message)}
  }
  function selectedUnit(){return view.units.find(u=>u.id===selected)}
  function permitted(){return scope===game.control&&!!game.control}
  function orders(){
    const box=by('orders'),task=by('task')
    box.replaceChildren()
    task.textContent=''
    const u=view.units.find(u=>u.id===game.control)
    if(!permitted()){box.textContent=game.control?'切回本人所知后发令':'各队自主行动';return}
    if(game.time===day){btn(box,'日终手札','summary');return}
    if(u.routed){box.textContent='本队已脱离战线';btn(box,'至日终','finish');return}
    if(u.battle){
      const f=u.front
      if(u.incapacitated){task.textContent='主将负伤，本队正撤离';btn(box,'撤回后方','next');return}
      if(play&&u.id==='oda'&&!debug&&!u.personal&&f.next-game.time>=60)btn(box,'亲战','personal')
      task.textContent='第 '+(f.round+1)+' 轮　'+(f.active?'前排 '+f.active+' / '+f.width:'本队在后阵')+'　伤 '+u.wounded+'　'+minute(f.next)+' 结算'
      for(const action of ['强攻','坚守','轮替','撤退']){
        const b=btn(box,action==='轮替'?(f.active?'换防':'上前'):action,action)
        b.disabled=action==='轮替'?!f.allies.length:action!=='撤退'&&(!f.active||action==='强攻'&&u.fatigue>85)
        b.title=({强攻:'加大攻势，消耗更多体力',坚守:'降低伤亡，减弱攻势',轮替:'下一轮与同阵部队轮替',撤退:'本轮结束后退出战斗'})[action]
      }
    }
    else{
      task.textContent=u.path?'往'+place(u.path.goal)+'　预计 '+minute(u.path.end)+' 抵达':view.houses[0].policy
      btn(box,'等候','等候').title='原地等候二十分钟'
      if(u.id==='oda'){
        if(u.at!=='zen')btn(box,'赴善照寺','zen')
        btn(box,'进军东丘','先行')
      }else{
        btn(box,'西进','pass')
        btn(box,'保留部署','保留')
        btn(box,'召回外队','召回')
      }
      btn(box,'至日终','finish').title='维持当前部署，推演至待决或日终'
    }
  }
  function muster(h){
    const box=by('log'),field=document.createElement('div')
    field.className='ow-muster'
    box.append(field)
    function line(text){
      const el=document.createElement('div')
      el.textContent=text
      field.append(el)
      return el
    }
    const choice=(label,items,value,change)=>{
      const row=line(label),el=document.createElement('select')
      el.setAttribute('aria-label',label)
      for(const [id,name] of items)el.add(new Option(name,id))
      row.append(el)
      if(items.some(([id])=>id===value))el.value=value
      el.onchange=()=>change(el.value)
      return el.value
    }
    line(h.name+' · '+h.policy)
    const corps=id=>h.corps.find(c=>c.id===id)
    const options=h.roster.filter(r=>r.id!==h.chief)
    if(!permitted()){
      for(const r of options)line(r.name+' · '+(corps(r.corps)?.title||'驻防')+'　现隶 '+title(r.post.captain))
      return
    }
    unit=choice('部队',options.map(r=>[r.id,r.name+' · '+(corps(r.corps)?.title||'驻防')]),unit,id=>{unit=id;ledger()})
    const r=options.find(r=>r.id===unit),c=corps(r.corps)
    const main=r.corps===h.home
    line('原驻 '+place(r.home)+'　名册 '+r.size+' 人')
    if(c)line('主将 '+title(c.captain)+'　辖 '+c.members.length+' 队')
    const o=r.order
    line(o?minute(o.sent)+' 发往 '+place(o.goal)+' · '+o.answer:'原令　'+place(r.objective)).className='ow-answer'
    if(game.time===day||view.units.find(u=>u.id===game.control).routed)return
    goal=choice('集结',Object.entries(names),goal,id=>{goal=id})
    if(c&&!main)into=choice('合入',h.corps.filter(v=>v!==c).map(v=>[v.id,v.title]),into,id=>{into=id})
    const row=line('')
    row.className='ow-staff'
    const actions=!c?['组建','征调']:main?['分兵','调遣']:['调遣','合军','解散']
    if(c&&!main&&unit!==c.captain)actions.push('分兵')
    if(o)actions.push('重发')
    const labels={组建:'另组军团',征调:'编入本阵',分兵:'分兵',调遣:main?'调遣此队':'全团出发',合军:'合军',解散:'解散',重发:'重发'}
    for(const a of actions)btn(row,labels[a],'staff'+a)
    line('军令由使者递送，收令后方能改道。')
  }
  function ledger(){
    const box=by('log'),detail=by('detail')
    box.replaceChildren()
    detail.replaceChildren()
    const tabs=by('tabs')
    tabs.replaceChildren()
    for(const name of ['军情','军令',...(view.houses.length?['军团']:[]),...(scope==='all'?['战线','机会']:[])])
      btn(tabs,name,'tab'+name,tab===name)
    if(tab==='军团')return view.houses.forEach(muster)
    if(tab==='机会'){
      const p=view.opportunity
      detail.textContent='尾张拦截 · '+p.status+'　'+(p.reason||p.missing.join('、')||'前提齐备')
      for(const path of p.paths)for(const a of path||[])
        btn(box,title(a.actor)+'　'+a.action+'　约 '+Math.ceil(a.seconds/60)+' 分','unit'+a.actor)
      if(p.latest!==null)box.append('最迟准备 '+minute(Math.max(0,p.latest))+'　展开 '+p.expanded+' 次')
      return
    }
    if(tab==='战线'){
      if(!view.battles.length)detail.textContent='尚未接触'
      for(const b of view.battles){
        btn(box,minute(b.start)+'　'+(b.site?place(b.site):'野战')+' · '+(b.end?'已结束':'交锋中'),'event'+b.last)
        const line=document.createElement('div')
        line.textContent='第 '+b.round+' 轮　正面 '+b.width+'　伤 织田 '+b.losses.oda+' / 今川 '+b.losses.ima
        box.append(line)
        for(const e of b.entries)btn(box,minute(e.at)+' '+title(e.id)+'　可用 '+e.ready+' · 首轮 '+(b.first[e.id]?.length||0),'unit'+e.id)
        for(const s of b.support)if(b.first[s.leader]){
          const text=document.createElement('div')
          text.textContent='接敌时'+title(s.leader)+' 所知 · '+title(s.key)+' '+
            (s.source?minute(s.seen)+' '+s.source+' '+(s.answer||''):'未知')
          box.append(text)
        }
        for(const e of b.absent)if(!b.entries.some(v=>v.id===e.id&&v.at===b.start))
          btn(box,title(e.id)+' · 首轮未到 '+(e.eta?'预计 '+minute(e.eta):'未在行军'),'unit'+e.id)
      }
      return
    }
    const e=view.events.find(e=>e.id===focusEvent)
    if(e){
      const d=e.detail
      detail.textContent=stamp(e.time)+' '+description(e)
      if(d.issuer)detail.append(' · 签发 '+title(d.issuer))
      if(d.seen!=null)detail.append(' · '+minute(d.seen)+' 发生，'+minute(d.sent)+' 发出')
      if(e.position)btn(detail,'定位','locate')
      if(d.end)detail.append(' · 预计 '+stamp(d.end))
      if(d.choices)detail.append(' · '+d.basis+' · 代价 '+d.choices.map(c=>c.steps.join('→')+' '+c.score).join(' / ')+' '+
        d.rejected.map(c=>c.id+' '+c.reason).join('、')+' · 历史偏好 '+
        (d.actions.filter(a=>a.bias).map(a=>a.id+' −'+a.bias).join('、')||'无')+
        (d.neutral!==d.selected?' · 无偏好时选'+d.neutral:''))
      if(e.cause)btn(detail,'追溯依据','event'+e.cause)
      btn(detail,'收起','event0')
    }
    if(tab==='军情'&&!e&&permitted()){
      const u=view.units.find(v=>v.id===game.control)
      if(!u.battle&&view.pause.decision&&view.events.length)detail.textContent='待决　'+description(view.events.at(-1))
    }
    if(tab==='军令')for(const o of view.orders)
      btn(box,'第 '+o.seq+' 令　'+place(o.goal)+' · '+o.state,'event'+(o.last||o.issued))
    const records=view.events.filter(e=>tab==='军情'||e.detail.seq||e.detail.type==='军令'||['原令','签发','受令','拒令','改道','抵达'].includes(e.kind))
    for(const e of records.reverse())btn(box,minute(e.time)+'　'+description(e),'event'+e.id,e.id===focusEvent)
    if(!records.length)box.textContent='尚无记录'
  }
  function showFront(u){
    const el=by('front'),f=u?.front
    el.hidden=!f
    el.replaceChildren()
    if(!f)return
    const rank=document.createElement('div')
    rank.className='ow-rank'
    for(let i=0;i<f.width;i++){
      const mark=document.createElement('i')
      if(i<f.active)mark.className='deployed'
      rank.append(mark)
    }
    el.append('迎战　'+f.enemies.map(title).join('、'),rank,
      '本队占位 '+f.active+' / '+f.width+'　'+(f.allies.map(title).join('、')||'暂无援军'))
  }
  function draw(){
    view=game.view(scope)
    for(const [id,index] of Object.entries(gates)){
      const site=roster[index-1],owner={oda:'织田家',ima:'今川家'}[view.owners[id]]
      if(!owner||site.owner===owner)continue
      site.owner=owner
      site.emblem=standard(owner,site.type)
      site.dye=site.emblem.color
      document.getElementById('find').oninput()
    }
    const {now,events,speed,pause}=view
    const current=selectedUnit(),paused=game.paused||stopped
    find('.ow-head').hidden=find('.ow-steps').hidden=!debug
    by('view').value=scope||'all'
    by('time').textContent=stamp(now)
    button('pause').textContent=now>=day?'日终':paused?'继续':'暂停'
    button('pause').disabled=now>=day||!debug&&view.mode==='career'&&!pause.decision
    button('next').hidden=debug||view.mode==='career'||!game.control
    button('next').textContent=now>=day?'手札':'推进'
    button('menu').hidden=debug||view.mode==='career'
    button('speed').textContent='×'+speed
    by('state').textContent=debug?'沙盘 '+game.rate()/speed+' 秒 / 秒　+'+elapsed+' 秒　'+
      [...Object.keys(pause).map(k=>reasons[k]),...(stopped?['调试']:[])].join('·'):''
    by('control').textContent=title(game.control)
    by('name').textContent=current?.name||'尾张军情'
    button('follow').disabled=!current
    button('follow').textContent=follow?'取消跟随':'跟随'
    by('info').textContent=!current?'未选择人物':current.ready==null?
      current.source+' · '+stamp(current.seen)+'　现况未明':
      (current.battle?'接敌':current.path?'往 '+place(current.path.goal)+' · 预计 '+minute(current.path.end):place(current.at))+
      '　可用 '+current.ready+' / '+current.fit+' 人'
    if(current?.ready!=null)by('info').append(document.createElement('br'),'士气 '+current.morale+'　疲劳 '+Math.round(current.fatigue)+'　负伤 '+current.wounded)
    const key=[debug,scope,events.length,game.control,focusEvent,tab,selected,now===day,pause.decision].join('/')
    if(logKey===key)return
    logKey=key
    showFront(current)
    const role=by('role'),previous=role.value
    role.replaceChildren()
    for(const id of ['oda','ima',...(debug?['']:[])])if((id||null)!==game.control)
      role.add(new Option(id?people[id]:'交还推演',id))
    if([...role.options].some(o=>o.value===previous))role.value=previous
    role.hidden=button('switch').hidden=!debug&&view.mode==='career'
    orders()
    ledger()
  }
  function issue(action,target){
    if(!permitted())return note('请切回本人所知')
    const result=game.act(action,target)
    if(result.error){note(({blocked:'此处不能落脚',unreachable:'无陆路可达',budgetExceeded:'路程过长，请分段'})[result.error]||result.error);return}
    note(target?.unit?title(target.unit)+' · 已发令，等候回执':action+' · '+(typeof target==='string'?place(target):title(game.control)))
    sync()
    return result
  }
  function toggle(){
    if(game.paused||stopped){
      stopped=false
      game.pause('manual',false)
      game.pause('decision',false)
    }else if(debug)stopped=true
    else game.pause('manual',true)
    sync()
  }
  function step(action){
    if(!debug)return
    stopped=true
    game.pause('decision',false)
    const stop={step:'事项',report:'收到',contact:'接触',day:''}[action]
    elapsed=game.advance(Math.max(0,day-game.time),{stop,inspect:true}).elapsed
    focusEvent=0
    sync()
  }
  function select(id){
    selected=id
    follow=null
    draw()
    if(selectedUnit())center(selectedUnit(),false)
    refresh()
  }
  root.onclick=e=>{
    const a=e.target.closest('button')?.dataset.do
    if(!a)return
    if(a==='story'){late=true;begin('oda');return takeField(true)}
    if(a==='personal')return takeField(false)
    if(a==='menu'||a==='early'||a==='late'){
      if(a!=='menu')late=a==='late'
      document.getElementById('directory').open=false
      cover(true);refresh();return
    }
    if(a==='back'){cover(false);sync();return}
    if(a==='oda'||a==='ima')return begin(a)
    if(a==='summary'||a==='next'&&game.time===day)return permitted()&&cover(true,true)
    if(a==='next'||a==='finish')return advance(a==='next'?3600:day)
    if(a.startsWith('staff'))return issue(a.slice(5),{unit,goal,into})
    if(['强攻','坚守','轮替','撤退'].includes(a)){
      const next=view.units.find(v=>v.id===game.control).front.next
      if(issue(a)&&!debug&&view.mode==='free'){note('');advance(next-game.time)}
      return
    }
    if(a==='close')return inspect(false)
    if(a==='import'&&debug)return by('file').click()
    if(a==='locate'){
      const p=view.events.find(e=>e.id===focusEvent)?.position
      if(p){follow=null;center(p,false)}
      return
    }
    if(a==='pause')return toggle()
    if(a==='speed'){game.speed(view.speed===4?1:view.speed*2);return sync()}
    if(a==='follow'){follow=follow?null:selected;if(follow)center(selectedUnit(),true);return sync()}
    if(a.startsWith('unit'))return select(a.slice(4))
    if(a.startsWith('tab')){tab=a.slice(3);focusEvent=0;draw();return}
    if(a.startsWith('event')){focusEvent=+a.slice(5);tab='军情';draw();return}
    if(['step','report','contact','day'].includes(a))return step(a)
    if(a==='switch'){
      const result=game.act('接管',by('role').value||null,debug)
      if(result.error)return note(result.error)
      scope=game.control||'all'
      clear()
      if(selectedUnit())center(selectedUnit(),false)
      return
    }
    if(a==='save'||a==='load'||a==='loadBook'){
      try{
        if(a==='save')localStorage.setItem(slot,game.save())
        else{
          const text=localStorage.getItem(slot)
          if(!text)return note('还没有存档')
          load(text)
          started=true
          cover(false)
          if(selectedUnit())center(selectedUnit(),false)
        }
        note((a==='save'?'已存档　':'已读档　')+stamp(game.time))
      }catch(error){note('存读失败 · '+error.message)}
      return
    }
    if(a==='zen'||a==='pass')return issue('行军',a)
    if(a==='等候'&&!debug&&view.mode==='free'){if(issue(a))advance(1200);return}
    issue(a)
  }
  const cloth={oda:standardCloth({emblem:standard('织田家',1)}),ima:standardCloth({emblem:standard('今川家',1)})}
  let figures=[],phase=0,phaseAt=0
  function arrange(matrix,dist){
    const pixels=innerWidth*25/(36*dist)
    const norm=Math.hypot(matrix[0],matrix[4])
    const right={x:matrix[0]/norm,y:-matrix[4]/norm}
    return companies(view,{pixels,right,selected,phase})
  }
  // Thin only the visual canopy around known miniatures. Keep the immutable
  // travel grid and sight checks independent of the rendered foliage.
  function canopy(matrix,dist){
    if(dist>7||menu||personal)return null
    const actors=arrange(matrix,dist).flatMap(p=>p.actors)
    const strength=Math.min(1,(7-dist)/2)
    return (x,y)=>{
      let clear=0
      for(const a of actors){
        const r=a.scale*(a.mounted?2.65:1.72)
        const dx=x-a.x,dy=y-a.y
        if(Math.abs(dx)>r||Math.abs(dy)>r)continue
        clear=Math.max(clear,Math.min(1,1.55-1.55*(dx*dx+dy*dy)/(r*r)))
      }
      return 1-clear*strength
    }
  }
  function paint(frame){
    const {project,ground,visible,clean,matrix,dist,drawModel}=frame
    pins=[]
    figures=[]
    if(!visible||menu||personal)return
    const pixels=innerWidth*25/(36*dist)
    // Travel time is strategic. Bound the visible cadence at 2x and 4x.
    if(drawModel&&phaseAt!==view.now){
      phase=(phase+.123*Math.min(3,Math.max(0,view.now-phaseAt)))%(2*Math.PI)
      phaseAt=view.now
    }
    const plans=arrange(matrix,dist)
    const models=[],occupied=[]
    for(const p of plans){
      for(const a of p.actors){
        a.z=ground(a.x,a.y)
        const [x,y]=project(a.x,a.y,a.z)
        const r=a.scale*pixels
        if(x<-r*2||x>innerWidth+r*2||y<-r||y>innerHeight+4*r)continue
        const top=project(a.x,a.y,a.z+a.scale*(a.mounted?2.83:1.92))[1]
        const width=r*(a.mounted?2.65:1.07)
        const head=Math.min(top,y-r*.5)
        figures.push({x,top:head,y,width,u:p.u})
        occupied.push({x,top:head-4,bottom:y+r*.42,width})
        if(a.standard)occupied.push({x:x+r*.95,top:head-r*.85,bottom:head+r,width:r*1.5})
        models.push(a)
      }
    }
    if(drawModel){
      drawCompany(models,frame)
      root.dataset.models=String(models.length)
      root.dataset.riders=String(models.filter(a=>a.mounted).length)
      root.dataset.marching=String(models.filter(a=>a.goal).length)
    }
    if(clean)return
    const screen=p=>project(p.x,p.y,ground(p.x,p.y)+.03)
    pen.save()
    pen.font='bold 14px SimSun,serif'
    pen.textAlign='center'
    const tint=u=>u.side==='oda'?'#7a361e':u.side==='ima'?'#173f5d':'#564321'
    function trace(u){
      if(!u.path)return
      pen.strokeStyle=u.carrier?'#f7de89':'#fff0c7'
      pen.lineWidth=2
      pen.setLineDash([5,4])
      pen.beginPath()
      pen.moveTo(...screen(u))
      for(const p of u.path.legs)if(u.path.start+p.t>view.now)pen.lineTo(...screen(p))
      pen.stroke()
      pen.setLineDash([])
    }
    for(const p of plans)trace(p.u)
    const labels=[]
    function flag(u,text,ink,muted=false,company=null){
      const [base,y]=company?project(company.center.x,company.center.y,company.actors[0].z):screen(u)
      if(base<0||y<0||base>innerWidth||y>innerHeight)return
      const width=pen.measureText(text).width+18
      let x=base,top=y-32,anchor=y
      const size=company?company.size*pixels:0
      if(company){
        const a=company.actors[0]
        const head=project(a.x,a.y,a.z+a.scale*(a.mounted?2.92:2.06))[1]
        anchor=Math.min(head-3,y-size*.85)
        if(!company.courier){
          const w=Math.max(10,Math.min(29,size*1.08)),h=w*1.45
          const pole=base+size*.56,high=anchor-h*.54
          pins.push({x:pole+w/2,top:high,width:w,height:h,u})
          pen.globalAlpha=muted?.78:1
          pen.lineWidth=Math.max(1.2,w*.078)
          pen.strokeStyle='#372319'
          pen.beginPath();pen.moveTo(pole,y-size*.41);pen.lineTo(pole,high-3);pen.stroke()
          pen.drawImage(cloth[company.side],pole,high,w,h)
          pen.fillStyle='#fce3a0';pen.fillRect(pole-1.6,high-3,3,3)
          anchor=high
          pen.globalAlpha=1
        }
      }
      const overlaps=t=>occupied.some(p=>Math.abs(p.x-x)<(p.width+width)/2+3&&t<p.bottom+3&&t+25>p.top)
      let found=false
      search:for(let row=0;row<18;row++){
        for(const dx of [0,-width*.85,width*.85]){
          x=Math.max(width/2,Math.min(innerWidth-width/2,base+dx))
          top=row%2===0?anchor-28-row*13:y+11+(row-1)*13
          if(top>=60&&top<innerHeight-80&&!overlaps(top)){found=true;break search}
        }
      }
      if(!found||u.site&&Math.abs(top-y)>75||passing&&!company?.active)return
      if(!debug&&pixels<100&&muted&&company&&!company.active&&Math.abs(top-anchor)>65)return
      occupied.push({x,top,width,bottom:top+22})
      pins.push({x,top,width,u})
      labels.push(()=>{
        pen.save()
        pen.globalAlpha=muted?.82:1
        pen.strokeStyle='#e7cf95'
        pen.lineWidth=1
        if(!company||Math.abs(x-base)>12||top>y||anchor-top>40){
          pen.beginPath();pen.moveTo(base,top>y?y:anchor);pen.lineTo(x,top>y?top:top+20);pen.stroke()
        }
        pen.fillStyle=ink
        if(u.site){pen.beginPath();pen.arc(base,y,3,0,Math.PI*2);pen.fill();pen.stroke()}
        pen.fillRect(x-width/2,top,width,22)
        pen.lineWidth=selected===u.id?2:1
        pen.strokeRect(x-width/2,top,width,22)
        pen.fillStyle='#fff5dc'
        pen.fillText(text,x,top+16)
        pen.restore()
      })
    }
    for(const p of plans){
      const {u,report,courier}=p
      if(courier)flag(u,'使 · '+u.type,'#705315',false,p)
      else flag(u,(p.fighting?'交锋 · ':'')+u.name+(report?' '+minute(u.seen):''),tint(u),report,p)
    }
    for(const id of ['atsuta','zen','naka','maru','washi','odaka','pass','kutsu','narumi','kiy']){
      const p=map.sites[id],owner=view.owners[id]
      if(plans.some(a=>a.u.id===id&&Math.hypot(a.u.x-p.x,a.u.y-p.y)<.01))continue
      flag({...p,site:id},names[id],owner==='oda'?'#674b32':owner==='ima'?'#294351':'#443e2f',true)
    }
    for(const drawLabel of labels)drawLabel()
    pen.restore()
  }
  function go(point,site){
    const target=site?routes.landing(site):point
    if(!target)return note('无陆路落点')
    const result=issue('行军',target)
    if(result){
      game.speed(1)
      lastOrder=result
      if(!debug&&view.pause.manual)toggle()
      return result
    }
  }
  function site(s){
    document.getElementById('directory').open=false
    note(s.name+'　'+s.owner)
    center(s,false)
  }
  cover(menu)
  draw()
  return {paint,canopy,go,site,warn:note,
    pick(x,y){
      const p=pins.find(p=>Math.abs(p.x-x)<=p.width/2&&y>=p.top&&y<=p.top+(p.height||22))
        ||figures.filter(p=>Math.abs(p.x-x)<=p.width/2&&y>=p.top&&y<=p.y+4)
          .sort((a,b)=>Math.hypot(a.x-x,(a.top+a.y)/2-y)-Math.hypot(b.x-x,(b.top+b.y)/2-y))[0]
      if(!p)return false
      if(p.u.site){
        const owner=view.owners[p.u.site]
        note(place(p.u.site)+'　'+({ima:'今川家',oda:'织田家'}[owner]||'行程节点'))
      }else if(p.u.carrier)note(p.u.type+' · '+title(p.u.from)+' → '+title(p.u.to))
      else select(p.u.id)
      return true
    },
    fastForward(order){if(order===lastOrder){game.speed(4);sync()}},
    key(e){
      if(personal||passing){if(personal)theater?.key(e);return true}
      if(menu){
        if(['Escape','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
          e.preventDefault()
          if(!e.repeat)bookInput(e.code)
        }
        return true
      }
      if(e.code==='F8'&&!e.repeat){e.preventDefault();inspect(!debug);return true}
      if(e.key==='Escape'&&debug){inspect(false);return true}
      if(e.target.matches('input,select,textarea'))return false
      if(e.code==='Space'&&!e.repeat){e.preventDefault();toggle();return true}
      if(e.code==='KeyF'){button('follow').click();return true}
      if(e.code==='KeyG'){const p=document.getElementById('directory');p.open=!p.open;return true}
      return false
    },
    tick(now){
      if(menu&&!document.hidden)bookPad()
      if(prior!==null&&!menu&&!stopped&&!game.paused&&game.time<day){
        elapsed=game.frame(Math.min((day-game.time)/game.rate(),Math.max(0,now-prior)/1000))
        if(elapsed)draw()
        if(game.time===day&&permitted()&&!debug)cover(true,true)
      }
      prior=now
    },
    stopClock(){prior=null;game.reset()},
    detach(){follow=null;button('follow').textContent='跟随'},
    get moving(){return !menu&&!stopped&&!game.paused&&game.time<day},
    get focus(){return follow?selectedUnit():null}}
}

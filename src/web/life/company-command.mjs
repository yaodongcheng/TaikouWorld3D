// Ford 04, L06/L07 captain branch and L17/W13/L19 commander branch.
const verbs={move:'移动',follow:'跟随',charge:'冲锋',hold:'坚守',withdraw:'撤兵',auto:'自主作战'}
const tasks={form:'整队',advance:'推进',hold:'原地坚守',escort:'跟随队长',withdraw:'撤至后阵',charge:'冲锋',rescue:'回援',cover:'掩护',flank:'侧进',regroup:'归阵'}
const arms={spear:'枪',bow:'弓',horse:'骑',gun:'铁炮'}
export function companyCommand({hud,make,view,project,portraits,save}){
  const button=(parent,text,click,css='')=>{
    const b=make('button',parent,'paper-button '+css,text)
    b.type='button';b.onclick=click
    return b
  }
  const corps=commanderOrders({hud,make,view,project,portraits,save},button)
  let general=false
  let sim,info,opened=false,paused=false,menu=false,kind='move',draft,error='',done=false
  const launch=button(hud,'本队下令',open,'company-entry primary')
  const layer=make('div',hud,'company-orders')
  layer.hidden=launch.hidden=true
  const card=make('div',layer,'company-card')
  make('b',card,'','临阵指挥')
  const title=make('div',card)
  const face=make('i',card)
  const name=make('div',card,'unit-line'),intent=make('div',card,'unit-intent')
  const clock=button(layer,'',()=>{paused=!paused},'company-speed')
  const flag=button(layer,'',()=>{done=false;menu=true;draw()},'unit-flag')
  const pins=make('div',layer,'file-pins')
  const footer=make('div',layer,'order-foot')
  const deck=make('div',layer,'order-verbs')
  const form=make('div',layer,'order-shape')
  function open(){
    if(opened||!sim?.companyStatus()?.nearby)return
    info=sim.companyStatus()
    opened=true;paused=done=menu=false;kind='move';draft=null;error=''
    hud.classList.add('issuing')
    layer.hidden=false;launch.hidden=true
    const portrait=portraits?.[info.leader]??Object.values(portraits??{}).find(p=>p.names.includes(info.name))
    face.style.backgroundImage=portrait?'url('+portrait.url+')':''
    face.hidden=!portrait
    view(true);draw()
  }
  function close(){
    if(!opened)return
    opened=false;draft=null;paused=false;menu=false
    hud.classList.remove('issuing')
    layer.hidden=true;view(false)
    document.activeElement?.blur()
  }
  function back(){
    if(menu)menu=false
    else if(draft){draft=null;kind='move'}
    else return close()
    error='';draw()
  }
  function choose(key){
    kind=key;menu=false;done=false;error=''
    draft=['move','charge'].includes(key)?null:{width:5,angle:0}
    draw()
  }
  function place(p){
    if(done||menu){back();return}
    if(!['move','charge'].includes(kind))kind='move'
    const next={...p,width:draft?.width??5,angle:draft?.angle??0}
    if(p&&sim.previewCompany(kind,next)){draft=next;error=''}
    else{draft=null;error='此处无法布阵'}
    draw()
  }
  function send(){
    if(!draft)return
    if(!sim.issueCompany(kind,draft)){error='无法传达口令';draw();return}
    done=true;menu=false;draft=null;error='';info=sim.companyStatus()
    save();draw()
  }
  function draw(){
    deck.replaceChildren();form.replaceChildren();footer.replaceChildren()
    deck.hidden=!menu
    form.hidden=!draft||!['move','charge'].includes(kind)
    if(done){
      make('span',footer,'','点旗改令　·　点右上时钟暂停')
      button(footer,'回到本人',close,'primary')
      return
    }
    button(footer,(draft||kind!=='move'?verbs[kind]:'军令')+'　⌃',()=>{menu=!menu;draw()},draft?'':'primary')
    if(menu)for(const [k,label] of Object.entries(verbs))button(deck,label,()=>choose(k),kind===k?'primary':'')
    const cmd={hold:'原地坚守',follow:'跟随队长',withdraw:'撤至后阵',auto:'自主作战'}[kind]||verbs[kind]+'至指定位置'
    make('span',footer,draft?'proposal':'',error||(draft?info.label+'　·　'+(info.manual?'改令为':'')+cmd:kind==='charge'?'点地指定冲锋方向':'点地试摆　·　左下换令'))
    button(footer,draft?'取消试摆':'取消选队',back)
    if(!draft)return
    const commit=button(footer,info.manual?'另发改令':'发令',send,'primary')
    commit.title='发令　'+cmd
    commit.setAttribute('aria-label',commit.title)
    if(!form.hidden){
      button(form,'−',()=>{draft.width=Math.max(1,draft.width-1);draw()})
      make('span',form,'','每排 '+draft.width+' 人')
      button(form,'＋',()=>{draft.width=Math.min(12,draft.width+1);draw()})
      button(form,'转向　↻　'+draft.angle*45+'°',()=>{draft.angle=(draft.angle+1)%8;draw()})
    }
  }
  function update(game,front,enabled){
    sim=game
    const rows=enabled?game.commandRoster?.():null
    general=!!rows
    if(general&&opened)close()
    corps.update(game,rows)
    if(general){launch.hidden=true;return}
    info=enabled?game.companyStatus?.():null
    launch.hidden=opened||!info?.nearby
    if(!opened)return
    if(!info?.nearby)return close()
    title.textContent='队将　'+info.name+'　在阵'+info.deployed+'人'
    title.title='在阵 '+info.deployed+' 人，含后备共 '+info.count+' 人'
    name.textContent=arms[info.arm]+info.label+'　士气 '+info.spirit
    intent.textContent=info.manual?'已接令　·　'+(info.manual.kind==='move'?'移动':tasks[info.order]):tasks[info.order]
    const t=Math.floor(front.t),pad=n=>String(n).padStart(2,'0')
    clock.textContent=(paused?'暂停':'行进中 ¼')+'　'+pad(Math.floor(t/60))+':'+pad(t%60)
    flag.textContent=info.name+'　全备'+info.count+'人'
    const captain=front.actors[0]
    const pin=(el,p,h)=>{
      const [x,y,z]=project(p.x,p.z,h)
      el.hidden=Math.abs(x)>1||Math.abs(y)>1||Math.abs(z)>1
      el.style.left=(x+1)*50+'%';el.style.top=(1-y)*50+'%'
    }
    pin(flag,{x:captain.x,z:-captain.y},2.4)
    const proposed=draft?sim.previewCompany(kind,draft)??[]:[]
    let n=0
    for(const list of [info.positions,proposed])for(const p of list){
      const el=pins.children[n++]??make('i',pins)
      el.className=list===proposed?'ghost':''
      pin(el,p,list===proposed?.1:.12)
    }
    while(pins.children.length>n)pins.lastChild.remove()
  }
  function input(action){
    if(action==='back'||action==='menu')return general?corps.back():back()
    const list=[...(general?corps.layer:layer).querySelectorAll('button')].filter(b=>!b.disabled&&b.getClientRects().length)
    const i=list.indexOf(document.activeElement)
    if(action==='ok')return (i<0?general?list[0]:done?list.at(-1):footer.firstChild:list[i])?.click()
    if(['north','south','east','west','up','down','right','left'].includes(action)){
      const d=['north','west','up','left'].includes(action)?-1:1
      list[i<0?0:(i+d+list.length)%list.length]?.focus()
    }
  }
  return {update,input,get general(){return general},get active(){return corps.active||opened},
    open:()=>general?corps.open():open(),close:()=>general?corps.close():close(),
    place:p=>general?corps.place(p):place(p),back:()=>general?corps.back():back(),
    get speed(){return general?corps.speed:opened?paused?0:.25:1},
    get available(){return general?corps.available:!launch.hidden}}
}

// Ford 04 L17 / W13 / L19. Keep command authority and delivery in the simulation.
function commanderOrders({hud,make,view,project,portraits,save},button){
  const launch=button(hud,'',open,'company-entry general')
  make('b',launch,'','Y')
  make('span',launch,'','发军令')
  const layer=make('div',hud,'company-orders corps')
  const clock=make('div',layer,'corps-clock'), list=make('div',layer,'corps-list')
  const speeds=[0,.2,1]
  for(const v of speeds)button(clock,v?v+'倍':'暂停',()=>{speed=v})
  button(layer,'回到个人视角　Y',close,'corps-return primary')
  const wheel=make('div',layer,'corps-wheel'),center=make('span',wheel)
  const choices={move:'移动',hold:'原地坚守',withdraw:'撤兵',skill:'战技',auto:'自主作战',follow:'跟随我'}
  let opened=false,speed=.2,sim,selected,moving=false,error=''
  const rings=make('div',layer,'file-pins')
  const cards=new Map()
  let rowsInView=[]
  for(const [kind,text] of Object.entries(choices)){
    const b=button(wheel,text,()=>{
      if(kind==='move'){moving=true;error=''}
      else send(kind,{})
    },'sector '+kind)
    if(kind==='skill'){b.disabled=true;b.title='尚未接入'}
  }
  layer.hidden=launch.hidden=wheel.hidden=true
  function open(){
    if(opened||launch.hidden)return
    opened=true;speed=.2
    hud.classList.add('issuing')
    launch.hidden=true;layer.hidden=false;view(true)
  }
  function deselect(){selected=null;moving=false;error='';wheel.hidden=true}
  function close(){
    if(!opened)return
    deselect();opened=false;layer.hidden=true
    hud.classList.remove('issuing')
    view(false);document.activeElement?.blur()
  }
  function back(){
    if(moving){moving=false;error=''}
    else if(selected)deselect()
    else close()
  }
  function send(kind,point){
    if(!sim.issueCompany(kind,point,selected)){error=kind==='move'?'此处无法布阵':'无法传令';return}
    deselect();save()
  }
  function place(p){
    if(!p)return
    const row=rowsInView.find(r=>r.positions.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<.95))
    if(row){
      if(!moving&&row.ready)cards.get(row.number).card.click()
      return
    }
    if(moving)send('move',p)
    else deselect()
  }
  function add(r){
    const pick=()=>{deselect();selected=r.number;speed=Math.min(speed,.2)}
    const card=button(list,'',pick,'corps-card')
    const face=make('i',card),name=make('b',card),intent=make('span',card),spirit=make('em',card)
    const pin=button(layer,'',pick,'unit-flag primary')
    const goal=make('i',layer,'order-goal')
    const entry={card,face,name,intent,spirit,pin,goal}
    cards.set(r.number,entry)
    return entry
  }
  function update(game,rows){
    sim=game;launch.hidden=opened||!rows
    if(!rows)return close()
    if(!opened)return
    for(const [i,b] of [...clock.children].entries())b.classList.toggle('primary',speed===speeds[i])
    if(selected&&!rows.some(r=>r.number===selected&&r.ready))deselect()
    rowsInView=rows
    const occupied=[]
    let n=0
    for(const r of rows){
      const {pin,face,name,intent,spirit,card,goal}=cards.get(r.number)??add(r)
      const active=selected===r.number
      card.hidden=r.own
      card.disabled=pin.disabled=!r.ready
      pin.classList.toggle('self',r.own)
      if(active||!selected&&(r.pending||r.manual)){
        for(const a of r.positions){
          const [x,y,z]=project(a.x,a.z,.09)
          if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>1)continue
          const ring=rings.children[n++]??make('i',rings)
          ring.style.left=(1+x)*50+'%';ring.style.top=(1-y)*50+'%'
        }
      }
      card.classList.toggle('selected',active)
      if(face.dataset.leader!==r.leader){
        face.dataset.leader=r.leader
        const portrait=portraits?.[r.leader]??Object.values(portraits??{}).find(p=>p.names.includes(r.name))
        face.style.backgroundImage=portrait?'url('+portrait.url+')':''
        face.textContent=portrait?'':arms[r.arm]
      }
      goal.hidden=true
      if(r.goal&&(!selected||active)){
        const [x,y,z]=project(r.goal.x,r.goal.z,.15)
        goal.hidden=Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>1
        goal.style.left=(1+x)*50+'%';goal.style.top=(1-y)*50+'%'
        goal.classList.toggle('pending',r.pending)
      }
      name.textContent=r.name+(r.replaced?' · 代领':'')+'　'+r.count+'人'
      const task=r.order==='escort'?'跟随主将':r.manual==='move'?'移动':tasks[r.order]??r.order
      intent.textContent=active&&(error||(moving?'点地移动':''))||
        (r.x==null?'队长不在阵中':r.scattered?'混乱 · 整队':task+(r.pending?' · '+verbs[r.incoming]+'传令中':''))
      spirit.style.width=Math.max(0,Math.min(100,r.spirit))+'%'
      const [x,y,z]=r.x==null?[2,2,2]:project(r.x,r.z,2.35)
      const visible=Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<=1
      const left=Math.max(30,Math.min(92,(1+x)*50))
      let top=(1-y)*50
      for(const p of occupied.slice().sort((a,b)=>b.top-a.top)){
        if(Math.abs(left-p.left)<13&&Math.abs(top-p.top)<5)top=p.top-5
      }
      pin.hidden=!visible||x<-.55||top<11||top>97
      if(!pin.hidden)occupied.push({left,top})
      pin.textContent=(r.own?'我　':'')+r.name+'　'+arms[r.arm]+' '+r.count
      pin.style.setProperty('--morale',r.spirit+'%')
      pin.style.left=left+'%';pin.style.top=top+'%'
      if(active){
        wheel.hidden=moving
        center.textContent=error||(r.name===r.label?r.label:r.name+'\n'+r.label)
        wheel.style.left=(visible&&x>.15?40:78)+'%'
        wheel.style.top='49%'
      }
    }
    while(rings.children.length>n)rings.lastChild.remove()
  }
  return {open,close,back,place,update,layer,get available(){return !launch.hidden},
    get active(){return opened},get speed(){return opened?speed:1}}
}

// Ford 04, L06/L07 captain branch. Never enumerate or address another file.
const verbs={move:'移动',follow:'跟随',charge:'冲锋',hold:'坚守',withdraw:'撤兵',auto:'自主作战'}
const tasks={form:'整队',advance:'推进',hold:'原地坚守',escort:'跟随队长',withdraw:'撤至后阵',charge:'冲锋',rescue:'回援',cover:'掩护',flank:'侧进',regroup:'归阵'}
const arms={spear:'枪',bow:'弓',horse:'骑',gun:'铁炮'}
export function companyCommand({hud,make,view,project,portraits,save}){
  const button=(parent,text,click,css='')=>{
    const b=make('button',parent,'paper-button '+css,text)
    b.type='button';b.onclick=click
    return b
  }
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
    info=enabled?game.companyStatus?.():null
    launch.hidden=opened||!info?.nearby
    if(!opened)return
    if(!info?.nearby)return close()
    title.textContent='队将　'+info.name+'　'+info.count+' 人'
    name.textContent=arms[info.arm]+info.label+'　士气 '+info.spirit
    intent.textContent=info.manual?'已接令　·　'+(info.manual.kind==='move'?'移动':tasks[info.order]):tasks[info.order]
    const t=Math.floor(front.t),pad=n=>String(n).padStart(2,'0')
    clock.textContent=(paused?'暂停':'行进中 ¼')+'　'+pad(Math.floor(t/60))+':'+pad(t%60)
    flag.textContent=info.name+'　'+info.count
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
    if(action==='back'||action==='menu')return back()
    const list=[...layer.querySelectorAll('button')].filter(b=>b.getClientRects().length)
    const i=list.indexOf(document.activeElement)
    if(action==='ok')return (i<0?done?list.at(-1):footer.firstChild:list[i])?.click()
    if(['north','south','east','west','up','down','right','left'].includes(action)){
      const d=['north','west','up','left'].includes(action)?-1:1
      list[i<0?0:(i+d+list.length)%list.length]?.focus()
    }
  }
  return {open,close,update,place,back,input,get active(){return opened},
    get speed(){return opened?paused?0:.25:1},get available(){return !launch.hidden}}
}

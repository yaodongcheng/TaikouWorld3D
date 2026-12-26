import {labels,shape,gearFor,unpack,makeKit,order,stances} from '../../src/combat/armory.mjs'

const cached=new Map()
function loadPack(catalog,key){
  if(cached.has(key))return cached.get(key)
  const job=new Promise((ok,fail)=>{
    const s=document.createElement('script')
    s.src='arsenal/'+key+'.js'
    s.onerror=()=>{s.remove();fail(Error('动作包缺失，请重新构建'))}
    s.onload=async()=>{
      s.remove()
      try{
        const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(s.bank):Uint8Array.from(atob(s.bank),v=>v.charCodeAt(0))
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
        ok(unpack(catalog.groups[key],new Float32Array(await new Response(stream).arrayBuffer())))
      }catch(e){fail(e)}
    }
    document.head.append(s)
  })
  cached.set(key,job)
  if(cached.size>3)cached.delete(cached.keys().next().value)
  job.catch(()=>cached.delete(key))
  return job
}

const skin=`
:host{position:fixed;inset:0;display:block;z-index:9999;color:#f0e3cb;font:15px/1.5 "Microsoft YaHei",sans-serif;background:linear-gradient(90deg,#0d101400 35%,#0d1014aa 70%),linear-gradient(0deg,#06090de8,transparent 28%);--gold:#e1b77c;pointer-events:auto}
*{box-sizing:border-box}
h1,h2{font-family:STKaiti,KaiTi,serif;font-weight:500;margin:0;letter-spacing:.14em}
h1{font-size:clamp(24px,2.2vw,42px)}
h2{font-size:clamp(21px,2vw,36px);text-shadow:0 2px 8px #000}
aside{position:absolute;right:0;top:0;height:100%;width:clamp(420px,37vw,700px);padding:2.2vh 2.2vw 2.5vh;background:linear-gradient(109deg,#171717f2,#0a1016f7);border-left:1px solid #cbab7159;display:flex;flex-direction:column;gap:1.2vh;box-shadow:-14px 0 60px #0005}
header,.row{display:flex;gap:8px;align-items:center}
header{justify-content:space-between;padding-bottom:1vh;border-bottom:1px solid #b6996280}
small{color:#cfb88f;font-size:13px}
button,select,input{font:inherit;color:inherit;background:#ffffff08;border:1px solid #c5a87540;min-width:0;padding:7px 12px;border-radius:1px;cursor:pointer}
button:hover,button:focus-visible,button[aria-pressed=true]{background:#7c412a88;border-color:var(--gold);color:#ffe1a0}
input{cursor:text}input[type=range]{padding:0;accent-color:var(--gold);cursor:pointer}
select{color:#e6ceb0;background:#1f2021}
.row>*{flex:1}.row .wide{flex:2}
#list{flex:1;min-height:0;overflow:auto;scrollbar-color:#957856 #0002}
#list button{display:grid;grid-template-columns:54px 1fr 68px;text-align:left;gap:7px;width:100%;align-items:center;padding:10px 8px;border:0;border-bottom:1px solid #ffe7b616;background:none}
#list button:hover{background:#b18c5e1f}
#list button[aria-pressed=true]{background:linear-gradient(90deg,#a34b29b0,#8c502e22);box-shadow:inset 3px 0 var(--gold)}
#list b{font-weight:400;text-align:right;color:#c6baab;font-size:13px}
#list span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#apply{background:#ad592b;color:#fff2d2;border-color:#ecbc78;width:100%}
#apply:disabled{filter:grayscale(1);opacity:.58;cursor:default}
#foot{position:absolute;bottom:4%;left:3.6vw;width:min(52vw,calc(93vw - 420px));text-shadow:0 1px 4px #000}
#track{width:100%} #foot button{background:#131517ca;padding:5px}
#drag{position:absolute;inset:0 38% 22% 0;cursor:grab;touch-action:none}
#source{position:absolute;left:3.6vw;top:5%;font-size:15px;color:#e8d0a7;text-shadow:0 1px 4px black}
#status{color:#ffe5b0;min-height:1.4em}
@media(max-height:720px){:host{font-size:13px}button,input,select{padding:4px 7px}aside{gap:5px}small{font-size:12px}}
@media(max-width:880px){aside{width:46vw;padding:10px}#foot{width:48vw}.row{gap:2px}button,input,select{padding:4px}#list button{grid-template-columns:40px 1fr}#list b{display:none}}
`
export function createRack(catalog,w,{open,close,equip}){
  const host=document.createElement('div')
  host.id='armory'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML='<style>'+skin+'</style>'+`
  <div id="drag"></div><div id="source"></div>
  <section id="foot">
    <small id="code"></small><h2 id="title"></h2><div id="status"></div>
    <input type="range" id="track" aria-label="动作帧" min="0" max="1" value="0">
    <div class="row"><button id="play">暂停 X</button><button id="prev">前一帧</button><button id="next">后一帧</button><button id="speed">1 ×</button><small id="frame"></small></div>
  </section>
  <aside>
    <header><h1>兵器研习</h1><small>全录 · 2,524 式</small><button id="exit">返回 B</button></header>
    <div class="row"><button id="back">LB ‹</button><select class="wide" id="group" aria-label="兵器"></select><button id="forward">› RB</button></div>
    <div class="row" id="stance"></div>
    <div class="row"><input id="query" class="wide" placeholder="搜动作、武技或编号"><select id="kind" aria-label="动作类别"></select></div>
    <small id="count"></small><div id="list"></div>
    <div class="row"><button id="partner"></button><button id="reset">恢复常规切磋</button></div>
    <button id="apply"></button>
    <small>上下选式　左右切段　LT / RT 翻页　右杆转身与缩放<br>拖动转身　滚轮缩放　空格暂停　逗号 / 句号逐帧　B / Esc 返回</small>
  </aside>`
  const $=id=>root.getElementById(id)
  const keys=Object.keys(labels)
  for(const k of keys)$('group').add(new Option(labels[k],k))
  const actor={...w.player,x:0,z:1,zoom:1,yaw:-.68,orbit:-.68,lift:0,air:0,uploaded:-1,poseVersion:0,studyGear:'none',kamaRig:null}
  let key='katana',stance=2000,passive=true,list=[],selected,pack,clip,frame=0,rate=1,playing=true,token=0,held=0
  function choose(row){
    selected=row;frame=0;clip=row&&pack?.get(row[0])
    $('apply').disabled=!clip||!shape[key]
    $('apply').textContent=shape[key]?'装备'+labels[key]+' · '+stances[stance]+'，重新开练  A / Enter':'仅试播 · 未接入对打'
    $('partner').textContent=(passive?'师范只陪练':'师范会还击')+'  Y'
    $('status').textContent=pack?'':'正在加载动作包…'
    $('title').textContent=row?row[6]:'没有匹配的动作'
    $('code').textContent=row?[labels[key],row[4],row[5],'P'+row[2]+' / '+row[0],row[7]].filter(Boolean).join('　'):''
    $('source').textContent='剑术道馆　/　'+(row&&['katana','dual','yari','odachi'].includes(gearFor(key,row))?'本地刀枪网格 · 按握点缩放':'练习外形')+'　/　原地试播'
    if(clip){
      if(clip.weapon)$('source').textContent='剑术道馆　/　锁镰 P1400 · 33 骨　/　原地试播'
      $('track').max=clip.n-1
      $('status').textContent=(row[8]||'')+(shape[key]?(['普攻','强攻击','移动攻击','武技'].includes(row[5])?'　LT 可试招':'　LT 仅演示动作'):'')
      actor.studyGear=gearFor(key,row)
      actor.kamaPack=key==='kama'?pack:null
      if(!actor.kamaPack)actor.kamaRig=null
      w.study=actor
    }else if(!row)$('status').textContent='清除筛选或更换关键词'
    for(const el of $('list').children){
      const active=!!row&&Number(el.dataset.id)===row[0]
      el.setAttribute('aria-pressed',active)
      if(active)el.scrollIntoView({block:'nearest'})
    }
    tick(0)
  }
  function render(id){
    $('stance').replaceChildren()
    for(const n of order){
      const b=document.createElement('button')
      b.textContent=stances[n];b.setAttribute('aria-pressed',n===stance)
      b.onclick=()=>switchStance(n);$('stance').append(b)
    }
    $('stance').style.display=shape[key]?'flex':'none'
    const q=$('query').value.trim().toLowerCase(),cat=$('kind').value
    list=catalog.groups[key].filter(r=>(!cat||cat===r[5])&&(!q||[r[0],...r.slice(3,9)].join(' ').toLowerCase().includes(q)))
    if(shape[key]&&!q)list=list.filter(r=>!Object.values(stances).includes(r[4])||r[4]===stances[stance])
    const score=r=>shape[key]?(r[4]===stances[stance]?0:r[4]?30:15)+(['普攻','强攻击','武技','待机','移动','防御'].indexOf(r[5])+7)%7:0
    list.sort((a,b)=>score(a)-score(b))
    $('count').textContent=labels[key]+'　·　'+list.length+' / '+catalog.groups[key].length+' 条'
    $('list').replaceChildren()
    for(const r of list){
      const b=document.createElement('button')
      b.dataset.id=r[0]
      b.innerHTML='<small></small><span></span><b></b>'
      b.children[0].textContent=r[0]
      b.children[1].textContent=[r[4],r[6]].filter(Boolean).join(' · ')
      b.children[2].textContent=(r[1]/60).toFixed(2)+' 秒'
      b.onclick=()=>{
        const n=order.find(n=>stances[n]===r[4])
        if(shape[key]&&n&&n!==stance){stance=n;render(r[0])}
        else choose(r)
      }
      $('list').append(b)
    }
    choose(list.find(r=>r[0]===id)??list[0])
  }
  async function group(k,id){
    const serial=++token
    // Keep both chain grips in view on first selection. Preserve manual orbit.
    if(k==='kama'&&actor.orbit===-.68)actor.orbit=.47
    else if(k!=='kama'&&actor.orbit===.47)actor.orbit=-.68
    key=k;pack=null;$('group').value=k;$('query').value=''
    $('kind').replaceChildren(new Option('全部类别',''))
    for(const cat of new Set(catalog.groups[k].map(r=>r[5])))$('kind').add(new Option(cat,cat))
    render(id??stance+100)
    try{
      const data=await loadPack(catalog,k)
      if(serial!==token)return
      pack=data;choose(selected)
    }catch(e){if(serial===token)$('status').textContent=e.message}
  }
  function switchStance(n){
    if(!shape[key])return
    stance=n;$('query').value='';render(n+100)
  }
  function change(n){group(keys[(keys.indexOf(key)+n+keys.length)%keys.length])}
  function shift(n){switchStance(order[(order.indexOf(stance)+n+3)%3])}
  function move(n){
    if(!list.length)return
    const row=list[(list.indexOf(selected)+n+list.length*10)%list.length]
    $('list').querySelector('[data-id="'+row[0]+'"]').click()
  }
  function tick(dt){
    if(!clip)return
    if(playing)frame=(frame+dt*60*rate)%clip.n
    const f=Math.floor(frame)
    actor.studyClip=clip;actor.studyFrame=frame
    actor.duelPose=clip.data.subarray(392*f,392*(f+1))
    actor.poseVersion++
    $('track').value=f;$('frame').textContent=(f+1)+' / '+clip.n
  }
  function setPlay(v){playing=v;$('play').textContent=v?'暂停 X':'播放 X'}
  function seek(n){setPlay(false);if(clip)frame=(Math.floor(frame)+n+clip.n)%clip.n;tick(0)}
  function dispose(){token++;host.remove();w.study=null;w.player.uploaded=-1}
  const actions={
    exit(){dispose();close()},
    reset(){dispose();equip(null)},
    apply(){
      if(!clip||!shape[key])return
      const kit=makeKit(catalog,key,pack,stance,clip.id,passive)
      dispose();equip(kit)
    },
    partner(){passive=!passive;$('partner').textContent=(passive?'师范只陪练':'师范会还击')+'  Y'},
    back:()=>change(-1),forward:()=>change(1),play:()=>setPlay(!playing),
    prev:()=>seek(-1),next:()=>seek(1),
    speed(){rate=rate===1?.5:rate===.5?.25:1;$('speed').textContent=rate+' ×'}
  }
  for(const [id,fn] of Object.entries(actions))$(id).onclick=fn
  $('group').onchange=e=>group(e.target.value)
  $('kind').onchange=$('query').oninput=()=>render()
  $('track').oninput=e=>{frame=+e.target.value;seek(0)}
  const zoom=delta=>{actor.zoom=Math.min(2.4,Math.max(.62,actor.zoom+delta))}
  $('drag').onwheel=e=>{e.preventDefault();zoom(e.deltaY*.001)}
  $('drag').onpointerdown=e=>e.target.setPointerCapture(e.pointerId)
  $('drag').onpointermove=e=>{if(e.buttons)actor.orbit+=e.movementX*.012}
  function keydown(e){
    if(e.type!=='keydown'||e.isComposing)return
    const k=e.code
    if(e.repeat&&['Enter','F2','Escape','Space'].includes(k))return
    if(k==='Escape'||k==='F2'){e.preventDefault();actions.exit();return}
    if(root.activeElement===$('query')&&k!=='Enter')return
    if(root.activeElement?.tagName==='SELECT'&&k.startsWith('Arrow'))return
    const fn=({Enter:actions.apply,Space:actions.play,ArrowUp:()=>move(-1),ArrowDown:()=>move(1),
      ArrowLeft:()=>shift(-1),ArrowRight:()=>shift(1),KeyQ:actions.back,KeyE:actions.forward,
      PageUp:()=>move(-8),PageDown:()=>move(8),Comma:actions.prev,Period:actions.next,KeyY:actions.partner})[k]
    if(fn){e.preventDefault();fn()}
  }
  return {
    get visible(){return host.isConnected},dispose,keydown,
    show(){
      open()
      const kit=w.player.kit
      if(kit){stance=kit.stance;passive=kit.passive}
      w.study=actor
      document.body.append(host)
      if(!kit&&!selected&&new URLSearchParams(location.search).get('armory')==='kama')group('kama',2000)
      else group(kit?.key??key,kit?.special.id??selected?.[0])
    },
    poll(dt,d,press){
      tick(dt)
      if(!d)return
      if(Math.abs(d.axes[3])>.15)zoom(d.axes[3]*dt)
      actor.orbit+=Math.abs(d.axes[2])>.15?d.axes[2]*dt*3:0
      const cmd=[actions.apply,actions.exit,actions.play,actions.partner,actions.back,actions.forward,
        ()=>move(-8),()=>move(8),actions.exit,actions.apply,actions.speed,null,()=>move(-1),()=>move(1),()=>shift(-1),()=>shift(1)]
      const index=cmd.findIndex((fn,i)=>fn&&press(i))
      if(index>=0)cmd[index]()
      const dir=Math.abs(d.axes[1])>.6?Math.sign(d.axes[1]):0
      if(dir&&dir!==held)move(dir)
      held=dir
    }
  }
}

// Opt-in campaign review only. Other builds keep their original visit handler.
function installVisitReview({desk,travel,reset,releaseKeys}){
  const def=__RALLY_DATA__
  const panel=document.createElement('div')
  panel.id='rally'
  document.body.append(panel)
  let pending=null,frame=null,receipt=null,run=null
  const layout=new URLSearchParams(location.search).get('layout')==='lane'?'lane':'kiyosu'
  const storageKey=def.id+'@'+def.version+':'+layout
  const site=id=>desk.roster[id-1]
  function button(label,run){
    const b=document.createElement('button')
    b.textContent=label;b.onclick=run;panel.append(b)
  }
  function label(v){
    panel.replaceChildren()
    const title=document.createElement('strong')
    title.textContent='清洲急递　·　'+v
    panel.append(title)
  }
  function choose(){
    pending=null
    label(layout==='lane'?'丁字街':'直街')
    button(layout==='lane'?'换直街':'换丁字街',()=>location.search=layout==='lane'?'':'?layout=lane')
    for(const [key,r] of Object.entries(def.roles))button(r.name+'　·　'+site(r.site).name,()=>{
      receipt=null
      try{sessionStorage.removeItem(storageKey)}catch{}
      pending=key
      if(travel.arrived===r.site){arrive(site(r.site));return}
      const order=travel.go(null,site(r.site))
      if(!order){choose();return}
      travel.fastForward(order)
      label('行往'+site(r.site).name)
      button('取消参战',choose)
    })
  }
  function arrive(s){
    desk.show(s)
    if(!pending||s.id!==def.roles[pending].site){
      if(pending)choose()
      else if(s.id===82&&receipt?.ready){label('先队抵达鸣海');button('重演',choose)}
      return
    }
    label(s.name+' · '+def.roles[pending].name)
    button('进入战场',()=>enter(pending))
    button('换人',choose)
  }
  function enter(role){
    if(frame||travel.arrived!==def.roles[role].site)return choose()
    releaseKeys()
    desk.suspended=true;travel.stopClock()
    frame=document.createElement('iframe')
    run=crypto.randomUUID()
    frame.src='./sortie.html?role='+role+'&layout='+layout+'&run='+run
    frame.title=def.title
    frame.onload=()=>frame?.contentWindow.focus()
    $('interior').append(frame);$('interior').hidden=false;$('leave').hidden=true
    panel.hidden=true
  }
  function exit(result){
    const role=pending
    frame.remove();frame=null;desk.suspended=false
    $('interior').hidden=true;panel.hidden=false
    if(!result){arrive(site(def.roles[role].site));reset(9,site(def.roles[role].site));return}
    const finish=site(result.site)
    receipt={...result,...def.outcomes[result.code],run,layout}
    if(run)try{sessionStorage.setItem(storageKey,JSON.stringify(receipt))}catch{}
    present(role,finish)
  }
  function present(role,finish){
    pending=null
    const target=travel.landing(finish)
    travel.resume({...target,id:finish.id})
    reset(9,finish)
    label(receipt.title+' · '+finish.name)
    const note=document.createElement('p')
    note.textContent=receipt.map+'。'+def.roles[role].name+(receipt.achieved?' · 本职达成':' · 本职未达')
    panel.append(note)
    if(receipt.ready)button('随先队前往鸣海',()=>{
      const order=travel.go(null,site(82))
      if(order){travel.fastForward(order);label('先队已向鸣海出发');button('重演',choose)}
    })
    button('另开一局',choose)
  }
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.data?.kind!=='rally:exit')return
    if(event.data.run!==run||receipt?.run===run)return
    const r=event.data.result
    if(r&&(r.role!==pending||r.key!==def.id+'@'+def.version||!Object.hasOwn(def.outcomes,r.code)||![81,206].includes(r.site)))return
    exit(r)
  })
  addEventListener('keydown',e=>{
    if(frame&&e.key==='Escape'){e.stopImmediatePropagation();frame.contentWindow.focus()}
  },true)
  desk.onArrival=arrive
  // The travel HUD also offers a settlement button. Never send a mission
  // arrival back to the old static Town viewer by mistake.
  const previous=$('enter').onclick
  $('enter').onclick=()=>{
    if(pending&&def.roles[pending].site===desk.selected?.id)return enter(pending)
    if([81,206].includes(desk.selected?.id)){
      choose()
      return
    }
    previous()
  }
  let saved
  try{saved=JSON.parse(sessionStorage.getItem(storageKey))}catch{}
  if(saved?.layout===layout&&saved.key===def.id+'@'+def.version&&Object.hasOwn(def.roles,saved.role)&&
      Object.hasOwn(def.outcomes,saved.code)&&[81,206].includes(saved.site)){
    receipt={...saved,...def.outcomes[saved.code]}
    present(saved.role,site(saved.site))
  }else choose()
}

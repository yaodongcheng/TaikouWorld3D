// Invert the orthographic view along the mouse ray. Search from the
// camera-facing end so a nearer ridge wins over the valley behind it.
function groundPoint(m,sx,sy,ground,maxHeight){
  const det=m[0]*m[5]-m[1]*m[4]
  function sample(z){
    const a=sx-m[12]-m[8]*z,b=sy-m[13]-m[9]*z
    const x=(a*m[5]-b*m[4])/det,y=280-(b*m[0]-a*m[1])/det
    return {x,y,z,valid:x>=0&&y>=0&&x<440&&y<280}
  }
  let hi=maxHeight+.1
  const steps=Math.max(2,Math.ceil(hi/.024))
  for(let i=1;i<=steps;i++){
    let lo=(maxHeight+.1)*(1-i/steps)
    const p=sample(lo)
    if(p.valid&&lo<=ground(p.x,p.y)){
      for(let j=0;j<10;j++){
        const mid=sample((lo+hi)/2)
        if(mid.valid&&mid.z<=ground(mid.x,mid.y))lo=mid.z
        else hi=mid.z
      }
      const {x,y}=sample(lo)
      return {x,y}
    }
    hi=lo
  }
  return null
}

function campaign(gl,cast,terrain,flags,mainRoads,desk,refresh,center){
  const routes=travelRoutes(terrain,flags,desk.roster,mainRoads)
  if(owari){
    const drawMember=travellerModel(gl,cast)
    function drawCompany(actors,{matrix,sun,light}){
      gl.enable(gl.DEPTH_TEST)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      for(const actor of actors){
        drawMember(actor,matrix,actor.z,actor.scale,sun,Math.max(.64,light(actor.x,actor.y,actor.z+actor.scale)))
      }
      gl.disable(gl.DEPTH_TEST)
    }
    return campaignDesk({drawCompany,standardCloth,routes,roster:desk.roster,hash:meta.owariHash,play:meta.owariPlay,refresh,center,pen,standard})
  }
  const trip=journey(routes.landing(desk.roster[80]),routes.afloat),p=trip.actor
  const draw=travellerModel(gl,cast)
  let previous=null,multiplier=1,message='',until=0,following=false
  function follow(on){
    following=on
    $('locate').setAttribute('aria-pressed',String(on))
    $('focusState').textContent=on?'跟随':'聚焦'
  }
  function mapSpeed(){
    if(!desk.career?.column)return trip.speed()
    return p.goal&&!p.paused?p.marchSpeed??0:0
  }
  function report(){
    if(desk.career)p.name=desk.career.name
    const fording=routes.ford(p.x,p.y)
    $('walk').disabled=$('ride').disabled=p.sailing
    $('walk').setAttribute('aria-pressed',!p.sailing&&!p.mounted)
    $('ride').setAttribute('aria-pressed',!p.sailing&&p.mounted)
    $('halt').textContent=p.paused&&(p.goal||p.columnWaiting)?'继续':'暂停'
    $('halt').disabled=!p.goal&&!p.columnWaiting
    $('pace').textContent='×'+multiplier
    let text='点击地面前往 · WASD 移镜 · F 跟随'
    if(p.arrived)text='已抵达 · '+p.arrived.name
    if(p.goal)text=(p.paused?'暂停':'前往')+' · '+p.goal.name+'　'+(trip.eta()/multiplier).toFixed(1)+' 秒'
    if(p.sailing)text=p.goal?'乘船 · '+text:'已泊船 · 点岸上继续行进'
    else if(fording)text=p.goal?'涉水 · '+text:'已抵达 · 浅滩'
    if(performance.now()<until)text=message
    if(desk.career?.column){
      $('walk').disabled=$('ride').disabled=true
      const v=desk.career.column
      text=p.paused?'本队暂停':v.waiting?(v.contact?'本队接战中':'驻军等报中 · 空格暂停'):
        v.arrived?(v.contact?'本队接战':'停军听令'):'随本队自动行军'
    }
    if($('march').textContent!==text)$('march').textContent=text
    desk.onTravel?.(p)
    mapHud?.update(p,mapSpeed(),multiplier,text,performance.now()<until)
    canvas.dataset.traveller=JSON.stringify({x:p.x,y:p.y,mounted:p.mounted,sailing:p.sailing,fording,waterLeft:p.waterLeft,paused:p.paused,
      multiplier,remaining:p.remaining,goal:p.goal?.id??p.goal?.name??null,arrived:p.arrived?.id??p.arrived?.name??null})
  }
  function warn(text){
    message=text;until=performance.now()+2400
    report()
    setTimeout(report,2450)
  }
  function go(point,site){
    if(desk.career?.column)return
    if(site?.chart)return warn('海外航行尚未开放')
    const target=site?routes.landing(site):point
    if(!target||!routes.at(target.x,target.y))return warn('请在建筑外或水面选择目的地')
    const path=routes.plan(p,target)
    if(!path)return warn('未找到通路，请尝试分段前往')
    trip.set(path,{name:site?.name||(routes.afloat(target.x,target.y)?'水上目的地':'目的地'),id:site?.id})
    multiplier=1
    center(p,false)
    follow(true);previous=null;until=0
    report()
    refresh()
    return p.goal
  }
  function fastForward(order){
    if(p.goal!==order||p.paused)return
    multiplier=4
    previous=null
    report();refresh()
  }
  // The career sheet owns the horse slot, including while crossing water.
  let equipmentControlsMount=false
  function equipHorse(on){
    equipmentControlsMount=true
    p.mounted=!!on
    report();refresh()
  }
  function mount(on){
    if(equipmentControlsMount)return
    if(p.sailing)return warn('上岸后自动恢复'+(p.mounted?'骑马':'步行'))
    p.mounted=on
    until=0;report();refresh()
  }
  $('walk').onclick=()=>mount(false)
  $('ride').onclick=()=>mount(true)
  $('halt').onclick=()=>{p.paused=!p.paused;previous=null;report();refresh()}
  $('pace').onclick=()=>{multiplier=multiplier===4?1:multiplier*2;report()}
  $('locate').onclick=()=>{center(p,true);follow(true)}
  $('depart').onclick=()=>go(null,desk.selected)
  function key(e){
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Space'&&(p.goal||p.columnWaiting)){e.preventDefault();$('halt').click()}
    if(e.key.toLowerCase()==='m')mount(!p.mounted)
    if(e.key.toLowerCase()==='f')$('locate').click()
  }
  function tick(now){
    if(desk.suspended){previous=null;return}
    if(desk.career?.column){
      if(previous!==null&&!p.paused&&(!desk.career.column.arrived||desk.career.column.waiting))
        parent.postMessage({type:'life:advance',seconds:clamp((now-previous)/1000,0,.25)*multiplier},'*')
      previous=now
      return
    }
    if(previous!==null&&p.goal&&!p.paused){
      const seconds=clamp((now-previous)/1000,0,.25)*multiplier
      if(desk.career)desk.career.elapsed+=Math.min(seconds,trip.eta())
      trip.advance(seconds,multiplier)
      if(!p.goal)multiplier=1
      report()
      if(!p.goal&&p.arrived?.id&&!document.body.classList.contains('observing')){
        const site=desk.roster[p.arrived.id-1]
        if(desk.onArrival)desk.onArrival(site)
        else desk.show(site)
        refresh()
      }
    }
    previous=now
  }
  function paint({project,sun,light,inspecting,matrix,dist,ground,visible,clean,drawModel}){
    if(!visible)return
    const z=ground(p.x,p.y),[x,y]=project(p.x,p.y,z)
    const unit=innerWidth*25/(36*dist)
    // Shrink the pawn gradually near both ends of the Kiyosu approach.
    // Only presentation changes: grid costs, speed and actor coordinates stay fixed.
    const nearLane=Math.hypot(p.x-240.5,Math.max(0,184.5-p.y,p.y-187.25))
    const tokichiro=document.body.dataset.traveller==='a01_1996'
    const reduction=tokichiro?.88+.19*clamp((unit-62)/90,0,1):1-.4*clamp((1.8-nearLane)/1.21,0,1)*clamp((unit-88)/123,0,1)
    const scale=cast&&!p.sailing?clamp((p.mounted?.222:.254)*unit*reduction,unit<9?8:20,
      inspecting?49:innerHeight*(p.mounted?.142:.213))/unit:
      clamp(.221*unit,unit<9?8:18,55)/unit
    const height=scale*(p.sailing?2.65:p.mounted?3.04:1.92)
    if(!clean&&p.goal&&!desk.career?.column&&$('debugPath').checked){
      pen.save()
      pen.beginPath();pen.moveTo(x,y)
      const stride=p.waterLeft>0?1:Math.max(1,Math.floor(8/unit))
      const sea=new Path2D(),land=new Path2D()
      sea.moveTo(x,y)
      land.moveTo(x,y)
      for(let i=p.next;i<p.path.length;i+=stride){
        const q=p.path[i]
        const [u,v]=project(q.x,q.y,ground(q.x,q.y)+.012)
        pen.lineTo(u,v)
        if(q.sailing){sea.lineTo(u,v);land.moveTo(u,v)}
        else{sea.moveTo(u,v);land.lineTo(u,v)}
      }
      const last=p.path.at(-1)
      const [u,v]=project(last.x,last.y,ground(last.x,last.y))
      pen.lineTo(u,v)
      if(!p.waterLeft)land.lineTo(u,v)
      pen.lineCap='round';pen.lineJoin='round'
      pen.strokeStyle='#311a0bc7';pen.lineWidth=4;pen.stroke()
      pen.strokeStyle='#ffdc80';pen.lineWidth=2;pen.setLineDash([4,6]);pen.stroke(land)
      if(p.waterLeft>0){pen.strokeStyle='#93f6ff';pen.stroke(sea)}
      pen.strokeStyle=last.sailing?'#93f6ff':'#ffdc80'
      pen.setLineDash([])
      pen.beginPath();pen.ellipse(u,v,11,6,0,0,Math.PI*2);pen.stroke()
      pen.fillStyle='#ffd56b';pen.beginPath();pen.moveTo(u,v);pen.lineTo(u,v-26)
      pen.lineTo(u+16,v-21);pen.lineTo(u+2,v-16);pen.lineTo(u+2,v);pen.fill()
      pen.restore()
    }
    if(x<-130||y<-120||x>innerWidth+130||y>innerHeight+230)return
    if(drawModel&&desk.career?.column){
      gl.enable(gl.DEPTH_TEST)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      const co=Math.cos(p.heading),si=Math.sin(p.heading)
      const formation=p.arrived
        ? [[1.45,0],[.4,1.15],[.4,-1.15],[-1.25,1.15],[-1.25,-1.15]]
        : [[1.5,0],[-.6,1.25],[-.6,-1.25],[-2,1],[-2,-1]]
      for(const [along,across] of formation){
        let a=p.x+(co*along-si*across)*scale,b=p.y+(si*along+co*across)*scale
        // Shore-side files fall behind on the road, never stand in the bay.
        if(routes.afloat(a,b)||!routes.at(a,b)){
          const offset=(along>0?2.5:3.7)*scale
          a=p.x-co*offset;b=p.y-si*offset
          if(routes.afloat(a,b)||!routes.at(a,b))continue
        }
        draw({...p,x:a,y:b,company:true,side:desk.career.column.side,commander:across===0?desk.career.column.unit:null,mounted:across===0,
          heading:p.arrived&&across?p.heading-Math.sign(across)*Math.PI/2:p.heading,phase:(p.phase+across+Math.PI*2)%(Math.PI*2)},matrix,ground(a,b),scale*.84,sun,light(a,b,z+scale))
      }
      // Only the forward rank in an already witnessed contact. No hidden column coordinates.
      if(desk.career.column.engaging){
        for(const lane of [-1,0,1]){
          const a=p.x+(co*4-si*lane)*scale,b=p.y+(si*4+co*lane)*scale
          if(routes.afloat(a,b)||!routes.at(a,b))continue
          draw({...p,x:a,y:b,company:true,side:desk.career.column.enemySide,mounted:false,heading:p.heading+Math.PI},
            matrix,ground(a,b),scale*.86,sun,light(a,b,z+scale))
        }
      }
      gl.disable(gl.DEPTH_TEST)
    }
    if(drawModel)draw(p,matrix,z,scale,sun,light(p.x,p.y,z+scale))
    if(desk.career?.column?.weather==='rain'){
      const t=performance.now()*.001
      pen.save()
      pen.fillStyle='rgba(35,58,78,.23)'
      pen.fillRect(0,0,innerWidth,innerHeight)
      pen.beginPath()
      for(let i=0;i<460;i++){
        const h=(i*71.749+t*720)%(innerHeight+16)
        const a=(i*91.19+h*.19)%innerWidth
        pen.moveTo(a,h);pen.lineTo(a+2,h+10)
      }
      pen.strokeStyle='rgba(205,226,245,.33)';pen.lineWidth=.9;pen.stroke()
      pen.restore()
    }
    const head=project(p.x,p.y,z+height)[1]
    if(mapHud&&!clean&&!document.body.classList.contains('career')){
      const plate=mapHud.label(p,x,Math.min(y-14,head-4),unit,mapSpeed())
      return {x,y,head:plate?.top??head,plate}
    }
    if(!clean){
      const [u,v]=project(p.x,p.y,z+height)
      const markerY=Math.min(y-20,v-7)
      pen.save();pen.translate(u,markerY)
      pen.shadowBlur=4;pen.shadowColor='#170d03'
      pen.fillStyle='#ffcf63';pen.strokeStyle='#42200b';pen.lineWidth=1.5
      pen.beginPath();pen.moveTo(-7,-8);pen.lineTo(0,0);pen.lineTo(7,-8);pen.lineTo(0,-6);pen.closePath()
      pen.stroke();pen.fill()
      pen.restore()
    }
    return {x,y,head}
  }
  report()
  return {go,fastForward,key,tick,paint,warn,equipHorse,get moving(){return !!p.goal&&!p.paused},
    snapshot(){return {x:p.x,y:p.y,mounted:p.mounted,heading:p.heading,id:p.arrived?.id||0,goal:p.goal,mode:multiplier,paused:p.paused,end:p.path.at(-1)}},
    column(v){
      const dx=v.x-p.x,dy=v.y-p.y
      // Reacquire the player's column when leaving the field and when
      // the report arrives. Free panning between those transitions stays free.
      if(!!v.regroup!==!!desk.career.column.regroup)follow(true)
      const elapsed=v.now-desk.career.column.now
      if(elapsed>0)p.marchSpeed=Math.hypot(dx,dy)*(v.arrival-v.issuedAt)/(32*elapsed)
      p.inColumn=true
      p.columnWaiting=!!v.waiting
      p.phase+=Math.hypot(dx,dy)*24
      p.x=v.x;p.y=v.y
      if(!v.arrived)p.heading=v.heading
      p.arrived=v.arrived?{name:v.siteName}:null
      p.columnStatus=v.postLabel??v.siteName??'本队'
      // The strategic chart is shared across takeovers. Only show a local
      // change to a viewer who knows it, never mutate the source atlas.
      const previous=desk.career.column.receivedSeat
      if(previous?.id&&previous.id!==v.receivedSeat?.id){
        const seat=desk.roster[previous.id-1]
        if(seat?.beforeReceipt){
          Object.assign(seat,seat.beforeReceipt)
          delete seat.beforeReceipt
        }
      }
      if(v.receivedSeat?.id){
        const seat=desk.roster[v.receivedSeat.id-1]
        if(seat&&seat.owner!==v.receivedSeat.owner){
          seat.beforeReceipt??={owner:seat.owner,emblem:seat.emblem,dye:seat.dye}
          seat.owner=v.receivedSeat.owner
          seat.emblem=standard(seat.owner,seat.type)
          seat.dye=seat.emblem.color
        }
      }
      p.goal=v.arrived?null:{name:'本队'}
      desk.career.column=v
      report();refresh()
    },
    resume(v){
      const site=desk.roster[v?.id-1],at=v||routes.landing(desk.roster[80])
      Object.assign(p,{x:at.x,y:at.y,heading:at.heading||0,mounted:!!at.mounted,
        sailing:routes.afloat(at.x,at.y),path:[],next:0,waterLeft:0,remaining:0,paused:false,goal:null,
        arrived:site?{name:site.name,id:site.id}:null})
      previous=null;multiplier=1;until=0;follow(false)
      if(v?.goal&&v.end){go(v.end,desk.roster[v.goal.id-1]);p.paused=v.paused;multiplier=v.mode}
      report();refresh()
    },
    // HUD reads the planned turns without copying the route into the saved game.
    get survey(){return {terrain,mainRoads,flags}},
    landing:routes.landing,
    get course(){return {points:p.path,next:p.next,sailing:p.sailing,ford:routes.ford(p.x,p.y)}},
    get arrived(){return p.arrived?.id},
    get focus(){return following?p:null},
    resumeFollow(){follow(true)},
    stopClock(){previous=null},detach(){if(following)follow(false)}}
}
if(typeof module!=='undefined')module.exports=groundPoint

// The parent keeps the running chronicle. This view only supplies route progress
// and the player's explicit entry intent; no save access, polling or redirects.
function connectCareerMap(desk,travel,inspect){
  const post=(type,data={})=>parent.postMessage({type,...data},'*')
  function receive(event){
    if(event.source!==parent||event.data?.type!=='life:route')return
    window.removeEventListener('message',receive)
    const route=event.data.route
    const from=desk.roster[route.from-1],to=desk.roster[route.to-1]
    // A mobilized unit is located by world coordinates. Its home need
    // not be a settlement on the player's town travel menu.
    if(!route.column&&(!from||!to))return
    const start=route.column??route.position??{...travel.landing(from),id:from.id,mounted:route.mounted}
    desk.career=route
    travel.resume(start)
    travel.equipHorse(route.mounted)
    const account=$('account')
    function accountForActor(){
      account.title=route.name+' · 私财 '+route.money+' 贯 · 兵粮 '+route.rice+' 石'
      for(const value of account.querySelectorAll('[data-stat]')){
        const key=value.dataset.stat
        if(key==='mount')continue
        const n={coins:route.money,provisions:route.rice,company:route.column?.count??1}[key]
        if(n==null)value.style.visibility='hidden'
        else value.querySelector('b').textContent=n
      }
      $('travelInfo').querySelector('small').textContent=account.title
    }
    accountForActor()
    $('datePlate').lastElementChild.textContent=route.date
    $('travelKeys').textContent='点击地面前往 · WASD 移镜 · F 跟随 · 空格暂停'
    $('walk').disabled=$('ride').disabled=true
    const entry=$('enter')
    if(route.column){
      const lock=()=>{entry.style.visibility='hidden';$('depart').style.display='none'}
      desk.onSelection=desk.onTravel=lock
      lock()
      $('travelKeys').textContent='WASD 移镜 · F 跟随 · 空格暂停'
      const fit=account.querySelector('[data-stat="company"] b')
      window.addEventListener('message',e=>{
        if(e.source!==parent||e.data?.type!=='life:column')return
        const {column,date,actor,name,money,rice}=e.data
        if(actor&&(actor!==route.actor||money!==route.money||rice!==route.rice)){
          Object.assign(route,{actor,name,money,rice})
          accountForActor()
        }
        if(fit&&fit.textContent!==String(column.count))fit.textContent=column.count
        if(date&&date!==route.date){
          route.date=date
          $('datePlate').lastElementChild.textContent=date
        }
        travel.column(column)
      })
      travel.column(route.column)
      $('locate').click()
      post('life:ready')
      return
    }
    function canEnter(){
      const id=travel.arrived
      return id===desk.selected?.id&&(id===to.id||id===from.id)
    }
    function selection(){
      const arrived=canEnter()
      entry.style.visibility=arrived?'':'hidden'
      $('depart').style.display=arrived?'none':''
    }
    let previous=''
    function publish(enter){
      const position=travel.snapshot()
      const key=[Math.floor(route.elapsed*4),position.paused,position.id,position.goal?.id,position.mode].join('/')
      if(!enter&&previous===key)return
      previous=key
      post('life:position',{actor:route.actor,position,elapsed:route.elapsed,enter})
    }
    desk.onSelection=selection
    desk.onTravel=()=>{
      $('walk').disabled=$('ride').disabled=true
      selection()
      publish()
    }
    entry.onclick=()=>{if(canEnter())publish(travel.arrived)}
    if(start.goal)travel.resumeFollow()
    else if(start.id===to.id)desk.show(to)
    else inspect(to)
    selection()
    post('life:ready')
  }
  window.addEventListener('message',receive)
  post('life:request')
}

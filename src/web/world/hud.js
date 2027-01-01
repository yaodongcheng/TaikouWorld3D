// Atlas coordinates are in the supplied 1920 x 1080 reference. Each control
// has its own hit area. No scene pixels are used as a map background.
let mapHud
async function loadMapHud(){
  const atlas=__HUDATLAS__
  if(!atlas)return
  const source=new Image()
  source.src=atlas.image
  await source.decode()
  const frames=atlas.frames
  const paper=atlas.paper?careerRoadInk(source,atlas.paper):null
  function sprite(name){
    if(paper)return paper.icon(name)
    const [x,y,w,h]=frames[name]
    const piece=document.createElement('canvas')
    piece.width=w;piece.height=h
    piece.className='hudSprite'
    piece.setAttribute('aria-hidden','true')
    const context=piece.getContext('2d')
    // Floating emblems sit over arbitrary terrain, unlike the backed toolbar.
    if(name==='eye'){
      context.ellipse(9,6.5,8.4,5.85,0,0,Math.PI*2)
      context.clip()
    }else if(name==='mount'){
      context.clip(new Path2D('M7 9 8 4 11 1 18 4 25 5 30 10 34 16 32 19 Q24 12 17 17 L25 20 26 29 22 33 22 27 15 32 10 32 12 27 3 20 1 12 7 11 12 15 14 12Z'))
    }
    context.drawImage(source,x,y,w,h,0,0,w,h)
    return piece
  }
  const pieces=Object.fromEntries(Object.keys(frames).map(name=>[name,sprite(name)]))
  const template=$('mapHudTemplate').content
  document.body.insertBefore(template,$('interior'))
  const hud=$('mapHud'),info=$('travelInfo'),ledger=$('ledger')
  const controls={}
  for(const parent of hud.querySelectorAll('.hudGroup')){
    const [left,top]={quick:[0,980],clockBar:[753,1011],ledger:[1382,951]}[parent.id]
    for(const el of parent.querySelectorAll('[data-piece],[data-stat]')){
      const name=el.dataset.piece||el.dataset.stat,[x,y,w,h]=frames[name]
      controls[name]=el
      el.style.left=(x-left)+'px'
      el.style.top=(y-top)+'px'
      if(el.dataset.stat){
        const value=document.createElement('b')
        value.textContent=el.textContent
        el.replaceChildren(pieces[name],value)
      }else{
        el.style.width=w+'px'
        el.style.height=h+'px'
        el.append(pieces[name])
      }
      if(el.title)el.setAttribute('aria-label',el.title)
    }
  }
  const towns=$('directory').querySelector('summary')
  towns.replaceChildren(pieces.towns)
  $('travelModes').append($('walk'),$('ride'))
  document.body.classList.add('warHud')
  const panels=['panel','views','directory','estate']
  function close(){info.hidden=true}
  function popup(id){
    close()
    const el=$(id)
    el.open=!el.open
  }
  function toggleInfo(){
    if(!info.hidden){close();return}
    for(const id of panels)$(id).open=false
    info.hidden=false
  }
  for(const id of panels)$(id).addEventListener('toggle',()=>{if($(id).open)close()})
  $('closeInfo').onclick=close
  $('account').onclick=toggleInfo
  canvas.addEventListener('pointerdown',close)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!info.hidden){close();e.stopImmediatePropagation()}
  },true)
  const actions={
    standards:()=>$('sites').click(), ledgerFlag:()=>$('sites').click(),
    layers:()=>popup('panel'),moon:()=>popup('panel'),hero:()=>$('locate').click(),
    traveller:()=>$($('walk').getAttribute('aria-pressed')==='true'?'ride':'walk').click(),
    purse:toggleInfo,camp:toggleInfo,scroll:()=>popup('directory'),fan:()=>popup('views'),
    keep:()=>$('home').click(),
    pause:()=>{if($('halt').textContent==='暂停')$('halt').click()},
    play:()=>{
      for(let i=0;i<2&&$('pace').textContent!=='×1';i++)$('pace').click()
      if($('halt').textContent==='继续')$('halt').click()
    },
    speed:()=>{$('pace').click();if($('halt').textContent==='继续')$('halt').click()},
    fold:()=>{
      const folded=ledger.classList.toggle('foldedLedger')
      controls.fold.setAttribute('aria-expanded',String(!folded))
      $('account').hidden=folded
    }
  }
  for(const [name,action] of Object.entries(actions)){
    controls[name].onclick=()=>{
      if(action!==toggleInfo)close()
      action()
    }
  }
  function resize(){
    const scale=Math.min(1.5,innerWidth/1550,innerHeight/790,
      Math.max(.75,Math.min(innerWidth/1920,innerHeight/1080)))
    const narrow=innerWidth<1000
    const ratio=narrow?Math.min(.83,innerWidth/970):scale
    document.documentElement.style.setProperty('--hudScale',ratio)
    document.documentElement.style.setProperty('--townScale',Math.max(.56,ratio))
    document.documentElement.style.setProperty('--townTop',Math.round(innerHeight*713.5/1080-52.5*Math.max(.56,ratio))+'px')
  }
  resize()
  addEventListener('resize',resize)
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}
  function update(p,speed,multiplier,text,warning){
    const mode=p.sailing?'乘船':p.mounted?'骑马':'步行'
    const status=p.goal||p.arrived||p.sailing||warning?text:'行旅方式　'+mode
    $('dispatch').classList.toggle('warning',warning)
    write($('dispatch'),status)
    write(controls.mount.lastChild,speed.toFixed(2))
    write($('wayfarer'),mode+'　'+speed.toFixed(2)+' 格/秒　×'+multiplier+
      (p.goal?'　剩余 '+p.remaining.toFixed(1)+' 格':''))
    const state=p.paused||p.inColumn&&p.arrived&&!p.columnWaiting?'pause':
      !p.goal&&!p.columnWaiting?'idle':multiplier===1?'play':'speed'
    if($('clockBar').dataset.state!==state)$('clockBar').dataset.state=state
    const locked=p.sailing||!!p.inColumn
    if(controls.traveller.disabled!==locked)controls.traveller.disabled=locked
    if(p.inColumn)controls.speed.disabled=!!p.arrived
    if(controls.speed.dataset.rate!==String(multiplier)){
      controls.speed.title='行进倍率 ×'+multiplier+' · 点击切换'
      controls.speed.dataset.rate=String(multiplier)
    }
    const title=p.sailing?'上岸后恢复原行旅方式':p.mounted?'下马步行 · M':'骑马上路 · M'
    if(!document.body.classList.contains('campaignHud')&&controls.traveller.title!==title)controls.traveller.title=title
  }
  function label(p,x,y,unit,speed){
    const size=clamp(innerWidth/1920,.73,1.3)
    const height=Math.round(size*24)
    if(y<height*2+18||unit<10)return null
    const top=Math.round(y-height*2.35-4)
    pen.save()
    pen.translate(Math.round(x),top)
    pen.textBaseline='middle'
    pen.shadowColor='#000';pen.shadowBlur=5;pen.shadowOffsetY=2
    pen.lineWidth=3;pen.strokeStyle='#0b1213b0';pen.fillStyle='#bfe3dc'
    pen.font=height+'px KaiTi,STKaiti,serif'
    const name=p.name||'旅人'
    pen.textAlign='center'
    pen.strokeText(name,0,height*1.68);pen.fillText(name,0,height*1.68)
    if(p.inColumn){
      const status=p.paused?'本队暂停':p.columnStatus
      pen.fillStyle='#ffdd94'
      pen.strokeText(status,0,.55*height);pen.fillText(status,0,.55*height)
      pen.restore()
      return {left:x-3*height,right:x+3*height,top:top-2,bottom:y+2}
    }
    pen.drawImage(pieces.mount,-1.53*height,0,height*1.18,height*1.15)
    pen.textAlign='left'
    const amount=p.paused&&p.goal?'暂停':(Math.round(speed*10)/10).toFixed(1)
    pen.strokeText(amount,-.18*height,.55*height);pen.fillText(amount,-.18*height,.55*height)
    pen.restore()
    return {left:x-1.8*height,right:x+1.8*height,top:top-2,bottom:y+2}
  }
  return {pieces,update,label,close,paper}
}

import {createDojoMeters} from './dojo-hud.js'
import {createDojoView} from './dojo-view.js'
import {createDuelEffects} from './dojo-fx.js'
import {createDuel} from '../../src/combat/duel.mjs'
import {createArena,slots} from './arena.js'
import {arts} from './world.js'
import {createAudioMixer} from '@astra/engine/audio'
import {dojoSound} from './dojo-sound.js'
let battle=null
const dojoView=createDojoView()
const combat=(()=>{
  const meters=D.dojoHud&&createDojoMeters(dec(D.dojoHud,Uint8Array))
  let raid=null,autoRack=new URLSearchParams(location.search).has('armory')
  /* FRONT_INPUT */
  const ids=['豪火球','影分身','螺旋丸','千鸟','凤仙火','水龙弹','土流壁','替身术','风遁','黑炎']
  const hues=['#ffa462','#dcd9d1','#86edff','#b9bfff','#ffb574','#87c4ff','#e0ac7b','#d0daa7','#8fe2b7','#d7a3ff']
  const map={...bindings,Space:'evade',KeyZ:'centre',KeyE:'cycle',KeyR:'reset',KeyP:'pause',
    Tab:'mode',Escape:'pause',KeyH:'help',KeyL:'exit',Pad8:'mode',Pad5:'page',Pad1:'cycle',
    Pad12:'art0',Pad15:'art1',Pad13:'art2',Pad14:'art3',Pad10:'art4',ShiftRight:'sprint'}
  const allowed=new Set(['up','down','left','right','sprint','guard','evade','heavy','light','pause','help',
    'play','lock','cycle','centre','mode','exit','reset','page'])
  for(const [code,key] of Object.entries(map))if(!allowed.has(key)&&!key.startsWith('art'))delete map[code]
  slots.forEach((name,i)=>map['Digit'+(i+1)%10]=name)
  const controls=new Controls(map,action)
  const bars=slots.map((id,i)=>{
    const el=document.createElement('div')
    el.style.setProperty('--t',hues[i])
    el.innerHTML='<em></em>'+ids[i]
    $('loadout').append(el);return el
  })
  const objects=new T.Group(),stone=pbr(2,0xc79a76)
  scene.add(objects)
  const duelFx=createDuelEffects(objects)
  const blocks=Array.from({length:8},(_,i)=>box(objects,stone,0,0,0,.82,1,.55))
  const log=new T.Mesh(new T.CylinderGeometry(.21,.26,1.36,10),wood)
  objects.add(log);objects.visible=false
  let ac,mixer,gamepad=false,shake=0,notice='',expiry=0,lastCamera=0,anchor=null,mousePoint=null
  let previousOrigin=null,previousMode=null
  let pointer=null,goal=null,chase=null,dragWalk=false,help=false,wasLocked=false
  const top=()=>battle?.rig.mode==='overhead'
  const worldPos=a=>[a.x,-a.z,1]
  const tracks=new URLSearchParams(location.search).get('sound')==='classic'?null:D.dojoTracks
  let localSound=null
  let dojoLoaded=false,legacyLoaded=false
  function audio(){
    if(!window.AudioContext||!battle)return
    if(!ac){
      ac=new AudioContext();mixer=createAudioMixer(ac,{capacity:12})
    }
    if(battle.duel&&!dojoLoaded){
      // Synchronous PCM registration keeps the first cut audible after starting.
      for(const [key,list] of Object.entries(D.dojoSounds)){
        if(!tracks&&key.startsWith('nioh/'))continue
        mixer.register('dojo/'+key,list.map(data=>{
          const pcm=dec(data,Int16Array),b=ac.createBuffer(1,pcm.length,32000),out=b.getChannelData(0)
          for(let i=0;i<pcm.length;i++)out[i]=pcm[i]/32768
          return b
        }))
      }
      dojoLoaded=true
    }else if(!battle.duel&&!legacyLoaded){
      legacyLoaded=true
      for(const [key,data] of Object.entries(D.sounds)){
        ac.decodeAudioData(dec(data,Uint8Array).buffer).then(b=>mixer?.register(key,[b])).catch(()=>{})
      }
    }
    mixer.unlock()?.catch(()=>{})
  }
  function tell(msg,time=60){notice=msg;expiry=battle.age+time}
  let impulse=0,side=0
  const originalTitle=document.title
  const legacyCues={swing:'blade',hit:'armor',fall:'fall',block:'armor',deflect:'break',cast:'charge',release:'break',
    hurt:'armor',roll:'evade',escape:'evade',stone:'break'}
  // Cue, gain, pitch, voice priority. Contact sounds originate at the point of impact.
  const dojoCues={
    swing:['swing',.42,1,1],hit:['cut',.72,1,2],hurt:['cut',.74,.97,2],pierce:['pierce',.79,.97,2],
    block:['guard',.68,.98,3],deflect:['deflect',1.04,1,4],
    fall:['fall',.46,1,1],roll:['charge',.39,1.04,0],escape:['charge',.36,1.09,0],
    cast:['charge',.22,1,0],release:['swing',.26,.92,1],stone:['chips',.4,.94,1]
  }
  function feedback(event,a,value){
    if(battle.duel)duelFx.feedback(event,a,value)
    if(event==='blade')return
    raid?.feedback(event,value,a)
    const hit=value?.point,hard=value?.heavy||value===true
    const at=hit?[hit.x,-hit.z,hit.y]:worldPos(a)
    if(battle.duel){
      const sound=dojoCues[value?.thrust&&(event==='hit'||event==='hurt')?'pierce':event]
      if(!localSound?.feedback(event,a,value,at,battle.age)&&sound&&!(event==='release'&&value==='rampart')){
        const [cue,volume,pitch,priority]=sound
        const weight=hard&&event!=='deflect'
        mixer?.play('dojo/'+cue,{position:at,volume:volume*(weight?1.12:1),priority,
          pitch:pitch*(weight?.93:1),variation:event==='deflect'?0:.028,group:cue,limit:3})
      }
    }else if(legacyCues[event])mixer?.play(legacyCues[event],{position:at,volume:event==='swing'?.31:hard?.63:.46,
      pitch:hard?.84:event==='block'?1.22:event==='deflect'?1.14:1,limit:3})
    if(['hit','hurt','block','deflect'].includes(event)){
      const spark=event==='deflect'?'deflect':event==='block'?'clash':'touch'
      spells.hit(hit?spark:'strike',hit?at:[a.x,-a.z,1])
      if(hit){
        const axis=value.velocity.clone().normalize()
        side=axis.x*Math.sin(battle.rig.yaw)+axis.z*Math.cos(battle.rig.yaw)
        impulse=top()?0:value.execution?.078:value.result==='break'?.064:value.charged?.058:event==='deflect'?.055:hard?.046:event==='hurt'?.028:.009
      }else shake=Math.max(shake,event==='block'?.035:event==='hurt'?.096:.058)
    }
    if(event==='escape')spells.hit('puff',[a.x,-a.z,.12])
    if(event==='cast')tell(arts[value].title,39)
    if(event==='tired')tell('气力不足',25)
    if(event==='cool')tell('忍术尚未恢复',24)
    if(event==='block')tell('格挡',16)
    if(event==='won'||event==='lost'){releaseMouse()}
  }
  function capture(){
    if(!battle||top()||paused||document.pointerLockElement||battle.phase!=='running')return
    try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
  }
  function releaseMouse(){
    if(document.pointerLockElement===canvas)document.exitPointerLock?.()
    wasLocked=false
  }
  function clear(){
    controls.clear();pointer=goal=chase=anchor=mousePoint=null;dragWalk=false
  }
  function begin(mode='follow',preview=false,direct=false,kit=null){
    const rank=battle?.duel?battle.foes[0].rank:1
    duelFx.clear()
    raid?.dispose();raid=null
    if(!ranks[3])return
    releaseMouse();clear();mixer?.clear()
    paused=false;help=false;shake=expiry=lastCamera=0;screening=false
    previousOrigin=null
    dojoView.reset()
    document.body.classList.remove('clean')
    $('inspector').hidden=$('workshop').hidden=true
    $('panel').textContent='调试　＋'
    document.title=preview?'剑术道馆':'十人战场'
    reset();impulse=0
    const duel=preview?createDuel(clips,D.parents,(pose,a)=>{
      const shot=w.magic.values().next().value
      if(a.ninja&&a.hp&&shot&&(!shot.started||shot.def.payload.dash))castingHands(pose,shot)
    },new URLSearchParams(location.search).get('motion')==='kaykit',tracks):null
    localSound=preview&&tracks?dojoSound(tracks,(cue,opts)=>mixer?.play('dojo/nioh/'+cue,opts)):null
    setHall(preview)
    battle=createArena(w,feedback,duel,rank)
    if(new URLSearchParams(location.search).get("trace")==="1")window.arenaTrace=()=>battle?.trace()
    battle.rig.setMode(mode)
    document.body.classList.add('fight')
    $('foeHUD').replaceChildren(...battle.foes.map(()=>{
      const node=document.createElement('div')
      if(preview)meters.attach(node)
      else node.append(document.createElement('i'))
      return node
    }))
    marker.visible=cursor.visible=destination.visible=false
    camera.fov=50;objects.visible=true
    if(preview){
      if(!direct)battle.prepare()
      if(kit)w.player.kit=kit
      raid=createRaid({tell,leave,audio,restart:(direct=false)=>begin(battle.rig.mode,true,direct,direct?kit:null),
        equip(next){begin('follow',true,true,next);battle.start();audio()},pause(value){
        paused=value;labClock.reset();dojoView.reset()
        if(value)mixer?.pause()?.catch(()=>{})
        else audio()
      }})
    }
    if(raid&&autoRack){autoRack=false;raid.openRack()}
    resize();hudBattle()
  }
  function leave(){
    duelFx.clear()
    raid?.dispose();raid=null
    clear();releaseMouse();mixer?.clear()
    setHall(false)
    objects.visible=false;battle=null
    document.body.classList.remove('fight')
    document.title=originalTitle
    camera.fov=43;angle=0;zoom=1
    reset();choose(0);resize()
  }
  function pause(value){
    paused=value;clear();labClock.reset()
    if(value){releaseMouse();mixer?.pause()?.catch(()=>{})}
    else{help=false;audio();capture()}
  }
  function start(){
    battle.start();pause(false)
  }
  function action(key,phase){
    if(!battle||phase!=='press')return
    if(key==='exit'){leave();return}
    if(key==='mode'){
      goal=chase=anchor=pointer=mousePoint=null;dragWalk=false
      for(const k of ['Mouse0','Mouse1','Mouse2'])controls.change(k,false)
      battle.rig.setMode(top()?'follow':'overhead')
      if(top())releaseMouse();else capture()
      lastCamera=0;focus();return
    }
    if(key==='reset'||(['won','lost'].includes(battle.phase)&&['play','pause'].includes(key))){
      begin(battle.rig.mode);start();return
    }
    if(key==='help'&&battle.phase!=='ready'){help=!help;if(battle.phase==='running')pause(help);return}
    if(battle.phase==='ready'&&key==='play'){start();return}
    if(battle.phase==='ready'){
      if(['play','pause','light','heavy','evade','up','left','right','down'].includes(key)||slots.includes(key)){
        battle.start();help=false;audio();capture()
        if(key==='pause')return
      }else return
    }
    if(battle.phase!=='running')return
    if(key==='pause'||key==='play'&&paused){pause(!paused);return}
    if(paused)return
    if(key==='lock'){battle.lock();return}
    if(key==='cycle'){battle.lock(1);return}
    if(key==='centre'){battle.rig.look(battle.rig.yaw+pi/2-w.player.yaw,0);return}
    if(key.startsWith('art'))key=slots[+key.slice(3)+(controls.down('page')?5:0)]
    if(key==='evade'||key==='heavy'||key==='light'||slots.includes(key)){
      goal=chase=null;dragWalk=false
      battle.order(key,top()&&!gamepad?pointer:null)
    }
  }
  function key(e){
    if(raid)return
    if(!battle||!map[e.code]||e.type==='keydown'&&(e.altKey||e.ctrlKey||e.metaKey))return
    e.preventDefault();gamepad=false
    if(e.repeat)return
    if(e.code==='Escape'&&document.pointerLockElement===canvas&&e.type==='keydown'){
      pause(true);return
    }
    controls.change(e.code,e.type==='keydown')
  }
  function aimAt(e){
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    const ground=ray.ray.intersectPlane(plane,xyz())
    if(!ground)return null
    const enemy=battle.live().filter(a=>[.28,.88,1.44].some(y=>ray.ray.distanceToPoint(xyz(a.x,y,a.z))<.46))
      .sort((a,b)=>camera.position.distanceTo(xyz(a.x,1,a.z))-camera.position.distanceTo(xyz(b.x,1,b.z)))[0]
    return enemy??{x:T.MathUtils.clamp(ground.x,-8.7,8.7),z:T.MathUtils.clamp(ground.z,-4.69,4.73)}
  }
  function mouse(e){
    if(raid)return
    if(!battle)return
    if(e.type==='mouseup'){
      controls.change('Mouse'+e.button,false)
      if(!e.button)dragWalk=false
      return
    }
    if(e.type==='mousemove'){
      if(paused)return
      if(top()){
        mousePoint={clientX:e.clientX,clientY:e.clientY};pointer=aimAt(e)
        if(dragWalk&&pointer&&!pointer.team)goal=pointer
      }else if(battle.phase==='running'&&(document.pointerLockElement===canvas||anchor)){
        if(!battle.target)battle.rig.look(e.movementX*.00265,e.movementY*.0024)
        else battle.rig.look(0,e.movementY*.0024)
      }
      anchor=true
      return
    }
    if(e.target!==canvas)return
    e.preventDefault();gamepad=false
    if(paused||battle.phase==='ready'){start();return}
    if(battle.phase!=='running')return
    audio();capture()
    if(top()){
      mousePoint={clientX:e.clientX,clientY:e.clientY};pointer=aimAt(e)
      if(e.button===0&&pointer){
        if(pointer.team){chase=pointer;goal=null}
        else{dragWalk=true;goal=pointer;chase=null}
        return
      }
    }
    controls.change('Mouse'+e.button,true)
  }
  document.addEventListener('pointerlockchange',()=>{
    if(raid)return
    const active=document.pointerLockElement===canvas
    if(active&&(!battle||top()||paused)){releaseMouse();return}
    if(!active&&wasLocked&&battle&&!top()&&battle.phase==='running')pause(true)
    wasLocked=active
  })
  for(const event of ['mousedown','mouseup','mousemove'])addEventListener(event,mouse)
  addEventListener('keyup',key)
  addEventListener('blur',()=>{if(!raid&&battle?.phase==='running')pause(true)})
  function wheel(e){
    if(raid)return
    e.preventDefault()
    if(battle.target&&!top())battle.lock(Math.sign(e.deltaY))
    else battle.rig.zoom(Math.exp(e.deltaY*.00084))
  }
  function poll(delta){
    if(raid)return raid.poll(delta)
    let pad
    try{pad=Array.from(navigator.getGamepads?.()??[]).find(v=>v?.mapping==='standard')}catch{}
    if(pad?.buttons.some(v=>v.pressed)||pad?.axes.some(n=>Math.abs(n)>.2))gamepad=true
    const [x,y]=controls.poll(pad,delta)
    if(battle&&!paused&&!battle.target)battle.rig.look(x,y)
  }
  function tick(){
    if(raid){
      duelFx.tick()
      const age=battle.age,advanced=raid.tick()
      if(localSound&&battle.age!==age){
        if(!ac&&battle.camp&&navigator.userActivation?.hasBeenActive)audio()
        localSound.step(w.player,battle.age)
        if(!battle.camp)localSound.step(battle.foes[0],battle.age)
      }
      return advanced
    }
    const d=k=>+controls.down(k)
    const [x,y]=battle.rig.move(d('right')-d('left')+controls.stick.x,d('up')-d('down')+controls.stick.z)
    const move={x,z:-y},p=w.player
    if(Math.hypot(x,y)>.08)goal=chase=null
    if(chase&&!chase.hp)chase=null
    const at=chase??goal
    if(at){
      const u=at.x-p.x,v=at.z-p.z,r=Math.hypot(u,v)
      if(r>(chase?1.54:.13)){move.x=u/r;move.z=v/r}
      else if(chase)battle.order('light',chase)
      else goal=null
    }
    if(controls.down('light'))battle.order('light',top()&&!gamepad?pointer:null)
    const before=w.frame
    battle.step({move,guard:d('guard'),sprint:d('sprint'),aim:top()?pointer:null})
    return before!==w.frame
  }
  function view(now=lastCamera){
    const delta=lastCamera?Math.max(0,Math.min(.08,(now-lastCamera)/1000)):0
    lastCamera=now
    const a=dojoView.actor(w.player),t=raid?dojoView.actor(raid.cameraTarget()):battle.target
    const origin=top()?[a.x*(raid?.89:.74),-a.z*(raid?.9:.61),0]:[a.x,-a.z,0]
    // The rig damps toward a constant point over delta. For a moving point
    // sample the interval midpoint so a long frame doesn't pull ahead.
    const prev=previousMode===battle.rig.mode?previousOrigin:null
    previousMode=battle.rig.mode
    previousOrigin=raid&&!paused&&!t?origin:null
    const midpoint=prev&&previousOrigin&&delta>0&&Math.hypot(origin[0]-prev[0],origin[1]-prev[1])<.65
    const aim=midpoint?[(origin[0]+prev[0])*.5,(origin[1]+prev[1])*.5,0]:origin
    const v=battle.rig.step(paused?0:delta,aim,t?[t.x,-t.z,0]:null)
    camera.position.set(v.eye[0],v.eye[2],-v.eye[1])
    if(!paused){shake*=Math.exp(-delta*21);camera.position.y+=Math.sin(now*.16)*shake}
    const fov=(top()?48:52)+Math.min(15,v.shortening*6)+Math.max(0,1.33-camera.aspect)*18
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.lookAt(v.center[0],v.center[2],-v.center[1])
    if(top())impulse=0
    if(!paused&&impulse>.0002){
      camera.translateX(side*impulse);camera.translateZ(impulse*.68);camera.translateY(impulse*.34)
      impulse*=Math.exp(-delta*24)
    }
    if(raid?.browsing()){
      const actor=w.study
      camera.fov=43;camera.updateProjectionMatrix()
      if(actor?.studyClip?.weapon&&actor.studyClip.id!==2000)frameKama(actor,camera)
      else{
        if(actor)actor.yaw=actor.orbit
        const idle=!!actor?.studyClip?.weapon
        const zoom=(actor?.zoom??1)*(idle ? .845 : 1)
        camera.position.set(0,1+.6*zoom,1+4.45*zoom)
        camera.lookAt(1.21*zoom,idle ? .94 : 1.06,1)
      }
    }
    if(raid)hall.view(camera,top()&&!raid.browsing())
    camera.updateMatrixWorld()
    if(raid)duelFx.draw(camera,!raid.browsing())
    if(top()&&mousePoint&&!paused){
      pointer=aimAt(mousePoint)
      if(dragWalk&&pointer&&!pointer.team)goal=pointer
    }
    raid?.view()
    mixer?.listen(worldPos(a),[Math.sin(v.yaw),-Math.cos(v.yaw),0])
  }
  function props(){
    const wall=battle.walls[0],sub=battle.logs[0]
    for(const [i,b] of blocks.entries()){
      b.visible=!!wall
      if(!wall)continue
      const h=(1.34+(i%3)*.17)*Math.min(1,(301-wall.life)/10,wall.life/30)
      const shift=(i%4-1.5)*.79
      b.position.set(wall.x+wall.c*shift,(i<4?.25:.75)*h,wall.z-wall.s*shift)
      b.scale.y=h*.5;b.rotation.y=wall.yaw
    }
    log.visible=!!sub
    if(sub){log.position.set(sub.x,.21+Math.max(0,sub.life-53)*.03,sub.z);log.rotation.z=Math.min(1.57,(75-sub.life)*.069)}
  }
  function posture(el,actor){
    const pressure=100-actor.stamina
    meters.paint(el,actor.maxHp?actor.hp/actor.maxHp:null,pressure/100,actor.action?.name==='broken')
    el.style.setProperty('--pressure',pressure.toFixed(2)+'%')
    el.classList.toggle('critical',pressure>=75)
    el.classList.toggle('broken',actor.action?.name==='broken')
    el.setAttribute('aria-label','架势压力 '+Math.round(pressure)+' / 100')
  }
  function hudBattle(){
    props()
    const a=w.player,mode=top(),phase=battle.phase,ready=phase==='ready',done=phase==='won'||phase==='lost'
    const count=battle.foes.length-battle.live().length
    $('hpText').textContent=a.hp+' / 150'
    $('lifeBar').style.width=a.hp/1.5+'%';$('kiBar').style.width=battle.stamina+'%'
    $('condition').textContent=['气力 '+Math.floor(battle.stamina),battle.substitute?'替身待命':'',battle.guard?'防御':'',
      ...Array.from(a.status.values(),v=>names[v.id])].filter(Boolean).join('　')
    $('redEdge').style.opacity=(a.injury??0)/22
    $('defeated').textContent='击破　'+count+' / '+battle.foes.length
    $('viewMode').textContent=(mode?'俯视':'第三人称')+'　·　Tab 切换　'+(battle.target?'已锁定':'')
    $('notice').textContent=!done&&battle.age<expiry?notice:''
    if(raid)raid.hud()
    else{
    const buttons=gamepad?['↑','→','↓','←','LS','RB↑','RB→','RB↓','RB←','RB LS']:null
    for(const [i,b] of bars.entries()){
      const wait=battle.cool[i]
      b.firstChild.textContent=wait?(wait/60).toFixed(1)+'s':buttons?.[i]??String((i+1)%10)
      b.classList.toggle('cool',!!wait)
    }
    $('moveGuide').textContent=gamepad?'左摇杆移动　右摇杆转镜　X / Y 攻击　A 翻滚　LB 防御　RS 锁定　B 换敌　View 切视角':
      (mode?'左键移动 / 追击　右键重击　指向施术':'左键轻击　右键重击　鼠标转镜')+'　WASD 移动　空格翻滚　Q 防御　F 锁定　E 换敌　H 帮助'
    cursor.visible=mode&&!!pointer&&!paused&&!done
    if(cursor.visible){cursor.scale.setScalar(pointer.team?.51:.25);cursor.position.set(pointer.x,.06,pointer.z);cursor.material.color.set(pointer.team?0xffb57f:0xabffdf)}
    destination.visible=!!goal
    if(goal){destination.position.set(goal.x,.065,goal.z);destination.scale.setScalar(.22)}
    }
    const own=$('playerPosture')
    own.hidden=!raid||phase!=='running'||paused
    if(!own.hidden){
      posture(own,a)
      own.classList.toggle('overhead',mode)
      own.classList.toggle('quiet',a.stamina===100&&!battle.guard)
    }
    const nodes=$('foeHUD').children
    for(const [i,foe] of battle.foes.entries()){
      const b=dojoView.actor(foe)
      const el=nodes[i],pos=xyz(b.x,2.03,b.z).project(camera),lock=foe===battle.target
      const warning=b.action?.attack?b.action.frame<b.action.on:b.action?.name==='enemyCut'&&b.action.graph.time<.58
      el.hidden=!!raid&&ready||b.hidden||!b.hp||pos.z>1||pos.z< -1||Math.abs(pos.x)>1||Math.abs(pos.y)>1||
        (!raid&&!lock&&!warning&&b.hp===70&&Math.hypot(b.x-a.x,b.z-a.z)>3.2)
      if(el.hidden)continue
      if(raid){
        // Keep the meter above the hat. The lock reticle tracks the actual chest even on recoil.
        const [x,y,z]=socket(b,9),lift=b.air?.78*Math.sin(Math.PI*b.air/23):b.lift||0
        const chest=xyz(x,z+lift,-y).project(camera)
        pos.set(b.x,2.02+lift,b.z).project(camera)
        const edge=76
        const left=Math.round(Math.max(edge,Math.min(innerWidth-edge,(1+pos.x)*innerWidth/2)))
        const top=Math.round(Math.max(4,Math.min(innerHeight-28,(1-pos.y)*innerHeight/2-14)))
        el.style.left=left+'px';el.style.top=top+'px'
        const dot=el.lastElementChild
        dot.style.left=((1+chest.x)*innerWidth/2-left)+'px'
        dot.style.top=((1-chest.y)*innerHeight/2-top)+'px'
        dot.hidden=!lock||paused||done
        posture(el.firstChild,b)
        el.firstChild.dataset.hp=b.hp
      }else{
        el.style.left=(1+pos.x)*50+'%';el.style.top=(1-pos.y)*50+'%'
      }
      if(!raid)el.firstChild.style.width=b.hp/70*100+'%'
      el.classList.toggle('locked',lock);el.classList.toggle('warning',warning)
    }
    const result=$('result')
    if(raid){
      result.hidden=!done&&!ready
      if(ready){
        result.children[0].textContent='剑术道馆'
        result.children[1].textContent=battle.opponent+'　·　F3 / 十字右 换对手　·　A / Enter 开始'
        result.children[2].textContent=(armoryCatalog?'F2 / 轻按 View　兵器研习　　 ':'')+'Y + RB / E + 左键　双手持刀后按住 LB / 右键格挡　　 B / Esc　道馆整备'
      }
      if(done){
        result.children[0].textContent=phase==='won'?'胜':'负'
        result.children[1].textContent='命中 '+battle.hits+' 次　·　'+(battle.age/60).toFixed(1)+' 秒'
        result.children[2].textContent='A / Enter　再战　　 B / Esc　返回道馆'
      }
      return
    }
    result.hidden=!ready&&!done&&!paused
    if(result.hidden)return
    result.children[0].textContent=done?(phase==='won'?'破阵':'败北'):help?'操作':'十人战场'
    result.children[1].textContent=done?'击破 '+count+' 人　·　命中 '+battle.hits+' 次　·　'+(battle.age/60).toFixed(1)+' 秒':
      ready?'击败十名足轻　·　按 Enter 或点击战场开战':help?'Shift 冲刺　·　按住左键连击　·　滚轮缩放或换敌　·　数字键直接施术':'已暂停'
    result.children[2].textContent=done?'R 再战　 ·　 L 返回试验场':ready?'Tab 选择视角　·　数字键施术　·　红色斩字提示来袭　·　L 试验场':'Enter 继续　·　Tab 切换视角　·　R 重开　·　L 返回试验场'
  }
  return {begin,key,tick,view,wheel,poll,hud:hudBattle,dispose(){raid?.dispose();duelFx.dispose();mixer?.dispose();ac?.close()}}
})()

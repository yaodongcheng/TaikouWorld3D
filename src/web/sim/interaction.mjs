import {placeCharacterCamera} from '@shared/character-control'
import * as T from 'three'
import {createViewRig} from '@astra/engine/controls'
import {createGamepadReader} from '@astra/engine/input'
import {createEventTrace} from '@astra/engine/simulation'
import {taskStrip,fieldDial,fieldHour,fieldCall} from '@shared/field-status'
import {fieldActions} from '@shared/field-actions'
import {mountField} from 'dojo-field'
import {createDojoMeters} from 'dojo-meters'
import {utterance} from '@owari/utterance'
import {fighter} from '@combat/melee'
import {characterAudio} from '@combat/character-audio'
import {dojoSound,registerCues} from '@combat/sound'
import {createAudioMixer} from '@astra/engine/audio'
import {createDuelEffects} from '@combat/effects'

function make(tag,parent,style,text){
  const el=document.createElement(tag)
  if(style)el.className=style
  if(text)el.textContent=text
  parent.append(el)
  return el
}
export function bindField({ranks,host,renderer,canvas,camera,resize,fig,combat,fort,forest,sun,scene,assets,clock,clearance}){
  const site=assets.site,height=site?.height??(()=>0)
  const pos=a=>[a.x,a.y,height(a.x,-a.y)]
  const hud=make('div',host,'adventure career ow-live')
  const {tracks,cues}=assets.combatAudio
  const effects=createDuelEffects(scene)
  let impulse=0
  let ac,mixer,age
  function unlock(){
    if(!window.AudioContext)return
    if(!ac){
      ac=new AudioContext()
      mixer=createAudioMixer(ac,{capacity:12})
      registerCues(ac,mixer,cues)
      registerCues(ac,mixer,assets.actionAudio.cues)
    }
    if(ac.state==='suspended')mixer.unlock()?.catch(()=>{})
  }
  function bindSound(){
    age=0
    function play(cue,opts,marker){
      if(mixer?.play(cue,opts))combat.trace?.record(age,'sound',{cue,group:opts.group,...marker})
    }
    const local=dojoSound(tracks,play)
    const audio=characterAudio(assets.actionAudio,play)
    Object.assign(combat.feedback,{
      tracks,
      step:(b,motion)=>audio.fixed(b,motion,b),
      emit(event,b,v){
        if(event==='blade'){
          effects.feedback(event,b,v)
          combat.trace?.record(age,'blade',{id:b.id,instance:v.act.instance})
        }else if(event!=='swing'&&event!=='roll')local.feedback(event,b,v,[b.x,-b.z,1],age)
      },
      charged:p=>combat.trace?.record(age,'charged',{id:p.id}),
      contact(exchange,b,hit,act){
        const p=hit?.point,position=p?[p.x,-p.z,p.y]:[b.x,b.y,1]
        const event=exchange.perfect?'deflect':exchange.guarded?'block':b.side>0?'hurt':'hit'
        effects.feedback(event,b,hit)
        impulse=Math.max(impulse,exchange.stop*.009)
        combat.trace?.record(age,'impact',{event,instance:act.instance,target:b.id,stop:exchange.stop,position})
        if(exchange.perfect)play('deflect',{position,priority:4,group:'contact'})
        else local.feedback(exchange.guarded?'block':'hit',b,{...hit,heavy:act.heavy},position,age)
        for(const a of exchange.broken||[])local.feedback('guardBreak',a,hit,[a.x,a.y,1],age)
        if(!b.hp)play('fall',{position,volume:.46,priority:1,group:'reaction'})
      }
    })
    if(navigator.userActivation?.hasBeenActive)unlock()
  }
  if(new URLSearchParams(location.search).get('trace')==='1'){
    combat.trace=createEventTrace(1024)
    window.owariTrace=()=>combat.trace.snapshot()
    window.owariAudio=()=>mixer?.stats
  }
  const heading=make('div',hud,'field-heading')
  const hour=fieldDial(heading)
  const identity=make('div',heading,'captain')
  const equipment=make('div',hud,'equipment')
  const field=mountField(equipment,{katana:true,battle:true})
  const shadow=equipment.shadowRoot
  make('style',shadow,'',assets.fieldCSS+
    '.field :is(.tile:has(b),.abilityIcon){pointer-events:auto;cursor:pointer}')
  const meters=createDojoMeters(Uint8Array.from(atob(assets.hudRGB),c=>c.charCodeAt(0)))
  const tags=fig.map(()=>{const el=make('div',hud);meters.attach(el);return el})
  const updateCall=fieldCall(hud)
  const orders=make('div',hud,'orders')
  let updateTask
  const person=make('div',hud,'partner')
  const actions=make('div',hud)
  const panel=make('div',hud,'court')
  panel.setAttribute('role','dialog')
  const page=make('div',panel,'leaf')
  const answers=make('div',panel,'answers')
  const keys=new Set(),buttons=new Set(),pulse=new Set()
  let sim,report,actors,rig,camp,start,running=false,previous,time,skip,lock,drag,cancel,sceneLabels={},activeFront
  let stick=[0,0],overhead=false,ready=true
  let partner=0,padActive=false,padDevice,offered,updateKeycap
  const closeEnough=i=>i>0&&actors[i]?.hp&&actors[i].side>0&&
    Math.hypot(actors[0].x-actors[i].x,actors[0].y-actors[i].y)<2.6&&
    (!site||combat.visible(actors[0],actors[i]))
  const near=()=>closeEnough(partner)
  function updateOffer(){
    const actor=panel.hidden&&near()?actors[partner]:null
    if(offered!==actor){
      offered=actor
      actions.replaceChildren()
      updateKeycap=null
      if(actor){
        const subject=camp?(partner===1?'队将':'足轻'):(sim.companionName?.(actor.id)||sceneLabels.speaker||'近侍')
        updateKeycap=fieldActions(actions,{id:actor.id,action:camp?'交谈':'询问',subject},()=>brief(actor))
      }
    }
    updateKeycap?.(padActive?padDevice:null)
  }
  let destination=null,sprint=false
  const changeView=()=>{
    destination=null
    overhead=!overhead
    rig.setMode(overhead?'overhead':'follow')
    field.view(overhead)
  }
  let priorView=false
  const command=assets.companyUI?.({hud,make,
    view(on){
      reset()
      if(on)priorView=overhead
      if(overhead!==(on||priorView))changeView()
    },
    project(x,z,h){
      const p=new T.Vector3(x,height(x,z)+h,z).project(camera)
      return [p.x,p.y,p.z]
    }
  })
  function reset(){
    mixer?.clear()
    keys.clear();pulse.clear();drag=null;stick=[0,0]
    previous=0;destination=null;sprint=false
  }
  function close(){
    reset()
    panel.hidden=true
    sim.pause('dialogue',false)
    cancel=null
    document.activeElement?.blur()
  }
  function dialog(name,text,choices,back=close,index=0){
    reset()
    sim.pause('dialogue',true)
    cancel=back
    panel.hidden=false
    page.replaceChildren()
    utterance(make('div',page),name,text,make)
    answers.replaceChildren()
    for(const [label,action] of choices){
      const button=make('button',answers,'choice',label)
      button.onclick=()=>{close();action?.()}
    }
    answers.children[index].focus()
  }
  function leave(reason){
    command?.close()
    mixer?.clear()
    effects.clear()
    if(camp)sim.stow(actors[0])
    running=false
    partner=0;updateOffer()
    host.hidden=true
    sim.play('map')
    report(reason)
  }
  function brief(actor=offered){
    if(!actor||actor!==actors[partner]||!near()||!panel.hidden)return
    if(!camp){
      const standing=actors.filter(a=>a.side>0&&a.hp).length
      const foes=actors.filter(a=>a.side<0&&a.hp).length
      return dialog(sim.companionName?.(actor.id)||sceneLabels.speaker||'近侍',(sceneLabels.address??'殿下，')+'我方还有 '+standing+' 人能战，眼前的敌兵还剩 '+foes+' 人。'+
        (actors[partner].hp<=1?'我伤得重，恐怕撑不了多久了。':'我还能守住这里。'),[['继续迎战']])
    }
    if(partner===2)return dialog('善照寺砦 · 足轻','殿下，队将在门前候着。东丘路窄，前队过了路口，后队才能跟上。',[['知道了']])
    dialog('善照寺砦 · 队将','殿下，东丘路狭，先到的人才能展开。现在就动身，还是等后队赶上？',[
      ['立即进军',()=>leave('lead')],['等候后队',()=>leave('wait')],['再看看']])
  }
  function guide(){
    const resume=()=>menu(2)
    const fieldHelp='轻击／重击　左键／Shift＋左键　　RB／RT\n格挡、弹反　右键／LB　　居合　Shift＋右键／LT\n闪避　空格／B　　伤药　R／X　　锁定　Q／按右摇杆\n询问'+(sceneLabels.speaker||'近侍')+'　E／A　　切敌　X／右摇杆　　视角　Tab／View'
    dialog('操作',camp?
      '移动　WASD／左摇杆　　冲刺　Z／按左摇杆\n交谈　E／A　　视角　Tab／Y':
      fieldHelp,
      [['返回',resume]],resume)
  }
  function reseat(){
    reset()
    combat.reseat(actors)
    lock=null;destination=null;partner=0;updateOffer()
    field.equip([0,0,0,actors[0].stance])
    return true
  }
  function menu(index=0){
    const task=activeFront?.army&&sim.fieldStatus?.().task
    const progress=activeFront?.army?sceneLabels.identity+'　兵种·'+sceneLabels.arm+'。'+
      (task?.regroup?'敌将已倒下':task?.title||sceneLabels.objective)+'。收队后归入本阵。':
      activeFront?.labels?.company?'已击退 '+actors.filter(a=>a.side<0&&!a.hp).length+
      '/3，余 '+Math.ceil(activeFront.limit-activeFront.t)+' 秒。收队后不能再次出击。':null
    dialog(camp?'善照寺砦外':(sceneLabels.title||'东丘前线'),camp?'向队将问明军情，决定何时进军。':(progress||sceneLabels.blurb||'击退今川前锋。此刻收队，双方伤员仍计入军阵。'),[
      ['继续'],[overhead?'第三人称':'斜俯视',changeView],['查看操作',guide],
      camp?['返回沙盘',()=>leave('return')]:['收队',()=>{skip=true}]],close,index)
  }
  function finish(r){
    const lossText=r.lossText||('织田军负伤 '+r.losses.oda+' 人，今川军负伤 '+r.losses.ima+' 人。')
    if(activeFront?.army){
      const note=r.outcome==='负伤'?sceneLabels.rescue:'归队后随本队等候战报。'
      return dialog(r.title+' · '+r.outcome,'亲战命中 '+r.hits+' 次。'+lossText+'　'+note,
        [['返回军阵',()=>leave('return')]],null)
    }
    if(sceneLabels.company){
      const routed=actors.filter(b=>b.side<0&&!b.hp).length
      const note=r.outcome==='负伤'?sceneLabels.rescue:'本队仍在交战。归队后原地候命。'
      return dialog(r.title+' · '+r.outcome,'击退前锋 '+routed+'/3，命中 '+r.hits+' 次。'+lossText+'　'+note,
        [['返回军阵',()=>leave('return')]],null)
    }
    dialog((r.title||'东丘前线')+' · '+r.outcome,'命中 '+r.hits+' 次，格挡 '+r.parries+' 次（我方 '+r.alliedBlocks+'，敌方 '+r.enemyBlocks+'），其中弹反 '+r.deflects+' 次。'+lossText+' '+
      (r.outcome==='负伤'?(sceneLabels.speaker||'近侍')+'将你救下。'+(sceneLabels.rescue??'本队将在本轮撤离。'):'邻队仍在交锋。'),[['返回军阵',()=>leave('return')]],null)
  }
  function select(direction=0){
    if(camp)return
    const all=actors.filter(a=>a.side<0&&a.hp&&(!site||combat.visible(actors[0],a))).map(a=>({id:a.id,position:pos(a)}))
    // Only the player's first lock request prefers the visible objective.
    // Cycling and replacement after loss of sight use the full candidate set.
    const origin=pos(actors[0])
    if(activeFront?.army&&!lock&&!direction&&!overhead){
      const id=sim.fieldStatus?.().opponent
      const priority=all.find(a=>a.id===id)
      if(priority){
        const dx=priority.position[0]-origin[0],dy=priority.position[1]-origin[1]
        const d=Math.hypot(dx,dy)
        if(d<=7&&dx*Math.cos(rig.yaw)+dy*Math.sin(rig.yaw)>d*.25){
          lock=rig.select(origin,[priority])?.id
          if(lock)return
        }
      }
    }
    lock=rig.select(origin,all,lock,direction)?.id
  }
  function navigate(action){
    const list=[...answers.children],i=list.indexOf(document.activeElement)
    if(action==='back'||action==='menu')cancel?.()
    if(action==='ok')(list[i]||list[0]).click()
    if(['up','down','left','right'].includes(action)){
      const offset=action==='up'||action==='left'?-1:1
      list[(i+offset+list.length)%list.length].focus()
    }
  }
  function press(action){
    if(command?.active)return command.input(action)
    if(action==='ok'&&panel.hidden&&command?.available&&!offered)return command.open()
    if(!panel.hidden)return navigate(action)
    if(action==='menu'||action==='back')menu()
    else if(action==='guide')guide()
    else if(action==='view')changeView()
    else if(action==='ok')brief()
    else if(action==='lock'){if(lock)lock=null;else select()}
    else if(action==='switch')select(1)
    else if(action==='sprint')sprint=!sprint
    else if(action)pulse.add(action)
  }
  const map=field.inputMap
  const keyAction=code=>code==='KeyF'||code==='KeyE'?'ok':map.keys[code]||map.battle[code]||({KeyC:'walk'})[code]
  function key(e){
    if(!running||e.altKey||e.ctrlKey||e.metaKey)return
    unlock()
    if(e.target?.closest?.('.company-orders,.company-entry')&&['Enter','Space'].includes(e.code))return
    if(e.code==='KeyY'&&panel.hidden&&command?.general){
      e.preventDefault()
      if(!e.repeat)(command.active?command.close():command.open())
      return
    }
    if(command?.active){
      if(e.code==='Tab')return
      e.preventDefault()
      if(!e.repeat)command.input(({Escape:'back',KeyE:'ok',Enter:'ok',Space:'ok',
        ArrowDown:'south',ArrowUp:'north',ArrowLeft:'west',ArrowRight:'east'})[e.code])
      return
    }
    if(e.target?.closest?.('.quest')&&['Enter','Space'].includes(e.code))return
    const action=keyAction(e.code)
    if(!action)return
    e.preventDefault()
    if(e.repeat||(e.code==='KeyF'||e.code==='KeyE')&&!panel.hidden)return
    padActive=false
    if(panel.hidden)keys.add(action)
    press(action)
  }
  window.addEventListener('keyup',e=>{
    if(!running)return
    keys.delete(keyAction(e.code))
  })
  window.addEventListener('blur',()=>{if(running)reset()})
  document.addEventListener('visibilitychange',()=>{if(running)reset()})
  const fieldDevice=createGamepadReader()
  function pad(dt,command){
    const {device,changed,disconnected}=fieldDevice(navigator)
    padDevice=device
    if(changed||disconnected){
      buttons.clear()
      if(padActive){stick=[0,0];padActive=false}
    }
    const axis=i=>Math.abs(device?.axes[i])>.2?device.axes[i]:0
    const pressed=i=>!!device?.buttons[i]?.pressed
    const wasMenu=!panel.hidden
    const layout=wasMenu||command?.active?map.menu:camp?{0:'ok',3:'view',9:'menu',10:'sprint'}:
      {...map.field,0:'ok',8:'view'}
    for(let i=0;i<18;i++){
      if(pressed(i)===buttons.has(i))continue
      if(pressed(i)){
        padActive=true
        buttons.add(i)
        if(wasMenu===!panel.hidden)press(map.directions[i]||layout[i])
      }else{
        buttons.delete(i)
      }
    }
    if(!panel.hidden||wasMenu||command?.active)return
    stick=[axis(0),-axis(1)]
    if(stick[0]||stick[1]||axis(2)||axis(3))padActive=true
    if(lock){
      if(Math.abs(axis(2))<.4)ready=true
      if(ready&&Math.abs(axis(2))>.72){select(Math.sign(axis(2)));ready=false}
    }else rig.look(axis(2)*dt*2.6,axis(3)*dt*1.8)
  }
  const ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0)
  function point(e){
    const mouse=new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
    ray.setFromCamera(mouse,camera)
    const hit=site?ray.intersectObject(site.surface,false)[0]?.point:ray.ray.intersectPlane(floor,new T.Vector3())
    if(command?.active)return command.place(hit?{x:hit.x,z:hit.z}:null)
    if(!hit)return
    const foe=actors.find(a=>a.hp&&a.side<0&&ray.ray.distanceToPoint(new T.Vector3(a.x,.95+height(a.x,-a.y),-a.y))<.9)
    const {minX,maxX,minY,maxY}=activeFront?.bounds??{minX:-5,maxX:5,minY:-8,maxY:10}
    destination=foe?{enemy:foe.id}:{x:T.MathUtils.clamp(hit.x,minX,maxX),y:T.MathUtils.clamp(-hit.z,minY,maxY)}
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();if(panel.hidden)rig.zoom(e.deltaY<0?.82:1.22)}
  canvas.onpointerdown=e=>{
    if(running)unlock()
    if(!panel.hidden)return
    padActive=false
    if(command?.active){
      if(!e.button)point(e)
      else if(e.button===2)command.back()
      return
    }
    canvas.setPointerCapture(e.pointerId)
    if(e.button===1){e.preventDefault();press('lock');return}
    if(overhead&&!e.button&&!e.shiftKey){drag='point';point(e);return}
    destination=null
    drag=true
    if(!camp&&[0,2].includes(e.button)){
      const action=e.shiftKey?(e.button?'ability':'heavy'):(e.button?'offhand':'light')
      keys.add(action);pulse.add(action)
    }
  }
  canvas.onpointermove=e=>{
    if(!drag||!panel.hidden)return
    if(drag==='point')point(e)
    else if(!lock)rig.look(e.movementX*.005,e.movementY*.003)
  }
  canvas.onpointerup=canvas.onpointercancel=()=>{
    drag=false
    for(const action of ['light','heavy','offhand','ability'])keys.delete(action)
  }
  shadow.addEventListener('click',e=>{
    if(!panel.hidden)return
    const t=e.target
    if(t.closest('.abilityIcon'))press('ability')
    else if(t.closest('.tile')?.querySelector('b'))press('use')
  })
  function step(dt){
    if(!panel.hidden||!running)return
    age++
    const down=(action,index)=>!command?.active&&(keys.has(action)||pulse.has(action)||buttons.has(index))
    let [x,y]=rig.move(+keys.has('east')-keys.has('west')+stick[0],+keys.has('north')-keys.has('south')+stick[1])
    const player=actors[0],walk=keys.has('walk')
    if(x||y||pulse.has('roll')||pulse.has('ability'))destination=null
    let pursue
    if(destination){
      const at=destination.enemy?actors.find(b=>b.id===destination.enemy&&b.hp):destination
      if(!at)destination=null
      else{
        const next=site?.steer(player,player.x,-player.y,at.x,-at.y,age)
        const dx=(next?.x??at.x)-player.x,dy=(next?-next.z:at.y)-player.y,d=Math.hypot(dx,dy)
        if(d>(destination.enemy&&(!site||combat.visible(player,at))?1.93:.14)){x=dx/d;y=dy/d}
        else if(destination.enemy)pursue=at.id
        else destination=null
      }
    }
    if(!(x||y)||player.stamina<1)sprint=false
    time+=dt
    if(camp){
      const a=actors[0],fast=sprint&&(x||y)&&a.stamina>1
      a.dx=a.dy=0;a.sprinting=!!fast
      a.stance=field.read()[3]
      a.walk=walk&&!fast
      a.stamina=T.MathUtils.clamp(a.stamina+(fast?-19:27)*dt,0,100)
      if(x||y){
        a.dir=Math.atan2(x,y)
        const speed=fast?6.5:walk?1.5:3.6
        const nx=T.MathUtils.clamp(a.x+x*dt*speed,-5,5),ny=T.MathUtils.clamp(a.y+y*dt*speed,-8,10)
        if(actors.slice(1).every(b=>Math.hypot(nx-b.x,ny-b.y)>.88)){
          a.dx=nx-a.x;a.dy=ny-a.y;a.x=nx;a.y=ny
        }
      }
      combat.sample(actors,true)
      if(Math.floor(time)>sim.time-start)sim.advance(1,{inspect:true})
    }else{
      effects.tick()
      const f=sim.fight({x,y,lock:pursue||lock,walk,sprint,stance:field.read()[3],attack:!!pursue||down('light',5),
        guard:down('offhand',4),heavy:down('heavy',7),skill:down('ability',6),
        tap:pulse.has('light')||pulse.has('heavy')||pulse.has('ability'),charge:keys.has('heavy')||buttons.has(7),
        roll:pulse.has('roll'),use:pulse.has('use'),leave:skip},combat)
      actors=f.actors
      if(f.result&&!sim.returnToColumn)finish(f.result)
    }
    pulse.clear()
  }
  function render(dt){
    const visible=actors.map((a,i)=>combat.read(i,clock.alpha))
    const a=actors[0]
    if(lock&&!actors.some(b=>b.id===lock&&b.hp&&(!site||combat.visible(a,b))))select()
    const target=actors.find(b=>b.id===lock)
    const anchor=pos(visible[0])
    if(command?.general&&command.active)anchor[1]+=activeFront.labels.defending?-10:10
    const view=rig.step(dt,anchor,target?pos(visible[actors.indexOf(target)]):null)
    site?.frameView(view,pos(visible[0]),overhead)
    placeCharacterCamera(camera,view,Math.sin(age*2.4)*impulse)

    impulse*=Math.exp(-dt*21)

    camera.updateMatrixWorld()
    const right=camera.matrixWorld.elements
    mixer?.listen([a.x,a.y,1+height(a.x,-a.y)],[right[0],-right[2],right[1]])
    person.hidden=true
    partner=0
    let best=Infinity
    const occupied=[]
    for(let i=1;i<actors.length;i++){
      const b=actors[i],v=visible[i]
      if(!b.hp||b.side<0||(!closeEnough(i)&&(!camp||i!==1)))continue
      if((sceneLabels.company||activeFront?.army)&&actors.some(enemy=>enemy.side<0&&enemy.hp&&
        Math.min(Math.hypot(enemy.x-b.x,enemy.y-b.y),Math.hypot(enemy.x-a.x,enemy.y-a.y))<3.2))continue
      const ndc=new T.Vector3(v.x,1.45+height(v.x,-v.y),-v.y).project(camera)
      if(Math.abs(ndc.x)>.99||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1)continue
      const score=Math.hypot(b.x-a.x,b.y-a.y)+.4*Math.abs(ndc.x)
      if(score<best){partner=i;best=score}
    }
    for(let i=0;i<fig.length;i++){
      const b=actors[i],label=tags[i]
      fig[i](b,visible[i],camp,b&&sim.fieldHouse?.(b.id))
      label.hidden=true
      if(!b?.hp||!panel.hidden||b.side>0&&i!==partner||!i)continue
      if(activeFront?.army&&b.side<0&&b!==target&&!b.hit)continue
      if(site&&!combat.visible(a,b))continue
      const p=new T.Vector3(visible[i].x,2.16+height(visible[i].x,-visible[i].y),-visible[i].y).project(camera)
      if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)continue
      const node=i===partner?person:label
      node.hidden=false
      const x=(p.x+1)*innerWidth/2
      let y=Math.max(28,(1-p.y)*innerHeight/2)
      while(occupied.some(v=>Math.abs(x-v.x)<145&&Math.abs(y-v.y)<31))y-=31
      occupied.push({x,y})
      node.style.left=x+'px';node.style.top=y+'px'
      if(node===person){
        const prompt=camp?(i===1?'队将':'足轻'):(sim.companionName?.(b.id)||sceneLabels.speaker||'近侍')
        if(person.textContent!==prompt)person.textContent=prompt
      }else{
        meters.paint(label.firstChild,b.hp/b.max,1-b.stamina/100,!!b.broken)
        label.lastChild.hidden=b!==target
        label.classList.toggle('winding',!!b.wind)
      }
    }
    updateOffer()
    const status=sim.fieldStatus?.(rig.yaw)
    const calls=panel.hidden&&!command?.active&&!skip&&status?.calls
    const speakers=calls?.length?new Map(calls.map(c=>[c.speaker,null])):null
    ranks?.(activeFront?.army,camera,speakers,sim.fieldHouses,sim.fieldHouse)
    updateCall(calls,id=>{
      const rank=activeFront.army.ranks[id]
      if(!rank?.active||!rank.hp||site&&!site.clear({x:a.x,z:-a.y},rank))return
      // Promotion swaps actor slots. Follow the ID through that handoff,
      // using the interpolated body up close and the drawn mount in formation.
      const i=rank.detail?actors.findIndex(b=>b.id===rank.pid):-1
      const x=i<0?rank.x:visible[i].x,z=i<0?rank.z:-visible[i].y
      const ground=i<0?speakers.get(id):height(x,z)
      if(ground==null)return
      const p=new T.Vector3(x,ground+2.16,z).project(camera)
      if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)return
      const tag=i>=0&&!tags[i].hidden?tags[i]:null
      const top=tag?parseFloat(tag.style.top)-tag.offsetHeight/2:(1-p.y)*innerHeight/2
      return {x:(1+p.x)*innerWidth/2,y:top-(tag?Math.max(10,innerHeight*.023):5),marked:!!tag,locked:!!tag&&actors[i]===target}
    })
    const title=status?.identity||sceneLabels.identity||''
    if(identity.textContent!==title)identity.textContent=title
    hour(fieldHour(sim.time,status?.offset))
    if(activeFront?.army){
      updateTask(status?.task)
    }else if(camp){
      updateTask({kind:'任务',title:partner===1&&near()?'向队将问明军情':'善照寺砦　寻找队将',detail:'向队将问明军情，决定何时进军。'})
    }else{
      const routed=actors.filter(b=>b.side<0&&!b.hp).length
      updateTask({kind:'任务',title:sceneLabels.objective||'东丘　击退前锋',
        detail:'已击退 '+routed+'/3　余 '+Math.max(0,activeFront.limit-Math.floor(activeFront.t))+' 秒'})
    }
    command?.update(sim,activeFront,panel.hidden&&!camp&&!skip)
    field.vitals(a.hp,a.max,Math.ceil(a.stamina),a.medicine)
    effects.draw(camera,!camp)
    renderer.render(scene,camera)
  }
  function loop(now){
    if(!running)return
    const dt=previous?Math.min(.12,(now-previous)/1000):0
    previous=now
    if(!document.hidden){
      pad(dt,command)
      if(!running)return
      if(panel.hidden)clock.advance(dt,command?.speed??1,step)
      if(sim.returnToColumn)return leave('return')
      render(dt)
    }
    requestAnimationFrame(loop)
  }
  return {key,reseat,run(game,front,done,disclosure={expanded:false}){
    sim=game;report=done;camp=!front;activeFront=front;sceneLabels=front?.labels||{}
    orders.replaceChildren()
    updateTask=taskStrip(orders,disclosure,'fieldTaskDetail')
    actors=front?.actors||[sim.campActor(),fighter('zen',1,0,2,4),fighter('guard',1,3,3,4)]
    effects.clear();impulse=0
    if(camp){
      actors[1].dir=actors[2].dir=Math.PI
      sim.play('field')
      overhead=false
    }
    field.equip([0,0,0,actors[0].stance])
    combat.trace?.clear()
    bindSound()
    combat.reset(actors,camp)
    for(const obj of fort)obj.visible=camp
    for(const obj of forest)obj.visible=!camp
    scene.fog.density=site?.014:camp||front?.army ? .023:.038
    sun.position.set(camp?-19:14,24,10)
    rig=createViewRig({yaw:front?.labels?.defending?-Math.PI/2:Math.PI/2,distance:4.8,pitch:.29,height:1.36,shoulder:.65,
      overheadYaw:front?.labels?.defending?-Math.PI/2:Math.PI/2,
      overheadDistance:front?.labels?.commanding?32:13.4,obstruction:clearance[+camp]})
    rig.setMode(overhead?'overhead':'follow')
    field.view(overhead)
    start=sim.time;time=0;skip=false;lock=null
    host.hidden=false
    panel.hidden=true
    document.activeElement?.blur()
    running=true
    resize();clock.reset();reset()
    requestAnimationFrame(loop)
  }}
}

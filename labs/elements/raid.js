import {createStanceWheel} from './stance-wheel.js'
import {createGamepadReader} from '@astra/engine/input'
import {openDojoSave} from './dojo-save.js'
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import {createRack} from './rack.js'
import {unpack,makeKit,labels as studyLabels,order as studyOrder,stances as studyStances} from '../../src/combat/armory.mjs'
import {names as statusNames,dojoPoint} from './world.js'
import {waits as skillWaits,ranges as skillRanges} from './arena.js'

// Local real-time review. One session owns all DOM listeners, pads and transient state.
function createRaid(api,sceneMark=marker){
  const host=document.createElement('div')
  host.id='raid'
  document.body.append(host)
  const root=host.attachShadow({mode:'open'})
  const style=document.createElement('style')
  style.textContent=null /* RAID_STYLE */
  const pane=document.createElement('main')
  root.append(style,pane)
  const hide=document.createElement('style')
  hide.textContent='#battleHud :is(#vitals,#score,#loadout,#moveGuide,#notice){display:none}#world{cursor:default!important}'
  // The legacy HUD lives outside the review shadow tree.
  document.head.append(hide)
  const lifetime=new AbortController()
  const on=(obj,event,fn)=>obj.addEventListener(event,fn,{signal:lifetime.signal,passive:false})
  let sony=false
  const xbox={'×':'A','○':'B','□':'X','△':'Y',L1:'LB',R1:'RB',L2:'LT',R2:'RT',L3:'LS',R3:'RS',Options:'Menu','长按触摸板':'长按 View'}
  const button=s=>sony?s:xbox[s]??s
  const raidBridge={pairAvailable:!!armoryCatalog,fieldWeapons:armoryCatalog?.fieldWeapons,
    main:pane,sky:battle.rig.mode==='overhead',button,draw:decorate,guide:bindingsPage}
  /* RAID_COMPONENTS */

  const player=w.player, distanceTo=v=>Math.hypot(v.x-player.x,v.z-player.z)
  const studyKit=player.kit
  const showStance=createStanceWheel()
  const fieldKits=new Map()
  let swordStance=0,pendingStance=0
  const savedStances={}
  const loadout=()=>({rack,held,grip,worn,kit,quick,spellIndex,itemIndex,swordStance,stances:savedStances})
  const save=studyKit?null:openDojoSave({
    weapons,relics,armor,spells,items,rightOnly:[5,pairedSwords,...fixedGear.keys()],
    fixed:[pairedSwords,...fixedGear.keys()],
    keys:armoryCatalog?['katana','dual',...fieldGear.map(w=>w.key)]:[]
  },loadout())
  raidBridge.save=save
  if(save?.data){
    const v=save.data
    for(const h of [0,1])rack[h].splice(0,3,...v.rack[h])
    for(const [key,slots] of Object.entries({held,worn,kit,quick}))
      slots.splice(0,slots.length,...v[key])
    grip=v.grip;spellIndex=v.spellIndex;itemIndex=v.itemIndex;swordStance=v.swordStance
    Object.assign(savedStances,v.stances)
  }
  const stanceKeys={up:3000,left:2000,down:4000}
  const stanceHoldMs=300
  const fixedWeapon=()=>usingPair()?'dual':fixedGear.get(selectedHand(1))?.key
  function stanceWeapon(){
    if(studyKit)return studyKit.key
    if(!armoryCatalog||focused())return null
    return fixedWeapon()??(primary()===5?'katana':null)
  }
  function fieldKit(key){
    if(!fieldKits.has(key)){
      const {rows,data,special}=armoryCatalog.fieldMoves[key]
      const raw=unzlibSync(dec(data,Uint8Array))
      const pack=unpack(rows,new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4))
      fieldKits.set(key,special?makeKit(armoryCatalog,key,pack,savedStances[key]??2000,special,false):{key,pack})
    }
    return fieldKits.get(key)
  }
  // Carry poses must not change the attack set, abilities or collision sockets.
  const profiles=new Map()
  function travelProfile(){
    if(!armoryCatalog||player.kit)return null
    const weapon=primary()
    let key='unarmed',stance=2000,freeArm=-1,seal=-1
    if(battle.camp){key='common';stance=0}
    else if(grip>=0)key='katana'
    else if(player.leftBlade){
      key='dual';stance=4000
      if(player.unarmed)freeArm=1
    }else if(weapon===5)key='sword_b'
    else if(weapon===4){key='sword';stance=0}
    else if(weapon===14){key='sword_b';stance=3000}
    if(!battle.camp&&grip<0)seal=focused()?focusHand:weapon===26?1:-1
    const id=[key,stance,freeArm,seal].join('/')
    if(!profiles.has(id)){
      const pack=fieldKit(key).pack
      const common=fieldKit('common').pack
      profiles.set(id,{key,stance,pack,common,freeArm,seal,
        sealPose:seal>=0?fieldKit('unarmed').pack.get(2061):null})
    }
    return profiles.get(id)
  }
  let delayedSwap=false
  function syncWeapon(){
    if(studyKit)return true
    if(grip!==1||primary()!==5)swordStance=0
    const key=fixedWeapon()??(swordStance?'katana':null)
    // Keep the selected chain on the same rig while walking in the dojo.
    // Reserve slots stay sheathed. The arena still forbids attacks in camp.
    const next=key&&(!battle.camp||key==='kama')?fieldKit(key):null
    // A menu change can happen in hit stop. Keep the old strike's mesh,
    // pose and contact sockets together through its active window.
    delayedSwap=!!(player.action?.attack&&!player.action.chain&&player.kit!==next)
    if(delayedSwap)return false
    if(player.kit!==next){
      battle.clearOrder();stopMotion()
      player.gait=null
      // A legal swap during recovery must not sample the previous weapon's
      // attack with the new sockets. The active window was fenced above.
      if(player.action?.attack)player.action=null
    }
    player.kit=next
    return true
  }
  function selectStance(stance){
    const key=stanceWeapon()
    if(!stance||!key)return
    // A single-handed cut must finish on its original mesh and sockets.
    if(!studyKit&&key==='katana'&&!swordStance&&player.action?.attack){
      pendingStance=stance
      return drawStance()
    }
    const k=studyKit??fieldKit(key)
    if(!studyKit)savedStances[key]=stance
    if(!studyKit&&key==='katana'){
      grip=1
      swordStance=stance
    }
    if(k.stance!==stance){k.stance=stance;battle.clearOrder();stopMotion()}
    render()
  }
  const skillIds={katon:0,torrent:1,rampart:2,decoy:3,shadow:8,spiral:9,chidori:10,phoenix:11,gale:12,darkfire:13}
  const artIndex=id=>slots.findIndex(k=>skillIds[k]===id)
  const done=()=>['won','lost'].includes(battle.phase)
  const menuOpen=()=>!field||guide
  const center={x:0,y:0}
  const pointerNdc={...center}
  const ground=()=>{ray.setFromCamera(sky?pointerNdc:center,camera);return ray.ray.intersectPlane(plane,xyz())}
  let queuedGrip=null
  let entryYaw=null,visitor=null,near=null,coins=40,speech='',speechUntil=0,modifier=null,viewDown=null
  let moveX=0,moveZ=0,stickAim=null,stickFree=true,walk=null,pursue=null,drag=false,repeat=false
  const raidDevice=createGamepadReader()
  let wasPad=null,neutral=!!raidDevice(navigator).device?.buttons.some(b=>b.pressed),oldDir='',lastMove=0,swipe=0,swipeAt=0
  const holds=new Map(), pressedKeys=new Set()
  const wallPreview=new T.Mesh(new T.BoxGeometry(3.16,.026,.54),new T.MeshBasicMaterial({color:0xffcd74,transparent:true,opacity:.19,depthWrite:false}))
  const rim=new T.LineSegments(new T.EdgesGeometry(wallPreview.geometry),new T.LineBasicMaterial({color:0xffdb91,transparent:true,opacity:.88}))
  wallPreview.add(rim)
  scene.add(wallPreview);wallPreview.visible=false
  const brief=(s,frames=126)=>{speech=s;speechUntil=battle.age+frames}
  const studyRack=armoryCatalog&&createRack(armoryCatalog,w,{
    open(){unlock();resetInput();api.pause(true);document.body.classList.add('studying')},
    close(){document.body.classList.remove('studying');api.pause(false);resetInput();neutral=true;render()},
    equip(kit){api.equip(kit)}
  })
  hide.textContent+='body.studying :is(#raid,#battleHud,#result,#foeHUD,#playerPosture,#notice){display:none!important}'
  const browsing=()=>!!studyRack?.visible
  function openRack(){
    if(!studyRack||browsing()||menuOpen()||visitor)return
    studyRack.show()
  }
  let ownsPointer=false,recoverClick=false
  function unlock(){
    ownsPointer=false
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  function capturePointer(){
    if(sky||pad||document.pointerLockElement||menuOpen()||done()||visitor)return
    try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
  }
  on(document,'pointerlockchange',()=>{
    const active=document.pointerLockElement===canvas
    if(active&&(menuOpen()||sky||pad||done()))return unlock()
    if(!active&&ownsPointer&&!menuOpen()&&!sky&&!done())pauseGame()
    if(active)recoverClick=false
    ownsPointer=active
  })
  const feedback=(event,value,actor)=>{
    if((event==='block'||event==='deflect')&&actor!==player||event==='guardBreak'&&actor===player)stopMotion()
    if(event==='hurt'||event==='fall'&&!player.hp){cancelAim();guarding=false;render()}
    if(event==='won'||event==='lost'){unlock();resetInput();render()}
    if(event==='technique')brief(({iai:'居合',counter:'架返',riposte:'返刃',offhand:'副手斩'})[value],37)
    if(event==='cast')brief(name(skillIds[value]),36)
    if(event==='block')brief('格挡',20)
    if(event==='deflect')brief('弹反',28)
    if(event==='guardBreak')brief(actor===player?'破防 · 气力暂停回复':'对手破防',actor.action.duration)
    if(event==='execute')brief('破防追击',30)
    if(event==='recovering')brief('对手正在疗伤',44)
    if(event==='cool')brief('忍术冷却中',32)
    if(event==='tired')brief('气力不足',32)
  }
  function bindingsPage(){
    const list=[
      ['移动 / 慢走 / 瞄准',(sky?'点地或 WASD':'WASD')+' / 按住 C / 鼠标',sky?'左杆 / 轻推 / 右杆指向':'左杆 / 轻推 / 右杆转镜'],
      ['跳跃 / 翻滚 / 冲刺','F / 空格 / Z','A / B / LS'],
      ['场景交互 / 切换人物','点 E / ← →','点 Y / 横拨右杆'],
      ['主选项 / 次选项 / 特殊 / 离开','Enter / R / E / Esc','A / X / Y / B'],
      ['锁定 / 换敌','Q 或中键 / '+(sky?'X 或 Shift + X':'横甩鼠标或 X'),'RS / 横拨右杆'],
      ['轻击 / 重击',sky?'点敌 / Shift + 左键':'左键 / Shift + 左键','RB / RT'],
      ['副手攻击或持印切换 / 共持格挡','点右键 / 按住右键','点 LB / 按住 LB'],
      ['共持左手 / 右手，重复恢复','E + 右键 / E + 左键','Y + LB / Y + RB'],
      ['切段　上段 / 中段 / 下段','长按 E + ↑ / ← / ↓','长按 Y + 十字 ↑ / ← / ↓'],
      ['换左手 / 右手','← → 或 Shift + 下滚 / 上滚','十字左 / 右'],
      ['普通态使用能力 / 忍术模式施放','Shift + 右键 / 左键','LT / LT'],
      ['选术 / 选药 / 使用',(sky?'1–4 或 ':'')+'上滚 ↑ / 下滚 ↓ / R','十字上 / 十字下 / X'],
      ['视角 / 提示 / 暂停','Tab / H / Esc','长按 View / 短按 View / Menu'],
      ['菜单选择 / 确认 / 返回','方向键 / Enter / Esc','左杆或十字 / A / B'],
      ['翻页 / 调序','Q、E / F','LB、RB / Y']
    ]
    return '<section class="guide"><div class="guideHead">'+icon(7)+'<h1>操作一览</h1><span>'+(sky?'斜俯视':'第三人称')+'</span></div>'+
      '<div class="map headings"><b>操作</b><b>键盘与鼠标</b><b>'+(sony?'PlayStation':'Xbox')+'</b></div>'+
      join(list,([a,b,c])=>'<div class="map"><span>'+a+'</span><b>'+b+'</b><b>'+glyphs(c)+'</b></div>')+
      '<p>长按重击蓄力。对手破防后，近身正对重击可处决。自己破防时气力耗尽，恢复站稳后松开防御回气。</p></section><footer>'+help('back','返回')+'</footer>'
  }
  function glyphs(s){
    if(!sony)return s
    const table={A:'×',B:'○',X:'□',Y:'△',LB:'L1',RB:'R1',LT:'L2',RT:'R2',LS:'L3',RS:'R3',Menu:'Options',View:'触摸板'}
    return s.replace(/LB|RB|LT|RT|LS|RS|Menu|View|[ABXY]/g,k=>table[k])
  }
  function drawStance(){
    const picking=!!modifier?.picking
    main.classList.toggle('stancePick',picking)
    main.classList.toggle('gripHint',!!modifier?.gripHint&&!modifier.used)
    main.querySelector('.stancePrompt')?.remove()
    if(battle.camp&&!picking){
      main.querySelector('.stanceWheel')?.remove()
      return
    }
    const stance=pendingStance||player.kit?.stance||(requiresBoth()?savedStances[fixedWeapon()]??2000:swordStance)
    showStance(main,stance,studyStances[stance]??'常规持用')
    if(picking){
      const hint=document.createElement('div')
      hint.className='stancePrompt'
      hint.innerHTML='<span>↑ 上段</span><span>← 中段</span><span>↓ 下段</span>'
      hint.querySelectorAll('span')[studyOrder.indexOf(stance)]?.classList.add('selected')
      if(!studyKit&&primary()===5&&grip!==1)hint.insertAdjacentHTML('beforeend','<small>选段后双手持刀</small>')
      main.append(hint)
    }
  }
  let armorKey=''
  function syncLoadout(){
    if(!syncWeapon())return
    const key=worn.join('/')
    if(key!==armorKey){
      const suit=equipArmor(armor,worn)
      wornPieces.set(player,suit.pieces)
      player.equipment=suit.selection
      armorKey=key
    }
    player.unarmed=!weapons.includes(primary())||!!battle.camp
    player.rightKnife=primary()===4
    player.leftBlade=grip<0&&weapons.includes(inHand(0))
    player.leftKnife=inHand(0)===4
    player.gripMode=grip>=0?'both':player.leftBlade&&!player.unarmed?'dual':'single'
    if(player.kit){
      if(studyKit)grip=1
      player.unarmed=false;player.leftBlade=!!studyKit&&player.kit.paired
      player.gripMode=player.kit.paired?'dual':'both'
    }
    player.travelProfile=travelProfile()
  }
  function decorate(){
    syncLoadout()
    save?.update(loadout())
    if(field){
      main.insertAdjacentHTML('beforeend','<div id="effects"></div><div id="aim"></div><div id="camp"></div><div id="talk" hidden></div><div id="caption" hidden></div>')
      if(pad){
        for(const k of main.querySelectorAll('.fieldTips kbd'))k.textContent=button(k.textContent)
        if(!requiresBoth())main.querySelector('.gripHelp').textContent=glyphs('共持兵器　Y + LB　左手　　Y + RB　右手')
      }
      const tip=main.querySelector('.fieldTips')
      if(tip&&focusHand===1)tip.textContent='左键 施放　T 退出'
      else if(tip&&inHand(1)===26)tip.textContent=pad?button('L2')+' 施放':'T 预瞄　Shift + 右键 施放'
      if(tip&&battle.camp)tip.textContent=pad?glyphs('A 跳跃　B 翻滚　Y 交互'):'F 跳跃　空格 翻滚　E 交互'
      main.classList.toggle('quietCombat',pad&&!battle.camp&&!focused())
      drawStance()
      if(studyKit){
        const k=studyKit
        for(const el of main.querySelectorAll('.cross,.belt,.ability,.fieldTips,.gripHelp'))el.style.display='none'
        const card=document.createElement('div')
        card.className='studyInfo'
        card.style.cssText='position:absolute;bottom:6%;left:4%;color:#ffe6b6;font:26px/1.6 KaiTi,serif;text-shadow:0 2px 3px #000;background:linear-gradient(90deg,#10151bce,transparent);padding:8px 72px 8px 18px;border-left:2px solid #ce9d56'
        card.textContent=studyLabels[k.key]+'　·　'+k.special.row[6]+'　·　'+(k.passive?'陪练':'切磋')
        main.append(card)
      }
      for(const b of main.querySelectorAll('.tile b'))if(b.textContent==='0')b.parentNode.dataset.empty=''
    }
    updateStats()
  }
  function updateStats(){
    const values=[player.hp,Math.floor(battle.stamina)]
    main.querySelectorAll('.vitals section').forEach((el,i)=>{
      const max=i?100:150
      el.querySelector('i').style.width=values[i]*100/max+'%'
      el.querySelector('em').textContent=values[i]+' / '+max
    })
    for(const el of main.querySelectorAll('[data-cool]')){
      const i=artIndex(+el.dataset.cool),left=battle.cool[i]
      el.hidden=!left
      if(left){el.style.setProperty('--left',left/(skillWaits[i]*60)*360+'deg');el.textContent=(left/60).toFixed(1)}
    }
  }
  function visibleActors(){
    return battle.camp?.filter(v=>!v.taken&&distanceTo(v)<=3.6)??[]
  }
  function lookAtObject(){
    if(!battle.camp||visitor||menuOpen()||battle.jumping)return null
    let best=null,score=Infinity
    for(const v of visibleActors()){
      const pos=xyz(v.x,v.options?1.12:.57,v.z).project(camera)
      if(Math.abs(pos.z)>1||Math.max(Math.abs(pos.x),Math.abs(pos.y))>1)continue
      const aim=sky?pointerNdc:center
      const d=Math.hypot((pos.x-aim.x)*camera.aspect,Math.max(0,Math.abs(pos.y-aim.y)-(sky?.08:.15)))
      if(d<(sky?.17:.20)&&d<score){best=v;score=d}
    }
    return best
  }
  function targetStep(d){
    const list=visibleActors().filter(v=>v.options).sort((a,b)=>a.x-b.x)
    if(!visitor||!list.length)return
    visitor=list[wrap(list.indexOf(visitor)+d,list.length)]
    speech=''
  }
  function closeTalk(){
    if(entryYaw!==null&&!sky)battle.rig.look(battle.rig.yaw-entryYaw,0)
    entryYaw=visitor=null
    speech=''
  }
  function depart(){
    closeTalk();near=null;resetInput();battle.start();api.audio()
    brief('一对一　·　切磋开始',54)
    cue(5000);render()
  }
  function interact(v){
    if(!v||v!==lookAtObject()||guarding||battle.busy)return
    resetInput()
    if(v.options){entryYaw=battle.rig.yaw;visitor=v;speech=''}
    else{
      v.taken=true;battle.chest.hp=0;quantity[6]++
      brief('打开军需箱　·　伤药 +1')
    }
    near=null;render()
  }
  function chooseOption(i){
    if(!visitor)return
    if(i===3||!visibleActors().includes(visitor)){
      closeTalk();resetInput();cue();render();return
    }
    if(visitor.id==='guide'){
      if(i===2)return depart()
      brief(i?'双手持刀。等对方出手的瞬间再架刀，能震开他的剑。':'进退要看刀尖。准备好了，就来切磋一场。',240)
    }else if(!i)brief('今夜只剩些伤药和解毒药。你要哪一种？',200)
    else{
      const id=i===1?6:15,price=i===1?20:10
      if(coins<price)return brief('钱不够了。')
      coins-=price;quantity[id]++;brief(name(id)+' +1　·　余钱 '+coins+' 文')
      render()
    }
  }
  function contextHud(){
    const panel=root.getElementById('talk'),camp=root.getElementById('camp')
    if(!panel)return
    main.classList.toggle('social',!!visitor)
    const actor=modifier?.picking?null:visitor??near
    const aim=root.getElementById('aim')
    aim.hidden=sky||!!visitor||done()||!!battle.target&&!focused()
    aim.classList.toggle('active',!!actor)
    camp.hidden=!battle.camp
    if(battle.camp){
      const text='<strong>剑术道馆</strong>与师范交谈，或'+(pad?glyphs('按 RS'):'按 Enter')+' 开始切磋　'+battle.opponent+' · F3 换对手'
      if(camp.innerHTML!==text)camp.innerHTML=text
    }
    panel.hidden=!actor
    if(actor){
      const row=(s,k)=>'<div>'+s+'<kbd class="'+(pad?'face':'')+'">'+k+'</kbd></div>'
      const actions=visitor?[...actor.options,'离开']: [actor.options?'交互':'打开']
      const labels=visitor?(pad?['A','X','Y','B'].map(glyphs):['Enter','R','E','Esc']):[pad?glyphs('Y'):'E']
      const info=visitor?.id==='vendor'?'伤药 20 文　解毒药 10 文　持有 '+coins+' 文':visitor?(pad?'横拨右杆切换人物':'← → 切换人物'):''
      const html='<h3>'+actor.title+'</h3>'+join(actions,(s,i)=>row(s,labels[i]))+(info?'<small>'+info+'</small>':'')
      if(panel.innerHTML!==html)panel.innerHTML=html
    }
    const sub=root.getElementById('caption')
    sub.hidden=!speech||battle.age>=speechUntil||done()
    if(sub.textContent!==speech)sub.textContent=speech
    const effects=root.getElementById('effects')
    const held=canGuard()&&(pad?heldButtons[4]:rightDown)
    const hint=battle.broken?'破防中':held&&battle.stamina===0?'松开防御回气':
      battle.exposed?(pad?'RT':'Shift + 左键')+' 处决':''
    const status=Array.from(player.status.values(),v=>v.id==='burn'||v.id==='poison'?'<i class="'+v.id+'"></i>':statusNames[v.id]??'').join(' ')+(battle.substitute?'　替身待命':'')+hint
    if(effects.innerHTML!==status)effects.innerHTML=status
  }

  function point(){
    const pt=sky&&pad&&!battle.camp?stickAim:ground()
    const aim=pt??battle.aim(null,4)
    return dojoPoint(aim.x,aim.z)
  }
  function enemyAt(){
    if(battle.camp)return null
    const pos=point()
    return battle.live().filter(a=>Math.hypot(a.x-pos.x,a.z-pos.z)<.56||
      !pad&&[.35,1,1.55].some(y=>ray.ray.distanceToPoint(xyz(a.x,y,a.z))<.48))
      .sort((a,b)=>distanceTo(a)-distanceTo(b))[0]
  }
  function spellPoint(i){
    const pos=point()
    if(i===7||i===1)return player
    const d=Math.max(i===6?1.3:0,Math.min(distanceTo(pos),skillRanges[i]))
    const yaw=Math.atan2(pos.x-player.x,pos.z-player.z)
    return dojoPoint(player.x+Math.sin(yaw)*d,player.z+Math.cos(yaw)*d)
  }
  function viewWorld(){
    if(visitor&&!visibleActors().includes(visitor))chooseOption(3)
    near=lookAtObject()
    sceneMark.visible=cursor.visible=wallPreview.visible=destination.visible=false
    if(menuOpen()||done())return
    const actor=visitor??near
    if(actor){
      sceneMark.visible=true;sceneMark.position.set(actor.x,.045,actor.z);sceneMark.scale.setScalar(.62)
    }
    if(walk){destination.visible=true;destination.position.set(walk.x,.05,walk.z);destination.scale.setScalar(.24)}
    if(focused()){
      const i=artIndex(power().id),pt=spellPoint(i)
      if(i===6){
        wallPreview.visible=true;wallPreview.position.set(pt.x,.065,pt.z)
        wallPreview.rotation.y=Math.atan2(pt.x-player.x,pt.z-player.z)
      }else{
        cursor.visible=true;cursor.position.set(pt.x,.06,pt.z)
        cursor.scale.setScalar(arts[slots[i]].radius||.83)
        cursor.material.color.set(battle.cool[i]?0xd88365:0xffdb8a)
      }
    }else if(sky&&!visitor&&!actor){
      const pos=point()
      cursor.visible=true;cursor.position.set(pos.x,.055,pos.z);cursor.scale.setScalar(.18);cursor.material.color.set(0xffe7b0)
    }
  }
  function stopMotion(){
    walk=pursue=null;drag=repeat=false;sprinting=false
  }
  function cancelAim(){
    queuedGrip=null
    pendingStance=0
    stopFocus();stopMotion();stickFree=false;stickAim=null
    guardTap=0;mouseQueue=[]
    battle.clearOrder()
  }
  function resetInput(){
    cancelAim();guarding=false;pressedKeys.clear();holds.clear()
    moveX=moveZ=scrollTotal=0;modifier=viewDown=null
    mouseQueue=[];rightDown=heavyDown=false;main.classList.remove('gripHint','stancePick')
    main.querySelector('.stancePrompt')?.remove()
    if(battle.camp)main.querySelector('.stanceWheel')?.remove()
  }
  function device(usingPad){
    if(usingPad===pad)return false
    const cancel=focused()||!!visitor
    if(usingPad)unlock()
    resetInput();if(visitor)closeTalk();pad=usingPad;cue();render()
    return cancel
  }
  function menuAction(a){
    if(!menuOpen()){
      if(visitor)closeTalk()
      recoverClick=ownsPointer
      unlock();resetInput();api.pause(true)
    }
    act(a)
    if(!menuOpen()){resetInput();api.pause(false)}
    if(!menuOpen()&&recoverClick)capturePointer()
    battle.rig.setMode(sky?'overhead':'follow')
  }
  function trigger(a){
    if(!a)return
    if(battle.phase==='ready'){
      if(a==='ok'||a==='depart')depart()
      if(a==='back'||a==='menu')api.restart()
      return
    }
    if(done()){
      if(a==='ok'){api.restart(true);battle.start()}
      if(a==='back')api.restart()
      return
    }
    if(studyKit&&!menuOpen()&&(a==='menu'||a==='guide'))return openRack()
    if(menuOpen()||a==='menu'||a==='guide')return menuAction(a)
    if(requiresBoth()&&(a==='left'||a.startsWith('grip')))return brief(gripNotice())
    if(studyKit){
      if(['up','upFirst','down','downFirst'].includes(a)){
        if(!pad)selectStance(studyOrder[(studyOrder.indexOf(studyKit.stance)+(a.startsWith('up')?2:1))%3])
        return
      }
      if(a==='ability'){
        if(!guarding){stopMotion();battle.order('study',sky?battle.target??point():null)}
        return
      }
      if(['left','right','cancel','gripRight','gripLeft','interact'].includes(a)||a.startsWith('num'))return
    }
    if(visitor){
      if(a==='previous'||a==='switch')targetStep(a==='previous'?-1:1)
      const choice=['ok','use','interact','back'].indexOf(a)
      if(choice>=0)chooseOption(choice)
      return
    }
    if(a==='view'){
      resetInput();sky=!sky;battle.rig.setMode(sky?'overhead':'follow')
      if(sky)unlock()
      else capturePointer()
      pointerNdc.x=pointerNdc.y=0;cue();render();return
    }
    if(a==='recall'){cue();render();return}
    if(a==='depart'&&battle.camp)return depart()
    if(a==='roll'||a==='jump'){
      if(battle.jumping)return
      cancelAim();guarding=false;battle.order(a==='roll'?'evade':'jump')
      return render()
    }
    if(a.startsWith('grip')){
      const hand=Number(a==='gripRight')
      if(!weapons.includes(selectedHand(hand)))return brief('此手没有可共持的兵器')
      guarding=false
      cancelAim()
      // Never swap the weapon mesh or collision socket in a committed cut.
      if(!battle.prepareGrip(hand)){queuedGrip=hand;return}
      toggleGrip(hand);cue();return render()
    }
    if(guarding&&!['lock','previous','switch'].includes(a))return
    if(a==='lock'||a==='previous'||a==='switch'){
      if(battle.camp||focused())return
      if(a==='lock')battle.lock(0,sky?enemyAt():null)
      else if(battle.target)battle.lock(a==='previous'?-1:1)
      return
    }
    if(a==='left'||a==='right'){
      if(player.action?.attack&&!player.action.chain)return
      cancelAim()
      cycle(Number(a==='right'))
      cue();return render()
    }
    if(a==='cancel'||a==='offhand'&&(focused()||inHand(0)===26)){
      const h=a==='cancel'?1:0,active=focused()
      cancelAim()
      if(!active&&inHand(h)===26){
        toggleSeal(h)
        stickAim=battle.target?{x:battle.target.x,z:battle.target.z}:{x:player.x,z:player.z-2}
      }
      cue();return render()
    }
    if(a==='up'||a==='upFirst'||a.startsWith('num')||a==='down'||a==='downFirst'){
      if(power().type!=='忍术'&&!a.startsWith('down'))return brief(inHand(0)===26?(pad?'点 '+button('L1'):'点右键')+' 切入忍术':'需手持忍印')
      battleAction(a);return render()
    }
    if(a==='use'){
      cancelAim()
      const id=quick[itemIndex]
      if(!quantity[id])brief('没有可用道具')
      else if(battle.take(id)){quantity[id]--;brief('使用　'+name(id))}
      else brief('当前无法使用')
      return render()
    }
    if(a==='sprint'&&!focused()){sprinting=!sprinting;return render()}
    if(a==='offhand'&&canGuard()){stopMotion();guarding=true;guardTap=5;return render()}
    if(a==='light'&&sky&&!pad&&!focused()&&![...pressedKeys].some(c=>/^Key[WASD]$/.test(c))){
      pursue=enemyAt()
      if(pursue&&!weapons.includes(primary())){pursue=null;return brief('右手没有兵器')}
      walk=pursue?null:point();drag=!pursue;return
    }
    if(battle.camp)return brief('请先找师范切磋')
    const aim=sky?battle.target??point():null
    if(a==='ability'||a==='light'&&focused()&&!pad){
      if(a==='ability'&&!pad&&focused())return brief('点左键施放')
      stopMotion()
      const {id,hand}=power(),i=artIndex(id)
      const type=requiresBoth()?'study':slots[i]??({29:'iai',32:'riposte',33:'counter'})[id]
      if(!type)return brief(id<0?'无可用能力':'该法器尚未接入实战')
      const valid=()=>power().id===id&&power().hand===hand
      battle.order(type,i>=0&&focused()?spellPoint(i):aim,valid)
      return
    }
    if(focused())return
    if(['light','heavy','offhand'].includes(a)){
      const weapon=()=>a==='offhand'?inHand(0):primary(),id=weapon()
      if(!weapons.includes(id))return brief('此手没有兵器')
      stopMotion();repeat=a==='light'
      battle.order(a,aim,()=>!focused()&&weapon()===id)
    }
  }
  function downModifier(){
    const target=lookAtObject()
    modifier={target,used:false,picking:false,at:performance.now(),weapon:target?null:stanceWeapon()}
    // Pending taps on the shortcut bar must not fire after a stance change.
    if(modifier.weapon)holds.clear()
  }
  function checkStanceHold(now){
    if(!modifier||modifier.target||modifier.used||modifier.gripHint||now-modifier.at<stanceHoldMs)return
    if(!modifier.weapon){
      if(!lookAtObject()){
        modifier.gripHint=true
        main.classList.add('gripHint')
      }
      return
    }
    modifier.used=true
    if(lookAtObject()||modifier.weapon!==stanceWeapon()||queuedGrip!==null)return
    modifier.picking=true
    drawStance()
  }
  function stanceDirection(dir){
    if(!modifier?.weapon)return false
    if(modifier.picking){
      modifier.chosen=true
      selectStance(stanceKeys[dir])
    }
    return true
  }
  function upModifier(){
    const press=modifier
    modifier=null;main.classList.remove('gripHint')
    if(press?.picking)drawStance()
    if(press&&!press.used)interact(press.target)
  }
  function hold(id,action){
    holds.set(id,{action,at:performance.now()})
  }
  function release(id){
    const h=holds.get(id);holds.delete(id)
    if(h)trigger(h.action)
  }
  function keyEvent(e){
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey&&e.code==='Tab')return
    if(browsing())return studyRack.keydown(e)
    const c=e.code
    if(c==='F2'&&e.type==='keydown'&&!e.repeat){e.preventDefault();return openRack()}
    if(c==='F3'&&(battle.camp||battle.phase==='ready')&&!visitor&&!menuOpen()){
      e.preventDefault()
      if(e.type==='keydown'&&!e.repeat)battle.cycleRival()
      return
    }
    if(e.type==='keyup'){
      pressedKeys.delete(c)
      if(!pad&&c==='KeyE')upModifier()
      release(c);return
    }
    if(e.repeat)return
    const menu=menuOpen(),arrows=inputMap.keys[c]
    let a=menu?({KeyF:'alt',KeyQ:'prev',KeyE:'next',F1:'guide',Tab:guide?'view':null})[c]??arrows:
      visitor?({ArrowLeft:'previous',ArrowRight:'switch',KeyE:'interact',KeyR:'use',Enter:'ok',Escape:'back',Space:'back'})[c]:
      ({KeyF:'jump',KeyT:'cancel',KeyE:'interact',Enter:done()?'ok':'depart',Escape:done()?'back':'menu',KeyX:sky&&e.shiftKey?'previous':'switch'})[c]??inputMap.battle[c]??arrows
    if(!menu&&!visitor&&sky&&/^Digit[1-4]$/.test(c))a='num'+c.slice(-1)
    if(!menu&&/^Key[WASDC]$/.test(c))a='move'
    if(c==='KeyL'&&menu&&!modal&&!guide)return api.leave()
    if(!a)return
    e.preventDefault()
    if(device(false)&&!['move','roll','menu'].includes(a))return
    if(a==='move'){pressedKeys.add(c);return}
    if(!menu&&!visitor&&c==='KeyE'&&!done()&&battle.phase!=='ready')return downModifier()
    if(!menu&&!visitor&&c.startsWith('Arrow')&&modifier){
      checkStanceHold(performance.now())
      if(stanceDirection(a))return
    }
    if(!menu&&!visitor&&(a==='up'||a==='down'))return hold(c,a)
    trigger(a)
  }
  function pointerEvent(e){
    if(browsing())return
    if(menuOpen()||done())return
    if(battle.phase==='ready'){
      if(e.type==='mousedown'&&e.button===0){depart();capturePointer()}
      return
    }
    if(e.type==='mouseup'){
      if(!pad&&e.button===0){drag=repeat=heavyDown=false}
      if(!pad&&e.button===2){rightDown=false;releaseGuard(false)}
      return
    }
    if(e.type==='mousemove'){
      if(pad||visitor)return
      if(sky){
        pointerNdc.x=2*e.clientX/innerWidth-1;pointerNdc.y=1-2*e.clientY/innerHeight
        if(drag)walk=point()
      }else if(battle.target&&!focused()){
        const now=performance.now()
        if(now-swipeAt>140){swipe=0;swipeAt=now}
        if(now-lastMove>220&&Math.abs(swipe+=e.movementX)>innerWidth*.06){
          trigger(swipe>0?'switch':'previous');swipe=0;lastMove=now
        }
      }else battle.rig.look(e.movementX*.00265,e.movementY*.0024)
      return
    }
    if(e.button>2||visitor||e.target!==canvas)return
    e.preventDefault()
    if(device(false))return
    if(!sky&&!ownsPointer){
      capturePointer()
      if(recoverClick){recoverClick=false;return}
    }
    pointerNdc.x=2*e.clientX/innerWidth-1;pointerNdc.y=1-2*e.clientY/innerHeight
    if(modifier?.picking&&e.button!==1){
      if(modifier.chosen||studyKit||requiresBoth())return
      modifier.picking=false;drawStance()
    }
    if(e.button===2)rightDown=true
    if(modifier&&e.button!==1)modifier.used=true
    const action=e.button===1?'lock':modifier?e.button?'gripLeft':'gripRight':
      e.shiftKey?e.button?'ability':'heavy':e.button?'offhand':'light'
    if(e.button===0)heavyDown=action==='heavy'
    mouseQueue.push(action)
  }
  // Drain once just before the next simulation batch, including taps released within one frame.
  function flushMouse(){
    if(!mouseQueue.length)return
    const command=['gripLeft','gripRight','offhand','ability','heavy','light','lock'].find(a=>mouseQueue.includes(a))
    mouseQueue=[]
    if(!command||menuOpen()||visitor||lifetime.signal.aborted)return
    trigger(command)
    if(!leftDown)repeat=drag=false
    if(!rightDown)releaseGuard(false)
  }
  let leftDown=false,heavyDown=false,guardTap=0
  function scroll(e){
    if(browsing()||modifier?.picking)return
    if(e.ctrlKey||e.altKey||e.metaKey||guide||visitor||done())return
    e.preventDefault()
    const dy=e.deltaY||(e.shiftKey?e.deltaX:0),now=performance.now()
    if(!dy)return
    if(now-scrollAt>170||e.shiftKey!==scrollShift||dy*scrollTotal<0)scrollTotal=0
    scrollAt=now;scrollShift=e.shiftKey
    scrollTotal+=dy*(e.deltaMode===1?40:e.deltaMode===2?100:1)
    if(Math.abs(scrollTotal)<50)return
    scrollTotal=0
    if(device(false))return
    trigger(e.shiftKey&&!menuOpen()?dy>0?'left':'right':dy>0?'down':'up')
  }

  function pauseGame(){
    if(browsing())return
    if(battle.phase==='ready')return
    resetInput();neutral=true;if(visitor)closeTalk()
    if(!done()&&!menuOpen())menuAction('menu')
    else render()
  }
  function readPad(delta){
    flushMouse()
    const now=performance.now()
    if(!pad)checkStanceHold(now)
    for(const [id,h] of holds){
      if(now-h.at>=400){holds.delete(id);trigger(h.action+'First')}
    }
    if(viewDown!==null&&now-viewDown>=450){viewDown=null;trigger('view')}
    const {device:d,changed,disconnected}=raidDevice(navigator)
    if((changed||disconnected)&&wasPad!==null){resetInput();heldButtons=[]}
    if(!d){
      if(browsing()){heldButtons=[];studyRack.poll(delta);return}
      if(wasPad!==null&&pad){pad=false;pauseGame()}
      wasPad=null;heldButtons=[];return
    }
    if(!document.hasFocus())return
    wasPad=d.index
    const b=d.buttons.map(v=>v.pressed),press=i=>b[i]&&!heldButtons[i],up=i=>!b[i]&&heldButtons[i]
    if(browsing()){studyRack.poll(delta,d,press);heldButtons=b;return}
    const [lx=0,ly=0,rx=0,ry=0]=d.axes
    if(neutral){
      neutral=b.some(Boolean)||d.axes.some(v=>Math.abs(v)>.28)
      heldButtons=b;return
    }
    // A gentle push must be able to start a walk even before the first button.
    const tilt=Math.hypot(lx,ly)
    if(!pad&&!b.some((_,i)=>press(i))&&tilt<.24&&Math.max(Math.abs(rx),Math.abs(ry))<.48){heldButtons=b;return}
    sony=/054c|dualshock|dualsense|wireless controller/i.test(d.id)
    if(device(true)){heldButtons=b;return}
    const dir=Math.max(Math.abs(lx),Math.abs(ly))<.55?'':Math.abs(lx)>Math.abs(ly)?lx<0?'left':'right':ly<0?'up':'down'
    const stickDir=dir&&!oldDir?dir:null
    oldDir=dir
    const radius=Math.hypot(rx,ry)
    if(radius<.25)stickFree=true
    const first=(order,map)=>map[order.find(press)]
    const menu=menuOpen()
    let command
    if(battle.phase==='ready'&&press(15)){heldButtons=b;battle.cycleRival();return}
    if((done()||battle.phase==='ready')&&press(8)){heldButtons=b;openRack();return}
    if(done()||battle.phase==='ready')command=first([1,0],{0:'ok',1:'back'})
    else if(menu){
      command=first([9,1,0,3,4,5,12,13,14,15],{...inputMap.menu,...inputMap.directions})??stickDir
    }else{
      moveX=tilt>.2?lx:0;moveZ=tilt>.2?-ly:0
      if(press(9))command='menu'
      else if(visitor){
        command=first([1,0,2,3,14,15],{0:'ok',1:'back',2:'use',3:'interact',14:'previous',15:'switch'})
        if(!command&&stickFree&&Math.abs(rx)>.72){command=rx<0?'previous':'switch';stickFree=false}
      }else{
        if(up(4))releaseGuard(true)
        if(up(5))repeat=false
        if(press(3))downModifier()
        if(b[3])checkStanceHold(now)
        const dpad=[12,13,14,15].filter(i=>b[i])
        const chord=gripChord(b,press)
        if(modifier?.weapon&&dpad.some(press)){
          // Require one clean direction. A diagonal or reserved right never
          // reaches the equipment bar, even if Y is released first.
          if(dpad.length===1)stanceDirection(inputMap.directions[dpad[0]])
        }else if(modifier&&chord&&!modifier.chosen){
          // An already held block with a stowed seal cannot be a left-hand
          // grip change. Leave its guard timer running while Y arms the wheel.
          const keepGuard=chord==='gripLeft'&&guarding&&!weapons.includes(selectedHand(0))
          if(!studyKit&&!requiresBoth()&&!keepGuard){
            if(modifier.picking){modifier.picking=false;drawStance()}
            modifier.used=true;command=chord
          }
        }else if(modifier?.picking){
          command=first([1,0,11],{1:'roll',0:'jump',11:battle.camp?'depart':'lock'})
          if(command)upModifier()
        }else{
          command=first([1,0,4,14,15,12,13,2,6,7,5,11,10,8,17],{...inputMap.field,...inputMap.directions,0:'jump',11:battle.camp?'depart':'lock',8:'view',17:'view'})
          if(command==='up'||command==='down'){hold(command,command);command=null}
          if(command==='view'){viewDown=now;command=null}
          if(command&&modifier)modifier.used=true
        }
        if(up(3)){
          if(command&&modifier)modifier.used=true
          upModifier()
        }
        if(up(12))release('up')
        if(up(13))release('down')
        if((up(8)||up(17))&&viewDown!==null){viewDown=null;openRack()}
        if(!command&&stickFree&&radius>.25){
          if(battle.target&&!focused()){
            if(Math.abs(rx)>.72){command=rx<0?'previous':'switch';stickFree=false}
          }else if(!sky)battle.rig.look(rx*delta*2.85,ry*delta*2.05)
          else if(battle.camp){
            pointerNdc.x=T.MathUtils.clamp(pointerNdc.x+rx*delta,-1,1)
            pointerNdc.y=T.MathUtils.clamp(pointerNdc.y-ry*delta*1.6,-1,1)
          }else if(focused()){
            const v=stickAim??player
            stickAim=dojoPoint(v.x+rx*delta*7,v.z+ry*delta*7)
          }else stickAim={x:player.x+rx/radius*8,z:player.z+ry/radius*8}
        }
      }
    }
    heldButtons=b
    trigger(command)
  }
  function stepRaid(){
    if(delayedSwap&&(!player.action?.attack||player.action.chain)){syncLoadout();drawStance()}
    if(pendingStance&&!player.action?.attack){
      const next=pendingStance
      pendingStance=0
      if(stanceWeapon()==='katana')selectStance(next)
    }
    if(requiresBoth())queuedGrip=null
    if(queuedGrip!==null&&!player.action?.attack){
      const hand=queuedGrip
      queuedGrip=null
      toggleGrip(hand);cue();render()
    }
    const d=c=>Number(pressedKeys.has('Key'+c))
    const [x,y]=battle.rig.move(d('D')-d('A')+moveX,d('W')-d('S')+moveZ)
    const move={x,z:-y}
    if(Math.hypot(x,y)>.08)walk=pursue=null
    if(pursue&&!pursue.hp)pursue=null
    let autoLight=null
    const at=pursue??walk
    if(at){
      const len=distanceTo(at)
      if(len>(pursue?1.93:.14)){move.x=(at.x-player.x)/len;move.z=(at.z-player.z)/len}
      else if(pursue)autoLight={focus:pursue}
      else walk=null
    }
    if(d('C')&&!sprinting){
      const scale=.3/Math.max(1,Math.hypot(move.x,move.z))
      move.x*=scale;move.z*=scale
    }
    if(repeat&&!visitor&&!guarding&&!focused()&&weapons.includes(primary())){
      if(battle.duel)autoLight={focus:sky?battle.target??point():null}
      else battle.order('light',sky?battle.target??point():null)
    }
    if(autoLight&&!battle.duel)battle.order('light',autoLight.focus)
    if(sprinting&&(Math.hypot(move.x,move.z)<.04||battle.stamina<1)){sprinting=false;render()}
    const before=w.frame
    const stamp=battle.age
    // Keep a held button distinct from the guard pose, which can be interrupted.
    const guardHeld=canGuard()&&(pad?heldButtons[4]:rightDown)
    const charge=pad?heldButtons[7]:heavyDown&&leftDown
    battle.step({move,autoLight,sprint:sprinting,guardHeld,charge,guard:guarding||guardTap>0&&canGuard(),aim:sky?point():null})
    if(guardTap&&battle.age!==stamp)guardTap--
    return before!==w.frame
  }
  on(window,'keydown',keyEvent);on(window,'keyup',keyEvent)
  for(const type of ['mousedown','mouseup','mousemove'])on(window,type,e=>{
    if(type!=='mousemove'&&e.button===0)leftDown=type==='mousedown'
    if(menuOpen()&&type==='mousedown'&&e.button===2){device(false);trigger('back');return}
    pointerEvent(e)
  })
  on(window,'wheel',scroll)
  on(window,'contextmenu',e=>e.preventDefault())
  on(window,'blur',pauseGame)
  on(main,'click',e=>{
    const el=e.target.closest('[data-act]')
    if(el&&menuOpen()){device(false);trigger(el.dataset.act)}
  })
  on(window,'resize',fit)
  if(studyKit){
    grip=1
    if(studyKit.key==='dual')rack[1][held[1]]=pairedSwords
  }
  fit();cue(6500);render()
  return {feedback,browsing,openRack,view:()=>{if(!browsing())viewWorld()},poll:readPad,tick:stepRaid,
    cameraTarget:()=>visitor??(focused()?null:battle.target),
    hud(){
      host.dataset.phase=battle.phase
      host.style.display=battle.phase==='ready'||done()?'none':''
      if(!menuOpen()){contextHud();updateStats()}
    },
    dispose(){
      studyRack?.dispose();document.body.classList.remove('studying');lifetime.abort();unlock();clearTimeout(timeout)
      scene.remove(wallPreview);wallPreview.geometry.dispose();wallPreview.material.dispose()
      rim.geometry.dispose();rim.material.dispose()
      sceneMark.visible=cursor.visible=destination.visible=false;hide.remove();host.remove()
    }}
}

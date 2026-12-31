import {createAudioMixer} from '@astra/engine/audio'
import {mountField} from 'dojo-field'
import {fieldActions} from '../shared/field-actions.mjs'
import {firstVolume} from './book.mjs'
import {experience} from './experience.mjs'
import {sunrise} from './sunrise.mjs'
import {townScene} from './scene.mjs'
import {createGamepadReader,radialStick} from '@astra/engine/input'
import {menuButton} from '../shared/character-control.mjs'
import {utterance} from '../shared/utterance.js'
import {travelRoutes} from '../world/travel.js'
import {mapSites} from '../world/settlements.js'

const $=selector=>document.querySelector(selector)
const data=JSON.parse($('#data').textContent)
$('#data').remove()
const book=$('#book'),field=$('#field'),canvas=$('canvas')
for(const [key,url] of Object.entries(data.art))$('main').style.setProperty('--'+key,'url("'+url+'")')
async function roads({hash,places,atlas,layers}){
  const roster=mapSites(places,atlas)
  const [far,fields,strokes]=await Promise.all(layers.map(async url=>{
    const raw=await fetch(url)
    return new Uint8Array(await new Response(raw.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  }))
  const surface=far.subarray(3960*2520*3),lines=fields.subarray(2200*1400*6)
  for(let i=3;i<surface.length;i++)if(i%(3960*3)>=3)surface[i]+=surface[i-3]
  for(let i=0;i<lines.length;i+=3){lines[i+2]=lines[i]&2;lines[i]&=1}
  return {hash,roster,grid:travelRoutes(surface,lines,roster,strokes.subarray(64,64+3960*2520))}
}
let mixer
async function startSound(){
  if(mixer)return
  const ctx=new AudioContext()
  mixer=createAudioMixer(ctx)
  await mixer.unlock()
  for(const [side,clips] of Object.entries(data.steps)){
    const bank=await Promise.all(clips.map(async url=>ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())))
    mixer.register(side,bank)
  }
}
const distances=new Map()
function footsteps(){
  if(!mixer)return
  const listener=game.player
  mixer.listen([listener.x,listener.y,1.5],[Math.cos(listener.heading)*-1,-Math.sin(listener.heading),0])
  for(const a of Object.values(game.area.people)){
    const prev=distances.get(a.id)??{x:a.x,y:a.y,step:0}
    const d=Math.hypot(a.x-prev.x,a.y-prev.y)
    const step=prev.step+(d<.6?d:0)
    if(Math.floor(step/.775)>Math.floor(prev.step/.775)&&
      (a.y>=7&&a.y<=13||a.y>27.3||a.x< -4.8&&Math.abs(a.y-2.8)<1.5))
      mixer.play(Math.floor(step/.775)%2?'L':'R',{position:[a.x,a.y,0],range:10,volume:.62})
    distances.set(a.id,{x:a.x,y:a.y,step})
  }
}
addEventListener('keydown',startSound,{once:true})
addEventListener('pointerdown',startSound,{once:true})
const slot=data.kiyosu?'taikou-life-kiyosu-01':'taikou-life-01'
let saved
try{saved=JSON.parse(localStorage.getItem(slot))}catch{}
let developer=false,game,scene,loading=false,last=0,previous='',lastSave=0
const keys=new Set(),sample=createGamepadReader()
const prepare=Promise.all([townScene(canvas,data),roads(data.roads)])
const date=()=>game.now>=86400?'三月初一':'二月三十'
function checkpoint(){
  if(developer||!game||game.area.phase!=='free')return
  const stamp={...game.save(),label:game.place+'　'+date()}
  try{localStorage.setItem(slot,JSON.stringify(stamp));lastSave=game.now}catch(err){console.warn(err)}
}
function make(tag,parent,cls,words){
  const e=document.createElement(tag);e.className=cls
  if(words)e.textContent=words
  parent.append(e);return e
}
const gear=$('#kit'),meters=mountField(gear,{katana:true,viewport:$('main')})
const hudStyle=document.createElement('style')
hudStyle.textContent='.field :is(.ability,.fieldnav,.fieldTips,.gripHelp,.stanceWheel,#camp){display:none}.field .vitals{top:118px;left:173px}'
gear.shadowRoot.append(hudStyle)
// 专项 05 r15 J39 / J40. Disclosure changes only the presentation.
let expanded=false,marker,shown,updateKeycap,deviceHint=null
function hint(device){
  deviceHint=device
  updateKeycap?.(device)
}
function taskStrip(q){
  const panel=make('aside',field,'quest')
  panel.ariaLabel='当前任务'
  const toggle=make('button',panel,'')
  make('span',toggle,'ribbon',q.kind)
  make('b',toggle,'',q.title)
  const detail=make('div',panel,'detail',q.detail)
  detail.id='taskDetail'
  toggle.setAttribute('aria-controls',detail.id)
  function fold(){
    toggle.setAttribute('aria-expanded',String(expanded))
    detail.hidden=!expanded
  }
  toggle.onclick=()=>{expanded=!expanded;fold()}
  fold()
  if(q.target)marker=make('div',field,'bearing')
}
function orient(){
  if(!marker)return
  const {target,ready,role}=shown?.target?{target:shown.target,ready:true}:game.guide
  const {x,y,angle}=scene.bearing(target,ready?1.91:undefined)
  const steps=Math.ceil(Math.hypot(target.x-game.player.x,target.y-game.player.y)/.775)
  const name=role==='elder'&&!ready?'武士':target.name
  const text=ready?'':name+'　'+steps+' 步'
  marker.classList.toggle('near',ready)
  if(marker.textContent!==text)marker.textContent=text
  marker.style.left=x+'%'
  marker.style.top=y+'%'
  marker.style.setProperty('--angle',angle+'rad')
}
function fieldInfo(a,p){
  const hud=make('div',field,'hud')
  const hour=Math.floor(game.now/3600)+8
  make('div',hud,'dial','子丑寅卯辰巳午未申酉戌亥'[Math.floor((hour+1)/2)%12]+'时')
  make('b',hud,'',a.name)
  make('span',hud,'',a.role==='retainer'&&!a.eligible?'织田家':'织田家 · '+a.rank)
  make('small',hud,'','永禄三年　'+date()+'日')
  gear.hidden=p==='awake'
  meters.vitals(a.hp,a.max,a.stamina,a.medicine)
  if(p!=='free')return
  if(game.guide)taskStrip(game.guide)
  if(shown){
    if(shown.target&&!marker)marker=make('div',field,'bearing')
    updateKeycap=fieldActions(field,shown,id=>send('ok',id))
    updateKeycap(deviceHint)
  }
}
function display(){
  const s=game.area,a=game.player,p=s.phase
  const offer=game.context
  const sig=[p,s.line,s.focus,a.id,game.place,offer?.id,game.guide?.title,date(),Math.floor(game.now/3600)].join('-')
  if(sig===previous)return
  if(field.dataset.mode!==p)keys.clear()
  previous=sig;field.dataset.mode=p;marker=null;shown=offer;updateKeycap=null
  field.replaceChildren();gear.hidden=true
  if(['free','rest','sleep','awake'].includes(p)){
    fieldInfo(a,p)
    if(p==='free')checkpoint()
  }
  if(['free','sleep'].includes(p))return
  const {speaker,words,choices}=s.text
  if(p!=='rest')utterance(make('div',field,''),speaker,words,make,false,!choices.length)
  const parent=make('div',field,'answers')
  choices.forEach((choice,i)=>{
    const label=p==='rest'&&!i?choice+'　'+words:choice
    const item=make('button',parent,i===s.focus?'current':'',label)
    item.onpointermove=()=>{if(i!==s.focus){s.focus=i;display()}}
    item.onclick=e=>{e.stopPropagation();s.focus=i;send('ok')}
  })
}
const menu=firstVolume(book,saved,data.chapter,async bookmark=>{
  if(loading)return
  loading=true
  const [view,map]=await prepare
  scene=view;game=experience(map,bookmark,sunrise(map,data.dialogue),view.district)
  await scene.render(game,.04)
  book.hidden=true;field.hidden=false;keys.clear()
  last=performance.now();loading=false
  display()
  Object.defineProperty(window,'taikouInspect',{value:Object.freeze({
    wind:scene.breeze.set,windAt:(east,north,height)=>scene.breeze.wind([east,height,-north]),
    current:game.snapshot,sound:()=>mixer?.stats,take:id=>{const ok=game.switchTo(id);if(ok){developer=true;display()};return ok}
  })})
})
function send(action,id){
  if(!action||loading)return
  if(!game)return menu(action)
  if(id&&id!==shown?.id)return
  if(game.area.phase==='free'&&action==='ok'&&!shown)return
  game.act(action,id??shown?.id);display()
}
const binds={Enter:'ok',' ':'ok',Escape:'back',Backspace:'back',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'up',ArrowRight:'down',
  e:'ok',E:'ok',Tab:'list'}
addEventListener('keydown',event=>{
  if(event.target.matches('input,select')&&event.key!=='Escape')return
  hint(null)
  if(event.repeat)return
  if(event.target.closest('.quest')&&['Enter',' '].includes(event.key))return
  keys.add(event.code)
  if(binds[event.key]){event.preventDefault();send(binds[event.key])}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>keys.clear())
addEventListener('pagehide',checkpoint)
addEventListener('contextmenu',e=>{e.preventDefault();send('back')})
addEventListener('pointerdown',()=>hint(null),true)
addEventListener('pointermove',e=>{if(e.movementX||e.movementY)hint(null)})
let dragged=false
canvas.onpointerdown=()=>dragged=false
canvas.onclick=()=>{if(!dragged&&game&&game.area.phase!=='free'&&!game.area.text?.choices.length)send('ok')}
canvas.onpointermove=e=>{if(e.buttons===1&&game?.area.phase==='free'){dragged=true;scene.look(e.movementX*.005,e.movementY*.004)}}
canvas.onwheel=e=>{if(game?.area.phase==='free')scene.zoom(Math.exp(Math.sign(e.deltaY)*.08))}
let held
async function frame(t){
  const dt=Math.max(0,Math.min(.1,(t-last)/1000));last=t
  const {device,disconnected}=sample(),button=menuButton(device).key
  if(disconnected)hint(null)
  if(device&&(button||device.axes.some(v=>Math.abs(v)>.25)))hint(device)
  if(button&&button!==held)send(binds[button])
  held=button
  if(game&&!loading){
    const axes=device?.axes||[],[x,y]=radialStick(axes[0],axes[1]),[u,v]=radialStick(axes[2],axes[3])
    if(game.area.phase==='free')scene.look(u*dt*2.7,v*dt*2.3)
    const [dx,dy]=scene.move(x+keys.has('KeyD')-keys.has('KeyA'),-y+keys.has('KeyW')-keys.has('KeyS'))
    game.tick(dt,dx,dy);footsteps()
    display()
    canvas.style.filter=game.area.phase==='sleep'?'brightness('+(.08+.92*Math.abs(1-game.now/43200))+')':game.now>=86400?'brightness(1.08)':''
    if(game.now-lastSave>=8)checkpoint()
    await scene.render(game,dt)
    orient()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

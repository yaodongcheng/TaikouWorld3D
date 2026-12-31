import {compileAnimationController} from '@astra/engine/animation'
import {jumpTicks} from './swordplay.mjs'

// Both layers observe the fixed combat clock. They never spend stamina, move
// the player, release an arrow, or decide whether a cancel is legal.
export const gatherTicks=6,landTicks=10,drawTicks=29,recoilTicks=12
// JP56 game profile. Clip handles are local to the decoded field pack.
export const characterClips=Object.freeze({
  idle:0,walk:30,jog:20,run:10,jump:150,draw:1006,ready:2000,
  bow:20000,hold:20001,release:20002
})
export const recoveryTicks=Object.freeze({stationary:22,moving:14,pelvisStart:2,pelvisEnd:22,armsStart:8,end:32})
const labels={
  'combat/down':'倒地','combat/hurt':'受击','combat/broken':'失衡','combat/wind':'准备出招',
  'combat/evade':'闪避','combat/attack':'出招','combat/guard':'格挡',
  'jump/gather':'起跳准备','jump/rise':'上升','jump/fall':'下落','jump/land':'落地',
  'ground/run':'疾跑','ground/jog':'常跑','ground/walk':'步行','ground/idle':'待机',
  'bow/release':'放箭','bow/hold':'满弓','bow/draw':'拉弓','bow/raise':'举弓',
  'blade/draw':'拔刀','blade/ready':'持刀','blade/sheathe':'收刀',empty:'空手'
}
// Clip names are JP56 bindings. Dynamic attacks and distance clocks stay in
// the game; priority selection, actor clocks and transitions are shared.
const bindings={
  'ground/idle':'idle','ground/run':'run','ground/jog':'jog','ground/walk':'walk',
  'blade/draw':'draw','blade/sheathe':'draw','blade/ready':'ready',
  'bow/raise':'bow','bow/draw':'bow','bow/hold':'hold','bow/release':'release'
}
function layer(initial,rules){
  return {initial,states:rules.map(([name,when,fade])=>({
    name,when,fade,label:labels[name],condition:when.toString().split('=>')[1],
    clip:characterClips[name.startsWith('jump/')?'jump':bindings[name]]??null
  }))}
}
const ground=[
  ['ground/run',s=>s.sprint,.065],
  ['ground/jog',s=>s.jog,.075],
  ['ground/walk',s=>s.moving,.11],
  ['ground/idle',()=>true,.13]
]
const locomotion=layer('ground/idle',[
  ['combat/down',s=>s.down,0],
  ['combat/broken',s=>s.broken,0],
  ['combat/hurt',s=>s.hurt,0],
  ['jump/gather',s=>s.jump>jumpTicks,.055],
  ['jump/rise',s=>s.jump>jumpTicks/2,0],
  ['jump/fall',s=>s.jump>0,0],
  ['combat/evade',s=>s.roll,.027],
  ['combat/attack',s=>s.cut,.027],
  ['combat/wind',s=>s.wind,0],
  ['combat/guard',s=>s.guard,.055],
  ['jump/land',s=>s.landing,0],
  ...ground
])
const weapon=layer('empty',[
  ['bow/release',s=>s.aim&&s.recoil,.03],
  ['bow/hold',s=>s.aim&&s.charge>=1,.045],
  ['bow/draw',s=>s.aim&&s.held,.05],
  ['bow/raise',s=>s.aim,.12],
  ['blade/draw',s=>s.draw,.06],
  ['blade/sheathe',s=>s.sheathe,.06],
  ['blade/ready',s=>s.armed,.16],
  ['empty',()=>true,.16]
])

const controller=compileAnimationController({base:locomotion,weapon})
export const characterLayers=controller.layers

// P3661/150. Preload, toe-off and first contact on the same source timeline.
// Skip the opening search gesture. The field controller owns all translation.
function jumpSample(s){
  if(s.jump>jumpTicks)return 60+14*(1-(s.jump-jumpTicks)/gatherTicks)
  if(s.jump)return 74+39*(1-s.jump/jumpTicks)
  return 113+23*(1-s.landing/landTicks)
}
export function characterMotion(emit){
  const player=controller()
  let aiming=false,redraw=0,tail=null,previous=null,serial=0
  return (dt,s)=>{
    const {base:b,weapon:w}=player.step(dt,s)
    const cut=b.state==='combat/attack'?s.cut:0
    const started=cut&&(!previous||cut!==previous.cut||s.frame<previous.sample)
    if(started)serial++
    // The link frame ends attack authority, not the authored movement.
    // Continue only the visual track from the last committed sample.
    if(cut)tail={id:cut,frame:s.frame,ticks:0,feet:0}
    else if(w.state!=='blade/ready'||!b.state.startsWith('ground/'))tail=null
    else if(tail){
      const ticks=tail.ticks+dt*60
      const feet=tail.feet+dt*60/(s.moving?recoveryTicks.moving:recoveryTicks.stationary)
      tail=ticks>=recoveryTicks.end?null:{id:tail.id,frame:tail.frame+dt*60,ticks,feet,moving:!!s.moving}
    }
    // An already armed player can act immediately. While uninterrupted,
    // follow the existing draw track as the bow leaves the support hand.
    if(w.state!=='blade/ready'||s.cut||s.guard||s.roll||s.jump)redraw=0
    else if(aiming)redraw=drawTicks
    else if(redraw&&w.weight>=.65)redraw=Math.max(0,redraw-dt*70)
    aiming=s.aim
    const result={graph:player.inspect(),base:b.state,weapon:w.state,baseWeight:b.weight,weaponWeight:w.weight,redraw,
      recovery:cut?null:tail,cut,sample:cut?s.frame:null,sequence:serial,
      renocking:w.state==='bow/raise'&&w.previous?.state==='bow/release',
      lowering:!!w.previous?.state.startsWith('bow/')&&!s.aim&&!s.cut&&!s.roll&&!s.jump&&
        !s.draw&&!s.sheathe&&!s.guard,
      landingGait:b.state==='jump/land'?ground.find(([,match])=>match(s))[0]:null,
      frame:b.state.startsWith('jump/')?jumpSample(s):null}
    // Author the sampled weapon time once for the pose and its sound track.
    const draw=s.draw||(!(result.lowering&&w.weight<.65)&&redraw)
    if(w.state.startsWith('bow/')){
      const release=w.state==='bow/release',hold=w.state==='bow/hold'
      const id=release?characterClips.release:hold?characterClips.hold:characterClips.bow
      const frame=release?recoilTicks-s.recoil:hold?0:(s.raise??0)*33+(s.charge??0)*6
      result.item={id,frame,start:result.renocking?frame:0}
    }else if(draw||s.sheathe){
      const t=draw||drawTicks-s.sheathe
      result.item={id:characterClips.draw,frame:Math.max(0,(t-3)*2),reverse:!!draw}
    }
    // Observation only. A transition never creates gameplay events.
    if(emit){
      for(const key of ['base','weapon'])if(previous?.[key]!==result[key])
        emit({type:key,from:previous?.[key]??null,to:result[key]})
      if(started)emit({type:'strike',id:cut,sequence:serial})
      if(!!previous?.recovery!==!!result.recovery)
        emit({type:'recovery',active:!!result.recovery,sequence:serial})
    }
    previous=result
    return result
  }
}

import {animationGraph} from '@astra/engine/animation'
import {jumpTicks} from '../../combat/swordplay.mjs'

// Both layers observe the fixed combat clock. They never spend stamina, move
// the player, release an arrow, or decide whether a cancel is legal.
export const gatherTicks=6,landTicks=10
function layer(initial,rules){
  const states={},edges=[]
  for(const [name,when,fade] of rules){
    states[name]={duration:1,loop:true}
    // The most specific eligible rule owns this layer, including on a self edge.
    edges.push({from:'*',to:name,fade,when:(target,p)=>target===name&&p.state!==name})
  }
  const player=animationGraph({initial,states,edges})
  return ()=>{
    const graph=player()
    return (dt,s)=>{
      const [target]=rules.find(([,matches])=>matches(s))
      graph.step(dt,target)
      return graph
    }
  }
}
const locomotion=layer('ground/idle',[
  ['jump/gather',s=>s.jump>jumpTicks,.055],
  ['jump/rise',s=>s.jump>jumpTicks/2,0],
  ['jump/fall',s=>s.jump>0,0],
  ['combat/evade',s=>s.roll,.027],
  ['combat/attack',s=>s.cut,.027],
  ['combat/guard',s=>s.guard,.055],
  ['jump/land',s=>s.landing,0],
  ['ground/run',s=>s.sprint,.065],
  ['ground/jog',s=>s.jog,.075],
  ['ground/walk',s=>s.moving,.11],
  ['ground/idle',()=>true,.13]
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

// P3661/150. Preload, toe-off and first contact on the same source timeline.
// Skip the opening search gesture. The field controller owns all translation.
function jumpSample(s){
  if(s.jump>jumpTicks)return 60+14*(1-(s.jump-jumpTicks)/gatherTicks)
  if(s.jump)return 74+39*(1-s.jump/jumpTicks)
  return 113+23*(1-s.landing/landTicks)
}
export function fieldMotion(){
  const base=locomotion(),arms=weapon()
  let aiming=false,redraw=0,tail=null
  return (dt,s)=>{
    const b=base(dt,s),w=arms(dt,s)
    // The link frame ends attack authority, not the authored movement.
    // Continue only the visual track from the last committed sample.
    if(s.cut)tail={id:s.cut,frame:s.frame,ticks:0,feet:0}
    else if(w.state!=='blade/ready'||!b.state.startsWith('ground/'))tail=null
    else if(tail){
      const ticks=tail.ticks+dt*60
      const feet=tail.feet+dt/(s.moving?14/60:22/60)
      tail=ticks>=32?null:{id:tail.id,frame:tail.frame+dt*60,ticks,feet}
    }
    // An already armed player can act immediately. While uninterrupted,
    // follow the existing draw track as the bow leaves the support hand.
    if(w.state!=='blade/ready'||s.cut||s.guard||s.roll||s.jump)redraw=0
    else if(aiming)redraw=29
    else if(redraw&&w.weight>=.65)redraw=Math.max(0,redraw-dt*90)
    aiming=s.aim
    return {base:b.state,weapon:w.state,baseWeight:b.weight,weaponWeight:w.weight,redraw,
      recovery:s.cut?null:tail,
      renocking:w.state==='bow/raise'&&w.previous?.state==='bow/release',
      lowering:!!w.previous?.state.startsWith('bow/')&&!s.aim&&!s.cut&&!s.roll&&!s.jump&&
        !s.draw&&!s.sheathe&&!s.guard,
      frame:b.state.startsWith('jump/')?jumpSample(s):null}
  }
}

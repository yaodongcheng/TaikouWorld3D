import {Quaternion,Vector3} from 'three'

// The controller owns translation. Only the local pose is sampled here.
// Motion Lab stores left at positive local X, right at negative X.
const run=[20,24,26,28]
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const direction=angle=>Math.abs(angle)>2.35?1:Math.abs(angle)>.78?angle>0?2:3:0

// Infer the authored speed from the planted ankle, once per loop. The
// export is in place, so its root displacement would give a near-zero rate.
const speeds=new WeakMap()
export function strideSpeed(motion){
  if(speeds.has(motion))return speeds.get(motion)
  const samples=[],q=new Quaternion(),offset=new Vector3(),foot=new Vector3(),prev=new Vector3()
  for(const chain of [[6,4,2,1,0],[7,5,3,1,0]]){
    for(let i=0;i<motion.n;i++){
      foot.set(0,0,0)
      for(const bone of chain){
        const j=392*i+bone*7
        foot.applyQuaternion(q.fromArray(motion.data,j+3).normalize()).add(offset.fromArray(motion.data,j))
      }
      if(i&&prev.y<.132&&foot.y<.132)samples.push(60*Math.hypot(foot.x-prev.x,foot.z-prev.z))
      prev.copy(foot)
    }
  }
  samples.sort((a,b)=>a-b)
  const speed=samples[samples.length>>1]??0
  speeds.set(motion,speed)
  return speed
}

// Compare thigh and shin rotations, ignoring quaternion sign. Starting on
// the matching support leg avoids swapping feet when the stick changes speed.
function legDistance(a,af,b,bf){
  let d=0
  for(let i=2;i<=5;i++){
    const x=392*Math.floor(af)+i*7+3,y=392*bf+i*7+3
    let dot=0
    for(let j=0;j<4;j++)dot+=a.data[x+j]*b.data[y+j]
    d+=1-Math.abs(dot)
  }
  return d
}
function startFrame(last,motion){
  if(!last)return 0
  let best=Infinity,frame=0
  for(let i=0;i<motion.n;i+=3){
    const d=legDistance(last.motion,last.frame,motion,i)
    if(d<best){best=d;frame=i}
  }
  return frame
}

export function locomotion(profile,last,speed,angle,sprint,guard,turn,velocity){
  const {key,pack,stance,common}=profile
  const get=n=>pack.get(stance+n)
  const moving=speed>=.04,dir=direction(angle)
  if(last?.profile!==profile||last?.stance!==stance)last=null
  const same=last&&last.guard===guard
  function play(kind,motion,rate=1,layer=null){
    const loop=kind!=='stop'&&kind!=='turn'
    if(moving&&loop&&velocity!=null){
      const pace=strideSpeed(motion)
      if(pace>.4)rate=clamp(velocity/pace,.38,1.65)
    }
    const continuing=same&&last.motion===motion&&last.kind===kind
    const frame=continuing?(last.frame+rate)%motion.n:loop&&moving?startFrame(last,motion):0
    return {profile,stance,guard,kind,motion,frame,layer,dir,moving}
  }
  // One-shots never delay an attack, guard input, or a new movement command.
  if(!guard&&Math.abs(turn)>2.58&&last?.kind!=='turn'){
    const pivot=(last?.kind==='run'&&key!=='sword_b'&&get(23))||get(turn<0?3:2)||get(2)
    if(pivot)return play('turn',pivot)
  }
  if(same&&last.kind==='turn'&&last.moving===moving&&last.frame+2<last.motion.n)
    return play('turn',last.motion,2)
  if(!moving){
    if(guard)return play('guard',pack.get(2061)??get(0))
    if(same&&last.moving&&last.kind!=='turn'){
      const first=40+last.dir*2
      let stop=last.kind!=='walk'&&!last.dir&&get(21)
      if(!stop){
        const a=get(first),b=get(first+1)
        stop=a&&b&&legDistance(last.motion,last.frame,b,0)<legDistance(last.motion,last.frame,a,0)?b:a
      }
      if(stop)return play('stop',stop)
      if(common&&pack!==common)return play('stop',common.get(last.kind==='walk'?40:21),1,get(0))
    }
    if(same&&last.kind==='stop'&&last.frame+1.6<last.motion.n)return play('stop',last.motion,1.6,last.layer)
    return play('idle',get(0))
  }
  if(guard&&pack.has(1160+dir))return play('guardWalk',pack.get(1160+dir),clamp(speed*1.45,.44,1.45))
  if(sprint&&!dir){
    const dash=pack.get(stance===0?10:1020)
    if(dash)return play('sprint',dash)
    if(common)return play('sprint',common.get(10),1,get(20))
  }
  // Different thresholds on entry and exit keep the gait stable near half tilt.
  const walk=speed<(last?.kind==='walk'?.55:.45)
  const step=get(30+dir)??get(0)
  if(walk)return play('walk',step,clamp(speed*3.35,.48,1.58))
  // The one-handed soldier pack uses 2022/2023 for lateral runs. Its
  // 2023 is not the running U-turn used by the player weapon sets.
  const jog=key==='sword_b'&&dir>=2?pack.get(2020+dir):get(run[dir])??(!dir&&pack.get(2020))
  const rate=clamp(speed*1.05,.72,1.1)
  if(jog)return play('run',jog,rate)
  // Some one-handed and unarmed sets omit reverse and strafe runs. Keep
  // their actual upper-body carry over the corresponding common running feet.
  if(common?.has(run[dir]))return play('run',common.get(run[dir]),rate,step)
  return play('run',step,1.65)
}

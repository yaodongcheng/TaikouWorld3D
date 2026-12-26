import {createAudioMixer} from 'AUDIO_URL'
const samples=SOUND_BANK
let mixer,ctx,audioBytes=0,peakVoices=0
const soundLog={},deadlines=new Map()
function audio(){
 if(!window.AudioContext)return
 if(!ctx){
  ctx=new AudioContext({latencyHint:'interactive'})
  const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*.68),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
   const a=impulse.getChannelData(ch)
   for(let i=580;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-7*i/a.length)
  }
  mixer=createAudioMixer(ctx,{capacity:22,impulse})
  for(const [name,rows] of Object.entries(samples)){
   mixer.register(name,rows.map(s=>{
    const pcm=dec(s,Int16Array),b=ctx.createBuffer(1,pcm.length,32000)
    const channel=b.getChannelData(0)
    for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768
    audioBytes+=pcm.length*4
    return b
   }))
  }
  mixer.volume('field',.61)
  mixer.volume('foley',.56)
  listen()
 }
 if(ctx.state!=='running')mixer.unlock().then(()=>{if(paused)mixer.pause()}).catch(()=>{})
}
function listen(){
 if(!mixer)return
 const p=player.at,r=camera.matrixWorld.elements
 mixer.listen([p.x,1.3,p.z],[r[0],r[1],r[2]])
 mixer.ambience(stage===2&&Math.abs(p.z)<3?.64:stage===1?.095:.28)
 peakVoices=Math.max(peakVoices,mixer.stats.active)
}
function cue(id,p,volume=1,pitch=1,group='duel',priority=5,range=28){
 if(!mixer||paused)return
 const cover=stage===2&&p.z*player.at.z<0&&(army.gate||Math.abs(p.x)>4)?.8:0
 if(mixer.play(id,{position:[p.x,p.y??1,p.z],group,volume,pitch,priority,range,
   obstruction:cover,limit:group==='field'?9:group==='foley'?5:8,variation:.067}))
  soundLog[id]=(soundLog[id]||0)+1
}
function fieldSound(id,p,interval,volume,range=50){
 if(!mixer||paused)return
 const d=Math.hypot(p.x-player.at.x,p.z-player.at.z)
 if(d>range)return
 const far=d>14,key=id+far
 if(clock<(deadlines.get(key)??0))return
 deadlines.set(key,clock+interval*(far?2.2:1))
 cue(id,p,volume,far?.86:1,'field',far?0:2,range)
}
function sound(kind,a,p){
 if(kind==='swing'){
  cue(['blade','pair','spear','axe'][a.w],a.at,a.heavy?1.25:.87,a.heavy?.83-a.level*.06:1)
  if(a.level)cue('axe',a.at,.73,.94)
 }else if(kind==='guard'||kind==='parry')cue(kind,p,kind==='parry'?1.44:.87,1,'duel',8)
 else if(kind==='wood')cue(kind,p,1.2)
 else{
  cue(kind==='cut'?'cloth':'armor',p,1,kind==='crush'?.78:1)
  if(kind==='crush')cue('cloth',p,.88,.75)
 }
}
function movementSound(a){
 if(a.kind!==a.lastHeard||a.timer<step*1.01){
  if(a.kind==='evade')cue(+a.key.split('/')[1]>=1090?'roll':'evade',a.at,.72)
  if(a.kind==='broken'){cue('break',a.at);cue('breath',a.at,.6)}
  if(a.kind==='dead')cue('fall',a.at)
  if(a.kind==='attack'&&a.charging)cue('charge',a.at,.23)
  if(a.kind==='shift'||a.kind==='attack')cue('rustle',a.at,.43,1,'foley',3)
  a.lastHeard=a.kind
 }
 if(a.charging&&a.timer>=.49&&a.timer-step<.49)cue('creak',a.at,.22,1.55)
 if(a.charging&&a.timer>=.96&&a.timer-step<.96)cue('guard',a.at,.24,1.42)
 if(!a.hp||!a.gait||!a.free||a.velocity.length()<.42)return
 // Use ankle height crossings, independent of rendering frequency.
 for(const [i,foot] of a.feet.entries()){
  const heights=a.heights??=[1,1]
  if(foot.y<.136&&heights[i]>=.136&&clock>(a.stepAt??0)){
   a.stepAt=clock+.16
   kickDust(foot,a.velocity)
   cue('step',foot,.62,stage?.89:1.26,'foley',3)
   cue('rustle',foot,.29,1.18,'foley',2)
   markStep(foot,a.yaw,false)
  }
  heights[i]=foot.y
 }
}
addEventListener('pagehide',e=>{
 if(!e.persisted){mixer?.dispose();ctx?.close()}
})

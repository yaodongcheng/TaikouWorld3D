// Reuse the combat atlas. Only the player's two hands need solving on a casting frame.
const solveHands=createPosePipeline(D.parents,{limbs:{0:18,1:19}})
function ninjaPose(a,world,row){
  const clip=clips[a.clip],index=row-clip.first
  const shot=world.magic.values().next().value
  if(!shot||!a.hp||(shot.started&&!shot.def.payload.dash))return row
  const pose=clip.data.slice(index*392,(index+1)*392)
  castingHands(pose,shot)
  evaluatePose(pose,crankStart)
  crowdTex.needsUpdate=true
  return crankStart
}
function castingHands(pose,shot){
  const targets=[]
  const f=Math.min(1,shot.age*6),reach=shot.def.payload.dash?Math.min(1,Math.max(0,(shot.age-.21)*3)):0
  for(let j=0;j<2;j++){
    const sign=j?-1:1
    const goal=j?[-.058-.095*reach,1.35-.24*reach,.31+.32*reach]:
      [.058+.28*reach,1.37-.29*reach,.32-.42*reach]
    targets.push({point:goal,pole:[sign*.86,.84,-.15],weight:f})
  }
  solveHands.step(pose,0,{targets})
}
const dojoSkills=['katon','shadow','spiral','chidori']
const dojoHints=['火遁  ·  远程爆燃，留下焦土','两道分身夹击，随后化烟','掌中凝聚旋流，突进并击退','雷电突进，麻痹敌人，击水导电']
let dojoIndex=0
function startDojo(i=dojoIndex,replay=false){
  if(!ranks[3])return
  if(!$('inspector').hidden)$('panel').click()
  $('workshop').hidden=true
  screening=false
  reset();choose(0);w.dojo()
  document.body.classList.add('dojo')
  $('dojo').textContent='返回引火'
  $('subject').options[0].text='忍者 01'
  dojoIndex=i
  Array.from($('ninjaBar').querySelectorAll('button')).forEach((b,j)=>b.classList.toggle('on',j===i))
  $('hint').dataset.help='数字键或按钮重演　·　左键自由施术　·　Esc 中断'
  cursor.visible=false
  if(!replay){
    if(follow)$('focus').click()
    angle=0;zoom=1
  }
  resize()
  if(replay)w.jutsu(dojoSkills[i],w.people[1].x,w.people[1].z)
}
$('dojo').hidden=!ranks[3]
$('dojo').onclick=()=>{
  if(w.player.ninja){reset();choose(0);angle=0;zoom=1;resize()}
  else startDojo()
}
Array.from($('ninjaBar').querySelectorAll('button')).forEach((b,i)=>b.onclick=()=>startDojo(i,true))

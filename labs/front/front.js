const worldGroup=new T.Group()
scene.add(worldGroup,sun.target)
let army,stage=location.hash==='#siege'?2:location.hash==='#court'?0:1
const titles=['落枫庭','野战 · 护阵','攻城 · 破关']
let cleared=false,defeat=false,advanceYaw=false
function setupStage(){
 cleared=defeat=advanceYaw=false
 courtObjects.forEach(o=>o.visible=!stage)
 worldGroup.visible=!!stage
 if(stage){
  if(!army)army=createArmy(worldGroup)
  army.reset(stage)
  player.at.set(stage===1?6.5:0,0,stage===1?6.4:8)
  enemy.at.set(player.at.x,0,stage===1?-.6:3.54)
  offset=stage===1?.33:.21
 }else{
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,far:67});sun.shadow.camera.updateProjectionMatrix();sun.target.position.set(0,0,0);keyDirection.set(-.83,1.22,.35).normalize()
  sun.position.copy(keyDirection).multiplyScalar(32)
  sky.position.set(0,0,0)
 }
 scene.fog.density=stage?.0098:.023
 for(const b of batches)b.mat.uniforms.haze.value=stage?.01:.018
 $('title').querySelector('b').textContent=titles[stage]
 $('title').querySelector('small').textContent='M  /  RB+B　切换战场'
}
function constrain(a){
 const p=a.at
 if(stage===1){
  p.x=clamp(p.x,-45,45);p.z=clamp(p.z,-50,27)
  if(Math.abs(p.z-9)<.74&&Math.abs(p.x)<31.3&&Math.abs(p.x-Math.round(p.x/13)*13)<5.32)p.z=p.z<9?8.26:9.74
 }else{
  p.x=clamp(p.x,-17,17);p.z=clamp(p.z,-18,27)
  if(Math.abs(p.z)<3.05&&(army.gate||Math.abs(p.x)>3.45)){
   if(!army.gate&&Math.abs(p.z)<2.7&&Math.abs(p.x)<4.1)p.x=3.44*Math.sign(p.x)
   else p.z=p.z<0?-3.05:3.05
  }
 }
}
function progress(){
 army.advance()
 if(stage===2&&!enemy.hp&&locked)advanceYaw=true
 if(!player.hp||defeat||cleared)return
 if(stage===1){
  if(!enemy.hp&&army.guns>=25)cleared=true
  else if(army.guns<25)defeat=true
 }else if(!enemy.hp&&!army.gate&&player.at.z< -10)cleared=true
}
function mission(){
 if(!stage)return ''
 const [left,right]=army.counts
 const score='我军 '+left+'　敌军 '+right+'　斩兵 '+army.kills
 if(stage===1)return '截杀赤胄　保住至少 25 名铁炮兵　'+army.guns+'/50　·　铁炮 '+army.shots+' 发<br>'+score
 return (enemy.hp?'击败门将':army.gate?'攻击中央木门':'沿金色标记突入内城　'+Math.max(0,player.at.z+10).toFixed(1)+' m')+'　·　门 '+army.gate+' / 1000　你造成 '+army.damage+'<br>'+score+'　登城 '+army.climbed
}
function ended(){return !player.hp||(!stage?!enemy.hp:cleared||defeat)}
function changeStage(next){
 stage=next;pause(true);started=false;reset()
}
for(const [i,title] of titles.entries()){
 const button=document.createElement('button');button.textContent=title
 button.onclick=()=>changeStage(i);$('stages').append(button)
}
const goal=new T.Mesh(new T.RingGeometry(1.8,1.87,64),new T.MeshBasicMaterial({color:0xffc651,side:T.DoubleSide,transparent:true,opacity:.84}))
goal.rotation.x=-pi/2;scene.add(goal)
function routeTarget(){
 const p=player.at
 if(p.z>2.75&&Math.abs(p.x)>2.8)return new V(0,0,3.6)
 if(p.z>5)return new V(0,0,1)
 return new V(0,0,-12)
}
function guide(){
 const marker=$('waypoint')
 goal.visible=stage===2&&!enemy.hp&&!ended()
 marker.hidden=!goal.visible
 if(!goal.visible)return
 const z=army.gate?3.4:routeTarget().z
 goal.position.set(0,.05,z)
 const p=new V(0,1.6,z).project(camera)
 const turn=delta(heading,angle(goal.position.clone().sub(player.at)))
 marker.textContent=(p.z>1||Math.abs(p.x)>.84?(turn>0?'◀ ':'▶ '):'◇ ')+(army.gate?'破门':'突入')
 marker.style.left=(p.z>1?(turn>0?8:92):clamp((p.x+1)*50,8,92))+'%'
 marker.style.top=clamp((1-p.y)*50,23,75)+'%'
}

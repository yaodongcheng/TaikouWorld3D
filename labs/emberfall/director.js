// Shot list advances on the fixed simulation clock, including pauses and frame skips.
let reel=null
function playReel(){
 if(paused||battle.started||reel)return
 reel={start:time,hidden:$('hud').hidden,step:0}
 $('hud').hidden=true;follow=false;view=8;trim=0
}
function stopReel(){
 if(!reel)return
 $('hud').hidden=reel.hidden;reel=null;view=3
}
function directAssault(){
 if(!reel)return
 const t=time-reel.start
 if(t>=1)startAssault()
 if(t>=[3.08,11.52,18.81][reel.step]&&phase==='ready'){
  active=[1,0,2][reel.step++];fire()
 }
 if(t>=26.5){stopReel();preset(0)}
}
function reelCamera(){
 const t=time-reel.start
 function lens(p,target,fov){
  camera.position.copy(p);anchor.copy(target);camera.lookAt(target)
  camera.fov=fov;camera.updateProjectionMatrix()
 }
 function track(start,end,from,to,subject,fov){
  const k=clamp((t-start)/(end-start))
  lens(xyz(...from).lerp(xyz(...to),k),xyz(...subject),fov)
 }
 if(t<1.8)track(0,1.8,[7.85,1.04,14],[6.9,1.42,13.25],[1.95,3.53,-1],42)
 else if(t<3.07)track(1.8,3.07,[-10.48,7.87,-42.29],[-9.7,8.22,-42.19],[-4,6.54,-44.88],50)
 else if(t<4.31)track(3.07,4.31,[-12,1.96,6],[-10.92,2.04,7],[0,4.49,.92],55)
 else if(t<7.66){
  const focus=phase==='air'?boulder.position:hitPoint
  const k=smooth(4.31,7.66,t)
  lens(focus.clone().add(xyz(7.9-3*k,3.13,11.95-3*k)),focus,42)
 }else if(t<9.75)track(7.66,9.75,[4.72,1.58,1.22],[4.15,1.3,1.48],[2.2,1.16,2.92],44)
 else if(t<11.52)track(9.75,11.52,[.43,2.68,-31.7],[-1.32,2.24,-31.48],[-5.72,1.07,-37.3],53)
 else if(t<12.91)track(11.52,12.91,[6.61,1.16,12.4],[5.69,1.65,12.8],[1.22,3.97,-1.6],51)
 else if(t<16.28)track(12.91,16.28,[-8.4,8.63,-30],[-11.87,7.37,-31.3],[-17,7.52,-42.6],52)
 else if(t<19.72)track(16.28,19.72,[6,13.1,-30.4],[-3.51,10.41,-29.7],[-5,1,-36.5],58)
 else if(t<22.1){
  const focus=phase==='air'?boulder.position:phase==='swing'?tip():hitPoint
  lens(focus.clone().add(xyz(-5.8,2.1,8.2)),focus,49)
 }else track(22.1,26.5,[15.1,8.34,-24.72],[14.1,15.4,-9.37],[-4,6.12,-43.18],58)
}

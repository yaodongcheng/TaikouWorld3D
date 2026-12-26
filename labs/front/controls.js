// Device bindings feed logical actions. Chords consume only their trigger.
const bindings={
 KeyB:'vista',KeyM:'arena',KeyG:'monitor',KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right',KeyC:'walk',ShiftLeft:'sprint',Space:'modifier',
 Mouse0:'light',Mouse2:'heavy',KeyJ:'light',KeyI:'heavy',KeyK:'evade',KeyX:'evade',KeyQ:'guard',Mouse1:'lock',KeyF:'lock',
 Digit1:'high',Digit2:'mid',Digit3:'low',KeyE:'next',KeyO:'rival',KeyR:'reset',KeyP:'pause',KeyT:'style',
 KeyH:'help',Backquote:'debug',KeyN:'dummy',KeyU:'practice',Period:'step',KeyL:'slow',KeyV:'quality',
 KeyZ:'modifier',Pad0:'evade',Pad1:'next',Pad2:'light',Pad3:'heavy',Pad4:'guard',Pad5:'modifier',
 Pad7:'sprint',Pad6:'walk',Pad8:'help',Pad9:'pause',Pad10:'centre',Pad11:'lock',Pad12:'high',Pad13:'low',Pad14:'mid',Pad15:'next',
 Enter:'play'
}
const chords={next:'arena',heavy:'high',light:'mid',evade:'low'}
class Controls{
 constructor(map,emit){this.map=map;this.emit=emit;this.padHeld=new Set();this.clear()}
 clear(){this.keys=new Map();this.stick=new V()}
 down(key){for(const v of this.keys.values())if(v.key===key)return true;return false}
 change(code,pressed,now=performance.now()){
  const old=this.keys.get(code)
  if(!pressed){
   if(old){this.keys.delete(code);this.emit(old.key,'release',(now-old.t)/1000)}
   return
  }
  if(old||!this.map[code])return
  const raw=this.map[code],key=this.down('modifier')&&chords[raw]||raw
  this.keys.set(code,{key,t:now});this.emit(key,'press',0)
 }
 poll(pad,dt){
  const radial=radialStick
  for(const i of [5,0,1,2,3,4,6,7,8,9,10,11,12,13,14,15]){
   const button=pad?.buttons[i]
   const pressed=i===6||i===7?triggerPressed(button?.value??0,this.padHeld.has(i)):!!button?.pressed
   if(pressed===this.padHeld.has(i))continue
   if(pressed)this.padHeld.add(i);else this.padHeld.delete(i)
   this.change('Pad'+i,pressed)
  }
  const axes=pad?.axes||[]
  const [x,y]=radial(axes[0],axes[1]),[rx,ry]=radial(axes[2],axes[3])
  this.stick.set(x,0,-y)
  for(const v of this.keys.values())if(!v.long&&performance.now()-v.t>250){
   v.long=true;this.emit(v.key,'hold',.25)
  }
  return [rx*Math.abs(rx)**.3*dt*3.2,ry*Math.abs(ry)**.3*dt*2.1]
 }
 read(yaw,lock){
  const d=k=>+this.down(k)
  const move=new V(d('left')-d('right')-this.stick.x,0,d('up')-d('down')+this.stick.z).clampLength(0,1).applyAxisAngle(up,yaw)
  return {move,lock,guard:d('guard'),walk:d('walk'),heavy:d('heavy'),sprint:d('sprint')}
 }
}

import {radialStick,triggerPressed,createGamepadReader} from '@astra/engine/input'
import * as T from 'three'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const checks=`
let all=[],paused=false,events=[],vibration
const navigator={getGamepads:()=>all},document={hasFocus:()=>true}
const up=new V(0,1,0),controls=new Controls(bindings,(...e)=>events.push(e))
function pause(v){paused=v;controls.clear()}
function make(i){
 return {index:i,connected:true,id:'test '+i,mapping:'standard',axes:[0,0,0,0],
 vibrationActuator:{playEffect:(type,o)=>{vibration=[type,o]}},
 buttons:Array.from({length:16},()=>({value:0,pressed:false}))}
}
const idle=make(0),p=make(1)
function set(ids=[],axes=[0,0,0,0]){
 p.axes=axes
 p.buttons.forEach((b,i)=>{b.pressed=ids.includes(i);b.value=+b.pressed})
 return readPad(1/60)
}
all=[idle,p];set();assert.equal(pad.index,0)
set([5,3]);assert.equal(pad.index,1);assert(controls.down('high')&&!controls.down('heavy'))
set([5,3]);assert.equal(events.filter(e=>e[0]==='high'&&e[1]==='press').length,1)
set()
for(const [idx,key] of [[0,'low'],[2,'mid'],[1,'arena']]){
 set([5,idx]);assert(controls.down(key));set()
}
for(const [idx,key] of [[0,'evade'],[1,'next'],[2,'light'],[3,'heavy'],[4,'guard'],[6,'walk'],[7,'sprint'],[8,'help'],[9,'pause'],[10,'centre'],[11,'lock'],[12,'high'],[13,'low'],[14,'mid'],[15,'next']]){
 set([idx]);assert(controls.down(key));set();assert(!controls.down(key))
}
set([3]);controls.keys.get('Pad3').t-=500;set([3]);set()
assert.deepEqual(events.filter(e=>e[0]==='heavy').slice(-3).map(e=>e[1]),['press','hold','release'])
set([],[.1,-.1,.1,.07]);assert.equal(controls.stick.length(),0)
const xy=set([],[.68,-.68,1,-1])
assert(controls.stick.length()>.91&&controls.stick.length()<1&&xy[0]>0&&xy[1]<0)
p.buttons[7].value=.42;readPad(.02);assert(controls.down('sprint'))
p.buttons[7].value=.26;readPad(.02);assert(controls.down('sprint'))
p.buttons[7].value=.12;readPad(.02);assert(!controls.down('sprint'))
rumble('crush');assert.equal(vibration[0],'dual-rumble')
set([4]);all=[idle];readPad(.02);assert(paused&&!controls.down('guard'))
idle.mapping='';readPad(.02);assert(!pad)
console.log('Standard controller, device choice, dead zone, trigger hysteresis, chords, hold, disconnect, vibration request OK')
`
new Function('radialStick','triggerPressed','createGamepadReader','V','assert','addEventListener',read('controls.js')+'\n'+read('pad.js')+'\n'+checks)(radialStick,triggerPressed,createGamepadReader,T.Vector3,assert,()=>{})

// Offline device selection only. Run the actual pollers with synthetic pads,
// stopping at the command boundary. Does not load game bundles or hardware.
import {menuButton} from '../src/web/shared/character-control.mjs'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

function section(file,from,to){
  const text=readFileSync(new URL('../'+file,import.meta.url),'utf8')
  const start=text.indexOf(from),end=text.indexOf(to,start+from.length)
  assert.ok(start>=0&&end>start,file+' 结构变化，复核设备采样入口')
  return text.slice(start,end)
}
export function auditDevices(){
  const front=section('labs/front/pad.js','let pad=null','function rumble(')
  const desk=section('src/web/sim/desk.mjs','const bookDevice=','function cover(')
  const field=section('src/web/sim/interaction.mjs','const fieldDevice=','const ray=')
  const {createGamepadReader}=createRequire(import.meta.url)('@astra/engine/input')
  const rows=[]
  for(const active of [0,1]){
    const pads=Array.from({length:active+1},(_,index)=>({
      index,id:'pad'+index,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:18},()=>({pressed:false,value:0}))
    }))
    const sample=(code,env={})=>runInNewContext(code+';idle();const initial=poll();activate();[initial,poll(),poll()]',{
      navigator:{getGamepads:()=>pads},document:{hasFocus:()=>true},createGamepadReader,...env,
      idle:()=>Object.assign(pads[active].buttons[0],{pressed:false,value:0}),
      activate:()=>Object.assign(pads[active].buttons[0],{pressed:true,value:1})
    },{timeout:500})
    const [initial,selected,held]=sample(front+';function poll(){return readPad(1/60)}',{
      controls:{padHeld:[],poll:p=>p?.index}
    })
    assert.equal(initial,0,'初始空闲设备')
    assert.equal(held,selected,'按住期间不应切换设备')
    const menu=[],commands=[]
    sample(desk+';const poll=bookPad',{menuButton,lastPad:null,bookInput:key=>menu.push(key)})
    sample(field+';function poll(){pad(1/60)}',{
      buttons:new Set(),map:{directions:{}},camp:true,panel:{hidden:true},lock:null,
      rig:{look(){}},padActive:false,stick:[0,0],press:key=>commands.push(key)
    })
    rows.push({active,selected,menu,commands,pass:selected===active&&menu.join()==='Enter'&&commands.join()==='ok'})
  }
  return rows
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const rows=auditDevices()
  console.log('模拟标准手柄，A 持续两次轮询。仅检查选择与指令，未测实体设备或画面。')
  for(const r of rows)console.log('活动设备',r.active,'阵前选取',r.selected,'尾张开卷',r.menu,'尾张现场',r.commands,r.pass?'通过':'存在差异')
  if(rows.some(r=>!r.pass))process.exitCode=2
}

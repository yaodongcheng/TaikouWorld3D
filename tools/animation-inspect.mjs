// Offline developer viewer. Use the graph, clips and actors captured in that run,
// never the definitions from a possibly newer checkout.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
const name=process.argv[2]
if(!/^[a-z0-9][a-z0-9_-]*$/i.test(name??''))throw Error('需要本机录像目录名')
const dir=resolve('docs/.local',name)
const data=JSON.parse(readFileSync(resolve(dir,'动画.json'),'utf8'))
const entries=Object.entries(data)
let sound=null
if(existsSync(resolve(dir,'音轨.json'))){
  const {timeOrigin,track}=JSON.parse(readFileSync(resolve(dir,'音轨.json'),'utf8'))
  const [start,,frames]=JSON.parse(readFileSync(resolve(dir,'timing.json'),'utf8'))
  const input=JSON.parse(readFileSync(resolve(dir,'操作.json'),'utf8'))
  const at=Object.fromEntries(input.filter(([,a])=>Array.isArray(a)&&Object.hasOwn(data,a[0]))
    .map(([t,a])=>[a[0],t+start-frames[0][1]]))
  sound={at,events:track.map(e=>({...e,seconds:(timeOrigin+e.time)/1000-frames[0][1]}))}
}
if(!entries.length)throw Error('没有动作记录')
for(const [label,{layers,actors}] of entries){
  if(!/^[a-z0-9_-]+$/i.test(label)||!existsSync(resolve(dir,label+'.jpg')))throw Error('截图缺失 '+label)
  for(const a of Object.values(actors))for(const layer of ['base','weapon']){
    if(!layers[layer].some(s=>s.name===a[layer]))throw Error('未登记的状态 '+a[layer])
  }
}
writeFileSync(resolve(dir,'animation.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>清洲 · 动画状态检查</title>
<style>
*{box-sizing:border-box}body{max-width:1450px;margin:auto;padding:2vw;background:#14191f;color:#edf0ef;font:15px/1.6 system-ui}
h1{font-size:23px;margin:0 auto 0 0}header,nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header{margin-bottom:18px}
button,select{font:inherit;background:#242c35;border:1px solid #45515c;color:inherit;padding:5px 10px;border-radius:5px;cursor:pointer}
button:hover,select:hover{border-color:#eac38c}main{display:grid;grid-template-columns:1.55fr 1fr;gap:24px}img{width:100%;display:block}
article{min-width:0}h2{color:#eac38c;font-size:16px;margin:14px 0 5px}aside h2:first-child{margin-top:0}
section{display:grid;grid-template-columns:1fr 5em;gap:2px;border-bottom:1px solid #303740;padding:3px 9px}
.active{color:#94f8db;background:#16453f;box-shadow:inset 3px 0 #94f8db}
code,small{color:#aebfcb}code{font-size:12px;grid-column:1/-1;overflow-wrap:anywhere}
b{text-align:right;font-size:13px}p{white-space:pre-wrap;margin:6px 0}a{color:#eac38c} @media(max-width:890px){main{display:block}}
</style>
<header><h1>清洲　/　角色动画检查</h1><nav><button id="back">上一采样</button><select id="frame" aria-label="操作采样"></select><button id="next">下一采样</button><select id="who" aria-label="人物"></select></nav></header>
<main><article><img id="shot" alt="操作附近的实机画面"><small>画面在读取状态后截取，可能相差数帧。切换人物只查看当时的记录。　<a href="操作.json">输入记录</a>　<a href="sunrise.mp4">连续实机</a></small>
<h2>当前姿势</h2><p id="status"></p><div id="audio" hidden><h2>动作音轨　·　采样附近的已播放事件</h2>
<audio style="width:100%" id="mix" controls preload="metadata"></audio>
<small>下方按所选人物过滤。播放器保留现场完整混音，时间从本次实录起算。</small><p id="markers"></p></div>
<h2>主控最近的状态变化 · 新到旧</h2><p id="events"></p>
<h2>现场动作绑定 · 编号 / 总帧数</h2><p id="clips"></p></article><aside id="rules"></aside></main>
<script>
const data=${JSON.stringify(data).replaceAll('<','\\u003c')}
const sound=${JSON.stringify(sound).replaceAll('<','\\u003c')}
const get=id=>document.getElementById(id),frame=get('frame'),who=get('who')
Object.keys(data).forEach((k,i)=>frame.add(new Option((i+1)+'　'+k,k)))
if(sound){
 get('audio').hidden=false
 get('mix').src='sunrise.mp4'
}
function change(){
 const k=frame.value,actors=data[k].actors,last=who.value
 if(sound)get('mix').currentTime=Math.max(0,sound.at[k]-1.5)
 get('shot').src=k+'.jpg'
 who.replaceChildren()
 for(const id in actors)who.add(new Option(id+(actors[id].controlled?' · 主控':''),id))
 who.value=Object.hasOwn(actors,last)?last:Object.keys(actors).find(id=>actors[id].controlled)??who.value
 render()
}
function render(){
 const {actors,layers,events,clips}=data[frame.value],a=actors[who.value],r=get('rules')
 if(sound){
   const t=sound.at[frame.value]
   const lines=sound.events.filter(e=>e.actor===who.value&&e.seconds>=t-1.5&&e.seconds<t+.6)
   get('markers').textContent=lines.map(e=>e.seconds.toFixed(2)+' 秒　'+e.clip+' / '+e.frame+' 帧　'+e.event).join('\\n')||'此段无已播放事件'
 }
 r.replaceChildren()
 for(const layer of ['base','weapon']){
   const h=document.createElement('h2')
   h.textContent=(layer==='base'?'基础层':'武器层')+'　'+a[layer]+'　'+Math.round(a[layer+'Weight']*100)+'%'
   r.append(h)
   for(const s of layers[layer]){
     const e=document.createElement('section'),b=document.createElement('b'),c=document.createElement('code')
     e.className=s.name===a[layer]?'active':''
     e.textContent=s.label+'　'+s.name
     b.textContent=Math.round(s.fade*1000)+' ms'
     c.textContent=s.condition
     e.append(b,c);r.append(e)
   }
 }
 const t=a.recovery
 get('status').textContent=[a.base,a.weapon,a.cut&&('第 '+a.sequence+' 刀　'+a.cut+' / '+a.sample),a.frame!=null&&('跳跃帧 '+a.frame.toFixed(1)),t&&('收势 '+t.id+'　原片帧 '+t.frame.toFixed(1)+'　已过 '+t.ticks+' 拍')].filter(Boolean).join('　·　')
 get('events').textContent=events.slice().reverse().map(e=>e.actor+'　'+(e.type==='strike'?'出招 '+e.id+' #'+e.sequence:e.type==='recovery'?'收势 '+(e.active?'开始':'结束'):((e.from??'初始')+' → '+e.to))).join('\\n')
 get('clips').textContent=Object.entries(clips).map(([k,v])=>k+'　'+v.id+' / '+v.frames).join('　　 ')
}
get('back').onclick=()=>{if(frame.selectedIndex>0){frame.selectedIndex--;change()}}
get('next').onclick=()=>{if(frame.selectedIndex+1<frame.length){frame.selectedIndex++;change()}}
frame.onchange=change;who.onchange=render
frame.value=data.chain?'chain':frame.value;change()
</script></html>`)
console.log(name,entries.length,'samples')

import {compileCurve} from '@astra/engine/curves'
import {channels as curveChannels,curveFor} from './atlas.js'

// Edits stay local while dragging. Committing on release makes one undo entry.
function createLifeGraph(commit){
  const canvas=$('curveGraph'),ctx=canvas.getContext('2d')
  let curve,field,selected=0,drag=null,original
  const margin=16,top=14,width=canvas.width-2*margin,height=canvas.height-54
  const X=t=>margin+t*width,Y=v=>top+height*(1-v/curveChannels[field])
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
  const round=n=>Math.round(n*100)/100
  function draw(){
    const {keys}=curve,last=keys.length-1,sample=compileCurve(curve)
    const [time,value]=keys[selected]
    $('curveInfo').textContent=(selected+1)+' / '+keys.length+' 点'
    $('curveMode').value=curve.mode??'linear'
    $('keyTime').disabled=$('removeKey').disabled=selected===0||selected===last
    $('keyTime').value=time;$('keyValue').value=value
    $('keyValue').max=curveChannels[field]
    ctx.fillStyle='#091617';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.lineWidth=1.5;ctx.strokeStyle='#264340';ctx.beginPath()
    ctx.font='20px Consolas';ctx.textAlign='center'
    for(let i=0;i<=4;i++){
      const x=X(i/4),y=top+i*height/4
      ctx.moveTo(x,top);ctx.lineTo(x,top+height)
      ctx.moveTo(margin,y);ctx.lineTo(width+margin,y)
      ctx.fillStyle='#96b5b0'
      ctx.fillText((i*25)+'%',clamp(x,32,canvas.width-35),canvas.height-10)
    }
    ctx.stroke()
    const line=new Path2D()
    for(let i=0;i<=width;i+=2)line.lineTo(X(i/width),Y(sample(i/width)))
    ctx.lineWidth=4;ctx.strokeStyle='#ffce86';ctx.stroke(line)
    const fill=ctx.createLinearGradient(0,top,0,top+height)
    fill.addColorStop(0,'#ffc47449');fill.addColorStop(1,'#d8983105')
    line.lineTo(X(1),Y(0));line.lineTo(X(0),Y(0));line.closePath()
    ctx.fillStyle=fill;ctx.fill(line)
    for(let i=0;i<=last;i++){
      const [t,v]=keys[i]
      ctx.beginPath();ctx.arc(X(t),Y(v),i===selected?10:7,0,2*Math.PI)
      ctx.fillStyle=i===selected?'#97ffde':'#ffce86'
      ctx.fill();ctx.strokeStyle='#101c20';ctx.lineWidth=3;ctx.stroke()
    }
  }
  function point(e){
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
  }
  function move(t,v){
    const keys=curve.keys
    if(selected>0&&selected<keys.length-1){
      const a=keys[selected-1][0]+.01,b=keys[selected+1][0]-.01
      keys[selected][0]=+clamp(round(t),a,b).toFixed(7)
    }
    keys[selected][1]=round(clamp(v,0,curveChannels[field]))
    draw()
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag!==null)return
    const [x,y]=point(e)
    original=structuredClone(curve)
    let best=22,pick=-1
    curve.keys.forEach(([t,v],i)=>{
      const d=Math.hypot(X(t)-x,Y(v)-y)
      if(d<best){best=d;pick=i}
    })
    if(pick<0){
      const t=round((x-margin)/width)
      if(curve.keys.length>=16||t<=0||t>=1||curve.keys.some(k=>Math.abs(k[0]-t)<.009999))return
      pick=curve.keys.findIndex(k=>k[0]>t)
      curve.keys.splice(pick,0,[t,round(clamp(1-(y-top)/height,0,1)*curveChannels[field])])
    }
    drag=e.pointerId;selected=pick;canvas.setPointerCapture(drag);draw()
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag)return
    const [x,y]=point(e)
    move((x-margin)/width,(1-(y-top)/height)*curveChannels[field])
  }
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag)return
    drag=null
    if(JSON.stringify(curve)!==JSON.stringify(original))commit(field,curve)
  }
  canvas.onlostpointercapture=e=>{
    if(e.pointerId!==drag)return
    drag=null;curve=original;selected=0;draw()
  }
  $('curveMode').onchange=()=>{curve.mode=$('curveMode').value;draw();commit(field,curve)}
  $('keyTime').onchange=$('keyValue').onchange=()=>{
    const t=$('keyTime').valueAsNumber,v=$('keyValue').valueAsNumber
    if(!Number.isFinite(t)||!Number.isFinite(v)){draw();return}
    move(t,v);commit(field,curve)
  }
  $('removeKey').onclick=()=>{
    if(selected===0||selected>=curve.keys.length-1)return
    curve.keys.splice(selected,1);selected--;draw();commit(field,curve)
  }
  return function show(settings){
    drag=null;field=$('curveField').value
    curve=structuredClone(curveFor(settings,field))
    selected=Math.min(1,curve.keys.length-1);draw()
  }
}

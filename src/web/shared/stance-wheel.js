// Four independent silhouettes drawn against the supplied HUD reference.
// Coordinates are in the reference crop, extending past its clipped tips.
const poses=[
  {id:3000,head:[129,53],body:
    'M116 60L119 63L126 62Q134 54 141 55Q151 60 151 73L147 81L148 88L143 91L144 97L135 97L128 101L123 87L125 76L110 74Q99 74 102 62L103 52L98 49L103 44L101 41L108 34L114 38L111 45L115 47L112 52L113 61Z',
    sword:'M98 51L95 47L108 33L104 31L111 25L115 28Q153 8 182 4L188 7Q149 18 118 35L119 39L112 43L110 39Z',
    ink:'M108 51L108 64Q108 68 122 68M114 55L112 65L125 65M132 61Q147 61 141 77L138 80M124 75L130 74L134 69M125 87L148 79M126 91L147 84M136 88L134 97M106 43L111 47M103 47L107 50'},
  {id:2000,head:[92,91],body:
    'M91 102L100 95Q113 98 115 112L111 125L105 134L107 140L101 144L88 144L85 140L80 148L81 154L74 157L66 152L62 154L58 150L62 146L61 142L67 139L71 142L78 137L87 127L86 116L89 107Z',
    sword:'M77 155L72 159L63 151L60 155L57 150L60 146Q30 122 15 98L14 87Q38 120 65 141L68 137L73 142L70 146Z',
    ink:'M88 107Q107 90 108 112L101 127L83 142M96 111L91 126L79 141M88 144L102 137M89 135L106 130M100 128L107 118M69 144L74 151M73 143L78 148'},
  {id:0,head:[179,85],body:
    'M174 97L182 90Q194 94 195 111Q198 123 187 135L190 139L185 144L179 143L172 150L166 150L163 143L158 141L160 135L170 134L170 120L173 110L176 101Z',
    sword:'M151 133L153 127L175 137L179 132L184 135L183 140Q217 154 256 154L250 159Q214 159 180 146L177 151L172 147L174 143Z',
    ink:'M178 103Q186 96 190 108L189 124L177 138M181 107L182 121L174 134M172 132L184 132M171 125L179 125M164 136L166 141M168 137L170 144'},
  {id:4000,head:[129,122],body:
    'M126 134L135 125L140 123Q153 134 153 149L149 155L150 164L145 171L143 181L133 185L123 182L124 171L128 159L127 150L130 141Z M130 156L130 169L124 178L119 181L120 186L114 190L111 196L116 201L122 199L123 194L128 191L127 187L135 179L141 168L143 154Z',
    sword:'M128 173L133 177L122 193L125 197L122 201L116 200Q86 223 48 246L53 238Q89 213 110 195L108 191L112 188L116 190Z',
    ink:'M128 142Q136 127 144 137L144 150L139 157M136 146L134 163L129 174L121 184M143 155L138 169L128 184M129 175L143 180M125 181L131 184M117 184L124 190M113 190L121 195'}
]
const size=270,res=2
function layer(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size*res
  const c=canvas.getContext('2d')
  c.setTransform(res,0,0,res,0,0)
  c.translate(2,12)
  c.lineCap=c.lineJoin='round'
  return c
}
function paint(c,d,fill,stroke,width=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
}
function gradient(g,...colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function bristle(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function wheel(){
  const c=layer(),r=bristle(5211)
  c.translate(134,112)
  c.fillStyle=gradient(c.createRadialGradient(0,0,0,0,0,103),'#17192bd4','#181b2bb2','#242639a1','#080a1000')
  c.fillRect(-104,-104,208,208)
  function arc(radius,width,col,from=0,to=2*Math.PI){
    c.beginPath();c.arc(0,0,radius,from,to);c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  c.globalAlpha=.72
  c.shadowColor='#e6ecffcc';c.shadowBlur=17
  arc(69,4,'#b7bbc59a');c.shadowBlur=0
  arc(74,2,'#141421a1');arc(65,2.5,'#080911c7')
  arc(69,1,'#fffae9a4');arc(71,1,'#e3e3df66')
  arc(68,1.4,'#cecbc394',-.9,2.7);arc(39.5,1.4,'#c6c5c39c')
  arc(38,1,'#151522b8');arc(41,1,'#0809106e')
  for(let i=0;i<350;i++){
    const a=r()*6.28,rad=i<55?39+r()*3:66+r()**2*22
    arc(rad,.25+r()*.88,r()<.52?'#11101b47':'#f7f4e823',a,a+.02+r()*.69)
  }
  return c.canvas
}
function silhouette(pose,lit){
  const c=layer(),[x,y]=pose.head,r=bristle(2026+pose.id)
  const shape=layer()
  const head='M-10 5L-12 3L-11 0Q-11 -9 0 -10L4 -10L7 -12L9 -11L8 -8L10 -3L9 3L12 8L5 13L-3 12L-6 10L-9 10L-8 6Z'
  function figure(ctx,color,edge,width){
    for(const d of [pose.sword,...pose.body.split(' M').map((s,i)=>i?'M'+s:s)])paint(ctx,d,color,edge,width)
    ctx.save();ctx.translate(x,y);paint(ctx,head,color,edge,width);ctx.restore()
  }
  figure(shape,'#fff','#fff',.5)
  // The illuminated contour follows the union of head, body and blade.
  if(lit){
    c.shadowColor='#eff2ff';c.shadowBlur=24
    c.drawImage(shape.canvas,-2,-12,size,size)
    c.shadowBlur=13;c.drawImage(shape.canvas,-2,-12,size,size)
    c.shadowBlur=7;c.drawImage(shape.canvas,-2,-12,size,size)
  }
  c.shadowBlur=0
  figure(c,null,lit?'#fcfcffed':'#a8a5a39c',lit?3.6:2.3)
  const surface=layer()
  const bronze=gradient(surface.createLinearGradient(x-5,y-10,x+10,y+53),
    ...(lit?['#b6afa6','#837e73','#524e44','#302b27']:['#615c54','#49463e','#312e2b','#1e1a19']))
  figure(surface,bronze,null)
  paint(surface,pose.sword,gradient(surface.createLinearGradient(20,8,101,164),'#827b70','#5a5349','#26211c'),lit?'#eae3d6aa':'#bdb7aa66',.85)
  paint(surface,pose.ink,null,'#14131371',1.55)
  surface.save();surface.translate(-.85,-1)
  paint(surface,pose.ink,null,'#ddd4b83d',.9)
  surface.restore()
  surface.save();surface.translate(x,y)
  paint(surface,head,gradient(surface.createLinearGradient(-7,-9,7,10),lit?'#ada79c':'#625d57',lit?'#756e64':'#393630'),null)
  paint(surface,'M-9 -1L-3 -2L1 2L3 -3L8 -4M-8 4L-3 3M-6 9L-1 11L6 6M3 3L5 0',null,'#211d1a47',1.1)
  paint(surface,'M-9 -3L-5 -7L2 -9M-8 1L-4 1M3 5L6 3',null,'#ddd2b94d',1)
  surface.restore()
  for(let i=0;i<2300;i++){
    surface.fillStyle=r()<.53?'#f2ebd812':'#120e0a19'
    surface.fillRect(x-39+r()*76,y-14+r()*97,.4+r()*1.35,.4+r()*1.65)
  }
  surface.globalCompositeOperation='destination-in'
  surface.drawImage(shape.canvas,-2,-12,size,size)
  c.drawImage(surface.canvas,-2,-12,size,size)
  return c.canvas
}

// Cache the small paint layers across retries. No work in the per-frame HUD loop.
let ring,layers
export function createStanceWheel(){
  ring??=wheel()
  layers??=poses.map(p=>[silhouette(p,false),silhouette(p,true)])
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=canvas.height=size*res
  canvas.className='stanceWheel'
  canvas.setAttribute('role','img')
  return function show(parent,stance,label){
    if(canvas.dataset.stance!==String(stance)){
      const index=poses.findIndex(p=>p.id===stance)
      c.clearRect(0,0,canvas.width,canvas.height)
      c.drawImage(ring,0,0)
      layers.forEach((pair,i)=>{if(i!==index)c.drawImage(pair[0],0,0)})
      c.drawImage(layers[index][1],0,0)
      canvas.setAttribute('aria-label',label)
      canvas.dataset.stance=stance
    }
    parent.append(canvas)
  }
}

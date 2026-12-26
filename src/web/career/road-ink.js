// Miniature relief prints on the same stock as the career notebook.
// Rasterise once at load or when a map label first enters the viewport.
function careerRoadInk(source,frames){
 const ink='#263436',tea='#71402a',blue='#173847',rice='#f9e6be'
 function block(c,id,x,y,w,h){
  const f=frames[id]
  c.drawImage(source,f.x,f.y,f.w,f.h,x,y,w,h)
 }
 function cut(c,d,colour=ink){
  c.fillStyle=colour;c.fill(new Path2D(d),'evenodd')
 }
 function ring(c,x,y,r,col,line){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2)
  if(line){c.lineWidth=line;c.strokeStyle=col;c.stroke()}
  else{c.fillStyle=col;c.fill()}
 }
 function hills(c){
  // The calendar medallion and the edge of the atlas share a landscape.
  ring(c,15,8,4.1,'#ae4b32')
  cut(c,'M-1 14L3 12 6 12 9 9 11 10 12 9 16 13 21 11 26 15V25H-1Z','#8e886e')
  cut(c,'M-1 17L4 16 7 14 11 15 14 14 17 15 21 12 25 12V24H-1Z','#476164')
  cut(c,'M-1 18L4 19 14 18.5 8 20 18 19 26 16V25H-1Z',blue)
  cut(c,'M2 8.4L6 7.9H14L9 8.65ZM12 10.2L17 9.9H23L18 10.45ZM5 17L13 16.6 16 17 8 17.4Z',rice)
  cut(c,'M4 19L5 12 3 13 5 10 5 8 4 9 6 4 7 8 6 7 8 11 6.6 10 9 14 6 12 6 19Z',ink)
 }
 const paths={
  person:'M9 2Q11 0 15 2L14 4Q19 6 16 12L14 14 12 15 9 13Q5 7 10 4ZM8 14L13 18 10 23H1L2 18ZM16 14L22 17 23 23H12Z',
  blade:careerMarks.武艺,
  party:'M12 3A3.6 3.6 0 1 0 12.01 3ZM5 6A2.7 2.7 0 1 0 5.01 6ZM19 6A2.7 2.7 0 1 0 19.01 6ZM6 21V16Q12 7 18 16V21ZM0 19V15Q3 11 7 13L4 16V19ZM24 19V15Q21 11 17 13L20 16V19Z',
  hero:'M12 0L15 8 23 10 15 13 12 24 9 14 1 12 9 9ZM12 5L12 12 15 11Z',
  purse:'M6 2L11 3 16 1 19 3 16 7 8 7ZM8 8L16 8 17 9 7 10ZM7 10Q0 15 3 20Q6 24 16 22Q25 20 20 13L17 10 15 10 18 15 13 10 10 10 7 15 8 10ZM13 14L16 17 13 20 10 17Z',
  traveller:'M3 20L4 15 8 10 10 6 7 3 11 4 14 1 14 5 17 6 17 9 23 15 21 18 18 18 15 15 12 14 14 21 4 23 9 17 6 18ZM14 8L16 9 14 10ZM1 16L4 8 8 5 5 9 7 8Z',
  fan:'M0 7Q12 -2 24 7L18 16Q12 12 6 16ZM4 6L9 13 8 12ZM9 4L11 13 11 10ZM15 4L13 13 13 10ZM20 6L15 13 16 12ZM6 16L12 19 18 16 13 21 14 23 10 23 11 21Z',
  keep:'M6 2L12 4 18 2 16 5 21 8 3 8 8 5ZM7 9H17L18 11 22 13 2 13 6 11ZM9 9H11V11H9ZM13 9H15V11H13ZM5 14H19L23 18H1ZM8 14H10V16H8ZM14 14H16V16H14ZM5 19H19L21 23H3ZM11 20H13V23H11Z',
  standards:'M4 1H6V23H4ZM7 3H21L19 10 21 17 7 16ZM11 9L14 12 17 9 14 6Z',
  pause:'M5 3L10 2 9 21 5 22ZM15 2L19 3 18 22 14 21Z',
  play:'M6 2L21 12 5 22Z',
  speed:'M1 3L12 12 1 21ZM12 3L23 12 12 21Z',
  fold:'M2 7L12 13 22 7 20 11 12 17 4 11Z',
  coins:'M1 13A11 10 0 1 0 23 13A11 10 0 1 0 1 13ZM9 10H15V16H9ZM3 13A9 8 0 1 0 21 13A9 8 0 1 0 3 13ZM4 13A8 7 0 1 0 20 13A8 7 0 1 0 4 13Z',
  mount:'M2 9L13 2 22 9 15 9 14 12 16 13 19 9 20 10 16 17 13 15 14 19 10 18 8 13 5 17 4 15 8 10ZM9 19L12 19 8 24 6 24ZM13 19L15 19 19 23 16 23Z'
 }
 function icon(name){
  const el=document.createElement('canvas')
  el.width=el.height=96;el.className='hudSprite';el.setAttribute('aria-hidden','true')
  const c=el.getContext('2d')
  c.scale(4,4)
  const key={layers:'wheel',scroll:'book',camp:'brush',ledgerFlag:'leaf'}[name]
  if(key)block(c,key,0,0,24,24)
  else if(name==='moon'){
   ring(c,12,12,11.85,blue);ring(c,12,12,11.16,rice,.26)
   c.beginPath();c.arc(12,12,10.65,0,Math.PI*2);c.clip()
   block(c,'memo',-14,-3,51,30)
   hills(c)
  }else if(name==='letter'){
   // Folded paper, held by a narrow cord.
   cut(c,'M1 5L23 4 22 19 2 20ZM2.5 6L12 13 21.8 5.5 12 15ZM2 18L8 12 9 13ZM22 18L15 13 16 12Z',rice)
   cut(c,'M15 4L16 4 15.6 19.4 14.6 19.4Z',blue)
  }else if(name==='clan'){
   ring(c,12,12,10.5,ink,1.2)
   c.translate(12,12);c.scale(.79,.79)
   paintCrest(c,'flower',ink)
  }else if(name==='towns'){
   cut(c,'M1 5L8 2 16 5 23 2 22 19 16 22 8 19 1 22ZM3 6L3 19 8 17 16 20 20.5 18 21 5 16 7 8 4Z',blue)
   cut(c,'M7.5 3H8.5V18H7.5ZM15.5 6H16.5V21H15.5ZM3 15L6 9 10 14 13 10 16 15 19 11 21 16Z',blue)
   ring(c,12,8.4,1.65,tea)
  }else if(paths[name]){
   if(name==='hero')ring(c,12,12,8.3,ink,1.2)
   cut(c,paths[name],name==='coins'?tea:ink)
  }
  return el
 }
 // The world caches each finished name sprite. Keep grain fixed to the
 // site, including when focus changes. Coordinates use a 32-unit board.
 const grades=new WeakMap()
 function tier(site){
  const known=grades.get(site)
  if(known&&known.size===site.size&&known.type===site.type)return known.tier
  const tier=settlementGrowth.resolve(site).tier
  grades.set(site,{size:site.size,type:site.type,tier})
  return tier
 }
 function letterSize(base,level){
  return Math.max(14,Math.round(base*[0,.88,1,1.12,1.24][level]))
 }
 function measure(textWidth,size,level){
  const h=Math.ceil(size*[0,1.58,1.72,1.82,1.91][level])
  return [Math.ceil(textWidth+h*1.51),h]
 }
 // Surface recipes run from the lit edge across the face to the lower lip.
 const castleWood=[
  null,
  ['#bc9274','#594231','#71513b','#533823','#332317'],
  ['#ab8567','#38251f','#53392e','#382821','#201917'],
  ['#ae7861','#32191a','#602e28','#43211e','#1d1514'],
  ['#a68e74','#15171b','#333134','#19181b','#0f0f10']
 ]
 const boards={
  3:['#faf9f2','#c2c3ba','#ebece5','#d5d6cb','#808377'],
  4:['#98a389','#233328','#425338','#243323','#141e1a'],
  5:['#82939c','#1a2a31','#304b57','#1b313e','#101b23']
 }
 function timber(c,w,site,level,active){
  const {id,type}=site,castle=type<3,market=type===3,grove=type===4,fort=type===5
  const framed=castle&&level>=2
  let seed=Math.imul(id,2654435761)>>>0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const edge=framed?level+2:fort?6:grove?3:1.7
  const board=new Path2D()
  board.moveTo(edge,0);board.lineTo(w-edge,0)
  if(framed)board.quadraticCurveTo(w-edge,edge,w,edge)
  else board.lineTo(w,edge)
  if(grove){board.lineTo(w-2,11);board.lineTo(w,16);board.lineTo(w-2,24)}
  board.lineTo(w,31-edge)
  if(framed)board.quadraticCurveTo(w-edge,31-edge,w-edge,31)
  else board.lineTo(w-edge,31)
  board.lineTo(edge,31)
  if(framed)board.quadraticCurveTo(edge,31-edge,0,31-edge)
  else board.lineTo(0,31-edge)
  board.lineTo(0,edge)
  if(framed)board.quadraticCurveTo(edge,edge,edge,0)
  board.closePath()
  c.shadowColor='#100d0bd1';c.shadowBlur=3;c.shadowOffsetY=2
  c.fillStyle='#170f0d';c.fill(board)
  c.shadowColor='transparent'
  c.save()
  c.clip(board)
  // Edge light, an inset face and a darker lip under the timber.
  const face=c.createLinearGradient(0,0,0,31)
  const tones=castle?castleWood[level]:boards[type]
  ;[0,.09,.34,.86,1].forEach((at,i)=>face.addColorStop(at,tones[i]))
  c.fillStyle=face;c.fillRect(0,0,w,32)
  const knot=w*(.15+.73*rand()),ky=rand()>.5?6:25
  const phase=rand()*6.28
  for(let i=0;i<54;i++){
   const y=i*.59,dy=y-ky
   const bow=dy*1.8*Math.exp(-Math.abs(dy)*.45)
   const light=rand()<.41
   // Keep the contrast of the grain at the sawn edges, away from fine strokes.
   const inkZone=market&&y>5&&y<26
   c.globalAlpha=(.045+.21*rand())*(light?.58:1)*(inkZone?.22:1)
   c.lineWidth=.3+.82*rand()
   c.strokeStyle=light?'#efd9ba':'#160e0b'
   c.beginPath()
   const a=rand()>.47?0:rand()*w,b=Math.min(w+4,a+14+rand()*w)
   for(let x=a;x<=b;x+=3){
    const t=(x-knot)/12
    c.lineTo(x,y+bow*Math.exp(-t*t)+.52*Math.sin(x*.083+y*.12+phase)+.3*rand())
   }
   c.stroke()
  }
  c.globalAlpha=1
  c.fillStyle=market?'#231d151c':'#160b084f'
  c.beginPath();c.ellipse(knot,ky,3.6,.88,-.04,0,Math.PI*2);c.fill()
  c.fillStyle='#201512b0';c.fillRect(0,29.8,w,1.4)
  c.fillStyle='#f3e1bf70';c.fillRect(0,.4,w,.7);c.fillRect(0,28.9,w,.52)
  if(grove||fort){
   // Split bamboo for the hidden villages, caulked hull boards at sea.
   for(const y of grove?[5,24]:[8,21]){
    c.fillStyle='#0d13188c';c.fillRect(0,y,w,1)
    c.fillStyle=grove?'#cdd5875c':'#90b0bc4f';c.fillRect(0,y+1,w,.76)
   }
  }
  if(framed){
   c.strokeStyle='#1c1210b8';c.lineWidth=.85;c.strokeRect(5,3,w-10,24.8)
   c.strokeStyle='#e7bb8a47';c.strokeRect(5.5,3.8,w-11,23.5)
  }
  if(framed&&level>=3){
   c.fillStyle=level===4?'#c3a782':'#936550'
   for(const y of [2.2,27.7])c.fillRect(6,y,w-12,.78)
  }
  // Larger shop signs gain a split indigo curtain behind the shop crest.
  if(market&&level>=2){
   c.fillStyle=level===2?'#304f57':level===3?'#233f4d':'#162f3d'
   c.fill(new Path2D('M7 0H31V28L25 29 24 24 23 29 16 29 15 24 14 29 7 28Z'))
   c.fillStyle='#e5e4cd99';c.fillRect(7,2.7,24,.65)
   if(level>=3)for(const y of [3,27])c.fillRect(32,y,w-38,.85)
  }
  if(active){
   c.fillStyle=market?'#ffffff69':'#ecc4993a'
   const start=market&&level>=2?31:0
   c.fillRect(start,0,w-start,32)
  }
  for(const side of [0,1]){
   c.save()
   if(side){c.translate(w,0);c.scale(-1,1)}
   if(framed){
    c.fillStyle=level===4?'#846548':level===3?'#583831':'#242523'
    c.fill(new Path2D('M0 0H12L7 5V26L12 31H0Z'))
    c.fillStyle=level===4?'#e0c095':'#8c8176';c.fillRect(1.4,4,.9,23)
    c.fillStyle='#0d0c0bd9';c.fillRect(6.2,4,.9,23)
    if(level===4){
     c.fillStyle='#d2bb8b'
     c.fill(new Path2D('M2 16L5 11 8 16 5 21Z M4 16L5 14 6 16 5 18Z'),'evenodd')
    }
   }else if(fort||grove){
    // Cord ends become double lashings on expanded sites.
    c.fillStyle='#120f0d9c';c.fillRect(3,0,5,31)
    c.strokeStyle=fort?'#bbab8d':'#929573'
    c.lineWidth=fort?1.6:1.15
    for(let k=0;k<(level===1?1:2);k++){
     c.beginPath();c.moveTo(4+k*2.4,0);c.lineTo(4+k*2.4,31);c.stroke()
    }
    if(level>=3){
     c.lineWidth=1.12;c.beginPath()
     c.moveTo(2,10);c.lineTo(9,21);c.moveTo(9,10);c.lineTo(2,21);c.stroke()
    }
   }else{
    c.fillStyle=market?'#31221745':'#31221791'
    for(const y of [6,20+rand()*5])c.fill(new Path2D('M0 '+y+'l'+(5+rand()*7)+' -.65L0 '+(y+1.1)+'Z'))
   }
   if(castle||market)for(const y of framed||level>=3?[7,24]:[15.7]){
    const x=framed?4.2:3.8
    ring(c,x,y,framed?1.22:1.46,'#201c1a')
    ring(c,x-.2,y-.35,framed?.74:1,framed?'#c5b8a5':'#737067')
   }
   c.restore()
  }
  c.restore()
  c.lineWidth=active?1.3:.84
  c.strokeStyle=active?'#eee4cb':'#141212e0';c.stroke(board)
 }
 function caption(c,site,w,h,active){
  const dark=site.type!==3,level=tier(site),unit=h/32
  const colour=dark?(active?'#fffcf1':'#f6eee1'):'#081617'
  c.save()
  c.translate(0,-h/2);c.scale(unit,unit)
  timber(c,w/unit,site,level,active)
  c.translate(19,15.6)
  const pigment=!dark?(level===1?'#0b3038':'#faf9f1'):site.type===4?'#cfddbc':site.type===5?'#ccdedf':'#e7dfce'
  if(site.type!==4)ring(c,0,0,9.52,pigment,1.05)
  c.scale(.76,.76)
  paintCrest(c,site.emblem.mark,pigment)
  c.restore()
  c.save()
  c.textBaseline='middle'
  if(dark){
   c.shadowColor='#140b07';c.shadowOffsetY=.95;c.shadowBlur=1.45
  }else{
   // Retain the fine Kai strokes at the 14 px map scale.
   c.lineJoin='round';c.lineWidth=.38;c.strokeStyle=colour
   c.strokeText(site.name,34*unit,.07*unit)
  }
  c.fillStyle=colour
  c.fillText(site.name,34*unit,.07*unit)
  c.restore()
 }
 return {icon,caption,measure,tier,letterSize}
}

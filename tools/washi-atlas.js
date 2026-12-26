// Offline sprite press. Open washi-atlas.html to export the authored artwork.
// The palette, fibre noise and edge ageing come from the playable book.
function printWashiAtlas(){
 const W=2048,H=1536,c=document.createElement('canvas')
 c.width=W;c.height=H
 const g=c.getContext('2d'),frames={}
 let randState=1560
 const rand=()=>((randState=Math.imul(randState,1664525)+1013904223>>>0)/4294967296)
 const ink='#382f23',light='#eed8ab',tea='#8b643c',navy='#1e3541'
 const backing=document.createElement('canvas')
 backing.width=1120;backing.height=1100
 const gl=backing.getContext('webgl2',{alpha:false,antialias:false})
 const vert='out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}'
 const frag=`uniform sampler2D fibre;uniform float seed;uniform vec3 base;uniform vec2 dims;
 in vec2 uv;out vec4 result;
 ${paperPatina}
 void main(){
  vec2 st=uv*dims;
  vec2 p=uv;
  float f=textureLod(fibre,st/315.,0.).x-.5;
  float threads=textureLod(fibre,st*vec2(.43,1.23)/256.,0.).y-.5;
  float wave=pulp(p*vec2(5.,7.)+seed).x;
  float pleat=p.x+.024*wave+.038*p.y-.27-.14*seed;
  float groove=pleat*260.*exp(-abs(pleat)*122.);
  float crease=groove*(.35+.65*smoothstep(.18,.96,p.y));
  vec3 k=base;
  if(base.r>.44){
   k=agePaper(k,p,seed,.94,0.);
   k=k*(1.+.056*wave+.15*f+.079*threads+.092*crease);
  }else{
   k*=1.+.19*wave+.27*f+.17*threads+.15*crease+.1*(p.y-.5);
   k+=.011*sin(st.x*2.)+.011*sin(st.y*2.);
  }
  result=vec4(k,1.);
 }`
 function shader(type,source){
  const s=gl.createShader(type)
  gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 const prog=gl.createProgram()
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,vert));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,frag))
 gl.linkProgram(prog);gl.useProgram(prog)
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());bindWashiFibre(gl)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 function ground(w,h,base,seed=0){
  gl.viewport(0,0,w,h)
  gl.uniform3fv(gl.getUniformLocation(prog,'base'),base)
  gl.uniform1f(gl.getUniformLocation(prog,'seed'),seed)
  gl.uniform2f(gl.getUniformLocation(prog,'dims'),w,h)
  gl.drawArrays(gl.TRIANGLES,0,3)
  g.drawImage(backing,0,backing.height-h,w,h,0,0,w,h)
 }
 const rice=[.87,.795,.657],blue=[.112,.205,.264],indigo=[.085,.139,.161]
 function sprite(key,x,y,w,h,draw,cap){
  if(x+w>W||y+h>H||frames[key])throw Error(key)
  for(const [name,r] of Object.entries(frames))if(x<r.x+r.w&&x+w>r.x&&y<r.y+r.h&&y+h>r.y)throw Error(name+' / '+key)
  frames[key]={x,y,w,h,...(cap?{slice:cap}:{})}
  g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()
  draw(w,h);g.restore()
 }
 function mark(d,color,width=0){
  const p=typeof d==='string'?new Path2D(d):d
  if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke(p)}
  else{g.fillStyle=color;g.fill(p)}
 }
 function oval(x,y,w,h,col,angle=0){
  const p=new Path2D();p.ellipse(x,y,w,h,angle,0,2*Math.PI);mark(p,col)
 }
 function rect(x,y,w,h,col,stroke=0){
  const p=new Path2D();p.rect(x,y,w,h);mark(p,col,stroke)
 }
 function edge(w,h,gap,rough,cut=0){
  const p=new Path2D(),a=gap,b=w-a,d=h-a
  p.moveTo(a,a)
  function line(x,y,u,v){
   let n=Math.ceil(Math.hypot(u-x,v-y)/2.6),r=0
   for(let i=1;i<=n;i++){
    r=(r+(rand()-.5)*1.6)*.77
    let e=(r+.38*Math.sin(i*.12)+.47*Math.sin(i*.055))*rough
    if(i===n)e=0
    p.lineTo(x+(u-x)*i/n+(x===u?e:0),y+(v-y)*i/n+(y===v?e:0))
   }
  }
  line(a,a,b,a);line(b,a,b,d-cut);p.lineTo(b-cut,d);line(b-cut,d,a,d);line(a,d,a,a)
  p.closePath();return p
 }
 function sheet(w,h,base,seed,rough=1,fold=0){
  const dark=base[0]<.44
  const silhouette=edge(w,h,5,rough,fold)
  g.save();g.clip(silhouette);ground(w,h,base,seed)
  mark(silhouette,dark?'#af916b99':'#452610b5',3)
  mark(silhouette,dark?'#cbb2823b':'#73542f22',10)
  for(let i=0;i<w*h/355;i++){
   const x=rand()*w,y=rand()*h
   oval(x,y,rand()*3+.4,rand()*.55+.13,rand()<.52?'#fff3d526':'#27160133',rand()*3)
  }
  if(fold){
   const x=w-5,y=h-5
   g.save();g.translate(x,y)
   const p=new Path2D('M0 0L-'+fold+' 0 Q-'+(fold*.93)+' -'+(fold*.74)+' 0 -'+fold+'Z')
   g.shadowColor='#402710ba';g.shadowBlur=5
   mark(p,'#ac8152')
   const f=new Path2D();f.moveTo(0,-fold);f.lineTo(-fold,0);f.lineTo(-fold*.91,-fold*.97);f.closePath()
   mark(f,dark?'#b59863':'#eddbb6');g.restore()
  }
  g.restore()
 }
 function waves(x,y,w,h,r,alpha,col){
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.globalAlpha*=alpha
  for(let j=0;j<=h/r*1.67+2;j++)for(let i=-1;i<w/(2*r)+1;i++){
   let a=x+(2*i+j%2)*r,b=y+j*.6*r
   for(const q of [.27,.48,.69,.90]){
    g.beginPath();g.arc(a,b,r*q,Math.PI*1.09,Math.PI*1.91)
    g.strokeStyle=col;g.lineWidth=1;g.stroke()
   }
  }
  g.restore()
 }
 function ruled(w,h,inset,color,offset=0){
  rect(inset+offset,inset,w-inset*2-offset,h-inset*2,color,2.1)
  rect(inset+offset+5,inset+5,w-inset*2-offset-10,h-inset*2-10,color,1)
 }
 function bind(w,h,dark){
  const y=[63,h*.29,h*.71,h-63],x=26
  rect(11,8,26,h-16,dark?'#090d1196':'#76422d3a')
  const thread=(path)=>{
   mark(path,'#120c08ba',6.8);mark(path,dark?'#ac8960':'#674734',4.3)
   mark(path,dark?'#eed3a2':'#b28155',1.6)
  }
  for(const v of y){oval(x,v,6,6,'#130e0bbb');thread('M6 '+(v+1)+'L26 '+v)}
  thread('M25 7L26 '+(h-7))
  for(let k=0;k<4;k++)oval(x,y[0]+k*2-3,4,1.6,k%2?'#a3825c':'#e3c594',-.2)
 }
 // Carved mountains in three impressions, mist bands, sails and shoreline pines.
 function landscape(w,h,dark){
  g.save();g.translate(dark?w:0,h*.575);g.scale((dark?-1:1)*w/700,h*.425/440)
  if(dark)g.globalAlpha=.60
  g.beginPath();g.rect(29,0,650,417);g.clip()
  const ink=dark?'#98afb2':'#415354'
  const layer=(alpha,fn)=>{g.save();g.globalAlpha*=alpha;fn();g.restore()}
  function range(y,amp,phase,alpha){
   const ridge=x=>y-amp*(.34+.21*Math.sin(.009*x+phase)+.21*Math.sin(.018*x+phase)+.061*Math.sin(.057*x+2*phase)+.045*Math.sin(.092*x))
   const path=new Path2D();path.moveTo(-2,293)
   for(let x=0;x<720;x+=2)path.lineTo(x,ridge(x)+rand()*3)
   path.lineTo(710,293);path.closePath()
   const wash=g.createLinearGradient(0,y-amp*.75,0,295);wash.addColorStop(0,ink);wash.addColorStop(1,ink+'00')
   layer(alpha,()=>mark(path,wash))
   layer(alpha*.81,()=>{for(let i=0;i<420;i++){
    const x=rand()*700,z=ridge(x)+2,l=rand()*20+5
    oval(x,z+l*.51,rand()*.93,l*.64,ink,.28*Math.sin(x*.04))
   }})
  }
  range(198,182,4.6,.17);range(252,159,.8,.17);range(290,156,1.8,.22)
  for(let i=0;i<98;i++){
   const x=rand()*700,y=86+rand()*210
   layer(rand()*.35,()=>oval(x,y,rand()*132,rand()*2.1,dark?'#1b2e38':'#e6d4b7'))
  }
  for(let i=0;i<400;i++)layer(rand()*.32,()=>oval(rand()*700,285+rand()*119,rand()*45,rand()*.9,ink))
  function sail(x,y,k){
   g.save();g.translate(x,y);g.scale(k,k)
   mark('M-36 0 Q-17 4 40 -3 L31 3 Q12 9 -30 6Z',ink)
   mark('M1 1 L1 -80 M-23 -3 L0 -73 M25 -2 L3 -61',ink,1.45)
   mark('M-11 -70 L17 -68 Q9 -45 22 -14 L-15 -11 Q-6 -35 -11 -70',ink)
   for(let i=-8;i<16;i+=5)mark('M'+i+' -66 L'+(i+2)+' -16',dark?'#213842':'#ead6b4',.6)
   g.restore()
  }
  layer(.41,()=>{sail(443,310,.84);sail(492,296,.43);sail(325,281,.26)})
  for(let i=0;i<8;i++){
   const x=315+rand()*210,y=25+rand()*92,k=rand()*.8+.34
   layer(.51,()=>{g.translate(x,y);g.scale(k,k);g.rotate(rand()*.65-.31)
    mark('M-16 -5 Q-5 -5 0 0 Q6 -7 17 -6 Q6 -5 0 4 Q-5 -2 -16 -5Z',ink)})
  }
  function pine(x,y,h,tilt){
   g.save();g.translate(x,y);g.scale(h/130,h/130);g.rotate(tilt)
   mark('M-6 2 Q6 -42 -3 -75 L5 -128 L1 -72 Q10 -30 3 2Z',ink)
   for(let i=0;i<9;i++){
    const direction=i%2?1:-1,v=-44-10*i,reach=(54-i*4)*direction
    mark('M0 '+v+' q'+reach*.4+' -14 '+reach+' -16',ink,2.6)
    for(let k=0;k<45;k++){
     const a=(rand()-.5)*43,b=(rand()-.5)*11
     oval(reach+a,v-20+b+Math.abs(a)*.28,rand()*6+1,rand()*3+1,ink,rand()*.9-.45)
    }
   }
   g.restore()
  }
  layer(.46,()=>{
   mark('M0 279 Q102 279 147 310 L188 324 211 343 318 371 0 365Z M704 346 L602 346 536 357 477 365 704 374Z',ink)
   for(let i=0;i<11;i++)pine(65+rand()*110,314+rand()*10,34+rand()*63,rand()*.6-.3)
   pine(105,314,157,.27);pine(154,319,113,.38);pine(567,360,59,-.3);pine(606,363,92,.08)
  })
  g.restore()
 }
 sprite('folio',0,0,704,1088,(w,h)=>{
  sheet(w,h,rice,.2,.88);landscape(w,h,false);bind(w,h,false);ruled(w,h,22,'#58472ecc',23)
 })
 sprite('cloth',712,0,704,880,(w,h)=>{
  sheet(w,h,indigo,.32,.86);landscape(w,h,true)
  waves(10,9,w-20,120,30,.12,light);bind(w,h,true);ruled(w,h,19,'#bfa477ac',21)
 })
 const quiet=[.805,.705,.547]
 function cartouche(w,h,b,f,s){
  sheet(w,h,b,s,1.28,0)
  const col=b[0]<.44?'#dbbe859f':'#614125bb'
  if(f)waves(w-127,9,118,h-18,20,.24,light)
  rect(13,13,w-26,h-26,col,1.55)
  for(const x of [18,w-18]){
   rect(x,14,.95,h-28,col)
   for(const y of [18,h-18])oval(x,y,2.65,2.65,col)
  }
 }
 for(const [i,name,substrate] of [[0,'normal',rice],[1,'focus',blue],[2,'pressed',indigo],[3,'disabled',[.617,.566,.48]]]){
  sprite(name,1424,i*116,616,108,(w,h)=>{
   cartouche(w,h,substrate,i===1,i*.33)
   if(i===2)rect(13,14,w-26,6,'#0004')
   if(i===1||i===2){
    const x=i===2?45:41
    g.translate(x,h/2)
    mark('M-10 -19 Q-3 -4 16 0 Q-3 5 -10 19 L-5 0Z',light)
    mark('M-14 -16 L-10 0 -14 16',light,1.25)
   }
  },[32,32,32,32])
 }
 sprite('label',1424,464,616,140,(w,h)=>{
  sheet(w,h,blue,.57,.83);waves(7,8,w-14,h-18,22,.42,light)
  g.translate(23,11);sheet(w-46,h-22,rice,.27,.76);ruled(w-46,h-22,12,'#47351fa8')
 },[46,46,46,46])
 sprite('turner',1424,612,616,110,(w,h)=>{
  cartouche(w,h,indigo,false,.34)
  for(const x of [106,w-106])rect(x,25,1,h-50,'#d6b886aa')
 },[30,112,30,112])
 function swipe(w,h,dark){
  const main=dark?'#1c3846':'#eed7aa'
  const p=new Path2D()
  p.moveTo(11,h*.26)
  for(let j=0;j<65;j++)p.lineTo(10+j*(w-30)/64,10+rand()*5+Math.sin(j*.2)*1.9)
  for(let j=0;j<30;j++)p.lineTo(w-21+rand()*18,15+j*(h-29)/29)
  for(let j=64;j>=0;j--)p.lineTo(10+j*(w-30)/64,h-10-rand()*5)
  for(let j=29;j>=0;j--)p.lineTo(4+rand()*14,15+j*(h-29)/29)
  p.closePath();mark(p,main)
  g.save();g.clip(p);ground(w,h,dark?blue:rice,.56)
  waves(w*.67,3,w*.35,h-6,22,.23,dark?light:ink)
  g.restore()
  for(let i=0;i<112;i++){
   const y=rand()<.5?13:h-13,x=rand()*w
   oval(x,y+rand()*13-6,10+rand()*42,.45,main+'66',rand()*.03)
  }
 }
 sprite('sumi',712,888,704,92,(w,h)=>swipe(w,h,true))
 sprite('gofun',712,988,704,92,(w,h)=>swipe(w,h,false))
 sprite('memo',0,1096,1088,312,(w,h)=>{
  sheet(w,h,rice,.09,1.6,40)
  ruled(w,h,22,'#5c412cbc')
  for(const x of [w*.26,w*.739]){
   const shade=g.createLinearGradient(x-18,0,x+28,0)
   shade.addColorStop(0,'#6c523000');shade.addColorStop(.41,'#74533837');shade.addColorStop(.48,'#fff4da75');shade.addColorStop(1,'#fff5db00')
   rect(x-18,9,46,h-18,shade)
  }
 },[52,60,52,60])
 for(const [i,name] of ['card','chosen'].entries())
  sprite(name,1096+i*480,1096,472,312,(w,h)=>{
   sheet(w,h,i?blue:rice,.56,1.15,i?32:16)
   const col=i?'#eed099b0':'#583920a6'
   ruled(w,h,19,col)
   waves(w-157,h-106,132,80,23,.21,i?light:ink)
   rect(41,41,3.1,h-82,col)
   if(i)mark('M364 5 L410 5 410 87 387 71 364 87Z',light)
  },[44,52,44,56])
 function icon(name,x,y,path,bright=false,thick=0){
  sprite(name,x,y,92,92,()=>{
   const col=bright?light:ink
   g.translate(8,8);g.lineCap='round';g.lineJoin='round'
   mark(path,col,thick)
  })
 }
 const arrows='M55 3 Q48 15 23 38 L55 72 42 70 8 38 41 7Z M59 17 L41 38 59 57 53 46 48 38Z'
 const book='M5 13 Q22 9 37 20 Q52 10 71 13 L71 62 Q50 60 37 69 Q22 59 5 62Z M37 20 L37 68 M13 22 L13 52 M21 24 L21 46 M28 27 L28 53 M49 26 L49 48 M59 23 L59 52'
 const feather='M8 70 Q27 41 40 24 Q50 12 71 6 Q68 26 54 40 L46 38 49 44 32 51 26 47 26 54 15 65 19 54 53 19 23 47Z M19 66 Q45 60 69 65 L57 68 62 70 21 70Z'
 const check='M3 36 Q11 32 18 39 L29 47 Q48 19 74 8 Q55 28 31 67 L23 60Z'
 const leaf='M15 7 L59 7 59 68 15 68 Z M23 8 L23 67 M39 17 L50 17 50 41 39 41Z M10 19 L23 19 M10 54 L23 54'
 const wheel='M24 10 L33 14 40 4 48 14 61 13 62 27 73 35 64 45 67 58 53 61 44 73 33 64 20 66 17 53 5 46 13 34 10 22 23 19 Z M39 20 A18 18 0 1 0 40 20Z'
 const shapes=[['prev',arrows,0],['book',book,4],['brush',feather,0],['check',check,0],['leaf',leaf,4],['wheel',wheel,4]]
 for(let i=0;i<shapes.length;i++)for(let j=0;j<2;j++){
  const [name,path,thick]=shapes[i]
  icon(name+(j?'-ivory':''),1432+i*102,734+j*99,path,!!j,thick)
 }
 for(const [j,name] of ['rule','rule-light','track','fill'].entries())
  sprite(name,1424,939+j*37,616,28,(w,h)=>{
   const col=[ink,light,'#d6bf9188','#dfb475'][j]
   if(j<2){
    oval(w/2,13,w*.49,1.45,col);oval(w/2,19,w*.48,.64,col)
    for(let i=0;i<130;i++)oval(rand()*w,12+rand()*3,rand()*16,.52,col+'77')
   }else if(j===2){
    rect(4,4,w-8,20,col,2)
    for(let i=1;i<10;i++)rect(w*.1*i,6,2,16,col)
   }else{
    rect(3,6,w-11,16,col)
    for(let i=0;i<240;i++)oval(rand()*w,4+rand()*20,rand()*23,.73,rand()<.4?'#68461966':'#ffe1a880')
   }
  })
 for(const [j,name] of ['tab','tab-on','tab-muted'].entries())
  sprite(name,j*368,1416,360,112,(w,h)=>{
   const p=new Path2D('M5 7L351 5 319 54 351 105 5 107Z')
   g.save();g.clip(p);ground(w,h,[rice,blue,quiet][j],.42)
   mark(p,'#69432888',4);rect(15,14,4,h-28,j===1?light:tea);g.restore()
  },[22,50,22,25])
 sprite('stitch',1104,1416,944,112,(w,h)=>{
  sheet(w,h,blue,.46,.7);waves(8,8,w-16,h-16,19,.46,light)
  rect(11,10,w-22,h-20,'#ba9967',1)
  for(let x=23;x<w;x+=56){
   oval(x,57,6,6,'#15150f');oval(x,55,6,5,'#07090d')
   if(x<w-56){oval(x+28,56,30,3,'#8e6237');oval(x+28,54,29,2,light)}
  }
 })
 return {canvas:c,manifest:{width:W,height:H,origin:'top-left',sliceOrder:'top right bottom left',frames}}
}


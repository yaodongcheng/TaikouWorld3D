// Hand-built indigo merchant. Local Z faces the street, Y is height.
// The four swatches share one sampler. Keep trim UVs inside the selected board.
const craftAtlas=await tex(assets.craft)
craftAtlas.anisotropy=8
const finish=new T.MeshStandardMaterial({map:craftAtlas,vertexColors:true,roughness:.88,
 side:T.DoubleSide,bumpMap:craftAtlas,bumpScale:.006})
function dyer(w,d,peak){
 const f=d/2,h=4.42,half=w/2
 const verts=[],uv=[],rgb=[],indices=[]
 let state=1560206
 const random=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
 const jitter=(a,b)=>a+(b-a)*random()
 const pale=0xf6f1e3,beam=0xc5bab1,old=0x998e88,edge=0x7e716c,shadow=0x494450
 function tint(c,k=1){return new T.Color(c).multiplyScalar(k)}
 function strip(type){
  if(type===0){
   const x=.009+Math.floor(random()*4)*.124
   return [x,.51,.105,.48]
  }
  if(type===1){
   const x=.507+Math.floor(random()*10)*.049
   return [x,.512,.043,.475]
  }
  return type===2?[.009,.01,.48,.48]:[.51,.012,.478,.474]
 }
 function quad(a,b,c,d,rect,dye,shade=.86){
  const [x,y,u,v]=rect,k=verts.length/3
  verts.push(...a,...b,...c,...d)
  uv.push(x,y,x+u,y,x+u,y+v,x,y+v)
  for(const factor of [shade,shade,1,1])rgb.push(dye.r*factor,dye.g*factor,dye.b*factor)
  indices.push(k,k+1,k+2,k,k+2,k+3)
 }
 // Chamfered timbers. The longitudinal dimension follows the grain, even on a rake.
 function timber(x,y,z,a,b,c,col=beam,tilt=0,type=0,roll=0){
  const s=[a,b,c],axis=a>=b&&a>=c?0:b>=c?1:2,A=(axis+1)%3,B=(axis+2)%3
  const m=s[A]/2,n=s[B]/2,L=s[axis]/2,bevel=Math.min(.009,m*.25,n*.25)
  const cos=Math.cos(tilt),sin=Math.sin(tilt),co=Math.cos(roll),si=Math.sin(roll)
  const rect=strip(type),dye=tint(col,jitter(.87,1.07))
  const profile=[[m-bevel,n],[-m+bevel,n],[-m,n-bevel],[-m,-n+bevel],[-m+bevel,-n],[m-bevel,-n],[m,-n+bevel],[m,n-bevel]]
  function at(j,len){
   const p=[];p[axis]=len;p[A]=profile[j][0];p[B]=profile[j][1]
   const X=co*p[0]-si*p[1],Y=si*p[0]+co*p[1]
   return [x+X,y+Y*cos-p[2]*sin,z+Y*sin+p[2]*cos]
  }
  const low=profile.map((_,j)=>at(j,-L)),high=profile.map((_,j)=>at(j,L))
  for(let i=0;i<8;i++){
   const j=(i+1)%8
   quad(low[i],low[j],high[j],high[i],rect,dye,axis===1?.66:.97)
  }
  // Flat end grain. Bevels are smaller than the tenon ends.
  for(const [end,i,j] of [[high,1,5],[low,5,1]])
   quad(end[0],end[i],end[4],end[j],rect,tint(col,.65))
 }
 const post=(x,z,y,H,r=.14,c=beam)=>timber(x,y+H*.5,z,r,H,r,c)
 function panel(x,y,z,a,b,c,colour=pale){
  const thin=a<c
  const pt=(u,v)=>[x+(thin?0:u*a),y+v*b,z+(thin?u*c:0)]
  quad(pt(-.5,-.5),pt(.5,-.5),pt(.5,.5),pt(-.5,.5),strip(2),tint(colour),.62)
 }
 function lattice(x,y,z,W,H,n,m,paper){
  if(paper)panel(x,y,z-.024,W,H,.01,paper)
  for(let i=0;i<=n;i++)timber(x+W*(i/n-.5),y,z,i%n?.028:.07,H,.042,old)
  for(let i=0;i<=m;i++)timber(x,y+H*(i/m-.5),z+.021,W,.041,.042,beam)
 }
 function lamp(x,y,z){
  round(x,y,z,.315,.47,.315,0xf1bf79,'glow')
  for(let j=-7;j<=7;j++)round(x,y+j*.032,z,.323,.006,.323,0x956435)
  for(const k of [-1,1]){
   round(x,y+k*.251,z,.258,.055,.258,0x442e21)
   round(x,y+k*.223,z,.32,.029,.32,0x753023)
  }
  round(x,y+.38,z,.021,.25,.021,0x211a14)
  const light=new T.PointLight(0xffb658,2,2.9)
  light.position.copy(new V(x,y,z+.11).applyMatrix4(world));scene.add(light)
 }
 for(const x of [-1.9,0,1.9])shade(x,f+.34,4.4,3.85)
 // Plinth, deep side walls and upper plaster panels. No solid box behind the entrance.
 for(const side of [-1,1]){
  const x=half*side
  wall(x,0,.16,d)
  for(let j=0;j<4;j++){
   const z=-f+.9+j*1.8
   panel(x,(h+1.05)/2,z,.01,h-1.05,1.8)
   for(let t=0;t<9;t++)timber(x,.8,z-.8+t*.2,.087,1.26,.195,old)
   box(x,.117,z,.234,.23,1.77,0xb6ad99,'rock')
  }
  for(let j=0;j<=4;j++)post(x,-f+j*1.8,.12,h,.167,old)
  for(const y of [.24,1.32,2.72,3.08,h-.09])timber(x,y,0,.19,.121,d+.19,beam)
  for(let j=0;j<3;j++){
   const z=-f+j*1.8+.9
   timber(x-side*.39,2.56,z,.76,.095,1.77,old)
   for(let l=0;l<8;l++)post(x-side*.77,z-.775+l*.22,2.59,.48,.044)
  }
  // The shopfront is set back from the outer posts, giving the display a shadowed recess.
  const u=side*1.81
  wall(u,f-.4,1.76,.17)
  wall(u,f+.33,1.8,1.43)
  for(let j=0;j<9;j++)timber(u-.78+j*.195,.57,f-.4,.19,1.0,.086,beam)
  lattice(u,1.64,f-.35,1.67,1.29,14,3,side===1?0xd9ac72:0x927a5f)
  for(const y of [.24,.94,2.36])timber(u,y,f-.31,1.77,.126,.17,old)
  // Fixed outer shutters surround the original human-scale display bays.
  const end=side*(half-.45)
  wall(end,f-.33,.9,.18)
  for(let t=-2;t<=2;t++)timber(end+.179*t,1.46,f-.33,.176,2.66,.118,old)
  for(const y of [.22,1.01,2.38])timber(end,y,f-.26,.89,.12,.11,beam)
  post(side*2.7,f-.34,.08,2.77,.156,old)
  timber(side*1.8,2.605,f-.36,3.6,.34,.115,old)
  // A line of bracket arms carries the upper storey over the shop.
  for(const a of [.95,2.7,half]){
   timber(side*a,2.75,f-.02,.185,.21,1.17,beam)
   timber(side*a,2.58,f-.05,.15,.14,.74,old,-.64)
  }
  for(const a of [.93,half]){
   post(side*a,f-.34,.1,2.78,.17,beam)
   box(a*side,.1,f-.34,.26,.2,.26,0xb9b4aa,'rock')
  }
  {
   const a=half-.05
   box(side*a,.135,f+1,.297,.27,.29,0xaaa69a,'rock')
   post(side*a,f+1,.23,2.6,.18,old);wall(side*a,f+1,.19,.19)
   timber(side*a,2.55,f+.76,.102,.11,.74,beam,.82)
   timber(side*a,2.55,f+.99,.69,.085,.105,beam,0,0,-side*.78)
  }
 }
 // Back shoji with slatted transom. A lowered clay aisle between raised platforms.
 wall(0,-f,w,.16)
 for(const x of [-2.7,-.9,.9,2.7]){
  lattice(x,1.52,-f,1.77,2.11,5,7,0xdcc5a2)
  panel(x,(h+2.57)/2,-f,1.8,h-2.57,.01)
  timber(x,.245,-f,1.8,.49,.09,old)
 }
 for(const x of [-half,-1.8,0,1.8,half])post(x,-f,.05,h)
 for(let i=0;i<5;i++)timber(0,2.86,-f+i*1.8,w+.22,.19,.23,old)
 for(let i=0;i<32;i++)timber((i-15.5)*.225,3.1,0,.225,.09,d,old)
 box(0,.037,-.07,w,.072,d,0xac9880,'soil')
 for(const side of [-1,1]){
  wall(side*(half+.95)/2,-.33,half-.95,d-.67)
  for(let t=0;t<13;t++)timber(side*(1.1+t*.2),.32,-.33,.199,.081,d-.67,0xe4d2b6)
  timber(side*.961,.17,-.33,.11,.34,d-.67,old)
  for(let bay=-1;bay<=1;bay++){
   const z=bay*1.78-.41
   timber(side*1.57,.674,z,1.15,.61,1.72,old)
   timber(side*1.57,1.014,z,1.29,.071,1.762,beam)
   for(let t=0;t<3;t++){
    timber(side*.989,.69,z+(t-1)*.55,.075,.49,.51,beam)
    box(side*.94,.83,z+(t-1)*.55,.041,.047,.099,0x30231d)
   }
   for(let t=0;t<bay+3;t++)box(side*1.48,1.1+t*.093,z,.69,.091,.54,
    [0xe9d3aa,0x744031,0x364457,0x998566][t],'lime',0,jitter(-.07,.07))
  }
  // Recessed drawers with iron pulls, folded fabrics and a hanging sample.
  const j=side*2.85
  for(let i=0;i<5;i++){
   const z=-2.82+i*1.19
   timber(j,.68,z,.73,.64,1.155,pine)
   for(let k=0;k<2;k++){
    timber(side*2.47,.54+k*.303,z,.044,.277,1.12,0xe1caaf)
    box(side*2.44,.54+k*.303,z,.055,.068,.135,0x443b31)
   }
   post(side*2.49,z-.585,.96,1.29,.078)
   for(let k=0;k<3;k++){
    const y=1.02+.422*k
    timber(j,y,z,.86,.058,1.19,beam)
    for(let l=0;l<2;l++)for(let t=0;t<2+((i+l+k)%3);t++){
     const c=[0x324969,0x7f4538,0x9c874a,0x657973,0xe2c7a6,0x2a364b][(i+2*k+t+3*l)%6]
     const ax=j-side*.065+jitter(-.03,.03),az=z+(l-.5)*.525
     if(k===1&&l===0){
      round(j,y+.173,az,.261,.67,.261,c,'lime',0,0,PI/2)
      round(j-side*.34,y+.173,az,.071,.017,.071,0x2e211c,'flat',0,0,PI/2)
      break
     }
     box(ax,y+.073+t*.087,az,.61,.081,.475,c,'lime',0,jitter(-.044,.044))
     if(t===1)box(ax-side*.301,y+.073+t*.087,az,.032,.081,.051,0xd1bb85)
    }
   }
  }
 }
 lamp(.58,2.11,-1.72)
 for(const x of [-.9,.9])timber(x,2.96,0,.18,.22,d+.74,old)
 // Main roof of split boards, irregular stagger, lightweight battens and ridge cap.
 const depth=f+1.15,fall=peak-h-.06,slope=Math.atan2(fall,depth),length=Math.hypot(depth,fall)
 for(const k of [-1,1]){
  const a=k*slope
  for(let j=0;j<34;j++){
   const x=(j-16.5)*.25
   timber(x,h+fall/2+jitter(-.014,.018),k*depth*.5,.252,.094,length+jitter(.015,.11),0xd9d5cf,a,1)
   if(j%2===0)timber(x+.11,h+fall/2-.12,k*depth*.5,.084,.136,length+.21,old,a)
  }
  for(let j=0;j<5;j++){
   const t=(j+.82)/5
   timber(0,peak-.06-fall*t+.089,k*depth*t,8.47,.068,.088,0xb9a995,a)
   for(let i=-4;i<=4;i++)if(random()>.22)
    ball(i*.94+jitter(-.22,.22),peak-.06-fall*t+.16,k*depth*t,.229,.114,.183,0x756e64,'rock',0,random())
  }
  timber(0,h-.1,k*depth,8.61,.194,.125,old)
  timber(0,h-.226,k*depth,8.68,.068,.172,beam)
  for(const sx of [-1,1])timber(sx*4.25,h+fall/2,k*depth/2,.12,.25,length+.24,old,a)
  const gX=k*half
  quad([gX,h-.19,-depth],[gX,h-.19,depth],[gX,peak-.04,.01],[gX,peak-.04,-.01],strip(2),tint(pale))
  post(gX,0,h-.2,fall+.24)
  timber(gX,h+.48,0,.175,.119,7.02,old)
 }
 for(let j=0;j<3;j++)timber(0,peak-.05+j*.092,0,8.59+j*.096,.094,.45-j*.126,old)
 for(const z of [f,-f])timber(0,h-.12,z,w+.64,.213,.192,old)
 // Street elevation. Upper lattice, knee braces, second roof and bronze end pins.
 for(const x of [-2.7,-.9,.9,2.7]){
  panel(x,3.54,f-.12,1.8,1.76,.01,0xe3dbc8)
  lattice(x,3.648,f+.015,1.54,1.04,15,3,0x453530)
  for(const y of [3.09,4.2])timber(x,y,f+.06,1.83,.118,.16,old)
  post(x-.9,f,2.72,1.69,.163,old)
  timber(x,2.78,f,1.83,.23,.25,edge)
 }
 post(half,f,2.72,1.69,.163,old)
 for(let i=-12;i<=12;i++){
  const x=i*.342
  timber(x,2.93,f+.57,.082,.129,2.04,beam,.214)
  box(x,2.705,f+1.578,.064,.078,.025,0x392e28)
 }
 for(let i=-17;i<=17;i++)timber(i*.236,3.045,f+.57,.238,.076,2.044+jitter(-.05,.05),0xd1cec7,.214,1)
 timber(0,2.83,f+1.575,8.41,.128,.089,old)
 timber(0,2.73,f+1,7.87,.14,.159,old)
 // An indigo half curtain with looped top, folded selvage and a dyed maker's mark.
 const emblem=canvasMap(512,(c,N)=>{
  c.fillStyle='#eee3c2'
  c.translate(N/2,N/2)
  for(let j=0;j<6;j++){
   c.rotate(PI/3);c.beginPath();c.ellipse(0,-111,38,68,0,0,2*PI);c.fill()
  }
  c.beginPath();c.arc(0,0,30,0,PI*2);c.fill()
  c.strokeStyle='#eee3c2';c.lineWidth=12;c.beginPath();c.arc(0,0,205,0,PI*2);c.stroke()
 })
 mats.crest=new T.MeshBasicMaterial({map:emblem,alphaTest:.48})
 const sign=canvasMap(512,(c,n)=>{
  c.fillStyle='#ece8d6';c.textAlign='center';c.textBaseline='middle'
  c.font='bold 378px KaiTi, SimSun, serif';c.fillText('染',260,264)
 })
 mats.letter=new T.MeshBasicMaterial({map:sign,alphaTest:.48,side:T.DoubleSide})
 // Geometry must be built with the house transform, including the trim along the hem.
 timber(0,2.625,f+1.247,6.91,.052,.061,beam)
 for(let j=-4;j<=4;j++){
  const x=j*.675,drop=.61+jitter(-.032,.033)-(j===0?.18:0)
  const top=2.552
  const point=(u,v)=>[x+(u-.5)*.661+v*.021,top-drop*v+.012*Math.sin(u*7+j)*v,
    f+1.26+.042*Math.sin(u*12.57+j*.71+.28*v)*(.72+.28*v)+.052*v*v]
  for(let i=0;i<16;i++){
   const u=i/16,v=(i+1)/16
   for(let t=0;t<4;t++){
    const a=t*.25,b=a+.25
    quad(point(u,b),point(v,b),point(v,a),point(u,a),[.515+u*.43,.022+.395*(1-b),.43/16,.395/4],
      tint(j%2?0xcfdcef:0xd2defc),.94)
   }
   for(let y of [.91,.945]){
    const hem=(u,v)=>{const p=point(u,v);p[2]+=.003;return p}
    quad(hem(u,y+.009),hem(v,y+.009),hem(v,y),hem(u,y),strip(2),tint(0xeff0ee))
   }
  }
  for(const k of [-1,1])box(x+k*.236,2.585,f+1.27,.09,.132,.04,0x243757)
  if(Math.abs(j)===3)shape('leaf',x,top-drop*.47,f+1.329,.291,.291,1,0xf7eacd,'crest')
 }
 // Suspended shop tablet at the corner, a ribbed lantern by the other jamb.
 post(3.49,f+1.2,2.64,1.39,.102,beam)
 timber(3.49,3.90,f+1.56,.112,.12,1.42,old)
 for(const z of [f+1.53,f+2.02])round(3.49,3.68,z,.023,.44,.023,0x352a23)
 timber(3.49,3.138,f+1.77,.118,.892,.687,old)
 for(const k of [-1,1]){
  shape('leaf',3.49+k*.065,3.15,f+1.77,.63,.63,1,0xe3d5b1,'letter',0,k*PI/2)
  timber(3.49,3.14+k*.406,f+1.77,.159,.054,.716,beam)
 }
 timber(-3.21,2.699,f+1.34,.079,.094,.9,old)
 lamp(-3.21,2.23,f+1.576)
 // Split bamboo blinds outside the shutters.
 for(let i=0;i<3;i++){
  const z=f-1.02-i*1.8
  for(let j=0;j<18;j++)timber(half+.151,2.32-j*.033,z,.037,.03,1.59,0xd8bf88)
  for(let k of [-1,1])post(half+.187,z+k*.51,1.732,.61,.026,shadow)
  round(half+.185,1.709,z,.089,1.64,.089,0xb79458,'flat',PI/2)
 }
 // Edge drain and small plank bridge, without a collision step at the threshold.
 box(0,.017,f+1.564,7.82,.032,.394,0x4c4537,'rock')
 for(let i=-8;i<=8;i++)for(const k of [-1,1])box(i*.46,.036,f+1.564+k*.23,.45,.072,.104,0x948773,'rock')
 for(let i=-3;i<=3;i++)timber(i*.225,.085,f+1.57,.219,.074,.84,0xd3c5ae)
 timber(0,.073,f-.29,1.86,.109,.28,beam)
 for(const k of [-1,1]){
  const u=k*1.79
  for(let i=0;i<8;i++)timber(u+(i-3.5)*.21,.35,f+.34,.206,.1,1.43,0xdac9b3)
  for(const y of [.14,.31])timber(u,y,f+.987,1.7,.16,.085,old)
  for(const x of [-.73,.73])post(u+x,f+.99,.015,.39,.088)
  timber(u,.77,f+.3,1.48,.068,.98,beam)
  for(const x of [-.65,.65])post(u+x,f+.69,.36,.41,.085)
 }
 // Bolts on the sloping stand. Three have a continuous printed length draped over the lip.
 const dyes=[0x863b28,0xdfc8a2,0x374969,0xb3a273,0x6d7665]
 for(let i=0;i<5;i++){
  const x=1.79+(i-2)*.269
  round(x,1.185,f+.13,.226,.26,.226,dyes[i],'lime',0,0,PI/2)
  const hem=.54+jitter(-.11,.14)
  const path=[[.09,1.29],[.155,1.295],[.224,1.272],[.8,.839],[.85,.799],[.874,.744],[.866,hem]]
  for(let n=0;n<path.length-1;n++){
   const [z0,y0]=path[n],[z1,y1]=path[n+1]
   const pt=(u,z,y)=>[x+u*.256,y,f+z+.008*Math.cos(u*16)]
   for(let j=0;j<6;j++){
    const u=j/6-.5,v=u+1/6
    const cloth=i%2===0?[.51+j*.074,.02,.074,.4]:[.04,.1,.05,.2]
    quad(pt(u,z1,y1),pt(v,z1,y1),pt(v,z0,y0),pt(u,z0,y0),
      cloth,tint([0xffb188,0xf5e1ba,0xe5eeff,0xd57b55,0xfff1b6][i],i%2?1.08:1.84))
   }
  }
  for(let j=0;j<(i===0||i===4?2:3);j++){
   const y=.93+j*.236,z=f+.385+j*.046,c=dyes[(i+j*2)%5]
   round(-x,y,z,.237,.728,.237,c,'lime',PI/2)
   round(-x,y,z+.37,.186,.013,.186,0xbda982,'flat',PI/2)
   round(-x,y,z+.381,.164,.013,.164,c,'lime',PI/2)
   round(-x,y,z+.389,.068,.02,.068,0x2e1f17,'flat',PI/2)
   round(-x,y,z+.201,.24,.033,.24,0xdbc797,'flat',PI/2)
  }
 }
 barrel(-1.35,f+1.19,.225)
 wall(-1.35,f+1.19,.47,.47)
 timber(-4.25,2.14,1.93,.092,.094,2.88,old)
 for(const z of [.62,3.23]){
  post(-4.25,z,0,2.31,.09);wall(-4.25,z,.13,.13)
 }
 wall(-4.25,1.94,.08,2.45)
 for(let j=0;j<4;j++){
  const z=.94+j*.613,y=.4+jitter(0,.31)
  for(let k=0;k<10;k++){
   const p=(a,b)=>[-4.25+.061*Math.cos(10*a+b*.59),b,z+.546*a]
   quad(p(k/10,y),p((k+1)/10,y),p((k+1)/10,2.17),p(k/10,2.17),
    [.513+k*.046,.015,.046,.46],tint(j%2?0xf3dfb9:0xbfd6f2))
  }
 }
 // Bake the custom work to a single static, indexed draw with one shared atlas.
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,finish)
 mesh.applyMatrix4(world);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh)
}


// Kiyosu, the road between the south entrance and the castle. Metres, +Z south.
// The eave curves and market silhouette are studies of Rakuto 000/005, all geometry local.
const dark=0x392a22,pine=0x855a36,tile=0x44474c
const timber=(x,y,z,w,h,d,c=dark,rx=0,ry=0)=>box(x,y,z,w,h,d,c,'wood',rx,ry)
const gateShot=new URLSearchParams(location.search).get('title')==='gate'
const intro=new URLSearchParams(location.search).has('title')
if(intro)$('hud').hidden=true
scene.fog=new T.FogExp2(0xd7c9b1,.026)
const hemi=scene.children.find(o=>o.isHemisphereLight)
hemi.intensity=1.05;hemi.groundColor.setHex(0xb19c8a)
sun.color.setHex(0xffe2b4);sun.intensity=3.25
sun.shadow.mapSize.setScalar(lite?1024:3072)
mats.soil.normalScale.setScalar(.23)
box(0,-.051,-11,100,.1,117,0xf2cb9c,'soil')
function canopy(width,y,depth,run,rise,rolled){
 const n=rolled?5:2,over=width/2
 for(let i=0;i<n;i++){
  const a=i/n,b=(i+1)/n,fall=t=>rise*(t+.38*t*(1-t))
  const drop=fall(b)-fall(a),len=Math.hypot(drop,run/n),tilt=Math.atan2(drop,run/n)
  const cy=y-fall(a)-drop/2,z=depth+run*(a+b)/2
  box(0,cy,z,width,.123,len+.04,rolled?tile:0x786048,rolled?'flat':'wood',tilt)
  for(let k=-over+.052;k<over;k+=rolled?.207:.32){
   if(rolled)round(k,cy+.067,z,.089,len+.043,.089,pick([0x55565a,0x505455,0x484d50]),'flat',PI/2+tilt)
   else timber(k,cy+.051,z,.043,.063,len+.045,pine,tilt)
   if(i===n-1&&rolled){
    round(k,y-rise+.06,depth+run+.047,.122,.05,.122,0x5f605e,'flat',PI/2)
    round(k,y-rise+.06,depth+run+.077,.068,.014,.068,0x353634,'flat',PI/2)
   }
  }
  for(const s of [-1,1])timber((over-.04)*s,cy-.065,z,.11,.195,len+.053,dark,tilt)
  if(rolled)box(0,y-fall(b)+.069,depth+run*b,width,.033,.043,0x36393c)
 }
 timber(0,y-rise-.14,depth+run-.11,width,.175,.16)
 for(let x=-over+.19;x<over;x+=.29)timber(x,y-rise-.149,depth+run-.12,.078,.097,.49,pine,.285)
}
function ridge(width,h,d){
 for(let i=0;i<4;i++)box(0,h+i*.078,d,width+.1,.083,.43-i*.045,i%2?0x555756:0x383c3e)
 for(const s of [-1,1]){
  box(s*(width/2-.14),h+.23,d,.29,.44,.48,tile,'flat',0,0,-.33*s)
  round(s*(width/2-.14),h+.43,d,.18,.32,.18,tile,'flat',0,0,PI/2)
 }
}
function pot(x,z,r){
 round(x,r,z,r*2,2*r,r*2,pine,'wood')
 for(let j of [.16,.38,1.63,1.85])round(x,r*j,z,r*2.05,.032,r*2.05,0x302b23)
 shade(x,z,r*4,r*4)
}
function lantern(x,z,h){
 round(x,h,z,.413,.62,.413,0xf9bf77,'glow')
 for(let i=-6;i<=6;i++)round(x,h+i*.048,z,.42,.009,.42,0xae6c3c)
 for(const s of [-1,1])round(x,h+.33*s,z,.29,.083,.29,dark)
 pole([x,h+.31,z],[x,h+.69,z],.03,dark)
}
function noren(label,col){
 for(let i=0;i<4;i++){
  const key=label+i
  mats[key]=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,map:canvasMap(256,(c,n)=>{
    c.fillStyle=col;c.fillRect(0,0,n,n)
    c.fillStyle='#ebe2cc';c.font='bold 153px KaiTi,serif';c.textAlign='center'
    if(i===1||i===2)c.fillText(label[i-1],128,184)
    else{
     c.strokeStyle='#e2d8c2';c.lineWidth=5;c.beginPath();c.arc(128,130,62,0,2*PI);c.stroke()
     for(let j=0;j<3;j++){c.translate(128,130);c.rotate(PI*2/3);c.translate(-128,-130);c.beginPath();c.ellipse(128,100,17,26,0,0,PI*2);c.fill()}
    }
    for(let j=0;j<n;j++){c.fillStyle='rgba(0,0,0,'+(.07+.062*Math.sin(j*.082)+rand()*.047)+')';c.fillRect(j,0,1,256)}
  })})
  shape('leaf',(i-1.5)*.601,2.08,1.43,.591,.8,1,0xffffff,key,-.08,range(-.095,.095),range(-.02,.02))
 }
}
function shop(x,z,a,w,h,type){
 origin(x,z,a)
 wall(0,-3.1,w,7.44)
 const top=h>4.45,c=pick([0x584133,0x604b3b,0x47372e,0x795338])
 box(0,h/2,-3.5,w,h,6.88,0x362c25,'wood')
 box(0,.19,.018,w,.36,.19,0x96816a,'rock')
 box(0,(h+2.52)/2,0,w,h-2.5,.146,pick([0xc8bca4,0xe1d3b7,0xb19d7e]),'lime')
 timber(0,.34,.43,w,.16,.95,c)
 for(let i=0;i<=4;i++){
  const xx=(i-2)*(w-.2)/4
  timber(xx,h/2+.18,.125,.167,h-.12,.21)
  if(i===0||i===4){
   timber(xx,1.32,1.3,.122,2.58,.122,c)
   wall(xx,1.3,.14,.14)
   box(xx,.1,1.3,.29,.2,.28,0x82786b,'rock')
  }
 }
 for(const y of [.52,2.21,2.53,h-.12])timber(0,y,.155,w,.137,.145,c)
 for(const s of [-1,1]){
  const xx=s*w*.34
  box(xx,1.43,.117,w*.274,1.56,.08,0x181613)
  for(let j=-w*.129;j<w*.13;j+=.092)timber(xx+j,1.47,.22,.038,1.74,.055,c)
  for(let k=0;k<2;k++)timber(xx,.77+k*.453,.215,w*.288,.064,.065)
  if(top){
   box(xx*.72,3.57,.106,w*.397,1.06,.095,0x26221e)
   for(let j=-w*.195;j<w*.198;j+=.128)timber(xx*.72+j,3.59,.196,.06,1.18,.067,c)
   for(let b of [3.04,4.11])timber(xx*.72,b,.21,w*.43,.107,.18)
  }
 }
 canopy(w+.176,h+1.64,-3.22,4.16,1.84,true)
 ridge(w+.176,h+1.64,-3.22)
 canopy(w+.02,3.12,.09,1.76,.505,!!type)
 timber(0,2.42,1.34,w,.088,.097,pine)
 shade(0,.65,w*1.4,5.1)
 if(type){
  if(type===12){
   timber(0,.427,1.21,2.6,.8,.37,0x4d3326)
   timber(0,.895,1.21,2.87,.13,.57,pine)
   wall(0,1.21,2.87,.57)
   for(let j=0;j<4;j++)timber(-.78,.98+j*.05,1.21,.65,.05,.37,j===2?0x984838:0xc9b99f)
  }
  noren(type===1?'旅宿':'呉服',type===1?'#76372b':'#203850')
  for(const s of [-1,1]){
   lantern(s*1.66,1.33,1.91)
   wall(s*2.55,1.08,1.88,1.25)
   timber(s*2.56,.56,1.09,1.68,.12,.86,pine)
   for(const dx of [-.66,.66])timber(s*2.56+dx,.29,1.09,.1,.54,.72)
   if(type===12)for(let j=0;j<8;j++){
    const xx=s*2.56+(j%4-1.5)*.31,yy=.785+.293*Math.floor(j/4)
    round(xx,yy,1.07,.29,.84,.29,pick([0x324361,0xbeb293,0x926450,0xddd4ba]),'lime',PI/2)
    round(xx,yy,1.499,.09,.03,.09,0x614831,'wood',PI/2)
   }
  }
  sites.push({id:type,name:type===1?'旅宿':'弥七 · 布店',x:x+Math.sin(a)*1.85,z})
 }else{
  if(h<4){
   pot(w*.296,1.18,.35);pot(w*.296-.63,1.22,.25);wall(w*.296-.3,1.17,1.32,.81)
   if(x<0)for(let i=0;i<7;i++)timber(-w*.29+i*.117,1.24,1.02,.08,2.76,.07,pine,-.26)
  }else{
   // A shallow bamboo stall between the raised floor and the drain.
   for(const i of [-1.46,1.46]){
    pole([i,0,2],[i,2.2,2],.061,0xc8a775,'wood')
    timber(i,.34,1.56,.071,.68,.81)
   }
   timber(0,.67,1.51,3.07,.074,1.03,pine)
   wall(0,1.54,3.08,1.09)
   for(let j=0;j<47;j++)timber(j*.067-1.53,2.3,1.65,.067,.033,1.24,pick([0x9b804e,0xb59b6c,0xa38756]),.28)
   for(const i of [-1,0,1]){
    timber(i,.755,1.53,.87,.1,.77,0x694431)
    for(let j=0;j<18;j++)ball(i+range(-.35,.35),.87+range(0,.08),1.54+range(-.31,.31),.169,.156,.168,pick([0x968336,0x805c2c,0xb17741]))
   }
  }
 }
 origin()
}
for(let i=0;i<6;i++){
 const z=6-7.53*i
 shop(-4.74+(i===1?.3:0),z,PI/2,7.43,[4.88,3.66,5.17,3.62,4.94,3.39][i],i===2?1:0)
 shop(4.78+(i===4?.47:0),z,-PI/2,7.43,[3.68,5.31,3.71,4.95,3.48,4.82][i],i===3?12:0)
}

for(const end of [-1,1]){
 origin(0,end<0?-36:13,end<0?0:PI)
 box(0,1.5,-1,27,3,1.8,0xc8bea8,'lime')
 timber(0,2,.07,5,4,.27)
 for(let i=-4;i<=4;i++)timber(i*.5,1.9,.24,.044,3.8,.047,pine)
 for(const s of [-1,1]){
  timber(s*2.44,2,.29,.38,4,.49);lantern(s*2.44,.64,2.52)
  for(let i=0;i<4;i++)timber(0,1+i*.8,.29,4.88,.13,.155)
 }
 canopy(26,3.6,-1,2.1,.79,true)
 canopy(8.1,6.26,-1,3.7,1.89,true);ridge(8.1,6.26,-1)
 box(0,4.42,-.51,5.51,1.99,1.35,0xc9b998,'lime')
 timber(0,4.03,.52,7.5,.42,1.03)
 for(let i=-3;i<=3;i++)timber(i*.83,4.25,.66,.21,.31,1.7)
 origin()
}
for(const [xx,zz,h] of [[-3.95,-33.21,9],[4,-32.9,11],[-3.92,-4.73,7.54],[3.94,-20.46,8.23],[3.84,9.72,8.6]]){
 tree(xx,zz,h,true);origin(xx,zz);wall(0,0,.69,.69);origin()
}
for(let j=0;j<30;j++)tree(range(-19,19),j%2?-41:18,range(8,16))
for(const s of [-1,1]){
 for(let j=0;j<61;j++){
  const z=-34+j*.745
  box(s*3.01,.005,z,.29,.054,.723,0xa69780,'rock',0,range(-.035,.035))
  if(j%7===2)for(let k=0;k<7;k++)timber(s*3.01,.05,z+k*.114,.54,.041,.096,pine)
  for(let k=0;k<5;k++)shape('leaf',s*range(3.18,3.65),.11,z+rand(),.37,range(.19,.41),1,0x889546,'blade',0,rand()*PI)
 }
 for(let j=0;j<540;j++)ball(s*(3-rand()**3*2.97),.008,range(-34,11),range(.024,.089),.023,.065,pick([0xa28461,0x897258,0x9d896f]))
}
flush()
let speakingSince=null
const walkScene={id:'206',career:true,interact:site=>()=>tip(site.name+'　·　从生涯入口进町即可办事。'),start:[.18,-2.4,PI/2],doors:{cloth:[2.08,16.59,0],inn:[-2.08,9.06,PI]},
 update(time,x,z){
  sun.position.set(-25,30,5);sun.target.position.set(0,0,-11)
  const talking=document.body.classList.contains('bargain')
  if(!talking)speakingSince=null
  else speakingSince??=time
  const advance=matchMedia('(prefers-reduced-motion: reduce)').matches||this.instant?1:T.MathUtils.smoothstep(time-speakingSince,0,290)
  const fov=talking?T.MathUtils.lerp(49,32,advance):56
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  if(talking){
   hero.mesh.visible=false
   camera.position.set(2.22+.39*advance,1.44,-17.03)
   camera.lookAt(4.13,1.425,-16.65)
  }else if(intro){
   hero.mesh.visible=false
   if(gateShot){
    camera.position.set(-2.48,1.57,-26.38);camera.lookAt(.55,2.31,-35.56)
   }else{
    camera.position.set(-1.87,1.38,-8.05);camera.lookAt(.43,1.94,-17)
   }
  }else this.updateSigns?.(x,z)
 }}
const reach=2.17
const valid=(x,z)=>Math.abs(x)<4.02&&z>-34.87&&z<11.76&&!hit(x,z,.33)
function nearby(){
 const site=sites.find(s=>Math.hypot(s.x-x,s.z-z)<reach)
 const gate=z<-31||z>8
 $('talk').hidden=!site&&!gate
 $('camera').hidden=false
 if(site||gate){
  const name=site?.name||'町口'
  const verb=gate?'返回大地图':site.id===1?'歇脚':!$('taskList')?'询问':walkScene.verb(site)
  if($('target').textContent!==name)$('target').textContent=name
  if($('verb').textContent!==verb)$('verb').textContent=verb
  if($('hint').textContent)$('hint').textContent=''
 }
 action=gate?leave:site?walkScene.interact?.(site):()=>tip('向北沿街走，左手是旅宿，右手靛帘下是布店。')
 return false
}


// Local 1931 is a static, unrigged A-pose. Lower the sleeves and rest the hands in front.
import {characterWardrobe as sellerWardrobe} from '@shared/character-render'
import {GLTFLoader} from 'loaders/GLTFLoader.js'
async function clothier(){
 const {scene:model}=await new GLTFLoader().parseAsync(Uint8Array.from(atob(assets.seller),v=>v.charCodeAt(0)).buffer,'')
 model.traverse(o=>{
  if(!o.isMesh)return
  const mat=o.material
  if(mat.map?.image.width===1){o.visible=false;return}
  mat.side=T.DoubleSide
  mat.alphaTest=.24
  mat.roughness=.9
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=Math.abs(x)
   if(y<.9||u<.17)continue
   const w=T.MathUtils.smoothstep(u,.17,.33)
   const t=(u-.19)*.796-(y-1.595)*.605,dy=.605*(u-.19)+.796*(y-1.595)
   const f=T.MathUtils.smoothstep(t,.22,.68)
   p.setXYZ(i,T.MathUtils.lerp(u,.265-.09*f+.85*dy,w)*Math.sign(x),
    T.MathUtils.lerp(y,1.57-t*.92+f*.135+dy*.41,w),z+.176*f)
  }
  p.needsUpdate=true;o.geometry.computeVertexNormals()
  o.castShadow=true;o.receiveShadow=true
 })
 model.scale.setScalar(.87);model.position.set(4.13,.025,-16.36);model.rotation.y=-PI/2-.35
 const suit=sellerWardrobe({body:{seller:[model]}},{rig:'static',sockets:{}})({body:'seller'})
 scene.add(...suit.parts)
 const light=new T.PointLight(0xffe4cf,2.31,3.6)
 light.position.set(3.24,1.56,-16.93);scene.add(light)
}
await clothier()

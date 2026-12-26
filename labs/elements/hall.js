import * as T from 'three'

// A clear practice floor surrounded by a mat aisle. All scenery is outside
// the collision rectangle. Batch repeated joinery separately for each wall.
export function buildHall(scene,extent,wood,clock){
  const root=new T.Group(),pi=Math.PI,X=extent.x+2,Z=extent.z+2
  root.name='Kenjutsu dojo'
  scene.add(root)
  let seed=9264
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const group=(x,y,z,yaw=0)=>{
    const g=new T.Group()
    g.position.set(x,y,z);g.rotation.y=yaw;root.add(g)
    return g
  }
  const front=group(0,0,-Z),rear=group(0,0,Z,pi)
  const east=group(X,0,0,-pi/2),west=group(-X,0,0,pi/2)
  const roof=group(0,0,0),garden=group(0,0,0),mats=group(0,0,0)
  const box=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1,0)
  const round=new T.CylinderGeometry(1,1,1,12),cone=new T.CylinderGeometry(.27,1,1,8)
  const dummy=new T.Object3D(),batches=new Map()
  const timber=new T.MeshStandardMaterial({map:wood.color,roughness:.72})
  const flat=new T.MeshStandardMaterial({roughness:.82})
  const lit=new T.MeshBasicMaterial()
  const brass=new T.MeshStandardMaterial({roughness:.41,metalness:.27})
  const dark=0x573425,lacquer=0x371f1b,oak=0xac6e42,black=0x211c1e,gold=0xd6a25a
  function put(g,geo,mat,col,x,y,z,a,b,c,rz=0,ry=0,rx=0){
    if(!batches.has(g))batches.set(g,new Map())
    const groups=batches.get(g),id=geo.id+'-'+mat.id
    if(!groups.has(id))groups.set(id,{geo,mat,items:[]})
    dummy.position.set(x,y,z);dummy.scale.set(a,b,c)
    dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    groups.get(id).items.push([dummy.matrix.clone(),new T.Color(col)])
  }
  const beam=(g,c,x,y,z,a,b,d,r=0)=>put(g,box,timber,c,x,y,z,a,b,d,r)
  const slab=(g,c,x,y,z,a,b,d,r=0)=>put(g,box,flat,c,x,y,z,a,b,d,r)
  function canvas(w,h,draw,glow=.1){
    const paper=document.createElement('canvas')
    paper.width=w;paper.height=h;draw(paper.getContext('2d'),w,h)
    const map=new T.CanvasTexture(paper)
    map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
    return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:glow,roughness:.94})
  }
  function panel(g,mat,x,y,z,w,h){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    mesh.position.set(x,y,z);g.add(mesh)
  }
  const paper=canvas(384,512,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    for(const [t,v] of [[0,'#96867b'],[.19,'#d8cbb4'],[.7,'#fce6c1'],[1,'#bba791']])grad.addColorStop(t,v)
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    for(let i=0;i<15000;i++){c.fillStyle=rand()>.5?'#774d2612':'#fff6da23';c.fillRect(rand()*w,rand()*h,1,rand()*5)}
  },.44)
  function emblem(c,x,y,r){
    c.strokeStyle=c.fillStyle='#d8b878';c.lineWidth=r*.072
    c.beginPath();c.arc(x,y,r,0,2*pi);c.stroke()
    for(let i=0;i<5;i++){
      c.save();c.translate(x,y);c.rotate(i*2*pi/5)
      c.beginPath();c.ellipse(0,-r*.53,.216*r,.324*r,0,0,pi*2);c.fill()
      c.restore()
    }
    c.beginPath();c.arc(x,y,.14*r,0,2*pi);c.fill()
  }
  const cloth=canvas(256,864,(c,w,h)=>{
    for(let x=0;x<w;x++){
      c.fillStyle='hsl(214,36%,'+(15+3*Math.sin(x*.13)+1.5*Math.cos(x*.055))+'%)';c.fillRect(x,0,1,h)
    }
    emblem(c,128,234,86)
    c.strokeStyle='#b99f69';c.lineWidth=4;c.strokeRect(10,8,w-20,h-20)
    c.fillStyle='#caae79'
    for(let j of [772,792,802])c.fillRect(10,j,w-20,6)
  })
  const scroll=canvas(352,1024,(c,w,h)=>{
    c.fillStyle='#494230';c.fillRect(0,0,w,h)
    c.fillStyle='#c6ae77';c.fillRect(19,62,w-38,h-124)
    c.fillStyle='#eee1bb';c.fillRect(25,75,w-50,h-150)
    c.save();c.translate(176,0);c.scale(.91,1.04)
    c.fillStyle='#242424';c.font='bold 210px KaiTi, STKaiti, serif';c.textAlign='center'
    Array.from('守破離').forEach((v,i)=>c.fillText(v,0,310+i*249));c.restore()
    c.strokeStyle='#ad4028';c.lineWidth=5;c.strokeRect(59,846,50,54)
    c.fillStyle='#ad4028';c.font='42px KaiTi,serif';c.fillText('印',63,889)
  },.24)
  const landscape=canvas(2048,768,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#bca478');sky.addColorStop(.68,'#efe2bb');sky.addColorStop(1,'#b79662')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    c.fillStyle='#ae4e32';c.beginPath();c.arc(w*.69,205,119,0,pi*2);c.fill()
    for(let i=0;i<5;i++){
      let drift=0
      c.fillStyle=['#918e79','#727b70','#535f59','#374744','#253533'][i]
      c.beginPath();c.moveTo(0,h)
      for(let x=0;x<=w;x+=2){
        drift=drift*.94+(rand()-.5)*14
        const y=262+i*93+Math.sin(x*.007+2*i)*85+Math.sin(x*.018+i*5)*25+drift
        c.lineTo(x,y)
      }
      c.lineTo(w,h);c.fill()
      const cloud=c.createLinearGradient(0,185+i*93,0,393+i*93)
      cloud.addColorStop(0,'#eee6cd00');cloud.addColorStop(1,'#e2d1a6e0')
      c.fillStyle=cloud;c.fillRect(0,0,w,h)
    }
    function pine(x,y,a,len,d){
      const u=x+Math.cos(a)*len,v=y+Math.sin(a)*len
      c.lineWidth=d*d*.81;c.strokeStyle='#262d28';c.lineCap='round'
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((u+x)*.5,(y+v)*.5+len*.17,u,v);c.stroke()
      if(d>1)for(let s of [-1,1])pine(u,v,a+s*(.27+rand()*.68),len*(.57+rand()*.22),d-1)
      else for(let k=0;k<92;k++){
        c.fillStyle=rand()<.5?'#263029cc':'#46503abf'
        c.beginPath();c.ellipse(u+(rand()-.5)*141,v+(rand()-.5)*45,rand()*20+2,rand()*5+2,rand()-.5,0,2*pi);c.fill()
      }
    }
    pine(-48,774,-.87,335,6);pine(w+35,760,-2.08,273,5)
    for(let i=0;i<58000;i++){c.fillStyle=rand()<.5?'#5e432116':'#fffbdf22';c.fillRect(rand()*w,rand()*h,rand()*3,rand()*4)}
  },.31)
  function windowBay(g,x,y,w,h){
    put(g,box,paper,0xffffff,x,y,0,w,h,.08)
    const count=Math.round(w/.38)
    for(let j=0;j<=count;j++)beam(g,oak,x+(j/count-.5)*w,y,.07,j%5?.038:.084,h,.065)
    const rows=Math.ceil(h/.43)
    for(let j=0;j<=rows;j++)beam(g,oak,x,y+(j/rows-.5)*h,.07,w,j===rows||!j?.11:.04,.075)
  }
  function lantern(g,x,z,y=0){
    for(let j of [0,.14,.84,.94])beam(g,dark,x,y+j+.045,z,.53,.085,.53)
    put(g,box,lit,new T.Color(3.6,1.44,.37),x,y+.52,z,.36,.65,.36)
    for(let a of [-1,1])for(let b of [-1,1])slab(g,lacquer,x+.192*a,y+.52,z+.192*b,.036,.72,.036)
    for(let j of [.32,.71])slab(g,dark,x,y+j,z,.418,.021,.418)
    put(g,round,brass,gold,x,y+1.066,z,.092,.09,.092)
  }
  function stand(g,x,z){
    for(let s of [-1,1]){
      beam(g,oak,x+s*.75,.86,z,.092,1.65,.14)
      beam(g,dark,x+s*.75,.11,z,.22,.16,.7)
    }
    for(let k=0;k<5;k++){
      const y=.38+k*.296
      for(let s of [-1,1])beam(g,oak,x+s*.75,y-.085,z+.105,.086,.074,.31)
      put(g,round,flat,k%2?0x51221d:0x28232b,x-.22,y,z+.2,.045,1.92,.045,pi/2)
      put(g,round,brass,gold,x+.72,y,z+.2,.108,.052,.108,pi/2)
      for(let j=0;j<11;j++)put(g,round,flat,j%2?0xa7895f:0x563a26,x+.77+.039*j,y,z+.2,.04,.04,.04,pi/2)
    }
  }
  for(const [g,span] of [[front,X],[rear,X],[east,Z],[west,Z]]){
    const count=Math.round(span/2),pitch=span*2/count
    for(let k=0;k<=count;k++){
      const x=k*pitch-span
      if(g===front&&Math.abs(x)<5)continue
      beam(g,oak,x,3.38,.16,.36,6.76,.39)
      for(const y of [.18,3.98,4.35,5.86])slab(g,lacquer,x,y,.16,.43,.15,.46)
      for(const y of [.27,4.07])put(g,box,brass,gold,x,y,.16,.436,.028,.47)
      for(const y of [4.51,5.99]){
        beam(g,dark,x,y,.2,.77,.18,.63)
        beam(g,oak,x,y+.17,.25,1.12,.16,.8)
      }
    }
    for(let k=0;k<count;k++){
      const x=(k+.5)*pitch-span
      if(g===front&&Math.abs(x)<5)continue
      if(g!==west){
        slab(g,black,x,2.12,-.12,pitch,4.24,.1)
        for(let j=0;j<12;j++)beam(g,j%3?oak:0x91613f,x+pitch*((j+.5)/12-.5),.64,0,pitch/12-.012,1.28,.1)
        windowBay(g,x,2.64,pitch-.15,2.52)
      }else{
        beam(g,dark,x,.22,0,pitch,.08,.12)
        for(let j=1;j<9;j++)slab(g,dark,x+pitch*(j/9-.5),.41,0,.043,.82,.047)
        beam(g,oak,x,.86,0,pitch,.105,.135)
      }
      slab(g,0xb7a48d,x,5.4,-.14,pitch,2.7,.16)
      for(let j=0;j<10;j++)beam(g,oak,x+pitch*(j/10-.5),4.31,.05,.054,.56,.16)
      if(k%2===0&&g!==front)lantern(g,x,1.04)
      if(g===east&&k%2===1)stand(g,x,.63)
      if(g===rear&&k%2===1)panel(g,cloth,x,2.32,.31,1.08,3.48)
    }
    for(const h of [1.28,3.96,4.62,5.93,6.54]){
      if(h<2&&g===west)continue
      beam(g,oak,0,h,.09,2*span,.19,.29)
      beam(g,dark,0,h-.12,.12,2*span,.081,.34)
    }
  }
  // Recessed teaching dais with a painted screen, sword rests and a hanging scroll.
  slab(front,lacquer,0,5.55,-.11,12.2,2.6,.21)
  for(let i=-13;i<=13;i++)beam(front,oak,i*.42,5.22,.03,.14,1.09,.12)
  slab(front,dark,0,2.7,-1.44,12.2,5.4,.18)
  for(const s of [-1,1])slab(front,lacquer,s*6,2.3,-.69,.23,4.6,1.5)
  for(let j=0;j<3;j++)beam(front,oak,0,.09+j*.17,.16-j*.3,12.2-j*.35,.18,3.4-j*.48)
  panel(front,landscape,0,2.47,.32,11.66,3.96)
  for(let x=-5;x<=5;x++)beam(front,dark,x*1.15,2.43,.344,.038,3.91,.052)
  for(const s of [-1,1]){
    beam(front,oak,5.9*s,2.52,.34,.26,4.95,.41)
    beam(front,oak,3.77*s,2.42,.41,.122,4.6,.23)
    panel(front,cloth,s*4.85,2.68,.54,1.24,3.63)
    beam(front,dark,s*4.85,4.53,.54,1.55,.087,.09)
    stand(front,s*8,.69)
    lantern(front,s*3.85,1,.535);lantern(front,s*10,1)
    for(const x of [3.85,10]){
      const l=new T.PointLight(0xffab50,x===10?6:10,5.6,1.75)
      l.position.set(s*x,x===10?1.18:1.75,1.62);front.add(l)
    }
  }
  panel(front,scroll,0,2.62,.48,1.22,3.28)
  for(const h of [.97,4.28])put(front,round,brass,gold,0,h,.53,.046,1.43,.046,pi/2)
  beam(front,lacquer,0,.99,1,3.1,.14,.56)
  for(const s of [-1,1]){
    beam(front,dark,s*1.18,.75,1,.16,.5,.51)
    beam(front,oak,s*.52,1.25,1,.064,.46,.09)
  }
  for(const y of [1.19,1.41]){
    put(front,round,flat,black,0,y,1.1,.047,2.17,.047,pi/2)
    put(front,round,brass,gold,.6,y,1.1,.104,.053,.104,pi/2)
  }
  // Keep the foundation in view when the near wall is cut away.
  const base=0x191b1d
  slab(mats,base,X+10,.008,0,20,.032,64)
  for(const s of [-1,1]){
    slab(mats,base,0,.008,s*(Z+8),X*2,.032,16)
    beam(mats,lacquer,0,.072,s*Z,X*2,.144,.28)
    beam(mats,lacquer,s*X,.072,0,.28,.144,Z*2)
  }
  // Rush weave with a dark patterned binding on the long edges.
  const tatami=canvas(512,512,(c,w,h)=>{
    c.fillStyle='#c3af87';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=3){
      c.fillStyle=y%2?'#928263':'#a39072';c.fillRect(0,y,w,1)
      for(let x=0;x<w;x+=14){
        c.fillStyle=(x/14+y)%2?'#887a55':'#e0cb9d'
        c.fillRect(x,y,1,3)
      }
    }
    for(const x of [0,491]){
      c.fillStyle='#272e2f';c.fillRect(x,0,21,h)
      c.strokeStyle='#96805a'
      for(let y=0;y<h;y+=16){
        c.beginPath();c.moveTo(x+3,y);c.lineTo(x+11,y+8);c.lineTo(x+18,y)
        c.lineTo(x+11,y-8);c.closePath();c.stroke()
      }
    }
  },0)
  for(const s of [-1,1]){
    for(let i=-extent.z/2;i<extent.z/2;i++){
      const z=2*i+1
      slab(mats,0x3e433a,s*(X-1),.006,z,2,.012,2)
      put(mats,box,tatami,0xffffff,s*(X-1),.015,z,1.97,.016,1.977)
    }
    for(let i=-X/2;i<X/2;i++){
      const x=2*i+1
      slab(mats,0x363e32,x,.006,s*(Z-1),2,.012,2)
      put(mats,box,tatami,0xffffff,x,.015,s*(Z-1),1.97,.016,1.98,0,pi/2)
    }
    slab(mats,0x704430,s*(X-2),.009,0,.14,.018,Z*2-4)
    slab(mats,0x704430,0,.009,s*(Z-2),X*2,.018,.14)
  }
  // Roof beams are a removable group for the high camera.
  slab(roof,0x342522,0,6.94,0,X*2+1,.34,Z*2+1)
  for(let j=-X/2;j<=X/2;j++)beam(roof,oak,j*2,6.56,0,.18,.24,Z*2)
  for(let j=-4;j<=4;j++){
    const z=4*j
    beam(roof,oak,0,6.11,z,X*2,.49,.48)
    beam(roof,dark,0,5.82,z,X*2,.11,.54)
    for(let s of [-1,1]){
      beam(roof,oak,s*(X-1),5.07,z,2.62,.24,.31,-s*.75)
      if(j%2===0){
        const x=s*9.4
        slab(roof,black,x,5.43,z,.037,1.17,.037)
        put(roof,round,lit,new T.Color(2.6,1.1,.36),x,4.48,z,.295,.75,.295)
        for(let t=0;t<=8;t++)put(roof,round,flat,lacquer,x,4.105+t*.094,z,.302,t%8?.014:.083,.302)
      }
    }
  }
  // Open veranda, bamboo, rock garden and maple canopies.
  // Raised moss and gravel cover the yard plane beyond the veranda.
  slab(garden,0x677455,-26,.005,0,24,.04,48)
  slab(garden,0xaba48e,-15.25,.036,0,2.5,.021,36)
  for(let i=0;i<50;i++){
    const x=-31-rand()*8,z=rand()*64-32
    put(garden,stone,flat,i%2?0x71837b:0x81918b,x,0,z,6,2+rand()*6,6,rand()*.25,rand()*4)
  }
  const spray=new T.PlaneGeometry(1,1)
  const leaves=canvas(512,384,(c,w,h)=>{
    for(let j=0;j<450;j++){
      const a=rand()*2*pi,r=Math.sqrt(rand())*.44
      c.save();c.translate(w*(.5+r*Math.cos(a)),h*(.5+r*Math.sin(a)))
      c.rotate(rand()*2*pi)
      const gray=Math.round(140+rand()*115)
      c.fillStyle='rgb('+gray+','+gray+','+gray+')'
      const size=8+rand()*21
      for(let t=0;t<5;t++){
        c.rotate(1.05)
        c.beginPath();c.moveTo(-.16*size,0);c.lineTo(0,-size);c.lineTo(.16*size,0);c.fill()
      }
      c.restore()
    }
  },.025)
  leaves.alphaTest=.45;leaves.side=T.DoubleSide
  for(let i=0;i<145;i++){
    const x=-17-rand()*13,z=rand()*42-21,r=.26+rand()*1.04
    put(garden,stone,flat,i%2?0x637347:0x616659,x,.06,z,r,r*(.23+rand()*.48),r*.71,rand()*.35,rand()*5)
    if(i%3||x> -20)continue
    const h=5+rand()*7
    put(garden,round,flat,0x40553f,x,h/2,z,.078,h,.078)
    for(let j=0;j<9;j++)put(garden,spray,leaves,0x647d4f,x+rand()-.5,rand()*h*.7+h*.3,z,2.5,1.2,1,rand()-.5,rand()*pi,rand())
  }
  for(let j=-2;j<=2;j++){
    const z=7*j,x=-17.6-rand()*1.3
    put(garden,cone,flat,0x423027,x,2.5,z,.33,5,.32)
    for(let k=0;k<15;k++){
      const y=2.35+rand()*3.1,a=rand()*6.28,dx=Math.cos(a),dz=Math.sin(a)
      const span=1.25+rand()*1.38,rise=.52+rand()*1.15
      const b=y-rise
      put(garden,round,flat,0x423027,x+dx*span/2,b+rise/2,z+dz*span/2,.06,Math.hypot(span,rise),.06,-Math.atan2(span,rise),-a)
      for(let t=0;t<11;t++){
        put(garden,spray,leaves,[0xc74416,0xffb638,0xef5221,0xb72a15,0xff792e][t%5],
          x+dx*span+rand()*1.7-.85,y+rand()*.7-.34,z+dz*span+rand()*1.7-.85,
          1.3+rand()*.8,1+rand()*.64,1,rand()-.5,rand()*pi,rand()*1.62)
      }
    }
    const u=-15.8,v=z+2
    for(const [y,r,h] of [[.13,.48,.26],[.61,.18,.82],[1.03,.39,.14],[1.57,.48,.13],[1.82,.11,.22]])put(garden,round,flat,0x766f62,u,y,v,r,h,r)
    put(garden,cone,flat,0x646457,u,1.71,v,.61,.3,.61)
    put(garden,box,lit,new T.Color(2,1.2,.44),u,1.31,v,.36,.41,.36)
    for(const dx of [-.22,.22])for(const dz of [-.22,.22])slab(garden,0x655e51,u+dx,1.31,v+dz,.076,.43,.076)
  }
  for(const [g,groups] of batches)for(const {geo,mat,items} of groups.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length)
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
    mesh.receiveShadow=mat!==lit
    mesh.castShadow=mat!==lit&&g!==roof&&g!==mats
    g.add(mesh)
  }
  const motes=new T.BufferGeometry(),points=[]
  for(let i=0;i<660;i++)points.push(rand()*26-14,rand()*5+.25,rand()*31-15.5)
  motes.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const dust=new T.Points(motes,new T.PointsMaterial({color:0xffe4bc,size:.013,transparent:true,opacity:.4,depthWrite:false,blending:T.AdditiveBlending}))
  root.add(dust)
  return {root,view(camera,overhead){
    roof.visible=!overhead&&camera.position.y<3.92
    rear.visible=!overhead
    dust.position.y=.115*Math.sin(clock.value*.58)
    dust.position.x=.18*Math.sin(clock.value*.4)
  }}
}

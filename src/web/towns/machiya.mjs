import * as T from 'three'
import {createRandom} from '@astra/engine/simulation'
import {houses,inside,land} from './plan.mjs'
import {workshop,streetEdge} from './courts.mjs'
import {lip,roofPages} from './roof-pages.mjs'

// Vertex-coloured carpentry, in local metres. The shared craft atlas contains
// long grain, aged boards, lime and fabric. One draw per shell and per roof.
function carpentry(material,rand){
  const pos=[],uv=[],rgb=[],idx=[]
  function face(a,b,c,d,col,rect,low=.9){
    const start=pos.length/3
    pos.push(...a,...b,...c,...d)
    const [x,y,w,h]=rect
    uv.push(x,y,x+w,y,x+w,y+h,x,y+h)
    for(const f of [low,low,1,1])rgb.push(col.r*f,col.g*f,col.b*f)
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  function board(x,y,z,w,h,d,color,angle=0,skin=0){
    const axis=w>=h&&w>=d?0:h>=d?1:2
    const size=[w,h,d],u=(axis+1)%3,v=(axis+2)%3
    const m=size[u]/2,n=size[v]/2,l=size[axis]/2
    const rect=skin===2?[.01,.012,.476,.476]:skin===3?[.52,.014,.455,.47]:
      [skin===1?.508+Math.floor(rand()*10)*.048:.012+Math.floor(rand()*5)*.095,.513,skin===1?.041:.081,.47]
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const corners=[[-m,-n],[m,-n],[m,n],[-m,n]]
    function end(extent){
      return corners.map(([a,b])=>{
        const o=[];o[axis]=extent;o[u]=a;o[v]=b
        return [x+o[0],y+cos*o[1]-sin*o[2],z+sin*o[1]+cos*o[2]]
      })
    }
    const p=end(-l),q=end(l),t=new T.Color(color).multiplyScalar(.87+rand()*.21)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face(p[i],p[j],q[j],q[i],t,rect,axis===1?.61:.98)
    }
    t.multiplyScalar(.64)
    face(q[0],q[1],q[2],q[3],t,rect)
    face(p[3],p[2],p[1],p[0],t,rect)
  }
  // Profile list from base to rim. Stoneware and cut timbers sit in the same batch.
  function vessel(x,y,z,profile,color,count=14){
    const shade=new T.Color(color)
    const at=(i,[h,r])=>[x+Math.sin(i*2*Math.PI/count)*r,y+h,z+Math.cos(i*2*Math.PI/count)*r]
    for(let j=1;j<profile.length;j++)for(let i=0;i<count;i++){
      const a=profile[j-1],b=profile[j]
      face(at(i,a),at(i+1,a),at(i+1,b),at(i,b),shade,[.03,.026,.06,.14],.78)
    }
  }
  function mesh(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const result=new T.Mesh(geo,material)
    result.castShadow=result.receiveShadow=true
    return result
  }
  return {board,vessel,mesh,face}
}

const old=0x998778,oak=0xd5b998,soot=0x5b504a,chalk=0xfff4d7,grey=0x81776b
const pi=Math.PI

// Half-round courses and a stepped disc at the eave. All faces use the craft atlas.
function tileRun(frame,x,height,z,angle,length,radius,tone,profile=lip){
  if(frame.tiles){frame.tiles.push([x,height,z,angle,length,radius,tone]);return}
  const tint=new T.Color(tone),si=Math.sin(angle),co=Math.cos(angle)
  function point(i,d,r){
    const a=i*pi/6,h=Math.sin(a)*r
    return [x+Math.cos(a)*r,height+h*co-d*si,z+h*si+d*co]
  }
  const half=length/2
  for(let i=0;i<6;i++)frame.face(point(i,-half,radius),point(i,half,radius),
    point(i+1,half,radius),point(i+1,-half,radius),tint,[.01+i*.04,.02,.04,.435])
  for(let j=1;j<profile.length;j++){
    const [a,b]=profile[j-1],[c,d]=profile[j]
    for(let i=0;i<12;i++)frame.face(point(i,half+b,radius*a),point(i+1,half+b,radius*a),
      point(i+1,half+d,radius*c),point(i,half+d,radius*c),tint,[.12,.08,.035,.043],j===5?.48:.88)
  }
}

function rafters(lot,frame,rand){
  const {height:h,width,depth,palette,slope,apron,type,bays}=lot
  const r=frame.board,span=width+.58,run=depth/2+.58
  const peak=h+run*slope,theta=Math.atan(slope),length=run/Math.cos(theta)
  const tile=!!lot.parts.ridge
  // Roof sheathing, projecting rafters, ridge caps and the transverse battens
  // retaining the shingle courses. The lower pent roof has a separate pitch.
  for(const sign of [-1,1]){
    const a=theta*sign
    const plank=(x,along,up,w,d,t,color,skin=1)=>
      r(x,peak-along*Math.sin(theta)+up*Math.cos(theta),
        sign*(along*Math.cos(theta)+up*Math.sin(theta)),w,t,d,color,a,skin)
    plank(0,length/2,0,span,length,.082,soot)
    const strips=Math.ceil(span/(tile?.23:.205))
    for(let j=0;j<strips;j++){
      const x=span*((j+.5)/strips-.5)
      plank(x,length/2,.05,span/strips-.006,length+.08*rand(),.047,palette)
      if(tile){
        const ay=peak-length/2*Math.sin(theta)+.086*Math.cos(theta)
        const az=sign*(length/2*Math.cos(theta)+.086*Math.sin(theta))
        tileRun(frame,x,ay,az,sign===1?theta:pi-theta,length+.06,.061,lot.parts.ridge.tone)
      }
      if(j%2===0)plank(x,length/2,-.105,.084,length+.03,.14,oak,0)
    }
    for(let j=1;j<=7;j++){
      plank(0,length*j/7,.076,span,.034,.02,soot)
      if(j%2===0&&!tile){
        plank(0,length*j/7,.117,span+.04,.065,.068,old,0)
        for(let k=0;k<bays;k++){
          const x=1.8*(k+.38+rand()*.27)-width/2
          plank(x,length*j/7,.191,.24+rand()*.11,.18,.09,grey,2)
        }
      }
    }
    for(const side of [-1,1])plank(side*span/2,length/2,0,.109,length+.18,.234,oak,0)
    plank(0,length,-.066,span+.14,.082,.158,old,0)
    r(0,h-.026,sign*depth/2,width+.42,.18,.19,oak)
  }
  r(0,peak+.11,0,span+.29,.24,.36,soot)
  r(0,peak+.257,0,span+.37,.072,.424,old)
  if(tile){
    const {shape,tone,span:len,z}=lot.parts.ridge
    const count=Math.ceil(len/shape.pitch)
    for(let k=0;k<count;k++)r((k+.5)*len/count-len/2,z+.063,0,len/count-.005,.124,.375,tone,0,2)
    for(const side of [-1,1])for(let j=0;j<4;j++)
      r(side*(len/2-.116+.029*j),z+.111+.056*j,0,.268-.046*j,.073,.46-.083*j,tone,0,2)
  }
  for(const sign of [-1,1]){
    const x=sign*width/2
    for(let j=0;j<14;j++){
      const y=(j+.5)/14
      r(x,h+(peak-h)*y,0,.07,(peak-h)/14+.004,Math.min(depth,2*run*(1-y)),old,0,1)
    }
    for(const f of [-1,0,1]){
      const H=peak-h-Math.abs(f)*depth*.27*slope
      r(x+sign*.062,h+H/2,f*depth*.27,.138,H,.135,oak)
      r(0,h+H-.1,f*depth*.27,span,.16,.18,old)
    }
  }
  if(apron>.5){
    const {shape,tone,v:at,z:y}=lot.parts.lower
    const d=apron+.25,a=shape.angle
    r(0,y,at,width+.26,.081,d,old,a)
    const count=Math.ceil((width+.26)/shape.pitch)
    for(let j=0;j<count;j++){
      const x=(width+.26)*((j+.5)/count-.5)
      r(x,y+.065,at,(width+.26)/count-.007,.05,d+.05*rand(),shape.round?tone:palette,a,shape.round?2:1)
      if(shape.round)tileRun(frame,x,y+.092,at,a,d+.073,shape.round,tone)
      if(j%2===0){
        r(x,y-.102,at,shape.rafter,.121,d+.07,oak,a)
        r(x,y-.101-d*.115,at+d*.49,.101,.141,.095,old,a)
      }
    }
    r(0,y-d*.115-.112,at+d*.48,width+.43,.127,.139,old)
  }
}

function shop(lot,g,rand,cover){
  const {width,depth,height:h,type,rooms,gap,offset,bays}=lot
  const b=g.board,half=width/2,f=depth/2
  const plaster=type==='store'?chalk:type==='joiner'?0xc5a879:0xf3deba
  function pillar(x,z){
    b(x,.092,z,.29,.18,.3,grey,0,2)
    b(x,h/2+.073,z,.145,h-.145,.145,old)
    b(x,.336,z,.152,.313,.152,soot)
  }
  // Exterior side walls. End grain and footings remain visible in the lanes.
  for(const sign of [-1,1]){
    b(sign*half,h/2,0,.096,h,depth,plaster,0,2)
    for(let j=0;j<9;j++)b(sign*(half+.067),.23+j*.154,0,.063,.15,depth,old,0,1)
    for(let j=0;j<=3;j++)pillar(sign*half,f-j*depth/3)
    for(const y of [.14,1.56,2.25,h-.16])b(sign*half,y,0,.185,.142,depth+.22,oak)
  }
  for(const [i,[lo,hi]] of rooms.entries()){
    const w=hi-lo,x=(lo+hi)/2
    if((type==='dyer'&&lo<0)||(type==='joiner'&&lo>0)){
      workshop(lot,g,cover,rand,pillar)
      continue
    }
    const base=lot.parts['base'+i],count=Math.ceil(w/base.shape.pitch)
    b(x,.19,0,w,.38,depth,grey,0,2)
    for(let row=0;row<2;row++)for(let j=0;j<count+row;j++){
      const len=w/(count+row),cx=lo+(j+.5)*len
      b(cx,.093+row*.186,f+.004,len-.013,.182,.147+rand()*.043,base.tone,0,2)
      if(!row)b(cx,.053,f+.106,len-.018,.1,.026,soot,0,2)
    }
    b(x,.432,0,w,.103,depth+.12,oak)
    if(gap){
      const side=lo< -half+.01?hi:lo,dir=side<0?1:-1
      const room=type!=='inn'
      if(room){
        // Let the player see the raised room across a sill and a guard rail.
        b(side,h/2+1.05,0,.08,h-2.1,depth-.08,old,0,1)
        for(let j=0;j<14;j++)b(x,.515,-f+(j+.5)*depth/14,w,.079,depth/14-.009,oak,0,1)
        for(let j=0;j<2;j++){
          const cx=x-dir*.157,z=-.55-j*.3
          b(cx,.746,z,.486,.363,.283,old,0,1)
          b(cx,.936,z,.502,.052,.297,oak)
          for(const s of [-1,1])b(cx+s*.156,.763,z,.03,.437,.305,soot)
        }
        g.vessel(x,.559,.44,[[0,.084],[.05,.109],[.206,.16],[.213,.142],[.114,.094],[.06,0]],0xb4885c)
        b(side,1.097,0,.086,.083,depth,oak)
      }else b(side,h/2,0,.08,h-.1,depth-.08,old,0,1)
      for(let j=0;j<20;j++){
        if(room&&j>=3&&j<15)continue
        b(side+dir*.057,1.22,-f+(j+.5)*depth/20,.063,1.59,depth/20-.009,oak)
      }
      if(room)for(const j of [3,15])b(side,1.23,-f+j*depth/20,.109,1.62,.106,old)
      for(const v of [-f,0,f])pillar(side,v)
      for(const y of [.44,1.98,2.29])b(side,y,0,.207,.126,depth,old)
    }
    // Rear board wall and the front stall, set back into the volume.
    b(x,h/2+.18,-f,w,h-.36,.104,old,0,1)
    for(let j=0;j<Math.ceil(w/.26);j++)
      b(lo+(j+.5)*w/Math.ceil(w/.26),1.43,-f-.065,w/Math.ceil(w/.26)-.012,2.1,.052,old,0,1)
    b(x,1.45,f-.78,w,2.14,.1,0x514a48,0,1)
    b(x,h/2+1.13,f,w,h-2.26,.105,plaster,0,2)
    const open=gap&&type==='inn'
    if(open){
      b(x,.74,f-.23,w-.02,.57,.54,old,0,1)
      b(x,1.06,f-.19,w+.035,.087,.81,oak)
      const pot=[[0,.09],[.16,.173],[.264,.161],[.34,.084],[.38,.096],[.38,.057],[.28,.052],[.28,0]]
      g.vessel(x-.35,1.104,f-.13,pot,0x76513f)
      for(const u of [.054,.37])g.vessel(x+u,1.104,f-.23,[[0,.057],[.032,.058],[.112,.141],[.123,.135],[.057,.071],[.05,0]],0xbb7851)
    }else{
      b(x,1.36,f-.067,w,1.85,.083,type==='store'?old:0x413936,0,1)
      const panel=lot.parts['panel'+i],n=Math.round(w/(panel?.shape.pitch??.215))
      for(let k=0;k<n;k++){
        const u=lo+(k+.5)*w/n
        b(u,1.35,f+.032,panel?.shape.rail??w/n-.009,1.76,.071,panel?.tone??oak,0,1)
        if(panel?.ref==='slats')b(u,.709,f+.049,w/n-.013,.418,.066,old,0,1)
      }
      for(const y of [.52,.93,1.81,2.17])b(x,y,f+.069,w,.077,.063,old)
    }
    for(const z of [-f,f])for(const y of [.46,2.24,h-.15])b(x,y,z,w+.14,.137,.21,oak)
  }
  for(let i=1;i<bays;i++){
    const u=i*1.8-half
    if(!gap||Math.abs(u-offset)>gap/2+.18)for(const end of [f,-f])pillar(u,end)
  }
  if(gap){
    // Doma. The top of the opening clears the actor. Keep traversable space
    // continuous to the lane, with stepped thresholds flush to the dirt.
    for(const z of [-f,f]){
      cover.board(offset,2.36,z,gap+.17,.2,.24,oak)
      cover.board(offset,(h+2.46)/2,z,gap,h-2.46,.116,plaster,0,2)
      b(offset,.029,z,gap,.058,.24,old)
    }
    for(let k=0;k<4;k++)cover.board(offset,2.67,-f+(k+.5)*depth/4,gap+.24,.162,.14,old)
  }
  if(type==='inn'||type==='store'){
    const top=type==='inn'
    for(let i=0;i<bays;i++){
      const u=(i+.5)*1.8-half,y=h-.8,width=top?1.31:.48
      if(gap&&Math.abs(u-offset)<gap/2+.1)continue
      b(u,y,f+.063,width,.72,.11,soot,0,1)
      for(let j=-4;j<=4;j++)b(u+j*width/9,y,f+.135,.035,.74,.064,oak)
      for(const s of [-1,1])b(u,y+s*.379,f+.14,width+.14,.081,.147,old)
    }
  }
  if(type==='dyer'||type==='inn'){
    const {tone,u:x,v,z,shape}=lot.parts.cloth
    const hue=new T.Color(type==='dyer'?tone:0xf6c6a0)
    const n=type==='dyer'?Math.floor((half+offset-gap/2-.12)/shape.width):4
    b(x+n*shape.width/2,z,v,n*shape.width+.27,.073,.079,oak)
    for(const side of [x,x+n*shape.width])b(side,z+.094,v,.036,.223,.043,soot)
    for(let i=0;i<n;i++){
      const u=x+i*shape.width,fall=shape.drop+rand()*.16
      const pt=(a,t)=>[u+.44*a,2.33-fall*t,f+.21+(.045*Math.sin(2*pi*a)+.097*t*t)]
      for(let j=0;j<8;j++)g.face(pt(j/8,1),pt((j+1)/8,1),pt((j+1)/8,0),pt(j/8,0),
        hue,[.514+j*.057,.012,.056,.466],.88)
    }
  }
  for(const {kind,u:x,v:z,width:w} of lot.fittings){
    if(kind==='timber'||kind==='bench'){
      const y=kind==='bench'?.417:.201
      for(const a of [-1,1])for(const k of [-1,1])b(x+w*a*.36,y/2,z+k*.172,.089,y,.101,old)
      for(let j=-1;j<=1;j++)b(x,y,z+j*.181,w,.089,.175,oak)
      if(kind==='timber')for(let j=0;j<8;j++)for(let k=-1;k<=1;k++)
        b(x+rand()*.094,y+.09+j*.093,z+k*.186,w-.15*rand(),.084,.17,j%3?oak:old)
    }
    if(kind==='rack'){
      for(const a of [-1,1]){
        b(x+.436*a,1.08,z,.063,2.16,.063,oak)
        b(x+.436*a,.085,z,.112,.15,.51,old)
      }
      b(x,2.054,z,1.03,.065,.078,oak)
      for(const k of [-1,1]){
        const p=(u,t)=>[x+.198*k+(u-.5)*.365,2.1-t*(1.54+.16*k),z+.07+.054*Math.sin(2*pi*u)+.091*t*t]
        for(let j=0;j<10;j++)for(let l=0;l<6;l++){
          const a=j/10,t=l/6
          g.face(p(a,t+1/6),p(a+.1,t+1/6),p(a+.1,t),p(a,t),new T.Color(k>0?0xbbddff:0x749eb6),
            [.52+a*.45,.47-t*.45-.075,.045,.075],.97)
        }
      }
    }
    if(kind==='vat'){
      g.vessel(x,0,z,[[0,.23],[.24,.336],[.54,.37],[.78,.303],[.81,.32],[.856,.318],[.86,.256],[.7,.26],[.7,0]],0x705048,24)
      g.vessel(x,.712,z,[[0,.259],[.014,0]],0x173747,24)
    }
  }
}

// Raised audience room. Dimensions are a design hypothesis, not an excavation plan.
function residence(lot,g,roof){
  const {width,depth,height:h,bays}=lot
  const w=width/2,f=depth/2,b=g.board,r=roof.board
  const frame=0x8b6750,cream=0xffedbb
  for(let k=0;k<5;k++)b(0,.145*(k+.5),f+1.44-k*.32,3.14,.145,.32,oak)
  b(0,.51,0,width,.53,depth,soot,0,1)
  const planks=Math.ceil(depth/.213)
  for(let k=0;k<planks;k++)b(0,.818,-f+depth*(k+.5)/planks,width,.104,depth/planks-.005,oak)
  for(let j=0;j<=bays;j++){
    const u=-w+j*1.8
    b(u,.137,f-.15,.394,.266,.394,grey,0,2)
    b(u,.46,f-.15,.207,.65,.207,old)
    if(Math.abs(u)>1.52){
      b(u,2.47,f-.09,.182,3.24,.187,frame)
      b(u,3.88,f-.09,.43,.207,.39,oak)
      b(u,3.7,f-.09,.289,.156,.29,old)
    }
  }
  b(0,.715,f,width+.09,.17,.153,old)
  for(const s of [-1,1]){
    b(s*w,2.45,0,.138,3.23,depth,cream,0,2)
    for(const v of [f-1.25,0,-f+.07])b(s*(w-.1),2.47,v,.18,3.29,.157,frame)
    for(const y of [1.02,1.58,3.22,3.83])b(s*(w-.09),y,0,.148,.11,depth,old)
    for(let j=0;j<3;j++){
      const v=j*.72
      b(s*1.58,1.38-v*.45,f+v,.132,1.06,.137,frame)
      b(s*1.58,1.94-v*.45,f+v,.182,.08,.18,oak)
    }
    b(s*1.58,1.536,f+.77,.16,.124,1.99,old,.422)
    for(const y of [1.16,1.67])b(s*(w+1.58)/2,y,f+.025,w-1.52,.114,.139,frame)
    for(let u=1.93;u<w;u+=.355)b(s*u,1.365,f+.022,.048,.83,.064,oak)
    for(const u of [1.69,w-.09])b(s*u,2.53,f-1.25,.18,3.35,.186,frame)
    const L=w-1.79
    b(s*(1.79+L/2),2.32,f-1.25,L,2.89,.112,0xfff7d5,0,2)
    for(let i=0;i<=Math.floor(L/.178);i++){
      const x=s*(1.79+i*.178)
      for(const z of [-.068,.068])b(x,2.22,f-1.25+z,.028,2.48,.024,old)
    }
    for(let i=0;i<=7;i++)b(s*(1.79+L/2),1.01+i*.348,f-1.25,L,.034,.173,old)
    b(s*(1.79+L/2),1.187,f-1.25,L,.48,.193,old,0,1)
    // Side margins of the entrance hang above the stair rails.
    b(s*1.98,3.51,f+.27,1.16,.92,.036,0xacbdda,0,3)
    for(const i of [-1,1])b(s*1.98+i*.154,3.48,f+.3,.038,.345,.034,cream,0,2)
    for(const sign of [-1,1])b(s*1.98,3.48+sign*.156,f+.3,.34,.038,.032,cream,0,2)
  }
  // A recessed bay and mats inside the screens.
  b(0,2.49,-f,width,3.31,.15,cream,0,2)
  for(let i=0;i<=bays;i++)b(-w+1.8*i,2.515,-f+.12,.138,3.32,.135,frame)
  for(const y of [1,3.39,3.84])b(0,y,-f+.11,width,.16,.17,frame)
  for(let i=-1;i<=1;i++){
    b(1.8*i,2.42,-f+.172,1.625,1.76,.052,i===0?0xb69154:0xdcb778,0,2)
    for(const y of [1.52,3.33])b(1.8*i,y,-f+.21,1.72,.064,.044,old)
  }
  b(0,2.49,-f+.244,.69,1.48,.044,0xaabed2,0,3)
  for(const y of [1.73,3.24])b(0,y,-f+.262,.81,.05,.066,oak)
  for(let x=-w+.93;x<w-.2;x+=1.8)for(let v=-f+.59;v<f-1.7;v+=.9){
    b(x,.889,v,1.79,.036,.88,0xe6c98e,0,2)
    for(const sign of [-1,1])b(x,.913,v+sign*.42,1.79,.012,.053,0x485249,0,2)
  }
  for(const z of [-f+.3,0,f-1.25,f-.09]){
    r(0,3.93,z,width+.34,.24,.22,old)
    r(0,3.74,z,width+.16,.094,.236,oak)
  }
  for(let i=0;i<12;i++)r(0,4.19,(i+.5)*depth/12-f,width,.074,depth/12-.009,old,0,1)
  for(let i=0;i<=bays;i++)r(-w+i*1.8,4.058,0,.16,.192,depth+.57,frame)
}

export function townscape(scene,atlas,mode='full',lots=houses){
  atlas.anisotropy=8;atlas.colorSpace=T.SRGBColorSpace;atlas.needsUpdate=true
  const finish=new T.MeshStandardMaterial({map:atlas,roughness:.93,bumpMap:atlas,bumpScale:.006,
    side:T.DoubleSide,vertexColors:true})
  const roofs=[]
  const pages=roofPages(mode,finish,(length,radius,tone,profile)=>{
    const frame=carpentry(finish,()=>.5)
    tileRun(frame,0,0,0,0,length,radius,tone,profile)
    return frame.mesh().geometry
  })
  for(const lot of lots){
    const seed=Array.from(lot.id).reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,1560)
    const rand=createRandom(seed).next
    const shell=carpentry(finish,rand),top=carpentry(finish,rand)
    if(lot.type==='residence')residence(lot,shell,top)
    else {
      shop(lot,shell,rand,top)
      if(lot.drain)streetEdge(lot,shell,rand)
    }
    if(mode!=='full')top.tiles=[]
    rafters(lot,top,rand)
    const group=new T.Group(),cover=top.mesh()
    group.name=lot.id;group.position.set(lot.x,lot.base.level,-lot.y)
    group.rotation.y=Math.atan2(lot.s,lot.c)
    if(lot.base.fill>.005)shell.board(0,-lot.base.fill/2,0,lot.width,lot.base.fill+.012,lot.depth,grey,0,2)
    group.add(shell.mesh(),cover);scene.add(group)
    if(top.tiles)pages.attach(lot,group,cover,top.tiles)
    roofs.push({lot,cover,base:group.position.y})
  }
  function cutaway(actor,eye,overhead,firstPerson){
    for(const {lot,cover,base} of roofs){
      cover.visible=true
      if(firstPerson||(!lot.passage&&lot.type!=='residence'&&!overhead))continue
      for(let i=0;i<=12;i++){
        const t=i/12,y=(1.62+land.groundAt(actor.x,actor.y))*(1-t)+eye.y*t-base
        if(y<2.27||y>lot.height+lot.depth*.45)continue
        if(inside(lot.porch,actor.x+(eye.x-actor.x)*t,actor.y+(-eye.z-actor.y)*t,.14)){
          cover.visible=false;break
        }
      }
    }
  }
  cutaway.pages=pages
  return cutaway
}

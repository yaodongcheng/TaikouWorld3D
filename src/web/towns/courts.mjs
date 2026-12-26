import * as T from 'three'

// Doma, a rear work court and an eaves drain. All dimensions are local metres,
// +z toward the street. The floor plan also owns the collision boxes.
const old=0x998778,oak=0xd5b998,ash=0x766759,tan=0xe0c085,dark=0x554840,iron=0x453a33
const tau=Math.PI*2

function tub(g,x,y,z,r,h){
  const band=(base,w,radius,tone)=>g.vessel(x,y,z,[[base,radius],[base+w,radius+.005]],tone,18)
  g.vessel(x,y,z,[[0,r*.88],[h,r],[h+.01,r-.033],[.07,r*.86-.029],[.07,0]],oak,18)
  for(let j=0;j<18;j++){
    const a=j*tau/18
    const at=(t,b)=>[x+Math.sin(b)*(r*(.88+.12*t)+.005),y+h*t,z+Math.cos(b)*(r*(.88+.12*t)+.005)]
    g.face(at(0,a),at(0,a+.338),at(1,a+.338),at(1,a),new T.Color(j%3?oak:tan),[.105+j%3*.093,.52,.055,.45],.58)
  }
  band(h*.15,.032,r*.914,iron);band(h*.81,.031,r*.99,iron)
  g.vessel(x,y+h*.68,z,[[0,r*.85],[.005,0]],0x4e6261,22)
  for(const i of [-1,1])g.board(x+i*r*.92,y+h*.91,z,.051,h*.61,.082,oak)
  g.board(x,y+1.18*h,z,2*r,.05,.058,tan)
}

function earthenware(g,x,z,i){
  // The widest part of each vessel is below grade. Only the lip, shoulder,
  // tamped earth ring, liquid and lid remain above the hard-packed floor.
  const v=(profile,color)=>g.vessel(x,0,z,profile,color,28)
  v([[-.02,.53],[.037,.48],[.065,.417],[.064,.39]],0x8e704e)
  v([[-.62,.25],[-.2,.45],[.09,.407],[.19,.367],[.23,.38],[.244,.38],[.25,.346],[.087,.338],[.082,0]],i%2?0x865949:0x684a3f)
  v([[.18,.377],[.193,.38],[.211,.371]],0xa48363)
  v([[.152,.34],[.156,0]],0x182c48)
  if(i===0){
    for(let k=-3;k<=3;k++)g.board(x+k*.108,.264,z,.106,.034,2*Math.sqrt(.414**2-(k*.108)**2),old)
    for(const t of [-1,1])g.board(x,.309,z+t*.179,.64,.061,.045,oak)
  }else if(i===2){
    g.board(x-.162,.613,z,.043,1.07,.042,tan,-.42)
    g.board(x-.162,.273,z+.14,.047,.26,.106,ash,-.42)
  }else{
    for(let j=0;j<4;j++){
      const a=j*1.6+i
      g.vessel(x+.27*Math.cos(a),.159,z+.27*Math.sin(a),[[0,.018+j*.004],[.003,0]],0x728888,9)
    }
  }
}

export function workshop(lot,g,cover,rand,pillar){
  const {width,depth,height:h,rooms}=lot
  const timber=lot.type==='joiner'
  const [lo,hi]=rooms[timber?1:0],x=(lo+hi)/2,w=hi-lo,f=depth/2,b=g.board,r=cover.board
  const jamb=timber?lo:hi
  for(const sign of [-1,1]){
    const z=sign*f
    pillar(jamb,z)
    for(const y of [2.24,h-.15])b(x,y,z,w+.14,.137,.21,oak)
    b(x,(h+2.25)/2,z,w,h-2.25,.098,0xe9d6b4,0,2)
    if(sign<0){
      // Rear ventilation over a weatherboard wall.
      b(x,.68,z,w,1.36,.108,ash,0,1)
      for(let i=0;i<8;i++)b(x,.097+i*.163,z+.061,w,.159,.045,old,0,1)
      for(let i=0;i<w/.093;i++)b(lo+i*.093,1.73,z,.031,.84,.058,oak)
      b(x,1.314,z,w,.105,.177,oak)
    }
  }
  r(jamb,2.41,0,.146,.24,depth+.26,oak)
  for(const z of [-1.44,0,1.44]){
    r(x,2.54,z,w+.12,.15,.138,old)
    r(x,2.65,z,w+.17,.064,.178,oak)
  }
  // Interrupted sales counter, open at eye level. Recess the goods to let
  // daylight through the work bay and the grille at the back.
  for(let i=0;i<Math.ceil(w/.18);i++){
    const size=w/Math.ceil(w/.18)
    b(lo+(i+.5)*size,.51,f+.042,size-.008,.867,.048,old,0,1)
  }
  for(const z of [f-.697,f+.087]){
    b(x,.22,z,w,.12,.128,oak);b(x,.893,z,w,.13,.12,oak)
    for(const u of [lo+.19,hi-.19])b(u,.48,z,.116,.96,.114,old)
  }
  for(let j=0;j<5;j++)b(x,.987,f+.103-j*.187,w,.078,.18,oak)
  if(timber){
    for(let k=0;k<4;k++)b(x,1.073+k*.099,f-.18,w-.52+rand()*.21,.096,.364,oak)
    const {u,v}=lot.fittings.find(a=>a.kind==='planing')
    for(const side of [-1,1]){
      for(const t of [-1,1])b(u+t*.265,.289,v+side*1.13,.114,.638,.126,old,-.18*side)
      b(u,.563,v+side*1.13,.762,.122,.155,oak)
    }
    b(u,.684,v,.728,.142,2.983,oak)
    b(u-.108,.812,v,.24,.116,2.61,tan)
    b(u-.099,.939,v+.27,.18,.137,.423,old)
    b(u-.097,1.021,v+.24,.119,.137,.023,iron,-.48)
    for(let j=0;j<4;j++){
      const z=v-1+j*.28
      b(u+.19,.782,z,.41,.039,.046,iron)
      b(u+.31,.792,z,.19,.061,.068,tan)
    }
    for(let i=0;i<3;i++){
      b(hi-.121,1.32+i*.35,v,.17,.087,2.92,old)
      for(let j=0;j<4;j++)b(hi-.147,1.423+i*.35,v+(rand()-.5)*.4,.135,.11,1.65+rand()*.65,oak)
    }
    for(let j=0;j<76;j++)b(u-rand()*.58,.013,v+rand()*2.7-1.33,.044,.015,.071,tan,rand()*.63)
    return
  }
  for(let i=0;i<2;i++)for(let j=0;j<4-i*2;j++){
    const u=lo+.51+i*.696+rand()*.048
    b(u,1.062+.068*j,f-.18,.588,.064,.4,i?0xfce8c9:0xd0e2fa,0,i?2:3)
    b(u,1.065+.068*j,f-.18,.027,.074,.411,0xe7dbac,0,2)
  }
  let i=0
  for(const a of lot.fittings)if(a.kind==='dye-jar')earthenware(g,a.u,a.v,i++)
  // Thin hanging skeins, looped over a pole at the wall.
  const line=lo+.3
  b(line,2.034,0,.054,.058,3.78,tan)
  for(const z of [-1.71,1.71])b(lo+.177,1.98,z,.407,.077,.108,oak)
  for(let j=0;j<8;j++){
    const z=-1.43+j*.382,fall=.74+rand()*.4
    const tint=new T.Color(j<3?0xffe6b3:j<6?0xb8d4ea:0x829bc0)
    for(let k=-2;k<=2;k++)for(let l=0;l<18;l++){
      const pt=(a,b)=>{
        const swing=Math.sin(a),q=Math.cos(a),r=.018+.006*q
        const lean=.02*Math.sin(a*2+j)+k*.007
        return [line+(.074+r*Math.cos(b))*swing+lean,2.1-(fall+.019*k)*(1-q)*.5+.022*q*Math.cos(b),
          z+.031*k+r*Math.sin(b)+.033*swing]
      }
      const a=tau*l/18,d=tau*(l+1)/18
      for(let m=0;m<4;m++){
        const left=tau*m/4,right=left+tau/4
        g.face(pt(a,left),pt(a,right),pt(d,right),pt(d,left),tint,
          j<3?[.04,.025,.056,.29]:[.544,.035,.06,.19])
      }
    }
  }
}

// A shallow rain cut between the eave and the traffic line. The ground
// shader cuts this rectangle, so the channel has a bottom below road level.
function gutter(lot,g,rand){
  const {span,v,throat,planks}=lot.drain,b=g.board,t=throat/2
  b(0,-.132,v,span+.08,.083,throat+.13,0x514c40,0,2)
  b(0,-.08,v,span-.07,.012,throat-.033,0x425250,0,2)
  for(const sign of [-1,1]){
    b(0,-.082,v+sign*(t+.018),span+.17,.204,.061,ash,0,1)
    b(sign*(span/2-.014),-.051,v,.075,.143,throat+.07,ash)
    const curb=lot.parts.drain
    const count=Math.ceil(span/curb.shape.pitch)
    for(let i=0;i<count;i++){
      const u=(i+.5)*span/count-span/2
      b(u,-.042,v+sign*(t+.051),span/count-.009,.16+rand()*.032,.122,rand()<.45?old:ash,0,1)
      if(Math.abs(u-lot.offset)>planks/2+.21)
        b(u,.014,v+sign*(t+.145),span/count-.014,.04+rand()*.011,.133,curb.tone,0,2)
      if(Math.abs(u-lot.offset)>planks/2+.085)b(u,.027,v+sign*(t+.12),.065,.111,.063,dark)
    }
  }
  const n=Math.ceil(planks/.191)
  for(let j=0;j<n;j++){
    const u=lot.offset+planks*((j+.5)/n-.5)
    b(u,.037,v,planks/n-.007,.054,.67+rand()*.051,rand()<.35?oak:old,0,1)
    for(const s of [-1,1])b(u,.066,v+s*.194,.016,.005,.016,iron)
  }
  for(let j=0;j<32;j++){
    const u=(rand()-.5)*(span-.22)
    b(u,-.078,v+(rand()-.5)*.16,.037+rand()*.062,.03+rand()*.039,.042,0x827460,0,2)
  }
}

function screen(g,a,rand){
  const {u,v,width,depth}=a,side=a.kind==='return',span=side?depth:width
  const strip=(x,y,z,w,h,d,tone,skin=1)=>side?
    g.board(u+z,y,v+x,d,h,w,tone,0,skin):g.board(u+x,y,v+z,w,h,d,tone,0,skin)
  const n=Math.ceil(span/(a.pitch??.156)),bays=Math.max(1,Math.round(span/1.5))
  for(let i=0;i<n;i++){
    const x=span*((i+.5)/n-.5)
    const h=1.66+rand()*.09
    strip(x,h/2+.038,0,span/n-.009,h,.039,rand()<.4?ash:old)
    strip(x,.151,.024,span/n-.015,.235,.013,ash)
  }
  for(let i=0;i<=bays;i++){
    const x=span*(i/bays-.5)
    strip(x,.915,.064,.106,1.878,.114,old,0)
    strip(x,.108,.064,.144,.214,.157,dark)
    strip(x,1.867,.064,.126,.05,.141,ash)
  }
  for(const y of [.34,1.31,1.724])strip(0,y,.054,span+.05,.088,.066,oak,0)
}

// Cloth doubles over a pole and falls in uneven folds. The far return and
// the brighter selvage are separate geometry, including in profile.
function drying(g,a,rand){
  const {u,v,width:w}=a,b=g.board,h=2.13
  for(const s of [-1,1]){
    const x=u+s*(w/2-.103)
    b(x,h/2,v,.083,h+.11,.082,oak)
    b(x,.087,v,.13,.157,.488,old)
    for(let i=0;i<4;i++)b(x,h-.13+i*.024,v,.105,.017,.114,tan)
  }
  b(u,h-.051,v,w+.105,.062,.071,tan)
  const n=Math.floor((w-.44)/.48),stride=(w-.44)/n
  for(let j=0;j<n;j++){
    if(j===n-3)continue
    const x=u-w/2+.213+j*stride,sag=1.24+rand()*.48,plain=j<2
    const hue=new T.Color(plain?0xffecc4:j<4?0xa2bdda:0xeaf5ff)
    const cloth=(s,t,side)=>[x+s*(stride-.095)+.033*t*t*Math.sin(j),
      h-.01-t*(side>0?sag:sag*.72)-.016*Math.sin(s*5),
      v+side*(.059+.045*t)+t*(.048*Math.cos(11*s+j)+.094*t*Math.sin(j))]
    for(const sign of [-1,1])for(let k=0;k<9;k++)for(let l=0;l<5;l++){
      const s=k/9,t=l/5,p=(i,m)=>cloth(s+i/9,t+m/5,sign)
      g.face(p(0,1),p(1,1),p(1,0),p(0,0),hue,
        [plain?.019+.046*k:.516+.05*k,.39-.087*l,.045,.084],.94)
    }
    for(let k=0;k<9;k++){
      const p=(i,side)=>cloth((k+i)/9,0,side)
      g.face(p(0,1),p(1,1),p(1,-1),p(0,-1),hue,plain?[.062,.04,.053,.1]:[.53,.05,.05,.08])
    }
  }
}

export function streetEdge(lot,g,rand){
  gutter(lot,g,rand)
  const b=g.board
  for(const a of lot.fittings){
    const {kind,u,v,width:w}=a
    if(kind==='paling'||kind==='return')screen(g,kind==='paling'?{...a,pitch:lot.parts.yard.shape.pitch}:a,rand)
    if(kind==='airer')drying(g,a,rand)
    if(kind==='cistern'){
      // Staved well curb with crossed square timbers, rope and a drawing pail.
      for(let i=0;i<6;i++)for(const s of [-1,1]){
        const h=.067+i*.127
        b(u+s*.439,h,v,.108,.125,1.048,i%2?ash:old)
        b(u,h,v+s*.439,.77,.125,.112,i%2?oak:old)
      }
      b(u,.345,v,.78,.037,.78,0x243136,0,2)
      for(const s of [-1,1])b(u,.804,v+s*.442,1.062,.083,.176,oak)
      b(u,.801,v,.18,.075,.79,tan)
      tub(g,u,.843,v,.153,.258)
      b(u+.22,.688,v+.05,.022,.66,.023,tan)
    }
    if(kind==='pail')tub(g,u,0,v,.264,.42)
    if(kind==='woodpile'){
      for(const s of [-1,1])b(u+s*w*.37,.114,v,.127,.218,.82,ash)
      for(let i=0;i<12;i++)for(let j=0;j<3;j++)
        b(u+.073*rand(),.279+i*.116,v+(j-1)*.233,w-.15*rand(),.11,.218,i%3?old:oak,0,1)
      for(const s of [-1,1])b(u+s*w*.39,.86,v+.344,.065,1.411,.038,tan)
    }
    if(kind==='sawhorse'){
      for(const s of [-1,1]){
        for(const t of [-1,1])b(u+s*.668,.36,v+t*.214,.104,.819,.11,old,-t*.46)
        b(u+s*.668,.682,v,.143,.112,.77,oak)
      }
      for(let i=0;i<3;i++)b(u,.79,v+(i-1)*.196,w-.081*i,.102,.191,tan)
      for(let i=0;i<55;i++)b(u+(rand()-.5)*w,.014,v+rand()*.84,.032,.022,.055+rand()*.06,oak,rand()*.6)
    }
  }
  // Short cantilevers and knee braces carry the secondary eave.
  const end=lot.depth/2
  for(let j=0;j<=lot.bays;j++){
    const x=j*1.8-lot.width/2
    if(Math.abs(x-lot.offset)<lot.gap/2+.14)continue
    b(x,2.4,end+lot.apron*.42,.115,.127,lot.apron*.91,oak)
    b(x,2.205,end+.281,.089,.105,.742,old,-.751)
    b(x,2.165,end+.082,.136,.532,.106,ash)
  }
}

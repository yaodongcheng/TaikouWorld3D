// Kiyosu, Owari, Eiroku 3. A map-scale interpretation, not a surveyed plan.
// The manor faces south. The market faces north, so local +X there is west.
// Keep the two silhouettes, lots and building projects independent.
import {characterWardrobe as townWardrobe} from '@shared/character-render'
function kiyosu(site,{tier,infill},{at,box,quad,tri,spar,roof,pine,grove,plant}){
  const far=site.distant,wood=0x996842,oak=0x684330,ink=0x322524,
    lime=0xeee2c6,slate=0x434650,ash=0x827565,grass=0x858342
  const timber=3,lap=8,reed=9,path=10,sod=11,cloth=12
  // A clipped corner leaves room for the bank, rather than a square plinth.
  function island(x,y,w,d,cut,z,h,flare,side,m,top,surface){
    function ring(t,Z){
      const a=w/2+t,b=d/2+t,c=cut+.48*t
      return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
        .map(([u,v])=>[x+u,y+v,Z])
    }
    const a=ring(flare,z),b=ring(0,z+h)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      quad(a[i],a[j],b[j],b[i],side,m)
      tri([x,y,z+h],b[i],b[j],top,surface)
    }
  }
  function shade(x,y,z,w,d,c=0x8a724e){
    quad([x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z],c,path)
  }
  // Board roof with weighted battens or straw with a deep, hipped skirt.
  function boards(w,d,z,h,c,straw){
    const a=w/2,b=d/2,u=a-(straw?Math.min(b*.76,a*.68):.34)
    const m=straw?reed:c===slate?2:lap
    for(const s of [-1,1]){
      quad([-a,s*b,z],[a,s*b,z],[u,0,z+h],[-u,0,z+h],c,m)
      tri([s*a,-b,z],[s*a,b,z],[s*u,0,z+h],straw?c:oak,straw?reed:timber)
      if(far)continue
      box(0,s*b,z-.51,w,.4,.58,ink,timber)
      if(!straw){
        for(const f of [.34,.76]){
          const len=w-.78*f
          box(0,s*b*(1-f),z+h*f,len,.39,.43,oak,timber)
          for(let j=-1;j<=1;j++)box(j*len*.36+.39*s,s*b*(1-f),z+h*f+.2,1.16,.82,.54,ash,1,.13)
        }
        for(const i of [-1,1])
          spar([i*a,s*b,z-.31],[i*u,0,z+h],.32,.34,oak)
      }
    }
    if(!far)box(0,0,z+h-.2,2*u+.64,straw?2:1.2,straw?1.33:.84,straw?0x79603b:ink,timber)
  }
  function bale(x,y,z){
    spar([x-1.45,y,z+1.1],[x+1.45,y,z+1.1],1.15,1.15,0xe5b766)
    for(const s of [-1,1])
      spar([x+s*.86-.12,y,z+1.1],[x+s*.86+.12,y,z+1.1],1.23,1.23,oak)
  }
  function cottage(x,y,z,turn,w,d,h,cap,shop=0){
    at(x,y,turn,()=>{
      const straw=cap===0,front=d/2
      box(0,0,z,w,d,h,shop?0x80543b:straw?0xc7a775:0xd7bd91,shop?timber:5)
      if(!far){
        box(0,0,z,w+.34,d+.33,h*.36,oak,timber)
        box(0,0,z+h-1.05,w+.45,d+.5,.95,ink,timber)
        for(const s of [-1,1]){
          for(const j of [-1,1])box(s*w*.49,j*front,z,.63,.68,h,oak,timber)
          box(s*w*.5,0,z+.9,.41,.68,h-.9,wood,timber)
          box(s*w*.5,d*.23,z+h*.45,.28,d*.25,h*.29,ink)
          box(0,s*front,z+w*.02,w*.43,.36,h*.73,ink)
        }
        box(0,front+.8,z,w+.7,2.1,.8,wood,timber)
        for(let j=-2;j<=2;j++)box(j*w*.19,front+.27,z,.46,.55,h-.49,wood,timber)
        if(shop){
          const lintel=z+h*.76
          box(0,front+.42,z+1.1,w*.86,.3,h*.57,0x251c1a)
          box(0,front+1,z+1,w*.72,1.8,1.14,wood,timber)
          for(let j=-2;j<=2;j++){
            box(j*w*.167,front+1,z+2.13,w*.132,1.44,.4+(j%2)*.12,j%2?0xc68d51:lime,cloth)
            box(j*w*.19,front+3.16,lintel-2.76,w*.18,.17,2.71,shop,cloth)
            box(j*w*.19,front+3.27,lintel-2.42,w*.18,.11,.18,lime)
          }
          for(const s of [-1,1])box(s*w*.47,front+2.86,z,.43,.45,h*.77,oak,timber)
          quad([-w*.54,front,z+h-.42],[w*.54,front,z+h-.42],[w*.54,front+3.38,lintel],[-w*.54,front+3.38,lintel],cap||wood,lap)
          box(0,front+3.24,lintel-.41,w*1.08,.37,.46,ink,timber)
          box(w*.39,front+3.35,lintel-3.8,1.06,.36,3.61,0xd09c55,timber)
          for(const j of [1,2,3])box(w*.39,front+3.57,lintel-.99*j,.5,.1,.31,ink)
        }
      }
      if(cap===slate&&!far)roof(0,0,z+h,w+2.8,d+2.7,d*.44,slate,.2)
      else boards(w+2.5,d+2.45,z+h,d*(straw?.71:.42),cap||0xc39557,straw)
    })
  }
  function hedge(x,y,z,turn,w){
    if(far)return
    at(x,y,turn,()=>{
      for(const h of [.7,2.45])box(0,0,z+h,w,.39,.51,wood,timber)
      const count=Math.ceil(w/2.35)
      for(let j=0;j<=count;j++)box(w*(j/count-.5),0,z,.57,.65,3.35+(j%3)*.29,oak,timber)
    })
  }
  function stall(x,y,z,turn,awning){
    at(x,y,turn,()=>{
      for(const s of [-1,1]){
        box(4*s,0,z,.39,.44,5.1,oak,timber)
        box(4*s,-2.64,z,.39,.44,5.73,oak,timber)
      }
      box(0,0,z,8,2,1.49,wood,timber)
      for(let j=-2;j<=2;j++){
        const a=1.95*j-.92,b=a+1.86
        box(1.49*j,.25,z+1.5,1.32,1.64,.59,j%2?0xc57031:0xe6ca93,cloth)
        quad([a,-3.11,z+5.86],[b,-3.11,z+5.86],[b,.82,z+4.88],[a,.82,z+4.88],awning,cloth)
        box((a+b)*.5,.83,z+3.83,1.85,.16,1.07,awning,cloth)
      }
    })
  }
  // Small silhouettes for the scale of the shops and sentry posts.
  const dress=townWardrobe({body:{walker:[cloth]},head:{helmet:[ink],hat:[0xd1a364]},melee:{yari:[wood]}},
    {rig:'miniature',sockets:{}})
  const sentry=dress({body:'walker',head:'helmet',melee:'yari'}),resident=dress({body:'walker',head:'hat'})
  function figure(x,y,z,dye,guard=false){
    if(far)return
    const {body,head,melee}=(guard?sentry:resident).bySlot
    for(const s of [-1,1])box(x+.41*s,y,z,.57,.62,1.71,ink)
    box(x,y,z+1.39,1.23,1.12,1.33,dye,body[0],.25)
    box(x,y,z+2.74,1.72,1.08,1.37,dye,body[0])
    box(x,y,z+2.53,1.65,1.18,.29,oak,timber)
    box(x,y,z+4.11,.85,.95,.97,0xae7245)
    spar([x,y,z+4.95],[x,y,z+5.72],1.39,.26,head[0])
    if(melee)box(x+1.12,y+.2,z,.21,.21,8.25,melee[0],timber)
  }
  // Clusters use the existing cutout and cast the same shadow as the trunk.
  function landmark(x,y,z,willow){
    if(far)return
    const branch=(a,b,r,s)=>spar([x+a[0],y+a[1],z+a[2]],[x+b[0],y+b[1],z+b[2]],r,s,0x523931)
    const root=willow?[1,.4,7]:[-3,-1,10],fork=willow?[-.7,0,12]:[1,1,17]
    branch([0,0,0],root,1.43,1);branch(root,fork,1,.81)
    const arms=willow?[[4,1,12],[-4,0,11],[0,-3,13],[-1,3,12],[1,0,16]]:
      [[-10,1,12],[6,1,15],[-3,-6,17],[7,-1,22],[-5,2,21],[-1,-1,27]]
    for(const [i,[u,v,h]] of arms.entries()){
      branch(i<2?root:fork,[u,v,h],.7,.3)
      for(let j=-1;j<=1;j++){
        const a=x+u+j*(willow?1.35:3),b=y+v+Math.sin(j+i)*1.7
        plant(a,b,z+h-1,willow?6:7+(i%2),4,willow?[.51,.59,.18]:[.25,.38,.17])
        if(willow&&i<4){
          const low=z+h-5-(i+j)%3
          plant(a,b,low,6.3,4,[.41,.52,.124])
          for(let l=-1;l<=1;l++)
            tri([a+l-.58,b,z+h],[a+l+.6,b+.4,z+h+1],[a+l-.35,b+.67,low-1.9],0x899b39,sod)
        }
      }
    }
  }
  function manor(){
    const a=40+4*(tier-2),b=32+3*(tier-2),z=7
    island(0,0,2*a+31,2*b+32,13,-5,6.12,3,grass,sod,0x436251,4)
    island(0,0,2*a,2*b,6,1.01,z-1.01,6,0x858352,sod,0xb79b74,path)
    function wall(x,y,turn,width){
      at(x,y,turn,()=>{
        box(0,0,z,width,2.1,5.8,lime,5)
        box(0,0,z+5.8,width+.9,3.8,.81,slate,2)
        if(far)return
        box(0,0,z+6.59,width,1.4,.71,ash,2,.68)
        box(0,0,z,width,2.38,1.13,0x827864,1,.45)
        const n=Math.ceil(width/7.2)
        for(let j=0;j<=n;j++)box(width*(j/n-.5),0,z,.62,2.37,5.94,oak,timber)
      })
    }
    wall(0,-b+1,2,a*2-13)
    for(const s of [-1,1]){
      wall(s*(a-1),0,-s,2*b-13)
      wall(s*a*.5,b-1,0,a-13)
      for(const v of [-1,1])wall(s*(a-3.77),v*(b-3.77),-s*v*.5,8.2)
    }
    // Elevated timber hall, a deep veranda and a projecting entrance gable.
    at(-5,-b+17,0,()=>{
      box(0,0,z,41,20,2.3,ash,1,.83)
      box(0,0,z+2.3,40,20.6,.83,wood,timber)
      box(0,-1,z+3,36,15,10.6,lime,5)
      if(far){boards(45,24,z+13,10,slate,false);return}
      box(0,0,z+11.4,41,21.3,1.66,ink,timber)
      for(let j=-4;j<=4;j++){
        box(j*4.25,6.62,z+3,3.93,.3,7.6,Math.abs(j)<=1?ink:0xbb925d,timber)
        box(j*4.25,9.56,z+3,.78,.79,9.27,oak,timber)
        box(j*4.25,-8.47,z+3,.75,.73,9.42,oak,timber)
        for(let l=-1;l<=1;l++)box(j*4.25+l*1.31,6.85,z+4,.25,.3,6,oak,timber)
        box(j*4.25,10.2,z+10.9,1.44,2.66,.73,wood,timber)
      }
      for(const s of [-1,1])for(let j=-2;j<=2;j++)
        box(s*18,j*3.7-.93,z+3,.65,.72,8.61,oak,timber)
      for(let j=0;j<5;j++)box(0,10.81+j*1.05,z,11,1.09,3.1-j*.6,ash,1)
      roof(0,0,z+13,46,24,10.4,0x40404a,.37)
      // Raised ridge and white end panels beneath the upper roof.
      box(0,0,z+18.9,28,7.6,4.7,lime,5)
      for(const s of [-1,1]){
        box(0,s*3.91,z+22.42,29,.6,.81,ink,timber)
        for(let i=-4;i<=4;i++)
          box(i*3.33,s*3.84,z+18.8,.44,.52,4.42,oak,timber)
      }
      roof(0,0,z+23.6,32,12,5.6,0x4d4c50,.14)
      for(const s of [-1,1]){
        box(s*6.22,13.4,z,.8,.87,11.95,oak,timber)
        box(s*6.22,13.4,z,1.37,1.4,1.42,ash,1)
        const p=[0,15.7,z+17.6],q=[s*8.12,15.7,z+11.8]
        quad(p,q,[q[0],4,q[2]+.4],[0,4,p[2]+.78],slate,2)
        tri(p,q,[0,15.7,z+11.8],lime,5)
        spar(p,q,.43,.43,oak)
      }
      box(0,15.5,z+11,16.18,1,.93,wood,timber)
      box(0,15.8,z+12,2.41,.49,2.1,oak,timber)
    })
    cottage(a-11,-9,z,1,25,11,8.7,slate)
    cottage(-a+10,5,z,-1,17,10,7,0x765f4a)
    if(!far){
      shade(1,14,z+.08,11,34,0xc8ad81)
      for(let j=0;j<7;j++){
        const x=1.3*Math.cos(j*3.4)
        shade(x,3+j*3.85,z+.15,6.8-j%3,3.4,0xb19970)
      }
      landmark(-22,b-9,z,false)
      figure(-8,12,z,0x475774);figure(10,4,z,0x78392a)
      pine(a-9,9,z,21);pine(a-14,6,z,14);grove(-a+6,-18,z,16)
      grove(17,-b+6,z,13,true);grove(-26,17,z,8)
      for(let j=0;j<8;j++)grove(12+2*j,15+Math.sin(j*4)*2,z,4+j%3)
      for(const s of [-1,1]){
        for(let j=0;j<10;j++){
          const y=(j/9-.5)*(2*b+10)
          grove(s*(a+15.5+Math.sin(j*7)),y,.35,3.2+(j*7+s+5)%5)
          if(j%4===1)pine(s*(a+15),y,0,12+j)
        }
        for(const v of [-1,1])for(let j=0;j<6;j++)
          grove(s*(a+8-j*5),v*(b+15+Math.cos(j)),.7,2.9+(j*7+s+5)%4)
        // Bank toe, sedge and exposed stones follow the foot of the slope.
        for(let j=0;j<13;j++){
          const x=s*(8.3+j*(a-14)/12),y=b+5.25+Math.sin(j*5)*.6
          box(x,y,.78,2.8,1.22,1.26+(j%3)*.32,ash,1,.41)
          grove(x,y-.24,1.85,1.8+(j%4)*.9)
          if(j%3===0)grove(x,y-3.36,4.66,2.76)
        }
      }
    }
    // Recessed gate in timber, with a sloping plank span and stone footings.
    for(const s of [-1,1]){
      box(s*6.28,b-1,z,2.6,5,10,oak,timber)
      if(far)continue
      box(s*6.28,b-1,z,3,5.36,1.7,ash,1)
      box(s*4.26,b-1,z,1.8,4,9.53,ink,timber)
      box(s*6.28,b+1.63,z+2,.61,.57,8.4,wood,timber)
      figure(s*3.44,b+1,z+.24,0x3c4044,true)
      const u=s*5.34
      spar([u,b,z+3],[u,b+19,4.05],.37,.36,wood)
      spar([u,b,z+1.54],[u,b+19,2.5],.26,.29,oak)
      for(let j=0;j<6;j++)box(u,b+j*3.8,.58,.74,.74,10.2-j*1.19,oak,timber)
      // Ochre nobori with a simple dark rosette, no borrowed crest artwork.
      const x=s*12.25,y=b+2
      box(x,y,z,.44,.48,23,oak,timber)
      box(x+s*2.35,y,z+22.37,5.7,.45,.49,wood,timber)
      box(x+s*2.43,y,z+6.5,4.4,.25,15.82,site.dye,cloth)
      for(let i=0;i<5;i++){
        const r=i*2*Math.PI/5
        box(x+s*2.43+Math.sin(r)*1.04,y,z+16.21+Math.cos(r)*1.15,1.13,.34,1.13,ink)
      }
    }
    box(0,b-1,z+8.8,17,5,2.27,oak,timber)
    if(far){
      box(0,b-1,z+11,17,4,4,slate,2,3)
      box(0,b+9,1,11,19,3,wood,timber)
    }else{
      roof(0,b-1,z+11,22,12.4,5.6,0x464754,.15)
      for(let j=0;j<17;j++){
        const y=b-1+j*1.2,h=z+.47-j*.38
        box(0,y,h-1.14,10.95,1.18,1.18,j%3?0xa27752:0x95654a,timber)
      }
      for(let j=0;j<infill;j++){
        box(a-4,20-j*2.9,z,3.4,2.86,4.2,oak,timber)
        box(a-4,20-j*2.9,z+4.2,3.88,2.9,.7,slate,2)
      }
    }
    // Outlying guard yards. Keep the road clear all the way to the landing.
    for(const s of [-1,1]){
      const y=b+29+(s>0?1:4)
      island(s*26,y,36,21,3,-7,8.4,1.4,0x746044,sod,0xa18960,path)
      cottage(s*18,y,1.42,s,15,10,s>0?8:7,slate)
      cottage(s*35,y-1,1.42,.035*s,13,10,6,s<0?0:0x745a41)
      hedge(s*34,y+9,1.44,0,17)
      if(!far){
        pine(s*46,y-4,-1,s>0?16:19)
        grove(s*26,y+6,1.43,7)
        box(s*9.6,b+21,.6,.7,.68,7,oak,timber)
        box(s*9.6,b+21,7.4,1.87,1.87,2.57,0xe9b866)
        box(s*9.6,b+21,9.9,2.63,2.63,.56,slate,2)
      }
    }
    if(tier>2)cottage(-a+9,b-9,z,0,12,9,9,slate)
    if(tier>3)cottage(a-9,b-9,z,0,12,9,10,slate)
    return [0,b,z]
  }
  function market(){
    const w=[0,38,49,54,61][tier],b=tier>2?49:39
    island(0,0,w*2,b*2,7,-6,7.16,2,0x876f4f,sod,0xad926d,path)
    const z=1.18
    if(!far){
      // The corner at the well opens onto the western loading lane.
      shade(-2,-18,z,13,40,0xc2a678)
      shade(1,19,z+.02,13,40,0xc2a678)
      shade(19,3,z+.04,37,10,0xb89e75)
      for(const s of [-1,1]){
        box(s*7-2,-19,z+.05,.84,32,.06,ink)
        box(s*7+1,22,z+.05,.84,30,.06,ink)
        for(let j=0;j<2;j++){
          box(s*7-2,-29+j*14,z+.16,2.53,3,.23,wood,timber)
          box(s*7+1,13+j*16,z+.16,2.53,3,.23,wood,timber)
        }
      }
      landmark(12,-1,z,true)
      for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const x=s*(13+i*3.83)
          grove(x,-b+.85+Math.sin(i*5),z,2.2+(i*5%4))
          grove(x,b-.95+Math.cos(i*7),z,2.4+(i*7%4))
        }
      }
      at(3.2,5,0,()=>{
        spar([0,0,z],[0,0,z+2.16],2.51,2.34,ash)
        spar([0,0,z+2.17],[0,0,z+2.22],1.72,1.72,ink)
        for(const s of [-1,1])box(s*2.33,0,z,.48,.51,5.42,wood,timber)
        box(0,0,z+4.8,5.1,.6,.6,oak,timber)
        boards(7,5.4,z+5.3,1.92,0x9b7750,false)
      })
      for(let j=0;j<infill;j++){
        const x=25+j%3*3.15,y=1+Math.floor(j/3)*2.61
        bale(x,y,z+.08)
      }
      for(let i=0;i<3;i++)bale(-9.4,21+i*2.5,z+.11)
      stall(10,17,z,1,0x9d442c)
      stall(-8,-11,z,-1,0x314f78)
      stall(29,7,z,2,0x89613d)
      for(const [x,y,c] of [[-5,13,0x863d28],[3,16,0x3b5166],[6,20,0x906142],
        [-3,-11,0x334962],[2,-18,0x946235],[6,-16,0x974836],[19,4,0x535570],
        [-4,28,0x596f69],[1,32,0x644740]])figure(x,y,z,c)
    }
    // Stagger frontages, leave a gap opposite the well and a narrow rear court.
    cottage(-20,-27,z, -.94,15,11,7.3,0x8b6749)
    cottage(-18,-7,z,  -1,19,12,9.4,0x57493d,0x345482)
    cottage(-15,11,z,  -1,12,9,7,0x9b7754,0xae6737)
    cottage(-16,28,z,  -1,17,10,8.2,slate)
    cottage(16,-26,z,  1.03,18,12,8.4,slate,0x834432)
    cottage(16,-10,z,   1,9,9,6,0x795741)
    cottage(20,15,z,    1,13,11,8.6,0x735d4b,0x536759)
    cottage(18,30,z,    1,12,11,6.3,0)
    if(tier===1){
      cottage(31,-14,z,.03,10,10,6.6,0)
      cottage(-31,20,z,.04,11,10,6,0)
    }else{
      for(const s of [-1,1])for(let j=0;j<3;j++)
        cottage(s*(37+j%2*2),j*23-23,z,s,16,10,6+j, j===1?slate:0)
    }
    if(tier>=3)cottage(-16,-42,z,0,22,9,7,0x755241)
    if(tier>=4)cottage(39,40,z,2,25,10,9,slate)
    if(!far){
      for(const s of [-1,1]){
        for(const v of [-1,1]){
          const x=s*(w-2),y=v*(b-5)
          hedge(x-s*8,y,z,0,14)
          grove(x-s*3,y-v*4,z,10,s===1&&v===-1)
          pine(x-s*9,y-v*1.3,z,15+(s+v)*2)
          hedge(x,-v*18,z,1,22)
          for(let i=0;i<4;i++)grove(x-s*2,-v*(12+i*3.7),z,3.5+(i*7)%4)
        }
        const x=s*8+1
        box(x,37,z,.54,.55,10.2,oak,timber)
        box(x,37,9.7,1.96,1.89,2.7,0xe08a38,cloth)
        box(x,37,12.4,2.18,2.18,.54,ink)
      }
      for(let j=0;j<5;j++){
        box(-31+j*1.9,-5,z,1.45,13,.3,0x79603e,sod)
        for(let k=0;k<4;k++)grove(-31+j*1.9,-10+k*3,z+.25,1.81+k*.09)
      }
      hedge(-31,-14,z,0,12)
      grove(-31,6,z,11);grove(31,23,z,11)
    }
    return [17,3,z]
  }
  return site.id===81?manor():market()
}
if(typeof module!=='undefined')module.exports=kiyosu

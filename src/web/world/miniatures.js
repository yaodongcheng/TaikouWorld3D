// Hand-laid sand table pieces. Local +Y faces the gate, 100 units per map cell.
// Geometry is built once for a given project stage, never during a camera orbit.
function miniature(site,plan,garden=[]){
  const out=[], {tier:t,infill}=plan.current
  const plaster=0xede5d5, beam=0x52352a, dark=0x231f21, tile=0x30343d, ridge=0x626568
  const stone=0x807869, earth=0x998063, gold=0xce9c50, wood=0x855938
  const banner=site.dye
  const env=typeof module==='undefined'?environment:require('@astra/engine/environment')
  const fittings=env.createEnvironmentMesh(),M=env.surfaces
  // Fittings share the model's local frame, pick buffer and shadow pass.
  function spar(a,b,r,s,color,m=M.timber){
    const [u,v,c,d]=frame
    const point=([x,y,z])=>[u+c*x-d*y,v+d*x+c*y,z]
    fittings.rod(point(a),point(b),r,s,[(color>>16)/255,((color>>8)&255)/255,(color&255)/255],m,5)
  }
  function finishFittings(){
    const {vertices:v,indices}=fittings.finish()
    for(const index of indices){
      const i=index*10,kind=v[i+8]===M.tile?2:v[i+8]===M.timber?3:0
      out.push(v[i],v[i+1],v[i+2],v[i+3],v[i+4],v[i+5],kind,v[i],v[i+1])
    }
  }
  let frame=[0,0,1,0]
  function at(x,y,turn,fn){
    const old=frame
    frame=[x,y,Math.cos(turn*Math.PI/2),Math.sin(turn*Math.PI/2)]
    fn()
    frame=old
  }
  function tri(a,b,c,color,mat=0){
    const [u,v,i,j]=frame
    if(!mat){
      if(color===stone)mat=1
      else if(color===tile||color===ridge)mat=2
      else if(color===earth||color===0xac926e||color===0xdabf90)mat=7
      else if(color===beam||color===wood||color===0xbf8852)mat=3
      else if(color===plaster||color===0xdaaf77||color===0xe8cf9e)mat=5
    }
    for(const [x,y,z] of [a,b,c])out.push(u+x*i-y*j,v+x*j+y*i,z,
      (color>>16)/255,((color>>8)&255)/255,(color&255)/255,mat,x,y)
  }
  function quad(a,b,c,d,color,m){
    tri(a,b,c,color,m);tri(c,d,a,color,m)
  }
  function rect(x,y,z,w,d){
    return [[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]]
  }
  function box(x,y,z,w,d,h,color,m=0,flare=0){
    const a=rect(x,y,z,w+2*flare,d+2*flare), b=rect(x,y,z+h,w,d)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(a[i],a[j],b[j],b[i],color,m)
    }
    quad(...b,color,m);quad(...a,color,m)
  }
  // Concave hipped roof in courses. The corner kick, bargeboards and
  // tiled ridge are geometry and keep their silhouettes in side views.
  function roof(x,y,z,w,d,h,c=tile,hip=.54){
    const point=(u,v,k)=>{
      const bend=k*k*.48+k*.52
      const l=w/2-k*Math.min(w*.38,d*hip)
      return [x+u*l,y+v*d*(1-k)/2,z+bend*h+h*.18*u**4*(1-k)]
    }
    for(const s of [-1,1]){
      for(let i=0;i<8;i++)for(let j=0;j<3;j++){
        const a=i/4-1,b=a+.25,f=j/3,g=(j+1)/3
        const p=point(a,s,f),q=point(b,s,f)
        quad(p,q,point(b,s,g),point(a,s,g),c,2)
        if(j===0)quad(p,q,[q[0],q[1],q[2]-.95],[p[0],p[1],p[2]-.95],dark)
      }
      const top=point(s,0,1)
      for(const side of [-1,1]){
        const end=point(s,side,0)
        for(let j=0;j<3;j++){
          const a=point(s,side,j/3),b=point(s,side,(j+1)/3)
          tri(a,b,[x+s*w/2,y,z],hip?c:wood,hip?2:0)
          quad(a,b,[b[0]+s*.42,b[1],b[2]+.44],[a[0]+s*.42,a[1],a[2]+.44],ridge)
        }
        tri(end,[x+s*w/2,y,z],[x+s*w/2,y+side*d/2,z-1],dark)
        tri([x+s*w/2,y,z],[x+s*w/2,y+side*d/2,z-1],[x+s*w/2,y,z-1],dark)
      }
      box(top[0],y,z+h-.4,.84,1.15,1.7,ridge)
    }
    box(x,y,z+h-.4,point(1,0,1)[0]*2-x*2,1.12,1.1,ridge)
  }
  function flag(x,y,z,h=22){
    box(x,y,z,.55,.55,h,beam)
    box(x+2.3,y,z+h-1,6,.55,.45,gold)
    box(x+2.55,y,z+h-12,4.3,.28,10.8,banner)
    for(const v of [-1,1]){
      for(const s of [-1,1]){
        box(x+2.55+s*.74,y+v*.16,z+h-5.5,1.12,.15,1.12,plaster)
        box(x+2.55,y+v*.16,z+h-5.5+s*1.19,1.12,.15,1.12,plaster)
      }
    }
  }
  // Store plants in the same local coordinates as the buildings. The forest
  // pass draws them on the actual courtyard, bridge or retaining wall.
  function plant(x,y,z,h,k,rgb){
    const [u,v,c,d]=frame
    garden.push({x:u+c*x-d*y,y:v+d*x+c*y,z,h,k,rgb})
  }
  function pine(x,y,z,h){
    plant(x,y,z,h,0,[.208,.288,.177])
  }
  function grove(x,y,z,h,blossom=false){
    plant(x,y,z,h,h<7?4:1,blossom?[.752,.511,.435]:[.329,.355,.154])
  }
  function turret(x,y,z,w,d,n){
    box(x,y,z,w+1,d+1,5,stone,1,2)
    z+=5
    for(let k=0;k<n;k++){
      const l=w-3.6*k,b=d-3*k, height=k===0?9:7.6
      box(x,y,z,l,b,height,plaster)
      for(const s of [-1,1]){
        for(let j=-1;j<=1;j++){
          box(x+j*l*.28,y+s*b/2,z+2,l*.14,.42,height*.46,dark)
          box(x+j*l*.28,y+s*b/2,z+2,.42,.57,height*.46,wood)
          box(x+s*l/2,y+j*b*.28,z+2,.42,b*.13,height*.46,dark)
        }
        for(const side of [-1,1])box(x+s*l/2,y+side*b/2,z,.68,.68,height,beam)
      }
      box(x,y,z,l+.9,b+.9,1.2,beam)
      if(k===n-1&&n>1){
        box(x,y,z,l+3.5,b+3.5,.8,beam)
        for(const s of [-1,1]){
          box(x,y+s*(b/2+1.5),z+2.4,l+3.5,.45,.45,0x9f3923)
          box(x+s*(l/2+1.5),y,z+2.4,.45,b+3.5,.45,0x9f3923)
          for(let j=-3;j<=3;j++){
            box(x+(l+3)*j/6,y+s*(b/2+1.5),z,.36,.36,2.6,beam)
            box(x+s*(l/2+1.5),y+(b+3)*j/6,z,.36,.36,2.6,beam)
          }
        }
      }
      z+=height
      box(x,y,z-1.4,l+2,b+2,1.1,dark)
      if(l>14){
        // Projecting bracket ends form a band of alternating light and shade.
        for(const s of [-1,1])for(let i=-3;i<=3;i++){
          box(x+i*l/6,y+s*(b*.5+1),z-1.62,.68,2.25,.73,wood)
          box(x+s*(l*.5+1),y+i*b/6,z-1.62,2.25,.68,.73,wood)
        }
      }
      const last=k===n-1,h=last?b*.42:b*.27
      roof(x,y,z,l+6,b+6,h,tile,last?.29:.55)
      if(l>18){
        // White gable facing the approach.
        for(const s of [-1,1]){
          const a=[x-5.4,y+s*(b/2+2.7),z],f=[x+5.4,a[1],z],p=[x,a[1],z+5]
          tri(a,f,p,plaster)
          for(const e of [a,f]){
            quad(p,e,[e[0],y,z],[x,y,p[2]],tile,2)
            quad(e,p,[x,a[1]+s*.16,z+4.3],[e[0],a[1]+s*.16,z-.61],beam)
          }
          box(x,a[1],z+.6,2,.4,1.7,dark)
        }
      }
      if(last&&n>1)for(const s of [-1,1]){
        const end=x+s*((l+6)/2-(b+6)*.29)
        box(end,y,z+h+.4,.94,1.2,1.8,gold)
        for(const side of [-1,1])tri([end-s*.7,y+side*.52,z+h+1],
          [end+s*.72,y+side*.52,z+h+1],[end+s*1.83,y,z+h+3.95],gold)
      }
      z+=h*.58
    }
  }
  function fence(x,y,z,w,side=false){
    const n=Math.ceil(w/2)
    for(let i=0;i<=n;i++){
      const d=w*(i/n-.5)
      box(x+(side?0:d),y+(side?d:0),z,1.15,1.15,6+i%2,wood)
    }
    for(const v of [1,4])box(x,y,z+v,side?1.5:w,side?w:1.5,.8,beam)
  }
  function house(x,y,z,w,d,h,i,shop=false){
    box(x,y,z,w+1,d+1,1,stone)
    box(x,y,z+1,w,d,h, i%2?0xdaaf77:0xe8cf9e)
    box(x,y,z+1,w+.3,d+.3,h*.37,beam)
    for(let j=-2;j<=2;j++){
      box(x+j*w/4,y+d/2,z+1,.65,.75,h,beam)
      if(j%2)box(x+j*w/4,y+d/2,z+h*.44,3,.5,h*.37,dark)
    }
    box(x,y+d/2,z+1,3,.6,h*.8,dark)
    const clay=[tile,0x604c3b,0x846a48,0x434248,0x544745,0x373f44]
    const idx=(i+site.id)%clay.length
    roof(x,y,z+h+1,w+3,d+3,d*(idx===2?.58:.39),clay[idx],idx%3===2?.32:0)
    const front=y+d/2
    box(x,front+.62,z+.63,w+1,1.65,.58,wood)
    box(x,front+.32,z+h*.84,w+.9,.51,.44,beam)
    // Recessed shutters, narrow upper light and a secondary lean-to eave.
    if(h>7.6){
      box(x,front+.32,z+h*.78,w*.79,.32,h*.19,dark)
      for(let j=-3;j<=3;j++)box(x+j*w*.113,front+.53,z+h*.77,.24,.26,h*.21,wood)
      const l=x-w*.55,r=x+w*.55,a=z+h*.78
      quad([l,front,a],[r,front,a],[r,front+2.37,a-.86],[l,front+2.37,a-.86],tile,2)
      box(x,front+2.3,a-1.13,w*1.11,.39,.43,beam)
    }
    for(const side of [-1,1]){
      box(x+side*w*.49,y,z+h,w*.036,d+1.8,.63,beam)
      box(x+side*w*.5,y,z+1,.57,.73,h,beam)
      box(x+side*w*.51,y-d*.23,z+h*.49,.39,d*.23,h*.31,dark)
    }
    if(shop){
      const cloth=[0x9a422f,0x36556a,0xb78645,0x487564][i%4]
      const lintel=z+Math.min(5.65,h-.35)
      box(x,front+1.7,lintel,w,3.7,.41,wood)
      for(let j=-2;j<=2;j++)box(x+j*w*.17,front+3.33,lintel-2.05,w*.157,.19,2.14,cloth)
      for(const s of [-1,1]){
        const X=x+s*w*.46
        spar([X,front+3,z],[X,front+3,lintel],.35,.27,beam)
        spar([X,front+3,lintel-1.68],[X,front+1.35,lintel],.18,.18,wood)
      }
      const u=x+w*.31
      spar([u,front+2.7,z],[u,front+2.7,z+1.96],1.04,1.21,wood)
      spar([u,front+2.7,z+1.96],[u,front+2.7,z+2.22],1.23,1.21,dark,M.metal)
      spar([x-w*.33,front+3.51,lintel-2.3],[x-w*.33,front+3.51,lintel-.26],.68,.57,0xd46938,M.woven)
    }
  }
  // Small service yards open toward the gate road. The offset and depth
  // differ by bank so the main bridge remains visible between the eaves.
  function approach(b,hill){
    const start=b+(hill?6:18)
    const end=Math.min(82,start+29)
    for(const s of [-1,1]){
      const seed=site.id*7+(s>0?3:0),deck=hill?2.9:1.53
      const bays=2+seed%2,split=end-start>=26
      const shopY=start+7+(seed%3)*.48
      for(let j=0;j<bays;j++){
        const i=seed+5*j,x=s*(17+j*16)
        const cy=Math.min(75.5,shopY+(j===1?1:0))
        box(x,cy,-7,15.5,14,7+deck,stone,1,1.2)
        box(x,cy,deck-.1,15.6,14,.32,earth)
        at(x,cy,j===0?s:0,()=>house(0,0,deck+.22,10.5+i%3,7+i%2,6.45+i%5*.89,i,j===0))
        if(split&&(j===0||j===1&&seed%2===1)){
          const u=x-s*(j===0?1.3:0),v=end-6.3
          box(u,v,-8,14,12,9.14,stone,1,1.4)
          at(u,v,j===0?s:2,()=>house(0,0,1.14,9.1,7+(seed%2),5.48+j*2,i+1,j===0))
        }
      }
      const x=s*(14+bays*16)
      pine(x,shopY,-.6,13+seed%9)
      if(split){
        grove(x-s*5,end-7,-1,11+seed%4)
        fence(s*(bays*16+3),end-2,-1,14)
      }
      const y=start+1
      box(s*8,y,-1,1,1,8,beam)
      box(s*8,y,7,2.1,2.1,2.7,0xcd9b56)
      box(s*8,y,9.7,3,3,.6,tile)
    }
  }
  function castle(){
    const hill=site.style==='hillCastle'&&t>=2, small=site.id===82, strong=site.id===78
    const a=[0,33,46,55,63][t],b=[0,26,35,43,50][t], floor=hill?13:small?6:9
    if(!hill&&t>=2){
      box(0,0,-4,2*a+34,2*b+34,4.6,0x565534,0,3)
      box(0,0,.6,2*a+29,2*b+29,.6,0x304a3e,4)
      for(const s of [-1,1]){
        box(s*(a+15),0,.5,1.8,2*b+32,1.5,stone,1)
        box(0,s*(b+15),.5,2*a+28,1.8,1.5,stone,1)
        for(let j=0;j<6;j++){
          const x=s*(a+15.4),y=(b+7)*(j*.36-.94)
          const h=4.5+((j*7+site.id+s)%9)
          if(j===1||j===4)pine(x,y,-.5,h+4)
          else grove(x,y,-.5,h)
        }
        // Uneven groups of garden trees and low shrubs along the outer bank.
        for(let i=0;i<9;i++){
          const x=s*(a+13-i*3.2)
          grove(x,-b-15+Math.cos(i*5),.7,3+((i*7+s+1)%6))
          if(i!==4)grove(x,b+15+Math.sin(4*i),.7,2.4+(i*5%7)*.67)
        }
      }
    }
    box(0,0,-4,a*2,b*2,floor+4,stone,1,5)
    box(0,0,floor-.2,a*2,b*2,.42,earth)
    const wall=(x,y,len,side=false)=>{
      const h=small?4:5.8
      if(t===1){fence(x,y,floor,len,side);return}
      const w=side?2.5:len,d=side?len:2.5
      box(x,y,floor,w,d,h,plaster)
      box(x,y,floor+h,w+1.2,d+1.2,.8,tile)
      box(x,y,floor+h+.78,side?1.1:len,side?len:1.1,.82,ridge,2,.92)
      box(x,y,floor+.1,w+.3,d+.3,.83,beam)
      const count=Math.floor(len/5)
      for(let i=0;i<count;i++){
        const r=len*((i+.5)/count-.5)
        box(x+(side?0:r),y+(side?r:0),floor+h*.47,side?2.8:1,side?1:2.8,1.23,dark)
      }
    }
    wall(0,-b+1,2*a)
    for(const s of [-1,1]){
      wall(s*(a-1),0,2*b,true)
      wall(s*(a+6)/2,b-1,a-6)
      box(s*7,b-2,floor,3,6,9,beam)
      if(t>=2)turret(s*(a-6),b-6,floor,11,10,1)
      if(t>=3)turret(s*(a-6),-b+6,floor,12,11,1)
      flag(s*11,b-3,floor,19)
    }
    for(const s of [-1,1]){
      box(s*5.85,b,floor,1.3,3.5,8.3,beam)
      box(s*5.85,b,floor,1.63,3.74,1.7,stone)
    }
    box(0,b,floor+7.5,14.5,3.7,1.1,beam)
    box(0,b-2,floor+8,17,7,4.2,plaster)
    for(let i=-2;i<=2;i++)box(i*2.56,b+1.55,floor+9.23,1.37,.3,1.92,dark)
    roof(0,b-2,floor+12,23,12,4)
    const depth=hill?23:19
    for(const s of [-1,1]){
      const a=[s*4.8,b,floor+3],c=[s*4.8,b+depth,3]
      spar(a,c,.39,.39,0x913723)
      spar([s*4.3,b,floor-1.1],[s*4.3,b+depth,-1],.71,.71,beam)
    }
    for(let j=0;j<16;j++){
      const y=b+depth*j/16,z=floor*(1-j/16)+.45
      box(0,y,z-1.4,10,depth/16+.1,1.45,j%2?wood:0xbf8852)
      for(const s of [-1,1]){
        if(j%3===0)box(s*4.8,y,-2,.84,.84,z+5,beam)
      }
    }
    const mainX=strong?9:hill?0:-8
    if(hill){
      box(0,-12,floor,2*a-19,41,10,stone,1,3)
      for(let i=0;i<10;i++)box(0,9+i,floor,9,1.14,10-i,stone)
    }
    const level=floor+(hill?10:0)
    if(t>=2)approach(b,hill)
    if(site.type===1){
      house(-7,-11,level,36,19,12,0)
      roof(-7,-11,level+18,32,19,9)
    }else if(site.type===2){
      house(-7,-11,level,32,17,9,1)
    }else turret(mainX,-10,level,strong?27:24,strong?21:19,small?1:t+1)
    flag(mainX-15,-14,level,32)
    if(t>=2){
      const side=strong?-1:1
      turret(side*25,-14,level,15,13,small?1:2)
      house(side*20,hill?18:14,floor,18,10,6,0)
      for(let j=0;j<3;j++)pine(-side*(a-(hill?15:8)-j%2*5),-18+j*10,level,14+j*2)
      grove(-side*(a-15),hill?16:12,floor,13,true)
      grove(side*(a-7),hill?12:2,floor,10)
      if(!hill){
        box(0,b/2,floor+.22,8,b,.12,0xdabf90)
        box(mainX,3,floor+.22,9,6,.2,0xb09873)
        for(let i=0;i<5;i++)box(mainX,1+i,floor+.27,7,1,5-i,stone)
      }
    }
    if(t>=3){
      for(const s of [-1,1]){
        box(s*(a-7)/2,b-15,floor,a-19,2,5,plaster)
        box(s*(a-7)/2,b-15,floor+5,a-18,3,1,tile)
        box(s*6,b-15,floor,1.6,2.5,7,beam)
      }
      roof(0,b-15,floor+7,16,7,3)
      if(t===4)turret(-32,19,floor,17,15,2)
    }
    // The same tier can grow by seven steps. Add tiled guard bays and a
    // matching row of pennants, keeping the doorway and stairs clear.
    for(let i=0;i<infill;i++){
      const side=strong?1:-1
      const x=side*(a-15-i*3.3)
      box(x,b-9,floor+.22,3.2,4,5,wood)
      box(x,b-9,floor+5.22,3.3,5,1,tile)
      box(-side*(a-2),b-14-i*5,floor,.52,.52,15,beam)
      box(-side*(a-2),b-14-i*5,floor+9,.43,3,5.9,banner)
    }
    return [0,b+2,floor]
  }
  function market(){
    const a=[0,30,48,55,63][t], b=t>=3?49:36
    box(0,0,-4,2*a,2*b,5,earth,0,3)
    box(0,0,1,13,b*2,.23,0xac926e)
    for(const s of [-1,1]){
      at(s*17,0,s,()=>{
        let cursor=-34
        for(let j=0;j<4;j++){
          const i=j+(s>0?1:3)+site.id*7
          const w=[14,11,15,10][i%4]
          house(cursor+w/2+1.5,(i%3-1)*1.35,1,w,9+i%5,6.45+(i*3%5)*1.32,i,j!==2)
          cursor+=w+(j===1?7:3.5)
        }
      })
      if(t>=2)at(s*38,0,s,()=>{
        for(let i=0;i<3;i++)house((i-1)*21,0,1,18,12,9,i+2)
      })
      if(t>=3)house(s*24,-39,1,29,12,11,0)
      if(t>=4)house(s*46,39,1,17,12,14,0)
      // Gate-side stalls and storage sheds break up the straight shop rows.
      const by=s*(b+4)
      box(s*15,by,-3,14,9,4,earth,7,1)
      at(s*15,by,s<0?0:2,()=>house(0,0,1,11,7,5,site.id%4))
      box(s*10,-by*.78,1,2.1,2,2,wood)
      box(s*10,-by*.78+2.5,1,1.85,2.2,2.4,wood)
      pine(s*(a-3),b-6,1,17)
      grove(s*(a-3),-b+3,1,11,s===1)
      for(let i=0;i<3;i++){
        box(s*(a-2),-16+12*i,1,4,11,1.2,0x776145)
        for(let j=0;j<3;j++)grove(s*(a-2),-19+12*i+3*j,2,3.5)
      }
      box(s*7,b-3,1,.9,.9,13,beam)
      box(s*7,b-3,11,2.4,2.4,3,0xe95228)
      box(s*7,b-3,14,2.7,2.7,.51,dark)
      box(s*7,b-3,10.4,2.7,2.7,.6,dark)
    }
    for(let i=0;i<infill;i++){
      const x=(i%2?1:-1)*6,y=i*8-23
      box(x,y,1.3,2.4,4,2.4,wood)
      box(x,y,3.7,2.1,3.7,.6,i%2?0xe1b840:0xa74922)
      box(x,y,3.9,.5,.5,5.5,beam)
      box(x,y,9.3,3.2,5,.6,i%2?0xbc4931:0x335c68)
    }
    return [-7,b,1]
  }
  function village(){
    const r=t===1?24:t===2?35:46
    box(0,0,-3,r*2,r*2,4,0x8d8550,0,3)
    for(const s of [-1,1]){
      fence(s*r,0,1,2*r,true);fence(s*(r+6)/2,r,1,r-6)
      for(let i=0;i<4;i++)pine(s*(r-3-i%2*4),i*12-20,1,22+6*(i%3))
      if(t>=2)at(s*17,11,s,()=>house(0,0,1,15,12,7,2))
    }
    house(-3,-11,1,23,16,10,2)
    if(t===3)turret(23,-20,1,10,9,1)
    for(let i=0;i<infill;i++)box(-9+i*3,4,1,1.4,1.4,5,wood)
    return [-6,r,1]
  }
  function fort(){
    function deck(x,y,w,d){
      box(x,y,4,w,d,1.5,wood,3)
      for(const s of [-1,1])for(let j=0;j<=d;j+=6)
        box(x+s*(w/2-1),y+j-d/2,-6,1.4,1.4,13,beam)
    }
    deck(0,0,52,34);deck(0,33,9,34)
    house(-7,-3,5.5,22,14,9,1)
    fence(0,-16,5.5,50)
    flag(21,-11,5.5,25)
    if(t>=2)deck(24,29,40,9)
    if(t>=3){deck(-39,0,26,33);turret(-40,-3,5.5,14,12,2)}
    for(let i=0;i<infill;i++)box(-20+i*4,12,5.5,3,3,3,earth)
    for(let i=0;i<t;i++)at([-15,26,-34][i],i===1?44:34,0,()=>{
      const rim=[[-5,-10,4],[5,-10,4],[5,7,4],[0,16,7],[-5,7,4]]
      const keel=rim.map(([x,y])=>[x*.45,y*.73,-2])
      for(let j=0;j<rim.length;j++){
        const k=(j+1)%rim.length
        quad(keel[j],keel[k],rim[k],rim[j],beam)
        tri([0,0,4],rim[j],rim[k],wood)
      }
      box(0,1,4,.8,.8,21,dark)
      for(let j=0;j<5;j++)box(0,1,10+j*2.55,11,.53,2.38,plaster)
      for(const s of [-1,1]){
        box(s*4.7,-1.5,4,.65,17,1.6,beam)
        tri([0,1,23],[s*4.4,-9,5],[s*4.1,-9,5],beam)
      }
      for(let j=0;j<3;j++)box(0,-7+j*2.7,4,9,.95,.54,0xcd9358)
    })
    return [0,43,5]
  }
  // Keep silhouettes readable without submitting every tile and beam nationwide.
  const custom=site.id===81||site.id===206
  if(site.distant&&!custom){
    if(site.type<3){
      const w=[0,66,92,110,126][t]
      box(0,0,-4,w,w*.76,11,stone,0,5)
      for(const s of [-1,1]){
        box(0,s*w*.36,7,w,4,6,plaster)
        box(s*(w*.5-3),0,7,5,w*.72,6,plaster)
        box(s*(w*.5-6),w*.32,12,13,12,8,plaster)
        box(s*(w*.5-6),w*.32,20,6,5,5,tile,0,6)
      }
      for(let j=0;j<=(site.type===0?t:0);j++){
        const d=site.type===0?22-j*2:32
        box(-5,-7,7+j*11,d,d,10,plaster)
        box(-5,-7,17+j*11,d*.68,d*.68,5,tile,0,7)
      }
      box(0,w*.4,0,10,19,7,wood)
      if(t>=2){
        const lane=[0,0,35,43,50][t]+(site.style==='hillCastle'?13:25)
        for(const s of [-1,1]){
          const bays=2+(site.id*7+(s>0?3:0))%2
          for(let i=0;i<bays;i++){
            const x=s*(17+i*16)
            box(x,lane,-3,12,10,11,wood)
            box(x,lane,8,10,3,5,tile,2,2)
          }
        }
      }
    }else if(site.type===5){
      box(0,0,0,52,34,6,wood);box(0,28,9,8,40,2,wood)
      box(-6,0,6,22,14,11,earth);box(-6,0,17,17,6,7,beam,0,6)
      box(-15,30,0,10,24,6,beam);box(-15,31,6,10,1,15,plaster)
    }else{
      const town=site.type===3
      box(0,0,-3,town?40+t*20:62,69,4,earth)
      for(const side of [-1,1])for(let j=-1;j<=1;j++){
        box(side*17,j*20,1,14,16,9,wood)
        box(side*17,j*20,10,4,12,7,town?tile:beam,0,6)
        if(!town)box(side*27,j*18,1,.1,.1,22,0x385133,0,6)
      }
    }
    return new Float32Array(out)
  }
  const work=custom?(typeof module==='undefined'?kiyosu:require('./kiyosu.js'))(
    site,plan.current,{at,box,quad,tri,spar,roof,pine,grove,plant}):
    site.type<3?castle():site.type===3?market():site.type===4?village():fort()
  finishFittings()
  if(plan.target&&!site.distant){
    const [x,y,z]=work
    for(const s of [-1,1])for(const v of [-1,1])
      box(x+s*7,y+v*3,z,.74,.74,18,wood)
    for(let k=0;k<5;k++)box(x,y,z+3+k*3,15,6.6,.54,k===4?gold:wood)
    flag(x+7,y,z+12,16)
  }
  return new Float32Array(out)
}
if(typeof module!=='undefined')module.exports=miniature

// A grove is made of small three-dimensional branch clusters. The cluster
// centres never rotate with the camera. Project their crowns separately into
// the eye and the sun, with the same leaf cutout in both passes.
function woodland(gl,surface,table,mainRoads){
  const vertex=sunSpace+`
  uniform mat4 vp;
  uniform vec3 right,up;
  uniform bool casting;
  uniform float wind;
  layout(location=0) in vec3 shape;
  layout(location=1) in vec3 normal;
  layout(location=2) in float tone;
  layout(location=3) in vec4 stand;
  layout(location=4) in vec4 dye;
  layout(location=5) in float foot;
  out vec3 tint,axis,point;
  out vec2 uv,seed;
  out float direct,detail;
  void main(){
    float a=stand.w;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec3 local=vec3(rot*shape.xy,shape.z);
    bool leaf=normal.z>1.;
    uv=leaf?normal.xy:vec2(0.);
    seed=fract(stand.xy+shape.xy);
    vec3 offset=vec3(0.);
    if(leaf){
      float r=normal.z-1.;
      offset=r*(right*uv.x+up*uv.y*mix(tone,1.,1.-abs(up.z)));
      axis=normalize(vec3(local.xy*3.,.10+shape.z*.58));
    }else axis=vec3(rot*normal.xy,normal.z);
    vec3 world=vec3(stand.x,280.-stand.y,foot)+stand.z*(local+offset);
    float gust=sin(dot(stand.xy,vec2(4.8,2.7))+1.81*wind)+.4*sin(3.14*wind+stand.w);
    if(tone>0.&&wind>0.)world.xy+=vec2(1.,.27)*stand.z*gust*max(0.,shape.z)*max(0.,shape.z)*
      (leaf?.008:tone>=1.2?.078:0.);
    point=world;
    tint=tone<0.?vec3(.228,.156,.102):dye.rgb;
    if(leaf)tint*=.47+.83*shape.z;
    if(!leaf&&tone>0.)tint*=.76+.39*clamp(shape.z,0.,1.);
    if(tone>1.9)tint=mix(tint,vec3(.97,.83,.59),.72);
    direct=dye.a;
    detail=leaf?(tone<.74?2.:1.):tone>1.?-2.:tone>0.?-1.:0.;
    gl_Position=casting?vec4(lightPoint(world),1.):vp*vec4(world,1.);
  }`
  const cutout=`
  uniform highp sampler2D grain;
  in vec2 uv,seed;
  in float detail;
  vec3 leaf(){
    vec3 n=texture(grain,seed+uv*.085).gba-.5;
    float edge=dot(uv,uv);
    if(detail>1.5)edge+=.54*(uv.y+.46*abs(uv.x))+.22*abs(uv.x);
    if(detail>.5&&edge>.49+n.x*1.26+n.y*1.35+n.z*.48)discard;
    return n;
  }`
  const caster=createProgram(gl,vertex,cutout+`
    void main(){leaf();}`)
  const main=createProgram(gl,vertex,cutout+shadeCode+`
    uniform vec3 right,up;
    uniform highp sampler2DArray finishes;
    uniform bool dressed;
    in vec3 tint,axis,point;
    in float direct;
    out vec4 color;
    void main(){
      vec3 n=leaf();
      vec3 normal=axis;
      float value=1.+.32*n.y;
      if(detail>.5){
        vec3 roundN=right*uv.x+up*uv.y+cross(right,up)*sqrt(max(.001,1.-dot(uv,uv)));
        normal=normalize(.84*axis+roundN+1.12*n);
        value=1.+.92*n.x+1.08*n.y+.52*n.z;
      }else if(detail< -1.5){
        // A blade transmits some sunlight through its back face.
        normal=normalize(vec3(axis.xy*.46,.87));
        value=1.21;
      }else if(detail<0.&&dressed){
        vec2 st=point.xy*2.9+point.z*vec2(.97,2.23);
        vec3 granite=texture(finishes,vec3(st,0.)).rgb;
        vec2 fissure=texture(finishes,vec3(st,1.)).rg*2.-1.;
        normal=normalize(axis+vec3(fissure,.21)*.78);
        value=.61+granite.g;
      }
      float key=max(0.,dot(normal,axisZ));
      float exposure=direct*mix(.22,1.,inSun(point));
      float rim=detail>.5?smoothstep(.42,.86,length(uv))*max(0.,dot(axis,axisZ)):0.;
      vec3 sky=vec3(.25,.328,.45)*(.78+.22*normal.z);
      vec3 light=vec3(1.43,1.064,.649)*(.05+key+.44*rim)*exposure;
      if(detail>.5)light+=vec3(.27,.19,.057)*exposure*smoothstep(.34,.81,uv.y);
      vec3 lit=tint*clamp(value,.28,1.62)*(sky+light);
      color=vec4(aerial(lit/(1.+.29*lit)+vec3(.017,.026,.037)),0.);
    }`)
  const shapes=[]
  let seed=3181
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function spray(x,y,z,r,aspect){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]])
      shapes.push(x,y,z,u,v,1+r,aspect)
  }
  function triangle(a,b,c,t){
    const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((v,i)=>v-a[i])
    const normal=[y*w-z*v,z*u-x*w,x*v-y*u]
    const len=Math.hypot(...normal)||1
    const n=normal.map(v=>v/len)
    for(const p of [a,b,c])shapes.push(...p,...n,t)
  }
  // Closed taper and buttress roots keep the trunk solid in profile.
  function trunk(h,w){
    const tree=environment.createEnvironmentMesh()
    const log=(a,b,r,t)=>tree.rod(a,b,r,t,[1,1,1],environment.surfaces.bark,5)
    log([0,0,-.23],[0,0,h],w,w*.19)
    for(let j=0;j<3;j++){
      const a=j*2.094
      log([0,0,.13],[.089*Math.cos(a),.089*Math.sin(a),-.05],w*.68,.009)
    }
    const {indices,vertices}=tree.finish()
    const point=i=>vertices.subarray(10*i,10*i+3)
    for(let i=0;i<indices.length;i+=3)
      triangle(point(indices[i]),point(indices[i+1]),point(indices[i+2]),-1)
  }
  function limb(x,y,z,u,v,w,r){
    const d=r/(Math.hypot(u-x,v-y)||1),a=(u-x)*d,b=(v-y)*d
    triangle([x-b,y+a,z],[x+b,y-a,z],[u,v,w],-1)
    triangle([x,y,z-r],[x,y,z+r],[u,v,w],-1)
  }
  const ranges=[]
  function mesh(build){
    const start=shapes.length/7
    build()
    ranges.push([start,shapes.length/7-start])
  }
  mesh(()=>{
    trunk(.94,.031)
    for(let j=0;j<22;j++){
      const a=j*2.4,r=(1-j/25)*(.118+rnd()*.078),z=.23+j*.033
      const x=Math.cos(a)*r,y=Math.sin(a)*r
      if(j<13&&j%2===0)limb(0,0,z+.07,x,y,z,.015)
      spray(x,y,z,(1-j/28)*.214,.49+rnd()*.23)
    }
    spray(0,0,.976,.063,1.75)
  })
  mesh(()=>{
    trunk(.79,.043)
    for(let j=0;j<9;j++){
      const a=j*2.4,r=.113+.21*rnd(),z=.48+.34*rnd()
      const x=Math.cos(a)*r,y=Math.sin(a)*r
      limb(0,0,.21+j*.034,x,y,z,.023)
      spray(x,y,z,.187+.093*rnd(),.76+rnd()*.36)
      spray(x*1.24,y*1.24,z+.079,.121+.063*rnd(),.84)
    }
    spray(.04,.02,.85,.23,1.04)
  })
  mesh(()=>{
    // Broken slabs, with a tilted top plane and a buried skirt.
    for(const [x,y,s] of [[0,0,1],[.58,-.23,.57],[-.48,.35,.49]]){
      const ring=Array.from({length:7},(_,i)=>{
        const a=i*.8976,r=s*(.54+.24*rnd())
        return [x+Math.cos(a)*r,y+Math.sin(a)*r*.71,-s*.24]
      })
      const cap=ring.map(([u,v])=>[x+(u-x)*.61+.08*s,y+(v-y)*.54,s*.31+.24*(u-x)+s*rnd()*.13])
      for(let i=0;i<7;i++){
        const j=(i+1)%7
        triangle(ring[i],ring[j],cap[i],.92)
        triangle(cap[i],ring[j],cap[j],.96)
        triangle(cap[i],cap[j],[x,y,.47*s],1)
      }
    }
  })
  // Irregular silver grass tussocks. Bent stalks and pale seed heads are
  // separate triangles, casting fine shadows over the low river terraces.
  mesh(()=>{
    for(let j=0;j<23;j++){
      const a=2.4*j,r=.93*Math.sqrt(rnd()),x=Math.cos(a)*r,y=Math.sin(a)*r
      const h=.38+.55*rnd(),u=x*1.18+.24,v=y*1.18+.05
      const dx=.062*Math.cos(a),dy=.062*Math.sin(a)
      triangle([x-dx,y-dy,-.31],[x+dx,y+dy,-.31],[u,v,h],1.25)
      if(j%3===0)triangle([u-.042,v-.041,h-.13],[u+.045,v+.04,h-.11],[u+.16,v+.05,h+.18],2)
    }
  })
  mesh(()=>{
    for(let j=0;j<10;j++){
      const a=j*2.4,r=.53*rnd(),x=r*Math.cos(a),y=r*Math.sin(a),z=.24+.49*rnd()
      limb(0,0,-.15,x,y,z,.038)
      spray(x,y,z,.24+.16*rnd(),.84)
    }
  })
  mesh(()=>{
    for(let j=0;j<18;j++){
      const a=2.4*j,r=1.25*Math.sqrt(rnd()),x=Math.cos(a)*r,y=Math.sin(a)*r
      const dx=.088*Math.sin(a),dy=.088*Math.cos(a)
      triangle([x-dx,y+dy,-.3],[x+dx,y-dy,-.3],[x*1.42+.12,y*1.42,.32+.65*rnd()],1.25)
    }
  })
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(shapes),gl.STATIC_DRAW)
  function attr(id,size,stride,start,divisor=0){
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id,size,gl.FLOAT,false,stride*4,start*4)
    gl.vertexAttribDivisor(id,divisor)
  }
  attr(0,3,7,0);attr(1,3,7,3);attr(2,1,7,6)
  const buffer=gl.createBuffer()
  // World-aligned canopy cover, shared by CPU placement and the far terrain.
  // Use the same bilinear footprint even when no individual trees are drawn.
  const width=1024,height=768
  const cover=Uint8Array.from({length:width*height},()=>Math.floor(rnd()*256))
  gl.activeTexture(gl.TEXTURE15)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,width,height,0,gl.RED,gl.UNSIGNED_BYTE,cover)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  function field(x,y){
    x+=.5;y+=.5
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const a=(j%height)*width,b=((j+1)%height)*width,l=i%width,r=(i+1)%width
    return ((1-u)*((1-v)*cover[a+l]+v*cover[b+l])+u*((1-v)*cover[a+r]+v*cover[b+r]))/255
  }
  const palette=[[.154,.216,.171],[.224,.286,.18],[.33,.329,.151],[.531,.376,.139],
                 [.50,.218,.099],[.407,.398,.246],[.416,.40,.355],[.64,.533,.294]]
  // Cache the stationary planting pattern. Grading, altitude and lighting
  // remain view dependent. Page changes invalidate the sampled heights.
  const patches=new Map()
  // Planted in survey coordinates, outside both maximum building envelopes.
  // Keep the road itself open, thin the ridge and leave gaps facing the river.
  const lanes=[]
  for(const s of [-1,1]){
    for(let j=0;j<113;j++){
      const t=j/112,u=.5+.5*Math.sin(83*j+s*3.5),v=.5+.5*Math.cos(j*73.5+s)
      const side=j%3===0
      const x=240.5+s*(side?.173+.046*u+.033*Math.cos(t*8):.32+.68*u)
      const y=185.39+t*1.36+.09*v
      const k=side?(j%12===0?4:5):j%5===1?2:j%4===0?1:j%7===0?0:4
      if(!side&&s<0&&t>.34&&k!==4)continue
      if(!side&&t>.66&&k!==4)continue
      if(k===4&&t>.42&&j%2)continue
      const size=(k===1||k===0?.177:k===4?.063:.043)*(.63+v)
      lanes.push([x,y,k,size,k===2?6:k===5?7:k===0?0:k===4?2:1])
    }
    for(let j=0;j<39;j++){
      const t=j/38
      lanes.push([240.5+s*(.524+.104*Math.sin(j*5)**2),186.82+.89*t,
        j%11===0?1:j%3?4:5,j%11===0?.157:.042+.035*Math.sin(j*13)**2,j%11===0?1:2])
    }
  }
  // A broken cedar belt and broadleaf stands, leaving the central track clear.
  const owari=[]
  for(let n=0;n<240;n++){
    const u=Math.sin(n*845.4)*.5+.5,t=n/240
    const x=240.5+(n%4===1?-1:1)*(.33+.93*u+.21*Math.sin(17*t))
    const y=185.28+t*1.64+.125*Math.cos(n*243)
    if(Math.abs(x-240.5)<.29||x<240.5&&y>186.07||Math.cos(14*t+u*4)<-.54)continue
    const cedar=n%3===0
    owari.push([x,y,cedar?0:1,.125+.149*Math.cos(n*37)**2,cedar?0:n%5===2?3:n%3===1?1:2])
  }
  const borderedRoad=lanes.concat(owari)
  let instances=new Float32Array(9*4096)
  let page,groups,view,windTime
  const spacing=.134, side=24
  function patch(bx,by){
    const key=by*256+bx
    if(patches.has(key))return patches.get(key)
    const items=[]
    for(let j=by*side;j<(by+1)*side;j++)for(let i=bx*side;i<(bx+1)*side;i++){
      seed=(Math.imul(i,0x4b1d24ed)^Math.imul(j,0x628a1d37))>>>0
      seed=Math.imul(seed^(seed>>>15),0x9e3779b1)>>>0
      const x=(i+.08+.84*rnd())*spacing,y=(j+.08+.84*rnd())*spacing
      if(x>=440||y>=280||!surface.dry(x,y))continue
      const cell=Math.floor(y*9)*3960+Math.floor(x*9)
      if(mainRoads[cell])continue
      const verge=mainRoads[cell-1]||mainRoads[cell+1]||mainRoads[cell-3960]||mainRoads[cell+3960]
      const z=surface.height(x,y)
      if(z>.49)continue
      const dx=surface.height(x+.086,y)-surface.height(x-.086,y)
      const dy=surface.height(x,y+.086)-surface.height(x,y-.086)
      const slope=Math.hypot(dx,dy)*8.5/.172
      const shelter=clamp((dx*.8+dy*.6)*42,-1,1)
      // Match grovePattern in landscape.js so the silhouette survives zoom.
      const pattern=3.8*(field(x*.77,y*.77)-.5)+2.45*(field(x*2.35,y*2.35)-.5)
      const reeds=z<.048&&slope<.32&&pattern>-.38&&
        (!surface.dry(x+.19,y)||!surface.dry(x-.19,y)||!surface.dry(x,y-.19)||!surface.dry(x,y+.19))
      if(!reeds&&z<.007)continue
      const rock=slope>.76||z>.4||z<.013
      const density=clamp(.29+pattern*.39+Math.min(.22,z)-.31*slope+.23*shelter-(z<.055?.27:0),.01,.98)
      const draw=rnd(),cedar=z>.23||rnd()<.38+.28*Math.sin(y*.97+x*1.4)+.29*shelter
      let k
      if(reeds)k=3
      else if(verge)k=draw<.17?2:draw<.66?5:-1
      else if(rock)k=draw<clamp(.087+.14*pattern,.004,.27)&&slope<1.32?2:-1
      else if(draw<density)k=cedar?0:1
      else if(draw<density+.18&&density>.09)k=4
      else k=field(x*4.3,y*4.3)>.61?5:-1
      if(k<0)continue
      const autumn=(field(y*.96,x*.96)-.5)*3.8
      const tone=k===3?7:k===5?(rnd()<.6?5:2):k===4?(rnd()<.55?1:2):k===2?6:cedar?(rnd()>.67?1:0):autumn>.86?(rnd()>.72?4:3):[1,2,2,5][Math.floor(rnd()*4)]
      const [r,g,b]=palette[tone]
      const size=k===3?.046+rnd()*.061:k===5?.023+rnd()*.036:k===4?.054+rnd()*.087:
        k===2?(verge?.021+rnd()*.042:.045+rnd()*.106):
        (.129+rnd()*.213)*(cedar?1.24:1.12)*(.96+.12*clamp(pattern,-1,1))
      const f=.8+rnd()*.41
      items.push({x,y,z,k,size,angle:6.28*rnd(),r:r*f,g:g*f,b:b*f,rank:rnd()})
    }
    patches.set(key,items)
    return items
  }
  function prepare({cx,cy,dist,pitch,aspect,gain,camera,amount,wind,canopy}){
    const key=surface.window.join(',')
    if(key!==page){page=key;patches.clear()}
    view=camera
    windTime=wind
    const vp=camera.matrix,span=side*spacing
    const reach=dist*.76*Math.hypot(1,1/(aspect*Math.sin(pitch*rad)))+gain*.52/Math.tan(pitch*rad)+1
    const start=x=>Math.max(0,Math.floor((x-reach)/span))
    groups=ranges.map(()=>[])
    table.gardens((x,y,z,h,k,rgb)=>{
      const size=h*Math.min(1,amount*1.82)
      if(size/dist<.00075)return
      groups[k].push(x,y,size,(x*17+y*23)%6.28,...rgb,table.daylight(x,y,z+.57*size),z)
    })
    if(dist<16&&Math.abs(cx-240.5)<dist+1.5&&Math.abs(cy-186)<dist+2&&
       table.kiyosuVisible){
      const edge=document.body.classList.contains('campaignHud')&&!document.body.classList.contains('observing')
      for(const [x,y,k,h,tone] of edge?borderedRoad:lanes){
        if(Math.abs(x*vp[0]+(280-y)*vp[4]+vp[12])>1+.52/dist||
           !surface.dry(x,y)||mainRoads[Math.floor(y*9)*3960+Math.floor(x*9)])continue
        const z=table.ground(x,y,gain),size=h*amount*Math.min(1,(16-dist)/6)
        if(size<dist*.0015)continue
        groups[k].push(x,y,size,(x*71+y*37)%6.28,...palette[tone],table.daylight(x,y,z+size*.58),z)
      }
    }
    const fade=1+.16*clamp((dist-14)/16,0,1)
    for(let j=start(cy);j*span<Math.min(280,cy+reach);j++)
    for(let i=start(cx);i*span<Math.min(440,cx+reach);i++){
      const px=(i+.5)*span,py=280-(j+.5)*span
      if(Math.abs(px*vp[0]+py*vp[4]+vp[12])>1+(span+.95)/dist)continue
      for(const t of patch(i,j)){
        const {x,y,z,k,size,angle,r,g,b}=t
        const limit=k===5?8:k===3||k===4?14:k===2?21:40
        const weight=Math.min(amount,clamp((limit-dist)*2/limit,0,1))
        const transition=clamp((weight-.69*t.rank)/.31,0,1)
        if(transition<.04)continue
        if(Math.abs(x*vp[0]+(280-y)*vp[4]+vp[12])>1+.92/dist||
           Math.abs(x*vp[1]+(280-y)*vp[5]+z*gain*vp[9]+vp[13])>1+1.3*aspect/dist||table.clear(x,y))continue
        const base=table.ground(x,y,gain)
        const height=size*fade*transition*(2-transition)*(canopy?canopy(x,y):1)
        if(height<.004&&canopy)continue
        const visibility=table.daylight(x,y,base+.57*height)
        groups[k].push(x,y,height,angle,r,g,b,visibility,base-(k===2?.173*height:0))
      }
    }
    const length=groups.reduce((n,g)=>n+g.length,0)
    if(length>instances.length)instances=new Float32Array(length*2)
    let offset=0
    for(const group of groups){
      instances.set(group,offset)
      offset+=group.length
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,instances.subarray(0,length),gl.DYNAMIC_DRAW)
    return length/9
  }
  function draw(program,right,up){
    const loc=k=>gl.getUniformLocation(program,k)
    gl.useProgram(program)
    table.uniforms(program)
    gl.uniform1i(loc('grain'),9)
    gl.uniform1i(loc('finishes'),12)
    gl.uniform1i(loc('dressed'),+table.dressed)
    gl.uniform1f(loc('wind'),windTime)
    gl.uniform1i(loc('casting'),+(program===caster))
    gl.uniform3fv(loc('right'),right)
    gl.uniform3fv(loc('up'),up)
    gl.uniformMatrix4fv(loc('vp'),false,view.matrix)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    let start=0
    for(let k=0;k<groups.length;k++){
      if(!groups[k].length)continue
      attr(3,4,9,start,1);attr(4,4,9,start+4,1);attr(5,1,9,start+8,1)
      gl.drawArraysInstanced(gl.TRIANGLES,...ranges[k],groups[k].length/9)
      start+=groups[k].length
    }
  }
  return {prepare,paint:()=>draw(main,view.right,view.up),cast:([x,y])=>draw(caster,x,y.map(v=>-v))}
}

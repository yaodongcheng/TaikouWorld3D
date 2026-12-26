// Scenario coordinates, model anchors and overseas chart positions are distinct.
function mapSites(places,atlas){
  return atlas.map((row,i)=>{
    const [id,,type,col,line]=places[i]
    if(row.id!==id)throw Error('据点编号错位 '+id)
    const x=row.chart?row.chart[0]/72:col+.5+row.dx/36
    const y=row.chart?row.chart[1]/72:line+.5+row.dy/36
    const emblem=standard(row.owner,type)
    return {...row,type,initial:row.size,x,y,emblem,dye:emblem.color}
  })
}
function standard(owner,type){
  const houses={'织田家':[0xe3b735,'flower'],'武田家':[0xa93025,'diamonds'],'北条家':[0xe7c472,'triad'],
    '今川家':[0x344c85,'bars'],'长尾家':[0xece5ce,'fan'],'本愿寺':[0x693b76,'lotus'],
    '毛利家':[0x8f352a,'stars'],'斋藤家':[0x543d72,'flower'],'岛津家':[0x324464,'cross']}
  if(type===3)return {color:0x316c72,mark:'shop'}
  if(type===4)return {color:0x51385f,mark:'star'}
  if(type===5)return {color:0x25567b,mark:'waves'}
  let h=0
  for(const c of owner)h=(h*31+c.charCodeAt(0))>>>0
  const [color,mark]=houses[owner]||[[0x932f20,0x7b4579,0x212d47,0xc18642,0x335e49,0xebe2c2,0x384b75][h%7],
    ['diamond','bars','petal','fan','rings','flower','stars'][Math.floor(h/7)%7]]
  return {color,mark}
}
if(typeof module!=='undefined')module.exports=mapSites

function settlementDesk(refresh,focus){
  const roster=mapSites(meta.places,meta.atlas), select=$('place'), key='taikou3d.sandbox.1560.v1.'
  let selected=roster[80], saving=true
  for(const site of roster){
    try{
      const value=Number(localStorage.getItem(key+site.id))
      if(Number.isInteger(value)&&value>=site.initial&&value<=settlementGrowth.resolve(site).limit)
        site.size=value
    }catch{saving=false}
    select.add(new Option(site.name+'　'+site.province,site.id))
  }
  function update(){
    const s=selected, {current:c,inside,target,after,extra}=townLink.preview(s,s.pending)
    const label=view=>'TOWN '+String(view.id).padStart(3,'0')
    $('title').textContent=s.name+'　·　'+c.name
    select.value=s.id
    $('fief').textContent=s.province+'　'+(s.owner==='-'?c.family:s.owner)
    $('identity').textContent=s.name
    const gate=['南','西','北','东'][s.turn]
    const ownership=s.owner==='-'?'':('，由'+s.owner+'管辖')
    const scene=s.id===81?'斜松下的木桥跨过城堀，门内是主院和御殿。沿南路可到清洲町。':
      s.id===206?'柳井旁开着布店和米铺。沿北街走出町口，便是通往清洲城的坡道。':c.family==='城'?[
      '门内是土垒围起的主院。','越过门桥，可见二之丸和两侧的角楼。',
      '穿过外门便是三之丸，再往里是二之丸与主院。','外郭环护城下，通往主院的道路穿过三之丸和二之丸。'
    ][c.tier-1]:c.family==='町'?[
      '街道两旁铺面相连，商贩在檐下摆开了摊子。','从街口向里走，两排町屋之间还藏着一条小巷。',
      '横街连着两侧的铺面，街尾便是货栈。','商铺沿着街道向外延伸，货栈和会馆分列其间。'
    ][c.tier-1]:c.family+'内有'+c.stages.join('、')+'。'
    $('summaryText').textContent=s.name+'位于'+s.province+ownership+'。'+
      (c.family==='城'?'城门朝'+gate+'。':'')+scene
    $('siteClass').textContent=inside.terrain+' · '+c.name+'型'+c.family+'　 规模 '+s.size
    $('siteAction').textContent=target?'查看施工进度':'查看筑造'
    $('gateAction').textContent=s.chart?'海外航行尚未开放':c.family==='城'?'前往城门':'前往'+s.name
    $('level').textContent=c.name+'　规模 '+s.size
    $('banner').src=flagIcon(s)
    $('location').textContent=s.region+'　'+s.province
    $('sizeText').textContent=inside.terrain+' · '+c.family+'　规模 '+s.size+' / '+c.limit
    $('meter').style.setProperty('--size',100*s.size/c.limit+'%')
    $('townText').textContent='候选 '+label(inside)+' · '+inside.landmark
    $('works').textContent=(target?'施工中 · '+extra.join('、')+'　完工 '+target.size+' / '+label(after):
      c.next?'规模 '+c.next+' 开放'+settlementGrowth.resolve({...s,size:c.next}).stages.at(-1):
      c.size===c.limit?'已达最大规模':'当前为最高档，可继续添建')+(saving?'':'（本次有效）')
    $('expand').textContent=target?'确认完工':'试建一级'
    $('expand').disabled=s.size>=c.limit
    $('undo').textContent=target?'取消施工':'恢复初始'
    $('undo').disabled=!target&&s.size===s.initial
    $('enter').textContent='进入'+s.name
    $('enter').prepend($('enterGlyph').content.cloneNode(true))
    refresh()
  }
  function commit(size){
    selected.size=size
    delete selected.pending
    try{localStorage.setItem(key+selected.id,String(size))}catch{saving=false}
    update()
  }
  $('expand').onclick=()=>{
    if(selected.pending)commit(selected.pending)
    else{selected.pending=selected.size+1;update()}
  }
  $('undo').onclick=()=>{
    if(selected.pending){delete selected.pending;update()}
    else commit(selected.initial)
  }
  select.onchange=()=>{if(select.value)focus(roster[+select.value-1])}
  $('find').oninput=()=>{
    const term=$('find').value.trim()
    select.replaceChildren()
    for(const s of roster){
      if(!term||[s.name,s.province,s.owner,s.region,String(s.id),meta.places[s.id-1][1]].some(v=>v.includes(term)))
        select.add(new Option(s.name+'　'+s.province,s.id))
    }
    $('results').textContent=select.length+' 处'
  }
  $('find').onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Enter'&&select.length)focus(roster[+select.options[0].value-1])
    if(e.key==='Escape')$('directory').open=false
  }
  select.onclick=()=>{if(select.value&&$('directory').open)select.onchange()}
  function enter(streetURL){
    const view=townLink.preview(selected).inside
    const frame=document.createElement('iframe')
    const walk=selected.id===206
    frame.title=selected.name+' · '+(walk?'町内漫游':view.landmark)
    frame.src=walk?(streetURL||'./kiyosu.html'+(location.hash==='#cloth'?'#cloth':'')):'./index.html'+view.hash
    $('leave').hidden=false
    if(walk){
      frame.dataset.walk='206'
      frame.onload=()=>frame.contentWindow?.focus()
    }
    $('leave').textContent='返回大地图　·　'+selected.name
    $('interior').append(frame)
    $('interior').hidden=false
    $('leave').focus()
  }
  $('enter').onclick=()=>enter()
  $('leave').onclick=()=>{
    $('interior').hidden=true
    $('interior').querySelector('iframe')?.remove()
    $('enter').focus({preventScroll:true})
    refresh()
  }
  window.addEventListener('message',event=>{
    const frame=$('interior').querySelector('iframe')
    if(!frame||event.source!==frame.contentWindow||frame.dataset.walk!=='206')return
    if(event.data==='kiyosu:ready')$('leave').hidden=true
    if(event.data==='kiyosu:leave')$('leave').click()
  })
  return {roster,enter,get selected(){return selected},show(s){
    $('directory').open=false
    if($('find').value){$('find').value='';$('find').oninput()}
    $('estate').hidden=!s
    $('commands').hidden=!s
    if(!s)return
    selected=s
    $('estate').open=false
    update()
    this.onSelection?.(s)
  }}
}

// Level dry ground at the foundation. Keep sea and river beds untouched.
// Pad width also sets the forest exclusion zone.
const padCode=`
uniform highp sampler2D sitePads;
uniform bool grading;
float grade(vec2 p,float z){
  if(!grading)return z;
  vec4 pad=textureLod(sitePads,p/size,0.);
  if(pad.w<=.0)return z;
  vec2 d=abs(p-pad.xy);
  vec2 corner=max(vec2(0.),d-pad.w+.08);
  float r=length(corner)-.114;
  if(r>=.54)return z;
  float dry=1.-smoothstep(0.,.08,sampleTerrain(p).b);
  // Taper the fill before it reaches a low bank beyond the foundation.
  float bank=smoothstep(0.,.14,r)*(1.-smoothstep(0.,max(.005,pad.z*.5),z));
  return mix(z,pad.z,(1.-smoothstep(0.,.54,r))*dry*(1.-bank));
}`
const sunSpace=`
uniform vec4 lightBox;
uniform vec3 axisX,axisY,axisZ;
vec3 lightPoint(vec3 p){
  vec3 d=(p-lightBox.xyz)*lightBox.w;
  return vec3(dot(d,axisX),dot(d,axisY),-dot(d,axisZ)*.5);
}`
const shadeCode=sunSpace+`
uniform highp sampler2DShadow silhouettes;
uniform float castWeight;
uniform vec2 air;
vec3 aerial(vec3 color){
  // The orthographic depth interval spans 1280 map units about the pivot.
  float viewDepth=(gl_FragCoord.z-.5)*1280.*air.x;
  float haze=air.y*(.014+.218*smoothstep(-.14,1.01,viewDepth));
  return mix(color,vec3(.455,.524,.601),haze);
}
float inSun(vec3 world){
  if(lightBox.w==0.)return 1.;
  vec3 p=lightPoint(world)*.5+.5;
  if(any(lessThan(p,vec3(.003)))||any(greaterThan(p,vec3(.997))))return 1.;
  p.z-=.00039;
  p.xy-=.5/vec2(textureSize(silhouettes,0));
  float visibility=.25*(textureOffset(silhouettes,p,ivec2(0,0))+textureOffset(silhouettes,p,ivec2(1,0))+
              textureOffset(silhouettes,p,ivec2(0,1))+textureOffset(silhouettes,p,ivec2(1,1)));
  vec2 rim=abs(2.*p.xy-1.);
  return mix(1.,visibility,castWeight*(1.-smoothstep(.86,.99,max(rim.x,rim.y))));
}`

function sandTable(gl,roster,surface,dressed){
  const geometry=`
    layout(location=0) in vec3 pos;
    uniform vec3 anchor;
    uniform vec2 turn;
    uniform float modelScale;
    vec3 place(){
      vec2 p=mat2(turn,vec2(-turn.y,turn.x))*pos.xy;
      return anchor+.01*modelScale*vec3(p.x,-p.y,pos.z);
    }`
  const caster=createProgram(gl,geometry+sunSpace+`
    void main(){gl_Position=vec4(lightPoint(place()),1.);}`, 'void main(){}')
  const main=createProgram(gl,geometry+`
    layout(location=1) in vec3 pigment;
    layout(location=2) in float kind;
    layout(location=3) in vec2 uv;
    uniform mat4 vp;
    out vec3 dye,world,local;
    flat out float mat;
    void main(){
      world=place();
      local=vec3(uv,pos.z);
      mat=kind;dye=pigment;
      gl_Position=vp*vec4(world,1.);
    }`,shadeCode+`
    uniform highp sampler2D grain;
    uniform float exposure;
    uniform vec2 turn;
    uniform vec3 eye;
    uniform bool dressed;
    uniform highp sampler2DArray finishes;
    in vec3 dye,world,local;
    flat in float mat;
    uniform vec2 siteCode;
    layout(location=0) out vec4 color;
    layout(location=1) out vec4 code;
    void main(){
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      float sunlit=inSun(world)*exposure;
      vec2 uv=local.xy+local.z*vec2(.37,.61);
      vec3 g=texture(grain,uv*.021).rgb;
      float tex=.79+dot(g,vec3(.16,.14,.12));
      vec3 albedo=dye;
      float sheen=.025,roughness=.8;
      // A planar coordinate basis on each actual facade. Project along
      // the dominant local axis so the stone courses never run uphill.
      vec3 p=local;
      vec3 axis=abs(normalize(cross(dFdx(p),dFdy(p))));
      vec2 wall=vec2(axis.x>axis.y?p.y:p.x,-p.z);
      vec2 st=axis.z>.86?p.xy:wall;
      float layer=mat==1.?0.:mat==3.?3.:6.;
      st/=mat==1.?17.:mat==3.?13.:24.;
      vec2 sx=dFdx(st),sy=dFdy(st);
      vec3 dpdx=dFdx(world),dpdy=dFdy(world);
      if(dressed&&(mat==1.||mat==3.||mat==5.||mat==7.)){
        vec3 base=textureGrad(finishes,vec3(st,layer),sx,sy).rgb;
        vec2 bump=textureGrad(finishes,vec3(st,layer+1.),sx,sy).rg*2.-1.;
        vec3 arm=textureGrad(finishes,vec3(st,layer+2.),sx,sy).rgb;
        vec3 t=cross(dpdy,n)*sx.x+cross(n,dpdx)*sy.x;
        vec3 b=cross(dpdy,n)*sx.y+cross(n,dpdx)*sy.y;
        float inv=inversesqrt(max(1e-16,max(dot(t,t),dot(b,b))));
        float relief=mat==1.?.82:mat==5.?.09:.43;
        n=normalize(n+relief*inv*(t*bump.x-b*bump.y));
        float lum=dot(base,vec3(.255,.63,.115));
        if(mat==1.){
          albedo=mix(dye,base*vec3(.88,.937,1.026),.88)*(.65+.35*arm.r);
          if(axis.z<.89){
            // Unequal stone courses, with deeper seams and moss at water level.
            vec2 course=wall*vec2(.204,.353)+.11*(g.xy-.5);
            course.x+=.51*floor(course.y);
            vec2 edge=abs(fract(course)-.5);
            float seam=smoothstep(.397,.495,max(edge.x,edge.y));
            float block=textureLod(grain,(floor(course)+.5)/512.,0.).a;
            albedo*=.84+.29*block-.26*seam;
            albedo=mix(albedo,vec3(.202,.233,.119),.58*(1.-smoothstep(1.,6.,p.z+3.*g.r)));
          }
        }
        if(mat==3.)albedo=dye*(.51+1.44*lum)*(.76+.24*arm.r);
        if(mat==5.)albedo=dye*(.86+.29*lum+.15*(g.b-.5));
        if(mat==7.)albedo=mix(dye,base*1.38,.64)*(.79+.21*arm.r);
        roughness=arm.g;
      }else if(mat==1.&&abs(n.z)<.92){
        vec2 stone=wall*vec2(.21,.38);
        stone.x+=.47*floor(stone.y);
        tex*=.76+.24*smoothstep(.012,.089,min(fract(stone.x),fract(stone.y)));
      }else if(mat==2.){
        // Alternating barrel tiles and lap joints, filtered at regional zoom.
        vec2 courses=axis.x>axis.y?p.yx:p.xy;
        float ridge=courses.x*5.6;
        float scale=1.-smoothstep(1.25,4.,fwidth(ridge));
        float seam=1.-smoothstep(.05,.18,abs(fract(courses.y*.68)-.5));
        tex*=1.+scale*(.20*cos(ridge)-.24*seam+.14*(g.b-.5));
        n=normalize(n+.26*sin(ridge)*scale*vec3(turn.x,-turn.y,0.));
        albedo*=vec3(.91,.97,1.06)*(.88+.21*g.g);
        sheen=.235;
        roughness=.36;
      }else if(mat>=8.){
        // End grain, lap joints, stubble and compacted earth share the
        // map noise pyramid. Filter the narrow grooves at follow distance.
        float rough=dot(g-.5,vec3(.27,.31,.36));
        if(mat<10.){
          vec2 q=p.xy*vec2(mat==8.?.65:2.8,.24);
          float coverage=1.-smoothstep(.18,.68,fwidth(q.x));
          float joint=smoothstep(.4,.5,abs(fract(q.x+rough*.13)-.5));
          float fiber=texture(grain,q*vec2(.066,.009)).a-.5;
          tex*=1.+rough+coverage*(.47*fiber-.23*joint);
          if(mat==9.)tex*=.91+.12*cos(p.z*1.73);
        }else if(mat==10.){
          float foot=abs(p.x+.63*sin(.22*p.y)+1.7*rough);
          float worn=(1.-smoothstep(3.,7.4,foot))*smoothstep(.8,1.,axis.z);
          tex*=1.+rough+.24*(texture(grain,p.xy*.048).a-.5)+.155*worn;
          albedo+=vec3(.12,.082,.028);
        }else if(mat==11.){
          vec3 brush=texture(grain,p.xy*.14).gba-.5;
          albedo=mix(dye,vec3(.225,.267,.132),.28+.55*g.g+.24*brush.r);
          tex*=.94+rough+.27*(g.r-.46)+.37*brush.g+.24*brush.b;
        }else{
          tex*=1.+rough*.45+.091*sin(wall.x*2.62);
        }
      }
      float diffuse=max(0.,dot(n,axisZ));
      vec3 bounce=vec3(.284,.339,.429)+.086*n.z;
      int siteNumber=int(round(siteCode.x*255.))+256*int(round(siteCode.y*255.));
      if(siteNumber==206||siteNumber==81){
        bounce+=vec3(.094,.078,.064)*(.67+.33*n.z);
        if(mat==9.)albedo*=.87;
      }
      float edge=1.-smoothstep(0.,5.2,local.z+1.6*(g.g-.5));
      vec3 paint=albedo*tex*(bounce+sunlit*(.044+diffuse*1.17)*vec3(1.,.825,.61));
      float glint=pow(max(0.,dot(normalize(eye+axisZ),n)),mix(55.,11.,roughness));
      paint+=sheen*glint*sunlit*vec3(1.,.915,.777);
      paint*=1.-edge*(mat==10.?.1:.25);
      if(mat==4.){
        float ripple=texture(grain,local.xy*vec2(.013,.054)).g;
        paint=mix(paint,vec3(.085,.208,.192)+vec3(.12,.18,.235)*ripple,.76)*(.61+.49*sunlit);
      }
      color=vec4(aerial(paint+vec3(.012,.017,.027)),mat==4.?.12:0.);
      // A moat is water, not a target. Terrain and trees already own their depth.
      code=mat==4.?vec4(0.):vec4(siteCode,0.,1.);
    }`)
  gl.activeTexture(gl.TEXTURE13)
  const resolution=2048,shadows=shadowMap(gl,resolution)
  for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE)
  const cache=new Map()
  let storedBytes=0
  function mesh(s,distant){
    const id=2*s.id+Number(distant),key=s.size+':'+!!s.pending
    let item=cache.get(id)
    if(!item){
      item={vao:gl.createVertexArray(),vbo:gl.createBuffer(),bytes:0}
    }else{
      cache.delete(id)
    }
    cache.set(id,item)
    if(item.key===key)return item
    item.garden=[]
    const vertices=miniature({...s,distant},townLink.preview(s,s.pending),item.garden)
    gl.bindVertexArray(item.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,item.vbo)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    for(const [i,n,k] of [[0,3,0],[1,3,3],[2,1,6],[3,2,7]]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,k*4)
    }
    item.key=key
    item.count=vertices.length/9
    storedBytes+=vertices.byteLength-item.bytes
    item.bytes=vertices.byteLength
    return item
  }
  // A cell index keeps grading constant-time per terrain vertex.
  gl.activeTexture(gl.TEXTURE14)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,440,280)
  const pads=new Float32Array(440*280*4)
  let visible=[],box,axes,padKey='',grading=false,castWeight=0,heightGain=0,air
  // The same terrain probes used by the ground pass, once per map object.
  function daylight(x,y,z){
    const [sx,sy,sz]=axes[2]
    let shade=0
    for(let i=1;i<=8;i++){
      const t=.112*i*i, u=x+sx*t,v=y-sy*t
      if(u<0||v<0||u>=440||v>=280)continue
      const h=clamp((heightGain*surface.height(u,v)-z-t*sz-.012)/(.073+.038*t),0,1)
      shade=Math.max(shade,h*h*(3-2*h))
      if(shade===1)break
    }
    return 1-shade
  }
  function uniforms(program){
    const loc=k=>gl.getUniformLocation(program,k)
    gl.uniform1f(loc('castWeight'),castWeight)
    gl.uniform2fv(loc('air'),air)
    gl.uniform4fv(loc('lightBox'),box)
    gl.uniform1i(loc('silhouettes'),13)
    axes.forEach((axis,i)=>gl.uniform3fv(loc(['axisX','axisY','axisZ'][i]),axis))
    gl.uniform1i(loc('sitePads'),14)
    gl.uniform1i(loc('grading'),+grading)
  }
  function draw(program,vp){
    gl.useProgram(program)
    uniforms(program)
    if(vp){
      gl.uniformMatrix4fv(gl.getUniformLocation(program,'vp'),false,vp)
      gl.uniform1i(gl.getUniformLocation(program,'grain'),9)
      gl.uniform1i(gl.getUniformLocation(program,'finishes'),12)
      gl.uniform1i(gl.getUniformLocation(program,'dressed'),+dressed)
      gl.uniform3f(gl.getUniformLocation(program,'eye'),-640*vp[2],-640*vp[6],-640*vp[10])
    }
    for(const {site:s,z,item} of visible){
      gl.bindVertexArray(item.vao)
      gl.uniform3f(gl.getUniformLocation(program,'anchor'),s.x,280-s.y,z)
      if(vp)gl.uniform2f(gl.getUniformLocation(program,'siteCode'),(s.id&255)/255,(s.id>>8)/255)
      if(vp)gl.uniform1f(gl.getUniformLocation(program,'exposure'),daylight(s.x,s.y,z+.11*s.scale))
      gl.uniform1f(gl.getUniformLocation(program,'modelScale'),s.scale)
      gl.uniform2f(gl.getUniformLocation(program,'turn'),Math.cos(s.turn*Math.PI/2),Math.sin(s.turn*Math.PI/2))
      gl.drawArrays(gl.TRIANGLES,0,item.count)
    }
  }
  function foundation(site){
    const {x,y,type,turn,scale}=site,t=settlementGrowth.resolve(site).tier
    const r=scale*(type<3?[0,.39,.678,.745,.81][t]:type===3?[0,.41,.5,.57,.65][t]:type===4?[0,.26,.37,.48][t]:.28)
    // A gate-side apron carries the approach without levelling the far bank.
    const shift=type<3?[0,0,.091,.042,0][t]*scale:0
    return {r,px:x+[0,-shift,0,shift][turn],py:y+[shift,0,-shift,0][turn]}
  }
  function prepare(enabled,cx,cy,centerZ,dist,gain,sun,project,overseas,region){
    air=[1/dist,region]
    visible=[]
    if(enabled)for(const site of roster){
      if(!!site.chart!==overseas)continue
      const {x,y,type}=site
      const z=type===5||overseas?0:surface.height(x,y)*gain
      const [u,v]=project(x,y,z)
      const scale=innerWidth*25/(36*dist)
      if(u<-2*scale||v<-2*scale||u>innerWidth+2*scale||v>innerHeight+2*scale)continue
      // Stagger the last few pixels of roof detail between neighbouring
      // sites. A single wheel tick no longer rebuilds the entire province.
      const threshold=25+(site.id*17%11)
      visible.push({site,z,...foundation(site),item:mesh(site,scale*site.scale<threshold)})
    }
    // Mesh hits move to the back. Retain both zoom levels within a bounded
    // VBO budget, never evicting one of this frame's active meshes.
    for(const [id,item] of cache){
      if(storedBytes<=48*1024*1024||cache.size<=visible.length)break
      storedBytes-=item.bytes
      gl.deleteBuffer(item.vbo);gl.deleteVertexArray(item.vao);cache.delete(id)
    }
    grading=!overseas&&!!enabled
    // Grading belongs to the survey, not to the camera's visible list.
    // Culling a keep must not invalidate the 440 x 280 foundation texture.
    const stamp=grading&&[gain,...surface.window,...roster.map(s=>s.size)].join(',')
    if(grading&&stamp!==padKey){
      pads.fill(0)
      for(const site of roster){
        if(site.chart||site.type===5)continue
        const {px:x,py:y,r}=foundation(site),z=surface.height(site.x,site.y)*gain
        for(let j=Math.floor(y-1.5);j<=y+1.5;j++)for(let i=Math.floor(x-1.5);i<=x+1.5;i++){
          const k=4*(j*440+i)
          if(pads[k+3]&&Math.hypot(i+.5-x,j+.5-y)-r>=Math.hypot(i+.5-pads[k],j+.5-pads[k+1])-pads[k+3])continue
          pads.set([x,y,z,r],k)
        }
      }
      gl.activeTexture(gl.TEXTURE14)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,440,280,gl.RGBA,gl.FLOAT,pads)
      padKey=stamp
    }
    const [x,y,h]=sun,l=Math.hypot(x,y)
    axes=[[y/l,-x/l,0],[x*h/l,y*h/l,-l],sun]
    heightGain=overseas?0:gain
    castWeight=clamp((33-dist)/16,0,1)
    box=[cx,280-cy,centerZ,castWeight?1/Math.max(1.35,dist*.95):0]
    // Stabilise both shadow axes in light space, including when following
    // a horse across a slope. The view and the depth pass keep one basis.
    if(box[3])for(const axis of axes.slice(0,2)){
      const texel=2/(resolution*box[3])
      const d=axis.reduce((n,v,i)=>n+v*box[i],0)
      const delta=Math.round(d/texel)*texel-d
      for(let i=0;i<3;i++)box[i]+=axis[i]*delta
    }
    canvas.dataset.buildings=visible.map(v=>v.site.id).join(',')
  }
  function cast(foliage){
    if(!visible.length&&!foliage)box[3]=0
    if(!box[3])return
    gl.enable(gl.DEPTH_TEST)
    shadows.draw(()=>{
      if(visible.length)draw(caster)
      if(foliage)foliage(axes)
    })
  }
  function clear(x,y){
    return visible.some(({site,r,px,py})=>{
      const dx=x-px,dy=y-py
      const gate=[dy,-dx,-dy,dx][site.turn]
      const lateral=site.turn%2?dy:dx
      return Math.max(Math.abs(dx),Math.abs(dy))<r+.105||
        (gate>0&&gate<r+.42&&Math.abs(lateral)<.2)
    })
  }
  // Write an ID only where a miniature actually passes the scene depth test.
  // Detach before water composition so the target can be resized independently.
  const ids=gl.createRenderbuffer(),reader=gl.createFramebuffer()
  const blank=new Float32Array(4),pixel=new Uint8Array(4)
  let width=0,height=0
  function paint(vp){
    if(!visible.length)return
    if(width!==canvas.width||height!==canvas.height){
      width=canvas.width;height=canvas.height
      gl.bindRenderbuffer(gl.RENDERBUFFER,ids)
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,width,height)
      gl.bindRenderbuffer(gl.RENDERBUFFER,null)
      const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reader)
      gl.framebufferRenderbuffer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ids)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous)
    }
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.RENDERBUFFER,ids)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
    gl.clearBufferfv(gl.COLOR,1,blank)
    draw(main,vp)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0])
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.RENDERBUFFER,null)
  }
  function pick(x,y){
    if(!visible.length||x<0||y<0||x>=innerWidth||y>=innerHeight)return
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reader)
    gl.readPixels(Math.floor(x*width/innerWidth),height-1-Math.floor(y*height/innerHeight),
      1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    return roster[pixel[0]+256*pixel[1]-1]
  }
  // CPU counterpart of grade() for picking and the player's contact point.
  function ground(x,y,gain){
    const u=x*36-.5,v=y*36-.5,i=Math.floor(u),j=Math.floor(v)
    const sample=(a,b)=>surface.height((i+a+.5)/36,(j+b+.5)/36)
    const mix=(a,b,f)=>a+(b-a)*f
    const smooth=f=>{f=clamp(f,0,1);return f*f*(3-2*f)}
    const z=gain*mix(mix(sample(0,0),sample(1,0),u-i),mix(sample(0,1),sample(1,1),u-i),v-j)
    if(!grading||!surface.dry(x,y))return z
    const k=4*(Math.floor(y)*440+Math.floor(x)),r=pads[k+3]
    if(!r)return z
    const d=Math.hypot(Math.max(0,Math.abs(x-pads[k])-r+.08),Math.max(0,Math.abs(y-pads[k+1])-r+.08))-.114
    const bank=smooth(d/.14)*(1-smooth(z/Math.max(.005,pads[k+2]*.5)))
    return mix(z,pads[k+2],(1-smooth(d/.54))*(1-bank))
  }
  function gardens(emit){
    for(const {site:s,z,item} of visible){
      const c=Math.cos(s.turn*Math.PI/2),d=Math.sin(s.turn*Math.PI/2),f=.01*s.scale
      for(const p of item.garden){
        emit(s.x+(p.x*c-p.y*d)*f,s.y+(p.x*d+p.y*c)*f,z+p.z*f,p.h*f,p.k,p.rgb)
      }
    }
  }
  return {prepare,cast,daylight,uniforms,clear,pick,ground,paint,dressed,gardens,
    get kiyosuVisible(){return visible.some(({site})=>site.id===81||site.id===206)}}
}

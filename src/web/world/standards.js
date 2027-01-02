// Painted fabric standards are shared by faction, independent of camera zoom.
const flagCache=new Map()
function standardCloth(site){
  const {color,mark}=site.emblem, key=color+mark
  if(mapHud&&!mapHud.paper&&mark==='flower')return mapHud.pieces.oda
  if(flagCache.has(key))return flagCache.get(key)
  const cloth=document.createElement('canvas')
  cloth.width=120;cloth.height=160
  const p=cloth.getContext('2d'), bright=(color>>16)>185
  p.scale(4,4)
  p.fillStyle='#'+color.toString(16).padStart(6,'0')
  p.fillRect(0,0,30,40)
  const silk=p.createLinearGradient(0,0,30,3)
  for(const [at,c] of [[0,'#1e0d0466'],[.18,'#fff9d72c'],[.48,'#ffe8bb0a'],[.81,'#190d131c'],[1,'#ffc47650']])silk.addColorStop(at,c)
  p.fillStyle=silk;p.fillRect(0,0,30,40)
  for(let y=0;y<40;y+=.75){p.fillStyle='#0000000b';p.fillRect(0,y,30,.22)}
  p.strokeStyle='#ffe5ac60';p.lineWidth=.36;p.strokeRect(1,1,28,38)
  p.translate(15,20)
  paintCrest(p,mark,bright?'#211611':'#ffedbf')
  flagCache.set(key,cloth)
  return cloth
}
function paintCrest(p,mark,ink){
  p.fillStyle=p.strokeStyle=ink
  p.lineWidth=1.4
  function circle(x,y,r,open=false){
    p.beginPath();p.arc(x,y,r,0,2*Math.PI);open?p.stroke():p.fill()
  }
  function poly(...points){
    p.beginPath()
    for(let j=0;j<points.length;j+=2)p.lineTo(points[j],points[j+1])
    p.closePath();p.fill()
  }
  function radial(n,fn){
    p.save()
    for(let j=0;j<n;j++){fn();p.rotate(Math.PI*2/n)}
    p.restore()
  }
  switch(mark){
    case 'aoi':
      // Three heart-shaped leaves, with space left between the stems.
      p.save();p.lineWidth=1.2;circle(0,0,10.8,true)
      radial(3,()=>{
        p.beginPath();p.moveTo(0,-.9)
        p.bezierCurveTo(-8.9,-6.7,-3.9,-10.7,0,-7.9)
        p.bezierCurveTo(3.9,-10.7,8.9,-6.7,0,-.9)
        p.closePath();p.fill()
      })
      p.restore();break
    case 'mokko':
      // Five lobes around the central karahana. Keep the ground visible
      // through the outline and between petals, even on the reverse side.
      p.save()
      p.lineWidth=1.45
      p.beginPath()
      p.moveTo(-4.7,-6.47)
      for(let i=0;i<5;i++){
        p.bezierCurveTo(-3.7,-12.8,3.7,-12.8,4.7,-6.47)
        p.rotate(2*Math.PI/5)
      }
      p.closePath();p.stroke()
      radial(5,()=>{
        p.beginPath();p.moveTo(-.75,-2.2)
        p.bezierCurveTo(-5.6,-6.8,-1.9,-9.3,0,-7.65)
        p.bezierCurveTo(1.9,-9.3,5.6,-6.8,.75,-2.2)
        p.closePath();p.fill()
      })
      circle(0,0,1.6)
      p.restore();break
    case 'diamonds':case 'diamond':
      for(const x of [-1,1])for(const y of [-1,1]){
        p.save();p.translate(x*5.6,y*4.5);poly(-5,0,0,-4.1,5,0,0,4.1);p.restore()
      }break
    case 'triad':
      for(const [x,y] of [[0,-10],[-5.6,0],[5.6,0]])poly(x,y,x-5.6,y+9.8,x+5.6,y+9.8)
      break
    case 'stars':p.fillRect(-11,-9,22,2.5);circle(0,-2,3.6);circle(-4,5,3.6);circle(4,5,3.6);break
    case 'bars':circle(0,0,10,true);for(const y of [-5,1])p.fillRect(-8,y,16,4);break
    case 'cross':circle(0,0,10,true);p.fillRect(-1.6,-10,3.2,20);p.fillRect(-10,-1.6,20,3.2);break
    case 'shop':
      poly(-11,-3,-7,-9,7,-9,11,-3);p.fillRect(-10,-2,20,2)
      for(const x of [-8,-3,1,6])p.fillRect(x,1,2,7)
      p.fillRect(-10,8,20,1.5);break
    case 'waves':
      for(let i=0;i<3;i++){p.beginPath();p.arc(0,i*4-7,10,.12*Math.PI,.88*Math.PI);p.stroke()}
      poly(-7,-3,0,-10,0,-3);poly(1,-3,1,-8,7,-3);break
    case 'star':radial(4,()=>poly(0,-12,4,-3,0,0,-5,-2));circle(0,0,10,true);break
    case 'rings':circle(0,0,10,true);radial(3,()=>circle(0,-4,4,true));break
    case 'fan':radial(3,()=>{circle(0,-6,4);poly(-3,-8,2,-3,-8,1)});break
    default:
      radial(mark==='flower'?5:8,()=>{circle(0,-6.4,4.1,true);poly(-1.9,-6.6,0,-9,1.9,-6.6,0,-3)})
      circle(0,0,2.2)
  }
}
function flagIcon(site){return standardCloth(site).toDataURL()}

// Rasterize the whole banner once. A rider passing underneath fades one
// sprite, so glyphs and their blurred shadows never change rendering paths.
const nameSprites=new Map()
function nameSprite(s,font,width,fw,fh,far,active,ratio){
  const key=[s.id,s.type,s.size,s.name,s.emblem.mark,font,fw,fh,far,active,ratio].join('/')
  if(nameSprites.has(key))return nameSprites.get(key)
  const image=document.createElement('canvas')
  const pad=16,top=Math.ceil(fh/2)+pad
  image.width=Math.ceil((width+pad*3)*ratio)
  image.height=Math.ceil(top*2*ratio)
  const ctx=image.getContext('2d')
  ctx.scale(ratio,ratio)
  ctx.translate(pad,top)
  ctx.font=font
  if(mapHud?.paper){
    mapHud.paper.caption(ctx,s,width,fh,active)
    return cacheName()
  }
  const band=ctx.createLinearGradient(-5,0,width+20,0)
  band.addColorStop(0,'#0c0a0b00');band.addColorStop(.27,'#0c0b0bcc')
  band.addColorStop(.78,'#100e11af');band.addColorStop(1,'#100e1100')
  ctx.fillStyle=band;ctx.fillRect(-5,-fh*.34,width+25,fh*.68)
  ctx.shadowBlur=4;ctx.shadowColor='#09070a';ctx.shadowOffsetY=1
  ctx.fillStyle=active?'#ffda90':'#fff4da'
  if(far)ctx.translate(-20,0)
  else if(mapHud){
    ctx.drawImage(mapHud.pieces.eye,-5,-6,18,13)
  }
  else{
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(7,-8,14,0);ctx.quadraticCurveTo(7,8,0,0);ctx.fill()
    ctx.fillStyle='#231c18';ctx.beginPath();ctx.arc(7,-.6,3,0,Math.PI*2);ctx.fill()
  }
  ctx.drawImage(standardCloth(s),20,Math.round(-fh/2),fw,fh)
  ctx.textBaseline='middle';ctx.lineWidth=2.5;ctx.strokeStyle='#120d0bbd'
  ctx.strokeText(s.name,26+fw,1)
  ctx.fillStyle=active?'#ffdc92':'#fff7e6';ctx.fillText(s.name,26+fw,1)
  return cacheName()
  function cacheName(){
    const sprite={image,pad,top}
    if(nameSprites.size>=144)nameSprites.delete(nameSprites.keys().next().value)
    nameSprites.set(key,sprite)
    return sprite
  }
}

function nameFlags(roster,project,zAt,dist,selected,hover,actor){
  const unit=innerWidth*25/(36*dist)
  const points=[],hits=[],hud=Array.from(document.querySelectorAll('details[open] section,#directory summary,#commands,#tools,#era,#compass,#journey,.hudGroup,#travelInfo,#mapHud .personal,#mapHud .missionSlip,.courier,.littleMap'))
    .map(el=>el.getBoundingClientRect()).filter(b=>b.width)
  // Nearby banners are placed against the map alone. Screen furniture and
  // the moving traveller must not push them into another slot on each frame.
  const local=unit>=22&&!selected&&!roster[0]?.chart
  const occupied=local?[]:hud.slice()
  const margin=local?180:0
  const overlaps=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
  for(const s of roster){
    const z=zAt(s), [x,y]=project(s.x,s.y,z+.11*s.scale)
    if(x<-10-margin||x>innerWidth+10+margin||y< -margin||y>innerHeight+margin)continue
    const importance=(s===selected?1000:0)+s.size+(s.type<3?6:0)
    points.push({s,x,y,importance})
  }
  points.sort((a,b)=>b.importance-a.importance||a.s.id-b.s.id)
  const far=unit<9
  pen.save()
  for(const {s,x,y} of points){
    if(unit>16&&canvas.dataset.buildings)continue
    if(x<-10||x>innerWidth+10||y<0||y>innerHeight)continue
    const w=far?s.type<3?7:5:10
    pen.save();pen.translate(x,y)
    pen.shadowBlur=3;pen.shadowColor='#0b0503'
    pen.fillStyle='#'+s.emblem.color.toString(16).padStart(6,'0')
    pen.beginPath()
    if(s.type===3)pen.arc(0,0,w*.49,0,Math.PI*2)
    else{
      pen.moveTo(-w*.48,-w*.62);pen.lineTo(w*.48,-w*.62)
      pen.lineTo(w*.48,w*.3);pen.lineTo(0,w*.66);pen.lineTo(-w*.48,w*.3);pen.closePath()
    }
    pen.strokeStyle='#21150e';pen.lineWidth=2;pen.stroke();pen.fill()
    pen.strokeStyle=s.id===hover?'#fff':'#f6d38d';pen.lineWidth=.65;pen.stroke()
    pen.restore()
    hits.push({s,x,y})
  }
  const plates=[]
  for(const {s,x,y} of points){
    // Hover must never alter candidate order, collision rules or hit rectangles.
    // Otherwise the plate jumps away from the very pointer that selected it.
    const pinned=s===selected,active=pinned||s.id===hover
    if(far&&!pinned&&!s.chart&&(s.size<18||s.type>=3||plates.length>=12))continue
    const nativeHud=mapHud&&!pinned&&innerWidth>=1400&&!far&&unit>=22
    const paper=mapHud?.paper
    const grade=pinned?clamp(innerWidth*.021,18,34):nativeHud?s.type<3?20:18:far?14:unit<22?14:s.type<3?18:16
    const level=paper?.tier(s)
    const base=paper&&!pinned?clamp(grade*innerWidth/1390,14,grade):grade
    const size=paper?paper.letterSize(base,level):base
    const baseHeight=pinned?size*2.25:nativeHud?s.type<3?59:45:far?24:unit<22?28:s.type<3?40:33
    const fw=Math.round(baseHeight*.74)
    const font=size+'px KaiTi,STKaiti,SimSun,serif'
    pen.font=font
    const textWidth=pen.measureText(s.name).width
    const [width,fh]=paper?paper.measure(textWidth,size,level):[textWidth+fw+(far?11:33),baseHeight]
    const lift=Math.min(innerHeight*.31,unit*s.scale*(s.type<3?.64:.45))
    const above=y-lift-fh*.68-(far?9:0)
    const ty=local&&!paper?above:Math.max(fh/2+8,above)
    const candidates=[[x-width*.5,ty],[x+12,y],[x-width-12,y],[x-width*.5,y+lift+fh*.66]]
    if(far)for(const dy of [-46,46,-72,72])for(const dx of [0,39,-39])
      candidates.push([x-width*.5+dx,y+dy])
    for(const [u,v] of candidates){
      const a=local&&!paper?u:Math.max(6,Math.min(innerWidth-width-6,u))
      const b={left:a-4,right:a+width+4,top:v-fh/2-3,bottom:v+fh/2+3}
      if((!local||paper)&&(b.top<0||b.bottom>innerHeight-2))continue
      if(occupied.some(o=>overlaps(o,b)))continue
      if(!pinned&&points.some(pt=>pt.s!==s&&pt.x>b.left-6&&pt.x<b.right+6&&pt.y>b.top-6&&pt.y<b.bottom+6))continue
      occupied.push(b)
      if(local&&(x<0||x>innerWidth||y<0||y>innerHeight||b.right<0||b.left>innerWidth||
        b.bottom<0||b.top>innerHeight||hud.some(o=>overlaps(o,b))))break
      plates.push({...b,s})
      if(far&&Math.abs(v-y)>40){
        pen.lineWidth=1.3;pen.strokeStyle='#23180bd9'
        pen.beginPath();pen.moveTo(x,y);pen.lineTo(a+fw*.5,v);pen.stroke()
        pen.lineWidth=.7;pen.strokeStyle='#f8daa0';pen.stroke()
      }
      pen.save();pen.translate(Math.round(a),Math.round(v))
      if(actor){
        const gap=Math.hypot(Math.max(0,b.left-actor.x,actor.x-b.right),
                             Math.max(0,b.top-actor.y,actor.head-b.bottom))
        const tag=actor.plate
        const clearance=tag?Math.hypot(Math.max(0,b.left-tag.right,tag.left-b.right),
                                       Math.max(0,b.top-tag.bottom,tag.top-b.bottom)):Infinity
        const t=Math.min(1,gap/25,clearance/20)
        pen.globalAlpha=.2+.8*t*t*(3-2*t)
      }
      const ratio=overlay.width/innerWidth
      const {image,pad,top}=nameSprite(s,font,width,fw,fh,far,active,ratio)
      pen.drawImage(image,-pad,-top,image.width/ratio,image.height/ratio)
      pen.restore()
      break
    }
  }
  pen.restore()
  overlay.dataset.flags=plates.map(b=>b.s.id).join(',')
  overlay.dataset.rects=JSON.stringify(plates.map(b=>[b.s.id,b.left,b.top,b.right,b.bottom]))
  overlay.dataset.markers=hits.length
  return (u,v)=>{
    const plate=plates.find(b=>u>=b.left&&u<=b.right&&v>=b.top&&v<=b.bottom)
    if(plate)return plate.s
    let best=10,target
    for(const {s,x,y} of hits){
      const d=Math.hypot(x-u,y-v)
      if(d<best){best=d;target=s}
    }
    return target
  }
}

// The overseas ports use the two supplied consecutive sheets in their own coordinates.
async function southSeas(gl){
  const images=await Promise.all(__CHARTS__.map(async uri=>{
    const image=new Image();image.src=uri;await image.decode();return image
  }))
  // The mainland canopy owns unit 15. The water pass rebinds its own
  // noise texture on 12 after we finish drawing the overseas chart.
  const chart=gl.createTexture()
  gl.activeTexture(gl.TEXTURE12)
  gl.bindTexture(gl.TEXTURE_2D,chart)
  gl.texStorage2D(gl.TEXTURE_2D,12,gl.RGBA8,1920,2928)
  images.forEach((image,i)=>gl.texSubImage2D(gl.TEXTURE_2D,0,0,1464*i,gl.RGBA,gl.UNSIGNED_BYTE,image))
  gl.generateMipmap(gl.TEXTURE_2D)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  const program=createProgram(gl,`
    uniform mat4 vp;
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID&1,gl_VertexID>>1);
      vec2 p=uv*vec2(1920.,2928.)/72.;
      gl_Position=vp*vec4(p.x,280.-p.y,0.,1.);
    }`,`
    uniform highp sampler2D chart;
    in vec2 uv;out vec4 color;
    void main(){color=vec4(texture(chart,uv).rgb,0.);}
  `)
  const vao=gl.createVertexArray()
  return vp=>{
    gl.activeTexture(gl.TEXTURE12)
    gl.bindTexture(gl.TEXTURE_2D,chart)
    gl.useProgram(program);gl.bindVertexArray(vao)
    gl.uniformMatrix4fv(gl.getUniformLocation(program,'vp'),false,vp)
    gl.uniform1i(gl.getUniformLocation(program,'chart'),12)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
}

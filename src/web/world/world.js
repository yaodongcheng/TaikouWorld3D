import {createGridPlanner} from '@astra/engine/navigation'
import {createHeightField} from '@astra/engine/terrain'
import {createResourcePool} from '@astra/engine/resources'
import {createWaveField,waterSurfaceGLSL} from '@astra/engine/water'
import * as environment from '@astra/engine/environment'
import {turnTowards} from '@astra/engine/motion'
import {orbitCamera, sunDirection, frameLoop} from '@astra/engine/core'
import {createProgram,noiseTexture,waterPass,shadowMap} from '@astra/engine/webgl'

const meta = __META__
const owari=!!meta.owariHash&&(meta.owariPlay||new URLSearchParams(location.search).get('owari')==='1')
const $ = id => document.getElementById(id)
const canvas = $('map'), overlay = $('marks'), pen = overlay.getContext('2d')
const gl = canvas.getContext('webgl2', {alpha:false,antialias:false})
const [w,h] = meta.size, pixels = w*h, rad = Math.PI/180
const presets = [
  ['全日本',220,140,317,90], ['尾张三河',239,187,31,54],
  ['琵琶湖',224,178,23,50], ['富士山',10449/36,6968/36,23,35],
  ['濑户内海',159,191,50,48], ['九州',70,216,66,57], ['关东水网',321,184,32,71],
  ['山海近景',163,185,9.4,39], ['美浓山林',237,179,9.5,34], ['城下町',240.5,184.5,2,33],
  ['南海图',13.33,20.33,46,90], ['尾张',241.6,186.4,9.5,38],
  ['清洲城町',240.5,185.92,4.45,42]
]
const clamp = (v,min,max)=>Math.max(min,Math.min(max,v))
async function start(){
  if(!gl) throw Error('浏览器不支持 WebGL 2')
  $('debugPath').checked=new URLSearchParams(location.search).get('debug')==='1'
  if(owari){
    document.body.classList.add('owari')
    meta.atlas=meta.atlas.map(s=>s.id===82?{...s,owner:'今川家'}:s)
  }else mapHud=await loadMapHud()
  const program=createProgram(gl,vertex,fragment)
  gl.useProgram(program)
  const loc=k=>gl.getUniformLocation(program,k)
  async function unpack(encoded){
    const compressed=Uint8Array.from(atob(encoded), c=>c.charCodeAt(0))
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const data=await unpack('__FIELDS__')
  const strokes=(await unpack('__MAINROADS__')).subarray(64)
  const mainRoads=strokes.subarray(0,3960*2520)
  if(data.length!==pixels*9) throw Error('地形数据长度异常')
  const reference=new Image()
  reference.src='__REFERENCE__'
  await reference.decode()
  function texture(unit,internal,format,src,width=w,height=h){
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D,0,internal,width,height,0,format,gl.UNSIGNED_BYTE,src)
  }
  for(let i=0;i<3;i++) texture(i,gl.RG8,gl.RG,data.subarray(i*pixels*2,(i+1)*pixels*2))
  // Separate channels keep route class stable across reference heights.
  const flags=data.subarray(6*pixels)
  for(let i=0;i<flags.length;i+=3){
    const route=flags[i]
    flags[i]=route&1?255:0
    flags[i+1]*=255
    flags[i+2]=route&2?255:0
  }
  texture(4,gl.RGBA8,gl.RGBA,reference)
  gl.uniform1i(loc('marks'),3)
  gl.uniform1i(loc('reference'),4)
  gl.uniform1f(loc('sea'),meta.water)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.DITHER)
  gl.clearColor(.109,.281,.349,0)
  // All tiles in a frame share a stride and the same edge vertices.
  // Astra's grid splits at the NE/SW edge. Reverse winding for south-positive Y.
  // Elevations stay GPU-resident, shared by the shadow and terrain samples.
  const {indices}=createHeightField({columns:101,rows:101,height:()=>0})
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i];indices[i]=indices[i+1];indices[i+1]=a
  }
  const terrainVAO=gl.createVertexArray()
  gl.bindVertexArray(terrainVAO)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
  let preset=0, cx,cy,pitch,yaw,radius, camera, field, gain, drag, nativeView=false, overseas=false, pickFlag=()=>{}, hover, fitEntry,routeView=false
  const loop=frameLoop(render)
  const updateSurface=await surfaceTextures(gl,loc,loop.request)
  // Share the planning survey with the riverbed material. Filter the
  // visual edge on the GPU without changing the navigable cells.
  const currents=await loadCurrents()
  // Keep marine currents separate from the high-resolution bank field.
  const ink=strokes.subarray(mainRoads.length),marks=new Uint8Array(mainRoads.length*4)
  for(let k=0;k<mainRoads.length;k++){
    marks[k*4]=ink[k*2]
    marks[k*4+1]=ink[k*2+1]
    if(isFord(updateSurface.terrain,mainRoads,k))marks[k*4+2]=255
  }
  waterBanks(updateSurface.terrain,marks,3960)
  texture(3,gl.RGBA8,gl.RGBA,marks,3960,2520)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.activeTexture(gl.TEXTURE9)
  const grain=noiseTexture(gl,7947)
  gl.uniform1i(loc('grain'),9)
  const desk=settlementDesk(loop.request,s=>reset(9,s))
  let previousMap,spinning=false,spinTime=0
  function siteRadius(site){
    const tier=settlementGrowth.resolve(site).tier
    return site.scale*(site.type<3?[0,.48,.735,.84,.95][tier]:site.type===3?
      [0,.49,.61,.74,.85][tier]:site.type===5?.55:.51)
  }
  function spin(on){
    spinning=on;spinTime=0
    $('rotateSite').setAttribute('aria-pressed',String(on))
    $('rotateSite').querySelector('span').textContent=on?'停止环绕':'环绕观察'
    loop.request()
  }
  function fold(on){
    document.body.classList.toggle('folded',on)
    $('foldSite').setAttribute('aria-expanded',String(!on))
    $('foldSite').setAttribute('aria-label',on?'展开据点说明':'收起据点说明')
    $('foldSite').textContent=on?'▶':'◀'
    loop.request()
  }
  $('foldSite').onclick=()=>fold(!document.body.classList.contains('folded'))
  $('rotateSite').onclick=()=>spin(!spinning)
  $('planSite').onclick=()=>{
    spin(false)
    if(pitch>89)reset(9)
    else $('top').click()
  }
  $('returnMap').onclick=leaveSite
  $('deselect').onclick=()=>{desk.show(null);loop.request()}
  function leaveSite(){
    const v=previousMap
    if(!v)return
    reset(v.preset)
    ;({cx,cy,yaw,pitch,radius,routeView,nativeView}=v)
    $('field').value=v.field
    $('models').checked=v.models
    $('art').checked=v.art
    $('location').textContent=v.location
    if(v.following)travel.resumeFollow()
    if(routeView)$('location').textContent='尾张 · 三河'
    loop.request()
  }
  const cast=await mapCast(gl,!mapHud&&!owari)
  const table=sandTable(gl,desk.roster,updateSurface,!!cast)
  const chart=await southSeas(gl)
  const trees=woodland(gl,updateSurface,table,mainRoads)
  const water=waterPass(gl,{...currents,grain,unit:10})
  // water.begin rebinds unit 10 to its scene on resize. Unit 11 is shared
  // sequentially by waves, the marine compositor and the traveller palette.
  const waves=createWaveField(gl,createProgram,{unit:11,period:3.25,spread:1.06,seed:689})
  const travel=campaign(gl,cast,updateSurface.terrain,flags,mainRoads,desk,loop.request,(actor,close)=>{
    releaseKeys()
    if(!playable()||preset===9){
      reset(11)
      pitch=44
    }
    // A new order recentres the view without undoing the player's orbit.
    // At atlas scales return to a distance at which the route is legible.
    if(close||radius>30){
      if(owari&&close==='sortie'){
        radius=2.85
        pitch=38
        yaw=-78
      }else radius=Math.min(radius,close?(owari?2.35:3.7):9.5)
      if(preset!==11){
        preset=11
        $('location').textContent='旅人'
        document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',false))
      }
    }
    cx=actor.x;cy=actor.y
    hover=undefined
    loop.request()
  })
  const ground=(x,y)=>table.ground(x,y,gain)
  const playable=()=>!overseas&&!nativeView&&field===2&&!$('art').checked
  let lastDraw=0, waterView, elapsed=0, advancing=false
  function present(now){
    const active=waterView.amount>.001&&$('flow').checked&&!document.hidden
    if(active&&advancing)elapsed+=Math.min(.18,(now-lastDraw)*.001)
    advancing=active
    water.draw({...waterView,time:active?elapsed:0})
    labels(true)
    lastDraw=now
    if(spinning||keys.size||owari&&travel.moving||travel.focus&&travel.moving&&playable())loop.request()
    else if(active||travel.moving&&playable())motion.request()
  }
  const motion=frameLoop(now=>{
    if(loop.pending||document.hidden||!$('interior').hidden)return
    if(now-lastDraw<31){motion.request();return}
    if(waterView.amount>.001&&$('flow').checked&&radius<58){
      loop.request()
      return
    }
    // Detached travel can reuse the cached landscape between water frames.
    if(!owari&&travel.moving&&playable())travel.tick(now)
    present(now)
  })
  document.addEventListener('visibilitychange',()=>{releaseKeys();travel.stopClock();if(!document.hidden)loop.request()})
  $('enter').addEventListener('click',()=>{releaseKeys();travel.stopClock()})
  const read=(x,y,layer=field)=>{
    if(layer===2)return meta.water+updateSurface.height(x,y)
    const k=2*(layer*pixels+clamp(Math.floor(y*5),0,h-1)*w+clamp(Math.floor(x*5),0,w-1))
    return (data[k]*256+data[k+1])/65535
  }
  function reset(i,site=desk.selected){
    mapHud?.close()
    if(i===9&&preset!==9){
      previousMap={preset,cx,cy,pitch,yaw,radius,routeView,nativeView,following:!!travel.focus,
        location:$('location').textContent,field:$('field').value,models:$('models').checked,art:$('art').checked}
    }else if(i!==9)previousMap=null
    document.body.classList.toggle('observing',i===9)
    fold(false)
    spin(false)
    releaseKeys()
    travel.detach()
    nativeView=false
    routeView=false
    overseas=i===10||i===9&&!!site.chart
    hover=undefined
    $('views').open=false
    $('location').textContent=presets[i][0]
    preset=i
    ;[,cx,cy,radius,pitch]=presets[i]
    yaw=i===11?-73:i===12?-31:-90
    fitEntry=i===9&&!overseas
    desk.show(i===9?site:null)
    $('depart').disabled=overseas
    if(i===9){
      $('panel').open=false
      $('commands').scrollTop=0
      cx=site.x;cy=site.y
      radius=overseas?4.5:siteRadius(site)*3.7
      yaw=-66-site.turn*90
      pitch=overseas?56:site.type<3?37:43
      $('field').value='2'
      $('models').checked=true
      $('art').checked=false
    }
    if(overseas||i===11||i===12){
      $('field').value='2';$('art').checked=false;$('models').checked=true
    }
    for(const id of ['field','art','relief','water','woods','ways','roads','native','flow','gain'])
      $(id).disabled=overseas
    document.querySelectorAll('nav button').forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
    loop.request()
  }
  $('route').onclick=()=>{
    reset(11)
    routeView=true
    cx=244.45;cy=188.85;radius=13.6;pitch=64;yaw=-90
    desk.show(null)
    $('location').textContent='尾张 · 三河'
  }
  $('home').onclick=()=>reset(0)
  $('panel').ontoggle=$('views').ontoggle=$('estate').ontoggle=$('directory').ontoggle=function(){
    if(this.open){
      for(const id of ['panel','views','estate','directory'])if($(id)!==this)$(id).open=false
      if(this.id==='directory'){$('find').focus();$('find').select()}
    }
    loop.request()
  }
  presets.forEach(([name],i)=>{
    const el=document.createElement('button')
    el.textContent=name
    el.onclick=()=>reset(i)
    document.querySelector('nav').append(el)
  })
  function project(x,y,z){
    const m=camera.matrix
    const p=i=>m[i]*x+m[i+4]*(280-y)+m[i+8]*z+m[i+12]
    const depth=p(3)
    return [(1+p(0)/depth)*innerWidth/2,(1-p(1)/depth)*innerHeight/2,depth]
  }
  function labels(drawModel=false){
    pen.clearRect(0,0,innerWidth,innerHeight)
    const clean=document.body.classList.contains('clean')
    const actor=travel.paint({project,sun:waterView?.sun,light:table.daylight,inspecting:preset===9,matrix:camera.matrix,dist:distance(),ground,visible:playable()&&preset!==9,clean,drawModel})
    pickFlag=()=>{}
    overlay.dataset.flags=''
    overlay.dataset.markers='0'
    $('count').textContent=overseas?'海外四町 · 南海图':(radius<115?'局部精度　36 像素 / 格':'全图精度　9 像素 / 格')
    if(owari||!$('sites').checked||nativeView||$('art').checked||clean)return
    const layer=preset===9?[desk.selected]:desk.roster.filter(s=>!!s.chart===overseas)
    const zAt=s=>overseas||s.type===5?0:Math.max(0,read(s.x,s.y)-meta.water)*gain
    pickFlag=nameFlags(layer,project,zAt,distance(),preset===9?desk.selected:null,hover,actor)
  }
  // Match horizontal FOV and reserve room for the southern islands on wide screens.
  function distance(){
    return radius*Math.max(1,innerWidth/innerHeight/1.51)
  }
  // Look over intervening ridges and other keeps on initial selection only.
  // Once the user orbits the view, leave the angle entirely under their control.
  function clearApproach(site){
    const u=Math.cos(yaw*rad),v=-Math.sin(yaw*rad)
    const z=site.type===5?0:updateSurface.height(cx,cy)*gain
    const width=.66*site.scale
    function inspect(x,y,h,r){
      const along=(x-cx)*u+(y-cy)*v
      const side=Math.abs((x-cx)*v-(y-cy)*u)
      if(along<=width||side>width+r)return
      const angle=Math.atan2(h-z,Math.max(.2,along-r-width))/rad
      pitch=Math.max(pitch,Math.min(76,angle+5))
    }
    for(const other of desk.roster){
      if(other.chart||other===site)continue
      inspect(other.x,other.y,updateSurface.height(other.x,other.y)*gain+.62*other.scale,.72*other.scale)
    }
    for(let t=width+.31;t<12;t+=.16)for(const offset of [-width,0,width]){
      const x=cx+t*u+offset*v,y=cy+t*v-offset*u
      inspect(x,y,updateSurface.height(x,y)*gain,.02)
    }
  }
  function render(now){
    if(!$('interior').hidden)return
    const ratio=Math.min(devicePixelRatio,1.5)
    for(const el of [canvas,overlay]){
      const width=Math.round(innerWidth*ratio),height=Math.round(innerHeight*ratio)
      if(el.width!==width||el.height!==height){el.width=width;el.height=height}
    }
    pen.setTransform(ratio,0,0,ratio,0,0)
    gl.useProgram(program)
    const aspect=innerWidth/innerHeight
    field=Number($('field').value)
    gain=Number($('gain').value)*.1
    if(spinning){
      if(spinTime)yaw+=clamp(now-spinTime,0,65)*.013
      spinTime=now
    }
    if(preset===9)$('planSite').querySelector('span').textContent=pitch>89?'恢复斜视':'俯瞰全景'
    if(keys.size)moveView(now)
    // Update the journey once, before tile selection, projection and labels.
    if((owari||playable())&&!document.hidden)travel.tick(now)
    else travel.stopClock()
    const focus=playable()&&travel.focus
    if(focus){cx=focus.x;cy=focus.y}
    const dist=distance()
    // Never move the camera when switching the visible elevation source.
    if(overseas)canvas.dataset.ready='true'
    else updateSurface(cx,cy,radius)
    if(fitEntry&&canvas.dataset.ready==='true'){
      clearApproach(desk.selected)
      fitEntry=false
    }
    // Orbit around the actual surface, including summits above two units.
    const centerZ=focus?ground(cx,cy):
      (overseas?0:Math.max(0,read(cx,cy,2)-meta.water)*gain)+(preset===9?.14*desk.selected.scale:0)
    camera=surveyCamera(cx,cy,centerZ,dist,pitch,yaw,aspect)
    const inspecting=preset===9&&!document.body.classList.contains('clean')
    if(inspecting){
      // Shift the orthographic projection, keeping the orbit pivot on the keep.
      const panel=$('commands').getBoundingClientRect()
      const bottom=panel.width>=innerWidth-1
      camera.matrix[12]+=bottom?0:panel.width/innerWidth
      camera.matrix[13]+=bottom?panel.height/innerHeight:-.07
    }
    const smooth=(a,b,x)=>{const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v)}
    const native=canvas.width*25/(36*36*Math.max(1,aspect/1.51))
    const detail=(1-smooth(14,58,radius))*Math.max(1-smooth(76,90,pitch),
      1-smooth(.52,1,radius/Math.min(18,native)))
    const amount=$('relief').checked&&field===2&&!$('art').checked?detail:0
    const sun=sunDirection(+$('sun').value,+$('elevation').value)
    const region=field===2&&!nativeView&&!overseas&&!$('art').checked&&$('relief').checked?
      1-smooth(82,165,radius):0
    const showModels=field===2&&$('models').checked&&!$('art').checked&&radius<58&&
      !nativeView&&(overseas||updateSurface.window[3])
    table.prepare(showModels,cx,cy,centerZ,dist,gain,sun,project,overseas,region)
    const growth=$('woods').checked?amount*(1-smooth(11,38,radius))*Math.min(1,14/radius):0
    const wooded=!overseas&&growth>.001&&updateSurface.window[3]
    const count=wooded?trees.prepare({cx,cy,dist,pitch,aspect,gain,camera,sun,amount:growth,
      canopy:owari&&playable()?travel.canopy(camera.matrix,dist):null,
      wind:$('flow').checked?elapsed:0}):0
    table.cast(count?trees.cast:null)
    const waterTime=$('flow').checked?elapsed:0
    waves.update(region&&$('water').checked?waterTime:0)
    water.begin(canvas.width,canvas.height)
    gl.useProgram(program)
    gl.bindVertexArray(terrainVAO)
    gl.viewport(0,0,canvas.width,canvas.height)
    table.uniforms(program)
    gl.uniform1i(loc('canopyField'),15)
    gl.uniform1i(loc('ripples'),11)
    const eyeDistance=1.82*dist*640
    gl.uniform3f(loc('waterEye'),cx-eyeDistance*camera.matrix[2],-cy-eyeDistance*camera.matrix[6],
                 centerZ-eyeDistance*camera.matrix[10])
    gl.uniform1f(loc('waterTime'),waterTime)
    gl.uniform1i(loc('finishes'),12)
    gl.uniform1i(loc('dressed'),+!!cast)
    gl.uniform3f(loc('inspection'),desk.selected.x,desk.selected.y,inspecting&&!overseas?siteRadius(desk.selected):0)
    gl.uniform1f(loc('region'),region)
    gl.uniform1f(loc('stands'),$('woods').checked?1-growth:-1)
    gl.uniform1f(loc('nearMix'),amount)
    gl.uniform1i(loc('corrected'),+(field===2))
    gl.uniform1f(loc('tilt'),Math.cos(pitch*rad))
    if(overseas)gl.clearColor(.085,.065,.055,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    if(overseas)gl.clearColor(.109,.281,.349,0)
    gl.uniform1i(loc('heightmap'),field)
    gl.uniform1f(loc('gain'),gain)
    gl.uniform1f(loc('zoom'),radius)
    gl.uniform1i(loc('travelWays'),+($('ways').checked&&!nativeView&&field===2))
    gl.uniform3fv(loc('sun'),sun)
    gl.uniformMatrix4fv(loc('vp'),false,camera.matrix)
    for(const [key,id] of [['showArt','art'],['drawWater','water'],['drawRoads','roads']])
      gl.uniform1i(loc(key),+$(id).checked)
    const step=radius>145?.4:radius>74?.2:radius>38?.1:radius>20?.05:radius>10?.025:.0125, span=100*step
    const edge=step===.0125?10:step===.025?20:step===.05?38:step===.1?74:step===.2?145:Infinity
    gl.uniform1f(loc('morph'),edge===Infinity?0:smooth(.8*edge,edge,radius)*+!nativeView)
    const tile=loc('tile')
    const margin=step===.4?320:step>=.1?160:80
    const reach=dist*.78*Math.hypot(1,1/(aspect*Math.sin(pitch*rad)))+gain/Math.tan(pitch*rad)
    const start=v=>Math.max(-margin,Math.floor((v-reach)/span)*span)
    if(overseas)chart(camera.matrix)
    else for(let y=start(cy);y<Math.min(280+margin,cy+reach);y+=span)
    for(let x=start(cx);x<Math.min(440+margin,cx+reach);x+=span){
      const corners=[]
      for(const u of [x,x+span])for(const v of [y,y+span])for(const z of [0,gain])
        corners.push(project(u,v,z))
      if(corners.every(p=>p[2]<=0))continue
      if(corners.every(p=>p[2]>0)&&[p=>p[0]<0,p=>p[1]<0,p=>p[0]>innerWidth,p=>p[1]>innerHeight].some(f=>corners.every(f)))continue
      gl.uniform3f(tile,x,y,step)
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
    }
    if(count)trees.paint()
    canvas.dataset.instances=String(count)
    table.paint(camera.matrix)
    const seaMix=!overseas&&$('water').checked&&!$('art').checked?
      Math.max(.83*detail, .56*region, .7*(1-smooth(25,120,radius))*(1-smooth(76,90,pitch))):0
    waterView={matrix:camera.matrix,sun,amount:seaMix}
    present(now)
    $('gainVal').value=(gain/10).toFixed(2)+' ×'
    $('elevationVal').value=$('elevation').value+'°'
    $('sunVal').value=$('sun').value+'°'
    $('compass').style.transform='rotate('+(yaw+90)+'deg)'
    $('key').hidden=!$('roads').checked
    if(gl.getError()!==gl.NO_ERROR) throw Error('WebGL 绘制失败')
    $('notice').hidden=true
    if(!canvas.dataset.frame){
      document.body.removeAttribute('data-loading')
      // The first frame reveals the page. Opening an interior earlier suspends rendering.
      if(openStreet&&desk.selected?.id===206)$('enter').click()
    }
    canvas.dataset.frame=String(Number(canvas.dataset.frame||0)+1)
  }
  function pan(dx,dy){
    if(preset===9)leaveSite()
    travel.detach()
    fitEntry=false
    const s=36*distance()/(25*innerWidth)
    const x=dx*s,y=dy*s/Math.sin(pitch*rad),u=Math.cos(yaw*rad),v=Math.sin(yaw*rad)
    cx=clamp(cx+x*v-y*u,0,overseas?1920/72:440)
    cy=clamp(cy+x*u+y*v,0,overseas?2928/72:280)
  }
  // Reuse the same screen-space transform as dragging, even after an orbit.
  const keys=new Set()
  let panTime=0
  function releaseKeys(){keys.clear();panTime=0}
  function moveView(now){
    const dx=keys.has('KeyA')-keys.has('KeyD'),dy=keys.has('KeyW')-keys.has('KeyS')
    const dt=panTime?clamp((now-panTime)/1000,0,.066):1/60
    panTime=now
    const step=dt*Math.min(innerWidth,innerHeight)*.77/(Math.hypot(dx,dy)||1)
    pan(dx*step,dy*step)
  }
  let lastOrder=null
  window.addEventListener('blur',()=>{releaseKeys();lastOrder=null})
  window.addEventListener('pointerdown',e=>{if(e.target!==canvas)lastOrder=null},true)
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(!keys.size)panTime=0})
  document.addEventListener('focusin',e=>{if(e.target.matches('input,select,textarea,[contenteditable]'))releaseKeys()})
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(spinning)spin(false)
    fitEntry=false
    drag={x:e.clientX,y:e.clientY,pan:e.button!==2||e.shiftKey,button:e.button,active:false}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointercancel=()=>{drag=null;lastOrder=null}
  canvas.onpointerup=e=>{
    const prior=lastOrder
    lastOrder=null
    if(!drag||drag.active||e.shiftKey||![0,2].includes(drag.button)||document.body.classList.contains('clean'))return
    // The first order recentres the camera immediately. Its second click
    // changes time only, even if the cursor now sits on another site.
    if(prior&&prior.button===drag.button&&e.timeStamp-prior.time<=360&&
       Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=6){
      travel.fastForward(prior.order)
      return
    }
    if(owari&&travel.pick(e.clientX,e.clientY))return
    const flag=pickFlag(e.clientX,e.clientY)
    const site=flag||table.pick(e.clientX,e.clientY)
    if(preset===9){
      if(!site||drag.button===2)leaveSite()
      else if(site!==desk.selected&&!flag)reset(9,site)
      return
    }
    // In career play the name flag and the terrain share a single travel action.
    if(owari&&site&&drag.button===0){
      travel.site(site)
      return
    }else if(site&&drag.button===0&&document.body.classList.contains('campaignHud')){
      if(travel.arrived===site.id){reset(9,site);return}
    }else if(site&&drag.button===0){
      if(flag){
        const location=$('location').textContent
        desk.show(flag)
        $('location').textContent=location
      }
      else reset(9,site)
      return
    }
    if(!playable()){travel.warn('请切回本土山川图再行进');return}
    const point=site?null:groundPoint(camera.matrix,2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight,ground,gain)
    const order=travel.go(point,site)
    if(order)lastOrder={order,button:drag.button,x:e.clientX,y:e.clientY,time:e.timeStamp}
  }
  canvas.onpointermove=e=>{
    if(!drag){
      const flag=pickFlag(e.clientX,e.clientY)
      const target=flag||table.pick(e.clientX,e.clientY)
      canvas.style.cursor=target?'pointer':'grab'
      if(hover!==target?.id){hover=target?.id;labels()}
      return
    }
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.active&&Math.hypot(dx,dy)<=4)return
    drag.active=true
    if(drag.pan)pan(dx,dy)
    else {nativeView=false;yaw-=dx*.32;pitch=clamp(pitch+dy*.3,21,90)}
    drag.x=e.clientX;drag.y=e.clientY
    loop.request()
  }
  canvas.onwheel=e=>{
    lastOrder=null
    e.preventDefault()
    nativeView=false
    radius=clamp(radius*Math.exp(e.deltaY*.0012),preset===9?.76*desk.selected.scale:overseas?.65:preset===11||preset===12?1.05:4,overseas?55:410)
    loop.request()
  }
  $('top').onclick=()=>{fitEntry=false;nativeView=false;pitch=90;yaw=-90;loop.request()}
  $('native').onclick=()=>{
    travel.detach()
    const fit=Math.max(1,innerWidth/innerHeight/1.51)
    radius=canvas.width*25/(36*36*fit)
    cx=Math.round(cx*36)/36;cy=Math.round(cy*36)/36
    $('top').click()
    nativeView=true
  }
  $('reset').onclick=()=>routeView?$('route').click():reset(preset)
  document.oninput=loop.request
  window.onresize=loop.request

  window.onkeydown=e=>{
    lastOrder=null
    if(owari&&travel.key(e))return
    if(!$('interior').hidden){
      if(e.key==='Escape')$('leave').click()
      return
    }
    if(e.key==='Escape'){
      const popup=['directory','views','panel','estate'].map($).find(el=>el.open)
      if(popup)popup.open=false
      else if(preset===9)leaveSite()
      else $('deselect').click()
      return
    }
    if(e.target.matches('input,select,textarea,[contenteditable]')||e.isComposing)return
    if(/^Key[WASD]$/.test(e.code)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
      e.preventDefault()
      if(!e.repeat){
        if(preset===9)leaveSite()
        keys.add(e.code)
        hover=undefined
        // Even a press released before the next frame should move the view.
        if(keys.size===1)moveView(performance.now())
        loop.request()
      }
      return
    }
    if(owari)return
    travel.key(e)
    if(e.key.toLowerCase()==='g')$('directory').open=!$('directory').open
    if(e.key.toLowerCase()==='t')$('top').click()
    if(e.key.toLowerCase()==='h'){document.body.classList.toggle('clean');loop.request()}
  }
  $('panel').open=false
  reset(location.hash==='#kiyosu'?12:11)
  if(owari){
    cx=245.25;cy=188.94;pitch=55;yaw=-90;radius=10.1
    $('ways').checked=false
    $('place').onchange=()=>travel.site(desk.roster[+$('place').value-1])
    $('find').onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Escape')$('directory').open=false
      if(e.key==='Enter'&&$('place').options.length)travel.site(desk.roster[+$('place').options[0].value-1])
    }
  }
  const openStreet=['#street','#cloth'].includes(location.hash)
  if(typeof installVisitReview==='function')installVisitReview({desk,travel,reset,releaseKeys,
    view:()=>({cx,cy,yaw,pitch,radius}),
    frameView(v){fitEntry=false;spin(false);({cx,cy,yaw,pitch,radius}=v);loop.request()}
  })
  if(openStreet)reset(9,desk.roster[205])
}
  if(!owari&&parent!==window&&new URLSearchParams(location.search).has('life'))
    connectCareerMap(desk,travel,site=>reset(9,site))
function fail(error){
  $('notice').hidden=false
  $('notice').textContent='加载失败 · '+error.message
}
window.addEventListener('error',e=>fail(e.error||e))
start().catch(error=>{fail(error);console.error(error)})

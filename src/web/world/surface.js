// Each of the 77 material pages has a corresponding 16-bit elevation and
// hydrology plane. Only the moving neighborhood resides on the GPU at 1:1.
async function surfaceTextures(gl, loc, request) {
  const pages=meta.surfacePages
  if(pages&&location.protocol==='file:')throw Error('地形分包版需本地 HTTP 服务，双击请用 world.html')
  const lite=new URLSearchParams(location.search).get('lite')
  const side=gl.getParameter(gl.MAX_TEXTURE_SIZE)<4320||lite==='1'||(pages&&lite!=='0')?2:3
  const dim=1440*side
  function allocate(unit,name,width,height,mips){
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texStorage2D(gl.TEXTURE_2D,mips?1+Math.floor(Math.log2(Math.max(width,height))):1,
                    gl.RGB8,width,height)
    gl.uniform1i(loc(name),unit)
  }
  allocate(5,'overview',3960,2520,true)
  allocate(6,'model',3960,2520,false)
  allocate(7,'detail',dim,dim,true)
  allocate(8,'survey',dim,dim,false)
  const retry=new Set()
  async function decode(name,signal){
    let source
    if(pages){
      const hash=pages[name]
      const id=Array.from(atob(hash),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
      try{
        const response=await fetch('./world-tiles/'+id+'.bin',{
          signal,integrity:'sha256-'+hash,mode:'same-origin',cache:retry.has(name)?'reload':'default'})
        if(!response.ok)throw Error('地形页 '+name+' HTTP '+response.status)
        source=response.body
        retry.delete(name)
      }catch(error){
        if(!signal?.aborted)retry.add(name)
        throw error
      }
    }else{
      const encoded=$('data-'+name).textContent
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
      source=new Blob([bytes]).stream()
    }
    const stream=source.pipeThrough(new DecompressionStream('gzip'),{signal})
    const raw=new Uint8Array(await new Response(stream).arrayBuffer())
    signal?.throwIfAborted()
    const stride=3*(name==='far'?3960:1440)
    if(raw.length!==stride*2*(name==='far'?2520:1440))throw Error('地形分块损坏 '+name)
    for(let row=0;row<raw.length;row+=stride)
      for(let i=row+3;i<row+stride;i++)raw[i]+=raw[i-3]
    return raw
  }
  function upload(unit,x,y,width,height,raw){
    const size=width*height*3
    for(let i=0;i<2;i++){
      gl.activeTexture(gl.TEXTURE0+unit+i)
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,width,height,gl.RGB,gl.UNSIGNED_BYTE,
                       raw.subarray(size*i,size*(i+1)))
    }
  }
  const overview=await decode('far')
  upload(5,0,0,3960,2520,overview)
  gl.activeTexture(gl.TEXTURE5)
  gl.generateMipmap(gl.TEXTURE_2D)
  const pool=createResourcePool({load:decode})
  let current='',wanted='',pending=null,active=[],failed=''
  $('retryTiles').onclick=()=>{failed='';request()}
  let cache=new Map(),resident=false
  function release(group){for(const lease of group)lease.release()}
  async function load(key){
    const group=[]
    pending={key,group}
    try{
      const [x,y]=key.split(',').map(Number)
      const pageNames=[]
      for(let j=0;j<side;j++)for(let i=0;i<side;i++)pageNames.push((x+i)+'-'+(y+j))
      // Keep the previous neighbourhood intact until the entire next one is ready.
      const next=new Map()
      for(let i=0;i<pageNames.length;i+=2){
        await Promise.all(pageNames.slice(i,i+2).map(async name=>{
          const lease=pool.acquire(name)
          group.push(lease)
          next.set(name,await lease.promise)
        }))
        if(pending?.group!==group)return
      }
      pageNames.forEach((name,i)=>upload(7,i%side*1440,Math.floor(i/side)*1440,1440,1440,next.get(name)))
      gl.activeTexture(gl.TEXTURE7)
      gl.generateMipmap(gl.TEXTURE_2D)
      release(active)
      active=group
      cache=next
      current=key
    }catch(error){
      release(group)
      if(pending?.group!==group)return
      failed=key
      $('tileWarning').hidden=false
      $('tileMessage').textContent='高清地形暂不可用，保留概览。'
      console.warn('地形分块加载失败',key,error)
    }finally{
      if(pending?.group===group){pending=null;request()}
    }
  }
  function update(cx,cy,radius){
    const x=clamp(Math.round(cx/40-side/2),0,11-side)
    const y=clamp(Math.round(cy/40-side/2),0,7-side)
    const [u,v]=current?current.split(',').map(Number):[x,y]
    const margin=Math.min(cx-40*u,cy-40*v,40*(u+side)-cx,40*(v+side)-cy)
    wanted=radius<115?x+','+y:''
    // Retain a fully covering survey across cell boundaries. This also
    // prevents repeated uploads when the camera rocks across a seam.
    if(current&&wanted&&margin>Math.max(10,radius*1.18+5))wanted=current
    if(pending&&pending.key!==wanted){release(pending.group);pending=null}
    if(failed&&failed!==wanted)failed=''
    if(!failed)$('tileWarning').hidden=true
    const ready=!wanted||wanted===current
    if(!pending&&!ready&&!failed)load(wanted)
    if(!wanted&&current){release(active);active=[];cache.clear();current=''}
    canvas.dataset.terrainPages=String(cache.size)
    canvas.dataset.ready=String(ready)
    resident=!!(current&&wanted)&&(ready||margin>2)
    update.window=[u*40,v*40,side*40,+resident]
    gl.uniform4fv(loc('windowUV'),update.window)
  }
  update.height=(x,y)=>{
    const ix=clamp(Math.floor(x/40),0,10),iy=clamp(Math.floor(y/40),0,6)
    const raw=resident?cache.get(ix+'-'+iy):null
    const width=raw?1440:3960, height=raw?1440:2520, scale=raw?36:9
    const col=clamp(Math.floor((raw?x-ix*40:x)*scale),0,width-1)
    const row=clamp(Math.floor((raw?y-iy*40:y)*scale),0,height-1)
    const k=3*(width*height+row*width+col), src=raw||overview
    return (src[k]*256+src[k+1])/65535
  }
  update.dry=(x,y)=>{
    const raw=cache.get(Math.floor(x/40)+'-'+Math.floor(y/40))
    if(!raw||!resident)return false
    const i=(Math.floor(y*36)%1440)*1440+Math.floor(x*36)%1440
    return raw[1440*1440*3+i*3+2]===0
  }
  // The overview carries nine samples per travel cell and remains resident
  // while the camera moves. Avoid planning on partially loaded detail tiles.
  update.terrain=overview.subarray(3960*2520*3)
  return update
}

// Orthographic orbit keeps a single scale along both map axes. At 90 degrees
// height displacement affects depth only, so plan view registers to the source.
function surveyCamera(cx,cy,z,radius,pitch,yaw,aspect){
  const camera=orbitCamera({center:[cx,280-cy,z],radius,pitch:pitch*rad,yaw:yaw*rad,
                           aspect,frame:aspect,focal:25,near:.12,far:radius+700})
  const m=camera.matrix
  for(let i=0;i<16;i+=4){
    m[i]/=radius
    m[i+1]/=radius
    m[i+2]=(m[i+3]-(i===12?radius:0))/640
    m[i+3]=i===12?1:0
  }
  return camera
}

const common=reliefCode+`
uniform highp sampler2D heightmap, model, survey;
uniform vec4 windowUV;
uniform float gain, sea;
uniform bool corrected;
const vec2 size=vec2(440.,280.);
vec2 local(vec2 p){return (p-windowUV.xy)/windowUV.z;}
float blend(vec2 p){
  vec2 edge=min(local(p),1.-local(p))*windowUV.z;
  return windowUV.w*smoothstep(.15,2.,min(edge.x,edge.y));
}
vec3 sampleTerrain(vec2 p){
  vec3 broad=textureLod(model,p/size,0.).rgb;
  if(windowUV.w==0.)return broad;
  return mix(broad,textureLod(survey,local(p),0.).rgb,blend(p));
}
float unpackZ(vec2 bytes){return dot(bytes,vec2(256.,1.)/257.);}
// The supplied art ends in the middle of the northern coast. Close the
// cut section only in the non-playable margin, outside the source UVs.
float marginLand(vec2 p){
  vec2 d=(p-vec2(440.,27.))/vec2(14.,13.);
  float rim=1.-length(d);
  rim+=smoothstep(0.,5.,p.x-440.)*(.09*sin(p.y*1.14+p.x*.53)+.06*sin(p.y*.31-p.x*1.72));
  return smoothstep(-.05,.05,rim);
}
float altitude(vec2 p){
  if(p.x>440.&&p.y<45.&&p.y>10.&&corrected){
    return gain*marginLand(p)*unpackZ(sampleTerrain(vec2(880.-p.x,p.y)).rg);
  }
  if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,size)))return 0.;
  if(corrected){
    vec3 h=sampleTerrain(p);
    float base=unpackZ(h.rg);
    float bump=nearMix>0.&&h.b<.05?crag(p,base):0.;
    return max(0.,base+bump*.135)*gain;
  }
  return gain*max(0.,unpackZ(textureLod(heightmap,p/size,0.).rg)-sea);
}`
const vertex=common+padCode+`
uniform mat4 vp;
uniform vec3 tile;
uniform float morph;
out vec2 pos;
out float raised;
void main(){
  vec2 ij=vec2(gl_VertexID%101,gl_VertexID/101);
  pos=tile.xy+ij*tile.z;
  raised=grade(pos,altitude(pos));
  // Odd samples converge to the midpoint of the corresponding coarse
  // triangle edge. Shared tile boundaries use the same parent grid.
  vec2 odd=mod(ij,2.);
  if(morph>0. && odd.x+odd.y>0.){
    vec2 delta=vec2(odd.x,-odd.y)*tile.z;
    vec2 a=pos-delta,b=pos+delta;
    raised=mix(raised,.5*(grade(a,altitude(a))+grade(b,altitude(b))),morph);
  }
  gl_Position=vp*vec4(pos.x,size.y-pos.y,raised,1.);
}`
const fragment=common+padCode+shadeCode+`
in vec2 pos;
in float raised;
out vec4 color;
uniform vec3 sun;
uniform highp sampler2D marks, reference, overview, detail;
uniform bool travelWays,drawRoads,drawWater,showArt;
uniform vec3 inspection;
uniform float zoom,tilt,region,stands;
uniform highp sampler2D canopyField;
uniform highp sampler2DArray finishes;
uniform bool dressed;
${groundCode}
${mapWaterCode}
// Filter coverage independently of material class. A river texel and an
// ocean texel are equally wet. This avoids widening the sea into the bank.
vec2 coverage(float id){
  return vec2(smoothstep(.02,.33,id),id);
}
vec2 shoreline(vec2 p,float id){
  vec2 c=coverage(id);
  if(nearMix<=0.||windowUV.w==0.)return c;
  vec2 offset=vec2(.78,.78)/36.;
  vec2 sides=coverage(sampleTerrain(p+offset).b)+coverage(sampleTerrain(p-offset).b);
  offset.y=-offset.y;
  sides+=coverage(sampleTerrain(p+offset).b)+coverage(sampleTerrain(p-offset).b);
  c=mix(c,sides*.25,.77*nearMix);
  // Leave narrow channels open when filtering over both banks.
  return vec2(smoothstep(.12,.88,c.x),c.y);
}
void main(){
  vec2 uv=pos/size;
  vec2 waterDx=dFdx(pos)*vec2(1.,-1.),waterDy=dFdy(pos)*vec2(1.,-1.);
  vec3 broad=texture(overview,uv).rgb;
  vec3 fine=texture(detail,local(pos)).rgb;
  vec3 original=texture(reference,uv).rgb;
  vec4 road=texture(marks,uv);
  vec3 source=mix(broad,fine,blend(pos));
  vec3 col=source;
  vec3 terrain=sampleTerrain(pos);
  float z=raised;
  vec2 waterMask=shoreline(pos,terrain.b);
  float kind=waterMask.y;
  float wet=waterMask.x;
  float outside=max(max(-pos.x,pos.x-size.x),max(-pos.y,pos.y-size.y));
  float close=1.-smoothstep(28.,108.,zoom);
  float d=mix(.2,.063,close);
  vec2 dx=vec2(d,0.),dy=dx.yx;
  float left=altitude(pos-dx),right=altitude(pos+dx);
  float north=altitude(pos-dy),south=altitude(pos+dy);
  vec3 normal=normalize(vec3(left-right,south-north,2.*d));
  vec3 world=vec3(pos.x,-pos.y,z);
  vec3 face=normalize(cross(dFdx(world),dFdy(world)));
  normal=normalize(mix(normal,face*sign(face.z),nearMix*.22));
  float diffuse=dot(normal,sun)-sun.z;
  float shade=0.;
  if((tilt>0.||region>0.)&&(wet<.99||kind<.65)){
    for(int i=1;i<=8;i++){
      float t=float(i*i)*.112;
      vec2 ray=pos+vec2(sun.x,-sun.y)*t;
      float nz=corrected?unpackZ(sampleTerrain(ray).rg)*gain:altitude(ray);
      if(grading&&i<=4)nz=grade(ray,nz);
      shade=max(shade,smoothstep(.012,.085+.038*t,nz-z-t*sun.z));
    }
  }
  // Keep the source's painted highlights in plan view; introduce real
  // terrain shading progressively as the camera descends.
  col*=1.+tilt*(1.-wet)*(.44*diffuse-.17*shade);
  if(region>0.){
    float roadMask=(travelWays||drawRoads)?road.r:0.;
    col=landscape(col,source,pos,unpackZ(terrain.rg),normal,shade,1.-wet,roadMask);
    // Recessed gullies get less skylight. Compare against the ungraded
    // survey so a raised castle platform cannot paint a dark square.
    float valley=max(0.,.25*(left+right+north+south)-unpackZ(terrain.rg)*gain);
    float basin=max(0.,.25*(altitude(pos+dx*5.)+altitude(pos-dx*5.)+
                             altitude(pos+dy*5.)+altitude(pos-dy*5.))-unpackZ(terrain.rg)*gain);
    col*=1.-region*(1.-wet)*(.22*smoothstep(.003,.054,valley)+.19*smoothstep(.013,.17,basin));
    if(grading&&wet<.99){
      vec4 pad=textureLod(sitePads,uv,0.);
      if(pad.w>0.){
        vec3 soil=texture(grain,pos*.53).rgb;
        float border=length(max(abs(pos-pad.xy)-pad.w*.71,0.))-.28*pad.w;
        float wear=1.-smoothstep(-.06,.195,border+.141*(soil.g-.5));
        vec3 yard=vec3(.54,.438,.31)*(.69+.42*soil.r+.24*soil.b);
        col=mix(col,yard*daylight(normal,shade),.62*region*(1.-wet)*wear);
      }
    }
    if(wet>.001){
      float bankDistance=textureLod(marks,uv,1.23).a;
      float depth=max(0.,(mix(bankDistance,road.a,.29)*255.-96.)/45.-.061);
      vec3 waterbed=openWater(pos,z,wet,kind,depth,shade,waterDx,waterDy);
      // The painted survey already has a bright shoreline. Replace that
      // fringe with wet soil before compositing the river's own coverage.
      float bank=1.-smoothstep(.02,.95,wet);
      vec3 mud=vec3(.392,.345,.258)*daylight(normal,shade);
      col=mix(col,mud,region*bank*smoothstep(0.,.25,wet));
      col=mix(col,waterbed,region*smoothstep(.14,.86,wet));
    }
  }
  if(!drawWater)col=mix(col,vec3(.53,.51,.40),wet*.85);
  if(showArt)col=original;
  float lane=0.,ford=0.;
  if((travelWays||drawRoads)&&!showArt&&outside<=0.){
    // Packed earth follows the actual ground, receiving terrain light,
    // cast shadows and depth occlusion from the same pass as the fields.
    vec3 dust=texture(grain,pos*.57).rgb-.5;
    vec3 chip=texture(grain,pos*1.72).gba-.5;
    float track=road.r+.165*dust.g+.092*chip.y;
    float berm=smoothstep(.29,.79,track);
    float bed=smoothstep(.52,.94,track);
    float rut=1.-smoothstep(.016,.082,abs(track-.79));
    vec3 clay=mix(vec3(.458,.389,.269),vec3(.738,.592,.399),bed);
    clay*=1.+.32*dust.r+.25*dust.b+.21*chip.y+.12*chip.z-.115*rut;
    if(dressed&&region>0.&&zoom<16.){
      vec3 loam=texture(finishes,vec3(pos*.84,6.)).rgb;
      clay*=1.+(loam.g-.31)*.85*(1.-smoothstep(6.,16.,zoom));
    }
    clay*=mix(vec3(1.),daylight(normal,shade)+.055,region);
    float fade=1.-smoothstep(50.,155.,zoom);
    float strength=mix(.91,.48,smoothstep(8.,37.,zoom));
    if(travelWays)col=mix(col,clay,berm*(1.-wet)*strength*fade);
    if(drawRoads)col=mix(col,vec3(1.,.79,.38),smoothstep(.06,.78,road.r)*.88*(1.-wet));
    // Keep the river open. Blend the road through the water as a lighter
    // stony bed, with a blue-green fringe where the river deepens.
    ford=wet*(1.-smoothstep(.36,.57,kind))*smoothstep(.035,.57,road.b);
    if(ford>0.){
      vec3 gravel=fordBed(pos,track,dust,1.-smoothstep(8.,25.,zoom));
      if(drawRoads)gravel=mix(gravel,vec3(1.,.93,.62),.58*bed);
      col=mix(col,gravel,ford*(drawRoads?1.:fade)*.94);
    }
    // Preserve wave motion between the pale nautical chart dashes.
    if(drawWater){
      float zoomed=1.-smoothstep(16.,40.,zoom);
      float dash=mix(smoothstep(.03,.47,road.g),smoothstep(.235,.37,road.g),zoomed);
      lane=dash*smoothstep(.68,.98,kind)*(drawRoads?.94:.11*fade*smoothstep(16.,47.,zoom));
      col=mix(col,drawRoads?vec3(.42,.95,1.):vec3(.83,.963,1.),lane);
    }
  }
  if(region>0.&&!showArt&&!drawRoads)col=kiyosuSlope(col,pos,normal,shade,wet,z);
  if(outside>0.){
    vec2 edge=clamp(uv,vec2(.0002),vec2(.9998));
    vec3 fringe=textureLod(overview,edge,clamp(log2(1.+outside),1.,5.)).rgb;
    vec3 openSea=mix(vec3(.22,.352,.445),vec3(.315,.405,.525),smoothstep(.3,1.2,uv.x*.66+uv.y));
    // Extend open water gradually beyond the finite painting. Avoid the
    // straight bands left by stretching its final scanline into the margin.
    if(pos.x>440.&&pos.y<70.){
      vec3 ocean=textureLod(overview,vec2(.986,.168),4.).rgb;
      float border=smoothstep(6.,14.,pos.y)*(1.-smoothstep(40.,59.,pos.y));
      fringe=mix(fringe,ocean,border);
    }
    col=mix(fringe,openSea,smoothstep(0.,85.,outside));
    if(pos.x>440.&&pos.x<459.&&pos.y>10.&&pos.y<45.){
      float shore=marginLand(pos);
      vec3 terrainColor=textureLod(overview,vec2(880.-pos.x,pos.y)/size,1.).rgb;
      col=mix(col,terrainColor,shore);
      col=mix(col,vec3(.72,.72,.68),2.6*shore*(1.-shore));
    }
  }
  if(outside>0.)kind=1.-marginLand(pos);
  // Let the signed depth and the quieter riverbed show through the swell.
  if(outside>0.)wet=kind;
  // The Astra current field contains marine velocities only. Do not
  // composite offshore breakers onto the inland class (170/255).
  float ocean=smoothstep(.75,.97,kind/max(.42,wet));
  float weight=wet*ocean*mix(.35,.126,region)*(1.-lane)*(1.-.68*ford)*(1.-.45*shade);
  float occlusion=(1.-inSun(vec3(pos.x,size.y-pos.y,z)))*(1.-wet*.46);
  col*=1.-vec3(.63,.555,.381)*occlusion*(1.-.67*shade);
  col+=vec3(.013,.024,.038)*occlusion;
  if(inspection.z>0.){
    float d=abs(length(pos-inspection.xy)-inspection.z)/inspection.z;
    float edge=max(.002,fwidth(d));
    float band=1.-smoothstep(.005,.005+edge,d);
    col=mix(col,vec3(1.,.79,.39),band*.72);
    weight*=1.-band;
  }
  color=vec4(aerial(col),drawWater&&!showArt?weight:0.);
}`

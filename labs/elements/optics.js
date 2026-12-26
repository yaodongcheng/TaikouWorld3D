// Offscreen surfaces in linear light. All motion derives from the simulation clock.
const hdr=renderer.extensions.has('EXT_color_buffer_float')
const targets=[],passes=[]
function buffer(depth=false,samples=0){
  const rt=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    samples,depthBuffer:depth})
  targets.push(rt)
  return rt
}
const beauty=buffer(true,2),reflection=buffer(true),plume=buffer(),composite=buffer()
beauty.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
const bloom=Array.from({length:5},()=>buffer())
const flat=new T.OrthographicCamera(-1,1,1,-1,0,1),below=camera.clone()
const postScene=new T.Scene(),screen=new T.Mesh(quad,null)
screen.frustumCulled=false
postScene.add(screen)
function pass(uniforms,body){
  const shader=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:'varying vec2 st;\n'+body})
  passes.push(shader)
  return target=>{
    renderer.setRenderTarget(target)
    screen.material=shader
    renderer.render(postScene,flat)
  }
}
const texRef=target=>({value:target.texture})
const randomField=new Uint8Array(64**3)
for(let i=0;i<randomField.length;i++)randomField[i]=rnd()*256
const flowMap=new T.Data3DTexture(randomField,64,64,64)
flowMap.format=T.RedFormat
flowMap.minFilter=flowMap.magFilter=T.LinearFilter
flowMap.wrapS=flowMap.wrapR=flowMap.wrapT=T.RepeatWrapping
flowMap.needsUpdate=true
const depth={value:beauty.depthTexture},timeUniform=season
const viewToWorld={value:new M()},weatherWind={value:1},quality={value:1}
const fireVolume=pass({depth,mantles:{value:mantleTex},origins:mantleOrigins,drift:mantleDrift,
  span:{value:xyz(mantleSide,mantleH,mantleSide).multiplyScalar(voxel)},pitch:{value:voxel},clock:timeUniform,noiseMap:{value:flowMap},surfaceMap:{value:field},
  viewToWorld,eye:{value:camera.position},wind:weatherWind,quality},`
uniform highp sampler2D depth,surfaceMap;
uniform highp sampler3D noiseMap,mantles;
uniform vec4 origins[4];
uniform vec2 drift[4];
uniform vec3 span;
uniform float pitch;
uniform mat4 viewToWorld;
uniform vec3 eye;
uniform float wind,clock,quality;
float noise(vec3 p){return texture(noiseMap,p/64.).r;}
void main(){
  vec4 h=viewToWorld*vec4(st*2.-1.,1.,1.);
  vec3 dir=normalize(h.xyz/h.w-eye);
  vec4 hit=viewToWorld*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);
  vec3 end=hit.xyz/hit.w;
  vec4 result=vec4(0.);
  if(quality>0.){
    vec3 inv=sign(dir+1.e-9)/max(abs(dir),vec3(1.e-7));
    vec3 h0=(vec3(-10.5,0.,-6.65)-eye)*inv,h1=(vec3(10.5,2.84,6.65)-eye)*inv;
    vec3 lo=min(h0,h1),hi=max(h0,h1);
    float first=max(max(max(lo.x,lo.y),lo.z),0.);
    float last=min(min(min(hi.x,hi.y),hi.z),length(end-eye));
    vec4 enter=vec4(1.e5),leave=vec4(-1.);
    for(int i=0;i<4;i++)if(origins[i].w>0.){
      vec3 delta=origins[i].xyz+vec3(0.,1.39,0.)-eye;
      vec3 nearT=delta*inv-abs(inv)*vec3(1.12,1.45,1.12);
      vec3 farT=delta*inv+abs(inv)*vec3(1.12,1.45,1.12);
      enter[i]=max(nearT.x,max(nearT.y,nearT.z));
      leave[i]=min(farT.x,min(farT.y,farT.z));
    }
    vec3 pixel=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
    pixel+=dot(pixel,pixel.yzx+33.33);
    float jitter=fract((pixel.x+pixel.y)*pixel.z);
    float fine=quality>1.? .024:.059;
    float along=first;
    for(int j=0;j<196;j++){
      if(along>last||result.a>.993)break;
      float y=eye.y+dir.y*along;
      vec4 activeAt=step(enter-.12,vec4(along))*step(vec4(along),leave);
      bool actor=dot(activeAt,vec4(1.))>0.;
      float gap=actor ? fine : (y>1.19 ? .118 : fine*1.74);
      float distance=along+gap*jitter;
      along+=gap;
      if(distance>last)break;
      vec3 p=eye+dir*distance;
      y=p.y;
      vec2 foot=p.xz-vec2(wind*.18*y*y,0.);
      float fuel=y>1.19?0.:texture2D(surfaceMap,foot/vec2(${(W*cell).toFixed(2)},${(H*cell).toFixed(2)})+.5).b;
      if(!actor&&fuel<.32)continue;
      vec3 advected=p-vec3(wind*clock*.21,clock*1.64,0.);
      vec3 warped=advected*vec3(3.6,2.24,3.6);
      vec2 curl=vec2(noise(warped),noise(warped+vec3(7.2,14.,31.)))-.5;
      float sheath=0.;
      if(actor){
        for(int i=0;i<4;i++)if(activeAt[i]>.5){
          vec3 d=p-origins[i].xyz;
          vec3 uv=(d+vec3(0.,pitch,0.))/span+vec3(.5,0.,.5);
          if(any(lessThan(uv,vec3(.01)))||any(greaterThan(uv,vec3(.99))))continue;
          vec3 offset=vec3(curl.x,0.,curl.y)*.064;
          vec3 t=uv+offset;
          t.z=(t.z+float(i))*.25;
          float skin=texture(mantles,t).r;
          t=uv+offset*1.47-vec3(drift[i].x,.22,drift[i].y)*.123;
          t.z=(clamp(t.z,.01,.99)+float(i))*.25;
          float plume=texture(mantles,t).r;
          sheath=max(sheath,max(skin,plume*.72)*origins[i].w);
        }
      }
      if(fuel<.32&&sheath<.04)continue;
      vec3 q=advected*vec3(11.,4.2,11.);
      q.xz+=curl*2.9;
      q.y+=clock*1.27+noise(q*.59)*2.;
      float eddy=noise(q);
      float roll=.55*eddy+.26*noise(q*2.17+eddy*2.)+.13*noise(q*4.9)+.06*noise(q*10.4);
      float streak=1.-abs(2.*noise(q*1.51+roll*2.)-1.);
      float wall=0.;
      if(fuel>.32){
        float pool=noise(vec3(foot*2.1+curl*.22,clock*.52));
        float rise=mix(.095,1.17,smoothstep(.44,.91,pool));
        wall=(.18+.89*pool)*(1.-min(1.,y/rise))-.84*(1.-fuel);
      }
      float level=max(wall,sheath*.74)+1.48*(roll-.5)+.29*(streak-.5);
      float fibre=noise(q*vec3(2.79,1.35,2.79)+2.5*curl.xyx);
      level+=.26*(fibre-.5);
      float flame=smoothstep(.49,.74,level);
      // Open a window on the hot surface so seams in the armour survive the halo.
      float contact=smoothstep(.075,.31,last-distance);
      float attenuation=mix(1.,.092+.908*contact,step(.04,sheath));
      float soot=smoothstep(.13,.45,level)*(1.-flame)*.41;
      float a=1.-exp(-gap*(flame*attenuation*4.55+soot*.54));
      vec3 radiance=mix(vec3(.36,.017,.001),vec3(4.34,.48,.003),smoothstep(.40,.77,level));
      radiance=mix(radiance,vec3(9.,3.38,.057),smoothstep(.75,1.14,level));
      radiance+=vec3(4.,4.,2.2)*smoothstep(1.14,1.49,level);
      vec3 col=mix(vec3(.045,.03,.024),radiance,smoothstep(.012,.65,flame));
      result+=vec4(col*a,a)*(1.-result.a);
    }
  }
  gl_FragColor=result;
}`)
const copyBeauty=pass({sceneMap:texRef(beauty)},`
uniform highp sampler2D sceneMap;
void main(){gl_FragColor=texture2D(sceneMap,st);}`)
const blend=pass({sceneMap:texRef(beauty),fire:texRef(plume),clock:timeUniform,depth},`
uniform highp sampler2D sceneMap,fire,depth;
uniform float clock;
void main(){
  // Gather adjacent volume samples on the same depth surface to suppress ray noise.
  vec4 f=texture2D(fire,st)*1.35;
  float total=1.35;
  vec2 px=.81/vec2(textureSize(fire,0));
  float z=texture2D(depth,st).r;
  for(int i=0;i<4;i++){
    vec2 uv=st+px*vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);
    float weight=1.-smoothstep(.00008,.0004,abs(z-texture2D(depth,uv).r));
    f+=texture2D(fire,uv)*weight;
    total+=weight;
  }
  f/=total;
  float heat=texture2D(fire,st-vec2(0.,.032)).a;
  vec2 bend=vec2(sin(st.y*282.-clock*13.+sin(st.x*76.)),cos(st.x*190.+clock*9.));
  vec2 offset=bend*(heat*.0018)*(1.-f.a);
  float dz=abs(texture2D(depth,st).r-texture2D(depth,st+offset).r);
  vec3 rgb=texture2D(sceneMap,st+offset*(1.-smoothstep(.0001,.0005,dz))).rgb;
  gl_FragColor=vec4(rgb*(1.-f.a)+f.rgb,1.);
}`)
const down=pass({source:texRef(composite),delta:{value:new T.Vector2()},prefilter:{value:0}},`
uniform sampler2D source;
uniform vec2 delta;
uniform float prefilter;
void main(){
  vec3 c=vec3(0.);
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
    vec3 v=texture2D(source,st+delta*vec2(float(i),float(j))).rgb;
    float l=max(v.x,max(v.y,v.z));
    v*=mix(1.,smoothstep(.48,1.8,l),prefilter);
    c+=min(v,vec3(11.))*(i==0?2.:1.)*(j==0?2.:1.);
  }
  gl_FragColor=vec4(c/16.,1.);
}`)
const filter=passes.at(-1).uniforms
const finish=pass({source:texRef(composite),b0:texRef(bloom[0]),b1:texRef(bloom[1]),
  b2:texRef(bloom[2]),b3:texRef(bloom[3]),b4:texRef(bloom[4]),exposure:{value:1}},`
uniform sampler2D source,b0,b1,b2,b3,b4;
uniform float exposure;
void main(){
  vec3 b=texture2D(b0,st).rgb*.056+texture2D(b1,st).rgb*.085+
    texture2D(b2,st).rgb*.11+texture2D(b3,st).rgb*.137+texture2D(b4,st).rgb*.18;
  vec3 x=texture2D(source,st).rgb+b*.58;
  vec2 v=st-.5;
  x*=exposure*(1.-.62*dot(v,v));
  x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
  x=pow(clamp(x,0.,1.),vec3(.4545));
  x+=.009*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
  gl_FragColor=vec4(x,1.);
}`)
function fitTargets(){
  const {width,height}=renderer.domElement
  const size=(target,f)=>target.setSize(Math.max(1,Math.floor(width*f)),Math.max(1,Math.floor(height*f)))
  size(beauty,1);size(composite,1);size(plume,.86);size(reflection,.42)
  bloom.forEach((b,i)=>size(b,.5**(i+1)))
}
renderer.info.autoReset=false
function renderLab(){
  renderer.info.reset()
  const high=capacity>512
  quality.value=high?2:capacity?1:0
  weatherWind.value=w.wind
  viewToWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  updateCues();updateMantles()
  below.copy(camera)
  below.position.y*=-1
  const aim=camera.getWorldDirection(xyz())
  aim.y*=-1
  below.up.set(0,-1,0)
  below.lookAt(aim.add(below.position))
  below.updateMatrixWorld()
  mirrorVP.value.multiplyMatrices(below.projectionMatrix,below.matrixWorldInverse)
  mirrorMap.value=reflection.texture
  ground.visible=false
  const markerOn=marker.visible,aimOn=cursor.visible,destOn=destination.visible
  marker.visible=cursor.visible=destination.visible=false
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(reflection)
  if(sun.shadow.map){
    renderer.render(scene,below)
    // Share the current atlas instances, using the mirror target's own depth buffer.
    if(sheets.count){
      sprites.visible=false;renderer.autoClear=false
      renderer.render(air,below)
      sprites.visible=true;renderer.autoClear=true
    }
  }
  ground.visible=true
  marker.visible=markerOn;cursor.visible=aimOn;destination.visible=destOn
  renderer.shadowMap.autoUpdate=true
  renderer.setRenderTarget(beauty)
  renderer.render(scene,camera)
  // An empty dojo has neither ground fuel nor burning actors. Skip the
  // full-screen volume march and heat distortion until a fire can be visible.
  if(battle?.duel&&!w.grid.active.size&&!mantleOrigins.value.some(o=>o.w>0)){
    copyBeauty(composite)
  }else{
    fireVolume(plume)
    blend(composite)
  }
  // Depth is sampled only after the opaque framebuffer has been resolved and unbound.
  sprites.material.uniforms.opaqueDepth.value=beauty.depthTexture
  renderer.autoClear=false
  renderer.render(air,camera)
  renderer.autoClear=true
  let src=composite
  for(const target of bloom){
    filter.source.value=src.texture
    filter.delta.value.set(1.31/src.width,1.31/src.height)
    filter.prefilter.value=Number(src===composite)
    down(target)
    src=target
  }
  finish(null)
}
function disposeOptics(){
  sprites.geometry.dispose();sprites.material.dispose()
  for(const obj of [...targets,...passes,mantleTex,flowMap,quad,...maps])obj.dispose()
}

// The world pass is linear. Keep the depth attachment for contact shade, focus
// and ink contours. The display transform only runs in the final pass.
const canFloat=renderer.extensions.has('EXT_color_buffer_float')
const worldPass=new T.WebGLRenderTarget(1,1,{
 type:canFloat?T.HalfFloatType:T.UnsignedByteType,
 depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
 samples:0
})
const pixel={value:new T.Vector2()},lens={value:5},blurStrength={value:1}
const glTimer=renderer.getContext(),timerExt=glTimer.getExtension('EXT_disjoint_timer_query_webgl2')
let pendingTimer,gpuTime=null,cpuTime=0,exposure=1
const rays={value:0},adapt={value:1},reproject={value:new M()},shaftShadow={value:null}
const grade=new T.ShaderMaterial({
 uniforms:{shafts:climate.shafts,rays,adapt,reproject,shaftShadow,ink,pixel,lens,blurStrength,source:{value:worldPass.texture},depth:{value:worldPass.depthTexture},range:{value:new T.Vector2(camera.near,camera.far)}},
 depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 #include <packing>
 uniform sampler2D source,depth;
 uniform highp sampler2DShadow shaftShadow;
 uniform float rays,adapt,shafts;
 uniform mat4 reproject;
 uniform vec2 pixel,range;
 uniform float ink,lens,blurStrength;
 varying vec2 at;
 float distAt(vec2 p){
  return (range.x*range.y)/(range.y-texture2D(depth,p).r*(range.y-range.x));
 }
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float luma(vec3 c){return dot(c,vec3(.239,.662,.099));}
 vec3 colorAt(vec2 p){vec3 c=texture2D(source,p).rgb;return any(isnan(c))?vec3(.05):clamp(c,0.,8.);}
 vec3 film(vec3 c){
  c=max(vec3(0.),c);
  return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 }
 void main(){
  vec2 p=at;
  float z=distAt(p),d=abs(z-lens)/max(1.,z),rnd=noise(gl_FragCoord.xy);
  vec3 center=colorAt(p);
  vec3 outColor;
  if(ink>.5){
   float outer=0.,inner=0.,stroke=0.;
   float width=mix(1.31,.62,smoothstep(4.,37.,z))*clamp(.00112/pixel.y,.93,1.9);
   float y=luma(center);
   for(int i=0;i<8;i++){
    float a=.785398*float(i);
    vec2 q=p+pixel*vec2(cos(a),sin(a))*width;
    float dif=(distAt(q)-z)/max(z,.5);
    outer=max(outer,-dif);inner=max(inner,dif);
    stroke=max(stroke,luma(colorAt(q))-y);
   }
   float edge=max(smoothstep(.019,.06,outer),smoothstep(.027,.094,inner));
   edge=max(edge,.62*smoothstep(.16,.47,stroke));
   vec3 c=pow(max(vec3(0.),center),vec3(.505));
   float tone=luma(c);
   c=mix(vec3(tone),c,1.24);
   float band=floor(tone*8.+.4)/8.;
   c*=mix(1.,band/max(tone,.08),.49);
   vec2 dots=mat2(.866,.5,-.5,.866)*gl_FragCoord.xy;
   float shade=1.-smoothstep(.125,.51,tone);
   float dotprint=1.-smoothstep(.18,.34,length(fract(dots/4.)-.5));
   c=mix(c,vec3(.031,.025,.071),.29*dotprint*shade);
   c=mix(c,vec3(.018,.012,.047),edge*mix(.98,.16,smoothstep(13.,65.,z)));
   outColor=c*vec3(1.065,1.015,.933)+vec3(.018,.009,.02);
   outColor+=(rnd-.5)*.034;
  }else{
   // Paired samples cancel the slope of flat surfaces. Defocus is strongest
   // beyond the actors, and foreground silhouettes reject distant samples.
   float ao=0.;
   float contact=clamp(.092/(pixel.y*z),2.,22.);
   float coc=blurStrength*smoothstep(.18,.94,d)*clamp(.00355/pixel.y,1.9,5.);
   vec3 sum=center*2.,glow=vec3(0.);
   float weight=2.;
   vec2 r=vec2(cos(rnd*3.14),sin(rnd*3.14));
   for(int i=0;i<8;i++){
    float s=(float(i)+.5)*.125;
    r=mat2(-.7374,.6755,-.6755,-.7374)*r;
    vec2 q=r*pixel;
    vec2 ds=p+q*contact*s;
    float db=z-distAt(ds),df=z-distAt(p-q*contact*s);
    float size=max(.025,z*contact*pixel.y*s);
    float occl=smoothstep(.09,.93,(db+df)/size);
    ao+=occl*(1.-smoothstep(1.,4.,max(abs(db),abs(df))/size));
    vec2 sampleUV=p+q*coc*sqrt(s);
    float w=1.-smoothstep(.14,.52,(z-distAt(sampleUV))/z);
    sum+=colorAt(sampleUV)*w;weight+=w;
    vec3 a=colorAt(p+q*s*14.);
    glow+=a*smoothstep(.45,1.7,luma(a));
   }
   vec3 c=sum/weight*(1.-.65*ao/8.);
   c+=glow*.019;
   c=mix(c,vec3(luma(c)),.082);
   float light=smoothstep(.046,.65,luma(c));
   c*=mix(vec3(.86,.964,1.085),vec3(1.069,1.007,.912),light);
   float vignette=smoothstep(.052,.54,dot(p-.5,p-.5));
   c*=1.-.19*vignette;
   if(rays>0.){
    vec4 farPt=reproject*vec4(p*2.-1.,texture2D(depth,p).r*2.-1.,1.);
    vec4 eye=reproject*vec4(p*2.-1.,-1.,1.);
    vec3 a=eye.xyz/eye.w,b=farPt.xyz/farPt.w;
    float span=min(1.,24./z),scatter=0.;
    for(int i=0;i<12;i++){
     if(float(i)>=rays)break;
     vec3 coord=mix(a,b,span*(float(i)+rnd)/rays);
     if(all(lessThan(abs(coord.xy-.5),vec2(.498)))){
      scatter+=textureLod(shaftShadow,vec3(coord.xy,coord.z-.0001),0.);
     }
    }
    c+=shafts*vec3(1.,.81,.51)*scatter/rays*.026*(1.-exp(-z*.093));
   }
   c=film(c*adapt);
   outColor=pow(c,vec3(.45455))*.985+vec3(.012,.016,.021);
   outColor+=(rnd-.5)*.018;
  }
  gl_FragColor=vec4(outColor,1.);
 }`
})
const display=new T.Scene(),flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
display.add(new T.Mesh(new T.PlaneGeometry(2,2),grade))
renderer.info.autoReset=false
// Reflect the lowland at reduced resolution only when standing water is visible.
const poolCamera=new T.PerspectiveCamera(),verticalFlip=new M().makeScale(1,-1,1)
const reflectionRT=new T.WebGLRenderTarget(640,360,{type:canFloat?T.HalfFloatType:T.UnsignedByteType})
pond.value=reflectionRT.texture
function reflectLowland(){
 const level=waterLevel.value-.062
 mirrorStrength.value=smooth(.032,.086,waterLevel.value)*(1-smooth(.06,.29,snowLevel.value))*(1-smooth(8,21,camera.position.y))
 if(mirrorStrength.value<=.001||camera.position.y<=level)return
 poolCamera.copy(camera,false)
 poolCamera.matrixAutoUpdate=false
 poolCamera.matrix.multiplyMatrices(verticalFlip,camera.matrixWorld).multiply(verticalFlip)
 poolCamera.matrix.elements[13]+=2*level
 poolCamera.updateMatrixWorld(true)
 pondVP.value.multiplyMatrices(poolCamera.projectionMatrix,poolCamera.matrixWorldInverse)
 const old=renderer.shadowMap.autoUpdate,drop=flakes.visible
 renderer.shadowMap.autoUpdate=false
 terrainMesh.visible=false;flakes.visible=false
 renderer.setRenderTarget(reflectionRT)
 renderer.render(scene,poolCamera)
 terrainMesh.visible=true;flakes.visible=drop
 renderer.shadowMap.autoUpdate=old
}
function present(distance){
 const w=renderer.domElement.width,h=renderer.domElement.height
 if(w!==worldPass.width||h!==worldPass.height)worldPass.setSize(w,h)
 pixel.value.set(1/w,1/h)
 lens.value=distance;blurStrength.value=.16
 if(pendingTimer&&glTimer.getQueryParameter(pendingTimer,glTimer.QUERY_RESULT_AVAILABLE)){
  if(!glTimer.getParameter(timerExt.GPU_DISJOINT_EXT))gpuTime=glTimer.getQueryParameter(pendingTimer,glTimer.QUERY_RESULT)/1e6
  glTimer.deleteQuery(pendingTimer);pendingTimer=null
 }
 const measure=timerExt&&!pendingTimer
 if(measure){pendingTimer=glTimer.createQuery();glTimer.beginQuery(timerExt.TIME_ELAPSED_EXT,pendingTimer)}
 renderer.info.reset()
 if(sun.shadow.map)reflectLowland()
 renderer.setRenderTarget(worldPass);renderer.render(scene,camera)
 rays.value=[0,0,6,12][quality]
 shaftShadow.value=sun.shadow.map.depthTexture
 reproject.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld).multiply(camera.projectionMatrixInverse)
 exposure=weatherExposure
 adapt.value=exposure
 renderer.setRenderTarget(null);renderer.render(display,flatCamera)
 if(measure)glTimer.endQuery(timerExt.TIME_ELAPSED_EXT)
}

// Local map field. Rendering and GPU resources belong to Astra.
async function loadCurrents(){
  const text='__CURRENT__'
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return {
    field:new Uint8Array(await new Response(stream).arrayBuffer(),32),
    width:1980,height:1260,bounds:[0,280,440,-280],
    velocityScale:1/121,shoreZero:96,shoreScale:1/45,
    waveSize:.32,deep:[.077,.149,.19],shallow:[.179,.319,.302]
  }
}

// The offshore current atlas treats Lake Biwa as land. Measure distance to
// banks for all three water classes on the 9-sample survey (45 per cell).
// This only changes the material channel, never the survey or route costs.
function waterBanks(survey,marks,width){
  const n=survey.length/3,dist=new Uint8Array(n)
  for(let i=0;i<n;i++){
    const kind=survey[i*3+2]
    if(kind)dist[i]=159
    else marks[4*i+3]=96
  }
  for(let i=0;i<n;i++){
    if(!dist[i])continue
    const x=i%width
    if(x)dist[i]=Math.min(dist[i],dist[i-1]+5)
    if(i>=width)dist[i]=Math.min(dist[i],dist[i-width]+5,
      x?dist[i-width-1]+7:159,x<width-1?dist[i-width+1]+7:159)
  }
  for(let i=n-1;i>=0;i--){
    if(!dist[i])continue
    const x=i%width
    if(x<width-1)dist[i]=Math.min(dist[i],dist[i+1]+5)
    if(i+width<n)dist[i]=Math.min(dist[i],dist[i+width]+5,
      x?dist[i+width-1]+7:159,x<width-1?dist[i+width+1]+7:159)
    marks[4*i+3]=96+dist[i]
  }
}


const mapWaterCode=waterSurfaceGLSL+`
uniform vec3 waterEye;
uniform float waterTime;
uniform highp sampler2D ripples;

// North-positive world coordinates for both sun and reflected view ray.
vec3 openWater(vec2 p, float z, float wet, float kind, float depth,
               float shade, vec2 dx, vec2 dy){
  float type=kind/max(.42,wet);
  float seaMix=smoothstep(.755,.968,type);
  float river=1.-smoothstep(.395,.58,type);
  float lake=1.-seaMix-river;
  vec2 w=vec2(p.x,-p.y);
  // A finite reflection eye gives the orthographic table a bounded path
  // of sun glitter. Geometry, depth and picking remain orthographic.
  vec3 viewToEye=normalize(waterEye-vec3(w,z));
  vec3 wind=textureLod(grain,w*.046+vec2(waterTime*.001,0.),0.).rgb-.5;
  vec3 bottom=textureLod(grain,w*.121,0.).rgb-.5;
  depth=max(0.,depth*(1.+.64*bottom.g)+.095*bottom.b);
  float extent=smoothstep(.0,.86,depth);
  float clearWater=exp(-max(0.,depth+.25*bottom.g)*(1.45+.45*lake));
  vec3 deep=mix(vec3(.062,.139,.182),vec3(.065,.168,.19),lake);
  vec3 shallow=mix(vec3(.143,.324,.313),vec3(.176,.322,.269),lake);
  vec3 bed=mix(deep,shallow,clearWater)+vec3(.054,.087,.076)*bottom.r;
  bed=mix(bed,vec3(.123,.234,.215)+vec3(.106,.118,.08)*bottom.g,river);
  float sand=exp(-depth*6.5)*(.53+.34*bottom.g);
  bed=mix(bed,vec3(.339,.322,.213)+.1*bottom.b,sand);

  // Crossing wind trains have different wavelengths and phase speeds.
  // Shore shelter reduces amplitude, without setting the whole lake in motion.
  vec2 q=w+wind.rg*.246+bottom.rg*.052;
  float breeze=(.93+.74*wind.r+.54*wind.g)*(.71+.29*extent)*(.79+.35*seaMix-.24*river);
  vec3 n=astraWaterNormal(ripples,q*.684,dx*.684,dy*.684,vec2(.986,.164),breeze*.79);
  vec3 ray=reflect(-viewToEye,n);
  float grazing=1.-clamp(dot(viewToEye,n),0.,1.);
  float fresnel=.047+.94*astraWaterFresnel(n,viewToEye);
  vec3 sky=mix(vec3(.825,.84,.846),vec3(.211,.406,.649),smoothstep(.02,.93,ray.z));
  float lightSide=max(0.,dot(ray,sun));
  sky+=vec3(.36,.20,.064)*pow(lightSide,6.);
  // Sample the surveyed banks in the reflection direction. Use a soft
  // horizon instead of a hard cutoff when a wave tips a ridge into view.
  float ridge=0.;
  if(depth<2.7&&zoom<40.){
    for(int i=1;i<=6;i++){
      float d=.061*float(i*i);
      vec2 at=p+vec2(ray.x,-ray.y)*d;
      vec3 probe=sampleTerrain(at);
      float bank=1.-smoothstep(.01,.27,probe.b);
      float height=unpackZ(probe.rg)*gain+.092*bank;
      ridge=max(ridge,bank*smoothstep(-.106,.22,height-z-ray.z*d));
    }
    ridge*=1.-smoothstep(1.95,2.7,depth);
    ridge*=1.-smoothstep(22.,40.,zoom);
  }
  vec3 reflection=mix(sky,vec3(.069,.108,.099)+.068*bottom.r,ridge);
  vec3 pool=mix(bed,reflection,fresnel)*(.99-.19*ridge);
  pool*=1.-shade*.39;
  // Broaden the sun lobe as ripples become subpixel, conserving energy.
  float pixel=max(length(dx),length(dy));
  float blur=smoothstep(.003,.032,pixel);
  float sparkle=astraWaterGlint(ray,sun,.062+.113*blur);
  float sheen=.105*pow(lightSide,21.)+.12*pow(grazing,2.);
  pool+=vec3(1.,.825,.564)*(sparkle+sheen)*(1.-shade)*(1.-ridge);
  pool-=vec3(.091,.114,.131)*dot(n.xy,viewToEye.xy);
  float runup=.5+.5*cos(19.*depth+waterTime*2.16+wind.g*6.+4.*bottom.g);
  float foam=seaMix*exp(-depth*6.5)*smoothstep(.61,1.16,runup+bottom.g+1.13*n.x);
  pool+=vec3(.311,.37,.36)*foam*(1.-blur*.83);
  return pool;
}`

const reliefCode=`
uniform highp sampler2D grain;
uniform float nearMix;
// Same registration as the painted cone in tools/world_surface.py.
// Follow the fall line so snow tongues and exposed ridges run downhill.
vec3 fujiSlope(vec2 p){
  vec2 delta=p-vec2(10448.,6939.)/36.;
  float r=length(delta);
  float influence=1.-smoothstep(4.6,6.2,r);
  if(influence<=0.)return vec3(0.);
  vec3 warp=textureLod(grain,delta*.125,0.).rgb-.5;
  vec2 axis=delta/max(.42,r);
  vec2 uv=axis*.135+delta*.031+warp.rg*.044;
  float branch=textureLod(grain,uv+warp.gb*.012,0.).g;
  float ravine=textureLod(grain,uv*1.83+axis.yx*.065,0.).g;
  float cut=clamp((branch-.5)*2.65+(ravine-.5)*1.55+warp.g*.55,-1.,1.);
  float rim=1.-smoothstep(.09,.48,r+.075*warp.g);
  return vec3(influence,cut*smoothstep(.24,1.1,r)*influence,rim);
}
float crag(vec2 p,float z){
  vec3 tex=textureLod(grain,p*.093,0.).rgb;
  vec2 q=mat2(.87,-.5,.5,.87)*p*.155+.046*tex.rg;
  vec3 f=textureLod(grain,q,0.).rgb;
  float ridges=1.-abs(2.*f.g-1.);
  vec3 fuji=fujiSlope(p);
  float gullies=.145*fuji.y+.195*fuji.z;
  return nearMix*smoothstep(.006,.13,z)*(.024*(tex.g-.5)+.055*(f.r-.5)+.03*(ridges-.7)+.008*(tex.b-.5)-gullies);
}`
const groundCode=`
// A pale gravel bed beneath a thin film of water. Stable world coordinates
// keep the cobbles fixed while the engine composites the current above them.
vec3 fordBed(vec2 p,float track,vec3 dust,float detail){
  float shoal=smoothstep(.12,.77,track+.13*dust.r);
  vec3 gravel=mix(vec3(.26,.43,.39),vec3(.69,.605,.438),shoal);
  gravel+=.14*dust.b+.10*dust.g;
  vec2 uv=mat2(.8,-.6,.6,.8)*p*vec2(14.,18.);
  vec3 seed=fract(vec3(floor(uv).xyx)*vec3(.1031,.1030,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  seed=fract((seed.xxy+seed.yzz)*seed.zyx);
  vec2 q=fract(uv)-.5-(seed.xy-.5)*.38;
  float radius=.105+.185*seed.z;
  float edge=length(q)-radius;
  float stone=(1.-smoothstep(-.025,.065,edge))*smoothstep(.16,.52,seed.x);
  vec3 pebble=mix(vec3(.43,.41,.32),vec3(.88,.86,.73),seed.y);
  pebble+=.26*clamp((q.x-q.y)/radius,-1.,1.);
  gravel=mix(gravel,pebble,stone*detail);
  float ripple=1.-smoothstep(.02,.07,abs(length(q+vec2(-.045,.04))-radius-.065));
  gravel+=vec3(.24,.32,.34)*ripple*step(.46,seed.x)*detail;
  return mix(gravel,vec3(.31,.563,.529),.2);
}
// Same low-frequency distribution as the population pass. With distance
// the canopy becomes a lit ground layer, rather than shrinking to pinpoints.
float grovePattern(vec2 p){
  vec2 dims=vec2(textureSize(canopyField,0));
  return 3.8*(texture(canopyField,(p*.77+1.)/dims).r-.5)+
         2.45*(texture(canopyField,(p*2.35+1.)/dims).r-.5);
}
vec3 daylight(vec3 n,float shade){
  float dusk=1.-smoothstep(.20,.64,sun.z);
  vec3 sky=mix(vec3(.39,.45,.546),vec3(.209,.267,.378),dusk);
  vec3 key=mix(vec3(.98,.927,.818),vec3(1.63,1.167,.737),dusk);
  float beam=smoothstep(-.045,.155,dot(n,sun))*max(0.,dot(n,sun));
  return sky*(.68+.32*n.z)+key*beam*(1.-shade*.965);
}
// The short 81–206 route crosses high dry ground and a reclaimed apron.
// Paint on the actual terrain. No extra travel flags, water cells or pick IDs.
vec3 kiyosuSlope(vec3 src,vec2 pos,vec3 normal,float shade,float wet,float z){
  vec2 p=pos-vec2(240.5,184.5);
  if(!grading||abs(p.x)>1.52||p.y<.41||p.y>3.49||wet>.97||zoom>=24.)return src;
  vec3 earth=textureLod(grain,p*.61,0.).rgb-.5;
  vec3 grit=textureLod(grain,p*2.43,0.).gba-.5;
  float detail=1.-smoothstep(10.,24.,zoom);
  float area=(1.-smoothstep(1.02,1.51,abs(p.x)))*smoothstep(.41,.64,p.y)*(1.-smoothstep(3.1,3.49,p.y));
  float blend=area*detail*(1.-smoothstep(.0,.67,wet));
  vec3 sunColor=daylight(normal,shade);
  float track=abs(p.x+.033*sin(4.1*p.y)+.032*earth.g+.016*grit.r);
  vec2 q=vec2(abs(p.x)+.022*sin(p.y*4.)+.018*earth.g,p.y+.08*p.x+.015*earth.r);
  vec2 cell=(q-vec2(.177,.71))*vec2(3.05,3.52);
  cell.y+=.29*floor(cell.x)+step(p.x,0.)*.67;
  vec2 edge=abs(fract(cell)-.5);
  float border=max(edge.x,edge.y);
  float seed=textureLod(grain,(floor(cell)+.5)/512.,0.).a;
  float crop=clamp(seed+.21*earth.b,.0,1.);
  vec3 field=mix(vec3(.31,.405,.143),vec3(.754,.631,.265),crop);
  float line=sin(q.x*395.+2.8*grit.r);
  float rows=1.-smoothstep(2.,5.,zoom);
  field*=.96+.48*earth.g+.23*grit.r+.19*grit.g+.18*grit.b+.07*line*rows;
  // Saturated banks retain their survey silhouette. Wet paddies only occur
  // below the slope at the river side of the market.
  float water=(1.-smoothstep(.113,.19,z))*step(.45,seed)*smoothstep(.93,.98,normal.z);
  field=mix(field,vec3(.405,.497,.423)+earth.g*.34+.16*grit.g+.049*line*rows,water);
  float lip=smoothstep(.431,.47,border);
  field=mix(field,vec3(.321,.317,.153)+.27*earth.r+.206*grit.r,lip);
  field+=vec3(.13,.105,.047)*smoothstep(.467,.49,border);
  float plots=smoothstep(.155,.225,q.x)*smoothstep(.78,1.01,p.y)*(1.-smoothstep(.47,.88,z));
  plots*=smoothstep(.72,.92,normal.z)*(1.-smoothstep(.01,.14,.38-max(abs(p.x),abs(p.y-2.75))));
  src=mix(src,field*sunColor,blend*plots*.76);
  float worn=1.-smoothstep(.041,.117,track+.052*earth.b+.049*grit.g);
  float rut=1.-smoothstep(.003,.015,abs(track-.044));
  vec3 road=vec3(.717,.581,.397)*(1.+.49*earth.g+.24*earth.r+.24*grit.g+.21*grit.b-.138*rut);
  return mix(src,road*sunColor,blend*worn*.89);
}
vec3 landscape(vec3 paint,vec3 source,vec2 p,float z,vec3 n,float shadow,float land,float road){
  vec3 wide=texture(grain,p*.081).rgb;
  vec2 q=mat2(.8,-.6,.6,.8)*p;
  vec4 fleck=texture(grain,q*.217+wide.rg*.051);
  vec3 grit=texture(grain,p*.863).gba;
  vec3 sandGrain=texture(grain,q*1.73).gba;
  float t=wide.g*.34+fleck.g*.31+fleck.b*.21+grit.g*.14;
  float slope=1.-n.z;
  float high=smoothstep(.34,.66,z);
  float rock=smoothstep(.105,.32,slope+.23*high+.38*(t-.51));
  float snow=smoothstep(.49,.70,z-.19*slope+.12*(t-.5));
  float shelter=clamp(dot(n.xy,vec2(-.8,.6))/max(.1,n.z)*.85,-1.,1.);
  float density=.29+grovePattern(p)*.39+min(.22,z)-.31*length(n.xy)+.23*shelter-.27*(1.-smoothstep(.04,.07,z));
  float wood=stands<0.?0.:smoothstep(.04,.88,density+(fleck.g-.5)*.97)*
    (1.-smoothstep(.13,.245,slope))*smoothstep(.008,.028,z)*(1.-smoothstep(.32,.42,z))*(1.-smoothstep(.03,.42,road));
  float dry=smoothstep(.26,.74,wide.r+.38*(fleck.g-.5)+.17*(grit.g-.5));
  vec3 grass=mix(vec3(.245,.321,.155),vec3(.642,.562,.327),dry);
  grass*=1.-.16*max(0.,shelter);
  grass=mix(grass,source,.115)+vec3(.31,.29,.22)*(t-.5);
  grass+=vec3(.096,.091,.07)*(grit.y+grit.z+sandGrain.y-1.5);
  // Rotate paddies within each river basin. Banks, woodland and road
  // shoulders stop the furrows before they cross into another land use.
  float farms=(1.-smoothstep(.007,.069,slope))*(1.-smoothstep(.083,.159,z))*
    smoothstep(.32,.56,wide.r+.11*fleck.g)*(1.-smoothstep(.05,.42,road))*(1.-wood);
  vec2 v=q*vec2(2.86,1.76)+.46*wide.rg+.038*fleck.rg;
  vec2 parcel=abs(fract(v)-.5);
  float bund=smoothstep(.45,.498,max(parcel.x,parcel.y));
  float crop=textureLod(grain,(floor(v)+.5)/512.,0.).a;
  float line=crop>.56?v.x:v.y;
  float rows=cos(line*51.)*(1.-smoothstep(.014,.067,fwidth(line)));
  vec3 straw=mix(vec3(.306,.37,.191),vec3(.736,.64,.385),crop);
  float parcels=1.-smoothstep(.036,.157,max(fwidth(v.x),fwidth(v.y)));
  grass=mix(grass,straw*(.98-.33*bund+.087*rows+.21*(grit.r-.5)),farms*parcels*.84);
  // Oblique cliff projections break the horizontal height contours.
  vec2 ledge=vec2(q.x*.12+z*.68,q.y*.085+z*.39)+wide.rg*.067;
  vec3 bed=texture(grain,ledge+fleck.gb*.024).rgb;
  vec3 cracks=texture(grain,ledge*3.16+grit.rg*.008).rgb;
  float joint=1.-smoothstep(.015,.084,abs(bed.g+.18*cracks.g-.57));
  vec3 stone=mix(vec3(.293,.277,.245),vec3(.768,.727,.621),
    smoothstep(.19,.83,.39*wide.g+.36*bed.r+.25*cracks.g));
  stone*=.96+.43*(grit.g-.5)+.30*(bed.b-.5)-.2*joint+.32*(cracks.g-.5);
  // Eroded spurs follow the vertical projections of the slope. Keep
  // the long fractured faces readable beyond the mesh detail range.
  vec2 scar=vec2(q.x+.34*q.y,q.y+.69*z*gain)+.17*wide.gr;
  vec3 seam=texture(grain,scar*vec2(.28,.087)+.047*bed.gb).rgb-.5;
  float ribs=1.-smoothstep(.012,.178,abs(seam.g+.28*seam.b));
  stone=mix(stone,vec3(.243,.242,.228),.37*ribs)*(.96+.59*seam.r);
  float talus=smoothstep(.06,.24,slope+.34*(t-.5)+seam.r*.24);
  vec3 mat=mix(grass,stone,max(rock,talus*.72));
  mat=mix(mat,vec3(.90,.907,.853)+.12*(t-.5),snow);
  float sand=(1.-smoothstep(.003,.013,z+.007*(fleck.g-.5)))*(1.-rock);
  float tide=smoothstep(.0003,.0057,z+.0014*(grit.r-.5)+.002*(wide.g-.5));
  vec3 shore=mix(vec3(.311,.276,.221),vec3(.782,.679,.505),tide);
  mat=mix(mat,shore*(.76+.46*grit.g+.146*(sandGrain.b-.5)),sand);
  vec3 rough=normalize(n+vec3(fleck.b-.5,grit.g-.5,0.)*(.21+rock*.41)+rock*vec3(bed.gb-.5,0.)*.57);
  if(dressed&&zoom<39.){
    float detail=1.-smoothstep(9.,39.,zoom);
    vec2 turf=q*.92+.074*wide.rg;
    vec3 duff=texture(finishes,vec3(turf,9.)).rgb;
    vec2 turfN=texture(finishes,vec3(turf,10.)).rg*2.-1.;
    float cavities=texture(finishes,vec3(turf,11.)).r;
    float litter=1.-.82*max(sand,farms);
    mat*=1.+detail*(1.-rock)*litter*((duff.g-.32)*.86+(cavities-.88)*.42);
    rough=normalize(rough+vec3(turfN,0.)*detail*litter*(1.-rock)*.23);
    // Granite ledges erode across the slope. Warp the beds along both
    // axes so a vertical cliff doesn't inherit stretched meadow texels.
    vec2 face=vec2(q.x+.64*q.y,z*gain+.38*q.y)*.51+.16*bed.gb+.041*fleck.gb;
    vec3 cliff=texture(finishes,vec3(face,0.)).rgb;
    vec2 grainN=texture(finishes,vec3(face,1.)).rg*2.-1.;
    float fracture=abs(fract(3.4*face.y+.5*face.x)-.5);
    float strata=1.-smoothstep(.01,.09+fwidth(face.y),fracture);
    mat*=1.+detail*rock*((cliff.g-.46)*1.02-.32*strata-.1*joint);
    rough=normalize(rough+vec3(grainN,0.)*detail*rock*.60);
  }
  rough=normalize(rough+vec3(seam.gb,0.)*.72*talus);
  vec3 lit=mat*daylight(rough,shadow);
  float cover=wood*(.46+.54*max(0.,stands));
  vec3 canopy=mix(vec3(.102,.158,.114),vec3(.349,.361,.164),wide.r);
  vec3 clump=normalize(n+vec3(fleck.gb-.5,0.)*1.76);
  lit=mix(lit,canopy*daylight(clump,shadow)*(.71+.55*grit.r),cover);
  lit+=vec3(.012,.024,.043)*(1.+.44*shadow);
  vec3 fuji=fujiSlope(p);
  if(fuji.x>0.){
    // The painted cap is warm white at the crest, blue on the flanks.
    // Evaluate the unlit pigment so turning the sun cannot move the snowline.
    float blue=smoothstep(.026,.145,source.b-source.r)*smoothstep(.01,.058,source.b-source.g);
    float cap=smoothstep(.38,.54,z);
    float zone=max(cap,blue*smoothstep(.09,.24,z));
    float accumulation=z+.133*fuji.y+.23*(t-.5)+.065*(bed.b-.5)-.09*slope;
    float snowpack=smoothstep(.275,.425,accumulation);
    float sunlit=smoothstep(-.22,.85,dot(n,sun))*(1.-.82*shadow);
    vec3 basalt=mix(vec3(.14,.205,.30),vec3(.36,.49,.65),sunlit);
    basalt=mix(basalt,source,.29)*(.8+.38*bed.b+.31*fuji.y-.17*joint);
    vec3 ice=mix(vec3(.34,.51,.74),vec3(.78,.88,.98),sunlit);
    ice=mix(ice,vec3(.984,.987,1.),smoothstep(.47,.65,z)*(.32+.53*sunlit));
    ice+=.054*fuji.y+.25*(t-.5)+.097*(grit.g-.5)-.13*fuji.z;
    lit=mix(lit,mix(basalt,ice,snowpack),fuji.x*zone);
  }
  return mix(paint,lit,land*region);
}`

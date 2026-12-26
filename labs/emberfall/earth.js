const library=MATERIAL_BANK
const season={value:0}
const pond={value:null},pondVP={value:new M()},mirrorStrength={value:0}
let terrainMesh
const waterLevel={value:0},snowLevel={value:0}
function coverProfile(x,z){
 const apron=smooth(9,40,Math.hypot(x,z))
 const ripple=(.035+.145*apron)*(hill(x*1.08,z*1.08)-.5)+.035*(hill(x*5,z*5)-.5)
 const sill=clamp(.062+ripple+.124*(hill(x*.31,z*.31)-.45),0,.22)
 const yard=smooth(2.82,4.18,Math.max(Math.abs(x),Math.abs(z-1)*.65))
 const snow=yard*(.7+.3*hill(x*.42,z*.42))
 return [sill,snow]
}
function coverAt(x,z){
 const [sill,profile]=coverProfile(x,z)
 return [Math.max(0,waterLevel.value-sill)*(1-smooth(28,53,Math.hypot(x,z))),snowLevel.value*profile]
}
function snowFloor(x,z){
 const base=height(x,z)
 return snowLevel.value>0?base+coverAt(x,z)[1]*(1-.67*packedAt(x,z)):base
}
const tracks=createCoverageField({width:512,height:512,cell:1/8,origin:[-32,-48]})
const trackBytes=tracks.bytes
const trackMap=new T.DataTexture(trackBytes,512,512,T.RedFormat)
trackMap.minFilter=trackMap.magFilter=T.LinearFilter
trackMap.needsUpdate=true
await Promise.all(Object.values(library).map(async set=>{
 for(const key of ['color','armh','normal']){
  const img=new Image()
  img.src=set[key];await img.decode()
  const t=new T.Texture(img)
  t.wrapS=t.wrapT=T.RepeatWrapping
  if(key==='color')t.colorSpace=T.SRGBColorSpace
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  t.needsUpdate=true
  set[key]=t
 }
}))
function finishMaterial(set,options={}){
 const {color,normal,armh}=library[set]
 const m=new T.MeshStandardMaterial({map:color,normalMap:normal,roughnessMap:armh,metalnessMap:armh,metalness:1,roughness:1,...options})
 m.normalScale.setScalar(.78)
 return m
}
// Modified in the standard light pass, preserving PCF, environment and output space.
function groundMaterial(){
 const m=finishMaterial('brown_mud_03')
 m.onBeforeCompile=s=>{
  const soil=library.forest_ground_04
  Object.assign(s.uniforms,{...climate,pond,pondVP,mirrorStrength,waterLevel,snowLevel,tracks:{value:trackMap},season,dryMap:{value:soil.color},dryN:{value:soil.normal},dryARM:{value:soil.armh},ink})
  s.vertexShader=`varying vec3 wp;varying vec2 layer;
   attribute vec2 retention;uniform float waterLevel,snowLevel;uniform sampler2D tracks;
  `+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec2 st=(position.xz+vec2(32.,48.))/64.;
    float trampled=0.;
    if(snowLevel>0.&&all(greaterThan(st,vec2(0)))&&all(lessThan(st,vec2(1))))trampled=texture2D(tracks,st).r;
    float waterHeight=max(0.,waterLevel-retention.x)*(1.-smoothstep(28.,53.,length(position.xz)));
    float snowHeight=snowLevel*retention.y*(1.-.67*trampled);
    layer=vec2(waterHeight,snowHeight);
    transformed.y+=max(waterHeight,snowHeight);
    wp=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  s.fragmentShader=`varying vec3 wp;varying vec2 layer;uniform float waterLevel,snowLevel,mirrorStrength;uniform sampler2D pond;uniform mat4 pondVP;
   uniform sampler2D dryMap,dryN,dryARM;
   uniform float ink,rain,snow,season;uniform sampler2D tracks;uniform vec3 horizon;
   float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
   float soilNoise(vec2 p){
    vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   `+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 p=wp.xz, uvM=vec2(p.x,-p.y)*.345;
    vec2 uvD=mat2(.78,-.625,.625,.78)*uvM*.681;
    float n=soilNoise(p*.23)*.56+soilNoise(p*.87)*.29+soilNoise(p*2.9)*.15;
    float lane=p.x+.32*sin(.47*p.y)+.036*p.y;
    float rut=abs(abs(mod(lane+3.25,6.5)-3.25)-.774);
    float trench=(1.-smoothstep(.028,.115,rut+.055*(n-.5)))*smoothstep(.12,.62,soilNoise(p*.41)+.14);
    vec4 mud=texture2D(roughnessMap,uvM), dry=texture2D(dryARM,uvD);
    float earth=smoothstep(.32,.68,n+.47*(dry.a-mud.a)+trench*.38);
    float micro=.028*(.5-n)+.024*(mud.a-.45)-.009*trench;
    float water=smoothstep(.0,.014,waterLevel)*smoothstep(.002,.023,layer.x-layer.y-micro)*smoothstep(.0,.005,layer.x);
    vec3 dryC=texture2D(dryMap,uvD).rgb*mix(vec3(1.4,1.33,1.17),vec3(.61,.94,.51),smoothstep(.4,.82,soilNoise(p*.37)));
    vec3 wetC=texture2D(map,uvM).rgb;
    vec4 arm=mix(dry,mud,earth);
    diffuseColor.rgb=mix(dryC,wetC,earth)*.69*arm.r*(1.04-.19*rain-.43*water-.28*trench)*(.81+.46*soilNoise(p*.59));
    if(ink>.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.32,.115),.58);
   `).replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix(mix(clamp(arm.g,.45,.94)-rain*.17,.125,water),.79,powder);
   `).replace('#include <metalnessmap_fragment>','float metalnessFactor=arm.b;')
   .replace('#include <normal_fragment_maps>',`
    vec3 dN=texture2D(dryN,uvD).xyz*2.-1.;
    dN.xy=mat2(.78,.625,-.625,.78)*dN.xy;
    vec3 bN=mix(dN,texture2D(normalMap,uvM).rgb*2.-1.,earth);
    float detail=1.-smoothstep(5.,23.,length(vViewPosition));
    bN.xy+=.22*detail*(texture2D(normalMap,uvM*3.64).rg*2.-1.);
    bN.x+=.26*trench*sign(lane-6.5*round(lane/6.5))*sign(.774-abs(lane-6.5*round(lane/6.5)));
    bN.xy*=mix(.64,1.17,detail)*(1.-.91*water)*(1.-.66*powder);
    if(tread>.001){
     vec2 tc=(p+vec2(32.,48.))/64.;
     vec2 gx=vec2(.001953125,0.), gz=gx.yx;
     vec2 slopeTrack=vec2(texture2D(tracks,tc+gx).r-texture2D(tracks,tc-gx).r,
                         texture2D(tracks,tc-gz).r-texture2D(tracks,tc+gz).r);
     bN.xy+=slopeTrack*min(.68,snowLevel*2.85);
    }
    if(rain>.0&&water>.1){
     vec2 g=p*3.1,ds=fract(g)-.5;
     float age=fract(season*2.4+hash(floor(g))),r=length(ds);
     bN.xy+=ds*.22*sin(62.*(r-age*.46))*(1.-age)*(1.-smoothstep(.03,.12,abs(r-age*.46)));
    }
    if(water>.01){
     vec2 swell=vec2(soilNoise(p*vec2(2.8,9.)+season*vec2(.61,1.54)),soilNoise(p*vec2(5.3,17.)-season*vec2(1.27,2.8)))-.5;
     bN.xy+=swell*(.105+.127*rain)*water;
    }
    normal=normalize(mix(normalize(tbn*bN),viewMatrix[1].xyz,water*.38));
   `).replace('#include <opaque_fragment>',`
    vec3 r=reflect(-normalize(vViewPosition),normal);
    float upness=dot(r,viewMatrix[1].xyz);
    float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    outgoingLight+=water*(.067+.61*grazing)*horizon*mix(.18,.91,smoothstep(.08,.47,upness))*(1.-ink);
    if(water>.001 && mirrorStrength>0.){
     vec4 reflected=pondVP*vec4(wp,1.);
     vec2 coord=.5+.5*reflected.xy/max(.001,reflected.w);
     float edge=smoothstep(0.,.045,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
     vec3 image=texture2D(pond,coord+bN.xy*vec2(.047,.215)).rgb;
     float strength=water*edge*mirrorStrength;
     vec3 deep=outgoingLight*vec3(.29,.36,.4)+image*(.145+grazing*.46);
     outgoingLight=mix(outgoingLight,deep,strength);
    }
    #include <opaque_fragment>`)
 }
 return m
}

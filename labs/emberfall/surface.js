// Material model shared by full skeletons, baked poses and attached weapons.
// Albedo in these atlases is untagged. Decode exactly once before linear lighting.
const ink={value:0}
const keyDirection=new T.Vector3(-.83,1.22,.35).normalize()
const atmosphere=new T.Color(.48,.54,.565)
const climate={
 flare:{value:new T.Vector4()},
 key:{value:new T.Color()},fill:{value:new T.Color()},cloud:{value:0},night:{value:0},
 horizon:{value:new T.Color()},zenith:{value:new T.Color()},glow:{value:new T.Color()},
 snow:{value:0},rain:{value:0},shafts:{value:1},mistDensity:{value:.01},
 fogNear:{value:new T.Color()},fogFar:{value:new T.Color()},fogRate:{value:.009}
}
// Local coordinates keep granular deposits and water runs attached to moving meshes.
const coatingGLSL=`
uniform float layerSnow,layerWet,seconds;
float frostNoise(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 h=fract(52.982*fract(dot(a,vec2(.067,.00583))+vec4(0.,.067,.00583,.07283)));
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
vec3 coating(vec3 p,float up,float hold){
 float cover=0.,wet=0.,drop=0.;
 if(layerSnow>0.){
  vec2 q=p.xz+p.y*vec2(.53,.79);
  float fleck=frostNoise(q*13.)*.58+frostNoise(q*81.)*.42;
  float edge=up+.88*(fleck-.5)+hold;
  cover=layerSnow*smoothstep(.24,.68,edge)*(.80+.20*fleck);
 }
 if(layerWet>0.){
  float track=p.x+.63*p.z;
  vec2 uv=vec2(track*68.,p.y*6.+seconds*1.23);
  float run=frostNoise(uv)*.72+.28*frostNoise(uv*vec2(.27,1.7));
  drop=smoothstep(.69,.86,run)*smoothstep(.0,.08,1.-up);
  wet=layerWet*(1.-cover)*(.68+.22*up+.26*run);
 }
 return vec3(cover,wet,drop);
}
`
const surfaceModel=`
uniform vec3 lightTint,skyTint;uniform vec4 firePos;
uniform float ink;
${coatingGLSL}
uniform vec3 keyDirection;
float mottling(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 vec4 r=fract(52.982*fract(dot(i,vec2(.067,.00583))+vec4(0.,.067,.00583,.07283)));
 return mix(mix(r.x,r.y,u.x),mix(r.z,r.w,u.x),u.y);
}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-world);
 float id=floor(tile+.5);
 bool face=id==3.||id==10.||id==0.||id==1.;
 bool horse=id>=16.;
 bool helmet=id==4.||id==11.;
 bool plate=helmet||((id==7.||id==13.)&&abs(local.x)<.224)||((id==9.||id==15.)&&local.y>.81);
 bool leather=horse||id==0.||id==6.||id==12.;
 vec3 base=C;
 float steel=0.,rough=.78,cavity=1.,thread=0.;
 float wear=mottling((local.xy+local.z*.57)*86.);
 if(id>=0.){
  vec2 st=(vec2(mod(id,4.),floor(id/4.))+clamp(coord,.001,.999))/vec2(4.,3.);
  vec4 paint=texture2D(fabric,st);
  if(paint.a<.45)discard;
  vec3 t=tangentW.xyz-n*dot(n,tangentW.xyz);
  vec2 rg=(texture2D(relief,st).rg*2.-1.)*vec2(1.,-1.);
  float detail=length(rg);
  if(dot(t,t)>.0001){
   t=normalize(t);vec3 b=sign(tangentW.w)*cross(n,t);
   rg*=ink>.5?.32:.88;
   n=normalize(t*rg.x+b*rg.y+n*sqrt(max(.075,1.-dot(rg,rg))));
  }
  float y=dot(paint.rgb,vec3(.26,.6,.14));
  float dy=texture2D(fabric,st,2.2).g-paint.g;
  cavity=clamp(1.-dy*2.4,.50,1.);
  float dust=mottling(coord*211.)*.5+wear*.5;
  thread=smoothstep(.032,.125,paint.r-paint.g);
  // Derive local surface response from colour, normal variation and garment region.
  steel=plate?(.54+.31*smoothstep(.03,.28,y))*(1.-.78*thread):.0;
  rough=clamp((plate?.49:face?.73:leather?.65:.85)+.19*(dust-.5)+detail*.21+dy,.27,.94);
  base=pow(max(paint.rgb,vec3(.002)),vec3(1.56))*(face?1.44:horse?1.15:1.68);
  if(!face&&!horse&&id!=5.){
   vec3 tint=team<.5?vec3(.16,.25,.29):vec3(.85,.097,.036);
   base=mix(base,tint*(.06+y*1.39),thread*.71);
   if(plate){
    base+=tint*.008;
    #ifdef HERO
    // Lacquer keeps the source pattern, rivets and occlusion.
    vec3 lacquer=team<.5?vec3(.056,.23,.38):vec3(.77,.054,.013);
    base=mix(base,base*lacquer*1.4+lacquer*(.036+.075*y),.84);
    float brass=smoothstep(.35,.68,y)*smoothstep(.04,.19,detail);
    base=mix(base,vec3(.69,.37,.071)*(.31+y),brass*.77);
    rough=mix(rough,.34+.12*dust,.55);
    #endif
    if(fieldMode>.5)base=team>.5?base*vec3(1.7,.25,.095)+vec3(.109,.004,.001):base*vec3(.72,.68,.61);
   }else{
    float weave=sin(coord.x*2652.)*sin(coord.y*2416.);
    base*=1.+weave*.14*(1.-ink);
   }
  }
  if(horse)base*=vec3(1.22,1.01,.83);
  if(!face){
   float mud=(1.-smoothstep(.025,.59,local.y+(.5-dust)*.34))*(1.-ink);
   base=mix(base,vec3(.104,.064,.034)*(.32+dust),mud*.58);
   rough=mix(rough,.92,mud);
  }
 }else{
  steel=step(.55,C.r);rough=mix(.7,.26,steel)+.12*wear;
  base=pow(C,vec3(1.9))*(.52+.32*wear+.12*sin(local.z*93.));
 }
 vec3 coat=coating(local,mix(normalize(N).y,n.y,.25),helmet?.13:plate?.13:.02);
 if(helmet)coat.x*=.64+.36*smoothstep(.21,.69,wear);
 if(face){coat.x=0.;coat.y*=.37;}
 base=mix(base*(1.-coat.y*(plate?.21:.39)),vec3(.76,.845,.95)*(.87+.19*wear),coat.x);
 steel*=1.-coat.x;
 rough=mix(mix(rough,.175,clamp(coat.y,0.,1.)),.94,coat.x);
 if(dot(n,v)<0.)n=-n;
 vec3 l=keyDirection,h=normalize(l+v);
 float nl=dot(n,l),nv=max(dot(n,v),.0001),nh=max(dot(n,h),0.);
 float sunlit=1.-shadow(n);
 float wrap=face?.32:.09;
 float light=clamp((nl+wrap)/(1.+wrap),0.,1.)*sunlit;
 vec3 rgb;
 if(ink>.5){
  // Deliberate hue shifts inside the shadow band and a cut-paper highlight.
  float y=dot(base,vec3(.26,.63,.11));
  vec3 dye=team<.5?vec3(.042,.22,.43):vec3(.90,.041,.014);
  if(face)dye=vec3(.98,.58,.295);
  else if(horse)dye=mix(vec3(.115,.049,.058),vec3(.69,.385,.19),smoothstep(.04,.29,y));
  else if(id<0.)dye=steel>.5?vec3(.93,.89,.69):vec3(.41,.164,.065);
  else if(fieldMode>.5&&team<.5)dye=vec3(.095,.185,.25);
  if(id==2.||id==5.)dye=vec3(.023,.014,.036);
  if(!plate&&!face&&!horse&&id>=6.)dye=mix(vec3(.055,.049,.088),dye,.235+.72*thread);
  if(plate&&!helmet)dye=mix(dye,vec3(.91,.52,.12),.45*thread);
  vec3 pigment=dye*(.58+.28*smoothstep(.02,.19,y)+.24*step(.265,y));
  vec3 dark=mix(vec3(.008,.005,.022),pigment*vec3(.42,.39,.58),.37);
  // A view-side fill keeps folds visible even in the cast shadow.
  float fill=dot(n,normalize(vec3(.12,.8,.23)+v*.63));
  float ramp=.45*nl+.49*fill+.24*sunlit-.12;
  rgb=mix(dark,pigment*.54,smoothstep(-.05,.011,ramp));
  rgb=mix(rgb,pigment,smoothstep(.34,.41,ramp));
  rgb=mix(rgb,vec3(1.,.81,.49),smoothstep(.86,.88,nh)*steel*.78*(.42+.58*sunlit));
  rgb=mix(rgb,vec3(1.,.91,.65),step(nv,.254)*step(.19,nl)*(.27+.59*sunlit));
  rgb*=.65+.35*step(.91,cavity);
  rgb=mix(vec3(.005,.004,.014),rgb,smoothstep(.033,.092,nv));
 }else{
  // GGX direct response plus broad sky and ground reflections.
  float a=rough*rough,a2=a*a;
  float dn=nh*nh*(a2-1.)+1.;
  float D=a2/max(.00002,3.14159*dn*dn);
  float k=(rough+1.)*(rough+1.)*.125;
  float G=.25/((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k));
  vec3 f0=mix(vec3(face?.023:leather?.034:.026),clamp(base*.54+.115,.09,.81),steel);
  vec3 fres=f0+(1.-f0)*pow(max(0.,1.-dot(v,h)),5.);
  vec3 env=mix(vec3(.071,.052,.036),vec3(.27,.274,.285),smoothstep(-.1,.58,reflect(-v,n).y));
  vec3 diffuse=mix(vec3(.125,.10,.088),vec3(.31,.35,.42),.5+.5*n.y);
  vec3 skySpec=env*(f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-min(nv,1.),5.))*(1.-.6*rough);
  vec3 key=lightTint;
  rgb=(base*(1.-.44*steel)*diffuse+skySpec)*cavity*skyTint+key*(base*(1.-.51*steel)*light+min(vec3(2.),D*G*fres)*max(nl,0.)*sunlit);
  rgb+=base*vec3(.06,.05,.04)*smoothstep(.13,.87,dot(n,normalize(v+vec3(.0,.66,-.08))));
  float rim=pow(clamp(1.-nv,0.,1.),3.)*smoothstep(-.31,.18,nl);
  rgb+=key*.44*rim*(.14+.43*sunlit)*(horse?.38:1.);
  if(steel>.25){
   vec3 refl=reflect(-v,n);
   float horizon=exp(-9.*abs(refl.y-.14));
   rgb+=steel*(vec3(.096,.092,.086)*horizon+key*.58*pow(max(dot(refl,l),0.),36.)*sunlit);
  }
  if(face)rgb+=base*vec3(.21,.085,.054)*max(-nl,0.);
  if(id==2.||id==5.)rgb+=vec3(.081,.067,.064)*pow(1.-abs(dot(n,h)),3.);
  if(coat.y>0.){
   float sky=smoothstep(-.3,.64,reflect(-v,n).y);
   float edge=pow(clamp(1.-nv,0.,1.),3.);
   rgb+=skyTint*vec3(.39,.54,.68)*coat.y*(.092*sky+.38*edge+.55*coat.z*(.38+sky));
  }
  vec3 toFlame=firePos.xyz-world;
  float radiance=firePos.w/(2.+dot(toFlame,toFlame));
  rgb+=vec3(1.,.29,.061)*(base+.045+steel*.055)*radiance*(.23+.77*max(dot(n,normalize(toFlame)),0.));
  rgb*=mix(.24,1.,smoothstep(.0,.31,world.y));
 }
 float d=max(0.,length(cameraPosition-world)-5.)*haze*(ink>.5?.71:.88);
 gl_FragColor=vec4(mix(rgb,mist,1.-exp(-d*d)),1.);
}`


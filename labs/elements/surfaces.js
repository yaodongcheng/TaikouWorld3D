// Fixed world coordinates keep fracture plates anchored through adjacent casts.
const plateShader=`
  vec3 icePlates(vec2 pos){
    vec2 base=floor(pos),loc=fract(pos);
    float first=8.,second=8.,facet=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 offset=vec2(float(i),float(j)),id=base+offset;
      vec2 d=offset+.12+.76*vec2(hash(id+41.),hash(id+88.))-loc;
      float r=dot(d,d);
      if(r<first){
        second=first;first=r;facet=hash(id+29.);
      }else second=min(second,r);
    }
    return vec3(sqrt(second)-sqrt(first),facet,sqrt(first));
  }
`
const frozenFilm=`
    vec2 iceTilt=vec2(0.);
    float hoar=0.;
    if(f.a>.008){
      vec2 bent=p+contour*.074+fine*.025+rockNorm.xy*.007;
      vec3 plate=icePlates(mat2(.94,.342,-.342,.94)*bent*1.68);
      float line=plate.x;
      float width=.013+.043*grains;
      float crack=1.-smoothstep(.002,width,line);
      float seam=exp(-line*11.);
      float bubbles=smoothstep(.646,.82,grains)*(.12+.88*seam);
      float hairline=exp(-86.*icePlates(bent*4.19+2.7).x)*smoothstep(.44,.64,n(p*2.8));
      float cloud=n(p*.92+contour*.5)*.54+n(bent*3.23)*.31+grains*.15;
      float frostEdge=1.-smoothstep(.37,.99,f.a+.24*(cloud-.5));
      hoar=clamp(.11+smoothstep(.34,.8,cloud)*.61+seam*.28+frostEdge*.58+.21*bubbles,0.,1.);
      k.a=smoothstep(.10,.83,f.a+.28*(grains-.5)+.16*(stone-.5)+.47*(cloud-.49))*smoothstep(.01,.26,f.a);
      iceTilt=(vec2(plate.y,fract(plate.y*9.3))-.5)*.079+fine*.011+rockNorm.xy*(.02+hoar*.069);
      vec3 skyIce=texture2D(mirrorMap,rc+iceTilt*.26).rgb;
      vec3 baseIce=mix(vec3(.039,.132,.235),vec3(.124,.025,.051),blood);
      vec3 frostColor=mix(vec3(.45,.702,.84),vec3(.476,.26,.37),blood);
      vec3 strata=mix(baseIce,frostColor,hoar*hoar)*(.66+.37*plate.y+.23*stone);
      c=mix(c,c*(.42-.28*hoar)+strata*.66,k.a);
      vec3 scatterIce=strata*(.57+.32*cloud)+skyIce*(.17+.38*rim)*(1.-hoar*.65);
      float glint=smoothstep(.72,.86,grains)*hoar;
      scatterIce+=frostColor*(crack*(.16+.43*grains)*(.51+cloud)+seam*.083+bubbles*.32+glint*.28+hairline*.18);
      reflection=mix(reflection,scatterIce,k.a);
    }
`
const toxinFilm=`
    float toxin=texture2D(toxinMap,uvField).r*inside;
    float venom=0.;
    vec2 oozeTilt=vec2(0.);
    if(toxin>.004){
      float level=toxin-threshold;
      venom=smoothstep(-.04,.035,level+spatter*.5);
      vec2 drift=vec2(clock*.043,-clock*.026);
      vec2 swirl=vec2(n(p*1.48+drift),n(p*1.79-drift))-.5;
      float murk=.36*n(p*1.32+swirl*.82)+.28*n(p*3.4-swirl)+.17*stone+.19*n(p*10.+swirl*2.);
      float body=smoothstep(.29,.76,murk+.025*level);
      float lip=1.-smoothstep(.004,.076,abs(level));
      float depth=smoothstep(-.08,.59,level+.17*(stone-.52));
      vec3 tint=mix(vec3(.024,.039,.001),vec3(.315,.409,.006),body);
      vec2 tile=p*3.35,bin=floor(tile);
      float phase=fract(clock*(.28+.48*hash(bin+41.))+hash(bin+19.));
      vec2 spot=fract(tile)-.27-.46*vec2(hash(bin+12.),hash(bin+37.));
      float radius=.021+.111*phase,range=length(spot);
      float activeBubble=step(.69,hash(bin))*smoothstep(.05,.55,phase)*(1.-smoothstep(.8,1.,phase))*depth;
      float bubble=activeBubble*(1.-smoothstep(radius*.59,radius,range));
      float burst=activeBubble*exp(-54.*abs(range-radius));
      oozeTilt=swirl*.073+rockNorm.xy*(.16-.14*depth)+spot*bubble*6.;
      vec3 glossTox=texture2D(mirrorMap,rc+oozeTilt*.107).rgb;
      c=mix(c,c*vec3(1.,1.,.21)*(1.25-.46*depth)+tint*(.42+stone*.48)*arm.r,venom);
      vec3 lightTox=tint*(.22+.43*depth)*(.17+.92*arm.r)*(.53+.84*stone)*(1.-bubble*.69);
      lightTox+=glossTox*(.26+rim*.44)+vec3(.67,.75,.12)*(lip*(.055+.23*swirl.y)+burst*.29+
        bubble*smoothstep(.19,.87,dot(spot,vec2(-.7,-.7))/radius));
      reflection=mix(reflection,lightTox,venom);
    }
`

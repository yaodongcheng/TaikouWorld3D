// The right-bound copy of 日輪之章. Local coordinates and lens follow tools/career_desk.py.
// Only the desk (without a book) and the woodblock print are baked images.
function volumeSurfaces(art,print){
 const {PI}=Math,paths=new Map()
 function surface(w,h,width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const g=canvas.getContext('2d',{alpha:false})
  g.translate(width/2,height/2);g.scale(width/w,-height/h)
  return g
 }
 const paper='#d3c2a6',ink='#291e16'
 function rect(g,x,y,w,h,color,border=0){
  g.fillStyle=g.strokeStyle=color
  if(border){g.lineWidth=border;g.strokeRect(x-w/2,y-h/2,w,h)}
  else g.fillRect(x-w/2,y-h/2,w,h)
 }
 function picture(g,x,y,w,h){
  g.save();g.scale(1,-1)
  g.drawImage(print,x-w/2,-y-h/2,w,h)
  g.restore()
 }
 function glyph(g,c,x,y,size){
  if(!paths.has(c))paths.set(c,new Path2D(art.ink[c]))
  g.save();g.translate(x,y);g.scale(size/1024,size/1024);g.translate(-512,-368)
  g.fillStyle='#241b15';g.fill(paths.get(c))
  if(size<1.45){g.translate(size<.7?17:8,0);g.fill(paths.get(c))}
  g.restore()
 }
 function title(g,x,y,size,pitch){
  Array.from(art.title).forEach((c,i)=>glyph(g,c,x,y-pitch*[0,1.02,2.04,2.98][i],size*[1.03,.97,.835,.99][i]))
 }
 const cover=surface(15.4,20,1024,1344)
 rect(cover,0,0,15.4,20,'#293f51')
 cover.strokeStyle='#896c49';cover.lineWidth=.019
 cover.beginPath()
 for(let j=0;j<20;j++)for(let u=0;u<7;u++)for(const r of [.52,.72,.929]){
  const x=-6.52+u*2.02+.95*(j%2),y=j*.94-9.18
  cover.moveTo(x+r,y);cover.arc(x,y,r,0,PI)
 }
 cover.stroke()
 rect(cover,0,0,15.32,19.92,'#536373',.032)
 // Foil inlay and the shadow of the pasted title slip.
 for(const [d,col] of [[.40,'#96784c'],[.25,'#211b19'],[.14,'#ad916b']])
  rect(cover,-.49,-.7,11.56+d,13.16+d,col)
 picture(cover,-.49,-.7,11.56,13.16)
 const slip=surface(2.37,10.23,224,960)
 for(const [d,col] of [[.25,'#917456'],[.11,'#3f3427'],[0,paper]])
  rect(slip,0,0,2.13+d,9.99+d,col)
 rect(slip,0,0,1.836,9.64,ink,.031)
 title(slip,0,3.205,2.03,2.12)
 const text=surface(15.21,19.88,1152,1504),plate=surface(15.22,19.82,896,1168)
 for(const page of [text,plate]){
  rect(page,0,0,16,21,paper)
  rect(page,0,0,13.54,17.92,ink,.042)
  rect(page,0,0,13.24,17.62,ink,.024)
 }
 picture(plate,0,0,13.18,15.72)
 title(text,5.47,6.91,1.78,1.88)
 art.lines.forEach((line,j)=>{
  const x=3.53-j*1.568
  const widths=Array.from(line,c=>/[ぁ-ゖ]/.test(c)?.77:1)
  const pitch=16.42/widths.reduce((a,b)=>a+b),edges=[8.21]
  widths.forEach(w=>edges.push(edges.at(-1)-w*pitch))
  widths.forEach((w,i)=>glyph(text,line[i],x,(edges[i]+edges[i+1])/2,w===1?1.435:1.285))
  for(const [word,kana] of Object.entries(art.ruby)){
   const i=line.indexOf(word)
   if(i<0)continue
   const span=edges[i]-edges[i+word.length],step=Math.min(span/kana.length,.59)
   const start=edges[i]-(span-step*(kana.length-1))/2
   Array.from(kana).forEach((c,k)=>glyph(text,c,x+.8,start-k*step,Math.min(.53,step*1.09)))
  }
 })
 return [cover.canvas,text.canvas,plate.canvas,slip.canvas]
}

// Material indices: desktop, cloth, writing, flexible leaf, bare paper, blue board,
// cut paper edges, braided cord and title slip. Distances are in cm.
function volumeBinding(){
 const vertices=[]
 let lid=0
 function quad(a,b,c,d,n,m){
  for(const [p,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]])
   vertices.push(...p,...n,u,v,m,lid)
 }
 function block(x,y,z,w,h,t,top,edge){
  const l=x-w/2,r=x+w/2,b=y-h/2,f=y+h/2,k=z+t
  quad([l,b,k],[r,b,k],[r,f,k],[l,f,k],[0,0,1],top)
  quad([l,b,z],[r,b,z],[r,f,z],[l,f,z],[0,0,-1],edge===5?5:4)
  for(const [s,sign] of [[l,-1],[r,1]])
   quad([s,b,z],[s,f,z],[s,f,k],[s,b,k],[sign,0,0],edge)
  for(const [s,sign] of [[b,-1],[f,1]])
   quad([l,s,z],[r,s,z],[r,s,k],[l,s,k],[0,sign,0],edge)
 }
 quad([-70,-60,-.03],[70,-60,-.03],[70,60,-.03],[-70,60,-.03],[0,0,1],0)
 block(0,0,0,15.4,20,.18,5,5)
 block(0,0,.18,15.21,19.88,.807,4,6)
 lid=1
 block(0,0,1.096,15.14,19.84,.69,4,6)
 block(0,0,1.786,15.4,20,.18,1,5)
 block(-5.28,3.68,1.966,2.37,10.23,.23,8,5)
 function cord(a,b,axis){
  const point=(p,angle)=>{
   const q=p.slice(),n=[0,0,0]
   n[(axis+1)%3]=Math.cos(angle);n[(axis+2)%3]=Math.sin(angle)
   for(let i=0;i<3;i++)q[i]+=.07*n[i]
   return [q,n]
  }
  for(let i=0;i<10;i++){
   for(const [p,j] of [[a,i],[b,i],[a,i+1],[a,i+1],[b,i],[b,i+1]]){
    const [q,n]=point(p,j*Math.PI/5)
    vertices.push(...q,...n,0,0,7,lid)
   }
  }
 }
 cord([6.55,-10,2.04],[6.55,10,2.04],1)
 for(const y of [-10,10])cord([6.55,y,1.09],[6.55,y,2.04],2)
 for(const y of [-8.66,-3.8,3.8,8.66]){
  cord([6.55,y,2.04],[7.7,y,2.04],0)
  cord([7.7,y,1.1],[7.7,y,2.04],2)
 }
 return new Float32Array(vertices)
}

// Both sheets are narrow strips repeated across the page in the vertex shader.
// The writing sits above the lower stack. The woodcut rides the moving leaf.
const paperBands=88
function volumeWriting(){
 const strip=new Float32Array(81*2*10)
 for(let i=0;i<=80;i++)for(let j=0;j<2;j++){
  const u=i/80
  strip.set([(u-.5)*15.21,(j-.5)*19.88,.994,0,0,1,u,j,2,0],(2*i+j)*10)
 }
 return strip
}

// Integrate the binding's tangent along the paper instead of stretching its texture.
// The outer edge follows the board a little later than the root.
function volumeLeaf(){
 const xs=[0,.82,.89,...Array.from({length:65},(_,i)=>1.03+13.18*i/64),14.35,14.42,15.22]
 const out=new Float32Array(xs.length*2*10)
 return angle=>{
  let x=7.64,z=1.067,k=0
  for(let i=0;i<xs.length;i++){
   const b=xs[i],a=xs[Math.max(i-1,0)]
   const theta=angle-(.18+.59*((a+b)/30.44)**1.35)*Math.sin(angle)
   const c=Math.cos(theta),s=Math.sin(theta)
   x-=(b-a)*c;z+=(b-a)*s
   for(let j=0;j<2;j++){
    out[k++]=x-.017*s;out[k++]=(j-.5)*19.82;out[k++]=z-.017*c
    out[k++]=-s;out[k++]=0;out[k++]=-c
    out[k++]=b/15.22;out[k++]=j;out[k++]=3;out[k++]=0
   }
  }
  return out
 }
}

// Orthogonal camera axes are passed once per pose. The original desk plate
// uses the middle camera with an overscan lens, projected onto the table.
// Paper coordinates stay fixed to the sheet on both faces. u=0 at the seam.
const paperRelief=`
float hump(float d){return exp2(-d*d);}
float rise(vec2 p,float leaf,float lifted,float flex){
 float u=p.x,v=p.y;
 float edge=pow(u,5.)+.6*pow(abs(2.*v-1.),7.);
 float phase=leaf*2.71;
 float a=sin(31.*u+4.*sin(6.*v+phase)+phase);
 float b=sin(48.*v-8.*u+phase+1.6*sin(17.*u));
 float crown=.041+.020*a+.014*b;
 float crimp=(.058+.037*sin(33.*v+phase)+.018*sin(73.*v-5.*u))*edge;
 float corner=u-1.17*v-.78+.007*a;
 float dogear=max(0.,corner);
 float fold=hump(corner*49.)*(1.-smoothstep(.18,.33,v));
 float ridge=hump((u+.23*v+.015*b-.66-.12*leaf)*35.)*smoothstep(.54,.89,v);
 float h=crown+crimp+.063*fold+.074*ridge+5.8*dogear*dogear;
 float pressure=mix(.045,1.,lifted);
 float twist=flex*u*u*(.42*(v-.5)+.14*sin(7.*v+angle*2.+u*4.));
 return smoothstep(.0,.16,u)*(pressure*h+twist);
}
void wrinkle(){
 float leaf=mat==3?1.:0.;
 float signU=leaf*2.-1.;
 st.y=(float(gl_InstanceID)+uv.y)/float(${paperBands});
 local.y=(st.y-.5)*mix(19.88,19.82,leaf);
 vec2 p=vec2(leaf>.5?st.x:1.-st.x,st.y);
 float flex=sin(angle)*leaf;
 float lifted=smoothstep(.018,.52,angle);
 vec3 along=vec3(norm.z,0.,-norm.x);
 float h=rise(p,leaf,lifted,flex);
 float du=rise(p+vec2(.002,0.),leaf,lifted,flex)-rise(p-vec2(.002,0.),leaf,lifted,flex);
 float dv=rise(p+vec2(0.,.002),leaf,lifted,flex)-rise(p-vec2(0.,.002),leaf,lifted,flex);
 local+=norm*h;
 // The open corner lifts off the block. Paper edges have a soft, irregular cut.
 local+=along*signU*pow(p.x,12.)*(.023*sin(37.*p.y+leaf)+.014*sin(82.*p.y));
 local.y+=pow(abs(2.*p.y-1.),10.)*.026*sin(39.*p.x+4.*leaf);
 norm=normalize(norm-along*signU*du/(.004*15.22)-vec3(0.,dv/(.004*19.82),0.));
 raking=clamp(signU*du*7.7-dv*2.2,-.19,.15);
}`
const volumeVertex=`
in vec3 pos,normal;
in vec2 uv,kind;
uniform mat3 view;
uniform vec3 eye;
uniform float focal,angle;
out vec3 local,norm,world;
out vec2 st;
out float raking;
flat out int mat;
${paperRelief}
void main(){
 mat=int(kind.x);
 st=uv;
 local=pos;norm=normal;raking=0.;
 if(mat==2||mat==3)wrinkle();
 if(kind.y>.5){
  float c=cos(angle),s=sin(angle);
  mat2 spin=mat2(c,-s,s,c);
  vec2 axis=vec2(7.64,1.067);
  local.xz=axis+spin*(local.xz-axis);
  norm.xz=spin*normal.xz;
 }
 world=vec3(mat2(.99696,.07792,-.07792,.99696)*local.xy+vec2(-.6,-.9),local.z+.01);
 vec3 p=view*(world-eye);
 gl_Position=vec4(p.x*focal/18.,p.y*focal/15.75,1.1*p.z-16.,p.z);
}`
// The same seeded fibres govern the tide lines, edge oxidation and ragged flecks.
// Screen position and elapsed time never enter the pigment field.
const paperPatina=`
vec2 pulp(vec2 p){
 vec2 i=floor(p),f=fract(p);
 return textureLod(fibre,(i+.5+f*f*(3.-2.*f))/256.,0.).rg-.5;
}
float damp(vec2 p,vec2 origin,vec2 radius,float wobble){
 float d=length((p-origin)/radius)+wobble;
 float wash=1.-smoothstep(.78,1.035,d);
 float tide=1.-smoothstep(.006,.055,abs(d-.955));
 float inner=1.-smoothstep(.0,.034,abs(d-.765));
 return .38*wash+.54*tide+.13*inner;
}
vec3 agePaper(vec3 paint,vec2 p,float seed,float strength,float turning){
 vec2 q=p*vec2(15.2,19.9)+seed*vec2(25.6,61.2);
 vec2 cloud=pulp(q*.77)+.48*pulp(q*2.6)+.21*pulp(q*7.5);
 vec2 fine=pulp(q*18.3);
 float wiggle=.17*cloud.y+.048*fine.x;
 float rim=min(1.-p.x,1.31*min(p.y,1.-p.y));
 float tooth=clamp(rim*(1.+.7*cloud.x)+wiggle*.067,0.,.42);
 float edge=.56*exp(-tooth*26.)+.39*exp(-tooth*135.);
 float seam=.35*exp(-p.x*17.);
 float thumb=length((p-vec2(.984,.235+.05*seed))/vec2(.069,.105));
 float wear=.59*exp(-thumb*thumb)+.22*smoothstep(.65,1.,p.x);
 // Moisture enters from a cut edge; the irregular dry line is darker than its interior.
 float water=damp(p,vec2(.93+.079*seed,-.016),vec2(.24,.123),wiggle)
             +damp(p,vec2(.30+.4*seed,1.046),vec2(.242,.124),wiggle)
             +.74*damp(p,vec2(1.038,.77-.17*seed),vec2(.106,.137),wiggle);
 // Sparse foxing, grouped into small blooms in the outer margin.
 vec2 cell=q*3.8;
 vec2 spot=pulp(floor(cell));
 float dust=length(fract(cell)-.5-.59*spot);
 float freckles=smoothstep(.41,.52,spot.x+.19*cloud.x+.09*edge)
                *(1.-smoothstep(.018,.15+.12*spot.y,dust+.052*fine.y));
 float crease=abs(p.x-1.17*p.y-.78+.002*cloud.x);
 float pressed=(1.-smoothstep(.0005,.004,crease))*(1.-smoothstep(.18,.28,p.y));
 float stain=.16+.36*cloud.x+edge+seam+wear+.94*water+.85*freckles+.38*pressed;
 float ink=smoothstep(.12,.55,paint.g);
 float k=strength*ink*(.98+.24*turning);
 vec3 tint=vec3(.125,.23,.39)*max(.0,stain);
 return paint*(1.-k*tint+k*.073*cloud.y);
}`
const volumeFragment=`
uniform sampler2D desk,cover,writing,plate,slip,fibre;
uniform float angle;
uniform vec3 eye;
in vec3 local,norm,world;
in vec2 st;
in float raking;
flat in int mat;
out vec4 color;
${paperPatina}
float rectangle(vec2 p,vec2 size,float blur){
 vec2 d=abs(p)-size;
 float edge=min(max(d.x,d.y),0.)+length(max(d,0.));
 return 1.-smoothstep(-blur,blur,edge);
}
void main(){
 vec2 xy=local.xy;
 float c=cos(angle),s=sin(angle);
 if(mat==0){
  vec3 rel=world-vec3(5.5,-18.,43.5);
  vec3 p=vec3(dot(rel,vec3(.9877085,.156307,0)),dot(rel,vec3(-.141752,.895734,.421386)),dot(rel,vec3(-.065866,.416207,-.906881)));
  vec2 uv=.5+vec2(30./36.,30./31.5)*p.xy/p.z;
  vec3 wood=texture(desk,uv,-.55).rgb;
  float base=rectangle(xy-vec2(.12,-.13),vec2(7.81,10.1),.32);
  float ambient=rectangle(xy-vec2(.55,-.25),vec2(7.96,10.18),1.4);
  float halfSpan=7.64*abs(c)+.4;
  vec2 q=xy-vec2(7.64-7.64*c,-.14);
  float lid=rectangle(q,vec2(halfSpan,10.1),.39+5.*s);
  float key=rectangle(q-vec2(1.1+6.*s,-.22-1.5*s),vec2(halfSpan+.3,10.15),.95+3.*s);
  wood*=(1.-.48*base)*(1.-.29*ambient)*(1.-.51*lid)*(1.-.27*key);
  color=vec4(wood,1.);
  return;
 }
 vec3 n=normalize(norm);
 vec3 v=eye-world;
 v.xy=mat2(.99696,-.07792,.07792,.99696)*v.xy;
 bool blank=mat==3&&dot(n,v)<0.;
 if(blank)n=-n;
 vec2 grainUV=st*(mat==6?vec2(18.,.8):mat==8?vec2(2.37,10.23):vec2(15.2,19.9))*.20;
 vec2 grain=texture(fibre,grainUV,-.35).rg-.5;
 vec3 rgb=vec3(.827,.761,.651);
 float grainWeight=.34;
 if(mat==1){
  rgb=texture(cover,st,-.62).rgb;
  grainWeight=.22;
  rgb*=1.-.59*rectangle(xy-vec2(-5.18,3.56),vec2(1.23,5.15),.17);
  float line=abs(xy.x-6.55);
  rgb*=1.-.45*(1.-smoothstep(.04,.19,line));
  rgb*=.78+.22*smoothstep(.0,.008,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
 }else if(mat==2){
  rgb=texture(writing,st,-.74).rgb;
  rgb=agePaper(rgb,vec2(1.-st.x,st.y),0.,1.,s);
  grainWeight=.26;
  // Two light sources, one cut off as the sheet lifts from the text.
  float overhang=7.64-15.22*cos(angle-.44*s);
  float shade=smoothstep(overhang-1.-6.*s,overhang+.7+7.*s,xy.x);
  rgb*=1.-.46*shade;
  rgb*=1.-.23*exp(-abs(xy.x-7.64)*1.85);
 }else if(mat==3){
  vec3 printInk=texture(plate,st,-.62).rgb;
  float art=rectangle(st-.5,vec2(.427,.39),.016);
  if(blank){
   // A little of the print shows through the lifted sheet against the window.
   float transmission=.22*s*s*(.52+.48*st.x);
   rgb=mix(rgb,printInk,transmission);
  }else{
   rgb=printInk;
   grainWeight=mix(.26,.09,art);
  }
  rgb=agePaper(rgb,st,1.,blank?.95:1.-.82*art,s);
  rgb*=1.-.26*exp(-st.x*26.);
 }else if(mat==5){
  rgb=vec3(.16,.22,.26);
 }else if(mat==6){
  float cut=fract(st.y*10.);
  float strata=1.-smoothstep(.0,.16,min(cut,1.-cut));
  rgb=vec3(.64,.53,.38)*(1.-.18*strata);
  grainWeight=.14;
 }else if(mat==7){
  rgb=vec3(.76,.67,.52);
 }else if(mat==8){
  rgb=texture(slip,st,-.58).rgb;
  rgb=agePaper(rgb,st,2.,.48,s);
  grainWeight=.24;
 }
 // Warm window light, cool fill and contact occlusion at the sewn edge.
 float key=max(0.,dot(n,vec3(-.67,.18,.72)));
 float fill=max(0.,dot(n,vec3(.70,.58,.41)));
 vec3 light=vec3(.38,.37,.36)+max(n.z,0.)*.21+key*vec3(.43,.38,.33)+fill*vec3(.26,.33,.46);
 light+=vec3(-.003,.0005,.0035)*xy.x+.003*xy.y;
 if(mat==7)light+=.13;
 if(blank||mat==4){
  // Bounced light from the paper stack warms the inside of the turning sheet.
  light=mix(light,vec3(.90,.85,.79),.48*s);
  light*=.58+.42*smoothstep(0.,7.,length(local.xz-vec2(7.64,1.067)));
 }
 light*=1.+raking*(blank?-.55:1.);
 float noise=grainWeight*(grain.x+.46*grain.y);
 color=vec4(rgb*light*(1.+noise),1.);
}`

function bindWashiFibre(g){
 const fibre=new Uint8Array(256*256*2)
 let seed=34
 for(let i=0;i<fibre.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;fibre[i]=seed>>>24}
 g.texImage2D(g.TEXTURE_2D,0,g.RG8,256,256,0,g.RG,g.UNSIGNED_BYTE,fibre)
}

function paintVolume(canvas,desk,pages){
 const g=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'})
 if(!g)throw Error('WebGL 2 is unavailable for the book')
 const program=createProgram(g,volumeVertex,volumeFragment)
 const textures=[],buffers=[]
 const loc=name=>g.getUniformLocation(program,name)
 g.useProgram(program)
 g.enable(g.DEPTH_TEST)
 function texture(name,image){
  const unit=textures.length,tex=g.createTexture()
  textures.push(tex)
  g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,tex)
  g.uniform1i(loc(name),unit)
  if(image){
   g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true)
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image)
   for(const axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,axis,g.CLAMP_TO_EDGE)
  }else{
   // Tileable microscopic paper grain, independent of the ink and the hinged pose.
   bindWashiFibre(g)
  }
  g.generateMipmap(g.TEXTURE_2D)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
 }
 texture('desk',desk)
 pages.forEach((page,i)=>texture(['cover','writing','plate','slip'][i],page))
 texture('fibre',null)
 const leaf=volumeLeaf()
 function grid(data,usage){
  const vao=g.createVertexArray(),buffer=g.createBuffer()
  buffers.push({vao,buffer})
  g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buffer)
  g.bufferData(g.ARRAY_BUFFER,data,usage)
  for(const [key,size,offset] of [['pos',3,0],['normal',3,3],['uv',2,6],['kind',2,8]]){
   const i=g.getAttribLocation(program,key)
   g.enableVertexAttribArray(i);g.vertexAttribPointer(i,size,g.FLOAT,false,40,offset*4)
  }
  return {vao,buffer,count:data.length/10}
 }
 const binding=grid(volumeBinding(),g.STATIC_DRAW),sheet=grid(leaf(0),g.DYNAMIC_DRAW)
 const page=grid(volumeWriting(),g.STATIC_DRAW)
 const angle=loc('angle'),view=loc('view'),eye=loc('eye'),focal=loc('focal')
 function draw(t,moving){
  const width=Math.min(moving?1120:1680,Math.ceil(innerHeight*devicePixelRatio/7)*8)
  if(canvas.width!==width){canvas.width=width;canvas.height=width*7/8}
  g.viewport(0,0,canvas.width,canvas.height)
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  const f=t*t*(3-2*t),a=Math.PI*f,s=Math.sin(a)
  const x=-1+13*f,y=-20+4*f,z=38+3*f+4*s
  const dx=-.7+7.04*f-x,dy=-1.24+.35*f-y,dz=1+5.6*s-z
  const r=Math.hypot(dx,dy),d=Math.hypot(r,dz)
  g.uniform1f(angle,a)
  g.uniform1f(focal,52-11*f-9*s)
  g.uniform3f(eye,x,y,z)
  g.uniformMatrix3fv(view,false,[dy/r,-dx*dz/r/d,dx/d,-dx/r,-dy*dz/r/d,dy/d,0,r/d,dz/d])
  g.bindVertexArray(binding.vao)
  g.drawArrays(g.TRIANGLES,0,binding.count)
  g.bindVertexArray(page.vao)
  g.drawArraysInstanced(g.TRIANGLE_STRIP,0,page.count,paperBands)
  g.bindVertexArray(sheet.vao);g.bindBuffer(g.ARRAY_BUFFER,sheet.buffer)
  g.bufferSubData(g.ARRAY_BUFFER,0,leaf(a))
  g.drawArraysInstanced(g.TRIANGLE_STRIP,0,sheet.count,paperBands)
 }
 function dispose(){
  g.bindVertexArray(null)
  g.useProgram(null)
  textures.forEach(tex=>g.deleteTexture(tex))
  buffers.forEach(({buffer,vao})=>{g.deleteBuffer(buffer);g.deleteVertexArray(vao)})
  g.deleteProgram(program)
 }
 return {draw,dispose}
}

function careerVolume(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const canvas=document.createElement('canvas')
 canvas.className='still';canvas.setAttribute('role','img')
 canvas.width=8;canvas.height=7
 const duration=1000*22/30
 let active=false,ready=false,renderer,request=0,last=0,t=0,goal=0,motion=true,session=0
 let images,timer
 function decode(){
  return images??=Promise.all([volumeArt.desk,volumeArt.print].map(async src=>{
   const img=new Image()
   img.src=src;await img.decode()
   return img
  }))
 }
 function prepare(){
  // Delay until the title is visible. Don't create another GL context on the title.
  timer=setTimeout(()=>decode().catch(()=>{images=null}),350)
 }
 function update(now){
  request=0
  if(!active||!ready)return
  if(!motion||reduced.matches)t=goal
  else if(last){
   const delta=Math.max(0,now-last)/duration
   t=goal>t?Math.min(t+delta,goal):Math.max(t-delta,goal)
  }
  last=now
  renderer.draw(t,t!==goal)
  if(t!==goal)request=requestAnimationFrame(update)
 }
 function refresh(){
  cancelAnimationFrame(request)
  last=0
  if(ready)update(performance.now())
 }
 async function initialize(){
  const id=++session
  const [desk,print]=await decode()
  if(id!==session)return
  images=null
  const pages=volumeSurfaces(volumeArt,print)
  renderer=paintVolume(canvas,desk,pages)
  ready=true
  refresh()
 }
 function release(){
  clearTimeout(timer)
  images=null
  if(!active)return
  session++
  active=ready=false
  cancelAnimationFrame(request)
  removeEventListener('resize',refresh)
  reduced.removeEventListener('change',refresh)
  renderer?.dispose()
  renderer=null
  canvas.onclick=null
  canvas.width=8;canvas.height=7
 }
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  ready=false;renderer=null
  cancelAnimationFrame(request)
 })
 canvas.addEventListener('webglcontextrestored',()=>{if(active)initialize()})
 function display(page,opened,animate,label,select){
  clearTimeout(timer)
  page.appendChild(canvas)
  canvas.setAttribute('aria-label',label)
  canvas.onclick=opened?null:select
  goal=opened?1:0
  motion=animate
  if(active){refresh();return}
  t=goal
  active=true
  addEventListener('resize',refresh)
  reduced.addEventListener('change',refresh)
  initialize()
 }
 return {display,release,prepare}
}

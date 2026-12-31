import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {createWaveField,waterSurfaceGLSL} from '@astra/engine/water'
import {createProgram} from '@astra/engine/webgl'
import {createRandom} from '@astra/engine/simulation'
import {moat as m} from './ground.mjs'
import {land} from './plan.mjs'

// Real reflection of the current gate, trees and bridge. Project into the
// reflected camera in object coordinates. Lighting helpers use east/north/up.
const ripples={
  name:'Kiyosu moat',
  uniforms:{textureMatrix:{value:null},tDiffuse:{value:null},color:{value:null},field:{value:null}},
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec3 point;
    void main(){
      projected=textureMatrix*vec4(position,1.);
      point=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }
  `,
  fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform highp sampler2D field;
    varying vec4 projected;
    varying vec3 point;
    ${waterSurfaceGLSL}
    void main(){
      vec2 p=vec2(point.x,-point.z);
      vec2 uv=p*.182;
      vec3 n=astraWaterNormal(field,uv,dFdx(uv),dFdy(uv),vec2(.9,-.33),.47);
      vec3 v=cameraPosition-point;
      vec3 eye=normalize(vec3(v.x,-v.z,v.y));
      vec2 lookup=projected.xy/projected.w;
      vec2 offset=vec2(dot(viewMatrix[0].xy,n.xy),n.y)*vec2(.066,.165);
      vec3 mirror=texture2D(tDiffuse,clamp(lookup+offset,.002,.998)).rgb;
      float light=astraWaterGlint(reflect(-eye,n),normalize(vec3(-45.,-24.,31.)),.11);
      float rim=smoothstep(7.55,8.8,p.y)*(1.-smoothstep(11.52,12.95,p.y));
      float lit=smoothstep(2.46,3.55,abs(p.x-.46));
      float f=astraWaterFresnel(n,eye);
      vec3 tint=mix(vec3(.080,.111,.066),vec3(.019,.081,.069),rim);
      vec3 rgb=mix(tint,mirror*vec3(.81,.94,.96),.23+.68*f);
      rgb*=mix(.48,1.,lit)*mix(.71,1.,rim);
      rgb+=light*vec3(1.,.93,.69)*lit;
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
}
export function reflectingWater(scene,renderer){
  const gl=renderer.getContext()
  const surface=new Reflector(new T.PlaneGeometry(63,m.north-m.south+.3),{
    shader:ripples,clipBias:.001,textureWidth:640,textureHeight:384,multisample:0
  })
  surface.rotation.x=-Math.PI/2;surface.position.set(0,m.level,-10)
  scene.add(surface)
  let field,seconds=0,previous=-1
  function update(dt,camera){
    seconds+=dt
    // Beyond these banks the waterline is hidden by the lip or gate wall.
    surface.visible=Math.abs(-camera.position.z-10)<17||camera.position.y>7
    if(!surface.visible||seconds===previous)return
    if(!field){
      field=createWaveField(gl,createProgram,{resolution:128,seed:810206,period:4.85,spread:1.12})
      surface.material.uniforms.field.value=new T.ExternalTexture(field.texture)
    }
    field.update(seconds)
    renderer.resetState()
    previous=seconds
  }
  renderer.domElement.addEventListener('webglcontextrestored',()=>{field=null;previous=-1})
  return update
}

// Rough stone faces with a battered base, inset shoulders and damp lower courses.
// Each block has individual UV offsets and corner loss; outer faces share a batch.
function revetment(scene,rock,random){
  const xyz=[],rgb=[],uv=[],indices=[]
  const shade=new T.Color()
  function stone(x,y,z,w,h,faceSign){
    const W=w/2,H=h/2
    const tint=.7+random()*.57,cut=()=>Math.min(W,H)*(.14+.38*random())
    const profile=[[-W+cut(),-H],[W-cut(),-H],[W,-H+cut()],[W,H-cut()],
      [W-cut(),H],[-W+cut(),H],[-W,H-cut()],[-W,-H+cut()]]
    const d=.054+random()*.059,offset=random()*.5
    const start=xyz.length/3
    for(const [factor,inset,value] of [[1,-.34,.34],[1,-d,.65],[.87,0,1],[.36,.022,1.06]]){
      for(const [u,v] of profile){
        const dx=u*factor,dy=v*factor
        const wet=T.MathUtils.smoothstep(y+dy,m.level-.04,m.level+.52)
        const depth=faceSign*(inset+random()*.027-dy*.21)
        xyz.push(x+dx,y+dy,z+depth)
        uv.push(offset+dx*.42,.45+dy*.72)
        shade.setHex(0xb7b1a0).multiplyScalar((.38+wet*.62)*tint*value*(.94+dy*.49))
        rgb.push(shade.r,shade.g,shade.b)
      }
    }
    for(let j=0;j<3;j++)for(let k=0;k<8;k++){
      const a=start+8*j+k,b=start+j*8+(k+1)%8
      indices.push(a,b,b+8,a,b+8,a+8)
    }
    for(let k=1;k<7;k++)indices.push(start+24,start+24+k,start+25+k)
  }
  for(const facing of [1,-1])for(const sign of [-1,1]){
    let top=facing>0?-.96:-.31
    while(top<2.07){
      const h=Math.min(2.1-top,.31+random()*.28)
      const height=top+h*.5
      let edge=2.51
      while(edge<25){
        const width=.43+random()*.82
        const z=facing>0?-12.88-.21*height:-16.47+.21*height
        stone(sign*(edge+width*.5),height,z,width-.012,h-.009,facing)
        edge+=width
      }
      top+=h
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const map=rock.clone();map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true
  const stonework=new T.Mesh(geo,new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,
    bumpMap:map,bumpScale:.016,roughness:.92}))
  stonework.castShadow=stonework.receiveShadow=true;scene.add(stonework)
}

function sedges(scene,rand,breeze){
  const verts=[],colors=[],faces=[]
  const dark=new T.Color(0x425232),dry=new T.Color(0xb5ae5e)
  function leaf(x,y,z,angle,h,bend,w){
    const base=verts.length/3,dx=Math.cos(angle),dz=Math.sin(angle)
    const tone=.71+rand()*.5
    for(let j=0;j<=4;j++){
      const t=j/4,r=bend*t*t
      for(const side of [-1,1]){
        const off=(1-t*.97)*w*side
        verts.push(x+r*dx+off*dz,y+h*t,z+r*dz-off*dx)
        const c=dark.clone().lerp(dry,t*.71).multiplyScalar(tone)
        colors.push(c.r,c.g,c.b)
      }
      if(j){
        const k=base+2*j
        faces.push(k-2,k-1,k+1,k-2,k+1,k)
      }
    }
  }
  for(const s of [-1,1])for(let k=0;k<31;k++){
    const x=s*(3.29+rand()*17.3),z=-7.48-rand()*.39
    for(let i=0;i<13;i++){
      const u=x+(rand()-.5)*.33,v=z+rand()*.28
      leaf(u,land.groundAt(u,-v)-.042,v,rand()*Math.PI*2,.19+rand()*.64,.07+rand()*.32,.009+rand()*.018)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  const reeds=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
  reeds.receiveShadow=true;reeds.castShadow=true;scene.add(reeds)
  breeze?.reeds(reeds)
}

// Split the deck at plank joints so the grain follows each board. Worn paths
// lighten the middle. The end grain under the rail stays damp and dark.
function decking(scene,atlas){
  const pos=[],uv=[],rgb=[],indices=[]
  const rand=createRandom(7206).next,colour=new T.Color()
  const spacing=m.span/m.boards,start=10-m.span/2
  const profile=[[-.496,-.127],[-.496,-.013],[-.449,0],[.449,0],[.496,-.013],[.496,-.127]]
  const spans=[-1,-.86,-.73,-.54,-.35,-.18,0,.18,.35,.54,.73,.86,1]
  for(let j=0;j<m.boards;j++){
    const y=start+(j+.5)*spacing
    const salt=rand()*.32,flip=rand()<.5,fade=.82+.33*rand()
    const base=.519+rand()*.074
    const column=()=>pos.length/3
    for(let k=0;k<spans.length;k++){
      const t=spans[k],x=t*m.deckHalf
      const wear=1-Math.pow(Math.abs(t),1.39)
      const tint=colour.setHex(0x99887a).lerp(new T.Color(0xebdebf),wear).multiplyScalar(fade)
      const at=column()
      for(const [offset,h] of profile){
        const edge=h<0?.63:.97+rand()*.05
        pos.push(x,m.deckTop+h,-y-spacing*offset)
        uv.push(.052+salt+offset*.078,base+.188*(1+(flip?-t:t)))
        rgb.push(tint.r*edge,tint.g*edge,tint.b*edge)
      }
      if(k>0)for(let r=0;r<profile.length-1;r++){
        const a=at+r,b=a-profile.length
        indices.push(b,a,b+1,a,a+1,b+1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  const deck=new T.Mesh(geo,new T.MeshStandardMaterial({map:atlas,bumpMap:atlas,bumpScale:.004,
    vertexColors:true,roughness:.82,side:T.DoubleSide}))
  deck.castShadow=deck.receiveShadow=true;scene.add(deck)
}

export function crossing(scene,rock,atlas,{box,part,wood,ball,post},breeze){
  const rand=createRandom(811560).next
  revetment(scene,rock,rand)
  sedges(scene,rand,breeze)
  decking(scene,atlas)
  const tau=2*Math.PI,iron=0x413732
  const slat=(x,z,y,w,d,h,tint)=>part(0,1,x,z,y,h,d,w,tint,0,0,tau/4)
  const along=(x,z,y,w,d,h,tint)=>part(0,1,x,z,y,w,h,d,tint,tau/4)
  const step=m.span/m.boards,start=10-m.span/2
  const postN=6
  for(let j=0;j<m.boards;j++){
    const z=-start-(j+.5)*step
    for(const s of [-1,1])for(const x of [1.18,2.39]){
      post(s*x,z,m.deckTop+.003,.031,.031,.008,iron)
    }
  }
  for(const sign of [-1,1]){
    const x=sign*m.railX
    along(x,-10,.18,.196,m.span,.162,0x988974)
    along(sign*2.774,-10,-.009,.146,m.span+.08,.22,0x716156)
    for(const j of [0,1]){
      const h=.578+j*.381
      along(x,-10,h,.103,m.span+.21,.113,0xb58e6c)
      if(j)along(x,-10,h+.083,.133,m.span+.29,.058,0xcabcd1)
      along(sign*(1.09+j*1.29),-10,-.157,.235,m.span+.14,.291,0x957e6e)
    }
    for(let k=0;k<postN;k++){
      const z=-start-.071-(m.span-.142)*k/(postN-1)
      const end=k===0||k===postN-1,thick=m.postHalf*(end?2:1.37)
      const h=end?1.313:1.122
      wood(x,z,h/2,thick,thick,h,0xbea07a)
      for(const y of [.23,h-.071])box(x,z,y,thick+.018,thick+.018,.091,iron)
      box(x,z,h+.012,thick+.032,thick+.032,.054,0x604a36)
      if(end)post(x,z,h+.059,.141,.141,.066,0xb09562)
      for(const y of [.57,.968])ball(x-sign*thick*.515,z,y,.04,.047,.047,iron)
    }
    for(const v of [-8.51,-11.49]){
      wood(sign*2.38,v,-.81,.24,.24,1.7,0x766153)
      wood(sign*2.38,v,-.65,.255,.255,.6,0x57493e)
      for(const h of [-.26,-.34])box(sign*2.38,v,h,.262,.262,.044,iron)
    }
    // Staggered piles, gravel and water-worn logs along the town bank.
    for(let i=0;i<92;i++){
      const x=sign*(3.03+rand()*18),z=-7.23-rand()*.64,y=land.groundAt(x,-z)
      part(1,5,x,z,y,.12+rand()*.39,.16+rand()*.29,.14+rand()*.23,0xb6aa8f,0,rand()*2)
    }
    for(let k=0;k<6;k++){
      const u=sign*(3.28+3.31*k)
      slat(u+sign*1.47,-7.56,-.222,3.21,.18,.162,0x7c6d62)
      for(let j=0;j<4;j++){
        const x=u+sign*j*.846
        const h=.55+rand()*.39
        post(x,-7.654,-.738+h/2,.162,.162,h,0x625348)
        post(x,-7.654,-.746+h,.145,.145,.026,0xac9471)
      }
    }
    for(let i=0;i<5;i++)for(let j=0;j<6;j++){
      const x=sign*(3.62+i*3.54+rand()*1.17),z=-8.22-rand()*.59
      const r=.123+rand()*.156
      post(x,z,m.level+.006+rand()*.015,r,r,.009,0x657937)
    }
  }
}

// Original komon, timber gate and watch bay for the fictional Kiyosu sortie.
// Place the forward tower on a framed sill carried back into the wall.
export function outerWard({box,part,wood,lime,ball,post,roof,banner}){
  const beam=0x9e7e63,tar=0x554235,oak=0xc9af8b,iron=0x383431
  const rail=(x,z,y,w,d,h,c=beam)=>part(0,1,x,z,y,h,d,w,c,0,0,Math.PI/2)
  for(const s of [-1,1]){
    box(s*14,-14.65,.61,23,2.32,2.89,0x473c31)
    // Stone returns in the gate reveal. Cased joints hide the raw core.
    for(let j=0;j<5;j++)for(let i=0;i<3;i++){
      part(0,5,s*2.56,-13.9-i*.96,.204+j*.406,.228,.945,.396,0xb5ac92)
    }
    for(const edge of [-13.54,-15.79]){
      rail(s*14,edge,2.095,23,.186,.171)
      rail(s*14,edge,2.271,23,.123,.113,tar)
    }
    for(let j=0;j<13;j++){
      const x=s*(3.12+j*1.8)
      for(const z of [-13.69,-15.2])wood(x,z,3.22,.122,.167,2.41,0x9f8162)
    }
    lime(s*14,-14.45,3.25,23,1.44,2.43,0xf1e6c6)
    for(const end of [-13.68,-15.22]){
      for(const h of [2.54,4.19])rail(s*14,end,h,23.12,.136,.141)
      for(let j=0;j<10;j++){
        const x=s*(4.02+j*1.8)
        box(x,end,3.54,.3,.144,.46,iron)
        rail(x,end,3.295,.43,.184,.075)
      }
    }
    for(const z of [-13.7,-16.3]){
      wood(s*2.47,z,2.2,.46,.46,4.4,0x936148)
      part(0,5,s*2.47,z,.206,.581,.581,.412,0xe6d9c5)
      for(const y of [.486,1.32,3.36,3.81]){
        box(s*2.47,z,y,.492,.487,.125,iron)
        for(const k of [-1,1])for(const face of [-1,1])ball(s*2.47+k*.137,z+face*.25,y,.049,.04,.055,0xbb9d6e)
      }
      for(let j=0;j<3;j++)rail(s*2.47,z,3.575+j*.152,.61+j*.311,.54+j*.218,.146,oak)
    }
    banner(s*3.53-.37,-12.8,5.6,0x284e60)
    banner(s*4.7-.37,-24,4.8,0x284e60)
    // Upright board screen behind the upper part of the revetment.
    for(let j=0;j<13;j++)for(let k=0;k<8;k++){
      const x=s*(2.75+j*1.8+k*.221)
      wood(x,-15.415,2.783,.214,.095,1.2,0x938474)
    }
    for(const y of [2.34,3.21])rail(s*14,-15.526,y,23,.158,.132)
    for(let j=0;j<13;j++)wood(s*(2.76+1.8*j),-15.534,3.06,.146,.158,2.02,oak)
    if(s<0){
      roof(-14,-14.45,4.53,23.8,2.24,.48)
      continue
    }
    // Single watch bay to break the repeated skyline and keep the inner roofline visible.
    roof(5.8,-14.45,4.53,6.4,2.24,.48)
    roof(19.98,-14.45,4.53,11.7,2.24,.48)
    const x=11.56
    for(let i=-2;i<=2;i++){
      const u=x+i*1.17
      wood(u,-13.46,3.25,.248,.25,2.38,beam)
      wood(u,-15.65,3.27,.236,.246,2.4,beam)
      for(let j=0;j<3;j++)wood(u,-14.5,3.57+j*.252,.267,2.83+j*.59,.26,oak)
      for(const face of [-1,1])wood(u,-14.5+face*1.535,3.47,.21,.218,1.736,beam,face*.698)
    }
    for(let j=0;j<18;j++)rail(x,-16.48+j*.233,4.274,5.71,.226,.125,oak)
    for(const face of [-1,1]){
      const z=-14.5+face*1.813
      for(const h of [4.41,5.28,6.582])rail(x,z,h,5.44,.185,.19,beam)
      for(let i=0;i<27;i++)wood(x-2.47+i*.19,z,4.89,.185,.094,.82,0xc0a278)
      for(const k of [-1,0,1]){
        wood(x+k*2.49,z,5.492,.224,.254,2.365,beam)
        rail(x+k*2.49,z,6.38,.445,.316,.16,oak)
      }
    }
    for(const u of [-2.5,2.5]){
      for(const y of [4.41,5.28,6.55])wood(x+u,-14.5,y,.18,3.72,.17,beam)
      for(let i=0;i<18;i++)wood(x+u,-16.12+i*.19,4.89,.105,.18,.83,oak)
    }
    for(let i=-10;i<=10;i++)wood(x+i*.293,-14.5,6.776,.094,5.18,.127,oak)
    for(let i=0;i<7;i++){
      const dz=3.48*(1-(i+.5)/7)
      for(const sign of [-1,1])wood(x+sign*2.52,-14.5,7.39+i*.159,.097,dz,.165,beam)
    }
    roof(x,-14.5,6.93,6.65,5.27,1.54,0,0x655a50)
    banner(x+1.52,-15.71,9.7,0x284e60)
  }
}

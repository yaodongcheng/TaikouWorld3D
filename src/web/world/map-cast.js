// Offline preview. The dojo actor and cavalry keep their own rigs and poses.
import {characterWardrobe,decodeSheet,humanWriter,standardHuman} from '@shared/character-render'
import {createPoseWriter,samplePose,samplePoseRows,createPosePipeline} from '@astra/engine/animation'

async function mapCast(gl,needPortrait){
  const pack=__LOCALCAST__
  if(!pack){
    if(meta.owariPlay)throw Error('缺少本机骑乘和步行动作，无法绘制尾张部队')
    return null
  }
  const company=$('map-company')?JSON.parse($('map-company').textContent):null
  if(meta.owariPlay&&!company)throw Error('尾张部队模型未装配')
  const decode=decodeSheet
  // Array layers keep the four horse sheets independent across mip levels.
  async function sheets(sources,size,unit){
    const images=await Promise.all(sources.map(async src=>{
      const im=new Image()
      im.src=src.startsWith('data:')?src:'data:image/png;base64,'+src
      await im.decode()
      return im
    }))
    const tex=gl.createTexture(),target=gl.TEXTURE_2D_ARRAY
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,tex)
    gl.texStorage3D(target,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,images.length)
    const buffer=document.createElement('canvas')
    buffer.width=buffer.height=size
    const ctx=buffer.getContext('2d')
    images.forEach((im,i)=>{
      ctx.clearRect(0,0,size,size)
      ctx.drawImage(im,0,0,size,size)
      gl.texSubImage3D(target,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    })
    gl.generateMipmap(target)
    return tex
  }
  const {player,horse,clips}=pack
  await Promise.all([
    sheets([player.color,...pack.coats,player.normal,...pack.relief,...(pack.tokichiro?[pack.tokichiro.color]:[])],512,10),
    sheets(pack.materials,768,12)
  ])
  const {parents,bind}=standardHuman.rig
  const writer=humanWriter(pack.parents,decode(pack.bind),[],undefined,createPoseWriter(parents,bind))
  const rider=createPosePipeline(pack.parents,{limbs:{left:18,right:19,leftFoot:6,rightFoot:7}})
  const targets={}
  for(const side of [1,-1]){
    const hand=side>0?'left':'right'
    targets[hand]={point:[side*.132,1.139,.375],pole:[side*.62,.75,-.13]}
    targets[hand+'Foot']={point:[side*.452,.267,.17],pole:[side*.86,.63,1.04]}
  }
  const pose=new Float32Array(392),bones=new Float32Array(58*16)
  const palette=decode(horse.palette),horseRows={}
  for(const c of Object.values(clips)){
    c.data=decode(c.data)
    // Journey owns all planar travel. Retain hips, vertical bob and joints.
    for(let i=0;i<c.data.length;i+=392)c.data[i]=c.data[i+2]=0
  }
  const program=createProgram(gl,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec2 uv;
    layout(location=3) in vec4 joints;
    layout(location=4) in vec4 weights;
    layout(location=5) in float sheet;
    layout(location=6) in vec4 tangent;
    uniform mat4 vp;
    uniform highp sampler2D frames;
    uniform vec3 anchor,sun;
    uniform vec2 forward;
    uniform float unit,lift;
    uniform bool riding,projected;
    out vec3 N,T,coord,paint;
    out float garment;
    out float handed;
    mat4 bone(float id){
      int i=4*int(id);
      return mat4(texelFetch(frames,ivec2(i,0),0),texelFetch(frames,ivec2(i+1,0),0),
                  texelFetch(frames,ivec2(i+2,0),0),texelFetch(frames,ivec2(i+3,0),0));
    }
    void main(){
      mat4 b=bone(joints.x)*weights.x+bone(joints.y)*weights.y+
             bone(joints.z)*weights.z+bone(joints.w)*weights.w;
      vec3 p=(b*vec4(position,1.)).xyz;
      bool rider=sheet<15.;
      paint=tangent.xyz;
      garment=smoothstep(.3,.65,position.y)*(1.-smoothstep(1.43,1.64,position.y));
      if(riding&&rider)p.y+=lift;
      mat3 basis=mat3(vec3(-forward.y,forward.x,0.),vec3(0.,0.,1.),vec3(forward,0.));
      vec3 delta=basis*p;
      if(projected){
        delta.xy-=sun.xy*max(0.,delta.z)*.65/max(.31,sun.z);
        delta.z=0.;
      }
      N=basis*mat3(b)*normal;
      T=basis*mat3(b)*tangent.xyz;
      handed=tangent.w;
      coord=vec3(uv,rider?(sheet==2.?-1.:sheet==1.?10.:0.):sheet-15.);
      gl_Position=vp*vec4(anchor+delta*unit,1.);
    }`,`
    uniform highp sampler2DArray fabric;
    uniform vec3 sun,eye;
    uniform float visibility;
    uniform bool projected;
    in vec3 N,T,coord,paint;
    in float garment;
    uniform vec3 livery;
    uniform bool report;
    in float handed;
    out vec4 color;
    void main(){
      bool army=coord.z<0.;
      vec4 base=army?vec4(paint,1.):texture(fabric,coord);
      if(base.a<.45)discard;
      if(projected){
        gl_FragDepth=.999;
        color=vec4(.035,.032,.03,.37);
        return;
      }
      gl_FragDepth=gl_FragCoord.z;
      vec3 n=normalize(N+vec3(0.,0.,.00001));
      if(army){
        if(dot(n,eye)<0.)n=-n;
        float y=dot(base.rgb,vec3(.25,.6,.15));
        vec3 coat=pow(max(base.rgb,vec3(.012)),vec3(.72))*1.18;
        coat=mix(coat,livery*(.49+y),.43*garment);
        float edge=pow(1.-abs(dot(n,normalize(eye))),3.);
        coat+=vec3(.2,.166,.12)*edge;
        coat*=.89+.8*max(dot(n,sun),0.)*visibility+.13*n.z;
        if(report)coat=mix(coat,vec3(dot(coat,vec3(.34,.44,.22)))*vec3(1.,.93,.78),.57);
        color=vec4(coat,1.);
        return;
      }
      vec3 t=T-dot(T,n)*n;
      vec2 rg=coord.z>9.?vec2(0.):(texture(fabric,coord+vec3(0.,0.,5.)).rg*2.-1.)*vec2(.68,-.68);
      if(dot(t,t)>.0001){
        t=normalize(t);
        n=normalize(n*sqrt(max(.08,1.-dot(rg,rg)))+t*rg.x+sign(handed)*cross(n,t)*rg.y);
      }
      if(dot(n,eye)<0.)n=-n;
      float facing=max(0.,dot(n,sun)),rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
      float spec=pow(max(0.,dot(n,normalize(eye+sun))),24.);
      vec3 dye=base.rgb;
      if(coord.z<.5){
        float y=dot(base.rgb,vec3(.23,.65,.12));
        float thread=smoothstep(.035,.155,base.r-base.g);
        dye=pow(max(dye,.003),vec3(.82))*1.1;
        dye=mix(dye,vec3(.17,.336,.44)*(.28+y*2.35),thread*.76);
      }
      if(coord.z>9.)dye=pow(dye,vec3(.85))*1.18;
      vec3 light=vec3(.48,.53,.61)+n.z*.105+visibility*facing*vec3(.91,.76,.56);
      color=vec4(dye*light+vec3(1.,.854,.64)*visibility*(.13*spec+rim*(.067+.14*facing)),1.);
    }`)
  const loc=name=>gl.getUniformLocation(program,name)
  function mesh(source){
    const data=source.packed?unpackTokichiro(source):decode(source.data),indices=decode(source.indices,Uint16Array)
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    for(const [i,n,k] of [[0,3,0],[1,3,3],[2,2,6],[3,4,8],[4,4,12],[5,1,16],[6,4,20]]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,96,k*4)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    return {vao,count:indices.length}
  }
  const models={regular:[mesh(player.mesh)]}
  if(company){models.oda=[mesh(company.oda)];models.foot=[mesh(company.foot)]}
  if(pack.tokichiro)models.tokichiro=[mesh(pack.tokichiro.mesh)]
  const dress=characterWardrobe({body:models,mount:{horse:[mesh(horse)]}})
  const suits=Object.fromEntries(Object.keys(models).map(body=>[body,[
    dress({body}),dress({body,mount:'horse'})
  ]]))
  gl.bindVertexArray(null)
  const frames=gl.createTexture()
  gl.activeTexture(gl.TEXTURE11)
  gl.bindTexture(gl.TEXTURE_2D,frames)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,232,1)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.useProgram(program)
  gl.uniform1i(loc('frames'),11)
  gl.uniform1i(loc('fabric'),10)
  const horseBones=new Float32Array(bones.length)
  function submit(part,data,shadow){
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,232,1,gl.RGBA,gl.FLOAT,data)
    gl.uniform1i(loc('projected'),+shadow)
    gl.bindVertexArray(part.vao)
    gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_SHORT,0)
  }
  function draw(actor,vp,z,scale,sun,visibility,portrait=false){
    const skin=company&&actor.company?(actor.commander==='oda'?'oda':'foot'):
      actor.company?'regular':suits.tokichiro&&document.body.dataset.traveller==='a01_1996'?'tokichiro':'regular'
    const suit=suits[skin][+!!actor.mounted],body=suit.bySlot.body[0]
    const mount=suit.bySlot.mount?.[0],riding=!!mount,moving=!!actor.goal&&!(actor.inColumn&&actor.paused)
    const walk=!riding&&moving, clip=clips[walk?30:0]
    const frame=walk?actor.phase*clip.n/(2*Math.PI):0
    samplePose(pose,clip.data,clip.n,frame,true)
    if(riding){
      // Keep the knees outboard of the saddle and the hands above the withers.
      rider.step(pose,0,{targets})
    }
    writer.write(bones,0,pose)
    let lift=0
    if(riding){
      const {row:i,next:j,weight:t}=samplePoseRows(horseRows,
        moving?{first:24,n:14}:{first:0,n:24},moving?actor.phase*14/(2*Math.PI):0,{loop:true})
      lift=horse.height[i]*(1-t)+horse.height[j]*t-.746
      for(let k=0;k<bones.length;k++)horseBones[k]=palette[i*bones.length+k]*(1-t)+palette[j*bones.length+k]*t
    }
    gl.useProgram(program)
    gl.uniformMatrix4fv(loc('vp'),false,vp)
    gl.uniform3f(loc('anchor'),actor.x,280-actor.y,z+.004)
    gl.uniform2f(loc('forward'),Math.cos(actor.heading),-Math.sin(actor.heading))
    gl.uniform3fv(loc('sun'),sun)
    gl.uniform3fv(loc('eye'),[-640*vp[2],-640*vp[6],-640*vp[10]])
    gl.uniform1f(loc('unit'),scale)
    gl.uniform1f(loc('visibility'),visibility)
    gl.uniform1i(loc('riding'),+riding)
    gl.uniform3fv(loc('livery'),actor.commander==='oda'?[.12,.21,.32]:actor.side==='oda'?[.82,.17,.055]:[.075,.33,.63])
    gl.uniform1i(loc('report'),actor.report?1:0)
    gl.uniform1f(loc('lift'),lift)
    // Reuse the water unit after the composite. waterPass binds it again on draw.
    gl.activeTexture(gl.TEXTURE11)
    gl.bindTexture(gl.TEXTURE_2D,frames)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    if(riding)submit(mount,horseBones,true)
    if(!portrait)submit(body,bones,true)
    gl.disable(gl.BLEND)
    if(riding)submit(mount,horseBones,false)
    submit(body,bones,false)
  }
  // Only the fallback HUD needs a portrait from the still-hidden map buffer.
  if(!needPortrait)return draw
  const portrait=$('portrait'),size=portrait.width
  const clear=gl.getParameter(gl.COLOR_CLEAR_VALUE)
  const camera=surveyCamera(0,280,1.59,.33,5,-67,1)
  gl.viewport(0,0,size,size)
  gl.clearColor(.54,.362,.188,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  draw({x:0,y:280,heading:Math.PI/2,mounted:false},camera.matrix,0,1,[.53,-.73,.43],1,true)
  gl.clearColor(...clear)
  portrait.getContext('2d').drawImage(gl.canvas,0,gl.drawingBufferHeight-size,size,size,0,0,size,size)
  $('locate').querySelector('svg').remove()
  portrait.hidden=false
  return draw
}

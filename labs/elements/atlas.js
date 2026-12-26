import * as T from 'three'
import {createFlipbook} from '@astra/engine/flipbook'

import {compileCurve} from '@astra/engine/curves'

export const channels={opacity:1,brightness:2,size:1,rise:1,turn:1}
export function curveFor(cfg,field){
  if(cfg.curves?.[field])return cfg.curves[field]
  const keys=field==='brightness'?[[0,1],[1,1]]:field==='opacity'?
    [[0,.4],[.05,1],[.67,1],[1,0]]:[[0,0],[1,1]]
  return {mode:'linear',keys}
}

export async function decodeAtlases(entries){
  await Promise.all(entries.flatMap(e=>e.low?[e,e.low,e.high]:[e]).map(async entry=>{
    const image=new Image()
    image.src=entry.url
    await image.decode()
    if(image.naturalWidth!==entry.width||image.naturalHeight!==entry.height)throw Error(entry.id)
    entry.image=image
  }))
  return entries
}

// One instanced draw per atlas. Sample linear colour, premultiply each frame
// before interpolation and preserve the alpha channel for soft occlusion.
const vertexShader=`
  attribute float extinction;
  attribute vec2 detail;
  varying vec4 flow;
  varying float coverage;
  attribute vec4 anchor,rectA,rectB,shade,params;
  varying vec2 uvA,uvB;
  varying float blend;
  varying vec4 tint;
  void main(){
    vec4 p=modelViewMatrix*vec4(anchor.xyz,1.);
    float c=cos(params.y),s=sin(params.y);
    vec2 delta=mat2(c,s,-s,c)*(position.xy*vec2(params.z,1.)*anchor.w);
    float mirror=cameraPosition.y<0.?-1.:1.;
    p.xy+=delta*mirror;
    vec2 q=vec2(params.w<0.?1.-uv.x:uv.x,1.-uv.y);
    flow=vec4(q,detail);

    uvA=rectA.xy+q*rectA.zw;
    uvB=rectB.xy+q*rectB.zw;
    blend=params.x;
    tint=shade;coverage=extinction;
    gl_Position=projectionMatrix*p;
  }`
const fragmentShader=`
  varying vec4 flow;
  uniform highp sampler3D turbulence;
  uniform sampler2D sheet;
  #ifdef VIEW_SET
    uniform sampler2D lowView,highView;
  #endif
  varying float coverage;
  uniform highp sampler2D opaqueDepth;
  uniform vec2 clipRange;
  varying vec2 uvA,uvB;
  varying float blend;
  varying vec4 tint;
  vec4 readFrame(sampler2D tex,vec2 q){
    vec4 c=texture2D(tex,q);
    return vec4(c.rgb*c.a,c.a);
  }
  vec4 readTime(sampler2D tex){
    return mix(readFrame(tex,uvA),readFrame(tex,uvB),blend);
  }
  void main(){
    float gap=1.;
    if(cameraPosition.y>=0.){
      vec2 pixel=gl_FragCoord.xy/vec2(textureSize(opaqueDepth,0));
      float z=texture2D(opaqueDepth,pixel).r;
      gap=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z)-1./gl_FragCoord.w;
      if(gap<=0.)discard;
    }
    vec4 c=readTime(sheet);
    #ifdef VIEW_SET
      // Project world-up onto the camera's back axis. All views share a timeline.
      float pitch=abs(viewMatrix[1].z);
      if(pitch<.493)c=mix(c,readTime(lowView),smoothstep(0.,.493-.207912,.493-pitch));
      else c=mix(c,readTime(highView),smoothstep(.493,.743145,pitch));
    #endif
    if(flow.w>0.&&c.a>.001){
      // Advect detail in the same local coordinates and time in both passes.
      vec3 uvw=vec3(flow.xy*vec2(.61,.45)+vec2(.0,flow.z*.35),flow.z*.33);
      float fold=texture(turbulence,uvw).r;
      float swirl=texture(turbulence,uvw*2.19+fold*.049).r;
      float grain=texture(turbulence,uvw*5.+swirl*.086).r;
      float heat=.39*fold+.4*swirl+.21*grain;
      float edge=smoothstep(.05,.49,c.a+.71*(heat-.54));
      c*=mix(1.,edge*(.29+1.15*smoothstep(.28,.72,heat)),flow.w);
      c.gb*=mix(1.,.33+1.02*smoothstep(.24,.81,heat),flow.w);
    }
    // ONE, ONE_MINUS_SRC_ALPHA with zero extinction is additive, even inside a shared draw.
    gl_FragColor=vec4(c.rgb*tint.rgb,c.a*coverage)*(tint.a*smoothstep(0.,.34,gap));
  }`

const limit=32
function group(air,entry,depth){
  const clip=createFlipbook(entry),textures=[]
  function sampler(view){
    const texture=new T.Texture(view.image)
    texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
    texture.flipY=false;texture.colorSpace=T.SRGBColorSpace
    texture.needsUpdate=true;textures.push(texture)
    return {value:texture}
  }
  const views=entry.low?{lowView:sampler(entry.low),highView:sampler(entry.high)}:{}
  const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
  geometry.index=quad.index
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('uv',quad.attributes.uv)
  const attributes={}
  for(const key of ['anchor','rectA','rectB','shade','params']){
    attributes[key]=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(key,attributes[key])
  }
  attributes.detail=new T.InstancedBufferAttribute(new Float32Array(limit*2),2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('detail',attributes.detail)
  attributes.extinction=new T.InstancedBufferAttribute(new Float32Array(limit),1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('extinction',attributes.extinction)
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,defines:entry.low?{VIEW_SET:1}:{},
    uniforms:{sheet:sampler(entry),...views,turbulence:depth.turbulence,opaqueDepth:depth.opaqueDepth,clipRange:depth.clipRange},
    transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:true})
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=-1
  air.add(mesh)
  const a=new Float32Array(4),b=new Float32Array(4)
  function draw(items){
    const {anchor,rectA,rectB,shade,params}=attributes
    let i=0
    for(const item of items){
      const {cfg,p,time,phase,flip,frame}=item
      const t=Math.min(1,time/item.life)
      const {curves,color}=cfg
      const fade=curves.opacity?curves.opacity(t):Math.min(1,(1-t)*3)*Math.min(1,(time+.017)*22)
      const gain=curves.brightness?.(t)??1
      const size=cfg.size[0]+(cfg.size[1]-cfg.size[0])*(curves.size?.(t)??t)
      anchor.setXYZW(i,p[0],p[2]+cfg.rise*(curves.rise?.(t)??t),-p[1],size)
      shade.setXYZW(i,color[0]*gain,color[1]*gain,color[2]*gain,cfg.opacity*fade)
      attributes.detail.setXY(i,t,cfg.detail??0)
      attributes.extinction.setX(i,cfg.blend==='add'?0:1)
      clip.sample(time*cfg.playback,frame)
      rectA.set(clip.rect(frame.a,a),i*4)
      rectB.set(clip.rect(frame.b,b),i*4)
      params.setXYZW(i,frame.mix,phase+cfg.turn*(curves.turn?.(t)??t),clip.frameWidth/clip.frameHeight,flip)
      i++
    }
    geometry.instanceCount=i;mesh.visible=i>0
    if(i)for(const attr of Object.values(attributes))attr.needsUpdate=true
  }
  return {clip,draw,items:new Set(),dispose(){
    air.remove(mesh);geometry.dispose();material.dispose();for(const texture of textures)texture.dispose()
  }}
}

export const range=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi
export const vector=(x,n,lo,hi)=>Array.isArray(x)&&x.length===n&&x.every(v=>range(v,lo,hi))
export function createAtlasLayer(air,entries,depth={}){
  const groups=new Map(entries.map(entry=>[entry.id,group(air,entry,depth)]))
  let count=0,dropped=0,budget=limit
  const adapter={
    compile(data){
      const fields=['asset','size','playback','turn','rise','opacity','color','life','blend','curves','detail']
      if(!data||Object.keys(data).some(k=>!fields.includes(k))||!groups.has(data.asset)||
        !vector(data.size,2,0,6)||!vector(data.color,3,0,10)||!range(data.opacity,0,1)||
        !range(data.playback,.1,4)||!range(data.turn,-4,4)||!range(data.rise,-3,3)||
        !range(data.detail===undefined?0:data.detail,0,1)||!range(data.life,.05,5))throw Error('检查序列帧资源、时长或参数')
      const {blend='over',curves={}}=data
      if(!['over','add'].includes(blend)||!curves||typeof curves!=='object'||Array.isArray(curves))
        throw Error('检查混合模式与曲线')
      const compiled={}
      for(const [name,curve] of Object.entries(curves)){
        if(!Object.hasOwn(channels,name))throw Error('未知曲线 '+name)
        compiled[name]=compileCurve(curve)
        if(curve.keys.length>16||curve.keys.some((p,i)=>!range(p[1],0,channels[name])||
          (i>0&&p[0]-curve.keys[i-1][0]<.009999)))throw Error('曲线超出范围或关键帧过密')
      }
      return {...data,blend,curves:compiled}
    },
    spawn(cfg,p,seed){
      if(count>=budget){dropped++;return}
      const {items,clip}=groups.get(cfg.asset)
      const item={cfg,p,time:0,frame:{},life:Math.min(cfg.life,clip.duration/cfg.playback),
        phase:Math.sin(seed*12.99)*.16,flip:seed%2?-1:1}
      items.add(item);count++
      function destroy(){if(items.delete(item))count--}
      return {get alive(){return items.has(item)},move(q){item.p=q},stop:destroy,destroy}
    }
  }
  return {adapter,get count(){return count},get dropped(){return dropped},
    tick(dt){
      for(const g of groups.values()){
        for(const item of g.items){
          item.time+=dt
          if(item.time>=item.life){g.items.delete(item);count--}
        }
        g.draw(g.items)
      }
    },
    reset(capacity){
      budget=capacity>512?limit:capacity?8:0
      count=dropped=0
      for(const g of groups.values()){g.items.clear();g.draw(g.items)}
    },
    dispose(){for(const g of groups.values())g.dispose();groups.clear();count=0}
  }
}

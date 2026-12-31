import * as T from 'three'
import {createRandom} from '@astra/engine/simulation'
import {houses,trees,localBox,inValley,well,land,drains,inside} from './plan.mjs'

export function terrainGeometry(){
  const geo=new T.BufferGeometry(),uv=[],colour=[]
  for(let i=0;i<land.positions.length;i+=3){
    const [x,y,h]=land.positions.subarray(i,i+3)
    uv.push(x/64+.5,y/72+.5)
    const edge=Math.min(1,Math.max(0,(Math.abs(x)-16)/8,(Math.abs(y)-35)/7))
    const wet=inValley?0:Math.max(0,Math.min(1,(-h+.07)*2))
    colour.push((1-edge*.46)*(1-wet*.66),(1-edge*.31)*(1-wet*.53),(1-edge*.49)*(1-wet*.56))
  }
  geo.setAttribute('position',new T.BufferAttribute(land.positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  geo.setIndex(new T.BufferAttribute(land.indices,1))
  geo.computeVertexNormals()
  return geo
}

// The unique map covers 64 x 72 metres. The high-frequency surfaces are
// sampled independently so a close camera sees the grains rather than the mask.
export function groundMaterial(mask,[mud,normal,moss]){
  for(const tex of [mud,normal,moss]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8;tex.needsUpdate=true
  }
  mud.colorSpace=moss.colorSpace=T.SRGBColorSpace
  normal.repeat.set(19,21.375)
  const mat=new T.MeshStandardMaterial({map:mask,normalMap:normal,vertexColors:true,
    normalScale:new T.Vector2(.43,.43),roughness:.94})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gullies={value:drains.map(({cut:b})=>new T.Vector4(b.x,b.y,b.w/2,b.d/2))}
    shader.uniforms.soilTex={value:mud}
    shader.uniforms.edgeTex={value:moss}
    shader.fragmentShader='uniform sampler2D soilTex,edgeTex;\nuniform vec4 gullies['+drains.length+'];\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 town=(vMapUv-.5)*vec2(64.,72.);
      for(int i=0;i<${drains.length};i++){
        if(all(lessThan(abs(town-gullies[i].xy),gullies[i].zw)))discard;
      }
      vec2 coord=vMapUv*vec2(19.,21.375);
      vec3 base=texture2D(map,vMapUv).rgb;
      vec3 grit=texture2D(soilTex,coord).rgb;
      vec3 bank=texture2D(edgeTex,coord*.75).rgb;
      float track=smoothstep(.21,.47,base.r+(bank.g-.14)*.47);
      vec3 grain=mix(bank*vec3(2.4,3.25,1.68),grit*vec3(2.8,3.45,4.25),track);
      diffuseColor.rgb*=base*(.42+grain*1.34);
    `)
  }
  return mat
}

function horizon(scene){
  // Broad foothills outside the walkable field. Build along nested contours
  // so that a sightline down a lane continues beyond the cut edge of the map.
  const pts=[],rgb=[],idx=[],n=480,tau=2*Math.PI
  const rng=createRandom(808).next
  for(let ring=0;ring<=18;ring++)for(let i=0;i<=n;i++){
    const a=i/n*tau,step=ring/18,theta=a+.24*step
    const x=(31+step*62)*Math.cos(a),z=(46+step*62)*Math.sin(a)
    const peak=(.57+.21*Math.cos(6*theta)+.14*Math.sin(15*theta)+.051*Math.cos(28*theta)+.027*Math.sin(67*theta))
    const lift=(inValley?1.33:1)*Math.min(1,step*6)
    const y=ring===0?-3:lift*(2+peak*(13+step*20)+(i===0||i===n?0:rng()-.5)*1.2)
    pts.push(x,y,z)
    const c=new T.Color(ring<5?0x455738:0x4c6151).multiplyScalar(.58+.46*peak+rng()*.09)
    rgb.push(c.r,c.g,c.b)
    if(ring>0&&i>0){
      const j=pts.length/3-1,k=j-n-1
      idx.push(k-1,k,j,j,j-1,k-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
}

export function greenery(scene,atlas,breeze){
  horizon(scene)
  const rand=createRandom(5161).next
  const range=(a,b)=>a+(b-a)*rand()
  const plane=new T.PlaneGeometry(1,1)
  const dummy=new T.Object3D(),limbs=[],clusters=[],blades=[]
  const tau=Math.PI*2
  function scatter(target,x,y,z,w,h,color,tilt,yaw,roll=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,1)
    dummy.rotation.set(tilt,yaw,roll,'YXZ');dummy.updateMatrix()
    target.push([dummy.matrix.clone(),new T.Color(color).multiplyScalar(range(.82,1.17))])
  }
  function branch(a,b,r,tone){
    const v=b.clone().sub(a)
    dummy.position.lerpVectors(a,b,.5)
    dummy.scale.set(r,v.length()+.02,r)
    dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());dummy.updateMatrix()
    limbs.push([dummy.matrix.clone(),new T.Color(tone)])
  }
  function plant(x,z,h,near,willow){
    const root=new T.Vector3(x,land.groundAt(x,-z)-(near?.12:.51),z)
    if(near){
      for(let i=0;i<7;i++){
        const a=i*tau/7,r=range(.32,.61),u=x+r*Math.cos(a),v=z+r*Math.sin(a)
        branch(new T.Vector3(x,root.y+.49,z),new T.Vector3(u,land.groundAt(u,-v)-.08,v),.092,0x625041)
      }
    }
    let fork=root
    for(let j=0;j<3;j++){
      const tip=fork.clone().add(new T.Vector3(range(-.35,.35),h*.176,range(-.24,.24)))
      branch(fork,tip,h*(.032-.005*j),0x706054)
      fork=tip
    }
    for(let i=0;i<11;i++){
      const a=i*2.4,r=h*(.38-.027*i),y=root.y+h*(.52+.041*i)
      const end=new T.Vector3(x+r*Math.cos(a),y,z+r*Math.sin(a))
      const knee=fork.clone().lerp(end,.55)
      knee.y-=.34
      branch(fork,knee,h*.012,0x736052);branch(knee,end,h*.008,0x82735f)
      const hue=willow?(i<5?0x69833c:0x99ad46):i<4?0x405733:i<8?0x637039:0x8c9545
      for(let j=0;j<(near?10:4);j++){
        const w=h*range(.27,.47)
        scatter(clusters,end.x+range(-.82,.82),y+range(-.4,.57),end.z+range(-.82,.82),
          w,w*.81,hue,range(-1.26,1.26),range(0,tau),range(-.8,.8))
      }
      if(willow&&i<8)for(let j=0;j<13;j++){
        const len=range(2,4.15)
        scatter(clusters,end.x+range(-.84,.84),y-len*.46,end.z+range(-.84,.84),
          range(.33,.76),len,hue,range(-.13,.13),a+j*.64,range(-.13,.13))
      }
    }
  }
  function tuft(x,z,h){
    for(let k=0;k<3;k++)
      scatter(blades,x,land.groundAt(x,-z)+h*.46,z,h*1.5,h,k===0?0x97a052:0x657c43,range(-.24,.24),k*1.05+rand()*.52)
  }
  for(const lot of houses){
    for(let j=0;j<64;j++){
      const u=range(-lot.width*.5,lot.width*.5)
      if(lot.gap&&Math.abs(u-lot.offset)<lot.gap/2+.19)continue
      const p=localBox(lot,u,(rand()<.32?-1:1)*(lot.depth/2+range(.15,1.06)),0,0)
      if(lot.fittings.some(f=>inside(f.foot,p.x,p.y,.1))||drains.some(q=>inside(q.cut,p.x,p.y,.15)))continue
      tuft(p.x,-p.y,range(.095,.395))
    }
  }
  trees.forEach(([x,y,h],i)=>plant(x,-y,h,true,i===0&&!inValley))
  for(let i=0;i<39;i++){
    const x=(i%2?1:-1)*range(20,29),z=range(-34,33)
    plant(x,!inValley&&z< -6&&z> -18?z+13:z,range(7,13),false,false)
  }
  for(let i=0;i<14;i++)plant(range(-23,23),-range(41,48),range(8,16),false,false)
  for(let i=0;i<16;i++)plant(range(-21,21),range(34,44),range(6,12),false,false)
  // Layered shrubs trace the woodland edge and the outside of the fences.
  function shrub(x,z,size){
    const base=land.groundAt(x,-z)
    for(let j=0;j<9;j++){
      const h=range(.17,.79),w=size*range(.65,1.14)
      scatter(clusters,x+size*range(-.42,.42),base+size*h,z+size*range(-.42,.42),
        w,w*.86,h<.38?0x384523:h<.64?0x5b722f:0x879645,range(-1.15,1.15),j*.928,range(-.6,.6))
    }
  }
  for(let j=0;j<150;j++){
    const x=(j%2?1:-1)*range(inValley?18.6:21.8,28),z=range(-37,36)
    if(!inValley&&z< -6&&z> -18)continue
    shrub(x,z,range(1.03,3.7))
  }
  for(let j=0;j<42;j++)shrub(range(-19,19),range(29,35),range(.84,3.6))
  for(const [x,y,h] of trees)for(let i=0;i<19;i++){
    const a=i*2.4,r=range(.22,.6)
    tuft(x+Math.cos(a)*r,-y+Math.sin(a)*r,range(.095,.34))
  }
  for(const lot of houses.filter(l=>l.yard)){
    for(let i=0;i<44;i++){
      const u=range(-lot.width/2,lot.width/2),v=-lot.depth/2-lot.yard
      const p=localBox(lot,u,v+range(-.22,.26),0,0)
      tuft(p.x,-p.y,range(.12,.42))
      if(i%13===0)shrub(p.x,-p.y,range(.33,.72))
    }
    for(const side of [-1,1]){
      const p=localBox(lot,side*(lot.width/2-.24),-lot.depth/2-lot.yard-.33,0,0)
      shrub(p.x,-p.y,range(.8,1.44))
    }
  }
  for(let i=0;i<90;i++){
    const a=rand()*tau,r=range(.99,1.21)
    if(!inValley)tuft((rand()<.5?-1:1)*range(3.3,17.4),range(-6.88,-6.33),range(.14,.61))
    tuft(well.x+r*Math.cos(a),-well.y+r*Math.sin(a),range(.082,.25))
  }
  function cards(grass){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const c=canvas.getContext('2d')
    if(grass)for(let i=0;i<64;i++){
      const x=range(39,217),h=range(38,239),lean=range(-75,75)
      c.fillStyle=i%2?'#efe9c9':'#c4d279'
      c.beginPath();c.moveTo(x,256);c.quadraticCurveTo(x+lean*.34,256-h*.8,x+lean,256-h)
      c.lineTo(x+5,256);c.fill()
    }
    else for(let i=0;i<100;i++){
      const angle=rand()*tau,r=Math.sqrt(rand())*103
      const x=128+r*Math.cos(angle),y=128+r*Math.sin(angle)
      for(let j=0;j<12;j++){
        c.fillStyle=['#e5e3b4','#faf4bc','#dfebb8','#b4c29a'][(i+j)%4]
        c.beginPath();c.ellipse(x+range(-13,13),y+range(-13,13),range(2,5),range(4,11),angle+rand(),0,tau);c.fill()
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
    return new T.MeshLambertMaterial({map,alphaTest:.38,side:T.DoubleSide})
  }
  const bark=atlas.clone();bark.repeat.set(.44,.46);bark.offset.set(.52,.52);bark.needsUpdate=true
  for(const [arr,geometry,mat] of [[limbs,new T.CylinderGeometry(.72,1,1,7),new T.MeshLambertMaterial({map:bark})],
    [clusters,plane,cards(false)],[blades,plane,cards(true)]]){
    const mesh=new T.InstancedMesh(geometry,mat,arr.length)
    arr.forEach(([m,c],index)=>{mesh.setMatrixAt(index,m);mesh.setColorAt(index,c)})
    if(arr!==limbs)breeze?.foliage(mesh,arr===blades)
    mesh.castShadow=arr!==blades;mesh.receiveShadow=true;scene.add(mesh)
  }
}

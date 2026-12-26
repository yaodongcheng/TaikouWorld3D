let seed=11
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>a+(b-a)*rand()
const sky=new T.Mesh(new T.SphereGeometry(390,56,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{ink,season,sunVec:{value:keyDirection}},
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform float ink,season;uniform vec3 sunVec;
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 r=fract(52.982*fract(dot(i,vec2(.067,.00583))+vec4(0.,.067,.00583,.07283)));
 return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);}
 void main(){
 vec3 a=normalize(d);float h=max(0.,a.y);float s=distance(a,sunVec);
 vec3 c=mix(vec3(.82,.777,.642),vec3(.076,.152,.219),smoothstep(0.,.43,h));
 vec2 uv=a.xz*2.1/(h+.08)+season*.009;
 float cloud=ns(uv)*.51+ns(uv*2.2)*.25+ns(uv*4.8)*.14+ns(uv*11.3)*.07+ns(uv*22.5)*.03;
 float rim=exp(-s*3.5);
 if(ink>.5){
  c=mix(vec3(.99,.776,.391),vec3(.094,.442,.631),smoothstep(.0,.415,h));
  c=mix(c,vec3(1.,.946,.712),smoothstep(.512,.531,cloud));
  c=mix(c,vec3(1.,.064,.013),1.-smoothstep(.118,.121,s));
 }else{
  float layers=smoothstep(.315,.74,cloud);
  vec3 vapor=mix(vec3(1.23,1.154,.976),vec3(.275,.312,.354),smoothstep(.40,.73,cloud));
  c=mix(c,vapor,layers*.86);
  c+=vec3(2.6,1.64,.794)*rim+vec3(4.,3.26,2.45)*(1.-smoothstep(.031,.038,s));
  c*=1.-.39*smoothstep(.47,.78,cloud);
 }
 gl_FragColor=vec4(c,1.);}`}))
const hemis=new T.HemisphereLight(0xbadeff,0xa58e72,1.35);scene.add(sky,hemis)
const sun=new T.DirectionalLight(0xffd397,4.3);sun.position.set(-5,7,-6);scene.add(sun)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
sun.shadow.normalBias=.028;sun.shadow.bias=-.00028
Object.assign(sun.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:.1,far:250})
sun.shadow.camera.updateProjectionMatrix()

sun.position.copy(keyDirection).multiplyScalar(32)
sun.shadow.mapSize.set(2048,2048);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-12,top:12,far:67})
sun.shadow.camera.updateProjectionMatrix()
scene.fog=new T.FogExp2(atmosphere, .029)
const courtStart=scene.children.length
function paving(){
 const material=finishMaterial('stone_floor',{color:0xbab9bb})
 for(const t of [material.map,material.normalMap,material.roughnessMap])t.repeat.set(2.65,2.65)
 const floor=new T.Mesh(new T.PlaneGeometry(17.4,17.4),material)
 floor.rotation.x=-pi/2;floor.receiveShadow=true;scene.add(floor)
}
paving()
function court(){
 const cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(.5),post=new T.CylinderGeometry(.44,.51,1,10),lamp=new T.SphereGeometry(.5,12,9)
 const list=new Map(),o=new T.Object3D()
 let side=0
 function add(g,x,y,z,w,h,d,c,rx=0,rz=0,ry=0){
  const v=new V(x,y,z).applyAxisAngle(up,side)
  o.position.copy(v);o.scale.set(w,h,d);o.rotation.set(rx,side+ry,rz,'YXZ');o.updateMatrix()
  if(!list.has(g))list.set(g,[])
  list.get(g).push([o.matrix.clone(),new T.Color(c).multiplyScalar(between(.78,1.16))])
 }
 const box=(...args)=>add(cube,...args)
 const timber=0x46251b,red=0x8c2916,tile=0x273039,gold=0xbe8a40
 function eaves(x,y,z,w,depth){
  for(const s of [-1,1]){
   for(let k=0;k<4;k++){
    const off=(k+.5)*depth/4
    const Y=y+.78*(1-k/4)**2
    box(x,Y,z+s*off,w,.13,depth*.31,tile,s*(.39-.105*k))
    for(let u=-w/2;u<w/2;u+=.23)box(x+u,Y+.078,z+s*off,.057,.064,depth*.31,0x41454a,s*(.39-.105*k))
   }
   box(x,y-.07,z+s*depth,w,.16,.15,timber)
   box(x,y-.04,z+s*depth,w,.032,.165,gold)
  }
  box(x,y+.93,z,w+.33,.21,.24,tile)
  for(const s of [-1,1])box(x+s*w*.48,y+1,z,.65,.17,.27,tile,0,s*.47)
 }
 box(0,-.19,0,110,.32,110,0x484932)
 for(let j=0;j<4;j++){
  side=j*pi/2
  box(0,.84,-8.84,18,1.68,.4,0xab9776)
  for(let y of [.18,.38,1.54,1.72])box(0,y,-8.6,18,.13,.15,timber)
  for(let k=-8;k<=8;k+=2)box(k,.94,-8.53,.18,1.9,.23,timber)
  for(let s of [-1,1]){
   box(0,1.89,-8.83+s*.26,18,.12,.65,tile,s*.32)
   for(let k=-9;k<9;k+=.18)box(k,1.96,-8.83+s*.26,.058,.067,.66,0x45484a,s*.32)
  }
  for(const x of [-6,-3,3,6]){
   add(post,x,.47,-8.44,.32,.94,.32,0x645e52)
   for(const [y,w] of [[.14,.59],[.83,.59],[1.34,.68],[1.46,.48],[1.56,.25]])box(x,y,-8.44,w,.12,w,0x544f46)
   add(lamp,x,1.09,-8.44,.36,.44,.36,0xffaa48)
   for(const f of [-.18,.18])box(x+f,1.08,-8.28,.04,.46,.04,timber)
  }
  if(j%2===0){
   box(0,2.9,-12,12,5,2.5,timber)
   for(let x=-5;x<=5;x+=2){
    box(x,3.2,-10.64,1.68,2.63,.09,0xcd9d65)
    for(let k=-4;k<=4;k++)box(x+k*.195,3.2,-10.56,.026,2.66,.06,timber)
    for(let y=2;y<4.6;y+=.32)box(x,y,-10.55,1.7,.036,.06,timber)
   }
   for(let x=-6;x<=6;x+=2){
    add(post,x,2.48,-9.62,.36,5,.36,red)
    for(const y of [2.1,4.43,4.69])box(x,y,-9.62,.45,.09,.45,gold)
    box(x,4.86,-9.65,.94,.26,.76,red)
    if(x%4!==0)add(lamp,x+.58,3.85,-9.57,.44,.69,.44,0xff6723)
   }
   for(const y of [2.24,4.53,5.06])box(0,y,-9.62,13,.23,.26,red)
   eaves(0,5.36,-12,14,3.35)
   if(!j){
    for(let i=0;i<4;i++){
     box(-7.5,4+i*2.25,-21,5-i*.72,3,4,timber)
     eaves(-7.5,5+i*2.25,-21,7-i*.74,3-i*.35)
    }
    add(post,-7.5,14,-21,.14,4,.14,gold)
   }
  }else{
   for(const x of [-2.2,2.2])add(post,x,2.6,-10,.49,5.2,.49,red)
   box(0,4.03,-10,6.3,.25,.34,red)
   box(0,5,-10,7.5,.45,.48,red)
   box(0,5.3,-10,8,.21,.63,tile)
   box(0,4.51,-10,.59,1,.51,timber)
  }
  for(let i=0;i<49;i++){
   const x=between(-43,43),h=10+7*Math.sin(x*.19+j)+between(1,5)
   add(rock,x,0,-between(38,52),between(12,24),h,16,0x303f49,.27,rand())
  }
 }
 side=0
 const leaves=[],colors=[]
 function leaf(x,y,z,r,col){
  const a=rand()*2*pi,u=Math.cos(a)*r,v=Math.sin(a)*r
  leaves.push(x-u,y,z-v,x+u,y+.02,z+v,x+v,y+between(-.9,.85)*r,z-u)
  const c=new T.Color(col).multiplyScalar(between(.45,1.45))
  for(let n=0;n<3;n++)colors.push(c.r,c.g,c.b)
 }
 const reds=[0x94250c,0xcf420b,0x9c200b,0xea7516,0x782209]
 grove()
 for(let j=0;j<4;j++){
  side=j*pi/2
  for(let n=0;n<129;n++){
   const x=between(-8.1,8.1),z=between(-8.48,-7.84),h=between(.046,.34)
   add(rock,x,.04,z,h*1.24,h,h,rand()<.5?0x616745:0x58534a,.49,rand())
   if(n%3===0)for(let b=0;b<5;b++)add(rock,x+between(-.18,.18),.14,z,.11,.48,.09,0x747632,.48,b*.67)
  }
 }
 side=0
 for(let i=0;i<5900;i++){
  const x=between(-8.4,8.4),z=between(-8.4,8.4)
  if(Math.hypot(x,z)>between(1,9)){
   const r=between(.036,.087),t=rand()*pi*2,clr=new T.Color(reds[i%5]).multiplyScalar(.53)
   for(let j=-2;j<=2;j++){
    const a=t+j*.93,b=r*(1-.155*Math.abs(j))
    leaves.push(x,.009,z,x+b*Math.sin(a),.017,z+b*Math.cos(a),x+.4*b*Math.sin(a+.8),.01,z+.4*b*Math.cos(a+.8))
    for(let n=0;n<3;n++)colors.push(clr.r,clr.g,clr.b)
   }
  }
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(leaves,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const canopy=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 canopy.castShadow=true;scene.add(canopy)
 for(const [g,items] of list){
  const obj=new T.InstancedMesh(g,g===lamp?new T.MeshBasicMaterial({color:new T.Color(3,2,1)}):finishMaterial('weathered_planks',{color:0xffffff}),items.length)
  if(g!==lamp)obj.material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec3 tint=texture2D(map,vMapUv).rgb;diffuseColor.rgb*=.44+4.9*tint;`)
  }
  items.forEach(([m,c],i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,c)})
  obj.castShadow=obj.receiveShadow=true;scene.add(obj)
 }
}
court()
const courtObjects=scene.children.slice(courtStart)


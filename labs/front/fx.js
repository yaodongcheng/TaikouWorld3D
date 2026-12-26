let flash=0
const sparks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}),160)
sparks.frustumCulled=false;scene.add(sparks)
let motes=[]
function effect(kind,a,p){
 sound(kind,a,p)
 if(!p)return
 flash=.67
 if(!paused)rumble(kind==='parry'?'crush':kind)
 for(let i=0;i<(kind==='parry'?89:kind==='guard'?38:24);i++){
  motes.push({p:p.clone(),v:new V(between(-4,4),between(-1,5),between(-4,4)),life:between(.09,.35),color:kind==='parry'?new T.Color(8,5,1.7):kind==='guard'?new T.Color(5,2,.52):new T.Color(3,.65,.12)})
 }
}
const lines=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true,opacity:.89}))
lines.frustumCulled=false;lines.renderOrder=4;scene.add(lines)
const debugXYZ=new T.BufferAttribute(new Float32Array(6000),3),debugRGB=new T.BufferAttribute(new Float32Array(6000),3)
lines.geometry.setAttribute('position',debugXYZ);lines.geometry.setAttribute('color',debugRGB)
const contacts=[]
for(let i=0;i<2;i++){
 const mesh=new T.Mesh(new T.PlaneGeometry(1.35,.92),new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 st; void main(){gl_FragColor=vec4(.013,.007,.004,.73*(1.-smoothstep(.0,.49,length(st-.5))));}'}))
 mesh.rotation.x=-pi/2;scene.add(mesh);contacts.push(mesh)
}
const streamers=[0,1,2,3].map(()=>{
 const g=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(36*3),3)
 g.setAttribute('position',xyz)
 const obj=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffdea3,transparent:true,blending:T.AdditiveBlending,opacity:.18,side:T.DoubleSide,depthWrite:false}))
 obj.frustumCulled=false;scene.add(obj);return {obj,xyz,trail:[]}
})
function effects(dt){
 flash=Math.max(0,flash-dt)
 const o=new T.Object3D()
 motes=motes.filter(m=>(m.life-=dt)>0).slice(-160)
 sparks.count=motes.length
 motes.forEach((m,i)=>{
  m.p.addScaledVector(m.v,dt);m.v.y-=dt*12
  o.position.copy(m.p);o.lookAt(m.p.clone().add(m.v));o.scale.set(.012,.012,.14).multiplyScalar(Math.min(1,m.life*8))
  o.updateMatrix();sparks.setMatrixAt(i,o.matrix);sparks.setColorAt(i,m.color)
 })
 sparks.instanceMatrix.needsUpdate=true;if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true
 let count=0
 function line(a,b,c){
  for(const p of [a,b]){
   debugXYZ.setXYZ(count,p.x,p.y,p.z);debugRGB.setXYZ(count++,...c)
  }
 }
 for(const a of [player,enemy]){
  contacts[a.team].position.copy(a.at).y=.012
  for(let i=0;i<2;i++){
   const {obj,xyz,trail}=streamers[a.team*2+i],blade=a.blades[i]
   if(dt&&freeze<=0){
    if(a.active&&blade)trail.unshift(blade)
    else trail.pop()
    if(trail.length>7)trail.pop()
   }
   let n=0
   for(let j=1;j<trail.length;j++){
    const [x,y]=trail[j-1],[u,v]=trail[j]
    for(const p of [x,y,u,u,y,v])xyz.setXYZ(n++,p.x,p.y,p.z)
   }
   xyz.needsUpdate=true;obj.geometry.setDrawRange(0,n)
  }
  if($('panel').hidden)continue
  a.blades.forEach((b,i)=>{
   line(...b,a.active?[1,.15,0]:[1,.8,.1])
   if(a.old[i])line(b[1],a.old[i][1],[1,1,1])
  })
  for(const {p,r} of a.zones)for(let j=0;j<20;j++){
   const pt=k=>p.clone().addScaledVector(forward(k*pi/10),r)
   line(pt(j),pt(j+1),a.safe?[1,1,1]:[0,1,.6])
  }
 }
 debugXYZ.needsUpdate=debugRGB.needsUpdate=true;lines.geometry.setDrawRange(0,count)
}

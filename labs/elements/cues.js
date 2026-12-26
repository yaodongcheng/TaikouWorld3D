// The simulation sends positions only. These geometry pools never participate in a hit.
const cues=[],flashes=[],lastIce=new Map(),paths=new Map()
function cue(name,x,z){
  if(cues.length===24)cues.shift()
  cues.push({name,x,z,start:w.frame})
}
function geometryPool(geo,limit,lit=false){
  const mat=lit?new T.MeshStandardMaterial({roughness:.17,metalness:.23,emissive:0x10364b,flatShading:true}):
    new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  if(lit)mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying float tip;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntip=position.y+.5;')
    shader.fragmentShader='varying float tip;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
      float stripe=pow(abs(dot(normal,normalize(vec3(.6,.74,.3)))),9.);
      outgoingLight+=vec3(.23,.63,1.)*(.035+tip*tip*.65+.42*edge+stripe*.47)
                    +vec3(.81,1.,1.23)*smoothstep(.71,1.,tip);
      #include <opaque_fragment>
    `)
  }
  const mesh=new T.InstancedMesh(geo,mat,limit)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const rot=new T.Quaternion(),m=new M()
  return {clear(){mesh.count=0},
    segment(a,b,r,col){
      if(mesh.count>=limit)return
      const d=b.clone().sub(a),length=d.length()
      if(length<.001)return
      rot.setFromUnitVectors(up,d.normalize())
      mesh.setMatrixAt(mesh.count,m.compose(a.clone().lerp(b,.5),rot,xyz(r,length,r)))
      mesh.setColorAt(mesh.count++,col)
    },
    submit(){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }}
}
const boltMesh=geometryPool(new T.CylinderGeometry(1,1,1,5),1700)
const shards=geometryPool(new T.OctahedronGeometry(.5),440,true)
const cores=geometryPool(new T.SphereGeometry(.5,16,10),96)
// Retain a short history in world space. Ribbons shrink towards the oldest sample.
function capturePaths(){
  const live=new Set()
  for(const s of w.magic.values()){
    if(spells.has(s.def.payload.element)&&s.def.payload.element!=='torrent')continue
    live.add(s.id)
    const path=paths.get(s.id)??[]
    const p=s.started?xyz(s.position[0],s.position[2],-s.position[1]):bonePoint(w.player,21)
    if(s.def.payload.element==='torrent'){
      if(!s.started)continue
      const t=s.age-s.delay
      p.y+=Math.sin(t*13)*.21+.35
      p.x+=Math.cos(w.player.yaw)*Math.sin(t*12)*.31
      p.z-=Math.sin(w.player.yaw)*Math.sin(t*12)*.31
    }
    path.unshift(p)
    if(path.length>(s.def.payload.element==='torrent'?31:13))path.pop()
    paths.set(s.id,path)
  }
  for(const key of paths.keys())if(!live.has(key))paths.delete(key)
}
const tint=(r,g,b)=>new T.Color(r,g,b)
const hashCue=v=>{const f=Math.sin(v*12.489)*43758.545;return f-Math.floor(f)}
const bonePoint=(a,i)=>{const [x,y,z]=socket(a,i);return xyz(x,z,-y)}
function lightning(a,b,width,salt,power,branches,hue){
  const length=a.distanceTo(b),count=Math.ceil(6+length*4),dir=b.clone().sub(a)
  const electric=(hue??tint(1.2,2.7,7)).clone().multiplyScalar(power)
  let prev=a
  for(let j=1;j<=count;j++){
    const t=j/count,h=salt+j*71,amp=Math.min(.33,length*.19)*Math.sin(pi*t)
    const end=a.clone().addScaledVector(dir,t)
    end.addScaledVector(xyz(hashCue(h)-.5,hashCue(h+1)-.5,hashCue(h+2)-.5),amp)
    end.y=Math.max(.047,end.y)
    boltMesh.segment(prev,end,width,electric)
    if(branches&&j%5===3)lightning(end,end.clone().add(xyz(hashCue(h+6)-.45,-hashCue(h+7)*.8,hashCue(h+9)-.5)),width*.52,h,power*.61,false,hue)
    prev=end
  }
}
// Walk charged neighbours only. Stagger the flashes, and keep each path for
// several frames so that direction survives the smaller high-frequency flicker.
let arcLightDirty=true
function surfaceArcs(grid,frame){
  if(arcLightDirty)dischargeBytes.fill(0)
  const live=i=>grid.kind[i]===6||grid.kind[i]===9
  let strands=0
  for(const i of grid.active){
    if(!live(i))continue
    const tick=frame+i%13,period=Math.floor(tick/13)
    const seed=i*123+period*199
    const age=tick%13/13
    if(hashCue(seed)>.044||age>.84)continue
    const power=Math.min(1,grid.ttl[i]*2.3)*Math.sin(pi*(.06+age))**2
    let current=i,direction=0
    const [x,z]=center(i)
    let start=xyz(x,.054,z)
    const used=[i]
    for(let j=0;j<5;j++){
      let next=-1,best=-1
      grid.neighbors(current,n=>{
        if(!live(n)||used.includes(n))return
        const score=hashCue(n+seed+j)+(n-current===direction?.31:0)
        if(score>best){best=score;next=n}
      })
      if(next<0)break
      const [u,v]=center(next),h=seed+j*33
      const end=xyz(u+.13*(hashCue(h+1)-.5),.027+.16*hashCue(h+2),v+.13*(hashCue(h+3)-.5))
      const k=.97-j*.13
      const brightness=Math.round(235*k*power)
      dischargeBytes[current]=Math.max(dischargeBytes[current],brightness)
      dischargeBytes[next]=Math.max(dischargeBytes[next],brightness)
      const col=tint(3.9,5.8,9.6).multiplyScalar(k*power)
      let prev=start
      for(let m=1;m<=4;m++){
        const salt=h+7*m+Math.floor(tick/4)
        const pos=start.clone().lerp(end,m/4)
        if(m<4){
          pos.x+=.099*(hashCue(salt)-.5)
          pos.z+=.099*(hashCue(salt+1)-.5)
          pos.y+=.11*hashCue(salt+2)
        }
        boltMesh.segment(prev,pos,.012*k,col)
        prev=pos
      }
      if(hashCue(h+8)>.47)lightning(end,xyz(u,.019,v),.006,h,.58*power,false)
      used.push(next);direction=next-current;current=next;start=end
    }
    if(++strands>=16)break
  }
  if(strands||arcLightDirty)dischargeMap.needsUpdate=true
  arcLightDirty=strands>0
}
function shatter(x,z,age){
  for(let j=0;j<45;j++){
    const angle=hashCue(j+21)*6.28,r=.1+age*(.76+hashCue(j)*2.1)
    const y=.45+hashCue(j+61)*1.22+age*2.74-age*age*7
    if(y<.035)continue
    const p=xyz(x+r*Math.sin(angle),y,z+r*Math.cos(angle))
    const axis=xyz(Math.sin(angle+age*17),Math.cos(angle+age*17),Math.cos(angle))
    shards.segment(p,p.clone().addScaledVector(axis,.056+.23*hashCue(j+6)),.06,tint(.4,1.2,2.4))
  }
}
function updateCues(){
  boltMesh.clear();shards.clear();cores.clear()
  flashes.length=0
  const t=w.frame/60,epoch=Math.floor(w.frame/3)
  impact.value.set(0,0,99,0)
  for(let i=cues.length-1;i>=0;i--){
    const event=cues[i],{name,x,z}=event,age=(w.frame-event.start)/60
    if(age>.95){cues.splice(i,1);continue}
    const color=tint(...(colors[name]??[.68,.94,1]))
    if(name==='fire'||name==='water')impact.value.set(x,z,age,name==='fire'?2:0)
    if(spells.has(name)){
      if((name==='fire'||name==='katon')&&age<.4)flashes.push([x,.78,z,30*(1-age/.4)**2])
      continue
    }
    if(name==='bolt'&&age<.31){
      const end=xyz(x,.14,z)
      lightning(xyz(x-.48,6,z-.48),end,.029,epoch,1,true)
      for(let j=0;j<5;j++)lightning(end,xyz(x+Math.sin(j*1.26),.11,z+Math.cos(j*1.26)),.011,j+epoch,.79,false)
    }
    if(name==='thaw')shatter(x,z,age)
    if(name==='steam'||name==='mist'||name==='thaw'||name==='frost'||name==='bolt')continue
    if(age<.42){
      const f=1-age/.42
      const a=xyz(x,.09,z)
      cores.segment(a,xyz(x,.1+f*.9,z),1.46*f,color.clone().multiplyScalar(4*f))
      for(let i=0;i<39;i++){
        const angle=i*2.4+hashCue(i+7)
        const dir=xyz(Math.cos(angle),hashCue(i+54)*1.28,Math.sin(angle))
        const d=(1-f*f)*(.44+hashCue(i+20)*1.72)
        const base=xyz(x,.075-age*age*2.9,z)
        const tip=base.clone().addScaledVector(dir,d)
        if(tip.y>.04)boltMesh.segment(base.addScaledVector(dir,d-.27*f),tip,.009*f,color.clone().multiplyScalar(3.74*f))
      }
      const radius=.14+1.68*(1-f*f)
      for(let j=0;j<72;j++){
        const point=k=>xyz(x+radius*Math.cos(k*pi/36),.06+.048*hashCue(k),z+radius*Math.sin(k*pi/36))
        boltMesh.segment(point(j),point(j+1),.003+.014*f,color.clone().multiplyScalar(f*(.5+2.7*hashCue(j))))
      }
    }
  }
  for(const s of w.magic.values()){
    if(spells.has(s.def.payload.element))continue
    const a=s.started?xyz(s.position[0],s.position[2],-s.position[1]):bonePoint(dojoView.actor(w.player),21)
    const c=tint(...colors[s.def.payload.element])
    const r=s.started?.236:.06+s.age*.51
    cores.segment(a.clone().addScaledVector(up,-r*.5),a.clone().addScaledVector(up,r*.5),r,c.clone().multiplyScalar(5))
    const path=paths.get(s.id)
    if(s.started&&path){
      for(let j=0;j<4;j++){
        let prev=a
        for(let k=1;k<path.length;k++){
          const u=j*pi*.5+k*.53+t*12
          const end=path[k].clone().addScaledVector(xyz(Math.cos(u),Math.sin(u),Math.cos(u+1.3)),.06+.011*k)
          const f=1-k/13
          boltMesh.segment(prev,end,.029*f,c.clone().multiplyScalar(f*3.6))
          prev=end
        }
      }
    }else for(let j=0;j<6;j++){
      let prev
      for(let k=0;k<=23;k++){
        const t0=k/23,u=t*(9+j*.45)+2.07*j+3.6*t0
        const pos=a.clone().addScaledVector(xyz(Math.cos(u),Math.sin(u*1.5+j)*.63,Math.sin(u)),.09+t0*(.34+j*.039))
        if(prev)boltMesh.segment(prev,pos,.012*(1.05-t0),c.clone().multiplyScalar(3.1*(1.-t0)))
        prev=pos
      }
    }
  }
  for(const source of w.people){
    const a=dojoView.actor(source)
    if(a.material==='wood')continue
    const frozen=a.status.get('ice')
    if(!frozen&&lastIce.has(a.id)&&a.hp)cue('thaw',a.x,a.z)
    if(!frozen)lastIce.delete(a.id)
    if(frozen){
      lastIce.set(a.id,true)
      const scale=Math.min(1,.06+2*(a.status.time-frozen.start))
      for(let j=0;j<17;j++){
        const r=.23+hashCue(j)*.43,h=(.09+hashCue(j+1)*.27)*scale
        const p=xyz(Math.cos(j*2.4),0,Math.sin(j*2.4))
        const start=xyz(a.x,-.09,a.z).addScaledVector(p,r)
        const end=start.clone().addScaledVector(p,h*.5).addScaledVector(up,h)
        shards.segment(start,end,.092+.105*hashCue(j+3),tint(.26,.93,1.7))
      }
      if($('coat').checked)for(const bone of [9,12,13,14,15,16,17,18,19]){
        const pos=bonePoint(a,bone)
        for(let k=0;k<4;k++){
          const vec=xyz(hashCue(k+bone)-.5,.63,hashCue(bone*11+k)-.5)
          shards.segment(pos,pos.clone().addScaledVector(vec,.24*scale),.056,tint(.39,.92,1.47))
        }
      }
    }
    if(a.status.get('shock')){
      for(const [i,j] of [[6,14],[14,21],[21,7],[20,11],[11,7]]){
        lightning(bonePoint(a,i),bonePoint(a,j),.012,epoch+i,1,true)
      }
      lightning(bonePoint(a,21),xyz(a.x+.17,.06,a.z+.08),.011,epoch,1,false)
    }
  }
  surfaceArcs(w.grid,w.frame)
  // Aggregate heat locally. Never allocate a light for every source or particle.
  const heatBins=new Map()
  for(const i of w.grid.active)if(w.grid.kind[i]===3){
    const [x,z]=center(i),key=Math.floor((x+1.6)/4.2)+32*Math.floor((z+2.3)/4.6)
    const bin=heatBins.get(key)??[0,0,0]
    const intensity=fireHeat(w.grid.ttl[i])
    bin[0]+=x*intensity;bin[1]+=z*intensity;bin[2]+=intensity
    heatBins.set(key,bin)
  }
  for(const [x,z,n] of [...heatBins.values()].sort((a,b)=>b[2]-a[2])){
    flashes.push([x/n,.92,z/n,Math.min(16,2.3*Math.sqrt(n))*Math.min(1,n/4+.06)])
  }
  for(let j=0;j<4;j++){
    const f=flashes[j],lamp=fireLamps.value[j]
    if(!f||!$('lamp').checked)lamp.set(0,0,0,0)
    else lamp.set(f[0],f[1],f[2],f[3]*(.95+.096*Math.sin(t*15+j)+.05*Math.cos(t*26+j)))
  }
  if(battle&&spells.enabled){
    for(const s of w.magic.values())if(s.def.payload.element==='torrent'&&s.started)drawTorrent(paths.get(s.id))
  }
  for(const form of spells.forms)drawField(form,epoch)
  boltMesh.submit();shards.submit();cores.submit()
}
function drawField({p,age,radius,count,seed,kind,color},epoch){
  const at=xyz(p[0],p[2],-p[1]),col=tint(...color)
  const r=radius*(.36+.64*Math.min(1,age*4))
  for(let j=0;j<count;j++){
    const phase=j*2.39996+seed
    if(kind==='arc'){
      const h=epoch*151+j*31+seed
      const end=at.clone().add(xyz(hashCue(h)-.5,hashCue(h+2)-.53,hashCue(h+3)-.5)
        .normalize().multiplyScalar((.38+hashCue(h+5)*.84)*r))
      end.y=Math.max(.04,end.y)
      lightning(at,end,.003+.009*hashCue(h+4),h,.5+hashCue(h+6),true,col)
    }else{
      // Shear the strands around a common moving axis; keep their outer edge spherical.
      const axis=xyz(.41*Math.sin(phase+age*3),.38+.28*Math.cos(phase),1).normalize()
      const u=axis.clone().cross(up).normalize(),v=axis.clone().cross(u)
      let prev
      for(let i=0;i<=24;i++){
        const f=i/24,t=age*(13+3*Math.cos(phase))+phase+f*4.9
        const lat=.9*Math.sin(phase+age*3+f*1.5)
        const d=r*(.97+.03*Math.sin(phase+3*t))*Math.cos(lat)*(.89+f*.11)
        const pos=at.clone().addScaledVector(u,d*Math.cos(t)).addScaledVector(v,d*Math.sin(t))
          .addScaledVector(axis,r*Math.sin(lat))
        if(prev)boltMesh.segment(prev,pos,(.001+.004*f)*Math.min(1,r*4),col.clone().multiplyScalar(f))
        prev=pos
      }
    }
  }
  if(kind==='vortex'){
    for(let j=1;j<=5;j++){
      const s=r*(.79+.23*j)
      cores.segment(at.clone().addScaledVector(up,-s/2),at.clone().addScaledVector(up,s/2),s,
        tint(.004,.096,.35).multiplyScalar(1-j*.13))
    }
  }
  const d=kind==='arc'?r*.14:r*.62
  cores.segment(at.clone().addScaledVector(up,-d/2),at.clone().addScaledVector(up,d/2),d,col)
}
// A spline through the moving crest carries the body, crest fins and bifurcated whiskers.
function drawTorrent(path){
  if(!path||path.length<3)return
  const curve=new T.CatmullRomCurve3(path)
  const count=path.length,spine=curve.getPoints(count)
  for(let i=0;i<count;i++){
    const t=1-i/count,r=.18*t+.021
    const a=spine[i],b=spine[i+1],side=b.clone().sub(a).cross(up).normalize()
    boltMesh.segment(a,b,r,tint(.012,.15,.34))
    for(const sign of [-1,1]){
      const base=a.clone().addScaledVector(side,sign*r*.82)
      boltMesh.segment(base,b.clone().addScaledVector(side,sign*r*.85),r*.17,tint(.07,.7,.9))
      if(i%2===0)shards.segment(base,b.clone().addScaledVector(side,r*sign*1.5).addScaledVector(up,r*1.6),r*.71,tint(.19,.83,1.5))
    }
  }
  const head=spine[0],dir=head.clone().sub(spine[1]).normalize(),side=dir.clone().cross(up).normalize()
  cores.segment(head.clone().addScaledVector(dir,-.22),head.clone().addScaledVector(dir,.27),.53,tint(.06,.57,1.1))
  for(const sign of [-1,1]){
    const eye=head.clone().addScaledVector(side,sign*.19).addScaledVector(up,.09)
    cores.segment(eye,eye.clone().addScaledVector(dir,.12),.07,tint(1.7,3,3))
    let tail=eye.clone().addScaledVector(dir,.19)
    for(let j=1;j<=14;j++){
      const end=eye.clone().addScaledVector(dir,.19-.078*j).addScaledVector(side,sign*.34*Math.sin(.18*j))
        .addScaledVector(up,.13*Math.sin(j*.48+w.frame*.21))
      boltMesh.segment(tail,end,.014-j*.00084,tint(.34,1.2,1.29))
      tail=end
    }
  }
}

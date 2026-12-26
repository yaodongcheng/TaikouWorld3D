// Rigid study weapons use the same socket matrices as the contact solver.
import {createKamaRig,previewKama,kamaChain} from '../../src/combat/kama.mjs'
// The masked mesh has rigid, spread hands. Its disconnected hand islands
// and the skinned infantry hands use the same bind atlas. Keep both source
// buffers unchanged and reuse the cuffs. Mesh hashes are pinned at build.
function gripBody(){
  const [body,faces]=geos[3],[infantry,triangles]=geos[0]
  const hand=i=>(i>=1733&&i<=1750)||(i>=1789&&i<=1976)||(i>=2015&&i<=2185)
  function select(faces,keep){
    const ids=[]
    for(let k=0;k<faces.length;k+=3){
      const a=keep(faces[k])
      if(a!==keep(faces[k+1])||a!==keep(faces[k+2]))throw Error('持械手部网格未分离')
      if(a)ids.push(faces[k],faces[k+1],faces[k+2])
    }
    return new Uint16Array(ids)
  }
  const indices=select(faces,i=>!hand(i))
  const grip=select(triangles,i=>infantry[i*24+16]===0)
  if(body.length!==3198*24||!grip.length)
    throw Error('持械手部网格不匹配')
  return [batch([body,indices],false,true),batch([infantry,grip],false,true)]
}
function studyWeapons(catalog){
  if(!catalog)return {}
  const gold=[.93,.59,.19],iron=[.29,.31,.35],wood=[.34,.15,.065],steel=[.81,.85,.92]
  function make(joint,draw){
    const data=[],indices=[]
    // Body joints use skinning matrices. Author the cuff in wrist space
    // then convert to bind space once, before uploading the vertex buffer.
    const rest=joint<56?inverses[joint].clone().invert():null
    function vertex(x,y,z,a,b,c,col){
      if(rest){
        const p=new T.Vector3(x,y,z).applyMatrix4(rest),n=new T.Vector3(a,b,c).transformDirection(rest)
        x=p.x;y=p.y;z=p.z;a=n.x;b=n.y;c=n.z
      }
      data.push(x,y,z,a,b,c,0,0,joint,0,0,0,1,0,0,0,-2,...col,1,0,0,1)
    }
    function rod(x,z,X,Z,r,R,color){
      const start=data.length/24,th=Math.atan2(X-x,Z-z)
      for(let i=0;i<12;i++){
        const a=Math.cos(i*pi/6)*Math.cos(th),b=Math.sin(i*pi/6),c=-Math.cos(i*pi/6)*Math.sin(th)
        const j=start+i*2,k=start+(i+1)%12*2
        for(const [u,v,w] of [[x,z,r],[X,Z,R]])vertex(u+w*a,b*w,v+w*c,a,b,c,color)
        indices.push(j,j+1,k,k,j+1,k+1)
      }
    }
    function head(points){
      for(let i=1;i<points.length;i++)for(const side of [-1,1]){
        const k=data.length/24
        for(const [x,z,w,h] of [points[i-1],points[i]]){
          for(const s of [-1,0,1])vertex(x,side*(s?0:h),z+w*s,0,side*.82,s*.57,s?steel:iron)
        }
        indices.push(k,k+1,k+3,k+3,k+4,k+1,k+1,k+2,k+4,k+2,k+5,k+4)
      }
    }
    draw(rod,head,vertex,indices)
    return batch([new Float32Array(data),new Uint16Array(indices)])
  }
  function imported(name,scale,joint=57,extraGrip=0){
    return make(joint,(rod,head,vertex,indices)=>{
      const [points,ids]=catalog.gear[name]
      for(const [x,y,z,a,b,c,r,g,bv] of points){
        const bright=z>(name==='pole'?1.8:.113)
        // Only the butt ring of the shared blade mesh lies behind z=0.
        // P3682 puts the off hand 62–69 cm behind the primary socket.
        vertex(x,y,z*scale-(z<0?extraGrip:0),a,b,c,[r,g,bv].map((v,i)=>bright?.54*steel[i]+.4*v:Math.min(.48,v*.7)))
      }
      indices.push(...ids)
    })
  }
  const club=joint=>make(joint,rod=>{
    rod(0,-.11,0,.12,.022,.025,wood);rod(-.35,.1,.17,.1,.034,.045,iron)
    for(const x of [-.35,-.31,-.05,.09,.15])rod(x,.1,x+.02,.1,.046,.046,gold)
  })
  return {
    katana:[imported('blade',.89)],odachi:[imported('blade',1.19,57,.49)],yari:[imported('pole',.87)],
    dual:[imported('blade',.68),imported('blade',.68,56)],tonfa:[club(56),club(57)],
    axe:[make(57,(rod,head)=>{
      rod(0,-.29,0,1.12,.027,.032,wood)
      for(const z of [-.3,-.17,.36,.7,.79,1.1])rod(0,z,0,z+.032,.034,.034,gold)
      head([[-.145,.98,.079,.034],[0,.98,.103,.056],[.105,.99,.085,.047],[.212,1,.169,.024],[.265,1,.182,.002]])
    })],
    // The authored rig roots the haft in the left palm. Its chain eye is
    // 14.225 cm behind the grip. The weight is centred on the last joint.
    kama:[...[18,19].map(j=>make(j,rod=>{
      const leather=[.098,.048,.038]
      rod(-.082,0,.013,0,.051,.041,leather)
      rod(-.051,0,-.041,0,.05,.049,iron)
      rod(-.017,0,-.01,0,.046,.045,gold)
      rod(.013,0,.02,0,.041,.028,leather)
    })),make(57,(rod,head)=>{
      rod(0,-.14225,0,.437,.016,.014,wood)
      rod(0,-.106,0,.095,.018,.018,iron)
      for(let j=0;j<10;j++)rod(0,j*.019-.096,0,j*.019-.087,.019,.019,wood)
      for(const z of [-.14225,-.114,.095,.338,.366,.435])rod(0,z,0,z+.012,.021,.021,gold)
      head([[.017,.408,.033,.011],[-.034,.411,.037,.012],[-.106,.413,.032,.009],
        [-.171,.405,.024,.007],[-.222,.387,.014,.005],[-.265,.36,.001,.001]])
    }),make(56,rod=>{
      rod(0,-.061,0,-.043,.012,.019,gold)
      for(const s of [-1,1]){
        rod(0,s*.048,0,s*.034,.012,.036,iron)
        rod(0,s*.034,0,s*.013,.036,.048,iron)
        rod(0,s*.027,0,s*.021,.042,.046,gold)
      }
      rod(0,-.013,0,.013,.048,.048,gold)
    })],
    bow:[batch(weapon(2))],gun:[batch(weapon(4))],
    cannon:[make(57,rod=>{rod(0,-.24,0,.84,.069,.089,iron);rod(0,.76,0,.85,.099,.099,gold)})]
  }
}

// Render the same articulated spans that the duel sweeps in world space.
function studyTether(){
  const ring=new T.TorusGeometry(.016,.0065,6,12)
  ring.scale(1.45,.86,1)
  const chain=new T.InstancedMesh(ring,new T.MeshStandardMaterial({color:0xd2c8b8,metalness:.55,roughness:.34}),640)
  const link=new T.Object3D(),xAxis=new T.Vector3(1,0,0)
  const from=new T.Vector3(),to=new T.Vector3()
  chain.visible=false;chain.frustumCulled=false;scene.add(chain)
  // The middle links telescope out of the hand during throws.
  const roll=new T.Quaternion(),local=new T.Vector3()
  const idleLinks=[7,7,7,7,7,7,13,1]
  function recorded(joints,idle,thickness){
    for(let j=kamaChain.first;j<kamaChain.last;j++){
      const bone=joints[j]
      from.setFromMatrixPosition(bone)
      to.setFromMatrixPosition(joints[j+1])
      const length=to.distanceTo(from)
      if(length<kamaChain.minLength)continue
      const count=idle&&j<10?idleLinks[j-2]:Math.max(1,Math.round(length/.025))
      roll.setFromRotationMatrix(bone)
      local.subVectors(to,from).applyQuaternion(link.quaternion.copy(roll).invert())
      link.scale.set(local.length()/(count*.036),thickness,thickness)
      roll.multiply(link.quaternion.setFromUnitVectors(xAxis,local.normalize()))
      for(let i=0;i<count;i++){
        link.position.lerpVectors(from,to,(i+.5)/count)
        link.quaternion.copy(roll)
        if(chain.count%2)link.rotateX(pi/2)
        link.updateMatrix();chain.setMatrixAt(chain.count++,link.matrix)
      }
    }
  }
  return actor=>{
    const rig=actor.kamaRig
    chain.visible=!!rig&&(actor.studyGear??actor.kit?.key)==='kama'
    if(!chain.visible)return
    chain.position.set(actor.x,actor.air?.78*Math.sin(pi*actor.air/23):actor.lift||0,actor.z)
    chain.rotation.y=actor.yaw
    chain.count=0
    // Keep the metal readable against the planks in wide rack shots.
    // Only widen the ring cross section, never move its centre or the hit.
    const wide=actor.studyGear&& !rig.midIdle?T.MathUtils.smoothstep(camera.position.z-actor.z,5,11):0
    chain.material.emissive.setRGB(.31*wide,.23*wide,.14*wide)
    recorded(rig.joints,rig.midIdle,.69+.39*wide)
    chain.instanceMatrix.needsUpdate=true
  }
}

// Fit the entire take once. A throw must not pump the camera every frame.
const kamaViews=new WeakMap()
function frameKama(actor,camera){
  const clip=actor.studyClip
  let view=kamaViews.get(clip)
  if(!view){
    const rig=createKamaRig(D.parents,actor.kamaPack)
    const points=[new T.Vector3(0,0,0),new T.Vector3(0,1.95,0)]
    let reach=0
    for(let f=0;f<clip.n;f++){
      previewKama(rig,null,clip,f)
      for(let j=2;j<33;j++){
        const p=new T.Vector3().setFromMatrixPosition(rig.joints[j])
        reach=Math.max(reach,p.z)
        points.push(p)
      }
      points.push(new T.Vector3(-.265,0,.36).applyMatrix4(rig.blade))
    }
    const turn=reach>4?1.52:reach>2.4?1.28:0
    const box=new T.Box3(),up=new T.Vector3(0,1,0)
    for(const p of points)box.expandByPoint(p.applyAxisAngle(up,.47+turn))
    const center=box.getCenter(new T.Vector3())
    let left=Infinity,right=-Infinity,height=0
    for(const p of points){
      left=Math.min(left,p.x-.35*p.z)
      right=Math.max(right,p.x+.35*p.z)
      height=Math.max(height,Math.abs(p.y-center.y)+.32*p.z)
    }
    center.x=(left+right)/2
    view={turn,center,width:(right-left)/2,height}
    kamaViews.set(clip,view)
  }
  actor.yaw=actor.orbit+view.turn
  const {x,y}=view.center
  const fit=Math.max(3.7,view.width/(.204*camera.aspect),view.height/.307)*actor.zoom
  // The back wall and its posts are solid. Increase the field of view
  // instead of backing through them on long casts or manual zoom-out.
  const distance=Math.min(fit,dojoExtent.z-3)
  camera.fov=360/pi*Math.atan(Math.tan(43*pi/360)*fit/distance)
  camera.updateProjectionMatrix()
  camera.position.set(x,y+.13*distance,1+distance)
  camera.lookAt(x,y,1)
  camera.projectionMatrix.elements[8]=.39
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

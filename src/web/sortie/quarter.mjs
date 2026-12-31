import * as T from 'three'
import {createRandom} from '@astra/engine/simulation'
import {crossing,reflectingWater,outerWard} from '../towns/moat.mjs'
import {groundMaterial,greenery,terrainGeometry} from '../towns/yard.mjs'
import {buildings,inValley,well,land,drains,inside,houses,trees} from '../towns/plan.mjs'
import {gateShift,moat} from '../towns/ground.mjs'
import {townscape} from '../towns/machiya.mjs'

// Local metres. Game north = -Z. This is an original compressed rehearsal area.
export function quarter(scene,atlas,ground,renderer,mode,breeze){
  const rnd=createRandom(20681).next,pi=Math.PI
  const sky=document.createElement('canvas');sky.width=1;sky.height=512
  const skyCtx=sky.getContext('2d'),gradient=skyCtx.createLinearGradient(0,0,0,512)
  gradient.addColorStop(0,'#6796a6');gradient.addColorStop(.47,'#ffedcf');gradient.addColorStop(1,'#fff2d8')
  skyCtx.fillStyle=gradient;skyCtx.fillRect(0,0,1,512)
  const backdrop=new T.CanvasTexture(sky);backdrop.colorSpace=T.SRGBColorSpace;scene.background=backdrop
  scene.fog=new T.FogExp2(0xe6d9bd,.021)
  scene.add(new T.HemisphereLight(0xd7e7ff,0xb99e91,1.46))
  const sun=new T.DirectionalLight(0xffdfae,2.4)
  sun.position.set(-45,31,24);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-41,right:41,bottom:-42,top:42,far:140})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.022;sun.shadow.bias=-.00022
  scene.add(sun)
  const materials=[null,[0,.5],[.5,.5],[0,0],[.5,0]].map(uv=>{
    if(!uv)return new T.MeshLambertMaterial()
    const map=atlas.clone()
    map.repeat.set(.475,.475);map.offset.set(uv[0]+.012,uv[1]+.012)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true
    return new T.MeshLambertMaterial({map})
  })
  ground[3].colorSpace=T.SRGBColorSpace;ground[3].needsUpdate=true
  materials.push(new T.MeshLambertMaterial({map:ground[3]}))
  const geo=[new T.BoxGeometry(),new T.DodecahedronGeometry(.5,0),new T.CylinderGeometry(.43,.5,1,9)]
  const street=new Map(),upper=new Map(),tmp=new T.Object3D(),tint=new T.Color()
  let batches=street
  function part(g,mat,x,z,y,w,d,h,color,rx=0,ry=0,rz=0){
    const k=g*10+mat
    if(!batches.has(k))batches.set(k,[])
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix()
    batches.get(k).push([tmp.matrix.clone(),tint.set(color).clone().multiplyScalar(.84+rnd()*.24)])
  }
  const box=(...a)=>part(0,0,...a),wood=(...a)=>part(0,1,...a),lime=(...a)=>part(0,3,...a)
  const ball=(...a)=>part(1,0,...a),post=(...a)=>part(2,0,...a)
  const brown=0x553626,ink=0x31373c,tile=0x4d5559,slip=0xffeed5
  // Broken road edge, parallel ruts, stone sills and drainage.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  c.scale(2,2)
  c.fillStyle='#948c60';c.fillRect(0,0,1024,1024)
  for(let i=0;i<40000;i++){
    const x=rnd()*1024,y=rnd()*1024
    const road=inValley?Math.abs(x-(y>615?512:y>300?590:573))<60+rnd()*18||Math.abs(y-604)<41||Math.abs(y-274)<52:
      Math.abs(x-512)<49+rnd()*28||Math.abs(x-512)<192&&y<260||Math.abs(y-594)<36
    c.fillStyle=road?(rnd()<.5?'#b69c76':'#c7ae88'):(rnd()<.5?'#88754f':'#aa975f')
    c.globalAlpha=.17;c.beginPath();c.ellipse(x,y,4+rnd()*18,5+rnd()*15,0,0,pi*2);c.fill()
  }
  // Use the same town datum for darkened thresholds, ruts and the waterline.
  for(const s of [-1,1]){
    for(let i=0;i<3200;i++){
      const y=(inValley?626:425)+rnd()*(inValley?275:480),x=512+s*(17+Math.cos(y*.022)*2)+(rnd()-.5)*6
      c.fillStyle=i%3?'#4a3925':'#efeac4';c.globalAlpha=.04;c.fillRect(x,y,rnd()*1.9,rnd()*9)
    }
  }
  for(const b of buildings){
    c.save();c.translate(512+b.x*16,512-b.y*1024/72);c.scale(b.w*12,b.d*11)
    const ao=c.createRadialGradient(0,0,.5,0,0,1.28)
    ao.addColorStop(0,'#342519');ao.addColorStop(1,'#41342200');c.globalAlpha=.77;c.fillStyle=ao
    c.fillRect(-1.3,-1.3,2.6,2.6);c.restore()
  }
  for(const lot of houses.filter(l=>l.drain)){
    c.save()
    c.translate(512+lot.x*16,512-lot.y*1024/72)
    c.scale(16,1024/72);c.transform(lot.c,-lot.s,lot.s,lot.c,0,0)
    const wash=(u,v,w,d,col,opacity)=>{
      c.save();c.translate(u,v);c.scale(w,d)
      const stain=c.createRadialGradient(0,0,.08,0,0,1)
      stain.addColorStop(0,col);stain.addColorStop(1,col+'00')
      c.globalAlpha=opacity;c.fillStyle=stain;c.fillRect(-1,-1,2,2);c.restore()
    }
    wash(lot.offset,0,lot.gap*.73,lot.depth+1,'#9e7956',.68)
    for(const item of lot.fittings){
      if(item.kind==='dye-jar')wash(item.u,item.v,.79,.76,'#102032',.81)
      if(item.kind==='cistern'||item.kind==='pail')wash(item.u,item.v,1,1,'#372c1e',.8)
    }
    for(let i=0;i<18;i++)wash(lot.width*((i+.5)/18-.5),lot.drain.v,.52,.46,'#382416',.53)
    c.restore()
  }
  for(let i=0;i<176000;i++){
    const x=rnd()*1024,y=rnd()*1024
    c.globalAlpha=.13+rnd()*.24;c.fillStyle=rnd()<.48?'#332e21':'#f3e2b1';c.fillRect(x,y,rnd()*2.2,rnd()*1.25)
  }
  c.globalAlpha=1
  for(const [x,z,r] of [[well.x,-well.y,2.4],...trees.map(([x,y])=>[x,-y,1.25])]){
    c.save();c.translate(512+x*16,512+z*1024/72)
    const wet=c.createRadialGradient(0,0,3,0,0,r*16)
    wet.addColorStop(0,'#292118');wet.addColorStop(1,'#312e2000')
    c.fillStyle=wet;c.fillRect(-42,-42,84,84);c.restore()
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const floor=new T.Mesh(terrainGeometry(),groundMaterial(tex,ground))
  floor.rotation.x=-pi/2;floor.receiveShadow=true;scene.add(floor)
  for(let i=0;i<290;i++){
    const x=(rnd()<.5?1:-1)*(2.5+10*rnd()),z=rnd()*32-5
    const w=.1+rnd()*.32,d=.08+rnd()*.28
    if(!drains.some(q=>inside(q.cut,x,-z,.36))&&!houses.some(h=>inside(h,x,-z,.16)))
      ball(x,z,land.groundAt(x,-z)+.009,w,d,.057,0xa5987c)
  }
  // A roof has visible rafters, a layered eave and a raised ridge.
  function roof(x,z,h,w,d,peak,rot=0,shade=tile){
    const C=Math.cos(rot),S=Math.sin(rot)
    function r(u,v,y,a,b,t,color,rx=0){
      box(x+C*u+S*v,z-S*u+C*v,h+y,a,b,t,color,rx,rot)
    }
    for(const s of [-1,1]){
      const run=d/2
      for(let i=0;i<3;i++){
        const y0=peak*(1-i/3)**1.5,y1=peak*(1-(i+1)/3)**1.5
        const len=Math.hypot(run/3,y0-y1),ang=s*Math.atan2(y0-y1,run/3)
        const v=run*s*(i+.5)/3,y=(y0+y1)*.5
        r(0,v,y,w,len+.055,.15,shade,ang)
        for(let u=-w/2+.09;u<w/2;u+=.29)r(u,v,y+.09,.064,len+.045,.07,shade,ang)
        for(const u of [-1,1])r(u*w*.499,v,y-.038,.115,len+.06,.25,ink,ang)
      }
      r(0,s*run,-.065,w+.12,.14,.22,ink)
    }
    r(0,0,peak+.12,w+.34,.33,.29,ink)
    for(const s of [-1,1])r(s*w*.492,0,peak+.26,.16,.43,.43,ink)
  }
  function banner(x,z,h,s){
    wood(x,z,h/2,.07,.07,h,0xdec999)
    wood(x+.34,z,h-.12,.83,.06,.07,0xefd5a5)
    if(breeze){
      // Consume the three original colour variations to preserve later scenery.
      for(let i=0;i<3;i++)rnd()
      breeze.standard(ward,x+.37,z,h-.18,s,slip)
      return
    }
    box(x+.37,z,h-1.18,.62,.04,1.98,s)
    box(x+.37,z,h-.79,.34,.07,.34,slip,0,0,pi/4)
    box(x+.37,z,h-.79,.16,.08,.16,s,0,0,pi/4)
  }
  const tower=new T.Group(),ward=new T.Group()
  ward.position.z=-gateShift
  const wall=new Map()
  const cutaway=townscape(scene,atlas,mode)
  const water=inValley?null:reflectingWater(scene,renderer)
  if(!inValley){
    crossing(scene,ground[3],atlas,{box,wood,ball,post,part},breeze)
    batches=wall
    outerWard({box,part,wood,lime,ball,post,roof,banner})
    batches=upper
    box(0,-15,4.27,6.7,3.64,.53,brown)
    for(let i=-6;i<=6;i++)wood(i*.433,-15,3.94,.168,3.91,.212,0xc09775)
    for(const z of [-13.46,-16.54]){
      wood(0,z,3.7,5.58,.245,.288,0xbe9271)
      wood(0,z,3.83,5.82,.295,.081,0xe6c396)
    }
    lime(0,-15,5.58,7.4,3.25,2.42,0xfff2db)
    for(const z of [-13.31,-16.69]){
      for(let i=-4;i<=4;i++)wood(i*.85,z,5.55,.17,.21,2.23,0x967455)
      for(const y of [4.5,6.55])wood(0,z,y,8,.26,.24,0xac8067)
      box(0,z,5.55,4.6,.13,.88,ink)
      for(let i=-12;i<=12;i++)wood(i*.18,z+Math.sign(z+15)*.14,5.55,.075,.1,.92,0xb79772)
    }
    for(const sign of [-1,1]){
      // Roof returns, end framing and the exposed ends of the joists.
      for(let j=0;j<12;j++){
        const section=Math.min(3.23,5.9*(1-Math.pow((j+.25)/12,2/3)))
        wood(3.65*sign,-15,6.88+.16*j,.152,section,.172,0xb79476)
      }
      for(let i=-13;i<=13;i++){
        wood(i*.324,-15+sign*2.17,6.774,.101,1.48,.122,0xc8a777,sign*.198)
      }
      for(const h of [4.42,6.56])wood(0,-15+sign*1.761,h,7.99,.117,.144,0xc9976a)
      wood(3.739*sign,-15,7.652,.163,.16,1.966,0xe1b894)
      wood(3.716*sign,-15,6.872,.164,3.71,.195,0xc19977)
    }
    roof(0,-15,6.85,9.3,5.9,1.97)
    batches=street
  }
  const wellParts=new Map();batches=wellParts
  const wx=well.x,wz=-well.y
  for(let j=0;j<5;j++)for(let k=0;k<12;k++){
    const a=(k+j*.5)*pi/6
    part(0,5,wx+.787*Math.sin(a),wz+.787*Math.cos(a),.115+j*.209,.405,.243,.2,0xd8caba,0,a)
  }
  post(wx,wz,.875,1.41,1.41,.024,0x20282b)
  wood(wx,wz,2.35,2.1,.14,.14,0xeac994)
  for(let j=0;j<10;j++)post(wx-.12+j*.03,wz,2.34,.224,.224,.03,0xcfaf80,0,0,pi/2)
  post(wx+.127,wz+.104,1.45,.021,.021,1.79,0xe3c58f)
  post(wx-.56,wz+.55,1.21,.31,.31,.32,0xb69d76)
  for(const y of [1.112,1.32])post(wx-.56,wz+.55,y,.324,.324,.033,0x574334)
  for(const s of [-1,1])wood(wx+s*.79,wz,1.51,.14,.14,3,0xb6946a)
  roof(wx,wz,2.91,2.72,2.21,.55)
  batches=street
  greenery(scene,atlas,breeze)
  tower.position.z=-gateShift
  scene.add(tower,ward)
  const wellGroup=new T.Group();wellGroup.position.y=land.groundAt(wx,-wz);scene.add(wellGroup)
  for(const [batch,parent] of [[street,scene],[upper,tower],[wall,ward],[wellParts,wellGroup]])for(const [k,instances] of batch){
    const o=new T.InstancedMesh(geo[Math.floor(k/10)],materials[k%10],instances.length)
    instances.forEach(([m,c],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,c)})
    o.castShadow=o.receiveShadow=true;parent.add(o)
  }
  const gate=new T.Group();scene.add(gate)
  for(let i=-8;i<=8;i++){
    const board=new T.Mesh(new T.BoxGeometry(.281,3.68,.35),materials[1])
    board.position.set(i*.285,1.84,-moat.gate);board.castShadow=true;gate.add(board)
  }
  for(const y of [.42,1.65,3.22]){
    const strap=new T.Mesh(new T.BoxGeometry(4.9,.25,.43),new T.MeshLambertMaterial({color:ink}))
    strap.position.set(0,y,-moat.gate);gate.add(strap)
  }
  return {gate,tower,cutaway,water}
}

import * as T from 'three'
import * as Q from 'three.quarks'
import {emitterConfig} from '@astra/engine/fx'
import {createEffectPlayer} from '@astra/engine/effects'

const number=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
const vector=(v,n,min,max)=>Array.isArray(v)&&v.length===n&&v.every(x=>number(x,min,max))
const phases=['charge','flight','hit']
export function createSpells(scene,bank,layer){
  const batch=new Q.BatchedRenderer(),systems=new Set(),shots=new Map(),assets=new Map()
  const geometry=new T.OctahedronGeometry(.5).scale(.58,2.55,.6)
  const material=new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  let pool,quality=0,mode='mixed',dropped=0,serial=1,peak=0
  scene.add(batch)
  function sprite(style){
    return {compile(data){
      const cfg=emitterConfig(data)
      if(cfg.rate>240||cfg.burst>128||!number(cfg.life,.018,3)||cfg.spread>20||
        Math.abs(cfg.gravity)>50||Math.max(...cfg.size)>3||!vector(cfg.speed,3,-20,20))
        throw Error('粒子参数超出范围')
      return cfg
    },spawn(cfg,p,seed){
      return pool.spawn(cfg,p,{style,seed})
    }}
  }
  function quarks(trail){
    return {compile(data){
      const keys=trail?['color','length','size','count','radius']:['color','speed','size','count','gravity','life']
      if(!data||Object.keys(data).some(k=>!keys.includes(k))||!vector(data.color,4,0,6)||
        !number(data.size,.001,.6)||!Number.isInteger(data.count)||!number(data.count,1,trail?8:64)||
        (trail? !Number.isInteger(data.length)||!number(data.length,3,40)||!number(data.radius,0,.5):
         !number(data.speed,0,14)||!number(data.gravity,-35,35)||!number(data.life,.04,2)))
        throw Error(trail?'无效拖尾参数':'无效碎片参数')
      return data
    },spawn(cfg,position,seed){
      if(mode!=='mixed')return
      if(systems.size>=(quality>512?32:8)){dropped++;return}
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const count=quality>512?cfg.count:Math.ceil(cfg.count*.4)
      // Each strand follows a slightly different spiral around the flight axis.
      const behavior={type:'Ballistic',frameUpdate(){},reset(){},
        initialize(p){
          const a=rand()*Math.PI*2,r=trail?cfg.radius*rand():0
          if(trail){
            p.phase=a;p.orbit=.5*(cfg.radius+r);p.spin=17+rand()*14
          }else{
            const speed=cfg.speed*(.34+.76*rand())
            p.velocity.set(Math.cos(a)*speed,(.18+rand())*speed,Math.sin(a)*speed)
            p.life*=.55+.45*rand()
            p.rotation.setFromAxisAngle(new Q.Vector3(Math.cos(a),0,Math.sin(a)),rand()*Math.PI)
          }
        },
        update(p,dt){
          if(trail){
            const a=p.phase+p.age*p.spin
            p.localPosition.set(Math.cos(a)*p.orbit,Math.sin(a)*p.orbit,0)
            // History is oldest first. Narrow and extinguish detached samples.
            let i=0
            for(const sample of p.previous.values()){
              const f=++i/(p.previous.length+1)
              sample.size=cfg.size*f
              sample.color.w=cfg.color[3]*f*f
            }
            return
          }
          p.velocity.y+=cfg.gravity*dt
          const t=p.age/p.life
          p.color.w=cfg.color[3]*(1-t*t)
          p.size.copy(p.startSize).multiplyScalar(1-t*.76)
          if(p.position.y<.012)p.life=p.age
        }}
      const system=new Q.ParticleSystem({
        duration:10,looping:false,worldSpace:true,material,
        renderMode:trail?Q.RenderMode.Trail:Q.RenderMode.Mesh,
        ...(trail?{rendererEmitterSettings:{startLength:new Q.ConstantValue(cfg.length),followLocalOrigin:true}}:
          {instancingGeometry:geometry}),
        startLife:new Q.ConstantValue(trail?10:cfg.life),startSpeed:new Q.ConstantValue(0),
        startSize:new Q.ConstantValue(cfg.size),startColor:new Q.ConstantColor(new Q.Vector4(...cfg.color)),
        shape:new Q.SphereEmitter({radius:0}),behaviors:[behavior],
        emissionOverTime:new Q.ConstantValue(0),
        emissionBursts:[{time:0,count:new Q.ConstantValue(count),cycle:1,interval:0,probability:1}]
      })
      const move=p=>{
        const at=system.emitter.position
        if(trail&&at.lengthSq()>0)system.emitter.lookAt(p[0],p[2],-p[1])
        at.set(p[0],p[2],-p[1])
        system.emitter.updateMatrixWorld(true)
      }
      scene.add(system.emitter);move(position);batch.addSystem(system)
      systems.add(system)
      function destroy(){if(systems.delete(system))system.dispose()}
      return {get alive(){return systems.has(system)},move,destroy,stop(){
        if(!systems.has(system))return
        if(!system.particleNum){destroy();return}
        system.endEmit()
        if(trail)for(let i=0;i<system.particleNum;i++)system.particles[i].life=0
      }}
    }}
  }
  const wisps=new Set(),lights=new Set(),crystalGeo=new T.OctahedronGeometry(1)
  function attached(crystal){
    return {compile(data){
      const keys=crystal?['color','size','length']:['color','intensity']
      if(!data||Object.keys(data).some(k=>!keys.includes(k))||!vector(data.color,3,0,4)||
         (crystal?!number(data.size,.01,.5)||!number(data.length,.05,2):!number(data.intensity,0,30)))
        throw Error('检查挂件参数')
      return data
    },spawn(cfg,p){
      const obj=new T.Object3D(),color=new T.Color(...cfg.color)
      if(crystal){
        const material=new T.MeshStandardMaterial({color,flatShading:true,roughness:.14,
          metalness:.27,emissive:color,emissiveIntensity:.42})
        for(let j=0;j<4;j++){
          const part=new T.Mesh(crystalGeo,material),a=2.094*j
          part.scale.set(cfg.size,cfg.size*.79,cfg.length*.5)
          if(j){
            part.scale.multiplyScalar(.55)
            part.position.set(Math.cos(a)*cfg.size,Math.sin(a)*cfg.size,-.18*cfg.length)
            part.rotation.set(.18*Math.sin(a),-.18*Math.cos(a),a)
          }
          obj.add(part)
        }
        obj.visible=false
        scene.add(obj)
      }else{
        obj.userData={color,intensity:cfg.intensity}
        lights.add(obj)
      }
      obj.position.set(p[0],p[2],-p[1])
      let alive=true
      function destroy(){
        if(!alive)return
        alive=false
        if(crystal){scene.remove(obj);obj.children[0].material.dispose()}
        else lights.delete(obj)
      }
      return {get alive(){return alive},stop:destroy,destroy,move(q){
        if(crystal){
          obj.lookAt(q[0],q[2],-q[1])
          obj.visible=true
        }
        obj.position.set(q[0],q[2],-q[1])
      }}
    }}
  }
  const forms=new Set()
  function field(kind){
    return {compile(data){
      if(!data||Object.keys(data).some(k=>!['radius','count','color'].includes(k))||
         !number(data.radius,.05,2)||!Number.isInteger(data.count)||!number(data.count,1,16)||!vector(data.color,3,0,6))
        throw Error('检查流线半径、数量和颜色')
      return data
    },spawn(data,p,seed){
      if(forms.size>=8){dropped++;return}
      const form={kind,...data,p:p.slice(),seed,age:0}
      forms.add(form)
      const destroy=()=>forms.delete(form)
      return {get alive(){return forms.has(form)},move(q){form.p=q.slice()},stop:destroy,destroy}
    }}
  }
  const player=createEffectPlayer({vortex:field('vortex'),arc:field('arc'),flipbook:layer.adapter,flame:sprite(1),spark:sprite(2),mist:sprite(3),halo:sprite(4),
    trail:quarks(true),mesh:quarks(false),crystal:attached(true),light:attached(false)})
  function set(name,asset){
    if(!Object.hasOwn(bank,name)||!Array.isArray(asset?.tracks)||asset.tracks.length>16)
      throw Error('资产最多 16 轨')
    for(const t of asset.tracks){
      if((t.renderer==='crystal'&&t.phase!=='flight')||!phases.includes(t.phase)||!number(t.at??0,0,3)||!vector(t.offset??[0,0,0],3,-5,5)||
         (t.duration!==undefined&&!number(t.duration,1/60,4))||
         (t.phase==='hit'&&t.duration===undefined&&(t.settings?.rate||['trail','light','arc','vortex'].includes(t.renderer))))
        throw Error('检查阶段、偏移和持续时间')
    }
    const effect=player.compile(asset)
    assets.set(name,effect)
  }
  for(const [key,asset] of Object.entries(bank))set(key,asset)
  function clear(){
    player.clear();layer.reset(quality)
    shots.clear();wisps.clear();forms.clear()
    for(const s of systems)s.dispose()
    systems.clear()
    for(const b of batch.batches)b.update()
    dropped=peak=0
  }
  return {set,clear,
    reset(fx,capacity,profile,seed){
      quality=capacity;clear();pool=fx;mode=profile;serial=seed>>>0
    },
    has:name=>assets.has(name),
    get enabled(){return quality>0&&mode!=='off'},
    afterburn(x,z){
      // Adjacent cells expire together. Share one plume per patch of cooling ground.
      if(!quality||wisps.size>=(quality>512?8:2))return
      for(const w of wisps)if((w.x-x)**2+(w.z-z)**2<1.18**2)return
      const p=[x,-z,.22]
      wisps.add({x,z,p,handle:this.cloud('cinders',p)})
    },
    cloud(name,p){return player.play(assets.get(name),'hit',p,++serial)},
    hit(name,p){
      if(this.enabled&&assets.has(name))player.play(assets.get(name),'hit',p,++serial)
    },
    sync(magic,hand){
      const active=new Set()
      for(const shot of magic.values()){
        const name=shot.def.payload.element
        if(!this.enabled||!assets.has(name))continue
        const phase=shot.started?'flight':'charge',p=shot.started?shot.position:hand()
        active.add(shot.id)
        let lane=shots.get(shot.id)
        if(lane?.phase!==phase){
          lane?.handle.stop()
          lane={phase,handle:player.play(assets.get(name),phase,p,++serial)}
          shots.set(shot.id,lane)
        }else lane.handle.move(p)
      }
      for(const [key,lane] of shots)if(!active.has(key)){
        lane.handle.stop();shots.delete(key)
      }
    },
    tick(dt,wind=0){
      for(const w of wisps){
        if(!w.handle.alive){wisps.delete(w);continue}
        w.p[0]+=wind*dt*.36;w.handle.move(w.p)
      }
      if(systems.size){
        batch.update(dt)
        for(const system of systems)if(system.particleNum===0){
          systems.delete(system);system.dispose()
        }
      }
      for(const f of forms)f.age+=dt
      layer.tick(dt);player.step(dt)
      peak=Math.max(peak,systems.size)
    },
    get forms(){return forms.values()},
    get lamp(){return lights.values().next().value},
    stats(){
      let particles=0
      for(const system of systems)particles+=system.particleNum
      return {particles,sheets:layer.count,systems:systems.size,peak,active:player.size,dropped:dropped+player.dropped,sheetDrops:layer.dropped}
    },
    dispose(){
      clear();layer.dispose();scene.remove(batch)
      for(const b of batch.batches){b.dispose();b.material.dispose()}
      geometry.dispose();crystalGeo.dispose();material.dispose()
    }
  }
}

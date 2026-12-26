import {createStatuses,createReactions,createSurface} from '@astra/engine/elements'
import {createAbilities} from '@astra/engine/abilities'

export const cell=.32, W=88,H=100, dt=1/60
export const iceLife=12
export const iceCover=remaining=>Math.min(1,Math.max(0,Math.min((iceLife-remaining)/.54,remaining/1.18)))
export const scorch={hold:3,fade:9,dying:2.4}
export const scorchLife=scorch.hold+scorch.fade
export const fireHeat=seconds=>Math.min(1,Math.max(0,seconds/scorch.dying))
export const center=i=>[((i%W)+.5-W/2)*cell,(Math.floor(i/W)+.5-H/2)*cell]
export const types=['干地','油污','积水','燃烧','焦土','冰面','带电水','血泊','冻结血泊','带电血泊','毒液']
export const names={burn:'燃烧',wet:'潮湿',oil:'沾油',ice:'冻结',shock:'麻痹',poison:'中毒',cold:'寒冷'}
const controls=['move','cast','attack']
const defs={
  burn:{duration:7,period:1,excludes:['oil','wet','cold']},
  wet:{duration:6,excludes:['burn','oil']},oil:{duration:3,multipliers:{speed:.86}},
  cold:{duration:3,multipliers:{speed:.65}},ice:{duration:4,blocks:[...controls,'pose'],excludes:['cold','wet','burn']},
  shock:{duration:1.6,blocks:controls},poison:{duration:6,period:1}
}
const contact={1:'oil',2:'wet',3:'burn',5:'cold',6:'shock',7:'wet',8:'cold',9:'shock',10:'poison'}
const reverse={1:{burn:'fire'},2:{shock:'bolt'},7:{shock:'bolt'},10:{burn:'fire'}}
const transforms={
  wet:{burn:['wet','steam']},burn:{wet:['wet','steam'],ice:['wet','thaw']},
  cold:{wet:['ice'],burn:['wet','steam']},oil:{burn:['burn']},
  clean:{poison:[null,'dispel']}
}
// [next kind, lifetime, propagation, outcome]. Absent pairs do nothing.
const surface={
  fire:{0:[3,4],1:[3,16,'fire'],2:[2,0,null,'steam'],5:[2,0,null,'thaw'],4:[3,4],6:[2,0,null,'steam'],7:[7,0,null,'steam'],8:[7,0,null,'thaw'],9:[7,0,null,'steam'],10:[3,4,'fire']},
  water:{0:[2],1:[2],3:[2,0,null,'steam'],4:[2],6:[2],7:[2],8:[2],9:[2],10:[2]},clean:{10:[0]},
  frost:{2:[5,iceLife],6:[5,iceLife],7:[8,iceLife],9:[8,iceLife]},bolt:{2:[6,3,'bolt'],7:[9,3,'bolt']}
}
const inputs={fire:'burn',water:'wet',frost:'cold',bolt:'shock',clean:'clean'}
const spell={delay:.32,speed:10,payload:{radius:.72}}
const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z)
export const arts={
  katon:{title:'豪火球之术',delay:.62,speed:6.8,radius:1.65,damage:27,reaction:'fire'},
  shadow:{title:'影分身之术',delay:.56,speed:0,radius:0,damage:16},
  spiral:{title:'螺旋丸',delay:.91,speed:8.7,radius:1.12,damage:42,dash:true},
  chidori:{title:'千鸟',delay:.84,speed:15,radius:.84,damage:35,dash:true,reaction:'bolt'},
  phoenix:{title:'凤仙火',delay:.37,speed:10,radius:.79,damage:17,reaction:'fire'},
  torrent:{title:'水龙弹',delay:.54,speed:9,radius:1.64,damage:32,reaction:'water'},
  rampart:{title:'土流壁',delay:.29,speed:0,radius:1.48,damage:21},
  decoy:{title:'替身术',delay:.04,speed:0,radius:0,damage:0},
  gale:{title:'风遁',delay:.29,speed:12,radius:2.55,damage:26},
  darkfire:{title:'黑炎',delay:.59,speed:0,radius:1.42,damage:21,reaction:'fire'}
}
// The dojo's playable timber floor ends where the surrounding mats begin.
export const dojoExtent={x:12,z:14}
export const dojoPoint=(x,z)=>({x:Math.max(-dojoExtent.x,Math.min(dojoExtent.x,x)),z:Math.max(-dojoExtent.z,Math.min(dojoExtent.z,z))})
export function makeWorld(signal=()=>{}){
  const grid=createSurface(W,H),people=[],clouds=[],history=[]
  let rainAge=0,frame=0,serial=0,auto=false,surfaceRun=false,waterRun=false,progress=0,wind=1,rain=false,reactions=0
  const index=(x,z)=>grid.index(Math.floor(x/cell+W/2),Math.floor(z/cell+H/2))
  function log(label,chain){
    history.unshift({frame,label,chain})
    history.length=Math.min(history.length,60)
  }
  function actor(x,z,team=0,material='cloth'){
    const a={id:people.length+1,x,z,team,material,hp:100,yaw:1.57,pose:0,clip:'ready',last:'',goal:null}
    a.status=createStatuses(defs,{target:a.id,
      resistance:id=>material==='wood'&&['shock','poison','ice'].includes(id)?1:0,
      emit:e=>{
        if(e.type==='tick'){
          const damage=Math.round((e.id==='burn'?5:3)*e.intensity)
          a.hp=Math.max(0,a.hp-damage)
          log('#'+a.id+' '+names[e.id]+' −'+damage,e.chain)
        }else if(['apply','expire','dispel'].includes(e.type)){
          log('#'+a.id+' '+names[e.id]+(e.type==='apply'?'':'解除'),e.chain)
        }
      }})
    people.push(a)
    return a
  }
  const player=actor(-6.6,0)
  actor(3,-3,1)
  actor(-1,-3,1)
  actor(1.2,-1.22,0,'wood')
  function disk(x,z,r,visit){
    const cx=Math.floor(x/cell+W/2),cy=Math.floor(z/cell+H/2),m=Math.ceil(r/cell)
    for(let j=cy-m;j<=cy+m;j++)for(let k=cx-m;k<=cx+m;k++){
      const i=grid.index(k,j)
      if(i<0)continue
      const [u,v]=center(i)
      if(Math.hypot(x-u,z-v)<=r)visit(i)
    }
  }
  function paint(x,z,r,kind,depth=1){
    disk(x,z,r,i=>grid.set(i,kind,{depth,source:'笔刷',duration:kind===3?12:kind===4?scorchLife:0}))
  }
  function cloud(x,z,kind,chain){
    if(clouds.length>=32)clouds.shift()
    clouds.push({x,z,kind,chain,life:kind==='mist'?10:2,r:kind==='mist'?1.55:.85})
  }
  function affect(a,input,source,chain){
    const s=a.status
    if(!a.hp)return
    const match=Object.entries(transforms[input]??{}).find(([id])=>s.get(id))
    const [id,outcome]=match?match[1]:[input]
    if(outcome==='dispel'){s.remove(match[0],'dispel');return}
    if(input==='clean')return
    if(outcome){
      cloud(a.x,a.z,'steam',chain)
      signal('steam',a.x,a.z)
      log('#'+a.id+(outcome==='thaw'?' 破冰':' 蒸汽'),chain)
      if(outcome==='thaw')s.remove('ice','transform')
      if(a===player&&progress===4&&input==='wet'&&[2,7].includes(grid.kind[index(a.x,a.z)]))progress=5
    }
    const intense=id==='burn'&&(s.get('oil')||s.get('burn')?.intensity>1)
    if(!s.apply(id,{source,chain,intensity:intense?1.5:1})){
      log('#'+a.id+' 免疫 · '+names[id],chain)
      return
    }
    if(!s.allows('cast')){
      magic.cancelWhere(shot=>shot.caster===a.id&&!shot.started)
    }
  }
  const fronts=new Map()
  const queue=createReactions([
    {type:'cell',when:e=>!!surface[e.element]?.[grid.kind[e.i]]&&
      (!e.spread||surface[e.element][grid.kind[e.i]][2]===e.element),
      run:e=>{
        const {i,element,source,chain}=e,old=grid.kind[i]
        const [next,duration=0,spread,outcome]=surface[element][old]
        const [x,z]=center(i)
        grid.set(i,next,{duration:duration*(old===1&&next===3?grid.amount[i]:1),source:{source,chain}})
        if(spread&&(e.hops??0)<64)fronts.set(i,{...e,due:frame+(spread==='bolt'?2:6)})
        if(outcome&&clouds.length<24&&!(clouds.some(c=>c.kind==='steam'&&dist(c,x,z)<.85)))cloud(x,z,'steam',chain)
        if(next===3&&old===1){
          if(!progress)progress=1
          if(source==='携火'&&progress>=3&&progress<5){progress=4;log('二次引燃 · 油面',chain)}
        }
      }},
    {type:'actor',when:e=>e.cell===undefined||contact[grid.kind[e.cell]]===e.input,
      run:e=>affect(e.actor,e.input,e.source,e.chain)}
  ],{budget:1024})
  const copies=[]
  let arena=null
  const boundX=x=>arena?.duel?dojoPoint(x,0).x:Math.min(8.8,Math.max(-8.8,x))
  const boundZ=z=>arena?.duel?dojoPoint(0,z).z:Math.min(4.9,Math.max(-5,z))
  function deploy(controller){
    if(arena)throw Error('Already deployed')
    arena=controller
    for(const i of grid.active)grid.set(i,0)
    Object.assign(player,{ninja:true,x:0,z:2.95,yaw:Math.PI,hp:150})
    people[3].hp=0
    const positions=[[0,-1.18],[-2.45,-1.8],[2.56,-2.27],[-4.8,-.2],[5,-.35],[-6.9,-3.4],[6.92,-3.54],[-2.7,-4.56],[2.3,-4.4],[.06,-4.7]]
    if(controller.duel){
      people.splice(2,1) // remove the spare demonstration actor before deploying the sparring partner
      positions.length=1
    }
    positions.forEach(([x,z],i)=>{
      const a=i<2?people[i+1]:actor(x,z,1)
      Object.assign(a,{x,z,yaw:Math.atan2(-x,player.z-z),hp:70})
    })
    if(controller.duel)return
    paint(-4.28,-1.4,1.9,1);paint(-3.35,-2.26,1.16,1)
    paint(4.66,-1.14,1.86,2);paint(3.29,-2.16,1.38,2)
  }
  function dojo(){
    for(const i of grid.active)grid.set(i,0)
    Object.assign(player,{ninja:true,x:-3.2,z:1.25,yaw:Math.PI/2})
    Object.assign(people[1],{x:2,z:1.25,yaw:-Math.PI/2})
    Object.assign(people[2],{x:-1.46,z:-2.98,yaw:-Math.PI/2})
    paint(-1.46,-2.98,1.34,2)
  }
  function jutsu(element,x,z){
    if(!player.ninja||!Number.isFinite(x)||!Number.isFinite(z)||!player.hp||!player.status.allows('cast')||magic.size||!Object.hasOwn(arts,element))return false
    const {delay,speed,radius,title,dash}=arts[element]
    x=boundX(x);z=boundZ(z)
    const yaw=player.yaw=Math.atan2(x-player.x,z-player.z)
    const reach=Math.min(.68,dist(player,x,z)),dx=reach*Math.sin(yaw),dz=reach*Math.cos(yaw)
    const origin=[player.x+dx,-player.z-dz,dash?1.11:1.44]
    player.goal=null
    const intents=[{origin,position:[x,-z,dash?1.11:1]}]
    if(element==='phoenix')for(const side of [-1,1,-2,2]){
      const d=Math.min(1,dist(player,x,z)/5)*side
      intents.push({origin,position:[boundX(x+d*Math.cos(yaw)),-boundZ(z-d*Math.sin(yaw)),.79]})
    }
    magic.cast(player.id,{delay,speed,payload:{element,radius,dx,dz,dash}},intents)
    log('结印 · '+title)
    return true
  }
  function strike(a,art,chain){
    if(arena){arena.damage(a,art);return}
    a.hp=Math.max(0,a.hp-art.damage)
    log(art.title+' · #'+a.id+' −'+art.damage,chain)
    if(!a.hp){a.status.clear();a.clip='fallBack';a.pose=30;a.push=0}
  }
  function dismiss(){
    for(const c of copies)signal('puff',c.x,c.z)
    copies.length=0
  }
  function split(x,z,chain){
    dismiss()
    const target=people.filter(a=>a.team&&a.hp).sort((a,b)=>dist(a,x,z)-dist(b,x,z))[0]
    const {yaw}=player
    signal('shadow',player.x,player.z)
    for(const side of [-1,1]){
      const u=Math.cos(yaw)*side,v=-Math.sin(yaw)*side
      const c={team:0,yaw,pose:0,clip:'ready',born:frame,chain,target,
        x:boundX(player.x+u*1.08+Math.sin(yaw)*.56),z:boundZ(player.z+v*1.08+Math.cos(yaw)*.56),
        u,v,gx:boundX((target?.x??x)+u*.8-Math.sin(yaw)*.35),gz:boundZ((target?.z??z)+v*.8-Math.cos(yaw)*.35)}
      copies.push(c);signal('puff',c.x,c.z)
    }
  }
  function tickCopies(){
    if(!copies.length)return
    if(!player.hp||frame-copies[0].born>=228){dismiss();return}
    for(const c of copies){
      if(arena&&c.target?.hp&&!c.struck&&c.clip!=='cut'){
        c.gx=boundX(c.target.x+c.u*.74)
        c.gz=boundZ(c.target.z+c.v*.74)
      }
      const d=dist(c,c.gx,c.gz)
      c.pose++
      if(frame-c.born<24)continue
      if(d>.05){
        c.clip='run';c.yaw=Math.atan2(c.gx-c.x,c.gz-c.z)
        const f=Math.min(1,dt*4.9/d)
        c.x+=(c.gx-c.x)*f;c.z+=(c.gz-c.z)*f
      }else if(c.target?.hp&&!c.struck){
        const a=c.target
        c.yaw=Math.atan2(a.x-c.x,a.z-c.z)
        if(c.clip!=='cut'){c.clip='cut';c.pose=0}
        if(c.pose===12){
          if(dist(a,c.x,c.z)<1.3){strike(a,arts.shadow,c.chain);signal('strike',a.x,a.z)}
          c.struck=true
        }
      }else if(c.clip!=='cut'||c.pose>26)c.clip='ready'
    }
  }
  function hit(e){
    const [x,y]=e.position,z=-y,{element:name,radius}=e.payload,chain='S'+e.id
    const art=arts[name],element=art?art.reaction:name
    log('命中 · '+(art?.title??name),chain)
    if(name==='shadow'){split(x,z,chain);return}
    arena?.impact(name,x,z)
    signal(name,x,z)
    if(art)for(const a of people)if(a.team&&a.hp&&dist(a,x,z)<=radius+.2){
      strike(a,art,chain)
      if(!arena&&name==='spiral'&&a.hp){a.push=10.1;a.direction=player.yaw}
    }
    if(!element)return
    if(element==='mist'){cloud(x,z,'mist',chain);return}
    if(element==='fire'||element==='clean'){
      for(const c of clouds)if(c.kind==='mist'&&dist(c,x,z)<=c.r+radius){
        c.life=0;log('雾区消散',chain)
      }
    }
    if(surface[element])disk(x,z,radius,i=>queue.push({type:'cell',element,i,source:'施法',chain,priority:5}))
    for(const a of people)if(!(art&&a===player)&&dist(a,x,z)<=radius+.2)
      queue.push({type:'actor',actor:a,input:inputs[element],source:'施法',chain,priority:5})
  }
  const magic=createAbilities({sweep:(from,to,s)=>arena?.sweep(from,to,s),emit:e=>{
    if(e.type==='release'&&!e.ordinal)arena?.release(e.payload.element)
    if(e.payload.dash&&(e.type==='flight'||e.type==='hit')){
      player.x=e.position[0]-e.payload.dx;player.z=-e.position[1]-e.payload.dz
    }
    if(e.type==='hit')hit(e)
    if(e.type==='release')log('释放 · '+(arts[e.payload.element]?.title??e.payload.element),'S'+e.id)
    if(e.reason==='cancel')log('中断','S'+e.id)
  }})
  function cast(element,x,z,multi=false){
    if(!player.hp||!player.status.allows('cast')||magic.size>=12)return
    const intents=(multi?[-1.25,0,1.25]:[0]).map(offset=>({
      origin:[player.x,-player.z,1.25],position:[x,-z+offset,.1]
    }))
    player.yaw=Math.atan2(x-player.x,z-player.z)
    player.attack=frame+32
    magic.cast(player.id,spell,intents,[d=>({...d,payload:{element,radius:element==='water'?1.45:d.payload.radius}})])
  }
  function contactStep(a){
    const i=index(a.x,a.z),kind=grid.kind[i],key=i+'/'+kind
    if(a===player&&progress===1&&kind===3&&a.status.get('burn'))progress=2
    if(key===a.last&&frame<a.due)return
    const entered=i!==a.cell
    a.cell=i
    a.last=key;a.due=frame+30
    const s=a.status
    if(a===player){
      if(progress===2&&kind!==3&&s.get('burn'))progress=3
    }
    for(const [id,element] of Object.entries(reverse[kind]??{})){
      const state=s.get(id)
      if(state&&entered){
        queue.push({type:'cell',i,element,key:'back'+i,source:id==='burn'?'携火':'导电',chain:state.chain})
        if(id==='burn')return
      }
    }
    const id=contact[kind],src=grid.sources.get(i)
    if(id && !((kind===5||kind===8)&&(s.get('ice')||s.get('wet'))) && (!s.get(id)||s.get(id).remaining<defs[id].duration-.45))
      queue.push({type:'actor',actor:a,cell:i,input:id,source:types[kind],chain:src?.chain})
  }
  const spent=[]
  function expire(i,k){
    if(k===3)spent.push(i)
    else if(k===5||k===6)grid.set(i,2)
    else if(k===8||k===9)grid.set(i,7)
  }
  function step(dx=0,dz=0){
    frame++
    if(auto&&surfaceRun){
      if(frame===12)cast('frost',-.96,1.01,true)
      if(frame===38)cast('frost',.08,.85,true)
      if(frame===64)cast('frost',1.13,1.18,true)
      if(frame===108)cast('bolt',3.56,1.28)
      if(frame>222)auto=false
    }else if(auto&&waterRun){
      if(frame===48)cast('water',-4.8,-1.35)
      if(frame===144)player.goal=[-4.3,-1.38]
      if(frame===231)player.goal=[-6.45,-2.68]
      if(frame>394)auto=false
    }else if(auto){
      if(frame===20)cast('fire',-3.6,0)
      if(frame===135)player.goal=[-3.5,0]
      if(frame===220)player.goal=[1,0]
      if(frame===350)player.goal=[5.6,0]
      if(frame>480)auto=false
    }
    // Add new timers after the timed-set iteration so they keep their first full tick.
    grid.step(dt,expire)
    for(const i of spent)grid.set(i,4,{duration:scorchLife})
    spent.length=0
    for(const [i,e] of fronts)if(frame>=e.due){
      fronts.delete(i)
      if(e.element==='bolt'?![6,9].includes(grid.kind[i]):grid.kind[i]!==3)continue
      grid.neighbors(i,j=>{
        if(surface[e.element]?.[grid.kind[j]]?.[2]===e.element)
          queue.push({type:'cell',i:j,spread:true,key:e.element+j,source:'扩散',chain:e.chain,element:e.element,hops:(e.hops??0)+1})
      })
    }
    rainAge=rain?rainAge+1:0
    if(rain&&rainAge%15===1)disk(-1,-3,Math.min(2.2,.4+rainAge/180),i=>{
      if([0,1,3,4,10].includes(grid.kind[i]))queue.push({type:'cell',element:'water',i,source:'雨',chain:'R'})
    })
    for(let j=clouds.length-1;j>=0;j--){
      const c=clouds[j]
      c.x+=wind*dt*(c.kind==='mist'?.58:.24)
      if((c.life-=dt)<=0){clouds.splice(j,1);continue}
      if(c.kind==='mist'&&frame%30===0)for(const a of people)if(dist(a,c.x,c.z)<c.r)affect(a,'poison','毒雾',c.chain)
    }
    magic.step(dt)
    tickCopies()
    const shot=magic.values().next().value
    const busy=player.ninja&&shot&&(!shot.started||shot.def.payload.dash)
    for(const a of people){
      if(!a.hp)continue
      const s=a.status
      s.step(dt)
      if(!a.hp){if(a===player){magic.clear();dismiss()}s.clear();a.goal=null;a.clip='fallBack';a.pose=30;continue}
      if(a.push>.1){
        a.x=boundX(a.x+Math.sin(a.direction)*a.push*dt)
        a.z=boundZ(a.z+Math.cos(a.direction)*a.push*dt)
        a.push*=.90
      }
      if(a.goal)[dx,dz]=[a.goal[0]-a.x,a.goal[1]-a.z]
      const length=Math.hypot(dx,dz),moving=a===player&&!busy&&length>.04&&s.allows('move')
      if(moving){
        const f=Math.min(length,dt*3.35*s.multiplier('speed'))/length
        a.x=boundX(a.x+dx*f)
        a.z=boundZ(a.z+dz*f)
        a.yaw=Math.atan2(dx,dz)
      }else if(length<=.04)a.goal=null
      if(!arena&&s.allows('pose')){
        const clip=moving||(a===player&&busy&&shot.started)?'run':frame<a.attack?'cut':'ready'
        if(a.clip!==clip)a.pose=0
        a.pose++;a.clip=clip
      }
      contactStep(a)
    }
    reactions+=queue.step()
  }
  function preset(){
    paint(-3.55,0,1.44,1);paint(-4.4,-.7,1,1)
    paint(1,0,1.46,1);paint(1.3,-1.12,.84,1)
    paint(5.65,0,1.6,2);paint(6.27,.98,1.1,2)
  }
  preset()
  return {deploy,dojo,jutsu,copies,dismiss,grid,people,player,magic,clouds,history,cast,paint,index,step,queue,
    get frame(){return frame},get progress(){return progress},get reactions(){return reactions},
    get auto(){return auto},get wind(){return wind},get rain(){return rain},
    set wind(v){wind=v},set rain(v){rain=v},
    revive(a){
      a.status.clear()
      Object.assign(a,{hp:100,last:'',cell:undefined,pose:0,clip:'ready',goal:null,attack:0})
    },
    get surfaceRun(){return surfaceRun},
    compare(){
      auto=surfaceRun=true
      for(const i of grid.active)grid.set(i,0)
      Object.assign(people[1],{x:4.55,z:.28})
      Object.assign(people[2],{x:-3.76,z:.19})
      paint(-4.36,.54,1.22,10);paint(-3.54,1.19,1.37,10);paint(-4.31,1.94,.74,10)
      paint(-.27,.64,1.63,2);paint(.4,1.58,1.47,2);paint(-.86,2.04,.92,2)
      paint(4.61,.51,1.33,2);paint(4.27,1.36,1.61,2);paint(3.36,.76,.87,2)
    },
    get waterRun(){return waterRun},
    demo(water=false){
      auto=true;waterRun=water
      if(water){
        paint(-5.1,-1.88,1.87,2)
        paint(-6.56,-2.23,1.62,2)
        paint(-4.28,-.36,1.7,2)
        player.yaw=Math.atan2(1.8,-1.35)
      }
    },
    take(){auto=false;player.goal=null},
    apply(a,id){affect(a,id,'面板','M'+ ++serial)}
  }
}

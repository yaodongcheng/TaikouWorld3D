// Only a painted main road crossing a surveyed river makes a ford.
// Keep lake and sea samples navigable even where a route touches shore.
function isFord(terrain,main,k){
  return terrain[3*k+2]===85&&main[k]===1
}

// World positions use travel cells, not screen pixels. The nine-sample
// survey is stable across camera moves, detail streaming and light changes.
function travelRoutes(terrain,roads,roster,main,width=440,height=280){
  const w=width*9,h=height*9, cost=new Uint8Array(w*h)
  const index=(x,y)=>x<0||y<0||x>=width||y>=height?-1:Math.floor(y*9)*w+Math.floor(x*9)
  const point=k=>({x:(k%w+.5)/9,y:(Math.floor(k/w)+.5)/9})
  const elevation=k=>terrain[k*3]*256+terrain[k*3+1]
  const ford=(x,y)=>isFord(terrain,main,index(x,y))
  const wet=k=>terrain[k*3+2]>0&&!isFord(terrain,main,k)
  const afloat=(x,y)=>wet(index(x,y))
  if(main.length!==w*h||terrain.length!==w*h*3||roads.length!==width*height*75)throw Error('通行格与地形尺寸不符')
  for(let y=0,k=0;y<h;y++){
    const row=Math.floor((y+.5)*5/9)*width*5
    for(let x=0;x<w;x++,k++){
      const i=3*(row+Math.floor((x+.5)*5/9))
      const road=roads[i]&1
      if(isFord(terrain,main,k))cost[k]=11
      else if(terrain[3*k+2])cost[k]=terrain[3*k+2]===85&&road?11:roads[i+2]?13:19
      else cost[k]=main[k]?7:road?15:23
    }
  }
  const at=(x,y)=>cost[index(x,y)]||0
  const buildings=roster.filter(s=>!s.chart)
  const radius=s=>s.scale*(s.type<3?.84:s.type===3?.68:s.type===4?.5:.32)
  for(const s of buildings){
    // Reserve the largest envelope so upgrading never swallows the traveller.
    const r=radius(s)
    for(let y=Math.floor(9*(s.y-r));y<=9*(s.y+r);y++)
      for(let x=Math.floor(9*(s.x-r));x<=9*(s.x+r);x++){
        if(Math.max(Math.abs((x+.5)/9-s.x),Math.abs((y+.5)/9-s.y))<=r)cost[y*w+x]=0
      }
  }
  function landing(s){
    if(s.chart)return null
    const [dx,dy]=[[0,1],[-1,0],[0,-1],[1,0]][s.turn]
    const r=radius(s)+.12
    const gx=s.x+dx*r,gy=s.y+dy*r
    let best=Infinity,goal=null
    for(let j=-16;j<=16;j++)for(let i=-16;i<=16;i++){
      const key=index(gx+i/9,gy+j/9)
      if(!cost[key]||terrain[key*3+2])continue
      const p=point(key),d=Math.hypot(p.x-gx,p.y-gy)
      if(d<best){best=d;goal=p}
    }
    return goal
  }
  // Node fixtures run as CommonJS. The single-page build supplies the same named ESM export.
  const planner=typeof module==='undefined'?createGridPlanner:require('@astra/engine/navigation').createGridPlanner
  const search=planner(w,h,cost)
  function extra(k,j){
    const transfer=wet(j)!==wet(k)?32:0
    const climb=wet(j)||wet(k)?0:Math.abs(elevation(j)-elevation(k))*.009
    return climb+transfer
  }
  function plan(from,to,fast=false){
    const first=index(from.x,from.y),last=index(to.x,to.y)
    if(!cost[first]||!cost[last])return null
    if(first===last)return [{...to}]
    const far=Math.max(Math.abs(first%w-last%w),Math.abs(Math.floor(first/w)-Math.floor(last/w)))>260
    const result=search(first,last,{bias:fast?22:far?16:9,budget:110000,extra})
    if(result.status==='budgetExceeded'&&!fast)return plan(from,to,true)
    if(result.status!=='found')return null
    const path=result.path.map(point)
    if(Math.hypot(path[0].x-from.x,path[0].y-from.y)<.001)path.shift()
    path.push({...to})
    return path
  }
  // Share the survey and planner with the traveller. A column has no boats.
  // Astra already checks building corners, we check both banks as well.
  function march(from,to,{budget=110000,bias=9,closed=()=>false}={}){
    const first=index(from.x,from.y),last=index(to.x,to.y)
    const blocked=k=>!cost[k]||wet(k)||closed(point(k))
    if(blocked(first)||blocked(last))return {status:'blocked',visited:0}
    function land(k,j){
      if(blocked(j))return Infinity
      if(k%w!==j%w&&Math.abs(k-j)>1){
        const dx=j%w-k%w
        if(blocked(k+dx)||blocked(j-dx))return Infinity
      }
      return extra(k,j)
    }
    const result=search(first,last,{budget,bias,extra:land})
    if(result.status!=='found')return result
    const path=result.path.map(point)
    if(Math.hypot(path[0].x-from.x,path[0].y-from.y)<1e-9)path.shift()
    const end=path.at(-1)
    if(!end||Math.hypot(end.x-to.x,end.y-to.y)>1e-9)path.push({x:to.x,y:to.y})
    return {...result,path}
  }
  function sight(a,b,clearance=320){
    const low=elevation(index(a.x,a.y)),high=elevation(index(b.x,b.y))
    const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*18)
    for(let i=1;i<n;i++){
      const t=i/n,k=index(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
      if(!cost[k]||elevation(k)>low+(high-low)*t+clearance)return false
    }
    return true
  }
  return {landing,at,plan,afloat,ford,march,sight}
}

function journey(start,afloat=()=>false){
  const turn=typeof module==='undefined'?turnTowards:require('@astra/engine/motion').turnTowards
  let origin=start
  const actor={...start,heading:Math.PI*.09,mounted:false,paused:false,phase:0,
               sailing:afloat(start.x,start.y),waterLeft:0,remaining:0,path:[],next:0,goal:null,arrived:null}
  const landSpeed=()=>actor.mounted?1.65:.72
  const boatSpeed=1.25
  const speed=()=>actor.sailing?boatSpeed:landSpeed()
  const eta=()=>actor.waterLeft/boatSpeed+(actor.remaining-actor.waterLeft)/landSpeed()
  function set(path,goal){
    if(!path)return false
    origin={x:actor.x,y:actor.y}
    // Consecutive raster centres meet the bank halfway. Split there so
    // one frame can spend time in each mode even on a narrow crossing.
    let p=actor,remaining=0,waterLeft=0,wet=afloat(p.x,p.y)
    const legs=[]
    function append(q,sailing){
      const len=Math.hypot(p.x-q.x,p.y-q.y)
      remaining+=len
      if(sailing)waterLeft+=len
      legs.push({x:q.x,y:q.y,sailing})
      p=q
    }
    for(const q of path){
      const next=afloat(q.x,q.y)
      if(next!==wet)append({x:(p.x+q.x)/2,y:(p.y+q.y)/2},wet)
      append(q,next)
      wet=next
    }
    Object.assign(actor,{path:legs,next:0,remaining,waterLeft,goal,paused:false,arrived:null})
    return true
  }
  // Look along the road across several grid cells. These samples affect only
  // the horse's facing, never its waypoints, ford checks or arrival time.
  function alongRoad(x,y,direction){
    let left=.34
    for(let i=actor.next+(direction<0?-1:0);i>=-1&&i<actor.path.length;i+=direction){
      const p=i<0?origin:actor.path[i]
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy)
      if(d>=left)return {x:x+dx*left/d,y:y+dy*left/d}
      x=p.x;y=p.y;left-=d
    }
    return {x,y}
  }
  function advance(seconds,multiplier=1){
    if(!actor.goal||actor.paused||seconds<=0)return
    while(seconds>0&&actor.next<actor.path.length){
      const q=actor.path[actor.next],x=q.x-actor.x,y=q.y-actor.y,len=Math.hypot(x,y)
      actor.sailing=q.sailing
      const step=Math.min(len,seconds*speed())
      if(len>.000001){
        const riding=actor.mounted&&!actor.sailing
        if(riding){
          const mx=actor.x+.5*step*x/len,my=actor.y+.5*step*y/len
          const a=alongRoad(mx,my,-1),b=alongRoad(mx,my,1)
          if(Math.hypot(b.y-a.y,b.x-a.x)>.0001)
            actor.heading=turn(actor.heading,Math.atan2(b.y-a.y,b.x-a.x),step*3.6)
        }else{
          const angle=Math.atan2(y,x)-actor.heading
          actor.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,step*18)
        }
        actor.x+=step*x/len;actor.y+=step*y/len
        // Fast travel compresses time, but keep the gallop readable at 2x/4x.
        actor.phase+=step*(actor.sailing?5:riding?Math.min(6.6,8/multiplier):15)
        actor.remaining=Math.max(0,actor.remaining-step)
        if(actor.sailing)actor.waterLeft=Math.max(0,actor.waterLeft-step)
        seconds-=step/speed()
      }
      if(step>=len||len<.000001){actor.x=q.x;actor.y=q.y;actor.next++}
    }
    if(actor.next===actor.path.length){
      actor.arrived=actor.goal
      actor.paused=true
      actor.goal=null;actor.remaining=0;actor.waterLeft=0;actor.path=[];actor.next=0
    }
  }
  return {actor,set,speed,advance,eta}
}
if(typeof module!=='undefined')module.exports={travelRoutes,journey}

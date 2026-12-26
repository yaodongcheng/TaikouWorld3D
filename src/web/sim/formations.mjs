import {position} from './scenario.mjs'

const mounted=new Set(['oda','ima','matsu','rear','wing'])
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
function heading(u,now){
  if(u.path){
    const a=position(u.path,now-90),b=position(u.path,now+90)
    if(Math.hypot(b.y-a.y,b.x-a.x)>.00001)return Math.atan2(b.y-a.y,b.x-a.x)
  }
  return u.heading??(u.side==='oda'?.48:Math.PI-.48)
}

// Read only the current observer's projection. Formation spacing and offsets
// are miniature dimensions, never passed back into orders, vision or combat.
export function companies(view,{pixels,right,selected,phase=view.now*.123}){
  const plans=[]
  const objects=[...view.units,...view.mail]
  const scale=clamp(pixels*.19,pixels<32?6:12,36)/pixels
  for(const u of objects){
    const courier=!!u.carrier
    if(!courier&&u.fit===0)continue
    const report=!courier&&u.ready==null&&u.source!=='同阵'
    const active=selected===u.id
    const rider=courier||mounted.has(u.id)
    const fighting=!!u.battle||u.source==='同阵'
    const size=scale*(courier?.64:active?1.17:report?.67:.91)
    const side=courier?view.units.find(b=>b.id===u.from)?.side:u.side
    const dir=fighting?Math.atan2(right.y,right.x)+(side==='oda'?0:Math.PI):heading(u,view.now)
    const moving=!!u.path
    const count=courier||pixels<26||report&&pixels<132?0:report?2:
      Math.min((u.fit??5)-1,pixels<55?2:(u.fit??0)>=140?6:(u.fit??0)>=65?4:2)
    const center={x:u.x,y:u.y}
    const plan={u,center,side,dir,size,active,courier,report,rider,moving,fighting,count,actors:[]}
    plans.push(plan)
  }
  // Keep the selected commander's anchor fixed. At a shared gate or front
  // spread the other standards along the camera's horizontal axis.
  plans.sort((a,b)=>Number(b.active)-Number(a.active)||Number(a.report)-Number(b.report)||Number(b.fighting)-Number(a.fighting)||Number(a.courier)-Number(b.courier))
  const placed=[]
  for(const p of plans){
    const {u,center,size,dir,side,rider,report,courier,count,moving,fighting}=p
    const sign=side==='ima'?1:-1
    const front=fighting&&placed.find(q=>q.fighting&&q.side!==side&&
      (q.u.battle&&u.battle?q.u.battle===u.battle:Math.hypot(q.u.x-u.x,q.u.y-u.y)<1))
    if(front){
      const span=(front.size+size)*1.95*sign
      center.x=front.center.x+right.x*span
      center.y=front.center.y+right.y*span
    }
    const base={...center}
    for(const step of [0,1,-1,2,-2,3,-3]){
      const shift=step*size*3.45*sign
      center.x=base.x+right.x*shift
      center.y=base.y+right.y*shift
      if(!placed.some(q=>q.actors.some(a=>Math.hypot(center.x-a.x,center.y-a.y)<1.32*(size+a.scale))))break
    }
    placed.push(p)
    const forward={x:Math.cos(dir),y:Math.sin(dir)}
    function add(at,h,lead,walking){
      const mounted=lead&&rider
      p.actors.push({...at,heading:h,mounted,side,report,company:true,
        commander:lead&&!courier?u.id:null,goal:walking,phase:walking?phase+p.actors.length*1.87:0,
        standard:lead&&!courier,selected:lead&&p.active,fighting,scale:size*(lead?1:.88)})
    }
    add(center,dir,true,moving)
    for(let i=0;i<count;i++){
      const row=1+Math.floor(i/2),lane=i%2?1:-1
      const t=row/Math.ceil(count/2)
      let behind=(rider?1.15:.38)+row*.93,lateral=.68*lane
      let h=dir
      // Follow the reported tail on long stages. Short stages retain a
      // readable two-file column even when the roster is still assembling.
      if(moving&&u.tail){
        const len=Math.hypot(center.x-u.tail.x,center.y-u.tail.y)
        if(len>size*(1.15+Math.ceil(count/2)*.93)){
          const dt=(u.delay||0)*t
          const onRoad=u.path.start<=view.now-dt
          const q=onRoad?position(u.path,view.now-dt):{x:u.x+(u.tail.x-u.x)*t,y:u.y+(u.tail.y-u.y)*t}
          if(onRoad)h=heading(u,view.now-dt)
          add({x:q.x+center.x-u.x-Math.sin(h)*lateral*size,y:q.y+center.y-u.y+Math.cos(h)*lateral*size},h,false,true)
          continue
        }
      }
      if(!moving){
        lateral=(fighting?row-.33:1.08)*lane*1.17
        behind=fighting?-1.15:rider?.42+(row-1)*1.15:.16+(row-1)*1.15
      }
      add({x:center.x-size*(behind*forward.x+lateral*forward.y),
           y:center.y-size*(lateral*forward.x-behind*forward.y)},h,false,moving)
    }
  }
  return plans
}

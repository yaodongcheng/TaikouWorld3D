import {landscape} from './ground.mjs'
// Ground coordinates in metres, +y north. A shop's local +v points out the front.
// Facing is the number of clockwise model quarter-turns from a south-facing facade.
const orientations={S:[1,0],E:[0,1],N:[-1,0],W:[0,-1]}
export const styles={
  dyer:     {height:3.62,slope:.39,apron:1.03,palette:0xa99781,passage:true},
  joiner:   {height:2.91,slope:.48,apron:.94,palette:0xc5ae8d,passage:true},
  inn:      {height:4.28,slope:.42,apron:1.2,palette:0x9c8978,passage:true},
  store:    {height:3.93,slope:.46,apron:.47,palette:0x877d74},
  dwelling: {height:2.86,slope:.49,apron:.72,palette:0x9a8b76},
  hall:     {height:3.55,slope:.44,apron:1.15,palette:0x736e67},
  residence:{height:4.27,slope:.48,apron:1.25,palette:0x746964}
}
export function localBox(lot,u,v,width,depth){
  const {x,y,c,s}=lot
  return {x:x+c*u+s*v,y:y+s*u-c*v,w:s?depth:width,d:s?width:depth}
}
export function inside(b,x,y,r=0){
  return Math.abs(x-b.x)<b.w/2+r&&Math.abs(y-b.y)<b.d/2+r
}
export function parcel([id,type,x,y,facing,bays,depth,yard=0]){
  if(!Object.hasOwn(styles,type)||!Object.hasOwn(orientations,facing)||!id||
      ![x,y,bays,depth].every(Number.isFinite)||!Number.isInteger(bays)||bays<3||depth<3)
    throw Error('宅地参数无效 '+id)
  if(!Number.isFinite(yard)||yard<0||yard>0&&(yard<2.9||!styles[type].passage))
    throw Error('作业院净深不足或宅地无后门 '+id)
  const [c,s]=orientations[facing],style=styles[type],width=bays*1.8
  const lot={id,type,x,y,c,s,width,depth,bays,...style}
  const body=localBox(lot,0,0,width,depth)
  // Front and rear openings share a dirt passage. Two side rooms are solid.
  const gap=style.passage?(type==='inn'?2.72:2.24):0
  const offset=type==='joiner'?-.48:type==='dyer'?.46:0
  const left=offset-gap/2,right=offset+gap/2
  const rooms=gap?[[-width/2,left],[right,width/2]]:[[-width/2,width/2]]
  const walls=rooms.map(([a,b])=>localBox(lot,(a+b)/2,0,b-a,depth))
  if(type==='residence'){
    if(bays<5||depth<5)throw Error('主屋净深不足 '+id)
    walls.length=0
    walls.push(localBox(lot,0,-depth/2,width,.16))
    for(const sign of [-1,1]){
      walls.push(localBox(lot,sign*width/2,0,.18,depth))
      walls.push(localBox(lot,sign*(width/4+.86),depth/2-1.25,width/2-1.72,.17))
      walls.push(localBox(lot,sign*(width/4+.79),depth/2+.12,width/2-1.58,.26))
      walls.push(localBox(lot,sign*1.58,depth/2+.8,.108,1.59))
    }
  }
  const porch=localBox(lot,0,style.apron/2,width+.52,depth+style.apron+1.08)
  const entries=gap?[1,-1].map(side=>localBox(lot,offset,side*(depth/2+.6),gap,.1)):[]
  const fittings=[]
  function add(kind,u,v,w,d,low=false){
    fittings.push({kind,u,v,width:w,depth:d,foot:{...localBox(lot,u,v,w,d),low}})
  }
  const half=width/2,f=depth/2
  if(type==='dyer'){
    // An open earth-floored work bay, beside the raised room. The front
    // counter and the back wall stay solid, but the gap opens into the shop.
    if(depth<5.25)throw Error('染瓮作业面不足 '+id)
    walls.shift()
    walls.push(localBox(lot,-half,0,.18,depth),
      localBox(lot,(left-half)/2,f-.36,half+left,.94),
      localBox(lot,(left-half)/2,-f,half+left,.21))
    for(const end of [-1,1])walls.push(localBox(lot,left,end*f,.19,.21))
    const wide=bays>=4
    for(let i=0;i<4;i++){
      const u=-half+.69+(wide?i%2*1.06:0)
      const v=wide?-1.04+Math.floor(i/2)*1.1:-1.925+i*.988
      add('dye-jar',u,v,.9,.9,true)
    }
    add('rack',width/2-.6,depth/2+.67,.97,.51)
  }else if(type==='joiner'){
    if(depth<4.8)throw Error('木工作业面不足 '+id)
    walls.pop()
    walls.push(localBox(lot,half,0,.18,depth),
      localBox(lot,(half+right)/2,f-.36,half-right,.94),
      localBox(lot,(half+right)/2,-f,half-right,.21))
    for(const end of [-1,1])walls.push(localBox(lot,right,end*f,.19,.21))
    add('planing',half-.53,-.48,.83,2.99,true)
    add('timber',width/2-.9,depth/2+.58,1.53,.64)
  }else if(type==='inn'){
    add('bench',-width/2+.75,depth/2+.63,1.38,.54)
    add('vat',width/2-.55,depth/2+.53,.76,.76)
  }
  if(yard){
    // A return on one side leaves the other side open to the service lane.
    const rear=-f-yard
    add('paling',0,rear,width,.16)
    const lip=bays===3?1.16:1.5
    add('return',-half+.07,-f-lip/2,.16,lip)
    if(type==='dyer'){
      add('airer',-.43,rear+.53,width-1.53,.49)
      add('cistern',-half+.86,-f-.77,1.04,1.04,true)
      add('pail',half-.63,-f-.39,.61,.61,true)
    }else if(type==='joiner'){
      add('sawhorse',half-1.36,-f-.67,2.22,.85,true)
      add('woodpile',-.32,rear+.52,width-1.36,.81)
    }else{
      add('woodpile',-half+1.43,rear+.52,2.34,.81)
      add('pail',half-.7,-f-.53,.61,.61,true)
    }
  }
  const drain=gap?{v:f+style.apron+.39,span:width-.24,throat:.29,planks:gap-.26}:null
  return {...lot,...body,rooms,walls,entries,offset,gap,porch,fittings,yard,drain}
}
const kiyosu=[
  ['southern-inn','inn',-7.3,-21,'E',4,5.4,3.43],
  ['timber-yard','joiner',-8.4,-12.85,'E',3,5.4],
  ['ferryman','dwelling',-7.45,2.8,'E',3,5.3],
  ['rice-store','store',7.7,-22.3,'W',3,5.4],
  ['indigo','dyer',7.8,-14.35,'W',4,5.4,4.32],
  ['wright','joiner',8.4,-5.5,'W',3,5.4,4.05],
  ['east-kitchen','dwelling',7.67,2.4,'W',3,5.4],
  ['west-quarter','hall',-9.45,25,'E',4,5.7],
  ['east-stores','store',9.45,25,'W',4,5.7],
  ['audience','residence',0,32.1,'S',7,6.4]
]
for(const s of [-1,1])for(const [i,y] of [-22,-14,-5.8,2.8,20,27].entries()){
  const shallow=s===1&&(i===1||i===2)
  kiyosu.push(['lane'+s+'-'+i,i%3===0?'store':'dwelling',shallow?17.86:16.4*s,y,s===1?'W':'E',3,shallow?4:5.2])
}
// A separate valley study. A staggered road ends at a residence and branches
// between a workshop row and storage courtyards facing across the street.
const valley=[
  ['potters','joiner',-7.2,-21.5,'E',4,5.4,4.92],
  ['lodging','inn',8.2,-21,'W',4,6.3],
  ['merchant','dyer',-7.8,-12.4,'E',3,5.4,4.3],
  ['warehouse','store',7.4,-11.6,'W',3,5.6],
  ['long-house','hall',-2.5,-2,'S',5,5.4],
  ['lane-store','store',-13.5,-2,'E',3,4.8],
  ['west','dwelling',-13.5,6.4,'E',3,5.4],
  ['east','joiner',12,-1.7,'W',4,5.4],
  ['north-dyer','dyer',10.8,8,'W',3,5.4,3.38],
  ['middle','inn',-1.4,10.4,'N',4,5.4],
  ['annex','store',-12.5,18,'E',4,5.4],
  ['residence','residence',-1,24,'S',6,6.6],
  ['cook-house','dwelling',10,22,'W',4,4.6]
]
export function assemble(rows){
  const lots=rows.map(parcel)
  const ids=new Set()
  for(const a of lots){
    if(ids.has(a.id))throw Error('宅地重复 '+a.id)
    ids.add(a.id)
  }
  for(const a of lots){
    for(const b of lots){
      if(a===b)continue
      if(Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.d+b.d)/2)
        throw Error('建筑相交 '+a.id+' / '+b.id)
      if(a.entries.some(e=>inside(b,e.x,e.y,.44)))throw Error('入口被占 '+a.id)
      if(a.yard){
        const court=localBox(a,0,-(a.depth+a.yard)/2,a.width,a.yard+.2)
        const overlap=p=>Math.abs(court.x-p.x)<(court.w+p.w)/2&&Math.abs(court.y-p.y)<(court.d+p.d)/2
        if(overlap(b)||b.fittings.some(f=>overlap(f.foot))||b.entries.some(overlap))
          throw Error('作业院相交 '+a.id+' / '+b.id)
      }
    }
  }
  return lots
}
export const plans={kiyosu:assemble(kiyosu),valley:assemble(valley)}
export const walk=new URLSearchParams(globalThis.location?.search).get('walk')
export const inValley=walk==='valley'
export const land=landscape(inValley)
export const houses=inValley?plans.valley:plans.kiyosu
export const drains=houses.filter(l=>l.drain).map(l=>{
  const {v,span,throat,planks}=l.drain
  return {cut:localBox(l,0,v,span,throat),bridge:localBox(l,l.offset,v,planks,.68)}
})
export const buildings=houses.flatMap(lot=>lot.walls.concat(lot.fittings.map(f=>f.foot)))
export const well=inValley?{x:4.6,y:10.5}:{x:-4,y:-8}
export const trees=inValley?
  [[-10,-8,8],[3.7,7,8.3],[-7,17,9],[6.7,22,9],[-14.53,-16.36,7],[13,-14,10]]:
  [[-6.85,-7,7.6],[6,6.45,7.4],[-8,19,8.5]]
export const trunks=trees.map(([x,y])=>({x,y,w:.43,d:.43}))
export const mainHall=houses.find(l=>l.type==='residence')
export function floorHeight(x,y){
  const lot=mainHall
  const u=(x-lot.x)*lot.c+(y-lot.y)*lot.s,v=(x-lot.x)*lot.s-(y-lot.y)*lot.c
  const front=v-lot.depth/2
  const level=land.surfaceAt(x,y)
  for(const {cut,bridge} of drains){
    if(inside(bridge,x,y))return level+.064
    if(inside(cut,x,y))return level-.075
  }
  if(Math.abs(u)<=lot.width/2&&v>=-lot.depth/2&&front<=0)return level+.87
  if(Math.abs(u)<1.58&&front>0&&front<=1.6)return level+.145*Math.ceil((1.6-front)/.32)
  return level
}

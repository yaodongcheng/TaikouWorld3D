// Pose samples keep the exporter's 56-bone order. The planar root goes through
// the arena's collision solver exactly once. Preview poses stay in place.
// Save ids, never mutable mesh handles. The legacy field record only had
// weapon. A stored empty slot means unarmed, even when upgrading an old save.
export function fieldEquipment(person,defaults={melee:'katana',ranged:null}){
  const saved=person?.equipment
  const melee=saved?saved.melee:person?.weapon??defaults.melee
  const ranged=saved?saved.ranged:defaults.ranged
  if(melee!=null&&melee!=='katana'||ranged!=null&&ranged!=='bow')
    throw Error('Unsupported field equipment')
  const kit={melee:melee??null,ranged:ranged??null}
  if(saved?.clothes!=null){
    const clothes=saved.clothes
    if(typeof clothes!=='object'||Array.isArray(clothes))throw Error('Invalid clothing')
    for(const [slot,id] of Object.entries(clothes)){
      if(!['head','torso','back','arms','legs','feet'].includes(slot)||
         !(typeof id==='string'&&id.length||id===null&&['head','back'].includes(slot)))
        throw Error('Invalid clothing slot '+slot)
    }
    kit.clothes=Object.freeze({...clothes})
  }
  return kit
}

export const labels={katana:'刀',dual:'双刀',yari:'枪',kama:'锁镰',axe:'斧',odachi:'大太刀',tonfa:'旋棍',
  unarmed:'徒手候选',archery:'远程 · 共用',shoot:'远程 · 专用',common:'共用动作',hit:'受击与状态',
  sword:'刀兵 甲',sword_b:'刀兵 乙',sword_c:'刀兵 丙',spear:'枪兵 甲',spear_b:'枪兵 乙',dual_npc:'双刀兵',bow:'弓兵',ranged:'射手'}
export const stances={3000:'上段',2000:'中段',4000:'下段'}
export const order=[3000,2000,4000]
export const shape={
  katana:[[0,0,.07],[.05,0,1]],dual:[[0,0,.05],[.04,0,.76]],odachi:[[0,0,.08],[.067,0,1.34]],
  yari:[[0,0,.44],[0,0,1.96]],axe:[[-.12,0,.98],[.26,0,1.06]],
  kama:[[0,0,.41],[-.265,0,.36]],tonfa:[[-.34,0,.1],[.17,0,.1]]
}
export function gearFor(group,r){
  if(group.startsWith('sword'))return 'katana'
  if(group.startsWith('spear'))return 'yari'
  if(group==='dual_npc')return 'dual'
  if(['shoot','archery'].includes(group))return r[3]==='弓'?'bow':r[3]==='手炮'?'cannon':'gun'
  if(group==='ranged')return 'gun'
  return group
}
export function unpack(rows,data){
  let cursor=0
  const result=new Map()
  for(const row of rows){
    const [id,n]=row,pose=data.subarray(cursor,cursor+392*n),root=new Float32Array(n*2)
    cursor+=n*392
    const x=pose[0],z=pose[2]
    for(let i=0;i<n;i++){
      root[i*2]=pose[392*i]-x;root[i*2+1]=pose[392*i+2]-z
      pose[392*i]=pose[392*i+2]=0
    }
    const count=row[10]??0
    if(count!==(row[2]===3673?33:0))throw Error('武器骨架与动作不匹配')
    const weapon=count?data.subarray(cursor,cursor+7*count*n):null
    cursor+=7*count*n
    result.set(id,{id,n,root,row,data:pose,weapon})
  }
  if(data.length!==cursor||result.size!==rows.length)throw Error('动作索引与数据不一致')
  return result
}
export function makeKit(catalog,key,pack,stance,id,passive){
  const special=pack.get(id),table=catalog.matrix[special.row[2]]
  if(!table||!shape[key])throw Error('该组只供试播')
  const paired=['dual','kama','tonfa'].includes(key)
  return {key,pack,stance,special,passive,table,paired,edge:shape[key],
    shaft:key==='axe'?[[0,0,-.29],[0,0,1.1]]:null,
    other:key==='kama'?[[0,0,-.045],[0,0,.045]]:shape[key]}
}
export function readyMotion(k,name){
  const id=({ready:k.stance,guard:2061,parry:2064,brace:2066,broken:2063,
    sprint:1020,run:k.stance+20,back:k.stance+24,left:k.stance+26,right:k.stance+28,
    roll:1090,stepBack:1091,stepLeft:1092,stepRight:1093})[name]
  return k.pack.get(id)
}
// Source samples, inclusive blade sweep followed by the earliest recovery
// link. Measured with the equipped sockets, including both ends of the chain.
// Long throws keep their return travel. One contact budget per whole move.
const windows={
  3664:{
    2100:[12,31,34],2110:[14,29,32],2120:[10,32,36],2130:[12,26,48],
    2300:[22,36,42],2310:[12,33,39],2320:[27,46,62],
    3100:[23,38,44],3110:[25,40,46],3120:[17,54,71],
    3300:[20,48,56],3310:[12,33,39],3320:[27,46,62],
    4100:[10,22,24],4110:[8,19,21],4120:[13,24,26],4130:[14,25,28],4140:[12,25,36],
    4300:[19,34,38],4310:[14,28,33],4320:[19,33,54],5003:[32,48,55]
  },
  3667:{
    2100:[10,26,29],2110:[10,25,28],2120:[11,31,34],2130:[15,36,51],
    2300:[19,35,41],2310:[24,39,45],2320:[29,50,68],
    3100:[17,36,41],3110:[22,43,49],3120:[27,45,62],
    3300:[28,44,52],3310:[24,44,52],3320:[38,57,79],
    4100:[9,21,23],4110:[8,19,21],4120:[9,31,33],4130:[8,20,22],4140:[8,29,39],
    4300:[10,53,58],4310:[10,37,42],4320:[12,27,44],5010:[8,91,106]
  },
  3670:{
    2100:[16,30,33],2110:[13,29,32],2120:[9,24,28],2130:[26,42,58],
    2300:[21,35,40],2310:[20,34,39],2320:[19,36,52],
    3100:[26,43,49],3110:[25,40,46],3120:[20,45,64],
    3300:[31,53,61],3310:[21,38,44],3320:[19,52,67],
    4100:[14,37,40],4110:[9,22,25],4120:[10,34,37],4130:[21,58,61],4140:[16,29,32],4150:[9,26,42],
    4300:[20,34,39],4310:[12,26,31],4320:[23,39,57],5110:[29,84,102]
  },
  3673:{
    2100:[18,38,42],2110:[12,38,43],2120:[13,39,44],2130:[11,34,55],
    2300:[17,36,41],2310:[21,55,61],2320:[16,72,92],
    3100:[12,38,44],3110:[12,39,44],3120:[15,45,63],
    3300:[30,55,87],3310:[23,83,110],
    4100:[11,42,45],4110:[8,44,47],4120:[12,44,47],4130:[9,40,43],4140:[11,52,64],
    4300:[10,31,36],4310:[12,33,38],4320:[11,66,87],
    5010:[31,96,121],5041:[15,88,103],5211:[8,68,80]
  },
  3676:{
    2100:[25,42,49],2110:[31,49,56],2120:[23,40,62],
    2300:[33,51,60],2310:[25,43,52],2320:[30,49,73],
    3100:[32,52,61],3110:[27,46,70],3300:[37,91,123],
    4100:[14,33,38],4110:[15,34,39],4120:[14,30,35],4130:[21,51,70],
    4300:[28,51,59],4310:[30,53,77],5010:[34,100,132]
  },
  3682:{
    2100:[21,35,41],2110:[17,33,39],2120:[21,41,60],
    2300:[26,44,52],2310:[36,57,80],
    3100:[29,48,56],3110:[34,52,61],3120:[29,47,71],3300:[33,53,79],
    4100:[12,27,31],4110:[18,34,38],4120:[13,30,34],4130:[23,40,57],
    4300:[24,42,49],4310:[19,39,60],5090:[36,73,94]
  },
  3685:{
    2100:[8,26,29],2110:[9,28,31],2120:[9,33,36],2130:[9,37,51],
    2300:[20,34,39],2310:[8,28,33],2320:[10,43,61],
    3100:[12,37,42],3110:[18,34,39],3120:[8,37,65],
    3300:[27,46,54],3310:[24,44,66],
    4100:[8,29,31],4110:[12,29,31],4120:[8,44,46],4130:[8,29,31],4140:[14,47,62],
    4300:[18,33,37],4310:[9,28,32],4320:[12,36,40],4330:[25,42,59],5010:[10,111,128]
  }
}
// Physical windows are also the fallback for asset-free simulation. A build
// compares this order to the actual dojo catalog before packing clips.
export const katanaBranches=Object.fromEntries(order.map(stance=>[stance,[100,300].map(offset=>
  Object.keys(windows[3664]).map(Number).filter(id=>id>=stance+offset&&id<stance+offset+100))]))
export function strikeTiming(motion){
  const end=motion.n-1,row=windows[motion.row[2]]?.[motion.id]
  // Extra laboratory takes are standalone. Never infer windows from audio.
  const [on,off,link]=row??[Math.min(10,end-1),Math.max(0,end-12),end]
  const dodge=Math.max(off+1,link-2)
  // The low tonfa follow-ups punch across the body with a short grip.
  // Allow the authored step to close inside sword reach, without adding travel.
  const close=motion.row[2]===3685&&(motion.id===4320||motion.id===4330)
  return {on,off,end,link,dodge,guardAt:Math.max(dodge,link-1),move:Math.min(end,link+5),
    stopAt:close?.76:1.08,aimOffset:close&&motion.id===4330?-.66:0,rate:1,stride:1,charted:!!row}
}

// The live action owns the branch. A kit may survive many fights and swaps.
export function nextCut(kit,type,index){
  if(type==='study'||type==='iai')return kit.special
  return kit.pack.get(kit.table[kit.stance][Number(type==='heavy')][index])
}

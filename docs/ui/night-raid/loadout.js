// 剑术道馆的交互稿与实战共用装配规则。额外兵器由本机动作包提供。
const names = '豪火球 水龙弹 土流壁 替身术 短刀 打刀 伤药 梅 影分身 螺旋丸 千鸟 凤仙火 风遁 黑炎 十手 解毒药 忍头巾 弦月兜 布围巾 蓑披 夜行衣 赤备胴 缠手 铁笼手 忍足袋 铁胫当 忍印 青晶杖 念珠 居合 冰锥 莲华祈愿 返刃 架返 双刀连斩 双刀'.split(' ')
const spells=[0,1,2,3,8,9,10,11,12,13]
const cost=[17,20,16,14,,,,,24,22,24,22,15,30]
const desc=['投出火球，点燃油面。','唤出水龙冲向目标。','升起土墙，阻挡通路。','受击时以原木替身脱身。','左手持用可单独出刀，双手共持可格挡。','右手持用可使出居合，双手共持可格挡。','恢复生命。','','召出分身扰乱敌人。','向前突进，以旋风击退敌人。','逼近目标，释放雷击。','向前发射多枚火弹。','卷起气流，推动火势。','以黑炎持续灼烧目标。','以铁制短兵架开来袭的兵器。','解除中毒。']
desc[26]='左手持用时点按左手动作切换忍术，再点退出。保留四个术位和上次选择。'
desc[27]='手持青晶杖时，可引导魔法冰锥。'
desc[28]='手持念珠时，可施展莲华祈愿。'
const hands=['左手','右手'], numerals=['Ⅰ','Ⅱ','Ⅲ','Ⅳ']
const pairedSwords=35
desc[pairedSwords]='成套兵器，占用双手。切换右手兵器后恢复原左手装备。'
const pairAvailable=typeof raidBridge==='undefined'||raidBridge.pairAvailable
const fieldGear=typeof raidBridge==='undefined'?[]:raidBridge.fieldWeapons??[]
const fixedGear=new Map(fieldGear.map(w=>[w.id,w]))
const fieldIcons=new Map()
const weapons=fieldGear.length?[5,pairedSwords,...fixedGear.keys(),4,14]:pairAvailable?[4,5,14,pairedSwords]:[4,5,14]
const relics=[26,27,28], items=[6,15]
const zones=['头盔','铠甲','披挂','护腕','足具']
const armor=[[16,17],[20,21],[18,19],[22,23],[24,25]]
const protection=[2,8,1,3,6,15,2,5,2,6], weight=[.3,2.2,.2,1.1,1.6,5.4,.2,1.3,.4,1.7]
const catalog=[...weapons,...relics,...armor.flat(),...items]
const groups=[catalog,weapons,relics,armor.flat(),items]
const categories=['全部','兵器','法器','防具','道具']
const usingPair=()=>selectedHand(1)===pairedSwords
const requiresBoth=()=>usingPair()||fixedGear.has(selectedHand(1))
const gripNotice=()=>name(selectedHand(1))+'占用双手'
const handLocked=h=>h===0&&requiresBoth()
const canGuard=()=>requiresBoth()||grip>=0
const allowed=(h,id)=>!handLocked(h)&&(h===1||id!==5&&id!==pairedSwords&&!fixedGear.has(id))
const skill={4:32,5:29,14:33,[pairedSwords]:34,27:30,28:31}
for(const w of fieldGear){
  names[w.id]=w.name
  names[w.skill]=w.art
  skill[w.id]=w.skill
  desc[w.id]='双手持用，可格挡、切段。战技「'+w.art+'」。'
  fieldIcons.set(w.id,w.icon)
  fieldIcons.set(w.skill,w.artIcon)
}
const name=id=>names[id]??'空位'
const zone=id=>armor.findIndex(pair=>pair.includes(id))
const label=(h,i)=>hands[h]+' '+numerals[i]
const quantity={6:3,15:1}
const kit=[0,1,2,3], quick=[6,15], worn=[16,20,18,22,24]
const rack=[[4,26,27],[5,14,-1]], held=[0,0]
let spellIndex=0, itemIndex=0
// 选择、握法与临时接管的上格彼此独立。-1 表示分持或未激活。
let grip=-1, focusHand=-1
const selectedHand=h=>rack[h][held[h]]??-1
const inHand=h=>!handLocked(h)&&(grip<0||grip===h)?selectedHand(h):-1
const handState=h=>requiresBoth()?(h?'双手占用':'已禁用'):inHand(h)<0?'收起':grip===h?'共持':'持用'
const primary=()=>inHand(grip<0?1:grip)
const focused=()=>focusHand>=0
function toggleGrip(h){
  if(requiresBoth()||!weapons.includes(selectedHand(h)))return false
  focusHand=-1
  grip=grip===h?-1:h
  return true
}
function toggleSeal(h){
  if(inHand(h)!==26)return false
  focusHand=focused()?-1:h
  return true
}
function handChanged(h){
  focusHand=-1
  if(requiresBoth()||grip!==h||!weapons.includes(selectedHand(h)))grip=-1
}
const occupied=row=>row.map((id,i)=>id===-1?-1:i).filter(i=>i>=0)
const next=(arr,idx)=>arr[(arr.indexOf(idx)+1)%arr.length]??-1
function cycle(h) {
  if(handLocked(h))return false
  const order=occupied(rack[h])
  if(order.length===1)order.push(-1)
  held[h]=next(order,held[h])
  handChanged(h)
}
function locate(id){
  if(id<0)return null
  const h=rack.findIndex(row=>row.includes(id))
  return h<0?null:[h,rack[h].indexOf(id)]
}
// 同手换位跟随原手持物。替换当前格才换到新物品，卸下时顺序回绕。
function equip(h,i,id){
  const row=rack[h], old=row[i], src=locate(id), before=selectedHand(h)
  if(!allowed(h,id)||old===id||src&&src[0]!==h)return
  if(src){
    const j=src[1]
    row[j]=old
    if(held[h]===i)held[h]=j
    else if(held[h]===j)held[h]=i
  }
  row[i]=id
  const slots=occupied(row)
  if(!slots.includes(held[h])&&(held[h]!==-1||slots.length>=2||!src&&old<0&&slots.length===1)){
    held[h]=slots.find(n=>n>i)??slots[0]??-1
  }
  if(before!==selectedHand(h))handChanged(h)
}
function power(){
  for(const h of focused()?[focusHand]:[1,0]){
    const item=inHand(h), id=item===26?kit[spellIndex]:skill[item]
    if(id==null||id<0)continue
    const type=({26:'忍术',27:'魔法',28:'祈愿'})[item]||'战技'
    return {type,id,hand:h,via:hands[h]+' · '+name(item)}
  }
  return {type:'空手',id:-1,hand:-1,via:'无可用能力'}
}
function locationOf(id){
  const p=locate(id)
  if(p)return label(...p)+(held[p[0]]===p[1]?' · '+handState(p[0]):'')
  if(worn.includes(id))return '已穿戴'
  if(quick.includes(id))return '快捷 '+numerals[quick.indexOf(id)]
  return ''
}
function swapOrReplace(row,i,id){
  const j=id<0?-1:row.indexOf(id)
  const index=row===quick?itemIndex:spellIndex, current=row[index]
  if(j>=0)row[j]=row[i]
  row[i]=id
  const keep=current>=0?row.indexOf(current):-1
  const at=keep>=0?keep:row[index]>=0?index:occupied(row)[0]??-1
  if(row===quick)itemIndex=at
  else spellIndex=at
}


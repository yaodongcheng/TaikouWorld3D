// One small, versioned record for regular dojo equipment. A build without
// the optional motion library must not overwrite the full build's loadout.
export function loadoutKey(full){
  return 'taikou3d.kenjutsu.loadout.v1'+(full?'':'.basic')
}

const array=(v,n)=>Array.isArray(v)&&v.length===n
const unique=values=>{
  const ids=values.filter(id=>id!==-1)
  return new Set(ids).size===ids.length
}
const selected=(slots,i,empty=false)=>Number.isInteger(i)&&(
  i===-1?slots.filter(id=>id!==-1).length<=(empty?1:0):
    i>=0&&i<slots.length&&slots[i]!==-1)

export function validLoadout(v,rules){
  if(!v||typeof v!=='object')return false
  const {rack,held,grip,worn,kit,quick,spellIndex,itemIndex,swordStance,stances}=v
  const {weapons,relics,rightOnly,fixed,armor,spells,items,keys}=rules
  if(!array(rack,2)||!array(held,2)||!rack.every((row,h)=>
    array(row,3)&&selected(row,held[h],true)&&row.every(id=>id===-1||
      ((weapons.includes(id)||relics.includes(id))&&(h===1||!rightOnly.includes(id)))))
    ||!unique(rack.flat()))return false
  const right=rack[1][held[1]]
  if(![-1,0,1].includes(grip)||grip!==-1&&
    (fixed.includes(right)||!weapons.includes(rack[grip][held[grip]])))return false
  if(!array(worn,armor.length)||!worn.every((id,i)=>id===-1||armor[i].includes(id)))return false
  if(!array(kit,4)||!kit.every(id=>spells.includes(id))||!unique(kit)||!selected(kit,spellIndex))return false
  if(!array(quick,2)||!quick.every(id=>id===-1||items.includes(id))||!unique(quick)||!selected(quick,itemIndex))return false
  if(!stances||typeof stances!=='object'||Array.isArray(stances))return false
  if(!Object.entries(stances).every(([k,n])=>keys.includes(k)&&[2000,3000,4000].includes(n)))return false
  return swordStance===0||(grip===1&&right===5&&swordStance===stances.katana&&!!swordStance)
}

// Keep the last change across retries even when the browser denies storage.
// Compare against this session's last snapshot so a stale tab cannot undo
// a newer save simply by rendering a menu or finishing a match.
const volatile=new Map()
export function openDojoSave(rules,initial,storage=()=>globalThis.localStorage){
  const key=loadoutKey(rules.keys.length>0)
  let raw=volatile.get(key),status=raw?'仅本页有效':'更改后自动保存'
  if(!raw){
    try{raw=storage().getItem(key)}
    catch{status='仅本页有效'}
  }
  let data
  if(raw!=null){
    try{
      const record=JSON.parse(raw)
      if(validLoadout(record.loadout,rules)&&Number.isSafeInteger(record.time)){
        data=record.loadout
        if(!volatile.has(key))status=savedAt(record.time)
      }else status='存档不兼容，已用默认配置'
    }catch{status='存档损坏，已用默认配置'}
  }
  let last=JSON.stringify(data??initial)
  function savedAt(time){
    const d=new Date(time)
    const pad=n=>String(n).padStart(2,'0')
    return '已保存　'+(d.getMonth()+1)+'月'+d.getDate()+'日 '+pad(d.getHours())+':'+pad(d.getMinutes())
  }
  return {
    data,
    get status(){return status},
    update(loadout){
      const snapshot=JSON.stringify(loadout)
      if(snapshot===last)return
      if(!validLoadout(loadout,rules)){status='配置无效，保留上次存档';return}
      const time=Date.now(),record=JSON.stringify({time,loadout})
      try{
        storage().setItem(key,record)
        volatile.delete(key)
        status=savedAt(time)
      }catch{
        volatile.set(key,record)
        status='仅本页有效'
      }
      last=snapshot
    }
  }
}

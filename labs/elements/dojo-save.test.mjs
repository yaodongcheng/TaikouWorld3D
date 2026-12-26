import test from 'node:test'
import assert from 'node:assert/strict'
import {loadoutKey,openDojoSave,validLoadout} from './dojo-save.js'
import {fieldWeapons} from './field-weapons.mjs'

const fixed=[35,...fieldWeapons.map(w=>w.id)]
const rules={
  weapons:[4,5,14,...fixed],relics:[26,27,28],rightOnly:[5,...fixed],fixed,
  armor:[[16,17],[20,21],[18,19],[22,23],[24,25]],
  spells:[0,1,2,3,8,9,10,11,12,13],items:[6,15],
  keys:['katana','dual',...fieldWeapons.map(w=>w.key)]
}
const initial={
  rack:[[4,26,27],[5,14,-1]],held:[1,0],grip:-1,worn:[16,20,18,22,24],
  kit:[0,1,2,3],quick:[6,15],spellIndex:0,itemIndex:0,swordStance:0,stances:{}
}
const changed={
  rack:[[26,4,-1],[37,5,36]],held:[0,1],grip:1,worn:[17,-1,19,23,25],
  kit:[13,9,3,11],quick:[15,6],spellIndex:2,itemIndex:1,swordStance:4000,
  stances:{katana:4000,kama:3000,yari:2000}
}
function memory(){
  const data=new Map()
  return {data,getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)}
}

test('save only changed settings, retain both racks, grip, stances, armor, spell and item selections',()=>{
  const db=memory(),open=()=>openDojoSave(rules,initial,()=>db)
  const first=open(),stale=open()
  first.update(initial)
  assert.equal(db.data.size,0)
  first.update(changed)
  stale.update(initial)
  assert.deepEqual(open().data,changed)
  const next={...changed,held:[0,2],grip:-1,swordStance:0}
  open().update(next)
  assert.deepEqual(open().data,next)
  assert.notEqual(loadoutKey(true),loadoutKey(false))
})
test('allow intentionally empty hands, sheathed lone weapon and unassigned quick items',()=>{
  assert.ok(validLoadout({...initial,rack:[[-1,-1,-1],[-1,5,-1]],held:[-1,-1],
    quick:[-1,-1],itemIndex:-1},rules))
  for(const id of fixed)
    assert.ok(validLoadout({...initial,rack:[[4,26,27],[id,14,-1]]},rules))
})
test('invalid catalog ids, duplicates, grip, stance or slot indices never replace the previous record',()=>{
  const db=memory(),save=openDojoSave(rules,initial,()=>db)
  save.update(changed)
  for(const bad of [
    {rack:[[5,-1,-1],[4,36,37]]},{rack:[[4,26,27],[4,5,37]]},{rack:[[4,26,27],[999,5,37]]},
    {held:[1,2]},{held:[-1,0]},{quick:[6,6]},{itemIndex:2},{kit:[0,1,2,99]},
    {spellIndex:4},{worn:[18,20,16,22,24]},{grip:0},{grip:2},
    {rack:[[4,26,27],[36,14,-1]],grip:1},{stances:{yari:1000}},{stances:{bad:2000}},
    {swordStance:3000},{rack:null}
  ]){
    const value={...initial,...bad}
    assert.equal(validLoadout(value,rules),false,JSON.stringify(bad))
    save.update(value)
  }
  assert.deepEqual(openDojoSave(rules,initial,()=>db).data,changed)
})
test('damaged data stays untouched until an actual change, blocked storage survives retries in memory',()=>{
  const db=memory(),key=loadoutKey(true)
  db.setItem(key,'{')
  const save=openDojoSave(rules,initial,()=>db)
  assert.equal(save.data,undefined)
  save.update(initial)
  assert.equal(db.getItem(key),'{')
  save.update(changed)
  assert.deepEqual(openDojoSave(rules,initial,()=>db).data,changed)
  const denied=()=>{throw Error('blocked')}
  const offline=openDojoSave(rules,initial,denied)
  offline.update(changed)
  assert.match(offline.status,/仅本页/)
  assert.deepEqual(openDojoSave(rules,initial,denied).data,changed)
})

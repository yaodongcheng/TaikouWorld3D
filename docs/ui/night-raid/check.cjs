// 设计样例回归，在独立上下文中检查每种装配。
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {runInNewContext}=require('node:vm')
const assert=require('node:assert/strict')
const source=readFileSync(join(__dirname,'loadout.js'),'utf8')
const cases={
  '成套双刀只装右手，保留被禁用的左手与忍术选择':`
    eq(allowed(0,pairedSwords),false);equip(0,0,pairedSwords);eq(inHand(0),4)
    cycle(0);toggleSeal(0);spellIndex=2
    equip(1,2,pairedSwords);eq(inHand(0),26);eq(focused(),true)
    cycle(1);cycle(1);eq(usingPair(),true);eq(inHand(0),-1);eq(focused(),false)
    eq(power().id,34);eq(canGuard(),true)
    equip(0,1,-1);cycle(0);eq(toggleSeal(0),false);eq(toggleGrip(1),false)
    eq(selectedHand(0),26);eq(handLocked(0),true);eq(handLocked(1),false)
    cycle(1);eq(inHand(0),26);eq(power().id,29);eq(spellIndex,2);eq(canGuard(),false)`,
  '双刀禁用副手握法，卸下后恢复独立短刀':`
    toggleGrip(0);equip(1,0,pairedSwords);eq(grip,-1);eq(primary(),pairedSwords)
    eq(toggleGrip(0),false);eq(inHand(0),-1)
    equip(1,0,-1);eq(inHand(0),4);eq(toggleGrip(0),true)`,
  '三件循环，两手独立':`
    for(const id of [26,27,4]){cycle(0);eq(inHand(0),id);eq(inHand(1),5)}
    for(const id of [14,5]){cycle(1);eq(inHand(1),id);eq(inHand(0),4)}`,
  '中间空位跳过':`
    equip(0,1,-1)
    for(const id of [27,4,27,4]){cycle(0);eq(inHand(0),id)}`,
  '单件、空手及全空':`
    equip(1,1,-1);cycle(1);eq(inHand(1),-1)
    cycle(1);eq(inHand(1),5);equip(1,0,-1);cycle(1);eq(inHand(1),-1)
    equip(1,2,28);eq(inHand(1),28)`,
  '调序不改变手持':`
    equip(0,2,4);eq(inHand(0),4);eq(held[0],2)
    cycle(0);eq(inHand(0),27)
    equip(1,2,5);eq(held[1],2);eq(inHand(1),5)`,
  '单件调序保留空手':`
    equip(1,1,-1);cycle(1);equip(1,2,5);eq(inHand(1),-1)
    cycle(1);eq(inHand(1),5)`,
  '不重复占用、禁止左手打刀':`
    equip(1,2,26);eq(rack[1][2],-1);eq(rack[0][1],26)
    equip(1,0,-1);equip(0,1,5);eq(rack[0][1],26)`,
  '卸下当前格按顺序移交':`
    cycle(0);equip(0,1,-1);eq(inHand(0),27);equip(0,2,-1);eq(inHand(0),4)`,
  '左右手分持，右手有战技时优先':`
    eq(power().id,29);cycle(0);eq(power().id,29)
    cycle(1);eq(power().id,33);cycle(0);eq(power().id,33)`,
  '点按激活与退出，保留术位与打刀':`
    eq(toggleSeal(0),false);cycle(0);eq(toggleSeal(0),true)
    spellIndex=2;eq(power().id,2);eq(inHand(1),5);eq(power().hand,0)
    toggleSeal(0);eq(power().id,29);toggleSeal(0);eq(power().id,2)
    cycle(1);eq(focused(),false);eq(power().id,33)`,
  '右空时回落至左印':`
    cycle(0);equip(1,1,-1);cycle(1);eq(power().id,0)
    toggleSeal(0);toggleSeal(0);eq(power().id,0)`,
  '右手持印，切回兵器后恢复右手战技':`
    equip(0,1,-1);cycle(0);equip(1,0,26);eq(power().id,0)
    cycle(1);eq(power().id,33);eq(toggleSeal(1),false)`,
  '共持收起忍印，无法绕过':`
    cycle(0);toggleSeal(0);eq(toggleGrip(1),true);eq(focused(),false)
    eq(inHand(0),-1);eq(power().id,29);eq(toggleSeal(0),false)
    eq(toggleGrip(0),false);toggleGrip(1);eq(inHand(0),26)`,
  '共持调序与卸下':`
    toggleGrip(0);eq(power().id,32);equip(0,1,4);eq(grip,0)
    equip(0,1,-1);eq(grip,-1);eq(power().id,29)`,
  '共持时切收起侧恢复分持':`
    toggleGrip(1);cycle(0);eq(grip,-1);eq(inHand(0),26);eq(inHand(1),5)`,
  '术位交换与道具清空重装':`
    swapOrReplace(kit,0,3);eq(kit.join(','),'3,1,2,0');eq(spellIndex,3)
    swapOrReplace(quick,0,-1);eq(itemIndex,1)
    swapOrReplace(quick,1,-1);eq(itemIndex,-1)
    swapOrReplace(quick,1,6);eq(itemIndex,1)`
}
for(const [test,code] of Object.entries(cases)){
  runInNewContext(source+'\n'+code,{eq:assert.equal})
  console.log('✓ '+test)
}
const {fieldWeapons}=require('../../../labs/elements/field-weapons.mjs')
runInNewContext(source+`
  eq(weapons.slice(0,7).map(name).join('/'),'打刀/双刀/长枪/锁镰/斧/大太刀/旋棍')
  cycle(0)
  for(const w of fieldGear){
    eq(groups[1].includes(w.id),true)
    eq(allowed(0,w.id),false)
    toggleSeal(0)
    equip(1,2,w.id)
    eq(focused(),true)
    cycle(1);cycle(1)
    eq(primary(),w.id);eq(power().id,w.skill);eq(focused(),false)
    eq(canGuard(),true);eq(inHand(0),-1);eq(toggleGrip(0),false)
    cycle(0);cycle(1)
    eq(inHand(0),26);eq(power().id,29);eq(canGuard(),false)
  }
`,{eq:assert.equal,raidBridge:{pairAvailable:true,fieldWeapons}})
console.log('✓ 七种常规兵器、备用格、双手占用、战技与忍印恢复')

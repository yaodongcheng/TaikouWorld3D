
const heroes=[batch(geos[1]),batch(geos[0])]
const arms=[[batch(weapon(0))],[batch(weapon(2)),batch(weapon(2,56))],[batch(weapon(1))],[batch(weapon(3))]]
const eliteKeys=['katana','dual','yari','axe']
const eliteGear=infantryLoadouts(heroes.map(b=>[[b]]),Object.fromEntries(arms.map((set,i)=>[eliteKeys[i],set])))
function submit(){
 for(const b of batches)b.g.instanceCount=0
 for(const a of [player,enemy]){
  const body={...a.at,yaw:a.yaw,team:a.team}
  for(const b of eliteGear[a.team][eliteKeys[a.w]][0])b.push(body,0,a.team,0,0)
 }
 for(const b of batches)b.body.needsUpdate=b.motion.needsUpdate=true
 duoTex.needsUpdate=true
}

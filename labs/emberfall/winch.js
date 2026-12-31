// Cache one revolution on the same texture as the other skinned poses.
// Local +Z points forward. The two operators face the castle (-Z).
const crank=group(frame,xyz(0,1.24,2.62)),gripRadius=.148,station=2.38
const crankKit=kit(crank)
for(const sign of [-1,1]){
 const x=sign*2.04
 crankKit.bar(xyz(x,0,0),xyz(x,gripRadius,0),.046,iron)
 crankKit.bar(xyz(x,gripRadius,0),xyz(sign*2.68,gripRadius,0),.031,wood)
 for(const r of [2.08,2.34,2.64])
  crankKit.bar(xyz(r*sign,gripRadius,0),xyz(sign*(r+.024),gripRadius,0),.041,brass)
 crankKit.part(rod,brass,xyz(x,0,0),xyz(.107,.11,.107),[0,0,pi/2])
}
crankKit.flush()
const bonePosition=i=>new V().setFromMatrixPosition(bones[i])
const grips=createPosePipeline(D.parents,{limbs:{0:18,1:19}})
let gripError=0
function bakeWinch(row,angle){
 const pose=clips.bow.data.slice(0,392),targets=[]
 const z=.411-gripRadius*Math.sin(angle),y=1.24+gripRadius*Math.cos(angle)
 // Lean from the waist as the handle moves away. The feet stay planted.
 const lean=new T.Quaternion().setFromAxisAngle(xyz(1,0,0),.16-.10*Math.sin(angle))
 evaluatePose(pose,row)
 const pelvis=new T.Quaternion().setFromRotationMatrix(bones[1])
 const spine=8*7+3
 pelvis.invert().multiply(lean).multiply(new T.Quaternion().setFromRotationMatrix(bones[8])).normalize().toArray(pose,spine)
 evaluatePose(pose,row)
 for(let i=0;i<2;i++){
  const s=i?-1:1
  const gripOffset=s>0?xyz(-.017,-.052,.075):xyz(.025,-.06,.081)
  const goal=xyz(s*.15,y,z).sub(gripOffset)
  targets.push({point:goal.toArray(),pole:[s*.53,.66,-.16]})
 }
 grips.step(pose,0,{targets})
 evaluatePose(pose,row)
 for(let i=0;i<2;i++)gripError=Math.max(gripError,bonePosition(18+i).distanceTo(new V().fromArray(targets[i].point)))
}
for(let i=0;i<crankFrames;i++)bakeWinch(crankStart+i,tau*i/crankFrames)
crowdTex.needsUpdate=true
let winchTurns=0,clicks=0
function turnWinch(){
 const before=winchTurns
 winchTurns=phase==='return'?2*smooth(.06,3.02,elapsed):0
 if(Math.floor(winchTurns*4)>Math.floor(before*4)){
  cue('wood',crank.position,.32,.86);clicks++
 }
 crank.rotation.x=tau*winchTurns
}

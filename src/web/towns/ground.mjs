import {createHeightField} from '@astra/engine/terrain'

// Metres in the same east/north frame as the parcels. The river bed and the
// bridge deck are separate elevations. The gate is on the far bank.
const params=new URLSearchParams(globalThis.location?.search)
export const gateShift=params.get('walk')!=='valley'&&params.get('layout')==='lane'?1:0
export const moat=Object.freeze({
  south:7,north:13,level:-.46,bed:-1.68,span:6.4,
  deckHalf:2.84,railX:2.69,postHalf:.092,deckTop:.12,boards:27,
  gate:15+gateShift,gateHalf:2.215,wallBack:16.55+gateShift,wallFront:13+gateShift
})
const ramp=(v,a,b)=>{
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t*t*(3-2*t)
}
export function relief(valley,x,y){
  const hills=ramp(Math.abs(x),valley?17:20,32)
  const far=ramp(Math.abs(y),36,47)
  const outer=Math.max(hills,far)*(valley?11.3:4.3)*(1+.23*Math.sin(x*.67+y*.37)+.11*Math.cos(y*.84-x*.09))
  if(valley){
    // The western strip rises earlier. Level terraces include the rear exits
    // of the joiner and the northern inn as well as the ridge-house platform.
    const west=1-ramp(x,-9.5,-6)
    return outer+.54*ramp(y,-8.5,-5.5)+.68*ramp(y,2.5-west*1.5,5-west*1.5)
      +.92*ramp(y,14.5-west*4,18-west*4)
  }
  const flare=ramp(Math.abs(x),2.8,18)
  const bank=moat.south+.16*flare*Math.cos(x*1.66)
  const returnSlope=ramp(Math.abs(x),2.5,3.5)*.5
  const cut=ramp(y,bank,bank+1.86+.42*flare*Math.sin(x*.92))*(1-ramp(y,12.5,moat.north+returnSlope))
  return outer+moat.bed*cut
}
export function landscape(valley){
  const field=createHeightField({columns:129,rows:193,origin:[-32,-48],spacing:.5,
    height:(x,y)=>relief(valley,x,y)})
  const groundAt=(x,y)=>field.heightAt(x,y)??relief(valley,x,y)
  const surfaceAt=(x,y)=>!valley&&Math.abs(x)<=moat.deckHalf&&Math.abs(y-10)<=moat.span/2?
    moat.deckTop:groundAt(x,y)
  return {...field,groundAt,surfaceAt}
}
export function moatBarriers(){
  const m=moat,blocks=[]
  for(const s of [-1,1]){
    const lip=m.railX-m.postHalf
    // Conservative shoulder along the actual wooden handrail and gate posts.
    blocks.push({x:s*(32+lip)/2,y:10,w:32-lip,d:m.span,low:true})
    blocks.push({x:s*(32+m.gateHalf)/2,y:(m.wallBack+m.wallFront)/2,
      w:32-m.gateHalf,d:m.wallBack-m.wallFront})
  }
  return blocks
}

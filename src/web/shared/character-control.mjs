// Astra gameplay coordinates are east, north, up. Three scenes use X, -Z, Y.
export function placeCharacterCamera(camera,{eye,center},verticalKick=0){
  camera.position.set(eye[0],eye[2]+verticalKick,-eye[1])
  camera.lookAt(center[0],center[2],-center[1])
}

// Keep browsing separate from combat bindings. The host owns focus, repeats,
// and button edges. A held button must not be reinterpreted after a page turn.
const menuKeys=new Map([[0,'Enter'],[1,'Escape'],[12,'ArrowUp'],[13,'ArrowDown'],[14,'ArrowLeft'],[15,'ArrowRight']])
export function menuButton(pad,directionsOnly=false){
  for(const [index,key] of menuKeys){
    if(directionsOnly&&index<12)continue
    if(pad?.buttons[index]?.pressed)return {index,key}
  }
  return {}
}

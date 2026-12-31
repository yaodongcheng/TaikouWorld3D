// Astra gameplay coordinates are east, north, up. Three scenes use X, -Z, Y.
export function placeCharacterCamera(camera,{eye,center},verticalKick=0){
  camera.position.set(eye[0],eye[2]+verticalKick,-eye[1])
  camera.lookAt(center[0],center[2],-center[1])
}

// The follow rig keeps solving collision and receiving input even at full aim.
// One reversible blend drives the boom, sight direction and lens. Both shots
// share the same live yaw, so a turn never passes through an old world position.
export function shoulderCamera(obstruction){
  let phase=0,scope=0,pitch=0
  const smooth=t=>t*t*(3-2*t)
  const approach=(x,target,delta)=>x+Math.max(-delta,Math.min(delta,target-x))
  const mix=(a,b,k)=>a+(b-a)*k
  return {
    reset(){phase=scope=pitch=0},
    look(dy){pitch=Math.max(-.6,Math.min(.65,pitch+dy*.48))},
    get pitch(){return pitch},
    get weight(){return smooth(phase)},
    get scope(){return smooth(scope)},
    step(dt,aim,close){
      phase=approach(phase,+aim,dt/(aim?.25:.32))
      if(aim)scope=approach(scope,+close,dt/.24)
      if(!phase)pitch=scope=0
    },
    compose(view,origin,yaw,reach,fov){
      if(!phase)return fov
      const t=smooth(phase),c=Math.cos(yaw),s=Math.sin(yaw)
      const {eye,center}=view
      const length=Math.hypot(center[0]-eye[0],center[1]-eye[1])
      const tilt=mix(Math.atan2(eye[2]-center[2],length),pitch,t)
      const pivot=center.map((v,i)=>mix(v,origin[i],t))
      const boom=mix(length,reach,t)
      const d=Math.min(boom,obstruction(pivot,[-c,-s],boom))
      view.eye=[pivot[0]-c*d,pivot[1]-s*d,pivot[2]+d*Math.tan(tilt)]
      view.center=pivot
      return mix(fov,49-10*smooth(scope),t)
    }
  }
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

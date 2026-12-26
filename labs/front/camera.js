let locked=true,heading=pi+.37,tilt=.29,offset=.37,boom=4.1
const follow=new V()
function look(x,y){
 if((x||y)&&stage===2)advanceYaw=false
 if(locked)offset=clamp(offset-x,-.92,.92)
 else heading=delta(0,heading-x)
 tilt=clamp(tilt+y,-.1,1.14)
}
function cameraStep(dt,snap=false){
 const damp=k=>snap?1:1-Math.exp(-dt*k)
 const d=enemy.at.clone().sub(player.at),len=d.length()
 if(!enemy.hp)locked=false
 if(stage===2&&advanceYaw){
  const target=angle(routeTarget().sub(player.at))
  heading+=delta(heading,target)*damp(8)
  if(player.at.z< -7)advanceYaw=false
 }
 if(locked){
  heading+=delta(heading,angle(d)+offset*(1+.56*clamp(1-len/4,0,1))*clamp(5.7/len,.2,1))*damp(8.6)
  tilt+=(.245+Math.min(len*.016,.112)-tilt)*damp(3)
 }
 const f=forward(heading)
 const focus=player.at.clone()
 if(locked)focus.addScaledVector(d,Math.min(.36,1.15/Math.max(.1,len)))
 else focus.addScaledVector(forward(heading-pi/2),.45)
 focus.y=locked?.91:1.16
 follow.lerp(focus,damp(18))
 const radius=locked?3.51+Math.min(1.88,len*.36)+Math.max(0,1.4-camera.aspect)*2.5:3.66
 // Sweep a padded camera centre along the boom against the four inner walls.
 let reach=radius*Math.cos(tilt)
 if(stage===2){
  const dz=-f.z
  if(Math.abs(follow.z)>2.9&&follow.z*dz<0){
   const t=(Math.abs(follow.z)-2.88)/Math.abs(dz)
   if(army.gate||Math.abs(follow.x-f.x*t)>3.39||Math.abs(follow.x-f.x*reach)>3.39)reach=Math.min(reach,t)
  }else if(Math.abs(follow.z)<=2.9&&Math.abs(f.x)>.001){
   reach=Math.min(reach,(3.65+follow.x*Math.sign(f.x))/Math.abs(f.x))
  }
 }
 if(!stage)for(const axis of ['x','z']){
  if(Math.abs(f[axis])>.0001)reach=Math.min(reach,(7.98+follow[axis]*Math.sign(f[axis]))/Math.abs(f[axis]))
 }
 reach=Math.max(stage?.08:.35,reach)
 boom=Math.min(reach,boom+(reach-boom)*damp(6))
 camera.position.copy(follow).addScaledVector(f,-boom)
 camera.position.y=Math.max(.46,follow.y+radius*Math.sin(tilt)+Math.max(0,radius*Math.cos(tilt)-boom)*.83)
 camera.fov=clamp(46+Math.max(0,3-boom)*6+(locked?Math.max(0,len-4)*.66:0),46,66)
 camera.updateProjectionMatrix()
 shake*=Math.exp(-dt*18)
 camera.position.x+=Math.sin(performance.now()*.125)*shake
 camera.position.y+=Math.cos(performance.now()*.094)*shake
 camera.lookAt(follow)
 if(locked){
  // With a wall behind the player, centre the angular extent of both figures.
  // Raise the viewpoint if a short boom would force an extreme wide lens.
  const pressure=clamp((radius*Math.cos(tilt)-boom)*.55,0,1)
  const amount=Math.max(pressure,clamp((len-5.5)/6,0,1))
  if(amount>0){
   camera.position.y+=amount*Math.max(0,len*.28-1)
   const centre=follow.clone().sub(camera.position).normalize()
   const ray=(a,h)=>a.at.clone().add(new V(0,h,0)).sub(camera.position).normalize()
   const middle=ray(player,.44).add(ray(enemy,1.36)).normalize()
   camera.lookAt(centre.lerp(middle,amount).normalize().add(camera.position))
  }
 }
 camera.updateMatrixWorld()
}

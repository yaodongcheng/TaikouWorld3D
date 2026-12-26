// The uploaded frame supplies a 144 × 24 palette and a separate 14 × 14
// target glint. Keep the bevels, end caps and central pin at native resolution.
// Only the red/silver seam and the two halves of the gold lens move.
export function createDojoMeters(rgb){
  const slots=new WeakMap()
  function surface(canvas,w,h){
    const ctx=canvas.getContext('2d')
    canvas.width=w;canvas.height=h
    const item={ctx,pixels:ctx.createImageData(w,h)}
    slots.set(canvas,item)
    return item
  }
  function attach(node){
    node.className='duellist'
    node.innerHTML='<canvas class="posture"></canvas><canvas class="lockDot"></canvas>'
    surface(node.firstChild,144,24)
    const {ctx,pixels}=surface(node.lastChild,14,14)
    for(let y=0;y<14;y++)for(let x=0;x<14;x++){
      const i=y*14+x,src=(144*24+i)*3
      pixels.data.set(rgb.subarray(src,src+3),4*i)
      pixels.data[4*i+3]=255*Math.min(1,(6.45-Math.hypot(x-6.5,y-6.5))*.85)
    }
    ctx.putImageData(pixels,0,0)
  }
  // Source coordinates of each scanline's left and right ornamental points.
  const sides=[5,5,5,5,5,5,5,5,5,5,5,5,8,9,10,8,4,0,4,9,13,17,24,33]
  function paint(canvas,hp,pressure,broken=false){
    const player=hp==null,start=player?11:0
    const dst=slots.get(canvas)??surface(canvas,144,24-start)
    const health=Math.round(128*hp),radius=Math.round(59*pressure)
    const heat=broken?1:Math.max(0,(radius-44)/24)
    if(dst.health===health&&dst.radius===radius&&dst.heat===heat)return
    Object.assign(dst,{health,radius,heat})
    const data=dst.pixels.data
    for(let y=start;y<24;y++)for(let x=0;x<144;x++){
      const d=Math.min(x,143-x),i=((y-start)*144+x)*4
      let u=x,glow=0
      if(y>=3&&y<=9&&x>=8&&x<136){
        // Stretch each half independently, preserving the soft seam on the cut.
        const t=x-8
        if(t<health)u=8+Math.floor(t*64/health)
        else u=72+Math.floor((t-health)*64/(128-health))
        if(health===128)u=Math.min(66,u)
      }else if(y>=14&&y<=20&&d>=13&&d<=69){
        const r=70-d
        if(r<radius-1){
          const sample=Math.round(r*30/(radius-2))
          u=x<72?70-sample:73+sample
          glow=heat
        }else if(d>=40){
          // Extend the copper track inside the two fixed metal end caps.
          const sample=39-Math.round((r-radius+1)*13/Math.max(1,32-radius))
          u=x<72?sample:143-sample
        }
      }
      const src=(y*144+u)*3
      data[i]=rgb[src]+glow*100
      data[i+1]=rgb[src+1]*(1-.69*glow)
      data[i+2]=rgb[src+2]*(1-.65*glow)
      const border=y===0?0:y===1||y===2?(d<8?1:.34):y===23?.42:1
      data[i+3]=255*border*Math.min(1,d-sides[y]+1)
    }
    dst.ctx.putImageData(dst.pixels,0,0)
  }
  return {attach,paint}
}

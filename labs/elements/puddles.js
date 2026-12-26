// Visual shallow-water disturbances. The 60 Hz world owns all transitions and contacts.
// Eight samples per 32 cm cell. The dry one-sample border prevents row/edge wrap.
export function makeRipples(W,H,cell){
  const sub=8,nx=W*sub,ny=H*sub,stride=nx+2,scale=sub/cell
  let next=new Float32Array((ny+2)*stride),h=new Float32Array(next.length)
  const slopes=new Uint8Array(nx*ny*2).fill(128)
  const wet=new Uint8Array(W*H),blocks=new Int32Array(W*H)
  let count=0,remaining=0,dirty=false
  function clear(){
    count=remaining=0
    h.fill(0);next.fill(0);wet.fill(0);slopes.fill(128);dirty=true
  }
  function sync(grid){
    // Read the active material once per coarse cell. Never consume the renderer's dirty set.
    count=0
    for(let i=0;i<wet.length;i++){
      const k=grid.kind[i],water=k===2||k===6
      const base=(1+Math.floor(i/W)*sub)*stride+1+(i%W)*sub
      if(water)blocks[count++]=base
      if(!water&&wet[i]){
        for(let row=base;row<base+sub*stride;row+=stride){
          h.fill(0,row,row+sub);next.fill(0,row,row+sub)
          const start=2*(row-1-2*Math.floor(row/stride)-nx)
          slopes.fill(128,start,start+sub*2)
        }
        dirty=true
      }
      wet[i]=+water
    }
  }
  function impulse(x,z,radius,strength){
    const X=x*scale+nx*.5-.5,Y=z*scale+ny*.5-.5
    if(X<-.5||Y<-.5||X>=nx-.5||Y>=ny-.5||
       !wet[Math.floor((Y+.5)/sub)*W+Math.floor((X+.5)/sub)])return false
    const r=Math.max(1.6,radius*scale)
    for(let y=Math.max(0,Math.floor(Y-r));y<=Math.min(ny-1,Y+r);y++){
      for(let u=Math.max(0,Math.floor(X-r));u<=Math.min(nx-1,X+r);u++){
        if(!wet[Math.floor(y/sub)*W+Math.floor(u/sub)])continue
        const d=((u-X)**2+(y-Y)**2)/(r*r)
        if(d<1)h[(1+y)*stride+1+u]+=strength*(1-d)**2*(4*d-1)
      }
    }
    remaining=118
    return true
  }
  function advance(){
    if(!remaining)return
    if(--remaining===0||!count){
      h.fill(0);next.fill(0);slopes.fill(128);remaining=0;dirty=true
      return
    }
    for(let b=0;b<count;b++){
      const base=blocks[b]
      for(let row=base;row<base+sub*stride;row+=stride){
        let texel=2*(row-1-2*Math.floor(row/stride)-nx)
        for(let i=row;i<row+sub;i++){
          const dx=h[i-1]-h[i+1],dz=h[i-stride]-h[i+stride]
          const lap=h[i-1]+h[i+1]+h[i-stride]+h[i+stride]-4*h[i]
          // Courant number 0.55. Fixed dry boundaries and viscous damping.
          next[i]=Math.min(.024,Math.max(-.024,h[i]+.932*(h[i]-next[i])+.3025*lap))
          slopes[texel++]=Math.round(Math.min(255,Math.max(1,128+dx*scale*320)))
          slopes[texel++]=Math.round(Math.min(255,Math.max(1,128+dz*scale*320)))
        }
      }
    }
    const swap=h;h=next;next=swap
    dirty=true
  }
  return {width:nx,height:ny,slopes,clear,sync,impulse,advance,
    consume(){const changed=dirty;dirty=false;return changed}}
}

function canopyTexture(ctx,size){
 for(let i=0;i<380;i++){
  const t=rand()*PI*2,r=rand()**.69*size*.446,x=size/2+r*Math.cos(t),y=size/2+r*Math.sin(t)
  ctx.fillStyle=pick(['#efecb3','#caca8d','#fcfaca','#9fa680','#b1ba80'])
  ctx.beginPath();ctx.ellipse(x,y,range(1,4.2),range(2,7),t,0,PI*2);ctx.fill()
 }
}
const leaves=canvasMap(128,canopyTexture)
mats.leaves=new T.MeshLambertMaterial({map:leaves,alphaTest:.43,side:T.DoubleSide})
mats.blade=mats.leaves.clone()
mats.blade.map=canvasMap(64,(c,s)=>{
 for(let i=0;i<31;i++){
  const x=range(12,53)
  c.fillStyle=pick(['#c9de85','#ded677','#fff3b3','#aab480'])
  c.beginPath();c.moveTo(x,s);c.lineTo(x+range(-15,15),range(1,48));c.lineTo(x+3,s);c.fill()
 }
})
function tree(x,z,h,willow=false,height=0){
 origin(x,z,0,height);shade(0,0,h*.96,h*.96)
 const lean=range(-.9,.9)
 pole([0,0,0],[lean,h*.64,.2],h*.062,dark,'wood')
 if(x>=14&&x<=85&&z>=-86)wall(0,0,h*.07,h*.07)
 for(let j=0;j<10;j++){
  const a=j*2.4,y=h*range(.53,.96),r=h*(1.25-y/h)*.54
  const dx=lean+Math.cos(a)*r,dz=Math.sin(a)*r
  pole([lean*.65,h*.39,.15],[dx,y,dz],h*.021,pine)
  for(let q=0;q<7;q++){
   const w=range(.23,.45)*h
   shape('leaf',dx+range(-.75,.75),y+range(-.6,.6),dz+range(-.8,.8),w,w*.87,1,
      willow?pick([0x9eb744,0x8ca435,0x718a26]):pick([0x657f34,0x495f28,0x819442,0x435a32]),'leaves',range(-1.5,1.5),a+q)
  }
  if(willow)for(let k=0;k<11;k++){
   const len=range(2.1,4.2)
   shape('leaf',dx+range(-1,1),y-len*.41,dz+range(-1,1),range(.35,.72),len,1,pick([0x9eb83b,0x779122]),'leaves',.09,a+k,.08)
  }
 }
 origin()
}

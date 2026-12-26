function weapon(kind,hand=57){
 const data=[],ids=[]
 function segment(x,z,X,Z,r,R,col){
  const start=data.length/24,angle=Math.atan2(X-x,Z-z)
  for(let i=0;i<10;i++){
   let a=2*pi*i/10,c=Math.cos(a),s=Math.sin(a)
   const j=start+i*2,k=start+(i+1)%10*2
   for(const [u,v,w] of [[x,z,r],[X,Z,R]])data.push(u+w*c*Math.cos(angle),w*s,v-w*c*Math.sin(angle),c*Math.cos(angle),s,-c*Math.sin(angle),0,0,hand,0,0,0,1,0,0,0,-2,...col,1,0,0,1)
   ids.push(j,j+1,k,k,j+1,k+1)
  }
 }
 function edge(profile){
  for(let j=1;j<profile.length;j++){
   for(const sign of [-1,1])for(const facet of [-1,1]){
    const i=data.length/24
    for(const [x,z,w] of [profile[j-1],profile[j]]){
     for(const rim of [0,1]){
      const brightness=facet>0?(rim?.98:.73):(rim?.62:.48)
      data.push(x+facet*rim*w,sign*(1-rim)*Math.min(w*.34,.005),z,facet*.34,sign*.94,.04,0,0,hand,0,0,0,1,0,0,0,-2,brightness,brightness*1.03,brightness*1.07,1,0,0,1)
     }
    }
    ids.push(i,i+1,i+2,i+2,i+1,i+3)
   }
  }
 }
 const gold=[.95,.61,.19],wood=[.24,.105,.055]
 if(kind===3){
  segment(0,-.32,0,1.1,.027,.023,wood)
  for(let z of [-.32,.72,.84,1.07])segment(0,z,0,z+.04,.034,.034,gold)
  segment(-.135,.99,.08,.99,.066,.071,[.53,.57,.62])
  segment(-.14,.99,-.115,.99,.081,.077,gold)
  for(let i=0;i<9;i++)segment(0,-.28+i*.058,0,-.248+i*.058,.03,.03,[.38,.15,.08])
  // Convex, flared axe cheek and a separate narrow bevel.
  for(const side of [-1,1])for(let j=0;j<12;j++)for(let band=0;band<2;band++){
   const first=data.length/24
   for(const k of [j,j+1])for(const b of [band,band+1]){
    const t=k/6-1,x=[.015,.197,.23][b]-.052*t*t
    const z=.99+t*[.083,.157,.17][b]
    const l=band?.91:.4+.16*(1-t*t)
    data.push(x,side*[.052,.017,.002][b],z,band?.48:.18,side*.9,t*.24,0,0,hand,0,0,0,1,0,0,0,-2,l,l*1.03,l*1.08,1,0,0,1)
   }
   ids.push(first,first+1,first+2,first+2,first+1,first+3)
  }
 }else if(kind===1){
  segment(0,-.52,0,1.66,.019,.017,wood)
  segment(0,1.53,0,1.69,.022,.023,[.27,.23,.2])
  for(let i of [1.54,1.62,1.675])segment(0,i,0,i+.012,.024,.024,gold)
  edge([[0,1.69,.012],[0,1.73,.026],[0,1.88,.016],[0,1.96,.0001]])
 }else{
  segment(0,-.23,0,.07,.021,.021,[.14,.13,.115]);segment(0,.05,0,.069,.062,.062,gold)
  for(let i=0;i<12;i++)for(const side of [-1,1]){
   const z=i*.022-.22
   segment(-.006*side,z,.006*side,z+.018,.0216,.0216,[.42,.273,.174])
  }
  edge([[0,.068,.021],[.002,.39,.019],[.014,.7,.018],[.035,.94,.015],[.029,1,.0001]])
 }
 if(kind===2)for(let k=0;k<data.length;k+=24)data[k+2]*=.78
 return [new Float32Array(data),new Uint16Array(ids)]
}

const heroes=[batch(geos[1]),batch(geos[0])]
const arms=[[batch(weapon(0))],[batch(weapon(2)),batch(weapon(2,56))],[batch(weapon(1))],[batch(weapon(3))]]
function submit(){
 for(const b of batches)b.g.instanceCount=0
 for(const a of [player,enemy]){
  const body={...a.at,yaw:a.yaw,team:a.team}
  for(const b of [heroes[a.team],...arms[a.w]])b.push(body,0,a.team,0,0)
 }
 for(const b of batches)b.body.needsUpdate=b.motion.needsUpdate=true
 duoTex.needsUpdate=true
}

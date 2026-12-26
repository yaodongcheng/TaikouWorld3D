const walkScene={
 id:'206',start:[40,3,1.506],
 update(now,x,z){
  sun.position.set(x-32,45,z+24);sun.target.position.set(x,0,z)
  water.material.normalMap.offset.set(now*.000012,now*.000007)
 }
}
function openLand(x,z,r){
 if(x>85-r||z>-.25-r||z< -90+r)return false
 if(z< -87+r)return Math.abs(x-60)<3-r
 if(z< -50-r&&z> -58+r&&x>=9.2+r&&x<17)return true
 const i=town.bank.findIndex(p=>p[1]>=-z)
 if(i<1)return false
 const [a,b]=town.bank[i-1],[e,n]=town.bank[i]
 return x>=a+(e-a)*(-z-b)/(n-b)+r+.22
}
const valid=(x,z)=>openLand(x,z,.33)&&!hit(x,z,.33)
const details={1:'旅宿　·　穿过门帘，可到土间歇脚。马厩在西侧。',12:'布店　·　沿土间进屋，两侧摆着布卷。',17:'锻冶铺　·　炉火朝向东巷，沿竹篱往南可回旅宿。',
 21:'河仓　·　沿着米俵旁的路回到井边。',22:'米铺　·　往西是河仓与栈桥。',31:'柳井　·　北往城桥，西至河仓，东巷通往锻冶铺。',32:'五条川　·　从卸货栈桥能看见对岸的寺院。'}
sites.push({name:'柳井',id:31,x:41,z:-51},{name:'栈桥',id:32,x:13,z:-54})
function nearby(){
 const n=-z
 const inside=[1,12].find(id=>{
  const [k,,e,b,a]=town.rows[id-1],dx=x-e,dz=z+b
  return Math.abs(dx*Math.cos(a*rad)+dz*Math.sin(a*rad))<town.kits[k][1]*.9&&
    Math.abs(dz*Math.cos(a*rad)-dx*Math.sin(a*rad))<town.kits[k][2]*.9
 })
 let nearest=inside?sites[inside-1]:null,best=3.25
 if(!nearest)for(const s of sites){
  const d=Math.hypot(s.x-x,s.z-z)
  if(s.access!=='景'&&d<best){best=d;nearest=s}
 }
 const north=n>=84&&Math.abs(x-60)<4
 const loc=north?'城桥':inside?nearest.name:x<20?'五条川':x<34&&n>40?'河仓前':
  x>59&&n<63?'东巷':n>65?'武家院前':n>42?'井柳岔口':n>18?'商街':'南口'
 if($('where').textContent!==loc)$('where').textContent=loc
 $('camera').hidden=!!inside
 $('talk').hidden=!north&&!nearest
 if(north||nearest){
  const label=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
  label('target',north?'城桥':nearest.name)
  label('verb',north?'返回大地图':walkScene.verb?.(nearest)??'查看')
  label('hint',!north&&nearest.access==='内'&&!inside?'穿帘入内':'')
 }
 action=north?leave:nearest?walkScene.interact?.(nearest)??(()=>tip(details[nearest.id]||nearest.name+'　·　'+nearest.desc)):()=>tip('沿街向北到井柳，向西到河仓。')
 return !!inside
}

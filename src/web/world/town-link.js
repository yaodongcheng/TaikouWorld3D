// Development hypotheses, never the original game's verified lookup table.
// A profile is assigned explicitly. Unknown locations stay unresolved.
const townLink = (growth => {
  // Each row follows the EXTERIOR tier order, from small to large. The TOWN
  // archive appears to order the generic scenes in the opposite direction.
  const profiles = {
    plainCastle: ['城','平地',[3,2,1,0],['木栅与门楼','水堀与望楼','白壁与门桥','天守与大手桥']],
    hillCastle: ['城','山地',[11,10,9,8],['山道与木栅','坡道与侧橹','高石垣与庭门','山上主郭与长街']],
    portCastle: ['城','港湾',[7,6,5,4],['岩岸与门道','临海石垣','水际城墙与橹','海上城郭']],
    inlandTown: ['町','内陆',[20,19,18,17],['山边巷口','店铺街角','柳岸商街','开阔市街']],
    portTown: ['町','港湾',[24,23,22,21],['渔村石岸','沿港集市','内湾与帆船','商港与长街']],
    fort: ['海贼砦','港湾',[34,33,32],['栈台与泊船','悬桥与岸寨','船坞与岩岸']],
    village: ['忍者里','山地',[31,30,29],['杉林入口','溪谷与田地','土墙与内巷']]
  }
  const examples = new Map([
    [81,'plainCastle'],[82,'plainCastle'],[78,'plainCastle'],[85,'hillCastle'],
    [206,'inlandTown'],[205,'inlandTown'],[269,'fort'],[247,'village']
  ])
  // Bind special scenes to an explicit event form, not to owner, era or
  // scale alone. Do not silently reuse an earlier form after a story change.
  function candidate(site,form,edition){
    if (!form || !form.tier) return null
    const key=site.style && site.style!=='default' ? site.style : examples.get(site.id)
    if(!Object.hasOwn(profiles,key))return null
    const [family,terrain,views,landmarks]=profiles[key]
    if(family!==form.family)return null
    const view=views[form.tier-1]
    const id=view+39*edition
    return {siteId:site.id, status:'candidate', terrain, view, edition, id,
            landmark:landmarks[form.tier-1], hash:'#town='+id}
  }
  function preview(site,targetSize,edition=0){
    if(!Number.isInteger(edition)||edition<0||edition>3)throw new RangeError('Unknown TOWN edition')
    const plan=growth.preview(site,targetSize)
    return {...plan, inside:candidate(site,plan.current,edition),
            after:candidate(site,plan.target,edition)}
  }
  return {preview}
})(typeof module!=='undefined'?require('./growth.js'):settlementGrowth)
if(typeof module!=='undefined')module.exports=townLink

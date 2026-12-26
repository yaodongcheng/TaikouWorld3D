// Game-specific appearance resolver. The simulation owns size, works and
// scenario events. Nothing here spends resources or advances game time.
const settlementGrowth = (() => {
  const classes = ['城','城','城','町','忍者里','海贼砦']
  const starts = [1,8,15,23]
  const additions = {
    '城':['主院、土垒与门道','二之丸与侧橹','三之丸与外门','外郭与复合防线'],
    '町':['沿街铺面','第二排街屋','横街与货栈','外街与会馆'],
    '海贼砦':['岸寨与栈桥','船棚与第二泊位','岸防与船坞'],
    '忍者里':['林间居所','训练院与侧屋','外围哨所与隐蔽院落']
  }
  function resolve({type, size, exists=true, style='default'}) {
    if (!Number.isInteger(type) || !classes[type]) throw new RangeError('Unknown settlement type')
    const family = classes[type], stages = additions[family]
    const limit = stages.length === 4 ? 30 : 22
    if (typeof exists !== 'boolean') throw new TypeError('Invalid existence flag')
    if (exists && (!Number.isInteger(size) || size < 1 || size > limit)) throw new RangeError('Invalid settlement size')
    const tier = exists ? starts.filter(s => size >= s).length : 0
    const first = tier ? starts[tier-1] : 0
    const last = tier ? (starts[tier] ?? limit+1)-1 : 0
    return {family, style, tier, limit, first, last, size:exists ? size : 0,
      name:['未建','小','中','大','巨'][tier],
      next:tier < stages.length ? starts[tier] : null,
      stages:stages.slice(0,tier), infill:exists ? size-first : 0}
  }
  // A pending project affects only its preview. Keep the existing envelope
  // and add scaffolding until the simulation supplies the completed state.
  function preview(site, targetSize) {
    const current = resolve(site)
    if (targetSize === undefined) return {current, target:null, extra:[]}
    const target = resolve({...site, exists:true, size:targetSize})
    if (target.size <= current.size) throw new RangeError('Expected expansion')
    const extra = target.stages.slice(current.tier)
    if (!extra.length) extra.push('院内添建')
    return {current, target, extra}
  }
  return {resolve, preview}
})()
if (typeof module !== 'undefined') module.exports = settlementGrowth

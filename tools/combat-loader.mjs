// Node only. Mirror the two browser import maps for shared combat sources.
// Offline art tests use the verified Three installation from the elements build.
const root=new URL('../src/combat/',import.meta.url).href
const ai=new URL('../src/ai/',import.meta.url).href
const elements=new URL('../labs/elements/build.mjs',import.meta.url).href
let lab
export function initialize(options){lab=options.lab}
export function resolve(id,ctx,next){
  if((ctx.parentURL?.startsWith(root)||ctx.parentURL?.startsWith(ai))&&(id==='three'||lab&&id.startsWith('@astra/engine/')))
    return next(id,{...ctx,parentURL:lab==='front'?new URL('../labs/front/test.mjs',import.meta.url).href:elements})
  return next(id,ctx)
}

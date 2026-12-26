// Game conversion schema. Shared build tool handles identity, lock narrowing and sampling.
export const actorRig={bones:56,up:'Y',unit:1,
  inverse:'e68d6861aa706f5546d1d1a2c74cdcd66dc5ae030e8d8334771c78f5e2e2d029',
  hash:'46ac3b5f0ecde9d3e25f7b00bb432c03abcb7af80e9c5eec7257a7e156764c40'}
export function dojoGroups(catalog,lock,sha256){
  // P1400 is an ordered socket chain, not a second skinned body.
  const chain={id:'1400',bones:33,hash:sha256(JSON.stringify({unit:1,up:'Y',socket:20,
    parents:Array.from({length:33},(_,i)=>i-1),layout:'baked-scale-xyz-xyzw-v1'}))}
  return Object.entries(catalog.groups).map(([group,rows])=>{
    const resource='animation/dojo/'+group
    const ref=lock.resources.find(r=>r.id===resource)
    if(!ref||ref.sha256!==catalog.hashes[group])throw Error('Wrong conversion '+resource)
    return {source:'dojo',resource,version:ref.version,sha256:ref.sha256,skeleton:actorRig,
      pair:group==='kama'?chain:undefined,
      clips:rows.map(row=>{
        const [id,frames,pack]=row
        return {id,frames,pack,fps:60,loop:['待机','移动'].includes(row[5]),events:row[9],
          label:[group,...row.slice(3,9)].join(' '),segment:pack+'-'+id,
          weapon:row[10]?{id,frames,pack:'1400',fps:60,bones:row[10]}:undefined}
      })}
  })
}
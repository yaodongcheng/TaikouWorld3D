// Build independent variants before the bank is compiled, with no runtime renderer forks.
export function combatEffects(bank){
  const get=(name,...renderers)=>structuredClone(bank[name].tracks.filter(t=>renderers.includes(t.renderer)))
  const skill=tracks=>({version:1,tracks})
  const phoenix=skill(get('fire','flame','spark','halo','trail'))
  for(const t of phoenix.tracks){
    if(t.settings.rate)t.settings.rate=Math.ceil(t.settings.rate*.37)
    if(t.settings.burst)t.settings.burst=Math.ceil(t.settings.burst*.42)
    if(t.renderer==='trail')t.settings.count=2
  }
  const torrent=skill(get('spiral','trail','spark','halo','flipbook','light'))
  for(const t of torrent.tracks){
    if(t.renderer==='trail')Object.assign(t.settings,{color:[.12,.74,1.2,.62],length:29,count:8,radius:.32,size:.1})
    if(t.renderer==='flipbook')Object.assign(t.settings,{color:[1.1,2.2,3.1],rise:1.1})
  }
  const gale=skill(get('spiral','vortex','spark','flipbook','trail'))
  for(const t of gale.tracks){
    if(t.renderer==='vortex'){
      t.settings.color=[.27,.9,.58]
      t.settings.radius=t.phase==='hit'?1.94:.46
      t.settings.count=7
    }
    if(t.renderer==='trail')t.settings.color=[.22,1.1,.76,.46]
  }
  const darkfire=skill(get('katon','flame','mist','spark','flipbook','light'))
  for(const {renderer,settings:s} of darkfire.tracks){
    if(renderer==='flipbook')s.color=s.asset==='smoke'?[.08,.035,.15]:[1.55,.1,3.7]
    if(renderer==='light')s.color=[.43,.03,1]
    if(s.start){s.start=[.52,.12,1,.97];s.end=[.05,.015,.11,0]}
  }
  const rampart=skill(get('puff','flipbook'))
  for(const t of rampart.tracks)t.settings.color=[.86,.61,.43]
  return {phoenix,torrent,gale,darkfire,rampart,decoy:structuredClone(bank.shadow)}
}

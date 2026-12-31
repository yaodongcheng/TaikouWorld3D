// Approved Ops 07 Z11–14. Mount the ranged slot in the existing cross.
// The scene supplies obstruction and draw state. The sight cannot fire or consume arrows.
export function bowSight(gear,field){
  const root=gear.shadowRoot
  const css=document.createElement('style')
  css.textContent='.cross .tile.bow{opacity:1;filter:none}.cross .tile.bow.active{border:2px solid #ffe09e;box-shadow:inset 0 0 0 3px #06090c99,0 0 8px #fbc97180}.cross.aiming .tile:not(.bow){opacity:.52}.bow svg{width:85%;height:85%}'
  root.append(css)
  const sight=document.createElement('div')
  sight.className='bowSight'
  sight.innerHTML='<svg viewBox="-80 -80 160 160"><path fill="none" stroke="#201917" stroke-width="7"/><path fill="none" stroke-width="3.5"/><circle r="6" fill="#fffef2" stroke="#302520" stroke-width="2.5"/><g><circle r="15" stroke="#ffe5a8" stroke-width="3" fill="#682719"/><path d="M-10 10L10 -10" stroke="#fff2d2" stroke-width="3"/></g></svg>'
  const [rim,arcs,dot,stop]=sight.firstChild.children
  let slot,prev
  return (state,blocked)=>{
    if(!state){sight.remove();prev=null;return}
    if(!slot?.isConnected){
      slot=root.querySelector('.cross .tile:nth-child(2)')
      if(!slot)return
      slot.className='tile bow'
      slot.innerHTML='<svg viewBox="0 0 92 90"><path d="M12 10Q18 23 44 33Q46 55 67 69Z" fill="none" stroke="#eac38a" stroke-width="3"/><path d="M10 66L65 12m-15 4 15-4-4 15M9 56l11-8-1 9h10L16 68" fill="#efe2bb" stroke="#fff2cd" stroke-width="2"/></svg><b></b>'
      prev=null
    }
    if(state.aim&&!sight.isConnected)field.append(sight)
    if(!state.aim)sight.remove()
    const key=[state.aim,blocked,state.charge,state.arrows].join('/')
    if(key===prev)return
    prev=key
    slot.lastChild.textContent=state.arrows
    slot.classList.toggle('active',state.aim)
    slot.parentElement.classList.toggle('aiming',state.aim)
    const r=18+(1-state.charge)*30
    for(const path of [rim,arcs])path.setAttribute('d','M-'+r+' -31q-23 31 0 62M'+r+' -31q23 31 0 62')
    arcs.setAttribute('stroke',blocked?'#ffbf73':state.charge===1?'#ffdd8c':'#fff5da')
    stop.style.display=blocked?'':'none'
    dot.style.display=blocked?'none':''
  }
}

// U05 / H04. The scene supplies local world time and the current character's
// objective. Opening a paper slip never issues, accepts or cancels an order.
export function fieldHour(seconds,offset=0){
  const hour=(Math.floor(seconds/3600)+offset)%24
  return '子丑寅卯辰巳午未申酉戌亥'[Math.floor((hour+1)/2)%12]+'时'
}

let dialNumber=0
export function fieldDial(parent){
  const sky='hour-sky-'+(++dialNumber)
  const dial=document.createElement('div')
  dial.className='dial'
  // Approved 122-unit dial, including the ridge and the twelve hour marks.
  dial.innerHTML=`<svg viewBox="0 0 122 122" aria-hidden="true">
    <circle cx="61" cy="61" r="59" fill="#10252c" stroke="#c89c60" stroke-width="2"/>
    <defs><clipPath id="${sky}"><circle cx="61" cy="61" r="51"/></clipPath></defs>
    <g clip-path="url(#${sky})">
      <rect width="122" height="122" fill="var(--sky,#f4deae)"/>
      <path d="M12 76Q61 -22 110 76" stroke="#976032" stroke-dasharray="2 5" stroke-width="1.8" fill="none"/>
      <circle class="orb" cx="32" cy="45" r="12" fill="#c55330"/>
      <path d="M0 89L14 72L24 77L38 62L49 68L67 42L83 60L91 58L120 83V122H0Z" fill="#65766e"/>
      <path d="M49 68L67 42L82 59L70 54L66 59L61 53Z" fill="#f5edcf"/>
      <path d="M0 79L24 68L45 85L55 78L75 83L99 64L122 70V124H0Z" fill="#243f44"/>
      <path d="M7 73Q60 61 115 73V122H7Z" fill="#112b36"/>
    </g>
    <circle cx="61" cy="61" r="52" fill="none" stroke="#f1d6a0" stroke-width="2"/>
    ${Array.from({length:12},(_,i)=>`<path d="M61 3V9" stroke="#eac989" stroke-width="2" transform="rotate(${i*30} 61 61)"/>`).join('')}
  </svg>`
  const name=document.createElement('strong')
  dial.append(name)
  parent.append(dial)
  return label=>{
    if(name.textContent===label)return
    name.textContent=label
    dial.dataset.light='戌亥子丑寅'.includes(label[0])?'night':label==='酉时'?'dusk':'day'
  }
}

// J33 / J35. Share the disclosure state across the trip, not the DOM nodes.
export function taskStrip(parent,state,id){
  function add(tag,host,cls){
    const node=document.createElement(tag)
    node.className=cls
    host.append(node)
    return node
  }
  const panel=add('aside',parent,'quest')
  panel.ariaLabel='当前任务'
  const toggle=add('button',panel,'goal')
  toggle.type='button'
  const ribbon=add('span',toggle,'ribbon')
  const title=add('b',toggle,'')
  const detail=add('div',panel,'detail')
  detail.id=id
  toggle.setAttribute('aria-controls',id)
  function fold(){
    toggle.setAttribute('aria-expanded',String(state.expanded))
    detail.hidden=!state.expanded
  }
  toggle.onclick=event=>{
    state.expanded=!state.expanded
    fold()
    // A pointer click must not capture the next dodge or confirmation key.
    if(event.detail)toggle.blur()
  }
  panel.hidden=true
  return q=>{
    if(!q?.title){panel.hidden=true;return}
    if(!panel.hidden&&title.textContent===q.title&&ribbon.textContent===q.kind&&detail.textContent===q.detail)return
    panel.hidden=false
    ribbon.textContent=q.kind
    title.textContent=q.title
    title.toggleAttribute('data-long',q.title.length>9)
    detail.textContent=q.detail
    fold()
  }
}

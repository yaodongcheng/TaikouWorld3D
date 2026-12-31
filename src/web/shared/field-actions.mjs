// First volume, revision 12. A single available action has one keycap (E02).
// The caller owns focus, eligibility and execution. A device change only replaces the glyph.
export function fieldActions(parent,offer,activate){
  const strip=document.createElement('div')
  strip.className='actions'
  const button=document.createElement('button')
  button.type='button'
  button.ariaLabel=offer.action+' · '+offer.subject
  const label=document.createElement('span')
  label.textContent=offer.action
  const key=document.createElement('kbd')
  key.setAttribute('aria-hidden','true')
  button.append(label,key)
  button.onclick=()=>activate(offer.id)
  const subject=document.createElement('strong')
  subject.textContent=offer.subject
  strip.append(button,subject)
  parent.append(strip)
  let last
  return device=>{
    const next=!device?'key':/054c|dualshock|dualsense|wireless controller|playstation/i.test(device.id)?'ps':'xb'
    if(last===next)return
    last=next
    key.dataset.device=next
    if(next==='key'){
      key.textContent='E'
      button.setAttribute('aria-keyshortcuts','E Enter Space')
      return
    }
    button.removeAttribute('aria-keyshortcuts')
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 48 48')
    const ring='<circle cx="24" cy="24" r="21" fill="#11202b" stroke="#fff4d7" stroke-width="2.4"/>'
    icon.innerHTML=ring+(next==='ps'?'<path d="M15 15L33 33M15 33L33 15" fill="none" stroke="#fff4d7" stroke-width="3"/>':'<text x="24" y="34" text-anchor="middle" fill="#fff4d7" font-family="Arial" font-size="29" font-weight="bold">A</text>')
    key.replaceChildren(icon)
  }
}

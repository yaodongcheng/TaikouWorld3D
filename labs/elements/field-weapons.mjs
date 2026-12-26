// Inventory ids live outside the original icon sheets (0–35). Motion ids
// are local to each weapon group. Keep them independent of inventory order.
export const fieldWeapons=[
  {key:'yari',id:36,name:'长枪',skill:41,special:5110},
  {key:'kama',id:37,name:'锁镰',skill:42,special:5211},
  {key:'axe',id:38,name:'斧',skill:43,special:5010},
  {key:'odachi',id:39,name:'大太刀',skill:44,special:5090},
  {key:'tonfa',id:40,name:'旋棍',skill:45,special:5010}
]

// Local vector emblems for the picker, bag and quick slots. The same
// silhouette with a vermilion sweep marks the corresponding technique.
const steel='<linearGradient id="s" x2="0" y2="1"><stop stop-color="#fff8dd"/><stop offset=".32" stop-color="#83909a"/><stop offset=".58" stop-color="#38414b"/><stop offset=".82" stop-color="#bac3c7"/><stop offset="1" stop-color="#fff5d6"/></linearGradient>'
const wood='<linearGradient id="w" x2="0" y2="1"><stop stop-color="#efb070"/><stop offset=".43" stop-color="#8d4124"/><stop offset="1" stop-color="#341813"/></linearGradient>'
const rod=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="url(#w)"/><path stroke="#edbd68" stroke-width="2" d="M${x+2} ${y}v${h}m${w-5} 0v-${h}"/>`
const baton=rod(22,26,76,9)+rod(46,13,8,15)+'<path stroke="#efc783" d="M42 13h16M30 28h60"/>'
const glyphs={
  yari:rod(5,57,82,6)+'<path d="M81 56h11l25 4-25 5H81Z"/><path stroke="#fff3d4" d="M86 60h28"/><path fill="#a52618" d="M81 55q-4 13-23 18l10-1-11 9q19-6 26-21Z"/>',
  kama:'<path d="M27 52C-7 79 50 104 81 86S113 43 83 33" fill="none" stroke="#d8c6a6" stroke-width="4" stroke-dasharray="3 2"/><circle cx="83" cy="33" r="10"/>'+rod(21,47,68,8)+'<path d="M78 46q17 1 6 18Q69 79 48 77q26-8 28-24Z"/>',
  axe:rod(9,57,79,7)+'<path d="M70 35l23 3-3 16q0 15 16 25-17 17-47 10 13-19 14-28Z"/><path d="M62 85q21 4 40-10" stroke="#f8e5ad" stroke-width="2" fill="none"/><path fill="#d6a253" d="M69 53h23v14H69Z"/>',
  odachi:rod(5,62,34,7)+'<path d="M37 61Q82 60 115 43l-5 9Q75 68 37 68Z"/><path stroke="#ffeab0" d="M40 67q42-3 69-16"/><ellipse fill="#b78236" cx="38" cy="65" rx="3" ry="10"/><path stroke="#191719" stroke-width="4" stroke-dasharray="3 2" d="M10 65h24"/>',
  tonfa:'<g transform="translate(-3 17)">'+baton+'</g><g transform="translate(122 107) rotate(180)">'+baton+'</g>'
}
export function emblem(key,skill=false){
  const sweep=skill?'<path fill="#b82f1e" stroke="#f4b752" d="M17 94Q-7 5 100 22 9 23 28 96L19 84Z"/>':''
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs>${steel}${wood}</defs>${sweep}<g transform="rotate(-40 60 60)" fill="url(#s)" stroke="#221b14" stroke-width="1.4" stroke-linejoin="round">${glyphs[key]}</g></svg>`
  return 'data:image/svg+xml,'+encodeURIComponent(svg)
}

// The review runs on the same terrain, camera, journey and settlement roster as world.html.
function installVisitReview({desk,travel,reset,releaseKeys}){
  const menu=$('commands'), estate=$('estate'), entry=$('enter')
  const review=document.createElement('div')
  review.id='visitRows'
  review.className='visitOnly'
  estate.before(review)
  const order={receipt:'',balance:18}
  const town=desk.roster[205]
  const reached=()=>desk.selected?.id===206&&travel.arrived===206
  const rows=(...choices)=>{
    estate.open=false
    review.replaceChildren()
    for(const [key,icon,text,action,issue] of choices){
      const row=document.createElement('button')
      row.type='button'
      row.id=key
      row.style.setProperty('--symbol','var(--sho-'+icon+')')
      row.textContent=text
      row.classList.toggle('issue',!!issue)
      row.onclick=action
      review.append(row)
    }
  }
  function stepInside(door){
    if(!reached())return
    releaseKeys()
    travel.stopClock()
    const params=new URLSearchParams()
    if(!order.receipt)params.set('order','cloth')
    if(door)params.set('door',door)
    desk.enter('./visit-street.html?'+params)
  }
  function trade(){
    menu.classList.add('dealing')
    $('summaryText').textContent=order.receipt||'城里要白布十二匹，拨了一百二十文。弥七手头有八匹，另四匹已许给修堤人。'
    const back=['tradeBack','leave','返回町内菜单',()=>desk.show(town)]
    const pay=(how,cost)=>{
      order.balance-=cost
      order.receipt=how+'。白布十二匹已备齐，公款用去一百二十文，私财余'+order.balance+'文。'
      trade()
    }
    if(order.receipt)rows(back)
    else rows(
      ['tradeOrder','sub','出示手令，取现货',()=>pay('凭令取布，工匠须另寻货源',0)],
      ['tradeCarry','bag','河仓调货，自付十二文',()=>pay('河仓送来了四匹布',12)],
      ['tradeWait','inn','等明早的驮队',()=>pay('次日晨，鸣海的货到了',0)],back)
  }
  function select(site){
    const local=reached()
    menu.classList.remove('dealing')
    menu.classList.toggle('arrived',travel.arrived===site.id)
    menu.classList.toggle('inTown',local)
    review.replaceChildren()
    if(!local)return
    $('summaryText').textContent='清洲町在尾张国。井边是布店和米铺，南口有旅宿。过北桥，沿坡道可往清洲城。'
    entry.textContent='在町内走走'
    rows(['clothDoor','sub','前往布店',()=>stepInside('cloth'),!order.receipt],
         ['innDoor','sub','前往旅宿',()=>stepInside('inn')],
         ['tradeMenu','trade','交易',trade])
  }
  entry.onclick=()=>stepInside('')
  desk.onSelection=select
  desk.onArrival=site=>reset(9,site)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu.classList.contains('dealing')&&$('interior').hidden){
      e.stopImmediatePropagation()
      desk.show(town)
    }
  },true)
  // The default review begins on the road. Only an actual arrival opens the town commands.
  if(!location.hash)travel.go(null,town)
}

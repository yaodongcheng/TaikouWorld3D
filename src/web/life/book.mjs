// Normalised 1920×1080 sheet coordinates of the first volume. The book only returns an intent.
import {cast,sunriseDate} from './sunrise.mjs'

// A02 uses the controlled character, including legacy field checkpoints
// that predate the town label. Never substitute the chapter's default lead.
export function bookmarkFields(save){
  let world
  try{world=JSON.parse(save.world)}catch{return ['','','']}
  const town=save.town,post=town?.trip?.post
  const actor=post?.id===world.control?post:town?.people?.[world.control]
  const unit=world.units?.[world.people?.[world.control]?.unit]
  const place=save.label?.split('　')[0]||save.location||
    (town?.trip?.order?(unit?.path?'随军行进':unit?.skirmish?'本队接战':'本队驻地'):'')
  const date=Number.isFinite(world.now)?'一五六〇年'+sunriseDate(world.now)+'日':''
  return [actor?.name??'',place,date]
}
export function firstVolume(book,bookmark,chapter,begin){
  const root=book.querySelector('#leaves'),initial=bookmark?'A02':'A01'
  let page=initial,from='C01',selected=0,rows=[],filters=[]
  const roster=Object.values(cast).filter(row=>!['使者','町人','正室','城代'].includes(row[2]))
  function region(type,x,y,w,h,cls=''){
    const e=document.createElement(type)
    e.className=cls
    Object.assign(e.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'})
    root.append(e)
    return e
  }
  function plate(key,x,y,w,h){
    const e=region('div',x,y,w,h,'art')
    e.style.backgroundImage='var(--'+key+')'
    e.style.backgroundPosition=(-x/19.2)+'cqw '+(-y/19.2)+'cqw'
    return e
  }
  function hit(label,x,y,w,h,fn){
    const b=region('button',x,y,w,h)
    b.ariaLabel=label;b.onclick=fn;b.tabIndex=-1
    return b
  }
  function refresh(){
    for(const x of root.querySelectorAll('.row'))x.remove()
    const [q,,r]=filters.map(e=>e.value)
    rows=roster.filter(([,name,rank])=>name.includes(q.trim())&&(r==='不限'||rank===r))
    selected=Math.max(0,Math.min(rows.length-1,selected))
    rows.forEach(([id,name,rank],i)=>{
      const b=hit(name,241,437+i*60,1420,57,()=>{selected=i;refresh();forward()})
      for(const v of [name,'织田家',rank,'清洲城']){
        const span=document.createElement('span');span.textContent=v;b.append(span)
      }
      const portrait=chapter.portraits?.[id]
      if(portrait?.names.includes(name)){
        b.dataset.character=portrait.id
        const face=document.createElement('i')
        face.setAttribute('aria-hidden','true')
        face.style.backgroundImage='url("'+portrait.url+'")'
        b.firstElementChild.prepend(face)
      }
      b.className='row'+(selected===i?' current':'')
      b.onpointerenter=()=>{selected=i;root.querySelectorAll('.row').forEach((row,j)=>row.classList.toggle('current',i===j))}
    })
  }
  function list(){
    plate('C02',0,0,1920,437);plate('C02',0,437,230,433);plate('C02',1680,437,240,433);plate('C02',0,870,1920,210)
    region('div',230,437,1450,433,'art paper')
    const name=region('input',238,265,330,69);name.placeholder='输入姓名';name.ariaLabel='姓名'
    filters=[name]
    for(const [x,label,values] of [[590,'势力',['织田家','不限']],[898,'身份',['不限',...new Set(roster.map(x=>x[2]))]],[1196,'所在地',['清洲城','不限']]]){
      const e=region('select',x,265,275,69)
      e.ariaLabel=label
      for(const v of values)e.add(new Option(v,v))
      filters.push(e)
    }
    for(const e of filters)e.oninput=()=>{selected=0;refresh()}
    hit('重置',1495,258,196,85,()=>{selected=0;render('C02')})
    refresh()
  }
  let decision,buttons
  function chapterLeaf(){
    const intro=page==='B02'
    if(intro)plate(page,675,0,1245,1080)
    const leaf=region('div',0,0,678,1080,'leaf')
    const heading=document.createElement('h1')
    heading.textContent=chapter.title
    leaf.append(heading)
    function control(name,x,y,w,h,run,cls='folioButton'){
      const el=hit(name,x,y,w,h,run)
      el.className=cls;el.textContent=name
      return el
    }
    if(!intro){
      for(const [i,[year,name,key]] of [[chapter.year,chapter.chapter,'B01'],['1582 年','转变之章','B03']].entries()){
        const b=control(year+'　'+name,66,231+i*110,552,86,
          ()=>page===key?forward():render(key),'chapterRow')
        b.setAttribute('aria-current',String(page===key))
        b.replaceChildren()
        for(const text of [year,name]){
          const label=document.createElement('span');label.textContent=text;b.append(label)
        }
      }
      control('返回',211,945,257,77,back)
      return
    }
    const era=document.createElement('h2'),text=document.createElement('p')
    era.textContent=chapter.year+'　'+chapter.chapter
    text.textContent=chapter.intro
    leaf.append(era,text)
    buttons=[control('返回',80,945,250,77,back),control('决定',369,945,250,77,forward)]
    function select(b){
      decision=b
      for(const el of buttons)el.classList.toggle('current',el===b)
    }
    for(const b of buttons){
      b.onpointerenter=()=>select(b)
      b.onfocus=()=>select(b)
    }
    select(buttons[1])
  }
  function forward(){
    if(page==='C05')return begin(null,cast.retainer[0])
    if(page==='A02')return begin(bookmark)
    if(page==='C01'||page==='C02'){
      if(page==='C02'&&rows[selected]?.[0]!==cast.retainer[0])return
      from=page;return render('C05')
    }
    const next={A01:'B01',A03:'B01',B01:'B02',B02:'C01'}[page]
    if(next)render(next)
  }
  function back(){
    render(({B01:initial,B03:initial,B02:'B01',C01:'B02',C02:'C01',C05:from})[page]||initial)
  }
  function render(next){
    page=next;book.dataset.page=page;root.replaceChildren()
    if(page==='A01'){
      hit('剧本选择',30,402,396,146,forward);hit('开卷',740,80,835,940,forward)
    }else if(page.startsWith('A')){
      hit('继续',25,334,412,105,()=>begin(bookmark))
      hit('剧本选择',25,520,412,103,()=>render('B01'))
      if(page==='A02'||page==='A03'){
        // The trial pivots about the top edge. The closed pose tucks
        // the same printed fields under the diagonal edge of the cover.
        const open=page==='A02'
        const sign=region('div',open?1481:1512,open?195:280,278,771,'art bookmark')
        for(const text of bookmarkFields(bookmark)){
          const ink=document.createElement('span')
          ink.textContent=text
          sign.append(ink)
        }
      }
    }else if(page.startsWith('B')){
      chapterLeaf()
    }else{
      if(page==='C01'){
        plate(page,0,0,1920,709);plate(page,0,709,1920,371)
        hit('木下藤吉郎',45,686,360,266,forward)
        hit('全部人物',25,970,345,108,()=>{selected=0;render('C02')})
      }else if(page==='C02')list()
      else {
        plate('C05',0,0,890,1080);plate('C05',890,0,1030,1080)
      }
      hit('返回',1230,910,276,167,back)
      const ok=hit(page==='C05'?'开始游戏':'确认选择',1520,949,333,97,forward)
      if(page==='C05'){
        ok.className='start';ok.textContent='开始游戏'
        Object.assign(ok.style,{left:'79.3%',top:'87.1%',width:'16.68%',height:'6.8%'})
      }
    }
  }
  render(initial)
  return key=>{
    if(key==='back')back()
    if(key==='ok')return page==='B02'?decision.click():forward()
    if(key==='list'&&page==='C01')render('C02')
    if(key==='up'||key==='down'){
      if(page==='B02')buttons[decision===buttons[0]?1:0].focus()
      else if(page==='C02'){selected+=key==='up'?-1:1;refresh()}
      else if(['B01','B03'].includes(page))render(page==='B01'?'B03':'B01')
      else if(['A02','A03'].includes(page))render(page==='A02'?'A03':'A02')
    }
  }
}

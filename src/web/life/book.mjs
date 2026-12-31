// Normalised 1920×1080 sheet coordinates of the first volume. The book only returns an intent.
import {cast} from './sunrise.mjs'
export function firstVolume(book,bookmark,begin){
  const root=book.querySelector('#leaves'),initial=bookmark?'A02':'A01'
  let page=initial,from='C01',selected=0,rows=[],filters=[]
  const roster=Object.values(cast).filter(row=>!['使者','町人'].includes(row[2]))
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
      if(page==='A02'){
        const sign=region('div',1460,372,162,363,'art paper')
        sign.style.cssText+=';writing-mode:vertical-rl;transform:rotate(5deg);font:1.7cqw KaiTi;text-align:center;padding:1cqw'
        sign.textContent=bookmark.label
      }
    }else if(page==='B01'||page==='B03'){
      hit('日轮之章',28,200,545,128,()=>page==='B01'?forward():render('B01'))
      hit('转变之章',28,330,545,125,()=>render('B03'))
      hit('返回',140,914,340,155,back)
    }else if(page==='B02'){
      plate(page,666,0,1254,1080);plate(page,0,0,666,1080)
      hit('返回',32,915,268,155,back);hit('决定',305,915,285,155,forward)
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
    if(key==='ok')forward()
    if(key==='list'&&page==='C01')render('C02')
    if(key==='up'||key==='down'){
      if(page==='C02'){selected+=key==='up'?-1:1;refresh()}
      else if(['B01','B03'].includes(page))render(page==='B01'?'B03':'B01')
      else if(['A02','A03'].includes(page))render(page==='A02'?'A03':'A02')
    }
  }
}

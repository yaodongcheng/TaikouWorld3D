// All controls edit a complete, versioned asset. The live simulation only sees
// a replacement once all renderer adapters have accepted the new definition.
{
  const drafts=structuredClone(spellBank)
  if(ranks[3])dojoSkills.forEach((name,i)=>{
    $('spellPick').add(new Option($('ninjaBar').querySelectorAll('button')[i].lastChild.textContent,name))
  })
  const key=()=>$('spellPick').value
  const selectedAsset=()=>drafts[key()]
  let phase='flight',trackName=''
  const names={arc:'分叉电弧',vortex:'旋涡流线',flipbook:'序列帧',light:'点光源',crystal:'晶体',flame:'火焰',spark:'微粒',halo:'辉光',mist:'雾',mesh:'Quarks · 网格',trail:'Quarks · 拖尾'}
  const showJSON=()=>$('assetSource').value=JSON.stringify(selectedAsset(),null,2)
  const historyBySkill=Object.fromEntries(Object.keys(drafts).map(k=>[k,{past:[],future:[]}]))
  const history=()=>historyBySkill[key()]
  let previewKey='',curvePage=false,heldWorld=null,comparing=false
  const selectedBook=()=>selectedAsset().tracks.find(t=>t.name===trackName)
  function historyButtons(){
    $('undoVFX').disabled=!history().past.length
    $('redoVFX').disabled=!history().future.length
  }
  function apply(asset,record=true){
    try{
      spells.set(key(),asset)
      if(record&&JSON.stringify(selectedAsset())!==JSON.stringify(asset)){
        const {past,future}=history()
        past.push(selectedAsset())
        if(past.length>40)past.shift()
        future.length=0
      }
      drafts[key()]=asset
      historyButtons()
      $('workError').value=''
      showJSON()
      if(paused&&heldWorld===w)seek(false)
      return true
    }catch(error){
      $('workError').value='未应用 · '+error.message
      return false
    }
  }
  function update(name,change){
    const draft=structuredClone(selectedAsset())
    change(draft.tracks.find(t=>t.name===name))
    if(!apply(draft))renderTracks()
  }
  const showGraph=createLifeGraph((field,curve)=>update(trackName,t=>{
    t.settings.curves??={}
    t.settings.curves[field]=structuredClone(curve)
  }))
  $('curveField').onchange=()=>showGraph(selectedBook().settings)
  $('curveTrack').onchange=()=>{trackName=$('curveTrack').value;renderTracks()}
  $('blendMode').onchange=()=>update(trackName,t=>t.settings.blend=$('blendMode').value)
  $('resetCurve').onclick=()=>{
    const field=$('curveField').value
    const original=spellBank[key()].tracks.find(t=>t.name===trackName&&t.renderer==='flipbook')
    update(trackName,t=>{
      t.settings.curves??={}
      if(original?.settings.curves?.[field])
        t.settings.curves[field]=structuredClone(original.settings.curves[field])
      else delete t.settings.curves[field]
    })
    showGraph(selectedBook().settings)
  }
  function travel(from,to){
    const h=history()
    if(!h[from].length)return
    const before=selectedAsset()
    if(apply(h[from].at(-1),false)){
      h[from].pop();h[to].push(before);renderTracks()
    }
  }
  $('undoVFX').onclick=()=>travel('past','future')
  $('redoVFX').onclick=()=>travel('future','past')
  $('curveOpen').onclick=()=>{curvePage=true;renderTracks()}
  $('trackOpen').onclick=()=>{curvePage=false;renderTracks()}
  function slider(label,value,min,max,step,change){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
    input.type='range';input.min=min;input.max=max;input.step=step;input.value=value
    input.oninput=()=>{out.value=input.value;change(+input.value)}
    out.value=String(value)
    row.append(label,input,out);$('sliders').append(row)
  }
  for(const entry of atlasData)$('sheetPick').add(new Option(entry.id,entry.id))
  function previewAtlas(track){
    const asset=atlasData.find(item=>item.id===track.settings.asset)
    const picker=$('sheetPick'),scrub=$('sheetScrub')
    picker.value=asset.id
    picker.onchange=()=>{
      update(track.name,t=>t.settings.asset=picker.value)
      renderTracks()
    }
    scrub.max=asset.frames-1;scrub.value=Math.floor(asset.frames/3)
    scrub.oninput=()=>{
      const i=Number(scrub.value),canvas=$('sheetFrame'),ctx=canvas.getContext('2d')
      const {image,width,height,columns,rows,padding,frames,fps}=asset
      const w=width/columns,h=height/rows,cw=w-2*padding,ch=h-2*padding
      const scale=canvas.width/Math.max(cw,ch)
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(image,(i%columns)*w+padding,Math.floor(i/columns)*h+padding,cw,ch,
        (canvas.width-cw*scale)/2,(canvas.height-ch*scale)/2,cw*scale,ch*scale)
      $('sheetInfo').textContent='原帧 '+(i+1)+' / '+frames+'　'+fps+' fps'
    }
    scrub.oninput()
  }
  function renderTracks(){
    const books=selectedAsset().tracks.filter(t=>t.renderer==='flipbook')
    $('curveOpen').disabled=!books.length
    if(!books.length)curvePage=false
    $('workshop').classList.toggle('curving',curvePage)
    $('trackOpen').classList.toggle('on',!curvePage)
    $('curveOpen').classList.toggle('on',curvePage)
    if(curvePage){
      const track=books.find(t=>t.name===trackName)??books[0]
      trackName=track.name;phase=track.phase
      $('curveTrack').replaceChildren(...books.map(t=>new Option(t.name+(t.enabled===false?' · 关闭':''),t.name)))
      $('curveTrack').value=trackName
      $('blendMode').value=track.settings.blend??'over'
      showGraph(track.settings)
      historyButtons()
    }
    for(const b of $('phases').children)b.classList.toggle('on',b.dataset.phase===phase)
    const tracks=selectedAsset().tracks.filter(t=>t.phase===phase)
    const active=tracks.find(t=>t.name===trackName)??tracks[0]
    $('tracks').replaceChildren();$('sliders').replaceChildren()
    $('trackTitle').textContent=active?active.name+'　·　'+names[active.renderer]:'此阶段没有轨道'
    const book=active?.renderer==='flipbook',isField=['arc','vortex'].includes(active?.renderer)
    $('sheetBox').hidden=!book
    if(book)previewAtlas(active)
    if(!active)return
    for(const t of tracks){
      const row=document.createElement('div'),check=document.createElement('input')
      const button=document.createElement('button'),tag=document.createElement('span')
      check.type='checkbox';check.checked=t.enabled!==false;check.setAttribute('aria-label','启用'+t.name)
      check.onchange=()=>update(t.name,item=>item.enabled=check.checked)
      tag.textContent=names[t.renderer]
      button.append(tag,t.name);button.classList.toggle('on',active===t)
      button.onclick=()=>{trackName=t.name;renderTracks()}
      row.append(check,button);$('tracks').append(row)
    }
    const name=active.name,s=active.settings
    slider('延迟 / 秒',active.at??0,0,3,.01,value=>update(name,t=>t.at=value))
    if(active.duration!==undefined)slider('时长 / 秒',active.duration,.02,4,.01,value=>update(name,t=>t.duration=value))
    for(const [field,label,min,max,step] of [
      ['detail','湍流细节',0,1,.01],['playback','播放倍率',.1,4,.05],['opacity','不透明度',0,1,.01],
      ['rise','上升 / 米',-3,3,.01],['turn','旋转 rad',-4,4,.01],
      ['rate','每秒发射',0,240,1],['burst','爆发数',0,128,1],
      ['count','数量',1,isField?16:active.renderer==='trail'?8:64,1],['intensity','光强',0,30,.1],
      active.renderer==='crystal'?['length','长度',.05,2,.01]:['length','带长 / 帧',3,40,1],
      ['radius','半径',isField?.05:0,isField?2:.5,.005],active.renderer==='crystal'?['size','半径',.01,.5,.001]:['size','尺寸',.001,.6,.001],
      book?['life','时长上限',.05,5,.01]:['life','寿命 / 秒',active.renderer==='mesh'?.04:.02,active.renderer==='mesh'?2:3,.01],
      ['speed','速度',0,14,.1],['spread','扩散',0,20,.1]]){
      if(typeof s[field]==='number'&&!(field==='rate'&&phase==='hit'&&active.duration===undefined))
        slider(label,s[field],min,max,step,value=>update(name,t=>t.settings[field]=value))
    }
    if(book||isField)for(let i=0;i<3;i++)
      slider(['红色增益','绿色增益','蓝色增益'][i],s.color[i],0,isField?6:10,.01,value=>update(name,t=>t.settings.color[i]=value))
    if(Array.isArray(s.size))for(let i=0;i<2;i++)
      slider(i?'结束尺寸':'起始尺寸',s.size[i],0,book?6:3,.001,value=>update(name,t=>t.settings.size[i]=value))
  }
  for(const b of $('phases').children)b.onclick=()=>{phase=b.dataset.phase;renderTracks()}
  $('openVFX').onclick=()=>{
    if(!$('inspector').hidden)$('panel').click()
    $('workshop').hidden=!$('workshop').hidden
    if(!w.player.ninja&&dojoSkills.includes(key())){$('spellPick').value='fire';$('spellPick').onchange()}
    if(w.player.ninja&&key()!==dojoSkills[dojoIndex]){
      $('spellPick').value=dojoSkills[dojoIndex]
      $('spellPick').onchange()
    }
    $('workSpeed').value=$(w.player.ninja?'dojoSpeed':'speed').value
    if(!$('workshop').hidden)renderTracks()
  }
  $('closeVFX').onclick=()=>$('workshop').hidden=true
  $('workSpeed').onchange=()=>$(dojoSkills.includes(key())?'dojoSpeed':'speed').value=$('workSpeed').value
  $('dojoSpeed').onchange=()=>$('workSpeed').value=$('dojoSpeed').value
  $('backend').onchange=pool
  $('spellPick').onchange=()=>{
    heldWorld=null;comparison(false);trackName=''
    phase=dojoSkills.includes(key())?'charge':'flight'
    $('workSpeed').value=$(dojoSkills.includes(key())?'dojoSpeed':'speed').value
    showJSON();renderTracks();historyButtons();$('workError').value=''
    if(!w.player.ninja&&!dojoSkills.includes(key()))choose(tools.findIndex(t=>t[1]===key()))
  }
  function comparison(original){
    comparing=original
    $('compareVFX').textContent=original?'返回当前编辑':'对照默认效果'
    $('compareVFX').classList.toggle('on',original)
  }
  function startPreview(){
    previewKey=key()
    const close=detailView
    if(follow)$('focus').click()
    if(dojoSkills.includes(key())){
      startDojo(dojoSkills.indexOf(key()),true)
      $('workshop').hidden=false
      preview=true;detailView=close
      $('viewVFX').textContent=close?'俯看':'近看'
      focus()
      return
    }
    reset()
    preview=true;detailView=close
    $('viewVFX').textContent=close?'俯看':'近看'
    focus()
    choose(tools.findIndex(t=>t[1]===key()))
    for(const i of w.grid.active)w.grid.set(i,0)
    w.paint(-.3,.68,1.44,2)
    w.cast(key(),-.3,.68,$('multi').checked)
  }
  $('playVFX').onclick=()=>{
    heldWorld=null;comparison(false)
    angle=0;zoom=1
    startPreview()
  }
  function seek(original){
    comparison(original)
    const frame=+$('seekTime').value
    if(original)spells.set(key(),spellBank[key()])
    try{
      startPreview()
      paused=true
      for(let i=0;i<frame;i++)advance()
      heldWorld=w
    }finally{
      if(original)spells.set(key(),selectedAsset())
    }
  }
  $('seekTime').oninput=()=>$('seekLabel').textContent=(+$('seekTime').value*dt).toFixed(2)+' s'
  $('seekTime').onchange=()=>seek(false)
  $('holdVFX').onclick=()=>seek(false)
  $('compareVFX').onclick=()=>seek(!comparing)
  $('viewVFX').onclick=()=>{
    if(!preview||follow||previewKey!==key())seek(false)
    detailView=!detailView
    $('viewVFX').textContent=detailView?'俯看':'近看'
    focus()
  }
  $('restoreAsset').onclick=()=>{apply(structuredClone(spellBank[key()]));renderTracks()}
  $('toggleSource').onclick=()=>{
    $('sourceBox').hidden=!$('sourceBox').hidden
    if(!$('sourceBox').hidden){showJSON();$('sourceBox').scrollIntoView({block:'nearest'})}
  }
  $('discard').onclick=()=>{showJSON();$('workError').value=''}
  $('applyAsset').onclick=()=>{
    try{
      if(apply(JSON.parse($('assetSource').value)))renderTracks()
    }catch(error){$('workError').value='JSON 无法解析 · '+error.message}
  }
  $('saveAsset').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(selectedAsset(),null,2)],{type:'application/json'}))
    a.download=key()+'.vfx.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}

"""Headless, offline checks for the same local world page in both scopes."""
import base64,sys
from pathlib import Path
import tempfile,subprocess,shutil,time,json,websocket,urllib.request,os
field='--field' in sys.argv or os.environ.get('OWARI_FIELD')=='1'
company='--company' in sys.argv
orders='--orders' in sys.argv
wardrobe='--wardrobe' in sys.argv
career='--career' in sys.argv
play=field or company or orders or os.environ.get('OWARI_PLAY')=='1'
if (field or company) and not os.environ.get('OWARI_SHOTS'):
 os.environ['OWARI_SHOTS']=tempfile.mkdtemp(prefix='owari-shots-')
 print('Local screenshots',os.environ['OWARI_SHOTS'],flush=True)
src=Path(__file__).resolve().parents[1]/'dist'/('career.html' if career else '太阁世界.html' if play else 'world.html')
chrome=os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chromium') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
if not __debug__: raise RuntimeError('Run this test without -O')
with tempfile.TemporaryDirectory(prefix='tk-offline-',ignore_cleanup_errors=True) as td:
 home=Path(td); out=home/'index.html'
 if not career and not wardrobe:shutil.copyfile(src,out)
 prof=home/'chrome'
 proc=subprocess.Popen([chrome,'--headless','--no-first-run','--no-default-browser-check','--disable-background-networking','--window-size=1000,650','--remote-debugging-port=0','--user-data-dir='+str(prof),'about:blank'],creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 sock=None
 try:
  for _ in range(120):
   if (prof/'DevToolsActivePort').exists():break
   time.sleep(.1)
  port=(prof/'DevToolsActivePort').read_text().splitlines()[0]
  tab=next(t for t in json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list',timeout=4)) if t['type']=='page' and t['url']=='about:blank')
  sock=websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=48,suppress_origin=True)
  reqs=[];ids=iter(range(1,20000));errors=[]
  def c(m,**kw):
   i=next(ids);sock.send(json.dumps(dict(id=i,method=m,params=kw)))
   while True:
    msg=json.loads(sock.recv())
    if msg.get('method')=='Runtime.exceptionThrown':
     err=msg['params']['exceptionDetails'];errors.append((err.get('lineNumber'),err.get('exception',{}).get('description','')[:200]));print(errors[-1],flush=True)
    if msg.get('method')=='Network.requestWillBeSent':reqs.append(msg['params']['request']['url'])
    if msg.get('id')==i:
     assert 'error' not in msg,str(msg)[:200]
     return msg['result']
  def ev(expression):
   r=c('Runtime.evaluate',expression=expression,returnByValue=True,awaitPromise=True)
   assert not r.get('exceptionDetails'),str(r)[:400]
   return r['result'].get('value')
  def size(w,h):
   c('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
  c('Runtime.enable');c('Network.enable')
  c('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
  size(1360,768)
  def open_map(query):
   c('Page.navigate',url=out.as_uri()+query)
   for _ in range(180):
    state=ev("[location.search,document.getElementById('map')?.dataset.ready,document.getElementById('notice')?.innerText]")
    if state[:2]==[query,'true']:break
    if errors or '失败' in str(state):raise Exception((state,errors))
    time.sleep(.15)
   else:raise Exception(state)
   ev("window.q=s=>document.querySelector(s);window.act=a=>q('[data-do='+a+']').click();true")
  def shot(label):
   if os.environ.get('OWARI_SHOTS'):
    folder=Path(os.environ['OWARI_SHOTS'])
    folder.mkdir(exist_ok=True)
    (folder/(label+'.png')).write_bytes(base64.b64decode(c('Page.captureScreenshot')['data']))
  if wardrobe:
   sys.path.insert(0,str(src.parents[1]/'tools'))
   from lab_browser import wait_for_dom
   page=src.parents[1]/'docs/.local/historical-cast/wardrobe.html'
   c('Page.navigate',url=page.as_uri())
   wait_for_dom(ev,"!!document.querySelector('output')?.dataset.ready",90)
   def choose(node,key):
    ev(f"(()=>{{const n=document.querySelector('#{node}');n.value='{key}';n.dispatchEvent(new Event('change'))}})()")
   def caption():
    return ev("document.querySelector('output').value")
   wearers=ev("Array.from(document.querySelector('#who').options,x=>x.value)")
   assert len(wearers)==7
   pieces=0
   for person in wearers:
    choose('who',person)
    base=caption()
    for slot in ev("Array.from(document.querySelectorAll('#slots select')).filter(x=>x.value).map(x=>x.id)"):
     click=f"document.querySelector('#{slot}').nextElementSibling.click()"
     ev(click)
     assert caption()!=base
     ev(click)
     assert caption()==base
     pieces+=1
    for donor in wearers:
     choose('set',donor)
     assert ev("document.querySelector('output').dataset.ready")==person
    ev("document.querySelector('#reset').click()")
    assert caption()==base
   assert pieces==38 and not errors,(pieces,errors)
   assert all(url.startswith(('blob:','data:',page.as_uri())) for url in reqs)
   print('Seven identities, 38 individual garments and 49 suit choices passed')
   sys.exit(0)
  if career:
   sys.path.insert(0,str(src.parents[1]/'tools'))
   from lab_browser import wait_for_dom
   # The local career preview reads its sibling atlas and street assets.

   c('Emulation.setFocusEmulationEnabled',enabled=True)
   c('Page.navigate',url=src.as_uri())
   wait_for_dom(ev,"!!document.getElementById('j-chapter')",45)
   ev("""document.getElementById('j-chapter').focus()
   window.mock={index:0,id:'test',mapping:'standard',connected:true,axes:[0,0,0,0],
     buttons:Array.from({length:18},()=>({pressed:false,value:0}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[mock]});true""")
   frame="new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))"
   ev(frame)
   for button,label in [(13,'j-cards'),(12,'j-chapter')]:
    ev('mock.buttons[%s].pressed=true'%button)
    wait_for_dom(ev,"document.activeElement.id==='%s'"%label)
    ev('mock.buttons[%s].pressed=false'%button)
    ev(frame)
   shot('career-title')
   c('Page.navigate',url=src.with_name('career-street.html').as_uri()+'?instant=1')
   wait_for_dom(ev,"!!document.body?.dataset.ready&&!!document.getElementById('walkHud')?.shadowRoot",45)
   ev(frame)
   hud="""(()=>{const root=document.querySelector('#walkHud').shadowRoot
    const region=(selector,x,y)=>{
      const el=root.querySelector(selector),r=el?.getBoundingClientRect()
      return el?.checkVisibility({opacityProperty:true,visibilityProperty:true})&&r.width>0&&r.height>0&&
        ((r.left+r.width/2>innerWidth/2)===x)&&((r.top+r.height/2>innerHeight/2)===y)
    }
    return root.querySelectorAll('.vitals section em').length===2&&
      region('.vitals',false,false)&&region('.cross',false,true)&&!root.querySelector('.stanceWheel,.stancePrompt,.stancePick')
   })()"""
   wait_for_dom(ev,hud)
   shot('career-walk')
   for label in ['跟随','斜俯视']:
    ev("document.getElementById('camera').click()")
    ev(frame)
    assert ev("document.getElementById('mode').textContent")==label
    assert ev(hud),'町内切视角后 HUD 读数或分区异常'
   assert not errors,errors
   print('Career menu focus, simulated D-pad, street HUD and both camera modes passed')
   sys.exit(0)
  def recall():
   # One ordinary player run, no inspector, imports or injected world state.
   ev("act('early');act('ima');act('召回');act('next')")
   assert ev("q('#ow-log').innerText.includes('签发') && q('#ow-control').innerText.includes('义元')")
   def answer(expected):
    ev("""act('tab军团');{
      const pick=q('[aria-label=部队]');pick.value='wing';pick.onchange()
    }""")
    state=ev("""[q('#ow-time').innerText,q('[aria-label=部队]').value,
                 q('.ow-answer').innerText,q('.ow-answer').getBoundingClientRect().width]""")
    print('义元',state,flush=True)
    assert state[1]=='wing' and state[2].endswith('· '+expected) and state[3]>0,state
    return state
   pending=answer('待回执')
   shot('recall-pending')
   ev("act('save');act('next')")
   received=answer('受令')
   shot('recall-received')
   ev("act('load')")
   assert answer('待回执')==pending
   ev("act('next')")
   assert answer('受令')==received
  if play:
   open_map('?trace=1' if field else '')
   assert ev("q('#owari').classList.contains('reading')")
   shot('title')
   if orders and not (company or field):
    recall()
    assert not errors,errors
    assert not [u[:200] for u in reqs if not u.startswith((out.as_uri(),'data:','blob:'))]
    sys.exit(0)
   if company or field:
    ev("act('oda')")
    time.sleep(.6)
    shot('troops')
    # Hit the body, away from the label. Selecting a company must not move it.
    for kind in ['mousePressed','mouseReleased']:
     c('Input.dispatchMouseEvent',type=kind,x=680,y=343,button='left',clickCount=1)
    assert ev("q('#ow-name').innerText==='织田信长' && !q('#ow-info').innerText.includes('野外')")
    time.sleep(.2)
    assert ev("+q('#owari').dataset.models>3 && +q('#owari').dataset.riders>=1")
    ev("act('follow');act('先行');act('pause')")
    time.sleep(1.3)
    shot('column')
    assert ev("+q('#owari').dataset.marching>1"),ev("q('#ow-info').innerText")
    ev("act('pause')")
    frozen=ev("q('#ow-time').innerText")
    time.sleep(.25)
    assert frozen==ev("q('#ow-time').innerText")
    ev("act('next');act('next')")
    time.sleep(.45)
    shot('front')
    assert not errors,errors
    if company:sys.exit(0)
    ev("act('menu')")
   if field:
    def until(expr,seconds=16):
     for _ in range(seconds*10):
      if ev(expr):return
      if errors:break
      time.sleep(.1)
     raise AssertionError((expr,ev("q('#owari').innerText.slice(-400)"),errors))
    def key(code,on):
     c('Input.dispatchKeyEvent',type='keyDown' if on else 'keyUp',code='Key'+code if len(code)==1 else code,key=code.lower())
    def tap(code):
     key(code,True);key(code,False)
    def mouse(button,on):
     c('Input.dispatchMouseEvent',type='mousePressed' if on else 'mouseReleased',x=650,y=390,button=button,clickCount=1)
    def pad(index):
     ev(f"padButton={index}")
     time.sleep(.25)
     ev("padButton=-1")
     time.sleep(.18)
    ev("document.activeElement.blur()")
    tap('ArrowDown')
    assert ev("document.activeElement.dataset.do==='story'")
    tap('Enter')
    until("q('.partner')?.innerText?.includes('队将')")
    ev("""window.h=s=>q('.equipment').shadowRoot.querySelector(s)
    window.padButton=-1
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[
      {connected:true,id:'idle',index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false}))},
      {connected:true,id:'active',index:1,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:18},(_,i)=>({pressed:i===padButton}))}]});true""")
    assert ev("!!h('.cross') && !h('.stanceWheel,.stancePrompt,.stancePick') && h('.vitals em').innerText==='8 / 8'")
    assert ev("!q('.live-help,.live-life,.live-talk') && !h('.fieldTips')")
    assert ev("!q('#ow-theater .actions') && q('.partner').innerText==='队将'")
    tap('F')
    assert ev("q('.court').hidden")
    time.sleep(.3);shot('camp')
    assert ev("q('.captain').textContent==='织田信长　·　军团长' && q('#ow-theater .dial strong').textContent.endsWith('时')")
    assert ev("h('.vitals section b').getBoundingClientRect().left>q('#ow-theater .dial').getBoundingClientRect().right")
    assert ev("q('.captain').getBoundingClientRect().bottom<=h('.vitals section b').getBoundingClientRect().top")
    def read_slip(expected):
     x,y=ev("(()=>{const b=q('#ow-theater .quest button').getBoundingClientRect();return [b.x+b.width*.6,b.y+b.height*.5]})()")
     for event in ('mousePressed','mouseReleased'):
      c('Input.dispatchMouseEvent',type=event,x=x,y=y,button='left',clickCount=1)
     until("q('#ow-theater .goal').getAttribute('aria-expanded')==='"+expected+"'")
     assert ev("q('.court').hidden && q('#ow-theater .detail').hidden==="+('false' if expected=='true' else 'true'))
    read_slip('true')
    shot('camp-detail')
    read_slip('false')

    assert ev("q('#ow-theater canvas').dataset.cast==='a01_1936,a10_0802'")
    tap('Tab')
    until("!!h('.sky .belt')")
    assert ev("q('.partner').getBoundingClientRect().top>8")
    shot('sky')
    ev("window.oldY=q('.partner').getBoundingClientRect().y;true")
    c('Input.dispatchMouseEvent',type='mousePressed',x=680,y=295,button='left',clickCount=1)
    c('Input.dispatchMouseEvent',type='mouseReleased',x=680,y=295,button='left',clickCount=1)
    until("q('.partner').getBoundingClientRect().y>oldY+20")
    pad(3);until("!!h('.cross')")
    key('E',True)
    time.sleep(.42)
    tap('ArrowUp')
    assert ev("!h('.stanceWheel,.stancePrompt,.stancePick') && !q('#ow-theater .actions')")
    tap('ArrowLeft');key('E',False)
    pad(5)
    assert ev("!h('.stanceWheel,.stancePrompt,.stancePick') && q('.court').hidden")
    tap('Escape');until("!q('.court').hidden")
    tap('ArrowDown');assert ev("document.activeElement.innerText==='斜俯视'")
    tap('ArrowDown');tap('Enter')
    assert ev("q('.speaker').innerText==='操作'")
    tap('Escape')
    assert ev("document.activeElement.innerText==='查看操作'")
    pad(1);until("q('.court').hidden")
    def orbit(dx):
     ev("""(()=>{const el=q('#ow-theater canvas')
     el.dispatchEvent(new WheelEvent('wheel',{deltaY:%d}))
     })()""" % (-100 if dx>0 else 100))
     c('Input.dispatchMouseEvent',type='mousePressed',x=660,y=398,button='left',clickCount=1)
     dy=-60 if dx>0 else 60
     c('Input.dispatchMouseEvent',type='mouseMoved',x=660+dx,y=398+dy,buttons=1)
     c('Input.dispatchMouseEvent',type='mouseReleased',x=660+dx,y=398+dy,button='left',clickCount=1)
     time.sleep(.45)
    orbit(620);shot('oda');orbit(-620)
    key('W',True)
    until("!!q('#ow-theater .actions button')")
    key('W',False)
    assert ev("q('#ow-theater .actions kbd').innerText==='E' && q('#ow-theater .actions strong').innerText==='队将'")
    assert ev("q('#ow-theater .actions span').innerText==='交谈' && !q('.partner').innerText.includes('交谈')")
    assert ev("(()=>{const r=q('#ow-theater .actions').getBoundingClientRect();return r.left>innerWidth/2&&r.top>innerHeight/2&&r.bottom<=innerHeight})()")
    time.sleep(.35)
    assert ev("getComputedStyle(q('#ow-theater .actions button')).color==='rgb(255, 244, 215)'")
    shot('interact')
    tap('F');until("!q('.court').hidden")
    assert ev("q('.utterance .speaker').innerText.includes('队将')")
    tap('Escape');until("q('.court').hidden")
    pad(0);until("!q('.court').hidden")
    assert ev("q('.utterance .speaker').innerText.includes('队将')")
    pad(1);until("q('.court').hidden")
    tap('E')
    until("!q('.court').hidden")
    shot('brief')
    tap('Enter')
    until("q('#owari').classList.contains('marching')")
    time.sleep(2);shot('march')
    until("q('.goal').innerText.includes('东丘') && !q('#ow-theater').hidden",35)
    assert ev("!h('.stanceWheel,.stancePrompt,.stancePick')")
    tap('Q')
    until("!!q('.duellist:not([hidden]) .lockDot:not([hidden])')")
    ev("window.firstLock=q('.duellist:not([hidden]) .lockDot:not([hidden])');true")
    tap('X')
    until("firstLock.hidden && !!q('.duellist:not([hidden]) .lockDot:not([hidden])')")
    tap('Q')
    until("!q('.duellist:not([hidden]) .lockDot:not([hidden])')")
    tap('Q')
    key('W',True)
    time.sleep(.85)
    mouse('right',True)
    time.sleep(.25)
    key('W',False)
    shot('swords')
    until("parseInt(h('.vitals section:last-child em').innerText)<99",10)
    assert ev("!q('#ow-theater .ow-live > canvas') && !q('#ow-theater .poise')"),'亲战不应重复绘制玩家架势条'
    mouse('right',False);mouse('left',True)
    time.sleep(1)
    shot('melee')
    until("!q('.court').hidden",65)
    mouse('left',False)
    assert ev("!q('.words').innerText.includes('命中 0') && !q('.words').innerText.includes('格挡 0')")
    print(ev("q('.court').innerText"),flush=True)
    shot('result')
    assert ev("""owariTrace().some(({kind,data})=>kind==='exchange'&&data.hz===60&&
      data.attacker!=null&&data.target!=null&&data.instance>0&&data.damage>0)""")
    assert ev("owariAudio()?.played>0 && owariAudio().active===0")
    assert ev("""owariTrace().some(e=>e.kind==='blade') && owariTrace().some(
      e=>e.kind==='impact'&&e.data.stop>0&&e.data.position.every(Number.isFinite))""")
    assert ev("""['swing','contact','step'].every(group=>owariTrace().some(
      e=>e.kind==='sound'&&e.data.group===group))""")
    ev("q('.answers button').click()")
    until("q('#ow-theater').hidden && q('#ow-info').innerText.includes('接敌')")
    shot('after')
    ev("act('save');act('load')")
    assert ev("!q('[data-do=personal]') && q('#ow-log').innerText.includes('亲战')")
    ev("act('menu')")
   ev("act('oda');act('tab军团')")
   assert ev("q('#ow-time').innerText.startsWith('04') && q('#ow-log').innerText.includes('清洲本阵')")
   ev("""const pick=q('[aria-label=部队]');pick.value='zen';pick.onchange();act('staff组建')""")
   assert ev("q('#ow-log').innerText.includes('待回执')")
   time.sleep(.45);shot('corps')
   ev("act('save');act('先行');act('next');act('next');act('tab军情')")
   assert ev("q('#ow-task').innerText.includes('后阵')"),ev("q('#owari').innerText")
   ev("act('轮替')")
   assert ev("q('#ow-task').innerText.includes('前排')")
   time.sleep(.45);shot('battle')
   ev("act('强攻')")
   for i in range(65):
    if ev("!q('#ow-ending').hidden"):break
    ev("act(q('[data-do=finish]')?'finish':'next')")
   assert ev("q('#ow-ending').innerText.includes('日终手札')")
   shot('end')
   ev("act('loadBook');act('tab军团')")
   assert ev("q('#ow-time').innerText.startsWith('04')")
   ev("act('menu');act('early');act('ima');act('召回');act('next')")
   assert ev("q('#ow-log').innerText.includes('签发') && q('#ow-control').innerText.includes('义元')")
   if field:
    ev("act('menu')")
    recall()
  open_map('?owari=1')
  assert ev("q('.ow-head').hidden && !q('#ow-log').innerText.includes('今川外队')")
  shot('player')
  ev("window.dispatchEvent(new KeyboardEvent('keydown',{code:'F8'}));act('save')")
  assert ev("!q('.ow-head').hidden && q('#ow-log').innerText.includes('今川外队')")
  ev("act('contact')")
  assert ev("q('#ow-log').innerText.includes('接触')")
  shot('inspect')
  ev("act('close')")
  assert ev("q('.ow-head').hidden && !q('#ow-log').innerText.includes('今川外队')")
  open_map('?owari=1&inspect=1&auto=1')
  ev("act('contact');act('save');act('report');act('report')")
  assert ev("q('#ow-log').innerText.includes('签发')")
  shot('dispatch')
  ev("act('save');act('day');act('load')")
  assert ev("q('#ow-time').innerText.startsWith('04')")
  ev("q('#ow-role').value='ima';act('switch')")
  assert ev("q('#ow-control').innerText.includes('今川义元')")
  ev("act('close');act('speed')")
  before=ev("q('#ow-time').innerText")
  frames=ev("""new Promise(resolve=>{
    let samples=[],last=performance.now()
    requestAnimationFrame(function frame(now){
      samples.push(now-last);last=now
      if(samples.length<30)requestAnimationFrame(frame)
      else resolve(samples)
    })
  })""")
  print('Frame p95',sorted(frames)[28],'ms',flush=True)
  assert ev("q('#ow-time').innerText")!=before
  ev("window.dispatchEvent(new KeyboardEvent('keydown',{code:'F8'}))")
  doc=c('DOM.getDocument')['root']['nodeId']
  file_id=c('DOM.querySelector',nodeId=doc,selector='#ow-file')['nodeId']
  for name,expected in [('南线交锋','01'),('召回在途','05')]:
   file=src.parents[1]/'docs/.local/owari'/(name+'.json')
   assert file.exists(), 'Run node tools/owari-review.mjs first'
   c('DOM.setFileInputFiles',nodeId=file_id,files=[str(file)])
   for _ in range(40):
    if ev("q('#ow-time').innerText").startswith(expected):break
    time.sleep(.1)
   else:raise AssertionError(ev("q('#ow-note').innerText"))
  ev("act('report');act('tab军令')")
  assert ev("q('#ow-log').innerText.includes('受令')")
  size(1056,650)
  shot('order')
  ev("act('day')")
  assert ev("q('#ow-time').innerText.startsWith('24')")
  c('DOM.setFileInputFiles',nodeId=file_id,files=[str(src.parents[1]/'docs/.local/owari/信长后阵.json')])
  for _ in range(40):
   if ev("q('#ow-task').innerText.includes('后阵')"):break
   time.sleep(.1)
  else:raise AssertionError(ev("q('#ow-note').innerText"))
  ev("act('close');act('轮替')")
  assert ev("q('#ow-task').innerText.includes('前排')")
  assert not errors,errors
  assert not [u[:200] for u in reqs if not u.startswith((out.as_uri(),'data:','blob:'))]
  print('Offline map, perspectives, takeover, stepping, reload passed')
 finally:
  if sock:
   try:sock.send(json.dumps(dict(id=5000,method='Browser.close')));sock.close()
   except OSError:pass
  try:proc.wait(timeout=3)
  except subprocess.TimeoutExpired:proc.terminate();proc.wait(timeout=5)

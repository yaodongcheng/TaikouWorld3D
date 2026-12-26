from pathlib import Path
import tempfile,subprocess,time,json,websocket,urllib.request,base64
root=Path.cwd()/'dist'
import os,shutil,sys
if not __debug__: raise RuntimeError('Run without -O so route checks remain enabled')
waterfront='--banks' in sys.argv
combat='--roles' in sys.argv
lane='--lane' in sys.argv
courts='--courts' in sys.argv
if sum([combat,waterfront,courts])>1: raise ValueError('Run separate passes for --roles, --courts and --banks')
dest=Path(tempfile.mkdtemp(prefix='taikou-streets-'))
print('Captures',dest,flush=True)
assert root.joinpath('sortie.html').is_file()
chrome=os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chromium') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as td:
 profile=Path(td)
 p=subprocess.Popen([chrome,'--headless','--no-first-run','--disable-background-networking','--window-size=1250,800','--remote-debugging-port=0','--user-data-dir='+td,'about:blank'],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(120):
   try:
    port=(profile/'DevToolsActivePort').read_text().splitlines()[0]
    if port.isdigit():break
   except (OSError,IndexError):pass
   time.sleep(.1)
  else:raise RuntimeError('Chrome did not publish its debugging port')
  tab=next(t for t in json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list',timeout=4)) if t['type']=='page' and t['url']=='about:blank')
  ws=websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=45,suppress_origin=True)
  ids=iter(range(1,20000))
  def c(m,**kw):
   i=next(ids);ws.send(json.dumps(dict(id=i,method=m,params=kw)))
   while True:
    q=json.loads(ws.recv())
    if q.get('method')=='Log.entryAdded' and q['params']['entry']['level']=='error':
     raise RuntimeError(q['params']['entry']['text'][:600])
    if q.get('method')=='Runtime.exceptionThrown':raise RuntimeError(str(q['params']['exceptionDetails'].get('exception',{}).get('description',''))[:210])
    if q.get('id')==i:
     if 'error' in q:raise RuntimeError(str(q['error']))
     return q.get('result',{})
  def ev(expr):
   q=c('Runtime.evaluate',expression=expr,returnByValue=True)
   return q.get('result',{}).get('value')
  shots={}
  def shot(n):
   shots[n]=ev("({office:document.querySelector('#office').textContent})" if combat else "JSON.parse(document.querySelector('#game').dataset.sample)")
   (dest/(n+'.jpg')).write_bytes(base64.b64decode(c('Page.captureScreenshot',format='jpeg',quality=86)['data']))
  c('Runtime.enable');c('Log.enable');c('Emulation.setDeviceMetricsOverride',width=1100,height=650,deviceScaleFactor=1,mobile=False)

  def key(k,mode='keyDown'):
   c('Input.dispatchKeyEvent',type=mode,code=k,key=k[-1])
  def press(k,t=.12):
   key(k);time.sleep(t);key(k,'keyUp');time.sleep(.45)
  def drag(dx,dy=0):
   c('Input.dispatchMouseEvent',type='mousePressed',button='left',x=500,y=300,clickCount=1)
   c('Input.dispatchMouseEvent',type='mouseMoved',buttons=1,x=500+dx,y=300+dy)
   c('Input.dispatchMouseEvent',type='mouseReleased',button='left',x=500+dx,y=300+dy)
   time.sleep(.6)
  def wait_for(expr,seconds=30):
   end=time.monotonic()+seconds
   while time.monotonic()<end:
    if ev(expr):return
    time.sleep(.05)
   raise AssertionError((expr,ev("document.body.innerText.slice(-300)")))
  if '--campaign' in sys.argv:
   c('Page.enable')
   c('Network.enable')
   c('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
   # Only the offline pair is present in the clean candidate directory.
   offline=profile/'standalone'
   offline.mkdir()
   for name in ['sortie-world.html','sortie.html']:
    shutil.copyfile(root/name,offline/name)
   panel="document.querySelector('#rally')?.innerText"
   def click(text):
    js="Array.from(document.querySelectorAll('#rally button')).find(b=>b.textContent.includes("+json.dumps(text)+"))"
    wait_for("!!"+js,55)
    ev(js+'.click()')
   for layout in ('kiyosu','lane'):
    c('Page.navigate',url=(offline/'sortie-world.html').as_uri()+'?layout='+layout)
    wait_for("location.search==='?layout="+layout+"' && document.querySelector('#rally')?.innerText.includes('信长')",55)
    click('信长')
    click('进入战场')
    time.sleep(1.8)
    def child():
     tree=c('Page.getFrameTree')['frameTree']
     return next((t['frame']['id'] for t in tree.get('childFrames',[]) if 'sortie.html?' in t['frame']['url']),None)
    frame=child()
    assert frame,(ev(panel),ev("document.querySelector('iframe')?.src"))
    def context():return c('Page.createIsolatedWorld',frameId=frame,worldName='read-preview')['executionContextId']
    ctx=context()
    def sub(expr):
     return c('Runtime.evaluate',expression=expr,contextId=ctx,returnByValue=True)['result'].get('value')
    def until(expr,n=450):
     for _ in range(n):
      if sub(expr):return
      time.sleep(.1)
     raise AssertionError(sub('document.body.innerText.slice(-400)'))
    until("document.querySelector('#wait')?.hidden")
    assert 'layout='+layout in sub("location.search")
    ev("document.querySelector('#interior iframe').contentWindow.focus()")
    press('KeyE')
    until("document.querySelector('#time').textContent.includes('88 秒')")
    sub('location.reload()')
    time.sleep(2)
    ctx=context()
    until("document.querySelector('#wait')?.hidden")
    assert '90 秒' not in sub("document.querySelector('#time').textContent")
    ev("document.querySelector('#interior iframe').contentWindow.focus()")
    press('KeyE')
    until("!document.querySelector('#result').hidden")
    assert '本职达成' in sub("document.querySelector('#report').textContent")
    sub("document.querySelector('#result .home').click()")
    wait_for(panel+".includes('军报送达')")
    receipt="sessionStorage.getItem('kiyosu.rally@1:"+layout+"')"
    before=ev(receipt)
    assert json.loads(before)['achieved'] and json.loads(before)['layout']==layout
    c('Page.reload')
    time.sleep(1)
    wait_for("document.querySelector('#rally')?.innerText.includes('军报送达')",55)
    assert before==ev(receipt) and ev("document.querySelectorAll('#rally p').length")==1
    click('随先队')
    wait_for(panel+".includes('先队抵达鸣海')",65)
    print(layout,'battle reload, single receipt and arrival at 82 passed',flush=True)
   ws.close()
   sys.exit(0)
  if combat:
   for role in ['runner','warden','hunter','lord']:
    query='?role='+role+('&layout=lane&sample=1' if lane else '')
    c('Page.navigate',url=(root/'sortie.html').as_uri()+query)
    wait_for("location.search==='"+query+"' && document.querySelector('#wait')?.hidden")
    time.sleep(.7)
    shot('water-'+role)
    if lane:
     sample="JSON.parse(document.querySelector('#game').dataset.sample)"
     def until(check):wait_for("((a)=>"+check+")("+sample+")",22)
     until('a.gate===16')
     if role=='lord':press('KeyE')
     else:
      key('ShiftLeft')
      if role!='runner':key('KeyJ')
      if role=='hunter':
       key('KeyD');until('a.x<=2.7');key('KeyD','keyUp')
       until("a.owner==='hunter'")
       key('KeyW');key('KeyD');until('a.x<=.5');key('KeyD','keyUp')
      elif role=='runner':
       key('KeyD');key('KeyW');until('a.x>=3.93');key('KeyD','keyUp')
       until('a.y>=-2');key('KeyA');until('a.x<=.3');key('KeyA','keyUp')
      else:
       key('KeyE');key('KeyW')
       until('a.y<6');key('KeyA');until('a.x>=3.91');key('KeyA','keyUp')
       until('a.y<-7.5');key('KeyW','keyUp')
    elif role=='lord':
     press('KeyE')
    elif role=='hunter':
     for k in ['ShiftLeft','KeyJ','KeyD']:key(k)
     time.sleep(.70);key('KeyD','keyUp')
     wait_for("document.querySelector('#cue').textContent.includes('已夺报') || !document.querySelector('#result').hidden",14)
     key('KeyW')
    else:
     if role=='warden':key('KeyE')
     for k in ['ShiftLeft','KeyJ','KeyW']:key(k)
     if role=='warden':
      time.sleep(1.05);shot('water-guard')
      time.sleep(2.38);key('KeyW','keyUp')
    wait_for("!document.querySelector('#result').hidden")
    result=ev("document.querySelector('#result').innerText")
    print(role,result,flush=True)
    shot('water-'+role+'-end')
    shots['water-'+role+'-end']['report']=result
    assert '本职达成' in result and ('军报失守' if role=='hunter' else '军报送达') in result
    for k in ['ShiftLeft','KeyE','KeyJ','KeyW','KeyD']:key(k,'keyUp')
  for name in ([] if combat else ['kiyosu'] if waterfront or lane else ['valley','kiyosu']):
   c('Page.navigate',url=(root/'sortie.html').as_uri()+'?sample=1&walk='+name+('&layout=lane' if lane else ''))

   def state():
    return ev("document.querySelector('#game')?.dataset.sample?JSON.parse(document.querySelector('#game').dataset.sample):null")
   for i in range(160):
    if ev("new URLSearchParams(location.search).get('walk')")==name and state():break
    time.sleep(.18)
   print('ready',name,state(),flush=True)
   assert state()
   def move(k,coord,value):
    direction=1 if state()[coord]<value else -1
    key(k)
    for j in range(900):
     a=state()
     if (a[coord]-value)*direction>=0:break
     time.sleep(.023)
    key(k,'keyUp')
    time.sleep(.4)
    print(name,k,j,state(),flush=True)
    assert j<899
   shot(name+'-road')
   if lane:
    assert state()['gate']==16
    move('KeyW','y',-14.96)
    drag(314,-15);shot('lane-shop')
    move('KeyW','x',2.32)
    drag(0,-100);shot('lane-tiles')
    drag(0,245);shot('lane-plinth')
    drag(0,-130)
    move('KeyW','x',7.4);shot('lane-interior')
    move('KeyW','x',12.91)
    drag(-314);shot('lane-court')
    move('KeyW','y',-5.12)
    move('KeyA','x',4.24);shot('lane-east')
    press('KeyT');shot('lane-plan');press('KeyT')
    move('KeyW','y',1.1);move('KeyA','x',.1)
    move('KeyW','y',10)
    shot('lane-gate')
    move('KeyW','y',18.5)
    assert state()['y']>16
   elif courts:
    east=name=='kiyosu'
    sign=1 if east else -1
    def capture(s):shot(name+'-'+s)
    move('KeyW','y',-14.96 if east else -12.05)
    drag(314*sign,-15);capture('dyer')
    move('KeyW','x',1.78*sign)
    drag(71,157);capture('drain')
    drag(-71,-142)
    move('KeyW','x',6.49*sign);capture('entry')
    drag(-205,103);capture('vats')
    drag(205,-103)
    move('KeyW','x',8.88*sign)
    drag(-424,126);capture('work')
    drag(424,-126)
    press('KeyT');capture('above');press('KeyT')
    move('KeyW','x',11.62*sign);capture('court')
    drag(-267,72);capture('well')
    drag(267,-72)
    move('KeyW','x',12.91 if east else -12.52)
    drag(-314,0);capture('lane')
    press('KeyV');capture('follow')
    move('KeyW','y',-5.06 if east else -21.97)
    press('KeyV')
    drag(-314,55);capture('joiner')
    move('KeyW','x',9.6*sign)
    drag(268,47);capture('plane')
    drag(-268,-47)
    move('KeyW','x',.15*sign)
    capture('returned')
    assert abs(state()['x'])<.29
   elif waterfront:
    key('ShiftLeft')
    move('KeyW','y',5.64)
    key('ShiftLeft','keyUp')
    shot('across')
    move('KeyA','x',-4.3)
    drag(130,-19);shot('bank')
    drag(-130,19)
    move('KeyD','x',0)
    move('KeyW','y',9.8)
    assert 1.71<state()['eye'][1]<1.77
    drag(298,84);shot('channel')
    time.sleep(.54);shot('ripples')
    drag(-298,-84)
    press('KeyT');shot('cross');press('KeyT')
    move('KeyW','y',18)
    drag(-460,0);drag(-168,0);shot('inside-gate')
   elif name=='kiyosu':
    move('KeyW','y',-14.96)
    drag(314,-15)
    shot('dyer')
    move('KeyW','x',7)
    shot('crossing')
    press('KeyT');shot('inside-above');press('KeyT')
    move('KeyW','x',11.58)
    shot('backlane')
    move('KeyS','x',.15)
    drag(-314,15)
    move('KeyW','y',-10)
    shot('well')
    move('KeyW','y',5)
    shot('gate-new')
    move('KeyW','y',18)
    shot('court')
    move('KeyW','y',23)
    shot('steps')
    move('KeyW','y',31.4)
    assert 2.44<state()['eye'][1]<2.54
    shot('audience')
    drag(490,75)
    shot('side-wall')
    drag(-490,-75)
    move('KeyS','y',-9.4)
    shot('return')
   else:
    move('KeyW','y',-10.5)
    shot('valley-turn')
    move('KeyD','x',3.55)
    move('KeyW','y',2)
    shot('valley-square')
    move('KeyW','y',5.6)
    move('KeyD','x',6.45)
    move('KeyW','y',16)
    move('KeyA','x',-1)
    shot('valley-hall')
    move('KeyW','y',23)
    assert 4.59<state()['eye'][1]<4.69
    shot('valley-interior')
   print(name,ev("(()=>{let v=streetTimes().slice(4).sort((a,b)=>a-b);return [v.length,v[Math.floor(.5*v.length)],v[Math.floor(.95*v.length)],v.at(-1)]})()"),flush=True)
  (dest/('reports.json' if combat else 'cameras.json')).write_text(json.dumps(shots,indent=2,ensure_ascii=False),'utf8')
  ws.close()
 finally:
  p.terminate();p.wait()

import os,sys,time,websocket,urllib.request,base64,json,subprocess,tempfile,threading,queue
from pathlib import Path
root=Path.cwd()
dst=root/'docs/.local'/sys.argv[1]
assert dst.resolve().parent==(root/'docs/.local').resolve()
dst.mkdir()
prof=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
chrome=os.environ.get("CHROME_PATH",r"C:\Program Files\Google\Chrome\Application\chrome.exe")
proc=subprocess.Popen([chrome,'--headless','--no-first-run','--no-default-browser-check','--disable-background-networking','--window-size=1280,720','--remote-debugging-port=0','--user-data-dir='+prof.name,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(130):
  port=Path(prof.name)/'DevToolsActivePort'
  if port.exists():break
  time.sleep(.1)
 n=port.read_text().splitlines()[0]
 tab=next(x for x in json.load(urllib.request.urlopen('http://127.0.0.1:'+n+'/json/list')) if x['type']=='page')
 sock=websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=65,suppress_origin=True)
 q=queue.Queue();frames=[];events=[];i=0;errors=[]
 def read():
  while True:
   try:m=json.loads(sock.recv())
   except:return
   if 'id' in m:
    if m['id']>0:q.put(m)
   elif m['method']=='Runtime.exceptionThrown':
    e=m['params']['exceptionDetails'];info=[e.get('lineNumber'),str(e.get('exception',{}).get('description',''))[:230]]
    print(info,flush=True);errors.append(info)
   elif m['method']=='Log.entryAdded':
    e=m['params']['entry'];print(e.get('text','')[:150],flush=True)
   elif m['method']=='Page.screencastFrame':
    p=m['params'];sock.send(json.dumps(dict(id=-1,method='Page.screencastFrameAck',params=dict(sessionId=p['sessionId']))))
    f=dst/'frames'/('%05d.jpg'%len(frames));f.write_bytes(base64.b64decode(p['data']));frames.append([f.name,p['metadata']['timestamp']])
 threading.Thread(target=read,daemon=True).start()
 def c(method,**params):
  global i
  i+=1;sock.send(json.dumps(dict(id=i,method=method,params=params)))
  r=q.get(timeout=65)
  assert r['id']==i and 'error' not in r,str(r)[:250]
  return r['result']
 def ev(expression):
  r=c('Runtime.evaluate',expression=expression,returnByValue=True)
  assert not r.get('exceptionDetails'),str(r)[:350]
  return r['result'].get('value')
 c('Runtime.enable');c('Log.enable')
 c('Emulation.setDeviceMetricsOverride',width=1280,height=720,deviceScaleFactor=1,mobile=False)
 start=time.time()
 def mark(k):
  events.append([round(time.time()-start,3),k])
  (dst/'操作.json').write_text(json.dumps(events,ensure_ascii=False,indent=1),'utf8')
 def state():return ev("[document.querySelector('#book')?.dataset.page,document.querySelector('#field')?.dataset.mode,document.querySelector('#field')?.innerText?.slice(0,100)]")
 def shot(k,wait=.3):
  time.sleep(wait)
  (dst/(k+'.jpg')).write_bytes(base64.b64decode(c('Page.captureScreenshot',format='jpeg',quality=92)['data']))
  print(k,state(),flush=True);mark([k,state()])
 def key(k,delay=.15):
  mark(k)
  for t in ['keyDown','keyUp']:c('Input.dispatchKeyEvent',type=t,key=k,code='Key'+k.upper() if len(k)==1 else k)
  time.sleep(delay)
 def wait_for(expression,limit=45):
  until=time.time()+limit
  while time.time()<until:
   assert not errors,errors
   if ev(expression):return
   time.sleep(.11)
  raise Exception([expression,state()])
 def go():
  c('Page.navigate',url=(root/'dist/life.html').as_uri())
  wait_for("document.querySelector('#book')?.dataset.page")
 go()
 (dst/'frames').mkdir(exist_ok=True)
 start=time.time()
 c('Page.startScreencast',format='jpeg',quality=90,everyNthFrame=1)
 mark('启动首册')
 def phase(p):wait_for("taikouInspect.current().phase==='"+p+"'")
 def tap(k='Enter',delay=.15):key(k,delay)
 for i,(k,name) in enumerate([('','01'),('Enter','02'),('Enter','03'),('Enter','04'),('Tab','05'),('Escape','06'),('Enter','07')]):
  if k:tap(k)
  shot(name,1.3)
 tap()
 wait_for("!!window.taikouInspect")
 phase('dialogue')
 for j in range(34):
  phase('dialogue')
  if j==14:tap('ArrowDown')
  shot('%02d'%(8+j),max(1.06,len(state()[2])*.058))
  tap()
 phase('free')
 shot('42')
 before=ev("taikouInspect.current()")
 mark("按下 D")
 c("Input.dispatchKeyEvent",type="keyDown",key="d",code="KeyD")
 time.sleep(.42)
 c("Input.dispatchKeyEvent",type="keyUp",key="d",code="KeyD")
 mark("松开 D")
 assert ev("taikouInspect.current().person.x")!=before["person"]["x"]
 shot('42b',1.15)
 tap('m')
 shot('43',1.48)
 tap();phase('topic');shot('44',1.48)
 tap();shot('45',1.48)
 tap();shot('46',1.48)
 tap('Escape');shot('47',1.48)
 tap('m');tap('ArrowDown');tap()
 phase('free');shot('48',1.48)
 tap('m');tap('ArrowDown');tap()
 phase('tutorial');tap('ArrowDown');shot('49',1.48);tap();shot('50',1.48);tap()
 phase('free');shot('51',1.48);tap();shot('52',1.48);tap();shot('53',1.48);tap()
 phase('awake');shot('54',1.48);tap();shot('55',1.48)
 mark(ev('taikouInspect.sound()'))
 c('Page.stopScreencast');time.sleep(.2)
 (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
 batch=ev("['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi'].map(id=>{if(!taikouInspect.take(id))throw Error(id);return taikouInspect.current()})")
 assert len(set(p['time'] for p in batch))==1
 assert [p['person']['id'] for p in batch]==['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi']
 assert all('想向宁宁提亲' not in p['person']['facts'] for p in batch[:3])
 assert '想向宁宁提亲' in batch[3]['person']['facts']
 mark(batch)
 original=ev("localStorage.getItem('taikou-life-01')")
 for i,k in enumerate(['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi']):
  assert ev("taikouInspect.take('"+k+"')")
  time.sleep(.6)
  shot('dev'+str(i))
  mark(ev('taikouInspect.current()'))
 assert ev("localStorage.getItem('taikou-life-01')")==original
 c('Page.reload')
 wait_for("document.querySelector('#book')?.dataset.page==='A02'")
 shot('resume')
 tap()
 wait_for("!!window.taikouInspect")
 shot('restored')
 assert ev("taikouInspect.current().person.id==='hideyoshi'&&taikouInspect.current().location==='自宅'")
 assert not errors
 print("DONE",flush=True)
finally:
 proc.terminate()
 proc.wait(timeout=10)
 prof.cleanup()

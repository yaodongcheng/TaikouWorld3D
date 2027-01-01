import os,sys,time,math,websocket,urllib.request,base64,json,subprocess,tempfile,threading,queue
from pathlib import Path
root=Path.cwd()
city='--kiyosu' in sys.argv
entry='dist/life-kiyosu.html' if city else 'dist/life.html'
slot='taikou-life-kiyosu-01' if city else 'taikou-life-01'
dst=root/'docs/.local'/sys.argv[1]
assert dst.resolve().parent==(root/'docs/.local').resolve()
dst.mkdir()
prof=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
chrome=os.environ.get("CHROME_PATH",r"C:\Program Files\Google\Chrome\Application\chrome.exe")
proc=subprocess.Popen([chrome,'--headless',*(['--use-angle=d3d11-warp'] if '--warp' in sys.argv else []),'--no-first-run','--no-default-browser-check','--disable-background-networking','--window-size=1280,720','--remote-debugging-port=0','--user-data-dir='+prof.name,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(900):
  port=Path(prof.name)/'DevToolsActivePort'
  if port.exists():break
  time.sleep(.1)
 n=port.read_text().splitlines()[0]
 tab=next(x for x in json.load(urllib.request.urlopen('http://127.0.0.1:'+n+'/json/list')) if x['type']=='page')
 sock=websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=180,suppress_origin=True)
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
  r=q.get(timeout=180)
  assert r['id']==i and 'error' not in r,str(r)[:250]
  return r['result']
 def ev(expression):
  r=c('Runtime.evaluate',expression=expression,returnByValue=True)
  assert not r.get('exceptionDetails'),str(r)[:350]
  return r['result'].get('value')
 c('Runtime.enable');c('Log.enable')
 c('Emulation.setDeviceMetricsOverride',width=1106 if '--actions' in sys.argv else 1280,height=704 if '--actions' in sys.argv else 720,deviceScaleFactor=.75 if '--960' in sys.argv else 1,mobile=False)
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
   try:
    if ev(expression):return
   except AssertionError:
    pass
   time.sleep(.11)
  raise Exception([expression,state()])
 def go():
  c('Page.navigate',url=(root/entry).as_uri())
  wait_for("document.querySelector('#book')?.dataset.page")
 if '--graph' in sys.argv:
  source=(root/'docs/.local'/sys.argv[sys.argv.index('--graph')+1]).resolve()
  assert source.parent==dst.resolve().parent
  capture=json.loads((source/'动画.json').read_text('utf8'))
  c('Emulation.setDeviceMetricsOverride',width=1440,height=1020,deviceScaleFactor=1,mobile=False)
  c('Page.navigate',url=(source/'animation.html').as_uri())
  start=time.time()
  wait_for("document.querySelector('.astra-graph .node[data-live=current]')&&document.querySelector('#shot').naturalWidth>0")
  def graph_node():
   return ev("document.querySelector('.astra-graph .node[data-live=current] .small').textContent")
  def match(layer):
   key,actor=ev("[document.getElementById('frame').value,document.getElementById('who').value]")
   assert graph_node()==capture[key]['actors'][actor][layer]
  match('base')
  shot('base')
  ev("document.querySelector('.astra-graph .tabs button:last-child').click()")
  match('weapon')
  ev("document.querySelector('.astra-graph .node').click()")
  assert ev("document.querySelector('.astra-graph .detail').textContent.includes('bow/release')")
  ev("document.querySelector('.astra-graph .node').click()")
  ev("document.getElementById('frame').value='full';document.getElementById('frame').onchange()")
  match('weapon')
  shot('weapon')
  ev("document.getElementById('who').value='shinobi';document.getElementById('who').onchange()")
  match('weapon')
  ev("document.getElementById('back').click()")
  match('weapon')
  assert not errors,errors
  print('INSPECTOR OK',flush=True)
  sys.exit(0)
 go()
 if '--audio' in sys.argv:
  # Capture only this game's live master output, leaving the original speaker
  # connection intact. No microphone, OS sound or generated replacement audio.
  ev("""(()=>{
   const make=AudioContext.prototype.createDynamicsCompressor
   AudioContext.prototype.createDynamicsCompressor=function(){
    const master=make.call(this)
    if(!window.gameRecorder){
     const dest=this.createMediaStreamDestination()
     master.connect(dest)
     const recorder=window.gameRecorder=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus'})
     recorder.ondataavailable=e=>{
      const file=new FileReader()
      file.onload=()=>window.gameMix=file.result.split(',')[1]
      file.readAsDataURL(e.data)
     }
     window.audioEpoch=performance.timeOrigin+performance.now()
     recorder.start()
    }
    return master
   }
  })()""")
 (dst/'frames').mkdir(exist_ok=True)
 start=time.time()
 c('Page.startScreencast',format='jpeg',quality=90,everyNthFrame=1)
 mark('启动首册')
 def phase(p):wait_for("taikouInspect.current().phase==='"+p+"'")
 def tap(k='Enter',delay=.15):key(k,delay)
 if '--book' in sys.argv:
  c('Emulation.setDeviceMetricsOverride',width=1106,height=890,deviceScaleFactor=1,mobile=False)
  def visit(page):
   wait_for("document.querySelector('#book').dataset.page==='"+page+"'")
   time.sleep(.78)
  def hover(name,label,click=False):
   loc=ev("""(()=>{const b=Array.from(document.querySelectorAll('#leaves button')).find(b=>b.ariaLabel===%s);
     const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()"""%json.dumps(name))
   c('Input.dispatchMouseEvent',type='mouseMoved',**loc)
   time.sleep(.22)
   result=ev("""(()=>{const b=document.querySelector('#leaves button:hover'),s=getComputedStyle(b);
    return [b.ariaLabel,s.outlineStyle,s.boxShadow,b.matches(':empty'),s.filter]})()""")
   mark([name,result])
   assert result[:2]==[name,'none'],result
   if result[3]:assert result[2:]==['none',True,'none'],result
   shot(label,.1)
   if click:
    for event in ['mousePressed','mouseReleased']:
     c('Input.dispatchMouseEvent',type=event,button='left',clickCount=1,**loc)
  visit('A01')
  shot('idle')
  hover('剧本选择','title')
  hover('开卷','cover',True)
  assert (dst/'idle.jpg').read_bytes()==(dst/'cover.jpg').read_bytes()
  visit('B01');tap('Escape');visit('A01')
  hover('剧本选择','again',True)
  visit('B01');tap();visit('B02')
  hover('返回','back')
  assert ev("document.querySelector('.folioButton.current').ariaLabel==='返回'")
  tap('ArrowRight')
  assert ev("document.querySelector('.folioButton.current').ariaLabel==='决定'")
  # Normal and focused buttons use different regions of the same paper atlas.
  assert ev("new Set([...document.querySelectorAll('.folioButton')].map(b=>getComputedStyle(b).backgroundPosition)).size===2")
  shot('keyboard-focus')
  hover('决定','accept',True);visit('C01')
  hover('木下藤吉郎','hero')
  hover('全部人物','list',True);visit('C02')
  hover('重置','reset');hover('返回','leave-list',True);visit('C01')
  hover('确认选择','choose',True);visit('C05')
  hover('返回','leave-detail');hover('开始游戏','start',True)
  wait_for("!!window.taikouInspect && !!document.querySelector('.actions button')",65)
  shot('gate')
  c('Page.stopScreencast');time.sleep(.25)
  (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
  assert not errors
  print('BOOK OK',flush=True)
  sys.exit(0)
 for i,(k,name) in enumerate([('','01'),('Enter','02'),('Enter','03'),('Enter','04'),('Tab','05'),('Escape','06'),('Enter','07')]):
  if k:tap(k)
  shot(name,1.3)
 tap()
 wait_for("!!window.taikouInspect")
 if '--assembly' in sys.argv:
  # After the normal book flow, observe the real per-person rigs and the
  # single active hand bow. Never put renderer handles in the save record.
  ev('''import('three').then(T=>{
   T.Scene.prototype.onBeforeRender=function(){
    const models=this.children.filter(m=>m.isSkinnedMesh&&m.visible)
    if(!models.length)return
    window.gearCheck=models.map(m=>{
      const bow=m.getObjectByName('handBow')
      const carried=m.children.filter(c=>c.visible&&c.isGroup&&
        c.children.some(x=>x.geometry?.type==='BufferGeometry')).length
      return [m.geometry.attributes.position.count,!!bow,carried]
    })
   }
  })''')
  for id in ['hideyoshi','maeda_toshiie','mori_shinsuke','nobunaga','hideyoshi']:
   if ev('taikouInspect.current().person.id')!=id:assert ev('taikouInspect.take('+json.dumps(id)+')')
   wait_for('taikouInspect.animation().actors['+json.dumps(id)+']?.controlled && !!window.gearCheck')
   shot('kit-'+id,.35)
   records=ev('taikouInspect.animation().actors')
   seen=ev('gearCheck')
   assert len([a for a in records.values() if a['controlled']])==1
   assert records[id]['equipment']['melee']=='katana' and records[id]['equipment']['ranged']=='bow'
   assert sum(row[1] for row in seen)==1 and max(row[2] for row in seen)==1
   assert sum(row[2] for row in seen)==len([a for a in records.values() if a['equipment']['melee']])
   print(id,records[id]['equipment'],seen,flush=True)
  def wearer():
   return next(row[0] for row in ev('gearCheck') if row[1])
  original=wearer()
  assert not ev("taikouInspect.outfit({body:'oda'})")
  assert not ev("taikouInspect.outfit({torso:null})")
  assert not ev("taikouInspect.outfit({head:'a01_1936'})")
  assert ev("taikouInspect.outfit({head:'J2-a01_0574',back:null})")
  wait_for("gearCheck.some(r=>r[1]&&r[0]!=="+str(original)+")")
  helmet=wearer()
  shot('helmet',.43)
  assert ev("taikouInspect.outfit({torso:'a01_1936',arms:'a01_1936',legs:'a01_1936',feet:'a01_1936'})")
  wait_for("gearCheck.some(r=>r[1]&&r[0]!=="+str(helmet)+")")
  armor=wearer()
  shot('armour',.45)
  assert ev("taikouInspect.take('nobunaga')")
  wait_for("gearCheck.some(r=>!r[1]&&r[0]==="+str(armor)+")")
  assert ev("taikouInspect.take('hideyoshi')")
  wait_for("gearCheck.some(r=>r[1]&&r[0]==="+str(armor)+")")
  assert ev('taikouInspect.outfit(null)')
  wait_for("gearCheck.some(r=>r[1]&&r[0]==="+str(original)+")")
  shot('restored',.42)
  print('gear vertices',original,helmet,armor,wearer(),flush=True)
  c('Page.stopScreencast')
  assert not errors,errors
  print('ASSEMBLY OK',flush=True)
  sys.exit(0)
 # A wall can push the visible camera past the character. The movement
 # axes still use the free camera yaw. Read it without changing controls.
 def look_yaw():return ev('taikouInspect.moveYaw()')
 def axis_walk(axis,target,limit=125,tolerance=.28,action=None):
  mark(['沿街步行',axis,target])
  heldKey=None;begin=time.time();last=time.time()
  cross='y' if axis=='x' else 'x'
  lane=ev('taikouInspect.current().person')[cross]
  if axis=='x' and target< -4 and '--sortie' in sys.argv:lane=2.8
  while time.time()-begin<limit:
   p=ev('taikouInspect.current().person')
   cur=p[axis]
   # Approach an interaction volume, not a point behind a collision surface.
   if action and ev("document.querySelector('.actions button span')?.textContent")==action:break
   if abs(target-cur)<=tolerance:break
   direction=1 if target>cur else -1
   a=look_yaw()
   keys={'w':(math.cos(a),math.sin(a)),'s':(-math.cos(a),-math.sin(a)),
         'd':(math.sin(a),-math.cos(a)),'a':(-math.sin(a),math.cos(a))}
   want=(direction,0) if axis=='x' else (0,direction)
   if '--sortie' in sys.argv and abs(p[cross]-lane)>(.22 if axis=='x' and target< -4 else .7):
    correction=1 if lane>p[cross] else -1
    want=(correction,0) if cross=='x' else (0,correction)
   chosen=max(keys,key=lambda k:keys[k][0]*want[0]+keys[k][1]*want[1])
   if chosen!=heldKey:
    if heldKey:c('Input.dispatchKeyEvent',type='keyUp',key=heldKey,code='Key'+heldKey.upper())
    heldKey=chosen;mark('按住 '+chosen+' 走向 '+axis+' '+str(target))
    c('Input.dispatchKeyEvent',type='keyDown',key=chosen,code='Key'+chosen.upper())
   # Stop before the next DevTools query near the target. A delayed
   # screenshot or a slow GPU must not keep the movement key held down.
   if abs(target-cur)<2 or '--sortie' in sys.argv and abs(p[cross]-lane)>(.22 if axis=='x' and target< -4 else .7):
    time.sleep(.10 if '--sortie' in sys.argv and abs(p[cross]-lane)>(.22 if axis=='x' and target< -4 else .7) else min(.21,abs(target-cur)/4))
    c('Input.dispatchKeyEvent',type='keyUp',key=heldKey,code='Key'+heldKey.upper())
    heldKey=None
   else:time.sleep(.09)
   now=time.time()
   if now-last>3 and '--sortie' not in sys.argv:
    last=now;shot('council-walk-'+axis+'-'+str(round(target)),.01)
  if heldKey:c('Input.dispatchKeyEvent',type='keyUp',key=heldKey,code='Key'+heldKey.upper())
  time.sleep(.2)
  if time.time()-begin>=limit and not (action and ev("document.querySelector('.actions button span')?.textContent")==action):raise Exception(['步行超时',axis,target,ev('taikouInspect.current().person')])
 def walk(k,condition):
  mark('按下 '+k)
  c('Input.dispatchKeyEvent',type='keyDown',key=k,code='Key'+k.upper())
  try:wait_for("taikouInspect.current().person."+condition,100 if city else 55)
  finally:
   c('Input.dispatchKeyEvent',type='keyUp',key=k,code='Key'+k.upper())
   mark(['松开 '+k,ev("taikouInspect.current()")])
 turnX=260
 def turn():
  global turnX
  mark("移动鼠标回身")
  c('Input.dispatchMouseEvent',type='mouseMoved',x=turnX,y=360)
  delta=628 if turnX==260 else -628
  for x in range(1,21):
   c('Input.dispatchMouseEvent',type='mouseMoved',x=turnX+round(delta*x/20),y=360)
   time.sleep(.036)
  turnX+=delta
  time.sleep(.22)
 def ready():
  phase('free')
  wait_for("!!document.querySelector('.actions button')",65 if city else 38)
 def talk(start,end):
  ready();tap('e')
  for j in range(start,end+1):
   if j==47:continue
   phase('dialogue')
   if j==28:tap('ArrowDown')
   shot('dx%02d'%j,max(.84,len(state()[2])*.05))
   tap()
  phase('free')
 def viewport(w,h):
  c('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
  time.sleep(.35)
  bounds=ev("""(()=>{
   const rect=e=>{const {x,y,right,bottom}=e.getBoundingClientRect();return [x,y,right,bottom]}
   const gear=document.querySelector('#kit').shadowRoot
   return [rect(document.querySelector('canvas')),...['.cross','.vitals'].map(s=>rect(gear.querySelector(s)))]
  })()""")
  mark(['画面、装备、生命气力',bounds])
  (x,y,r,b),*meters=bounds
  assert all(x<=l<right<=r and y<=top<bottom<=b for l,top,right,bottom in meters),bounds
  shot('hud-%dx%d'%(w,h))
 ready();shot('gate')
 if '--contact' in sys.argv:
  # Pose-only requests in world space. Keep the game input and simulation live.
  ev("""(()=>{
   const id=taikouInspect.current().person.id
   window.actor=()=>taikouInspect.animation().actors[id]
   window.reach=(x,y,z)=>{
    const {origin:[a,b,c],yaw,scale}=actor()
    const s=Math.sin(yaw),d=Math.cos(yaw)
    const point=(u,v,w)=>[a+scale*(u*d+w*s),b+v*scale,c+scale*(w*d-u*s)]
    if(x==='pair')return taikouInspect.previewPose(id,{
      left:{point:point(.025,1.32,.39),normal:[d,0,-s]},
      right:{point:point(-.025,1.32,.39),normal:[-d,0,s]},
      lookAt:point(0,1.32,.39)})
    return taikouInspect.previewPose(id,x==null?null:{
      left:{point:point(x,y,z),normal:[-d,0,s]},lookAt:point(.9,1.55,.6)})
   }
  })()""")
  assert ev('reach(.59,1.5,.22)')
  wait_for("actor().overlay?.left?.weight===1")
  shot('contact',.56)
  hit=ev("actor().overlay")
  mark(['左手接触并转头',hit])
  assert hit['left']['reachable'] and hit['left']['error']<.0001 and hit['gaze']['yaw']>.3,hit
  assert ev('reach(1.6,1.4,.22)')
  wait_for("actor().overlay?.left?.error>.5")
  shot('limit',.86)
  far=ev("actor().overlay.left")
  mark(['超出臂长',far])
  assert not far['reachable']
  assert ev("reach(null)")
  wait_for("!actor().overlay")
  shot('released')
  turn()
  assert ev("reach('pair')")
  wait_for("actor().overlay?.right?.weight===1")
  shot('pair',.8)
  hands=ev('actor().overlay')
  mark(['双掌分别接到身前左右两点',hands])
  for side in ['left','right']:
   assert hands[side]['reachable'] and hands[side]['error']<.001,hands
  assert ev('reach(null)')
  wait_for('!actor().overlay')
  turn()
  ready();tap('e');phase('dialogue')
  wait_for("Object.values(taikouInspect.animation().actors).some(a=>!a.controlled&&a.overlay?.gaze)")
  shot('speaker')
  mark(['对话注视',ev('taikouInspect.animation().actors')])
  c('Page.stopScreencast');time.sleep(.25)
  (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
  assert not errors,errors
  print('CONTACT OK',flush=True)
  sys.exit(0)
 if '--controls' in sys.argv:
  assert city
  # Read transient states at render cadence. A screenshot round trip can outlast a jump.
  ev("""(()=>{window.samples=[];window.shots=[]
   function sample(){
    const {lift,roll,cut,sprint,motion}=taikouInspect.action()
    window.samples.push([performance.now(),lift,roll,cut,sprint,motion?.base,motion?.frame,motion?.recovery])
    window.shots.push([performance.now(),taikouInspect.shot()])
    requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
  })()""")
  inspected={}
  def action(label,delay=.05):
   time.sleep(delay)
   if errors:raise Exception(errors)
   info=ev("(()=>{let p=taikouInspect.current().person;return [p.x,p.y,p.stamina,taikouInspect.action(),taikouInspect.animation()]})()")
   inspected[label]=info.pop()
   (dst/'动画.json').write_text(json.dumps(inspected,ensure_ascii=False),'utf8')
   mark([label,info]);print(label,flush=True)
   (dst/(label+'.jpg')).write_bytes(base64.b64decode(c('Page.captureScreenshot',format='jpeg',quality=92)['data']))
   return info[-1]
  def press(k,down):
   mark([k,down])
   c('Input.dispatchKeyEvent',type='keyDown' if down else 'keyUp',key={'Space':' ','ShiftLeft':'Shift','ShiftRight':'Shift','AltLeft':'Alt'}.get(k,k),code='Key'+k.upper() if len(k)==1 else k)
  def mouse(button,down,x=585,y=360):
   mark([button,down])
   c('Input.dispatchMouseEvent',type='mousePressed' if down else 'mouseReleased',x=x,y=y,button=button,buttons=(1 if button=='left' else 2) if down else 0,clickCount=1)
  def click(button='left'):
   mouse(button,True);mouse(button,False)
  # Aim across the messenger on the bridge, then lower the bow before speaking.
  press('AltLeft',True)
  wait_for('taikouInspect.action().raise===1')
  def point(x):
   mark(['mouse',x,360])
   c('Input.dispatchMouseEvent',type='mouseMoved',x=x,y=360)
  point(585);point(780)
  mouse('left',True,780)
  blocked=action('gatehold',.8)
  if '--audio' in sys.argv:
   print('Recorder',ev("[window.gameRecorder?.state,taikouInspect.sound(),taikouInspect.soundTrack().slice(-1)]"),flush=True)
   assert ev("window.gameRecorder?.state==='recording'")
  mouse('left',False,780)
  assert blocked['blocked'] and action('gatelet',.4)['arrows']==blocked['arrows']
  mark(['弓瞄准时捕获',ev('!!document.pointerLockElement')])
  point(585);time.sleep(.25);press('AltLeft',False)
  talk(10,11)
  phase('free')
  assert not ev('!!document.pointerLockElement')
  point(585);time.sleep(.25)
  startView=ev('shots.length')
  before=ev('taikouInspect.shot().rotation')
  point(760);time.sleep(.35)
  turned=ev('taikouInspect.shot().rotation')
  action('look-right')
  point(585);time.sleep(.35)
  back=ev('taikouInspect.shot().rotation')
  mark(['空手移动鼠标，向右再回正',before,turned,back])
  def separation(a,b):return 1-abs(sum(x*y for x,y in zip(a,b)))
  assert separation(before,turned)>.04 and separation(back,before)<.001
  track=ev('shots.slice(%d).map(([t,s])=>[t,s.rotation])'%startView)
  mark(['鼠标转镜轨迹',track])
  assert len(set(tuple(r) for t,r in track))>=5
  assert not ev('taikouInspect.action().armed')
  press('ShiftRight',True)
  stationary=action('stationary',.35)
  press('ShiftRight',False)
  assert not stationary['sprint'] and not action('no-roll',.16)['roll']
  press('w',True);walkState=action('walk',1)
  press('ShiftLeft',True);fast=action('sprint',.9)
  assert fast['sprint'] and not walkState['sprint']
  def jump(label):
   startIndex=ev('samples.length')
   tap('Space',.04);action(label,.24)
   wait_for("samples.slice(%d).some(v=>v[1]>0)&&!taikouInspect.action().jump"%startIndex,6)
   trace=ev('samples.slice(%d)'%startIndex)
   mark([label+' 起跳到落地',trace])
   assert max(row[1] for row in trace)>.5 and all(not row[2] for row in trace)
   assert any(row[5]=='jump/rise' for row in trace) and any(row[5]=='jump/fall' for row in trace)
  jump('running-jump')
  wait_for('taikouInspect.action().sprint',5)
  movingChain='--running-chain' in sys.argv
  wait_for('taikouInspect.current().person.y>='+('31' if movingChain else '39'),25)
  press('ShiftLeft',False);press('w',False);action('stop',.6)
  jump('jump')
  assert action('land',.68)['lift']==0
  click();action('draw',.14);sword=action('sword',.8)
  assert sword['armed'] and not sword['cut']
  mark(['持刀鼠标捕获',ev('!!document.pointerLockElement')])
  point(585);time.sleep(.2)
  armedForward=ev('taikouInspect.shot().rotation')
  point(680);time.sleep(.25)
  armedRight=ev('taikouInspect.shot().rotation')
  point(585);time.sleep(.25)
  assert separation(armedForward,armedRight)>.01 and separation(armedForward,ev('taikouInspect.shot().rotation'))<.001
  def combo(movingChain,prefix):
   startIndex=ev('samples.length')
   # Queue both real CDP edges together. Waiting for the first compositor
   # acknowledgement before releasing can cost an entire input window.
   def tapBlade():
    global i
    pending=set()
    for mode in ('mousePressed','mouseReleased'):
     down=mode=='mousePressed'
     mark(['left',down])
     i+=1;pending.add(i)
     sock.send(json.dumps(dict(id=i,method='Input.dispatchMouseEvent',params=dict(type=mode,x=585,y=360,button='left',buttons=int(down),clickCount=1))))
    while pending:
     reply=q.get(timeout=180)
     assert 'error' not in reply,reply
     pending.remove(reply['id'])
   tapBlade()
   # Use render-time reads for the input window, not a round trip for a still.
   for ident,edge in [(2100,16),(2110,14),(2120,18)]:
    deadline=time.time()+3
    while time.time()<deadline:
     if ev("taikouInspect.action().cut===%d && taikouInspect.action().frame>=%d"%(ident,edge)):break
     time.sleep(.012)
    else: raise Exception(['missed combo',ident,ev('taikouInspect.action()')])
    tapBlade()
   wait_for('taikouInspect.action().cut===2130',3)
   if movingChain:
    press('w',True);press('ShiftLeft',True)
   action(prefix+'chain',.12 if movingChain else .32)
   wait_for('samples.slice(%d).some(v=>v[7]?.id===2130)'%startIndex,3)
   action(prefix+'recover',.03)
   time.sleep(.6)
   if movingChain:
    press('ShiftLeft',False);press('w',False);time.sleep(.35)
   trace=ev('samples.slice(%d)'%startIndex)
   mark([prefix+'四连击收势',trace])
   assert {2100,2110,2120,2130}<={v[3] for v in trace}
   assert trace[-1][5]=='ground/idle' and not trace[-1][7]
   expected='ground/run' if movingChain else 'ground/idle'
   assert any(v[5]==expected and v[7] and v[7]['id']==2130 for v in trace)
   assert len({v[7]['frame'] for v in trace if v[7] and v[7]['id']==2130})>=4
  combo(False,'')
  if movingChain:
   wait_for('taikouInspect.current().person.stamina>=99',8)
   combo(True,'run-')
  time.sleep(1.5)
  click('right');action('heavy',.19);time.sleep(1.35)
  press('q',True);assert action('guard',.55)['guard'];press('q',False);time.sleep(.2)
  press('d',True)
  # Send both physical edges before waiting for acknowledgements. A capture
  # round trip alone can exceed the 180 ms tap threshold on a loaded machine.
  pending=set()
  for event in ['keyDown','keyUp']:
   i+=1;pending.add(i)
   stamp=time.time()
   sock.send(json.dumps(dict(id=i,method='Input.dispatchKeyEvent',params=dict(
    type=event,key='Shift',code='ShiftLeft',timestamp=stamp))))
   mark(['ShiftLeft',event=='keyDown'])
   if event=='keyDown':time.sleep(.045)
  while pending:
   reply=q.get(timeout=20)
   assert reply['id'] in pending and 'error' not in reply,reply
   pending.remove(reply['id'])
  press('d',False);action('evade',.04)
  action('ready',.85)
  assert ev("samples.some(v=>v[2]===1093)&&samples.some(v=>v[3]===2300)")
  press('AltLeft',True);aiming=action('aim',.65)
  assert aiming['close'] and not aiming['armed']
  mouse('left',True);full=action('full',.85);mouse('left',False)
  action('release',.08);after=action('after',.6)
  assert full['charge']==1 and after['arrows']==full['arrows']-1
  click('right');wide=action('wide',.7)
  assert wide['aim'] and not wide['close']
  mouse('left',True);action('widefull',.8)
  click('right')
  c('Input.dispatchMouseEvent',type='mouseMoved',x=585,y=245,buttons=1)
  action('tilted',.55)
  startIndex=ev('shots.length-1')
  press('AltLeft',False);mouse('left',False)
  wait_for('taikouInspect.shot().weight===0')
  transition=ev('shots.slice(%d)'%startIndex)
  mark(['松开 Alt',transition])
  weights=[s['weight'] for t,s in transition]
  assert weights[0]==1 and weights[-1]==0 and len(set(weights))>=5 and weights==sorted(weights,reverse=True),weights
  cancel=action('cancel',.25)
  assert cancel['armed'] and not cancel['aim'] and not cancel['cut'] and cancel['arrows']==after['arrows']
  click();action('resume-cut',.18);time.sleep(1.15)
  key('x',.03);action('sheathing',.18);assert not action('rest',.6)['armed']
  # The dodge ends near the pillars beside the hall. Rejoin the central
  # approach on foot before testing a full stamina bar of straight running.
  if ev("taikouInspect.current().person.x")>1:
   press('a',True)
   wait_for("taikouInspect.current().person.x<=.55",6)
   press('a',False)
  action('approach',.2)
  press('w',True);press('ShiftLeft',True);action('run',.8)
  wait_for("taikouInspect.action().jog && !taikouInspect.action().sprint",15)
  origin=ev("taikouInspect.current().person.y")
  steady=action('sustained',1.25)
  press('ShiftLeft',False);press('w',False)
  assert steady['jog'] and steady['motion']['base']=='ground/jog'
  assert ev("taikouInspect.current().person.y")>origin+3
  action('finish',.6)
  c('Page.stopScreencast');time.sleep(.25)
  (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
  assert not errors
  if '--audio' in sys.argv:
   report=ev("({epoch:audioEpoch,timeOrigin:performance.timeOrigin,stats:taikouInspect.sound(),track:taikouInspect.soundTrack()})")
   (dst/'音轨.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
   ev('gameRecorder.stop()')
   wait_for("!!window.gameMix",10)
   (dst/'现场.webm').write_bytes(base64.b64decode(ev('gameMix')))
   own=[m for m in report['track'] if m['actor']=='hideyoshi']
   assert len([m for m in own if m['event']=='WPN_BOW_SHOOT'])==1
   assert [m['frame'] for m in own if m['clip']==150 and m['event'].startswith('FT_')]==[75,112,75,112]
   for name in ('WPN_BATTOU','WPN_NOUTOU','WPN_BOW_DRAW','MOV_LIGHT_ROLLING','FT_GROUND_RUN_L','FT_GROUND_WALK_R'):
    assert any(m['event']==name for m in own),name
   for clip in (2110,2120,2130):
    assert len([m for m in own if m['clip']==clip and m['event'].startswith('WPN_KATANA_')])==2,clip
   print('LIVE AUDIO',report['stats'],flush=True)
  print('CONTROLS OK',flush=True)
  sys.exit(0)
 if '--actions' in sys.argv:
  def reload_gate():
   c('Page.reload')
   wait_for("document.querySelector('#book')?.dataset.page==='A02'")
   tap();wait_for("!!window.taikouInspect")
   ready()
  def glyph(kind):
   wait_for("document.querySelector('.actions kbd')?.dataset.device==='"+kind+"'",6)
   assert ev("document.querySelector('.actions strong').textContent==='忍者' && document.querySelector('.actions button span').textContent==='交谈'")
   assert ev("document.querySelector('.bearing.near')?.textContent===''")
   shot('gate-'+kind,.65)
  def first_line():
   phase('dialogue')
   assert ev("!document.querySelector('.actions') && document.querySelector('.speaker').textContent==='忍者'")
  glyph('key')
  walk('s','y<7.8')
  assert not ev("!!document.querySelector('.actions')")
  tap('e');phase('free');shot('away')
  walk('w','y>9.22');ready()
  x,y=ev("(()=>{const r=document.querySelector('.actions kbd').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
  mark('点击交谈键帽')
  for t in ['mouseMoved','mousePressed','mouseReleased']:c('Input.dispatchMouseEvent',type=t,x=x,y=y,button='left',clickCount=1)
  first_line();shot('clicked')
  reload_gate()
  tap('e');first_line();shot('keyboard')
  reload_gate()
  # Feed a standard device to the real Astra reader. No game state is injected.
  ev("""(()=>{
   window.pad={index:0,id:'Xbox',mapping:'standard',axes:[0,0,0,0],connected:true,buttons:Array.from({length:17},(_,i)=>({pressed:i===12,value:i===12?1:0}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
  })()""")
  glyph('xb')
  ev("pad.id='054c DualSense'")
  glyph('ps')
  mark('模拟手柄按住确认')
  ev("pad.buttons[12].pressed=false;pad.buttons[0].pressed=true")
  time.sleep(.65);first_line();shot('held')
  ev("pad.buttons[0].pressed=false")
  tap();tap();phase('free')
  assert not ev("!!document.querySelector('.actions')")
  shot('finished')
  c('Page.stopScreencast');time.sleep(.25)
  (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
  assert not errors
  print('ACTIONS OK',flush=True)
  sys.exit(0)
 talk(10,11)
 before=ev('taikouInspect.current().person')
 tap('m');tap()
 shot('summons',1.35)
 after=ev('taikouInspect.current().person')
 assert (before['x'],before['y'])==(after['x'],after['y'])
 assert '选择去处' not in state()[2]
 def toggle():
  x,y=ev("(()=>{let r=document.querySelector('.quest button').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
  for t in ['mousePressed','mouseReleased']:c('Input.dispatchMouseEvent',type=t,x=x,y=y,button='left',clickCount=1)
  mark('点击任务签')
 toggle();shot('detail',1.3);toggle()
 if city:
  walk('w','y>=19');shot('bridge-north')
  walk('w','y>=37');shot('court')
  walk('w','y>=70');shot('keep')
 else:
  walk('w','y>=20');shot('court')
 walk('w','y>=91.65' if city else 'y>=31.0');shot('hall')
 talk(12,14)
 shot('return',1.2)
 turn()
 if city:
  shot('wait',1.2)
  walk('w','y<=70');shot('follow')
  walk('w','y<=50');shot('pause',2)
  assert '前田利家' in state()[2] and any(f'　{n} 步' in state()[2] for n in range(1,7)),state()
 walk('w','y<=9.82');turn()
 if '--mission' in sys.argv and not city:axis_walk('y',10.1,tolerance=.6)
 shot('bridge')
 talk(15,29)
 if '--mission' in sys.argv and not city:axis_walk('y',10.8,tolerance=.45)
 else:walk('w','y>=10.50')
 ready();shot('visitors')
 talk(30,35)
 time.sleep(1.5)
 talk(36,39)
 shot('neighbor')
 turn()
 if '--mission' in sys.argv and not city:axis_walk('y',6.65,tolerance=.5)
 else:walk('w','y<=6.92')
 talk(40,48)
 shot('free',1.35)
 turn();walk('w','y>=91.65' if city else 'y>=31.0')
 ready();tap('e');phase('topic');shot('topic',1.2)
 tap();shot('strategy',1.2)
 tap();shot('again',1.2)
 tap('Escape');shot('exit',1.1)
 turn()
 if '--mission' in sys.argv and not city:axis_walk('y',2.8,tolerance=.2)
 else:walk('w','y<=3.35')
 shot('street')
 # Leave margin for input latency on the long approach. Line up with the
 # east-facing doorway using movement inputs before crossing the threshold.
 if '--mission' in sys.argv and not city:axis_walk('x',-3.3)
 else:walk('d','x<=-3.3')
 for _ in range(10):
  north=ev('taikouInspect.current().person.y')
  if abs(north-2.8)<.24:break
  key('w' if north>2.8 else 's',.04)
 assert abs(ev('taikouInspect.current().person.y')-2.8)<.32
 if '--sortie' in sys.argv:axis_walk('x',-6.15,tolerance=.27,action='交谈')
 else:walk('d','x<=-7.15')
 ready();shot('home',.85)
 tap('e');phase('tutorial');tap('ArrowDown');shot('tutorial',1.3);tap();shot('decline',1.2);tap()
 phase('free');shot('rest',1.1);tap();shot('choice',1.1);tap();shot('night',1.1);tap()
 phase('visitor');shot('visitor',1.2);tap()
 phase('awake');shot('dawn',1.4);tap();shot('morning',1.3)
 if '--council' in sys.argv or '--mission' in sys.argv:
  # Continue the same uninterrupted first playthrough: awake at home, walk to
  # the hall, sit in the first council, propose, take a real mission, leave.
  assert ev("taikouInspect.current().location")=='自宅'
  axis_walk('x',-.44)
  axis_walk('y',31.35)
  assert ev("taikouInspect.current().location")=='御殿'
  wait_for("!!document.querySelector('.actions button')",12)
  assert ev("document.querySelector('.actions button span').textContent")=='入席',state()
  assert ev("document.querySelector('.actions strong').textContent")=='评定',state()
  shot('council-entrance',.55)
  tap('e');phase('dialogue');shot('council-greeting',.8)
  assert ev("document.querySelector('.agenda')!==null")
  assert '内政' in ev("document.querySelector('.agenda').innerText")
  assert '大方针' in ev("document.querySelector('.agenda').innerText")
  tap();phase('dialogue');shot('council-intro-offer',.7)
  assert '重臣' in ev("document.querySelector('#field').innerText")
  tap()
  for _ in range(13):
   if ev("Array.from(document.querySelectorAll('.answers button')).some(b=>b.textContent==='对方针进言')"):break
   assert ev("taikouInspect.current().phase")=='dialogue'
   tap();time.sleep(.14)
  assert ev("Array.from(document.querySelectorAll('.answers button')).map(b=>b.textContent).join('|')")=='对方针进言|不发一语'
  shot('council-ask',.7)
  tap();phase('dialogue');shot('council-proposal',.65)
  assert ev("Array.from(document.querySelectorAll('.answers button')).map(b=>b.textContent).join('|')")=='合战|计略|军备|关闭'
  tap('ArrowDown');tap('ArrowDown')
  assert ev("document.querySelector('.answers .current').textContent")=='军备'
  shot('council-proposal-armament',.55)
  tap();shot('council-proposal-made',.7)
  for _ in range(12):
   if ev("taikouInspect.current().phase")=='volunteer':break
   assert ev("taikouInspect.current().phase")=='dialogue'
   tap();time.sleep(.13)
  assert ev("!!document.querySelector('.mission-paper')")
  assert ev("document.querySelector('.agenda').innerText.includes('内政')")
  assert ev("document.querySelector('.mission-row.current').dataset.mission")=='sell-rice'
  assert ev("Array.from(document.querySelectorAll('.mission-row.unavailable')).length")==4
  assert ev("document.querySelector('.paper-button.primary').textContent")=='自荐卖出兵粮'
  shot('council-missions',.85)
  for _ in range(4):tap('ArrowUp')
  assert ev("document.querySelector('.mission-row.current').dataset.mission")=='develop-fields'
  assert ev("document.querySelector('.paper-button.primary').disabled")
  shot('council-missions-denied',.55)
  tap();assert ev("taikouInspect.current().phase")=='volunteer'
  assert '身份不足' in ev("document.querySelector('.mission-foot').innerText")
  shot('council-missions-denied-feedback',.45)
  for _ in range(4):tap('ArrowDown')
  assert ev("document.querySelector('.mission-row.current').dataset.mission")=='sell-rice'
  shot('council-missions-sell-rice',.45)
  tap();phase('dialogue');shot('council-grant-speech',.7)
  tap();phase('decree')
  assert ev("!!document.querySelector('.decree-paper')")
  shot('council-decree-hand',.85)
  tap('Space');assert ev("document.querySelector('.decree-paper').classList.contains('plain')")
  shot('council-decree-plain',.65)
  tap('Space');assert not ev("document.querySelector('.decree-paper').classList.contains('plain')")
  tap();phase('dialogue');shot('council-after-decree',.7)
  for _ in range(8):
   if ev("taikouInspect.current().phase")=='free':break
   assert ev("taikouInspect.current().phase")=='dialogue'
   tap();time.sleep(.15)
  phase('free');shot('council-complete',1.2)
  assert ev("document.querySelector('.quest')?.innerText.includes('前往清洲町')")
  assert ev("document.querySelector('.quest .detail')?.textContent.includes('领受的兵粮')")
  record=ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town")
  assert record['council']['status']=='adjourned'
  assert record['council']['assignments']['hideyoshi']['missionId']=='sell-rice'
  assert record['council']['assignments']['hideyoshi']['resources']['rice']==3000
  assert record['council']['assignments']['sassa']['missionId']=='restore-order'
  assert record['council']['assignments']['shibata']['missionId']=='develop-mine'
  assert record['people']['hideyoshi']['rice']==3000
  assert record['people']['hideyoshi']['money']==20
  assert record['council']['agenda']['policy']=='内政'
  assert record['council']['proposals'][-1]['adopted'] is False
  assert record['people']['shibata']['publicFunds']==3000
  assert record['people']['sassa']['publicFunds']==3000
  mark(['主命落卷',record['council']['assignments']])
  if '--mission' not in sys.argv:
   c('Page.stopScreencast');time.sleep(.25)
   (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
   (dst/'主命状态.json').write_text(json.dumps({'council':record['council'],'person':record['people']['hideyoshi']},ensure_ascii=False,indent=1),'utf8')
   # Reload through the normal A02 bookmark and regain the same task and place.
   c('Page.reload');wait_for("document.querySelector('#book')?.dataset.page==='A02'")
   tap();wait_for('!!window.taikouInspect');ready()
   shot('council-restored',1.1)
   assert ev("taikouInspect.current().person.id")=='hideyoshi'
   assert ev("taikouInspect.current().location")=='御殿'
   assert ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.council.status")=='adjourned'
   assert ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.council.assignments.hideyoshi.missionId")=='sell-rice'
   assert not errors,errors
   print('COUNCIL OK',flush=True)
   sys.exit(0)
  # --mission: continue the same live page. Walk to the castle gate and enter the existing large map.
  axis_walk('x',-.44)
  axis_walk('y',10.2)
  wait_for("document.querySelector('.actions button span')?.textContent==='出城'",12)
  shot('mission-gate',.6)
  tap('e')
  def journey(prefix,destination):
   wait_for("document.querySelector('iframe[data-ready]')?.dataset.ready==='1'",100)
   frame=c('Page.getFrameTree')['frameTree']['childFrames'][0]['frame']['id']
   context=c('Page.createIsolatedWorld',frameId=frame)['executionContextId']
   def inspect(expression):
    result=c('Runtime.evaluate',contextId=context,expression=expression,returnByValue=True)
    assert 'exceptionDetails' not in result,str(result)[:320]
    return result['result'].get('value')
   def click(selector):
    x,y=inspect("(()=>{const b=document.getElementById('"+selector+"'),r=b.getBoundingClientRect();if(b.disabled||getComputedStyle(b).visibility==='hidden')throw Error('disabled');return [r.x+r.width/2,r.y+r.height/2]})()")
    mark(['点击舆图',selector,x,y])
    c('Input.dispatchMouseEvent',type='mouseMoved',x=x,y=y)
    for t in ['mousePressed','mouseReleased']:c('Input.dispatchMouseEvent',type=t,x=x,y=y,button='left',clickCount=1)
   shot(prefix+'-before',1.0)
   assert inspect("document.getElementById('place').value")==str(destination)
   assert inspect("document.getElementById('enter').style.visibility")=='hidden'
   click('depart')
   if destination==206 and '--resume-trip' in sys.argv:
    wait_for("!!JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.trip?.position?.goal",15)
    tap('Space')
    wait_for("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.trip?.position?.paused",15)
    shot('paused',.6)
    before=ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.trip.elapsed")
    c('Page.reload')
    wait_for("document.querySelector('#book')?.dataset.page==='A02'",70)
    tap()
    wait_for("document.querySelector('iframe[data-ready]')?.dataset.ready==='1'",100)
    frame=c('Page.getFrameTree')['frameTree']['childFrames'][0]['frame']['id']
    context=c('Page.createIsolatedWorld',frameId=frame)['executionContextId']
    shot('paused-restored',1)
    assert ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.trip.elapsed")==before
    tap('Space')

   wait_for("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.trip?.position?.id==="+str(destination),90)
   shot(prefix+'-arrived',.6)
   assert inspect("document.getElementById('depart').getClientRects().length") == 0
   click('enter')
   wait_for("!document.querySelector('iframe') && taikouInspect.current().phase==='free'",30)
   time.sleep(.9)
  journey('mission-map',206)
  assert ev("taikouInspect.current().location")=='清洲町'
  assert ev("taikouInspect.current().person.rice")==3000
  shot('mission-town-arrived',.9)
  assert not ev("document.querySelector('.actions button')")
  axis_walk('y',-22.3)
  axis_walk('x',2)
  wait_for("document.querySelector('.actions button span')?.textContent==='卖粮'",12)
  shot('mission-at-rice-shop',.65)
  tap('e');phase('trade-menu');shot('mission-trade-menu',.8)
  assert ev("document.querySelector('#field').innerText.includes('今天有什么事呢')")
  tap();phase('trade-qty')
  wait_for("!!document.querySelector('#amountInput')")
  assert ev("document.querySelector('#amountInput').value")=='3'
  shot('mission-trade-qty',.75)
  if '--resume-trip' in sys.argv:
   for k in '1.5':
    c('Input.dispatchKeyEvent',type='keyDown',key=k,text=k)
    c('Input.dispatchKeyEvent',type='keyUp',key=k)
   tap('Enter');phase('trade-qty')
   wait_for("!!document.querySelector('.amount-error')")
   shot('invalid-qty')
   c('Input.dispatchKeyEvent',type='keyDown',key='3',text='3')
   c('Input.dispatchKeyEvent',type='keyUp',key='3')
  tap('Enter');wait_for("taikouInspect.current().phase==='trade-quote'",12)
  shot('mission-trade-quote',.75)
  tap();phase('trade-sold');shot('mission-trade-sold',.8)
  tap();phase('free');shot('mission-after-sale',1.0)
  record=ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town")
  assert record['people']['hideyoshi']['rice']==0
  assert record['people']['hideyoshi']['money']==1742
  assert record['council']['assignments']['hideyoshi']['progress']['gold']==1722
  assert ev("document.querySelector('.quest').innerText.includes('回清洲复命')")
  axis_walk('x',0)
  axis_walk('y',-12)
  wait_for("document.querySelector('.actions button span')?.textContent==='返回根据地'",12)
  shot('mission-town-exit',.6)
  tap('e')
  journey('mission-return',81)
  axis_walk('x',-.44)
  axis_walk('y',31.35)
  wait_for("document.querySelector('.actions button span')?.textContent==='复命'",12)
  shot('mission-report-gate',.65)
  tap('e');phase('report-ask');shot('mission-report-ask',.75)
  tap();phase('report-amount-ask');shot('mission-report-question',.75)
  tap();phase('report-amount')
  wait_for("!!document.querySelector('#amountInput')")
  assert ev("document.querySelector('#amountInput').value")=='0'
  for digit in '1722':
   mark(digit)
   c('Input.dispatchKeyEvent',type='keyDown',key=digit,code='Digit'+digit,text=digit,windowsVirtualKeyCode=ord(digit))
   c('Input.dispatchKeyEvent',type='keyUp',key=digit,code='Digit'+digit,windowsVirtualKeyCode=ord(digit))
  time.sleep(.25)
  assert ev("document.querySelector('#amountInput').value")=='1722'
  shot('mission-report-amount',.75)
  tap('Enter');wait_for("taikouInspect.current().phase==='report-confirm'",12)
  shot('mission-report-confirm',.75)
  tap();phase('report-ack');shot('mission-report-ack',.8)
  assert ev("taikouInspect.current().person.money")==20
  assert ev("taikouInspect.current().person.merit")==28
  tap();phase('report-praise');shot('mission-praise',.7)
  tap();phase('report-merit');shot('mission-merit',.7)
  for _ in range(10):
   if ev("taikouInspect.current().phase")=='free':break
   tap();time.sleep(.16)
  phase('free');shot('mission-complete',1.2)
  assert ev("document.querySelector('.quest')?.innerText.includes('自由行动')")
  record=ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town")
  assert record['council']['assignments']['hideyoshi']['status']=='completed'
  assert record['council']['assignments']['hideyoshi']['progress']['submitted']==1722
  assert record['council']['assignments']['hideyoshi']['progress']['reward']['merit']==28
  assert record['people']['hideyoshi']['rice']==0
  assert record['people']['hideyoshi']['money']==20
  assert record['people']['hideyoshi']['merit']==28
  world=ev("JSON.parse(JSON.parse(localStorage.getItem("+json.dumps(slot)+")).world)")
  assert world['people']['hideyoshi']['merit']==28 and world['people']['hideyoshi']['money']==20
  assert world['council']==record['council']
  mark(['复命完成',record['council']['assignments']['hideyoshi']])
  if '--sortie' in sys.argv:
   def route_home(action='回家'):
    axis_walk('x',-.44)
    axis_walk('y',2.8,tolerance=.21)
    axis_walk('x',-6.15,tolerance=.27,action=action)
   def to_lord():
    axis_walk('x',-.44)
    axis_walk('y',31.35)
   def proceed(action):
    wait_for("document.querySelector('.actions button span')?.textContent==="+json.dumps(action),8)
    mark(action)
    tap('e',.26)
   def speak(label):
    phase('dispatch')
    assert ev("document.querySelector('#kit').hidden")
    for i in range(12):
     if ev('taikouInspect.current().phase')!='dispatch':return
     mark([label,i,ev("document.querySelector('#field')?.innerText")])
     if i==0 or label=='war' and i==3:shot(label+str(i),.95)
     tap(delay=.78)
    raise AssertionError(label)
   route_home('歇息')
   proceed('歇息');phase('rest');shot('may-rest',.7);tap()
   speak('komaki');speak('shozui')
   wait_for("document.querySelector('.quest')?.innerText.includes('听取来意')",20)
   axis_walk('x',-5.65);proceed('交谈');speak('may-wake')
   to_lord();proceed('入席');speak('may-review')
   phase('volunteer');shot('may-offers',1.2)
   assert ev("document.querySelector('.mission-row:last-child').getBoundingClientRect().bottom<=document.querySelector('.mission-foot').getBoundingClientRect().top+1")
   tap();speak('may-issued')
   phase('decree');shot('may-order',1);tap();speak('may-dismiss')
   axis_walk('x',-.44);axis_walk('y',2.8,tolerance=.21);axis_walk('x',1.1)
   proceed('修业');speak('study')
   shot('drill',1.7);speak('learned')
   to_lord();proceed('复命');speak('failed')
   route_home();proceed('回家');axis_walk('x',-5.65);proceed('交谈');speak('alert')
   axis_walk('x',-2.65);shot('nene',.6);proceed('交谈');speak('promise')
   to_lord();proceed('入席');speak('war')
   route_home();proceed('回家');axis_walk('x',-5.65);proceed('交谈');speak('summons')
   axis_walk('x',-6.15,tolerance=.27,action='披甲');proceed('披甲');shot('armour',1)
   axis_walk('x',-.44);axis_walk('y',10.2)
   shot('muster',1.2);proceed('随军出阵')
   phase('travel');wait_for("document.querySelector('iframe')?.dataset.ready==='1'",90)
   shot('march',3)
   assert not errors,errors
   wait_for("taikouInspect.current().location==='热田'",135)
   shot('atsuta',1)
   save=ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+"))")
   world=json.loads(save['world'])
   assert world['units']['oda']['at']=='atsuta' and any(o['issuer']=='nobunaga' and o['to']=='atsuta' and o['state']=='completed' for o in world['orders'])
   assert world['people']['hideyoshi']['money']==20 and world['people']['hideyoshi']['merit']==28
   (dst/'出阵状态.json').write_text(json.dumps(world,ensure_ascii=False,indent=1),'utf8')
   if '--contact' in sys.argv:
    def bookmark():
     return ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+"))")
    def save_world():
     return json.loads(bookmark()['world'])
    stage="document.querySelector('#field').dataset.stage"
    (dst/'热田存档.json').write_text(json.dumps(bookmark(),ensure_ascii=False),'utf8')
    for step in ['halt','news','zen','naka','contact']:
     wait_for(stage+"==="+json.dumps(step),100)
     for seq in range(5):
      if ev(stage)!=step:break
      shot(step+str(seq),.7)
      tap(delay=.7)
     assert ev(stage)!=step
     if step in ('news','zen','naka'):shot('march-'+step,2.5)
    host="document.querySelector('#ow-theater')"
    wait_for("!"+host+".hidden",90)
    shot('front',1)
    assert not errors,errors
    def mouse(button,down):
     mark([button,down])
     c('Input.dispatchMouseEvent',type='mousePressed' if down else 'mouseReleased',x=634,y=372,button=button,clickCount=1)
    def button(k,down):
     mark([k,down])
     c('Input.dispatchKeyEvent',type='keyDown' if down else 'keyUp',key=k.lower(),code='Key'+k)
    mouse('middle',True);mouse('middle',False)
    button('W',True);time.sleep(2);mouse('left',True);time.sleep(1.1);button('W',False)
    shot('strike',1)
    menu=host+".querySelector('.court')"
    for j in range(16):
     if ev(host+".hidden || !"+menu+".hidden"):break
     mouse('left',False);mouse('left',True)
     time.sleep(.6)
     if j in [4,10]:shot('combat'+str(j))
    mouse('left',False)
    if ev("!"+host+".hidden && "+menu+".hidden"):
     tap('Escape',.8)
     if ev(menu+".innerText.includes('收队')"):
      shot('commands')
      tap('ArrowUp',.4);tap()
    wait_for(host+".hidden || "+menu+".innerText.includes('返回军阵')",60)
    manual=not ev(host+".hidden")
    if manual:
     shot('outcome',1)
     tap(delay=.8)
    wait_for(host+".hidden",15)
    shot('regroup',1)
    settled=save_world()
    assert settled['field'] is None
    fight=settled['skirmishes'][settled['council']['dispatch']['battle']]
    result=fight['personal']['hideyoshi']
    assert result['bodies'][0]=='hideyoshi'
    if not fight['round']:assert set(fight['physical'])==set(result['bodies'])
    else:
     assert not fight['physical'] and len(fight['wounded'])==len(set(fight['wounded']))
     assert set(fight['fieldCommands'])==set(fight['units'])
    if not manual:
     assert result['outcome'] in ('负伤','击退','收队')
     wait_for("['frontNews','reportBattle'].includes("+stage+")",150)
     if ev(stage)=='frontNews':
      assert save_world()['skirmishes'][fight['id']]['status']=='active'
      shot('frontNews')
      tap(delay=.7)
      wait_for(stage+"==='reportBattle'",150)
     end=save_world()['skirmishes'][fight['id']]
     assert end['status']=='ended' and end['round']>0
     shot('battleReport')
    assert len(result['bodies'])==len(set(result['bodies']))>6
    for unit in fight['units']:
     rows=settled['companies'][unit]
     assert 1<=len(rows)<=5 and all(c['arm'] and c['leader'] in c['members'] for c in rows)
    assert settled['companies']['oda'][1]['leader']=='hideyoshi'
    credited=any(d['skirmish']==fight['id'] for d in settled['people']['hideyoshi'].get('deeds',[]))
    assert settled['people']['hideyoshi']['money']==20 and settled['people']['hideyoshi']['merit']==28+int(credited)
    (dst/'接战状态.json').write_text(json.dumps(settled,ensure_ascii=False,indent=1),'utf8')
    print('CONTACT OK',result,flush=True)
   c('Page.stopScreencast');time.sleep(.25)
   (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
   assert not errors,errors
   print('SORTIE OK',flush=True)
   sys.exit(0)
  c('Page.stopScreencast');time.sleep(.25)
  (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
  (dst/'主命状态.json').write_text(json.dumps({'council':record['council'],'person':record['people']['hideyoshi']},ensure_ascii=False,indent=1),'utf8')
  # Final save/load check without covering it as part of the continuous recording.
  c('Page.reload');wait_for("document.querySelector('#book')?.dataset.page==='A02'")
  tap();wait_for('!!window.taikouInspect');phase('free')
  shot('mission-restored',1.0)
  assert ev("taikouInspect.current().person.money")==20
  assert ev("taikouInspect.current().person.merit")==28
  assert ev("document.querySelector('.quest').innerText.includes('自由行动')")
  assert ev("JSON.parse(localStorage.getItem("+json.dumps(slot)+")).town.council.assignments.hideyoshi.status")=='completed'
  assert not errors,errors
  print('MISSION OK',flush=True)
  sys.exit(0)
 mark(ev('taikouInspect.sound()'))
 c('Page.stopScreencast');time.sleep(.2)
 (dst/'timing.json').write_text(json.dumps([start,time.time(),frames]))
 viewport(1093,866)
 viewport(1600,690)
 viewport(1280,720)
 batch=ev("['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi'].map(id=>{if(!taikouInspect.take(id))throw Error(id);return taikouInspect.current()})")
 assert len(set(p['time'] for p in batch))==1
 assert [p['person']['id'] for p in batch]==['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi']
 assert all('想向宁宁提亲' not in p['person']['facts'] for p in batch[:3])
 assert '想向宁宁提亲' in batch[3]['person']['facts']
 mark(batch)
 original=ev("localStorage.getItem('"+slot+"')")
 for i,k in enumerate(['nobunaga','maeda_toshiie','mori_shinsuke','hideyoshi']):
  assert ev("taikouInspect.take('"+k+"')")
  time.sleep(.6)
  shot('dev'+str(i))
  mark(ev('taikouInspect.current()'))
 assert ev("localStorage.getItem('"+slot+"')")==original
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
 # Ask this isolated browser to close its own renderers and audio session first.
 if proc.poll() is None:
  try:
   if 'sock' in locals():
    sock.send(json.dumps({'id':-2,'method':'Browser.close'}))
   else:proc.terminate()
   proc.wait(timeout=10)
  except (subprocess.TimeoutExpired,OSError,websocket.WebSocketException):
   if proc.poll() is None:proc.terminate()
   proc.wait(timeout=90)
 prof.cleanup()

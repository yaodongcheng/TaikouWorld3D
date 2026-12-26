"""Offline regression for the delivered file. Requires Chrome and websocket-client."""
from pathlib import Path
import tempfile,subprocess,shutil,time,json,websocket,urllib.request,os
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--candidate', action='store_true')
src=Path(__file__).resolve().parents[1]/('candidate' if parser.parse_args().candidate else 'release')/'index.html'
chrome=os.environ.get('CHROME_PATH') or shutil.which('google-chrome') or shutil.which('chromium') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
if not __debug__: raise RuntimeError('Run this test without -O')
with tempfile.TemporaryDirectory(prefix='tk-offline-',ignore_cleanup_errors=True) as td:
 home=Path(td); out=home/'index.html';shutil.copyfile(src,out)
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
  c('Runtime.enable');c('Network.enable');c('Network.setCacheDisabled',cacheDisabled=True)
  c('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
  size(1056,594)
  c('Page.navigate',url=out.as_uri())
  def town(n):
   if n is not None:ev("location.hash='town=%d'"%n)
   for k in range(130):
    state=ev("[document.body?.dataset.town,document.getElementById('loading')?.textContent?.slice(0,90)]")
    if state[0]==str(n or 0):return
    if errors or '失败' in str(state):break
    time.sleep(.045)
   raise Exception((n,state,errors))
  town(None)
  size(576,324)
  def snap(sel):
   return ev("""(async()=>{
     const el=document.querySelector('"""+sel+"""')
     if(!el)throw Error('missing element')
     el.click()
     return await new Promise(resolve=>requestAnimationFrame(()=>{
      const cv=document.querySelector('#view'),gl=cv.getContext('webgl2')
      const pix=new Uint8Array(cv.width*cv.height*4)
      gl.readPixels(0,0,cv.width,cv.height,gl.RGBA,gl.UNSIGNED_BYTE,pix)
      let v=0, a=0,b=0,k=0;for(let i=0;i<pix.length;i+=52){
       v=Math.imul(v^pix[i],16777619);a+=pix[i];b+=pix[i]**2;k++
      }
      resolve([v,Math.round(Math.sqrt(b/k-(a/k)**2)),gl.getError()])
     }))
   })()""")
  ev("document.querySelector('#shelf').click()")
  assert ev("document.querySelectorAll('#cards button').length")==39
  ev("let find=document.querySelector('#searchTown');find.value='155';find.dispatchEvent(new Event('input'));document.querySelector('#cards button').click()")
  assert ev("location.hash")== '#town=155'
  town(155)
  ev("document.querySelector('#next').click()")
  assert ev("location.hash")== '#town=0'
  town(0)
  print('ID search and wrap',ev("document.body.dataset.town"),flush=True)
  size(1056,594)
  ev("document.querySelector('#compare').click()")
  ev("document.querySelector('#source').decode().then(()=>true)")
  assert ev("document.querySelector('#source').naturalWidth")==640
  ev("document.querySelector('#compare').click()")
  def alignment():
   state=ev("""(async()=>{
     const q=s=>document.querySelector(s), cv=q('#view'), r=q('#source'), s=q('#split')
     if(q('#wipe').hidden)q('#compare').click()
     await r.decode()
     const box=e=>['x','y','width','height'].map(k=>e.getBoundingClientRect()[k])
     const [x,,w]=box(cv)
     const delta=[0,10,25,50,53,65,75,90,100].map(i=>{
       s.value=i;s.dispatchEvent(new Event('input'))
       return q('#divider').getBoundingClientRect().x-x-w*i/100
     })
     const result=[box(cv),box(r),delta,r.naturalWidth,r.naturalHeight]
     q('#compare').click()
     return result
   })()""")
   canvas,source,delta,w,h=state
   assert canvas==source and canvas[2]>0 and (w,h)==(640,360) and max(map(abs,delta))<.025,state

  # Registration of the painted rail is a separate regression from CSS alignment.
  # Compare a contiguous edge in a raw framebuffer to surveyed DDS coordinates.
  def bridge():
   marks=[[935,716],[945,712],[953,705],[966,694],[980,686],[990,680],[1000,674],
          [1010,668],[1018,664],[1024,659],[1090,639],[1110,634],[1185,620]]
   results=ev("""(async()=>{
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const cv=document.querySelector('#view'),gl=cv.getContext('webgl2')
     if(cv.width!==1920||cv.height!==1080)throw Error('Need native 1080p')
     const pix=new Uint8Array(1920*1080*4)
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pix)
     function timber(x,y){
       let r=0,g=0,b=0
       for(let j=x-1;j<=x+1;j++){
         let off=4*(1920*(1079-y)+j)
         r+=pix[off];g+=pix[off+1];b+=pix[off+2]
       }
       // Red-blue chromaticity is more stable than a fixed RGB gap in shade.
       return r>b*1.405&&r>g&&g>b&&g<474&&b<351
     }
     return """+json.dumps(marks)+""".map(([x,y])=>{
       for(let i=y-24;i<y+24;i++){
         if(!timber(x,i-1)&&[0,1,2,3,4,5].every(k=>timber(x,i+k)))return i
       }
       return null
     })
   })()""")
   for (x,y),actual in zip(marks,results,strict=True):
    assert actual is not None and abs(y-actual)<=4,('001 upper rail x, expected, actual',x,y,actual)
   offsets=[v-y for (_,y),v in zip(marks,results)]
   assert abs(sum(offsets))<=1.5*len(offsets) and sum(abs(d)>3 for d in offsets)<=1,offsets
   print('001 upper rail offsets in native pixels',offsets,flush=True)
   # Independent lower edges of the gaps above the middle handrail.
   mid=[[987,795],[1000,782],[1033,751],[1090,709],[1110,697],[1120,691]]
   lower=ev("""(async()=>{
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const gl=document.querySelector('#view').getContext('webgl2')
     const pix=new Uint8Array(1920*1080*4)
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pix)
     return """+json.dumps(mid)+""".map(([x,y])=>{
       function edge(row){
         let b=0,g=0,r=0
         for(let j=x-1;j<=x+1;j++){
           const off=4*(1920*(1079-row)+j)
           r+=pix[off];g+=pix[off+1];b+=pix[off+2]
         }
         return g<360&&r>b*1.2
       }
       for(let k=y-14;k<y+14;k++){
         if(!edge(k-1)&&[0,1,2].every(i=>edge(k+i)))return k
       }
       return null
     })
   })()""")
   for (x,y),v in zip(mid,lower,strict=True):
    assert v is not None and abs(y-v)<=4,('001 middle rail x, expected, actual',x,y,v)
   print('001 middle rail offsets in native pixels',[v-y for (_,y),v in zip(mid,lower)],flush=True)

  town(1)
  for w,h,scale in [(1157,792,1),(1157,904,1),(1430,682,1.25),(412,915,2),(1920,1080,1)]:
   c('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=scale,mobile=False)
   alignment()
  bridge()
  def gate():
   # Starting row of the white plaster band under the rafter tails, read
   # from the 1920x1080 source. Ignore the much thinner painted tile border.
   marks=[[997,346],[1027,344],[1060,343],[1081,342],[1094,341],
          [1157,338],[1174,338],[1197,336],[1215,336],[1235,334],[1263,333]]
   coords=ev("""(async()=>{
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const gl=document.querySelector('#view').getContext('webgl2')
     const band=new Uint8Array(1920*92*4)
     gl.readPixels(0,1080-403,1920,92,gl.RGBA,gl.UNSIGNED_BYTE,band)
     return """+json.dumps(marks)+""".map(([x])=>{
       let run=0
       for(let y=311;y<403;y++){
         let v=0
         for(let j=x-2;j<=x+2;j++){
           const k=4*(1920*(402-y)+j)
           v+=Math.round(.299*band[k]+.587*band[k+1]+.114*band[k+2])
         }
         run=v>930?run+1:0
         if(run===30)return y-29
       }
       return null
     })
   })()""")
   for (x,y),v in zip(marks,coords,strict=True):
    assert v is not None and abs(y-v)<=4,('001 gate plaster x, expected, actual',x,y,v)
   print('001 gate offsets in native pixels',[v-y for (_,y),v in zip(marks,coords)],flush=True)
  gate()
  def gable():
   # Surveyed on the native DDS. A sustained dark transition separates
   # the lit cap ends and sky from the slate ridge in the morning light.
   west=[145,133,121,111,96,83,69,52,48,59]
   east=[49,62,71,80,87,94,99,107,113,119,124,130,137,142,149,154,
         157,162,168,173,178,183,187,193,198,203,208,212,217,222,227,231,236]
   expected=west+east
   coords=ev("""(async()=>{
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const gl=document.querySelector('#view').getContext('webgl2')
     const band=new Uint8Array(441*258*4)
     gl.readPixels(245,1080-258,441,258,gl.RGBA,gl.UNSIGNED_BYTE,band)
     return Array.from({length:43},(_,j)=>{
       const dark=new Uint8Array(258)
       for(let y=0;y<258;y++){
         let sum=0
         for(let x=3+j*10;x<=7+j*10;x++){
           const i=4*((257-y)*441+x)
           sum+=band[i]+band[i+1]+band[i+2]
         }
         dark[y]=sum<157*15
       }
       for(let y=10;y<247;y++){
         if(dark[y]&&dark.subarray(y,y+7).reduce((a,b)=>a+b)>=5)return y
       }
       return null
     })
   })()""")
   for j,(v,y) in enumerate(zip(coords,expected,strict=True)):
    assert v is not None and abs(v-y)<=4,('001 ridge x, expected, actual',250+10*j,y,v)
   print('001 ridge offsets in native pixels',[v-y for v,y in zip(coords,expected)],flush=True)
  gable()
  def crossing(town_id):
   # The upper, middle and lower timbers at the moat. Positive differences
   # locate the transition from the sunlit top to the front face.
   marks=[[815,705,780,873],[1020,707,780,875],[1280,709,783,879],
          [1660,710,788,883],[1884,710,790,886]]
   if town_id==5:
    # The harbour rail is pale wood above blue water. Record the upper edges
    # for the left, centre and right spans in the original 1920x1080 DDS.
    marks=[[50,601,684,767],[355,611,704,792],[615,620,718,811],
           [780,621,727,824],[1300,643,759,864],[1610,656,772,888],
           [1911,667,789,910]]
   results=ev("""(async()=>{
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const cv=document.querySelector('#view'),gl=cv.getContext('webgl2')
     if(cv.width!==1920||cv.height!==1080)throw Error('Need native 1080p')
     const pix=new Uint8Array(1920*1080*4)
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pix)
     function light(x,y){
       let sum=0
       for(let j=x-6;j<=x+6;j++){
         const i=4*((1079-y)*1920+j)
         sum+=pix[i]*.24+pix[i+1]*.64+pix[i+2]*.12
       }
       return sum/13
     }
     function wood(x,y){
       let r=0,g=0,b=0
       for(let j=x-4;j<=x+4;j++){
         const i=4*((1079-y)*1920+j)
         r+=pix[i];g+=pix[i+1];b+=pix[i+2]
       }
       return r>b+16*9&&r>g+2*9
     }
     const harbour="""+json.dumps(town_id==5)+"""
     return """+json.dumps(marks)+""".map(([x,...targets])=>targets.map(y=>{
       if(harbour){
         for(let i=y-12;i<=y+12;i++){
           if(!wood(x,i-1)&&Array.from({length:10},(_,k)=>wood(x,i+k)).every(Boolean))return i
         }
         return null
       }
       let status=null,peak=18
       for(let i=y-12;i<=y+12;i++){
         const strength=light(x,i-1)-light(x,i)
         if(strength>peak){peak=strength;status=i}
       }
       return status
     }))
   })()""")
   offsets=[]
   for (x,*expected),actual in zip(marks,results,strict=True):
    for y,v in zip(expected,actual,strict=True):
     assert v is not None and abs(y-v)<=4,(town_id,'rail x, expected, actual',x,y,v)
     offsets.append(v-y)
   print(town_id,'three rail offsets in native pixels',offsets,flush=True)
  for entry in [2,5]:
   town(entry)
   crossing(entry)
  # Measured green-channel transitions on the two near rails of the east bridge.
  # The paired caps and distant guard silhouettes are outside these clear runs.
  def suspended_edges(label,radius,threshold,marks):
   sample=f"const radius={radius},threshold={threshold};"
   edges=ev("""(async()=>{"""+sample+"""
    document.querySelector('#nav button:nth-child(2)').click()
    await new Promise(res=>requestAnimationFrame(res))
    const cv=document.querySelector('#view'),gl=cv.getContext('webgl2')
    if(cv.width!==1920||cv.height!==1080)throw Error('Need native 1080p')
    const pixels=new Uint8Array(1920*1080*4)
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    function timber(x,y){
       let g=0
       for(let j=x-radius;j<=x+radius;j++)g+=pixels[4*((1079-y)*1920+j)+1]
       return g<threshold*(2*radius+1)
    }
    return """+json.dumps(marks)+""".map(([x,...targets])=>targets.map(y=>{
       for(let i=y-9;i<=y+9;i++){
         if(!timber(x,i-1)&&[0,1,2,3].every(k=>timber(x,i+k)))return i
       }
       return null
    }))
   })()""")
   offsets=[]
   for (x,*targets),row in zip(marks,edges,strict=True):
    for y,actual in zip(targets,row,strict=True):
     assert actual is not None and abs(actual-y)<=4,(label,x,y,actual)
     offsets.append(actual-y)
   print(label,'offsets in native pixels',offsets,flush=True)
  town(16)
  suspended_edges('016 upper and middle rail',3,99,[[450,659],[485,571,649],[515,568,642],[606,557,620],[641,612],
          [679,550,603],[733,544,591],[758,541,587],[826,570],[884,559],[935,550]])
  town(33)
  # Upper edge of the main suspension cable in TOWN 33/000.dds, measured
  # with the same 3-pixel green threshold used on the unscaled camera image.
  suspended_edges('033 main cable',1,194,
    [[656,118],[671,144],[686,170],[701,194],[716,221],[731,241],[746,263],
     [761,285],[776,302],[791,322],[806,342],[837,377],[852,391],[867,408],[882,419]])
  def outline(scene, title, axis, start, step, lo, hi, cutoff, expected):
   # First sustained dark edge in a fixed band, measured at native resolution
   # on the supplied DDS. An interior sample alone cannot establish alignment.
   town(scene)
   params=json.dumps([axis,start,step,lo,hi,cutoff,len(expected)])
   hits=ev("""(async()=>{
     const [axis,start,step,lo,hi,cutoff,count]="""+params+"""
     document.querySelector('#nav button:nth-child(2)').click()
     await new Promise(res=>requestAnimationFrame(res))
     const gl=document.querySelector('#view').getContext('webgl2')
     const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
     if(w!==1920||h!==1080)throw Error('Native frame required')
     const pixels=new Uint8Array(w*h*4)
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     return Array.from({length:count},(_,j)=>{
       let run=0
       for(let v=lo;v<hi;v++){
         let total=0
         for(let u=start+j*step-2;u<=start+j*step+2;u++){
           const x=axis==='y'?u:v,y=axis==='y'?v:u,i=4*((h-1-y)*w+x)
           total+=pixels[i]+pixels[i+1]+pixels[i+2]
         }
         run=total<15*cutoff?run+1:0
         if(run===4)return v-3
       }
       return null
     })
   })()""")
   for j,(v,target) in enumerate(zip(hits,expected,strict=True)):
    assert v is not None and abs(v-target)<=4,(scene,title,start+step*j,target,v)
   print(title,'offsets in native pixels',[v-t for v,t in zip(hits,expected)],flush=True)
  # 011. Upper timber from the left edge to the first lashing and the shaft
  # of the nearest post, below its light-coloured sharpened point.
  outline(11,'011 upper fence','y',4,10,162,394,140,
          [204,212,219,224,231,243,247,260,266,271,281,287,295])
  outline(11,'011 stake','x',197,9,110,216,168,
          [134,131,131,130,133,134,134,136,136])
  # 038. The return rail spans the opening up to the corner of the gable.
  outline(38,'038 porch','y',1400,10,497,583,102,
          [532,533,533,533,533,533,533,533,534,534,534,534,534,534,535])
  outline(38,'038 first palm','x',31,10,810,944,137,
          [893,890,886,884,880,878,876,873,871,868,866])
  size(512,288)
  hashes=set();low=[];frames=0
  for k in range(39):
   town(k)
   alignment()
   sums=[]
   for j in [2,1,3,4,5,6]:
    h,s,e=snap('#nav button:nth-child(%d)'%j)
    assert e==0,(k,j,e)
    if s<12:low.append((k,j,s))
    sums.append(h);frames+=1
   assert len(set(sums))==6,('Duplicate camera',k,sums)
   hashes.add(sums[0])
   for v in range(1,4):
    town(k+v*39)
    alignment()
    h,s,e=snap('#nav button:nth-child(2)')
    assert e==0 and s>5,(k,v,s,e)
    hashes.add(h);frames+=1
   if k%10==0:print('views',k,frames,flush=True)
  print('Wipe registration: 156 towns x 9 positions and 5 viewport/DPR cases passed')
  print('Distinct renders',len(hashes),'frames',frames,'low variation',low,flush=True)
  assert len(hashes)==156 and not errors and not low
  town(0)
  v=snap('#am')[0]
  assert v!=snap('#pm')[0]
  assert v==snap('#am')[0]
  assert v!=snap('#fx')[0]
  assert v==snap('#fx')[0]
  assert not [u for u in reqs if u!=out.as_uri() and not u.startswith(('data:','blob:'))]
  print('Sun and FX return to baseline. Offline pass.',flush=True)
  c('Page.navigate',url=out.as_uri()+'?compare=53#town=1')
  for _ in range(160):
   if ev("document.body?.dataset.town==='1'&&!document.querySelector('#wipe').hidden"):break
   time.sleep(.05)
  assert ev("!document.querySelector('#wipe').hidden&&document.querySelector('#split').valueAsNumber===53")
  ev("document.querySelector('#source').decode().then(()=>true)")
  ev("document.querySelector('#split').value=53.125;document.querySelector('#split').dispatchEvent(new Event('input'))")
  assert ev("document.querySelector('#wipe').style.getPropertyValue('--split')")== '53.125%'
  alignment()
  assert not errors,errors
  print('Direct comparison link and fractional wipe passed.',flush=True)
  extra=out.as_uri()+'?compare=53'
  external=[u for u in reqs if u.split('#')[0] not in (out.as_uri(),extra) and not u.startswith(('data:','blob:'))]
  assert not external,external
  print('Network',len(external),'errors',errors,flush=True)
 finally:
  if sock:
   try:sock.send(json.dumps(dict(id=5000,method='Browser.close')));sock.close()
   except:pass
  try:proc.wait(timeout=3)
  except subprocess.TimeoutExpired:proc.terminate();proc.wait(timeout=5)
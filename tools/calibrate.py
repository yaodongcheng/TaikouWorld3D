"""Estimate pigments shared by all four editions of a layout.

Use after editing a town, e.g. python -I -B tools/calibrate.py 27 --write.
Without --write, only print estimated errors. Follow with a full candidate
and independent checks. This tool never edits the quality contract or builds
a distribution. Chrome runs offline against a disposable instrumented page.
"""
from pathlib import Path
import argparse, contextlib, os, sys, tempfile, subprocess, shutil, time, json
import websocket, urllib.request, base64, io, re
import numpy as np
import cv2
from PIL import Image
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('layouts',nargs='+',type=int,choices=range(1,39))
parser.add_argument('--sources',type=Path,default=Path('E:/taikou5/TaikouImage/TOWN'))
parser.add_argument('--write',action='store_true',help='Replace pigment entries for these layouts only')
args=parser.parse_args()
targets=sorted(set(args.layouts))
args.sources=args.sources.resolve()
book=root/'assets/town/pigments.json'
before=book.read_bytes()
sheets=json.loads(before)
build=root/'tools/build.py'
src=root/'dist/index.html'
keys_by_layout={}
hand_finished={}
with tempfile.TemporaryDirectory(prefix='tk-materials-',ignore_cleanup_errors=True) as td:
 home=Path(td)
 out=home/'index.html'
 def compile_preview():
  # Reuse unchanged meshes only to accelerate preview startup.
  old=json.loads(re.search(r'const towns=(.*?);\s*let current=',src.read_text('utf-8'),re.S)[1]) if src.is_file() else None
  sys.path.insert(0,str(build.parent))
  with contextlib.redirect_stdout(io.StringIO()):
   import build as compiler
   d=vars(compiler)
   d['pigments']={}
   generate=d['capture']
   def capture(i):
    if i not in targets and old:
     return {k:old[i][k] for k in ('model','objects','count','cameras','loftDeltas') if k in old[i]}
    record=generate(i)
    if i in targets:
     colors=list(d['tones'])
     hand_finished[i]={j for j,g in enumerate(d['groups']) if g[1].startswith('finished:')}
     keys_by_layout[i]=[d['pigment_key'](g,colors) for g in d['groups']]
    return record
   d['capture']=capture
   out.write_bytes(d['render_page']())
  return d['surfaces']
 sys.argv=[str(build)]
 names=compile_preview()
 page=out.read_text('utf8')
 page=page.replace('function v(x,y,z){',"""const codes=new Map(),indices=new Float32Array(840000);let code=0;
function paletteKey(g,m,t){
 if(!g||[4,10,15,16,17,20,21].includes(m))return '';
 const tone=m===11?((t&0xe0e0e0)>>>5):0;
 return g+','+m+','+tone
}
function mark(g,m,t){
 const key=paletteKey(g,m,t);
 if(!key)return 0;
 if(!codes.has(key))codes.set(key,codes.size+1);
 return codes.get(key)
}
function v(x,y,z){
 indices[nv]=code;""")
 page=page.replace('paint=(mat<<24)|colors[rows[i+2]];','paint=(mat<<24)|colors[rows[i+2]];code=mark(rows[i],mat,paint);')
 page=page.replace('let current=-1','const paletteBuffer=gl.createBuffer();let current=-1')
 page=page.replace('vertices=bytes=coarse=fine=null;',"""vertices=bytes=coarse=fine=null;
 gl.bindBuffer(gl.ARRAY_BUFFER,paletteBuffer);gl.bufferData(gl.ARRAY_BUFFER,indices.subarray(0,nv),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,4,0);
 window.keys=Array.from(codes.keys());""")
 page=page.replace('out vec3 world;out vec4 pigment;', 'layout(location=2)in float indexCode;flat out float ident;out vec3 world;out vec4 pigment;')
 page=page.replace('world=p;pigment=ink;', 'ident=indexCode;world=p;pigment=ink;')
 page=page.replace('in vec3 world;in vec4 pigment;', 'flat in float ident;uniform int probeMode;in vec3 world;in vec4 pigment;')
 page=page.replace('vec2 uv=(a.z>=',"""if(probeMode==1){int tag=int(ident+.5); col=vec4(float(tag&255),float((tag>>8)&255),float((tag*71)&255),255.)/255.;return;}
 vec2 uv=(a.z>=""")
 page=page.replace('vec3 albedo=pow','if(probeMode==2)color*=.707;vec3 albedo=pow')
 page=page.replace('const loc=k=>gl.getUniformLocation(stage,k)',"window.inspectMaterial=value=>{gl.useProgram(stage);gl.uniform1i(gl.getUniformLocation(stage,'probeMode'),value)};const loc=k=>gl.getUniformLocation(stage,k)")
 out.write_text(page,'utf-8')
 prof=home/'chrome'
 proc=subprocess.Popen([os.getenv('CHROME_PATH') or shutil.which('chromium') or r'C:\Program Files\Google\Chrome\Application\chrome.exe','--headless','--no-first-run','--no-default-browser-check','--disable-background-networking','--window-size=1000,650','--remote-debugging-port=0','--user-data-dir='+str(prof),'about:blank'],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
  size(960,540)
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
  def shot(mode):
   raw=ev("""(async()=>{
    inspectMaterial(%d)
    document.querySelector('#nav button:nth-child(2)').click()
    return await new Promise(resolve=>requestAnimationFrame(()=>resolve(document.querySelector('canvas').toDataURL('image/png').split(',')[1])))
   })()"""%mode)
   return cv2.imdecode(np.frombuffer(base64.b64decode(raw),np.uint8),1)[:,:,::-1].astype('float32')
  for k in targets:
   town(k)
   keys=['']+ev('window.keys')
   q=shot(1).astype('int32')
   labels=q[:,:,0]+q[:,:,1]*256
   labels[(q[:,:,2]!=((labels*71)&255))|(labels>=len(keys))]=0
   checks=np.bincount(labels.ravel())
   # Keep finished assemblies out of both the printed estimate and the book.
   editable=np.array([False]+[int(key.split(',',1)[0]) not in hand_finished[k] for key in keys[1:]])
   m=editable[labels]
   mask=(checks[labels]>=85)&m
   block=labels[mask]
   if not mask.any():raise ValueError('No material IDs measured')
   fit=[]
   original=[]
   slope=[]
   # The first render measures colour under the real sun. Varying only
   # reflectance in the second gives the response of the same lit surface.
   for n in range(k,156,39):
    town(n)
    mid=shot(0)
    low=shot(2)
    with Image.open(args.sources/str(n)/'000.dds') as image:
     if image.size!=(1920,1080):raise ValueError(f'Invalid dimensions for {n}')
     ref=np.asarray(image.convert('RGB'))
    target=cv2.resize(ref,(mid.shape[1],mid.shape[0]),interpolation=cv2.INTER_AREA).astype('float32')
    s=np.clip((mid-low)/.293,0,273)
    z=target-mid
    original.append(z);slope.append(s)
    steps=np.zeros((len(keys),3))
    for channel in range(3):
     x=s[mask,channel];y=z[mask,channel]
     d=np.zeros(len(keys))
     for j in range(4):
      weight=1/(abs(y-x*d[block])+14.)
      d=np.bincount(block,weight*x*y,minlength=len(keys))/(np.bincount(block,weight*x*x,minlength=len(keys))+39000.)
     steps[:,channel]=d
    fit.append(steps)
   fit=np.asarray(fit)
   # Downweight inconsistent responses across the four lights. No sample
   # includes a screen coordinate in the saved model or the material key.
   med=np.median(fit,axis=0)
   weight=np.maximum(0.,1.-2.4*np.abs(fit-med).mean(0))
   gain=med*weight
   gain=np.clip((gain*.843+gain.mean(axis=1,keepdims=True)*.157)*.89,-.275,.31)
   gain=np.rint(gain*100).astype('int32')
   gain[abs(gain).max(axis=1)<4]=0
   delta={key:list(map(int,gain[i])) for i,key in enumerate(keys) if i and np.any(gain[i])}
   diffs=[]
   for z,s in zip(original,slope):
    test=z-s*(gain[labels]*.01)
    diffs.append([round(float(abs(m).mean()),2) for m in [z,test]])
   sheet={}
   for key,t in delta.items():
    group,material,bucket=map(int,key.split(','))
    assert group not in hand_finished[k]
    sheetslot=sheet.setdefault(keys_by_layout[k][group],{})
    sheetslot[names[material],bucket]=t
   sheets[str(k)]={tag:[[m,b,*t] for (m,b),t in sorted(entries.items())] for tag,entries in sheet.items()}
   print(f'{k:03} {len(delta)} material changes, measured coverage {float(mask.mean()):.1%}, estimated thumbnail MAE [original, adjusted] {diffs}',flush=True)
  if errors:raise RuntimeError(errors)
  if any(not u.startswith(('data:','blob:',out.as_uri())) for u in reqs):raise ValueError('External request')
 finally:
  if sock:
   try:sock.send(json.dumps(dict(id=5000,method='Browser.close')));sock.close()
   except:pass
  try:proc.wait(timeout=3)
  except subprocess.TimeoutExpired:proc.terminate();proc.wait(timeout=5)
if args.write:
 if before!=book.read_bytes():raise ValueError('Pigment edits detected. Retry on the latest files.')
 lines=[json.dumps(str(k))+':'+json.dumps(sheets[str(k)],separators=(',',':')) for k in sorted(map(int,sheets))]
 with tempfile.NamedTemporaryFile(dir=book.parent,delete=False) as handle:
  tmp=Path(handle.name)
  handle.write(('{\n'+',\n'.join(lines)+'\n}\n').encode())
 try:tmp.replace(book)
 finally:tmp.unlink(missing_ok=True)
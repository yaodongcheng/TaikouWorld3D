import tempfile,subprocess,os,sys,time,json,base64,urllib.request,websocket
from pathlib import Path
with tempfile.TemporaryDirectory(prefix='arena-',ignore_cleanup_errors=True) as tmp:
    p=subprocess.Popen([os.environ['ProgramFiles']+'/Google/Chrome/Application/chrome.exe','--headless','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        port=Path(tmp)/'DevToolsActivePort'
        for _ in range(150):
            try:
                lines=port.read_text().splitlines()
                if len(lines)>=2 and lines[0].isdigit():break
            except (FileNotFoundError,PermissionError):
                pass  # Chrome can still hold the file exclusively during startup.
            time.sleep(.1)
        else:raise RuntimeError('Chrome did not publish its DevTools port')
        tabs=json.load(urllib.request.urlopen('http://127.0.0.1:'+lines[0]+'/json/list'))
        ws=websocket.create_connection(next(t for t in tabs if t['type']=='page')['webSocketDebuggerUrl'],suppress_origin=True,timeout=70)
        def call(method,**params):
            ws.send(json.dumps(dict(id=1,method=method,params=params)))
            while True:
                r=json.loads(ws.recv())
                if r.get('method')=='Runtime.exceptionThrown':raise Exception(str(r['params']['exceptionDetails'].get('exception',r))[:740])
                if r.get('method')=='Runtime.consoleAPICalled' and r['params']['type']=='error':raise Exception(str(r['params']['args'])[-1700:])
                if 'id' in r:return r['result']
        def js(expr):
            v=call('Runtime.evaluate',expression=expr,returnByValue=True,awaitPromise=True)
            if 'exceptionDetails' in v:raise Exception(str(v)[:500])
            return v['result'].get('value')
        call('Runtime.enable')
        call('Network.enable')
        call('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
        call('Emulation.setDeviceMetricsOverride',width=1280,height=720,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url=Path('candidate/index.html').resolve().as_uri()+'?weather=雪&clock=中午&view=march&snow=46')
        for _ in range(180):
            if js("document.querySelector('#loading')?.hidden"):break
            time.sleep(.15)
        else:raise RuntimeError('not ready')
        assert js("import('three').then(m=>m.REVISION)")=='188'
        def shot(name):
            Path(name+'.jpg').write_bytes(base64.b64decode(call('Page.captureScreenshot',format='jpeg',quality=92)['data']))
        def key(code,down=None):
            for pressed in ([True,False] if down is None else [down]):
                call('Input.dispatchKeyEvent',type='keyDown' if pressed else 'keyUp',code=code)
        def debug():return js("document.getElementById('debug').innerText")

        def read(id):return js("document.getElementById('"+id+"').innerText")
        def stats():return js('siegeStats()')
        def until(fn,timeout=15):
            deadline=time.monotonic()+timeout
            while time.monotonic()<deadline:
                value=stats()
                if fn(value):return value
                time.sleep(.04)
            raise AssertionError(stats())
        import hashlib
        def click(k):
            js("document.querySelector('[data-key="+k+"]').click();true")
        def settle():
            n=stats()['frames']
            return until(lambda s:s['frames']>n+4)
        Path('weather').mkdir(exist_ok=True)
        weather=['阴','晴','雨','雪']
        times=['早晨','中午','傍晚','午夜']

        key('KeyP');key('KeyH')
        a=settle()
        print(a['steps'],a['view'],a['weather'],flush=True)
        assert a['view']==9 and a['weather']=='雪' and a['ground']['snow']==.46
        key('KeyP');until(lambda b:b['time']>a['time']+2.25)
        key('KeyP');b=settle();shot('weather/march')
        f=b['steps'];print('snow',f,flush=True)
        key('KeyP');until(lambda v:.08<v['steps']['contactAge']<.19)
        key('KeyP');settle();shot('weather/powder')
        for i,name in [(4,'crew'),(3,'wall'),(6,'archers')]:
            key('Digit'+str(i));settle();shot('weather/'+name+'-snow')
        key('Digit7')
        key('KeyE',True);until(lambda v:v['camera'][1]>4.4);key('KeyE',False)
        # A high view down the lane.
        call('Input.dispatchMouseEvent',type='mousePressed',x=600,y=300,button='left',buttons=1,clickCount=1)
        call('Input.dispatchMouseEvent',type='mouseMoved',x=600,y=575,button='left',buttons=1)
        call('Input.dispatchMouseEvent',type='mouseReleased',x=600,y=575,button='left',buttons=0)
        settle();shot('weather/trench')
        for mode,tag in [(1,'dry'),(2,'wet')]:
            click('Weather'+str(mode));js("document.getElementById('restore').click();true")
            for i,name in [(4,'crew'),(3,'wall'),(6,'archers')]:
                key('Digit'+str(i));settle();shot('weather/'+name+'-'+tag)
        key('Digit7');key('KeyP');until(lambda v:v['time']>b['time']+2 and .06<v['steps']['contactAge']<.16)
        key('KeyP');r=settle()['steps'];shot('weather/splash')
        print('rain',r,flush=True)
        assert f['plantError']<.001 and f['maxLift']>.18 and f['materials']>=8
        assert f['powderSteps']>50 and f['grooveCount']>100 and f['packed']>.12 and f['coat']>.9
        assert f['pace']<.8 and f['tier']>=2 and 0<f['spray']<=2048 and a['steps']['z']-f['z']<(b['time']-a['time'])*f['speed']*.84
        assert r['pace']==1 and r['tier']==r['coat']==r['grooveCount']==r['packed']==0
        assert r['splashSteps']>50 and 0<r['spray']<=2048 and r['wet']==1
        click('Weather3');key('Digit5');key('KeyP');key('KeyB')
        until(lambda s:s['battle']['blows']+s['battle']['blocks']>0)
        print('snow assault OK',flush=True)
        print(hashlib.sha256(Path('candidate/index.html').read_bytes()).hexdigest())
        call('Emulation.setDeviceMetricsOverride',width=1440,height=1380,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url=Path('weather/steps.html').resolve().as_uri())
        for _ in range(80):
            time.sleep(.1)
            if js('document.images.length===11 && Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)'):break
        else:raise RuntimeError('missing gallery images')
        shot('weather/steps')
        for sel,w,v in [('main a:first-child','雪',9),('main a:last-child','雨',9),('article a:nth-child(3)','雪',5)]:
            call('Page.navigate',url=js(f"document.querySelector('{sel}').href"))
            for _ in range(140):
                time.sleep(.15)
                if js(f"window.siegeStats?.().weather==='{w}' && window.siegeStats?.().view==={v}"):break
            else:raise RuntimeError('broken preset '+sel)
            assert abs(stats()['ground']['snow']-(.46 if w=='雪' else 0))<1e-6
            call('Page.navigate',url=Path('weather/steps.html').resolve().as_uri())
            for _ in range(50):
                time.sleep(.08)
                if js('document.images.length===11'):break
        print('steps gallery OK')
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

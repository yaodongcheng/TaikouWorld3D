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
        call('Page.navigate',url=Path('candidate/index.html').resolve().as_uri())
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
        shot('weather/panel')
        key('KeyP'); key('KeyH')
        now=settle()['time']
        files=[]
        for w,label in enumerate(weather):
            click('Weather'+str(w))
            for k,title in enumerate(times):
                click('Clock'+str(k))
                a=settle()
                assert (a['weather'],a['clock'],a['time'])==(label,title,now)
                assert a['fall']==[0,0,17600,11400][w]
                assert a['battle']['gripError']<.001
                file=f'weather/{w}-{k}'
                shot(file)
                files.append(hashlib.sha256(Path(file+'.jpg').read_bytes()).digest())
                print(label,title,a['fall'],a['programs'],a['textures'],a['gpuTime'],flush=True)
        assert len(set(files))==16
        def depth(id,v):
            js(f"document.getElementById('{id}Depth').value={v};document.getElementById('{id}Depth').dispatchEvent(new Event('input'));true")
            return settle()['ground']
        def button(id):js(f"document.getElementById('{id}').click();true")
        click('Weather1');click('Clock2')
        depth('water',0)
        # Read actual xyz values sent to the GPU, independent of the terrain sampler.
        def roots():
            return sorted(js("siegeStats(true).roots"))
        base=roots()
        assert len(base)==stats()['troops']==137
        for w,s in [(0,0),(4,0),(10,0),(20,0),(0,2),(0,14),(0,60),(10,7)]:
            depth('water',w)
            g=depth('snow',s)
            assert abs(g['water']*100-w)<1e-5 and abs(g['snow']*100-s)<1e-5 and g['mode']=='manual'
            assert roots()==base and stats()['time']==now, (w,s,'soldier displaced')
            shot(f'weather/level-{w}-{s}')
            print('depth',w,s,g['probe'],flush=True)
        key('Digit5');settle()
        depth('water',0)
        closeRoots=roots()
        for cm in [0,30,60,0]:
            depth('snow',cm)
            assert roots()==closeRoots and stats()['time']==now
            shot(f'weather/legs-{cm}')
        print('137 rendered roots unchanged at all depths, including 0/30/60/0 cm',flush=True)
        key('Digit1');depth('water',10);depth('snow',7)
        key('KeyH');js("document.querySelector('summary').click();true");settle();shot('weather/depth')
        js("document.querySelector('summary').click();true");key('KeyH')
        click('Weather2')
        assert settle()['ground']==g
        button('accumulate');time.sleep(.22)
        assert stats()['ground']['water']==g['water']
        key('KeyP')
        a=until(lambda a:a['ground']['water']>g['water']+.002)
        click('Weather3')
        a=until(lambda a:a['ground']['snow']>.074)
        click('Weather1');g=settle()['ground'];time.sleep(.23);assert stats()['ground']==g
        print('growth and retention OK',g,flush=True)
        key('KeyP');button('restore')
        assert settle()['ground']['mode']=='preset'
        click('Weather3');click('Clock3')
        key('KeyG');key('KeyT')
        assert settle()['weather']=='阴' and stats()['clock']=='早晨'
        click('Weather3');key('KeyP')
        until(lambda a:a['trackCount']>60)
        key('Space');until(lambda a:a['phase']=='air')
        click('Clock3');click('Weather2')
        until(lambda a:a['impacts']==1)
        key('Digit3');time.sleep(.3);shot('weather/storm')
        click('Weather3');click('Clock1')
        until(lambda a:a['phase']=='ready')
        key('Digit2');time.sleep(.33);shot('weather/tracks')
        print('motion',stats(),flush=True)
        print(hashlib.sha256(Path('candidate/index.html').read_bytes()).hexdigest())
        call('Emulation.setDeviceMetricsOverride',width=1680,height=1100,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url=Path('weather/index.html').resolve().as_uri())
        for _ in range(80):
            time.sleep(.11)
            if js('document.images.length===16 && Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)'):break
        else:raise RuntimeError('missing gallery images')
        h=js("Math.ceil(document.querySelector('footer').getBoundingClientRect().bottom)+24")
        call('Emulation.setDeviceMetricsOverride',width=1680,height=h,deviceScaleFactor=1,mobile=False)
        time.sleep(.2);shot('weather/grid')
        js("document.querySelector('main a:last-child').click();true")
        for _ in range(140):
            time.sleep(.16)
            if js("window.siegeStats?.().weather==='雪' && window.siegeStats?.().clock==='午夜'"):break
        else:raise RuntimeError('gallery preset failed')
        print('gallery to live preset OK')
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

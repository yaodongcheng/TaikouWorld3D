import tempfile,subprocess,os,sys,time,json,base64,urllib.request,websocket
from pathlib import Path
with tempfile.TemporaryDirectory(prefix='arena-',ignore_cleanup_errors=True) as tmp:
    p=subprocess.Popen([os.environ['ProgramFiles']+'/Google/Chrome/Application/chrome.exe','--headless','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        port=Path(tmp)/'DevToolsActivePort'
        for _ in range(150):
            if port.exists() and port.stat().st_size:break
            time.sleep(.1)
        tabs=json.load(urllib.request.urlopen('http://127.0.0.1:'+port.read_text().splitlines()[0]+'/json/list'))
        ws=websocket.create_connection(next(t for t in tabs if t['type']=='page')['webSocketDebuggerUrl'],suppress_origin=True,timeout=70)
        def call(method,**params):
            ws.send(json.dumps(dict(id=1,method=method,params=params)))
            while True:
                r=json.loads(ws.recv())
                if r.get('method')=='Runtime.exceptionThrown':raise Exception(str(r['params']['exceptionDetails'].get('exception',r))[:740])
                if r.get('method')=='Runtime.consoleAPICalled' and r['params']['type']=='error':raise Exception(str(r['params']['args'])[:3200])
                if 'id' in r:return r['result']
        def js(expr):
            v=call('Runtime.evaluate',expression=expr,userGesture=True,returnByValue=True,awaitPromise=True)
            if 'exceptionDetails' in v:raise Exception(str(v)[:500])
            return v['result'].get('value')
        call('Runtime.enable')
        call('Network.enable')
        call('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
        call('Emulation.setDeviceMetricsOverride',width=1280,height=720,deviceScaleFactor=1,mobile=False)

        call('Page.navigate',url=Path('listen.html').resolve().as_uri())
        time.sleep(.65)
        assert js("document.querySelectorAll('audio').length")==72
        for i in [0,3,7,11,71]:
            state=js(f"""(async()=>{{let a=document.querySelectorAll('audio')[{i}];a.muted=true;await a.play();await new Promise(r=>setTimeout(r,75));a.pause();return [a.duration,a.currentTime]}})()""")
            print(i,state)
            assert state[1]>0
        call('Page.navigate',url=Path('compare.html').resolve().as_uri())
        time.sleep(.55)
        for i in range(3):
            js(f"document.getElementById('scenes').children[{i}].click()")
            assert js("Promise.all(Array.from(document.querySelectorAll('#frame img'),i=>i.decode())).then(()=>true)")
        assert js("Promise.all(Array.from(document.images,i=>{i.loading='eager';return i.decode()})).then(()=>true)")
        call('Page.navigate',url=Path('research/catalog.html').resolve().as_uri())
        time.sleep(.85)
        assert js("document.querySelector('#list').rows.length")==60
        assert js("q.value='完美弹反';q.oninput();document.querySelector('#list').rows.length")>=3
        assert js("document.querySelector('#list button').click();new Promise(r=>setTimeout(()=>r(document.querySelector('audio').currentTime>0),350))")
        print('catalog search and local playback OK')
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

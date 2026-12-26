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
                if r.get('method')=='Runtime.consoleAPICalled' and r['params']['type']=='error':raise Exception(str(r['params']['args'])[:3200])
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

        key('KeyU')
        key('KeyV');key('KeyV')
        for i,name in enumerate(['field','siege','court']):
            if i:key('KeyM')
            key('Enter');key('KeyB')
            time.sleep(2)
            shot('vista_'+name)
            if i==1:
                time.sleep(7.3)
                shot('bridge')
            print(name,js('frontStats()'),flush=True)
            key('KeyB')
            key('KeyW',True);time.sleep(.76);key('KeyW',False)
            key('KeyJ');time.sleep(.76)
            key('KeyK');time.sleep(.8)
            key('KeyI',True);time.sleep(1.1);key('KeyI',False);time.sleep(.45)
            key('KeyP');time.sleep(.34)
            stats=js('frontStats()')
            print(stats,flush=True)
            assert stats['ctx']=='suspended' and stats['peakVoices']<=22
        assert stats['soundLog'].get('step',0)>0
        assert stats['soundLog'].get('blade',0)>0
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

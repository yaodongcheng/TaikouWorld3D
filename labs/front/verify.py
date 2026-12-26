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
        def shot(name):
            Path(name+'.jpg').write_bytes(base64.b64decode(call('Page.captureScreenshot',format='jpeg',quality=92)['data']))
        def key(code,down=None):
            for pressed in ([True,False] if down is None else [down]):
                call('Input.dispatchKeyEvent',type='keyDown' if pressed else 'keyUp',code=code)
        def debug():return js("document.getElementById('debug').innerText")

        def read(id):return js("document.getElementById('"+id+"').innerText")
        print(js("typeof navigator.getGamepads"),read('padStatus'),flush=True)
        shot('field')
        for i,title in enumerate(['野战','攻城','落枫庭']):
            if i:key('KeyM')
            time.sleep(.38)
            assert title in read('title'),read('title')
            print(read('mission'),flush=True)
            if i==1:shot('siege')
            key('Enter')
            if not i:key('KeyU')
            key('KeyW',True);time.sleep(.51);key('KeyW',False)
            key('KeyQ',True);time.sleep(.83);key('KeyQ',False)
            for j in range(11):
                key('KeyJ');time.sleep(.35)
            shot(['field_live','siege_live','court'][i])
            if not i:
                time.sleep(4.3);shot('clash')
            key('Backquote');time.sleep(.4);print(debug()[:160],read('mission'),flush=True)
            key('Backquote')
        # Play the actual siege route with practice toggles and keyboard only.
        key('KeyM');time.sleep(.3);key('KeyM');time.sleep(.3)
        assert '攻城' in read('title')
        key('KeyN');key('Enter');key('Digit1')
        time.sleep(.38)
        key('KeyW',True);time.sleep(.76);key('KeyW',False)
        for k in range(60):
            if read('life1').startswith('0 '):break
            key('KeyJ');time.sleep(.39)
        print('officer',read('life1'),read('mission'),flush=True)
        assert read('life1').startswith('0 ')
        time.sleep(.93)
        for k in range(32):
            if '门 0 /' in read('mission'):break
            key('KeyJ');time.sleep(.4)
        print('gate',read('mission'),flush=True)
        assert '门 0 /' in read('mission')
        shot('breach')
        key('KeyW',True);key('ShiftLeft',True)
        for i in range(70):
            if '胜' in read('result'):break
            time.sleep(.12)
        key('ShiftLeft',False);key('KeyW',False)
        print('inner',read('mission'),read('result'),flush=True)
        shot('inner')
        assert '胜' in read('result')
        import hashlib
        print(hashlib.sha256(Path('candidate/index.html').read_bytes()).hexdigest())
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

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

        # Exercise the real page polling path with a clearly labelled test double.
        print('native before simulation',js("Array.from(navigator.getGamepads()).filter(Boolean).length"),flush=True)
        js("""window.testPad={id:'Simulated standard gamepad',index:1,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
        Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[null,window.testPad]});true""")
        def pad(*buttons,axes=[0,0,0,0],duration=.105):
            js('testPad.axes='+json.dumps(axes)+';testPad.buttons.forEach((b,i)=>{b.pressed='+json.dumps(buttons)+'.includes(i);b.value=+b.pressed});true')
            time.sleep(duration)
        key('Backquote');key('KeyU')
        pad(9);pad()
        assert 'X 轻攻' in read('padStatus')
        pad(5,3);pad(duration=.4)
        assert '上段' in debug().splitlines()[1]
        pad(4,axes=[.7,0,.22,.12],duration=.23)
        assert 'guard' in debug().splitlines()[1]
        pad();pad(0)
        assert 'evade' in debug().splitlines()[1]
        pad(duration=.8);pad(1);pad(duration=.3)
        assert '双刀' in debug().splitlines()[1]
        pad(11);pad()
        assert '自由' in read('badge')
        pad(5,1);pad()
        assert '攻城' in read('title')
        pad(9);pad()
        pad(3,duration=1.1)
        assert '二阶' in read('hit')
        pad()
        js("window.testPad=null");time.sleep(.25)
        assert '断开' in read('padStatus')
        assert not js("document.getElementById('play').hidden")
        print('simulated browser pad: OK',flush=True)
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

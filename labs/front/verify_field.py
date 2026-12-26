import tempfile,subprocess,os,sys,time,json,base64,urllib.request,websocket
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
from lab_browser import connect
with tempfile.TemporaryDirectory(prefix='arena-',ignore_cleanup_errors=True) as tmp:
    p=subprocess.Popen([os.environ['ProgramFiles']+'/Google/Chrome/Application/chrome.exe','--headless','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        port=Path(tmp)/'DevToolsActivePort'
        for _ in range(150):
            if port.exists() and port.stat().st_size:break
            time.sleep(.1)
        tabs=json.load(urllib.request.urlopen('http://127.0.0.1:'+port.read_text().splitlines()[0]+'/json/list'))
        ws=websocket.create_connection(next(t for t in tabs if t['type']=='page')['webSocketDebuggerUrl'],suppress_origin=True,timeout=70)
        call,js=connect(lambda:ws)
        call('Runtime.enable')
        call('Network.enable')
        call('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
        call('Emulation.setDeviceMetricsOverride',width=1280,height=720,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url=Path('candidate/index.html').resolve().as_uri()+'?trace=1')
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

        if '--contact' in sys.argv:
            # Keep the opposing AI active. Practice prevents a premature exit,
            # but still requires a physical intersection for each counted hit.
            key('KeyU');key('Enter');key('KeyF');key('KeyW',True)
            for i in range(100):
                time.sleep(.3)
                if i==16:key('KeyW',False)
                if i>18:key('KeyJ')
                stats=js("frontStats().precision")
                if stats['hits'] and stats['returns']:break
            key('KeyW',False)
            print('active opposition',stats,read('mission'),flush=True)
            assert stats['hits'] and stats['returns']
            call('Browser.close')
            sys.exit(0)
        key('KeyN');key('KeyU');key('Enter')
        key('Digit1');time.sleep(.48)
        key('KeyW',True);time.sleep(1.31);key('KeyW',False)
        for i in range(60):
            if read('result'):break
            key('KeyJ');time.sleep(.42)
        print('field',read('life1'),read('mission'),read('result'))
        shot('field_end')
        assert '胜' in read('result')
        precision=js("frontStats().precision")
        print('physical contacts',precision)
        assert precision['samples'] and precision['sweeps'] and precision['promotions']
        assert js("""frontTrace().some(({kind,data:d})=>kind==='exchange'&&d.hz===30&&
            String(d.attacker).startsWith('soldier-')&&d.instance>0&&d.damage>0)""")
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

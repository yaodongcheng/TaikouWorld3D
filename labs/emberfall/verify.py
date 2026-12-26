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
        def stats():return js('siegeStats()')
        def until(fn,timeout=15):
            deadline=time.monotonic()+timeout
            while time.monotonic()<deadline:
                value=stats()
                if fn(value):return value
                time.sleep(.04)
            raise AssertionError(stats())
        print('start',stats(),flush=True)
        shot('start')
        key('KeyH');time.sleep(.2);shot('valley')
        key('Digit2');time.sleep(.4);shot('side')
        key('Digit3');time.sleep(.4);shot('wall')
        key('Digit4');time.sleep(.25);shot('crew')
        key('Digit6');key('KeyB')
        until(lambda s:s['battle']['started'])
        until(lambda s:s['battle']['nocked']>=16)
        time.sleep(.12);shot('bows')
        until(lambda s:s['battle']['airborne']>=15)
        shot('arrows')
        key('Digit5');time.sleep(.65);shot('charge')
        time.sleep(.91);shot('melee')
        clash=stats()
        print('clash',clash,flush=True)
        assert clash['battle']['released']==20 and clash['battle']['blows']+clash['battle']['blocks']>0
        key('Digit1');key('KeyF');key('Space')
        until(lambda s:s['phase']=='air')
        time.sleep(.49);shot('launch')
        until(lambda s:s['phase']=='return')
        time.sleep(.18);shot('blast')
        time.sleep(.74);shot('plume')
        key('Digit6');time.sleep(.22);shot('reaction')
        key('Digit4');time.sleep(.21);shot('wind')
        rewind=stats()
        print('crew',rewind,flush=True)
        assert rewind['battle']['winchTurns']>0 and rewind['battle']['clicks']>0
        assert rewind['battle']['retired']==2 and rewind['battle']['shocked']>=4
        key('KeyF')
        first=stats()
        print('center',first,flush=True)
        assert first['hits']==[0,1,0] and first['rubble'][1]>0
        key('KeyP');time.sleep(.12)
        t=stats()['time'];time.sleep(.31);assert t==stats()['time']
        key('KeyP');key('Digit3');key('KeyH');key('ArrowLeft')
        until(lambda s:s['phase']=='ready')
        key('Space');key('Space')
        until(lambda s:s['phase']=='return')
        time.sleep(.35);shot('west')
        second=stats()
        print('west',second,flush=True)
        assert second['battle']['retired']==4 and second['battle']['relief']>0
        assert second['shots']==2 and second['hits']==[1,1,0]
        key('ArrowRight');key('ArrowRight')
        for _ in range(4):key('ArrowDown')
        until(lambda s:s['phase']=='ready')
        key('Space');until(lambda s:s['phase']=='return')
        miss=stats();print('offset',miss,flush=True)
        assert miss['battle']['retired']==second['battle']['retired'] and miss['battle']['shocked']==second['battle']['shocked']
        assert miss['impacts']==2 and miss['hits']==[1,1,0]
        for _ in range(4):key('ArrowUp')
        key('Digit1');key('KeyV')
        until(lambda s:s['phase']=='ready')
        key('Space');time.sleep(.99);shot('throw')
        until(lambda s:s['phase']=='return')
        assert stats()['hits']==[1,1,1]
        key('Digit2');time.sleep(.12)
        before=stats()['camera']
        key('KeyW',True);key('KeyE',True);time.sleep(.65)
        key('KeyW',False);key('KeyE',False)
        assert stats()['camera']!=before
        call('Input.dispatchMouseEvent',type='mousePressed',x=600,y=300,button='left',buttons=1,clickCount=1)
        call('Input.dispatchMouseEvent',type='mouseMoved',x=680,y=330,button='left',buttons=1)
        call('Input.dispatchMouseEvent',type='mouseReleased',x=680,y=330,button='left',buttons=0,clickCount=1)
        time.sleep(.24);shot('free')
        print('end',stats(),flush=True)
        expected={x['cue'] for x in json.loads(Path('local-audio/manifest.json').read_text(encoding='utf8'))['samples']}
        assert set(stats()['cues'])==expected,expected-set(stats()['cues'])
        assert stats()['audio']['played']>5
        key('Digit1');key('KeyH')
        stats_before_quiet=stats()['battle']
        result=js("""new Promise(resolve=>{
            const gpu=[],frames=[];let start,prev
            function sample(t){
                if(!start)start=t;else frames.push(t-prev)
                prev=t
                const g=siegeStats().gpuTime;if(g)gpu.push(g)
                if(t-start<7000)return requestAnimationFrame(sample)
                const pct=(a,p)=>a.sort((a,b)=>a-b)[Math.floor(a.length*p)]
                resolve({seconds:(t-start)/1000,fps:1000*frames.length/(t-start),p95:pct(frames,.95),gpuMedian:pct(gpu,.5),gpu95:pct(gpu,.95)})
            }
            requestAnimationFrame(sample)
        })""")
        print(result,flush=True)
        final=stats()['battle']
        print('final',final,flush=True)
        assert final['retired']==6 and final['clicks']==32
        assert final['landed']==final['released'] and final['arrowHits']>0
        assert final['blocks']>0 and final['blows']>0
        assert final['volleys']==stats_before_quiet['volleys']
        assert final['gripError']<.001
        def restart():
            call('Page.reload')
            for _ in range(175):
                time.sleep(.12)
                if js("window.siegeStats?.().time<1 && !window.siegeStats().battle.started"):break
            else:raise RuntimeError('reload failed')
        restart()
        key('KeyC')
        until(lambda s:s['reel']!=None)
        key('Digit4')
        assert stats()['reel']==None and stats()['view']==5
        key('KeyC')
        for t,name in [(2.18,'draw'),(4.86,'flight'),(8.46,'winch'),(10.44,'duel'),(15.2,'collapse'),(17.68,'ranks'),(22.57,'siege'),(25.47,'end')]:
            until(lambda s:s['reel']!=None and s['reel']>=t)
            shot('film-'+name)
        auto=until(lambda s:s['reel']==None)
        assert auto['hits']==[1,1,1] and auto['shots']==3 and auto['view']==0
        print('reel',auto,flush=True)
        restart()
        key('Space')
        fresh=until(lambda s:s['phase']=='air')
        assert fresh['battle']['started'] and fresh['shots']==1
        print('first shot starts assault',flush=True)
        import hashlib
        print(hashlib.sha256(Path('candidate/index.html').read_bytes()).hexdigest())
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

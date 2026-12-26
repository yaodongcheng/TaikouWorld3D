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
        ws=websocket.create_connection(next(t for t in tabs if t['type']=='page')['webSocketDebuggerUrl'],suppress_origin=True,timeout=70,enable_multithread=False)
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
        def stats():return js('siegeStats()')
        def until(fn,timeout=15):
            deadline=time.monotonic()+timeout
            while time.monotonic()<deadline:
                value=stats()
                if fn(value):return value
                time.sleep(.04)
            raise AssertionError(stats())
        # Only tap the demo's own stereo output in this separate test profile.
        # No microphone, system loopback, speaker playback or page file edits.
        js("""(()=>{
          const orig=AudioContext.prototype.createDynamicsCompressor
          window.blocks=[]
          AudioContext.prototype.createDynamicsCompressor=function(){
            const bus=orig.call(this)
            window.rate=this.sampleRate
            const tap=this.createScriptProcessor(4096,2,2)
            bus.connect(tap);tap.connect(this.destination)
            tap.onaudioprocess=ev=>{
              const a=ev.inputBuffer.getChannelData(0),b=ev.inputBuffer.getChannelData(1)
              const raw=new Int16Array(a.length*2)
              for(let i=0;i<a.length;i++){
                raw[i*2]=Math.round(32767*Math.max(-1,Math.min(1,a[i])))
                raw[i*2+1]=Math.round(32767*Math.max(-1,Math.min(1,b[i])))
              }
              blocks.push(btoa(String.fromCharCode(...new Uint8Array(raw.buffer))))
            }
            window.tap=tap
            return bus
          }
          return true
        })()""")
        key('KeyC')
        until(lambda s:s['reel']!=None)
        finished=until(lambda s:s['reel']==None,50)
        print(finished['cues'])
        import wave,array,math
        rate=js('window.rate')
        n=js('blocks.length')
        pcm=b''.join(base64.b64decode(x) for i in range(0,n,30) for x in js(f'blocks.slice({i},{min(n,i+30)})'))
        samples=array.array('h',pcm)
        peak=max(map(abs,samples))
        rms=10*math.log10(sum(i*i for i in samples)/len(samples)/32767**2)
        print('stereo',rate,'seconds',len(pcm)/(4*rate),'peak',peak,'rms dBFS',rms)
        assert 1000<peak<32767 and len(pcm)>rate*4*24
        with wave.open('local-audio/battle-mix.wav','wb') as w:
            w.setparams((2,2,rate,0,'NONE','not compressed'))
            w.writeframes(pcm)
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()

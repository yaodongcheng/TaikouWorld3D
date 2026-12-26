import tempfile,subprocess,os,sys,time,json,base64,urllib.request,websocket
from pathlib import Path
with tempfile.TemporaryDirectory(prefix='arena-',ignore_cleanup_errors=True) as tmp:
    p=subprocess.Popen([os.environ['ProgramFiles']+'/Google/Chrome/Application/chrome.exe','--headless','--mute-audio','--disable-frame-rate-limit','--disable-gpu-vsync','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
        call('Emulation.setDeviceMetricsOverride',width=1920,height=1080,deviceScaleFactor=1,mobile=False)
        instrument="""
        window.budget={draws:0,tri:0};
        const proto=WebGL2RenderingContext.prototype;
        for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
            const original=proto[name];
            proto[name]=function(...args){
                budget.draws++;
                if(args[0]===4)budget.tri+=args[name.startsWith('drawArrays')?2:1]*(name.endsWith('Instanced')?args.at(-1):1)/3;
                return original.apply(this,args)
            }
        }
        """
        start=time.monotonic()
        call('Page.navigate',url=(Path(sys.argv[1])/'candidate/index.html').resolve().as_uri())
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

        js(instrument)
        tag=sys.argv[2]
        results=dict(load=time.monotonic()-start,size=(Path(sys.argv[1])/'candidate/index.html').stat().st_size)
        results['gpu']=js("""(()=>{let g=document.querySelector('canvas').getContext('webgl2');return [g.drawingBufferWidth,g.drawingBufferHeight,g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]})()""")
        print(results,flush=True)
        for i,name in enumerate(['field','siege','court']):
            if i:key('KeyM')
            time.sleep(1)

            key('KeyV')
            if not i:key('KeyU')
            key('Enter')
            time.sleep(1)
            results[name]=js("""new Promise(resolve=>{let t=[],prev,start,samples=[]; function f(n){
             if(prev)t.push(n-prev);else start=n;prev=n;
             if(prev&&t.length)samples.push([budget.draws,budget.tri]);budget.draws=budget.tri=0; if(n-start<6500)return requestAnimationFrame(f)
             t.sort((a,b)=>a-b)
             resolve([t.length*1000/(n-start),t[Math.floor(t.length*.95)],t[Math.floor(t.length*.99)],t.at(-1),document.querySelector('canvas').width,window.frontStats?.(),samples])
            } requestAnimationFrame(f)})""")
            print(name,results[name][:5],read('mission'),flush=True)


            key('KeyV')
            if not tag.startswith('before'):key('KeyV')
            key('KeyV')
        Path(tag+'.json').write_text(json.dumps(results,indent=2))
        call('Browser.close')
    finally:
        try:p.wait(timeout=3)
        except subprocess.TimeoutExpired:p.terminate()


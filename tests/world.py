"""Offline regression and repeatable captures for the development-only terrain viewer."""
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import urllib.request

import numpy as np
from PIL import Image
import websocket

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'tools'))
from world_preview import page

if not __debug__:
    raise RuntimeError('Assertions required')


def data_checks():
    folder = root/'assets/world'
    raw_flow = gzip.decompress((folder/'current.gz').read_bytes())
    assert raw_flow[:32] == hashlib.sha256((folder/'surface/far.gz').read_bytes()).digest()
    flow = np.frombuffer(raw_flow, 'u1', offset=32).reshape(1260,1980,3)
    offshore = flow[:,:,2] > 96
    velocity = (flow[:,:,:2].astype('f')-128)/121
    speed = np.linalg.norm(velocity, axis=2)
    assert not speed[~offshore].any() and speed.max() <= 1.01
    assert (speed[offshore]>.01).mean()>.9 and velocity[:,:,0].min()<-.1
    print('Ocean current median speed',round(float(np.median(speed[offshore])),4))
    meta = json.loads((folder/'world.json').read_bytes())
    width, height = meta['size']
    assert (width, height) == (2200, 1400)
    raw = gzip.decompress((folder/'fields.gz').read_bytes())
    n = width*height
    layers = np.frombuffer(raw, '>u2', count=3*n).reshape(3, height, width)
    paths, lake, land = np.frombuffer(raw, 'u1', offset=6*n).reshape(height, width, 3).transpose(2,0,1)
    places = {i: (x,y) for i,_,_,x,y in meta['places'] if not 243 <= i <= 246}
    assert len(places) == len(set(places.values())) == 270 and len(meta['places']) == 274
    assert len(meta['edges']) == 489
    edges = {}
    for a,b,weight,points in meta['edges']:
        assert tuple(points[0]) == places[a] and tuple(points[-1]) == places[b]
        assert all(abs(x-u)+abs(y-v)==1 for (x,y),(u,v) in zip(points,points[1:]))
        assert weight > 0 and (a,b) not in edges
        edges[a,b] = points
    seen = {81}
    for _ in places:
        for a,b in edges:
            if a in seen or b in seen:
                seen.update((a,b))
    assert seen == set(places)
    centers = np.zeros((height,width),bool)
    for x,y in places.values():
        centers[y*5+2,x*5+2] = True
    assert np.count_nonzero(paths==3)==62 and np.all(centers[paths==3])
    assert np.count_nonzero(paths==1)==17552 and np.count_nonzero(paths==2)==11252
    assert np.count_nonzero((paths==2)&centers)==6
    results = []
    for field in layers:
        low = field <= meta['water']*65535
        results.append([int(np.sum(mask)) for mask in
                        (low & centers, low & (paths==1), ~low & (paths==2) & ~centers)])
    print('Legacy travel grid only: below-water centers, submerged road samples, dry sea samples excluding endpoints:',results)
    assert results[-1] == [0,0,0] and np.array_equal(land,~low)
    assert results[:2] == [[55,1066,440],[39,264,83]]
    assert np.all((lake==0) | low)
    assert all(lake[y*5+2,x*5+2] for x,y in [(225,176),(224,178),(223,179)])
    for a,b in [(81,206),(82,206),(82,205),(78,205)]:
        points=edges[a,b]
        for (x,y),(u,v) in zip(points,points[1:]):
            assert all(not low[y*5+2+(v-y)*i,x*5+2+(u-x)*i] for i in range(6))
    print('Network: 270 sites / 489 edges. Sample road and lake core pass.')


def browser_checks(html, folder):
    chrome = os.environ.get('CHROME_PATH',r'C:\Program Files\Google\Chrome\Application\chrome.exe')
    profile = folder/'profile'
    src = folder/'world.html'
    src.write_bytes(html)
    town = folder/'index.html'
    town.write_bytes((root/'dist/index.html').read_bytes())
    street = folder/'kiyosu.html'
    street.write_bytes((root/'dist/kiyosu.html').read_bytes())
    proc = subprocess.Popen([chrome,'--headless','--no-first-run','--disable-background-networking',
                             '--force-color-profile=srgb','--disable-gpu-compositing',
                             '--no-default-browser-check','--remote-debugging-port=0',
                             '--user-data-dir='+str(profile),'about:blank'],
                            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),
                            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    sock = None
    try:
        port_file = profile/'DevToolsActivePort'
        for _ in range(180):
            if port_file.exists() or proc.poll() is not None:
                break
            time.sleep(.1)
        port = port_file.read_text().splitlines()[0]
        tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json/list',timeout=5))
        tab = next(t for t in tabs if t['type']=='page' and t['url']=='about:blank')
        sock = websocket.create_connection(tab['webSocketDebuggerUrl'],timeout=45,suppress_origin=True)
        seq = iter(range(1,10000))
        errors, external = [], []
        def call(method, **params):
            i = next(seq)
            sock.send(json.dumps(dict(id=i,method=method,params=params)))
            while True:
                msg = json.loads(sock.recv())
                if msg.get('method')=='Log.entryAdded':
                    print(msg['params']['entry']['text'][:300],flush=True)
                if msg.get('method')=='Runtime.exceptionThrown':
                    errors.append(str(msg['params']['exceptionDetails'])[:300])
                if msg.get('method')=='Network.requestWillBeSent':
                    url = msg['params']['request']['url']
                    if not url.startswith(('blob:', 'data:')) and url.split('#')[0] not in (src.as_uri(),town.as_uri(),street.as_uri()):
                        external.append(url[:120])
                if msg.get('id') == i:
                    assert 'error' not in msg, str(msg)[:200]
                    return msg['result']
        def ev(js):
            result=call('Runtime.evaluate',expression=js,returnByValue=True,awaitPromise=True)
            assert 'exceptionDetails' not in result, str(result)[:350]
            return result['result'].get('value')
        call('Page.enable')
        call('Log.enable')
        call('Runtime.enable')
        # Observe the actual matrix sent to the GPU without changing the viewer.
        call('Page.addScriptToEvaluateOnNewDocument',source="""
          const gl2=WebGL2RenderingContext.prototype, upload=gl2.uniformMatrix4fv
          gl2.uniformMatrix4fv=function(...args){
            window.lastVP=Array.from(args[2])
            return upload.apply(this,args)
          }
          // Sample every paint opportunity while the map buffer may contain a portrait.
          window.startupFrames=[]
          requestAnimationFrame(function inspect(){
            const map=document.getElementById('map')
            if(map?.dataset.frame)return
            if(document.getElementById('notice')){
              const visible=id=>{
                const el=document.getElementById(id)
                return !!el?.getClientRects().length && getComputedStyle(el).visibility==='visible'
              }
              startupFrames.push(['map','marks','quick','journey','directory','notice'].filter(visible).join(','))
            }
            requestAnimationFrame(inspect)
          })
        """)
        call('Network.enable')
        call('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
        call('Emulation.setDeviceMetricsOverride',width=1200,height=750,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url=src.as_uri())
        for _ in range(250):
            if ev("!!document.querySelector('#map')?.dataset.frame") or errors:
                break
            time.sleep(.08)
        assert ev("document.querySelector('#notice')?.hidden"), (errors, ev("document.querySelector('#notice')?.textContent"))
        ev("window.q=id=>document.getElementById(id)")
        def snap(key, action=''):
            if action:
                ev(action)
            ev('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(function wait(){if(q("map").dataset.ready==="true"||!q("notice").hidden)ok(1);else requestAnimationFrame(wait)})))')
            assert ev("q('notice').hidden && q('map').getContext('webgl2').getError()===0"), key
            img=base64.b64decode(call('Page.captureScreenshot',format='png')['data'])
            arr=np.array(Image.open(io.BytesIO(img)).convert('RGB'))[90:-120,280:-80]
            assert arr.std(axis=(0,1)).max()>12,key
            if '--captures' in sys.argv:
                (captures/(key+'.png')).write_bytes(img)
            return hashlib.sha256(arr.tobytes()).hexdigest()
        def screen():
            raw=base64.b64decode(call('Page.captureScreenshot',format='png')['data'])
            return np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'),dtype='i2')
        def enter(view,walk=False):
            matrix=ev('lastVP')
            ev("q('enter').click()")
            for _ in range(150):
                children=call('Page.getFrameTree')['frameTree'].get('childFrames',[])
                if children and children[0]['frame']['url']==(street if walk else town).as_uri():
                    frame=children[0]['frame']
                    ctx=call('Page.createIsolatedWorld',frameId=frame['id'],worldName='check')['executionContextId']
                    field='ready' if walk else 'town'
                    state=call('Runtime.evaluate',contextId=ctx,expression='document.body?.dataset.'+field)['result']
                    if state.get('value')==('206' if walk else str(view)):
                        break
                time.sleep(.1)
            else:
                raise AssertionError((view,children,errors,external))
            if walk:
                def position():
                    val=call('Runtime.evaluate',contextId=ctx,expression="document.querySelector('canvas').dataset.walk")['result']
                    return json.loads(val['value'])
                assert position()['n']==3
                call('Input.dispatchKeyEvent',type='keyDown',code='KeyW',key='w')
                time.sleep(.65)
                call('Input.dispatchKeyEvent',type='keyUp',code='KeyW',key='w')
                assert position()['n']>3.2
            if '--captures' in sys.argv:
                (captures/f'inside{view}.png').write_bytes(base64.b64decode(call('Page.captureScreenshot',format='png')['data']))
            ev("q('leave').click()")
            snap('return'+str(view))
            assert ev("!document.querySelector('iframe') && q('interior').hidden && lastVP")==matrix
        def select_site(i):
            return f"q('place').value='{i}';q('place').dispatchEvent(new Event('change'))"
        snap('standards')
        startup=ev('startupFrames')
        assert startup and set(startup)=={'notice'},startup
        assert ev("getComputedStyle(q('map')).visibility==='visible'")
        assert ev("q('place').length===274 && q('sites').checked && q('marks').dataset.flags.includes('81')")
        def traveller():
            return ev("JSON.parse(q('map').dataset.traveller)")
        def view_key(letter, down):
            call('Input.dispatchKeyEvent',type='keyDown' if down else 'keyUp',
                 code='Key'+letter,key=letter.lower())
        def actor_screen():
            # Measure the live GPU projection from an overhead camera (z drops out).
            return ev("""(()=>{
              const {x,y}=JSON.parse(q('map').dataset.traveller),m=lastVP
              return [600*(1+m[0]*x+m[4]*(280-y)+m[12]),375*(1-m[1]*x-m[5]*(280-y)-m[13])]
            })()""")
        def centred():
            x,y=actor_screen()
            assert abs(x-600)<1 and abs(y-375)<1,(x,y)
            assert ev("q('locate').getAttribute('aria-pressed')==='true'")
        def click_map(x,y,button='left'):
            for event in ['mouseMoved','mousePressed','mouseReleased']:
                call('Input.dispatchMouseEvent',type=event,button=button,
                     buttons=(1 if button=='left' else 2) if event=='mousePressed' else 0,x=x,y=y)
        def plate(i):
            _,l,t,r,b=ev(f"JSON.parse(q('marks').dataset.rects).find(b=>b[0]==={i})")
            return (l+r)/2,(t+b)/2
        def arrived(key):
            for _ in range(200):
                if traveller()['goal'] is None:
                    break
                time.sleep(.08)
            assert traveller()['arrived']==key,traveller()
            assert traveller()['paused'] and traveller()['multiplier']==1
            assert ev("!q('clockBar') || q('clockBar').dataset.state==='pause'")
        initial_actor=traveller()
        assert not initial_actor['mounted']
        assert ev("!q('debugPath').checked")
        if (root/'input/织丰大地图精细度参考.png').is_file():
            assert ev("q('portrait').hidden")
            assert ev("document.body.classList.contains('warHud') && q('mapHud').querySelectorAll('[data-stat]').length===9")
            assert ev("q('directory').querySelector('canvas').width===102")
            assert ev("Array.from(q('mapHud').querySelectorAll('button')).every(b=>b.title||b.getAttribute('aria-label')||b.textContent)")
            call('Emulation.setDeviceMetricsOverride',width=1920,height=1080,deviceScaleFactor=1,mobile=False)
            snap('hudNative')
            reference=json.loads((root/'assets/world/hud.json').read_bytes())
            with Image.open(root/'input'/reference['source']) as image:
                original=np.asarray(image.convert('RGB'))
            actual=screen()
            # Only compare unchanged full-size sprites, excluding masked edges,
            # mutable values, name flags and simulated game state.
            for name in ('layers','hero','purse','traveller','scroll','fan','keep','standards',
                         'pause','play','speed','camp','ledgerFlag','fold','coins','provisions',
                         'spirit','company','bowl','crest','vision','wages','towns'):
                x,y,w,h=reference['frames'][name]
                margin=20 if name=='towns' else 0
                rect=np.s_[y+margin:y+h-margin,x+margin:x+w-margin]
                assert np.array_equal(actual[rect],original[rect]),name
            print('HUD: 23 sprite samples match at 1920 x 1080.',flush=True)
            call('Emulation.setDeviceMetricsOverride',width=1200,height=750,deviceScaleFactor=1,mobile=False)
            snap('hudRestored')
        snap('onFoot',"q('locate').click()")
        snap('onHorse',"q('ride').click()")
        assert traveller()['mounted'] and traveller()['x']==initial_actor['x']
        snap('departure',"q('walk').click();document.querySelectorAll('nav button')[11].click()")
        click_map(*plate(82),button='right')
        assert traveller()['goal']==82
        assert traveller()['multiplier']==1 and not traveller()['paused']
        snap('tracking',"q('top').click()")
        centred()
        start=traveller()['remaining']
        time.sleep(.15)
        centred()
        assert traveller()['remaining']<start
        view_key('D',True)
        time.sleep(.24)
        view_key('D',False)
        snap('freeCamera')
        assert actor_screen()[0]<580 and traveller()['goal']==82
        assert ev("q('locate').getAttribute('aria-pressed')==='false'")
        fixed=ev('lastVP')
        left=traveller()['remaining']
        time.sleep(.18)
        assert ev('lastVP')==fixed and traveller()['remaining']<left
        ev("q('locate').click()")
        snap('portraitFollow')
        centred()
        snap('pausedRoad',"q('halt').click()")
        stopped=traveller()
        assert stopped['paused']
        # The marks layer is independent from the animated water composite.
        normal=ev("q('marks').toDataURL()")
        snap('debugRoad',"q('debugPath').click()")
        assert ev("q('marks').toDataURL()")!=normal
        snap('hiddenRoad',"q('debugPath').click()")
        assert ev("q('marks').toDataURL()")==normal and traveller()==stopped
        for key,axis,sign in [('A',0,1),('W',1,1),('S',1,-1)]:
            view_key(key,True)
            time.sleep(.12)
            view_key(key,False)
            snap('camera'+key)
            assert (actor_screen()[axis]-[600,375][axis])*sign>2
            view_key('F',True)
            view_key('F',False)
            snap('focus'+key)
            centred()
        print('Follow while moving, WASD free view, portrait and F refocus pass.',flush=True)
        time.sleep(.3)
        assert traveller()==stopped
        snap('saddle',"q('ride').click()")
        assert traveller()['mounted'] and traveller()['remaining']==stopped['remaining']
        ev("q('pace').click()")
        assert traveller()['multiplier']==2 and traveller()['paused']
        ev("q('pace').click();q('halt').click()")
        assert traveller()['multiplier']==4
        arrived(82)
        snap('narumiArrival')
        assert ev("q('identity').textContent==='鸣海城'")
        snap('turnAround',select_site(81))
        ev("q('depart').click()")
        arrived(81)
        assert abs(traveller()['y']-initial_actor['y'])<1e-6
        snap('bayView',"q('route').click();q('top').click()")
        m=ev('lastVP')
        # Click the actual sea surface in Ise Bay from an overhead view.
        x,y=239.5,280-189.5
        bay_click=(600*(1+m[0]*x+m[4]*y+m[12]),375*(1-m[1]*x-m[5]*y-m[13]))
        click_map(*bay_click)
        click_map(*bay_click)
        assert traveller()['goal']=='水上目的地',traveller()
        assert traveller()['multiplier']==4
        snap('bayRoad',"q('halt').click()")
        assert traveller()['waterLeft']>0 and not traveller()['sailing']
        ev("q('halt').click()")
        arrived('水上目的地')
        assert abs(traveller()['x']-x)<.03 and abs(traveller()['y']-(280-y))<.03,traveller()
        assert traveller()['sailing'] and ev("q('walk').disabled && q('ride').disabled")
        snap('boat',"q('locate').click()")
        snap('returnBay',select_site(81))
        ev("q('depart').click()")
        arrived(81)
        assert not traveller()['sailing'] and traveller()['mounted'] and ev("!q('ride').disabled")
        print('Ise Bay: mixed route, anchored boat and remounted rider pass.',flush=True)
        def overhead_click(x,y):
            m=ev('lastVP')
            click_map(600*(1+m[0]*x+m[4]*(280-y)+m[12]),375*(1-m[1]*x-m[5]*(280-y)-m[13]))
        snap('fordView',"q('route').click();q('top').click()")
        overhead_click(2155.5/9,1689.5/9)
        arrived('目的地')
        snap('twinFords',"q('locate').click()")
        snap('fordTop',"q('top').click()")
        overhead_click(2143.5/9,1687.5/9)
        assert traveller()['waterLeft']==0
        arrived('目的地')
        assert traveller()['fording'] and traveller()['mounted'] and not traveller()['sailing']
        snap('fordRider',"q('locate').click()")
        snap('fordReturn',select_site(81))
        ev("q('walk').click();q('depart').click()")
        arrived(81)
        assert not traveller()['fording'] and not traveller()['sailing']
        print('Twin river mouths: both fords pass on horseback, walk back to Kiyosu.',flush=True)
        snap('groundClick',"q('walk').click();q('locate').click();q('top').click()")
        click_map(740,375)
        assert not traveller()['paused'] and traveller()['multiplier']==1
        arrived('目的地')
        centred()
        assert traveller()['x']>initial_actor['x']+.5
        snap('onLand')
        snap('biwaFlags',"document.querySelectorAll('nav button')[2].click()")
        rects=ev("q('marks').dataset.rects")
        x,y=plate(98)
        for u,v in [(x,y),(x+15,y),(20,300),(x-15,y),(x,y),(20,300)]:
            call('Input.dispatchMouseEvent',type='mouseMoved',x=u,y=v)
            assert ev("q('marks').dataset.rects")==rects,'name flags jumped on hover'
        print('Travel: walk/ride, pause, Narumi and Kiyosu arrival, terrain click and fixed hover rectangles pass.',flush=True)
        snap('beforeOkazaki',"q('route').click();q('ride').click()")
        # Subtract camera translation from the banner centre, including the
        # final frames when the traveller's status label crosses the banner.
        ev("""window.offsets=[]
          window.observeTown=new MutationObserver(()=>{
            const rect=JSON.parse(q('marks').dataset.rects).find(b=>b[0]===205)
            if(!rect)return
            const [,l,t,r,b]=rect,m=lastVP
            const x=600*(1+m[0]*245.5+m[4]*86.5+m[12])
            const y=375*(1-m[1]*245.5-m[5]*86.5-m[13])
            offsets.push([(l+r)/2-x,(t+b)/2-y])
          })
          observeTown.observe(q('marks'),{attributes:true,attributeFilter:['data-rects']})""")
        town_click=plate(205)
        click_map(*town_click,button='right')
        click_map(*town_click,button='right')
        assert traveller()['goal']==205 and traveller()['multiplier']==4
        arrived(205)
        snap('okazakiBanner')
        plate(205)
        offsets=np.array(ev('observeTown.disconnect();offsets'))
        assert len(offsets)>2 and np.ptp(offsets,axis=0).max()<1,offsets
        print('Okazaki banner stayed anchored through arrival.',flush=True)
        call('Page.reload')
        for _ in range(250):
            if ev("!!document.querySelector('#map')?.dataset.frame"):break
            time.sleep(.08)
        ev("window.q=id=>document.getElementById(id)")
        snap('newGame')
        assert ev("""Array.from(q('place').options).every((o,i)=>{
          q('place').value=o.value;q('place').dispatchEvent(new Event('change'))
          return Number(o.value)===i+1 && o.text.startsWith(q('identity').textContent) &&
                 q('enter').textContent==='进入'+q('identity').textContent
        })""")
        snap('country',"q('home').click()")
        assert ev("Number(q('marks').dataset.markers)")==270
        snap('chart',"document.querySelectorAll('nav button')[10].click()")
        assert set(ev("q('map').dataset.buildings").split(','))=={'243','244','245','246'}
        # A single-channel forest mask must never replace the overseas map.
        assert screen()[100:-100,300:-100,1:].mean()>10
        for i in (243,244,245,246,156,114,70,273):
            snap('port'+str(i),select_site(i))
            assert str(i) in ev("q('map').dataset.buildings").split(',')
            assert str(i) in ev("q('marks').dataset.flags").split(',')
        snap('directory',"q('directory').open=true;q('find').value='织田家';q('find').oninput()")
        assert ev("q('place').length===4")
        ev("q('find').value='';q('find').oninput()")
        snap('kiyosu',select_site(81))
        assert ev("q('map').dataset.buildings.includes('81') && q('place').value==='81'")
        snap('castlePlan',"q('top').click();document.body.classList.add('clean')")
        snap('castleSide',"q('reset').click()")
        call('Input.dispatchMouseEvent',type='mouseWheel',x=600,y=375,deltaX=0,deltaY=-950)
        snap('castleMax')
        snap('castle64',"q('route').click()")
        snap('fiveSites',"document.body.classList.remove('clean');q('route').click()")
        assert {81,206,82,205,78} <= set(map(int,ev("q('map').dataset.buildings").split(',')))
        assert {'81','206','82','205','78'}<=set(ev("q('marks').dataset.flags").split(','))
        mat = np.array(ev('lastVP')).reshape(4,4).T
        # Pick the floating name banner, well above the 3D walls.
        xn,yn,*_=mat @ [240.5,280-184.5,1.10,1]
        for event in ['mouseMoved','mousePressed','mouseReleased']:
            call('Input.dispatchMouseEvent',type=event,button='left',buttons=int(event=='mousePressed'),
                 x=(1+xn)*600,y=(1-yn)*375-64)
        snap('pickedFlag')
        assert ev("!q('commands').hidden && q('place').value==='81'")
        assert not ev("document.body.classList.contains('observing')")
        assert np.array_equal(mat,np.array(ev('lastVP')).reshape(4,4).T)
        # Bare terrain just beyond the wall used to fall within the radial target.
        click_map(370,101)
        assert not ev("document.body.classList.contains('observing')")
        ev("if(!q('halt').disabled)q('halt').click()")
        snap('overviewAgain',"q('route').click()")
        for i,x,y,z in [(81,240.5,184.5,1.10),(206,240.5,187.25,.25)]:
            xn,yn,*_=mat @ [x,280-y,z,1]
            for event in ['mousePressed','mouseReleased']:
                call('Input.dispatchMouseEvent',type=event,button='left',buttons=int(event=='mousePressed'),
                     x=(1+xn)*600,y=(1-yn)*375)
            snap('picked'+str(i))
            assert ev("q('place').value")==str(i)
            assert ev("document.body.classList.contains('observing')")
            assert ev("q('commands').getBoundingClientRect().right/innerWidth")<.40
            assert ev("q('summaryText').textContent.includes(q('identity').textContent)")
            detail=np.array(ev('lastVP')).reshape(4,4).T
            assert .30<(detail @ [x,280-y,0,1])[0]<.45
            snap('fold'+str(i),"q('foldSite').click()")
            assert ev("q('commands').offsetWidth===0")
            snap('unfold'+str(i),"q('foldSite').click()")
            assert np.array_equal(detail,np.array(ev('lastVP')).reshape(4,4).T)
            snap('exit'+str(i),"q('returnMap').click()")
            assert np.array_equal(mat,np.array(ev('lastVP')).reshape(4,4).T)
            ev("q('route').click()")
            snap('overview'+str(i))
        snap('resetSite',select_site(81))
        snap('fixedLight',"q('flow').click();document.body.classList.add('clean')")
        initial=screen()
        snap('scaffolding',"q('expand').click()")
        assert np.count_nonzero(np.max(abs(screen()-initial),axis=2)>10)>150
        snap('noWorks',"q('undo').click()")
        assert np.array_equal(initial,screen())
        ev("q('flow').click();document.body.classList.remove('clean')")
        snap('building',"q('expand').click()")
        assert ev("q('sizeText').textContent.includes('13 /') && q('works').textContent.includes('施工中')")
        snap('cancelled',"q('undo').click()")
        assert ev("q('undo').disabled")
        snap('at14',"q('expand').click();q('expand').click()")
        assert ev("q('sizeText').textContent.includes('14 /') && q('townText').textContent.includes('002')")
        snap('pending15',"q('expand').click()")
        assert ev("q('works').textContent.includes('001')")
        enter(2)
        snap('expanded',"q('expand').click()")
        assert ev("q('sizeText').textContent.includes('15 /') && q('townText').textContent.includes('001')")
        enter(1)
        call('Page.reload')
        for _ in range(250):
            if ev("!!document.querySelector('#map')?.dataset.frame"):
                break
            time.sleep(.08)
        ev("window.q=id=>document.getElementById(id)")
        snap('reloaded',select_site(81))
        assert ev("q('sizeText').textContent.includes('15 /')")
        for i,view in [(206,20),(82,2),(205,20),(78,2),(85,9),(269,33),(247,30)]:
            snap('site'+str(i),select_site(i))
            assert str(i) in ev("q('map').dataset.buildings").split(',')
            assert f'{view:03}' in ev("q('townText').textContent")
            if i in (206,269,247):
                enter(view,walk=i==206)
                if i==206:
                    snap('market8',"q('expand').click();q('expand').click()")
                    assert ev("q('townText').textContent.includes('019')")
                    enter(19,walk=True)
                    ev(select_site(81))
                    assert ev("q('sizeText').textContent.includes('15 /')")
                    ev(select_site(206))
                    assert ev("q('sizeText').textContent.includes('8 /')")
                limit=30 if i==206 else 22
                snap('max'+str(i),"for(let k=0;k<60;k++)q('expand').click()")
                assert ev("q('expand').disabled && q('sizeText').textContent.includes('"+str(limit)+" /')")
                ev("q('undo').click()")
        snap('saved',select_site(81))
        assert ev("q('sizeText').textContent.includes('15 /')")
        snap('max81',"for(let k=0;k<60;k++)q('expand').click()")
        assert ev("q('expand').disabled && q('townText').textContent.includes('000')")
        ev("q('undo').click()")
        print('8 sites, picking, staging, cancellation, reload, limits, 6 offline Town entries and returns pass.',flush=True)
        snap('coast',"document.querySelectorAll('nav button')[7].click()")
        t0=screen()
        time.sleep(.6)
        t1=screen()
        moving=np.max(np.abs(t1-t0),axis=2)>4
        print('Moving water pixels',int(moving.sum()),'instances',ev('q("map").dataset.instances'),flush=True)
        assert moving.sum()>500 and moving.mean()<.9
        # Hold water phase fixed for the exact camera-restoration checks.
        snap('paused',"q('flow').click()")
        t0=screen()
        time.sleep(.2)
        assert np.array_equal(t0,screen())
        call('Input.dispatchMouseEvent',type='mouseWheel',x=600,y=375,deltaX=0,deltaY=-970)
        snap('closeCoast',"document.body.classList.add('clean')")
        snap('nearCoast',"q('reset').click()")
        ev("document.body.classList.remove('clean')")
        assert snap('plainCoast',"q('relief').click()") != snap('detailedCoast',"q('relief').click()")
        # The cap must stay in frame and keep both its white crest and blue
        # slopes as the full-detail terrain material replaces the painting.
        ev("document.querySelectorAll('nav button')[3].click();document.body.classList.add('clean')")
        for key, delta in [('fuji',0),('fujiNear',-730),('fujiSummit',-900),('fujiTop',0)]:
            if delta:
                call('Input.dispatchMouseEvent',type='mouseWheel',x=600,y=375,deltaX=0,deltaY=delta)
            snap(key,"q('top').click()" if key=='fujiTop' else '')
            center=screen()[48:525,435:765]
            r,g,b=center.transpose(2,0,1)
            white=np.min(center,axis=2)>218
            blue=(b-r>28)&(b>145)&(g>r)&(b>g)
            print(key,'white / blue',int(white.sum()),int(blue.sum()),flush=True)
            assert white.sum()>100 and blue.sum()>1000,key
        ev("document.body.classList.remove('clean')")
        frames = {snap('view'+str(i), f"document.querySelectorAll('nav button')[{i}].click()") for i in range(9)}
        assert len(frames)==9
        assert int(ev('q("map").dataset.instances'))>100
        assert snap('bare',"q('woods').click()") not in frames
        assert snap('forest',"q('woods').click()") in frames
        call('Input.dispatchMouseEvent',type='mouseWheel',x=600,y=375,deltaX=0,deltaY=-970)
        snap('closeForest',"document.body.classList.add('clean')")
        ev("document.body.classList.remove('clean')")
        snap('near',"document.querySelectorAll('nav button')[6].click()")
        snap('delta',"q('top').click()")
        assert abs(ev('lastVP[9]'))<1e-7
        Image.MAX_IMAGE_PIXELS=15840*10080
        with Image.open(root/'input/japanmap_hires.png') as source:
            for i,x,y in [(6,321,184),(4,159,191),(2,224,178),(1,239,187)]:
                snap('native'+str(i),f"document.querySelectorAll('nav button')[{i}].click();q('native').click();document.body.classList.add('clean')")
                img=base64.b64decode(call('Page.captureScreenshot',format='png')['data'])
                actual=np.asarray(Image.open(io.BytesIO(img)).convert('RGB'),dtype='i2')
                expected=np.asarray(source.crop((36*x-600,36*y-375,36*x+600,36*y+375)),dtype='i2')
                diff=np.abs(actual-expected)
                print('Native viewport',i,'RGB MAE',round(diff.mean(),3),'exact',round(np.mean(np.all(diff==0,axis=2)),4),flush=True)
                assert diff.mean()<5
                ev("document.body.classList.remove('clean')")
        base=snap('base',"document.querySelectorAll('nav button')[1].click()")
        matrix=ev('lastVP')
        assert len(matrix)==16
        def set_value(name,value):
            return f"q('{name}').value='{value}';q('{name}').dispatchEvent(new Event('input',{{bubbles:true}}))"
        for key,value,initial in [('field',0,2),('field',1,2),('sun',120,306),('gain',0,85)]:
            assert snap(key+str(value),set_value(key,value)) != base
            if key=='field':
                assert ev('lastVP')==matrix
            assert snap('restored',set_value(key,initial)) == base
        for key in ['art','water','ways','roads','sites']:
            action=f"q('{key}').click()"
            assert snap(key,action)!=base,key
            assert snap('restored',action)==base
        for button,mask in [('left',1),('right',2)]:
            for event,x,y in [('mousePressed',600,360),('mouseMoved',714,408),('mouseReleased',714,408)]:
                call('Input.dispatchMouseEvent',type=event,button=button,buttons=0 if event=='mouseReleased' else mask,x=x,y=y)
            assert snap(button)!=base
            # A pan preserves the projected axes. An orbit changes them.
            assert (ev('lastVP')[:12]==matrix[:12])==(button=='left'),button
            assert snap('restored',"q('reset').click()")==base
        call('Input.dispatchMouseEvent',type='mouseWheel',x=650,y=375,deltaX=0,deltaY=-230)
        assert snap('zoom')!=base
        call('Emulation.setDeviceMetricsOverride',width=720,height=480,deviceScaleFactor=1,mobile=False)
        snap('narrowNative',"q('native').click()")
        assert int(ev('q("map").dataset.instances'))==0
        call('Emulation.setDeviceMetricsOverride',width=1600,height=900,deviceScaleFactor=1,mobile=False)
        snap('wide',"document.querySelector('nav button').click()")
        mat = np.array(ev('lastVP')).reshape(4,4).T
        for x,y in [(0,0),(440,0),(0,280),(440,280)]:
            clip = mat @ [x,y,0,1]
            assert abs(clip[0])<=clip[3] and abs(clip[1])<=clip[3]
        assert not errors and not external,(errors,external)
        print('Offline Chrome:',call('Browser.getVersion')['product'],'9 views, water animation, vegetation, A/B, light, height, layers, orbit, pan, zoom, reset pass.')
    finally:
        if sock:
            try:
                sock.send(json.dumps(dict(id=12345,method='Browser.close')))
                sock.close()
            except OSError:
                pass
        try:
            proc.wait(timeout=4)
        except subprocess.TimeoutExpired:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == '__main__':
    data_checks()
    html = (root/'dist/world.html').read_bytes()
    assert html == page(root), 'Stale preview. Run npm run build -- --world'
    if '--captures' in sys.argv:
        captures = Path(tempfile.mkdtemp(prefix='world-views-'))
        print('Captures', captures, flush=True)
    with tempfile.TemporaryDirectory(prefix='world-check-',ignore_cleanup_errors=True) as td:
        browser_checks(html,Path(td))
    print('PASS',hashlib.sha256(html).hexdigest())

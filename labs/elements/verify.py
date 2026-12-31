import tempfile,subprocess,os,sys,time,json,base64,urllib.request,websocket
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools'))
from lab_browser import connect, wait_for_dom
sys.stdout.reconfigure(encoding='utf-8')
with tempfile.TemporaryDirectory(prefix='elements-',ignore_cleanup_errors=True) as tmp:
    def open_browser():
        global p,ws
        port=Path(tmp)/'DevToolsActivePort'
        previous=port.stat().st_mtime_ns if port.exists() else None
        p=subprocess.Popen([os.environ['ProgramFiles']+'/Google/Chrome/Application/chrome.exe','--headless','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+tmp,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(150):
            try:
                lines=port.read_text().splitlines()
                if len(lines)>=2 and lines[0].isdigit() and port.stat().st_mtime_ns!=previous:break
            except (FileNotFoundError,PermissionError):
                pass  # Chrome can still hold the file exclusively during startup.
            time.sleep(.1)
        else:raise RuntimeError('Chrome did not publish its DevTools port')
        tabs=json.load(urllib.request.urlopen('http://127.0.0.1:'+lines[0]+'/json/list'))
        ws=websocket.create_connection(next(t for t in tabs if t['type']=='page')['webSocketDebuggerUrl'],suppress_origin=True,timeout=70)
        call('Runtime.enable')
        call('Network.enable')
        call('Network.emulateNetworkConditions',offline=True,latency=0,downloadThroughput=0,uploadThroughput=0)
        call('Emulation.setDeviceMetricsOverride',width=1920,height=1080,deviceScaleFactor=1,mobile=False)
    p=None
    try:
        call,js=connect(lambda:ws)
        open_browser()
        kama_review=any(arg in sys.argv for arg in ('--kama-loop','--kama-moves'))
        entry='kama' if kama_review else 'kenjutsu' if '--duel' in sys.argv else 'raid' if '--raid' in sys.argv else 'index'
        classic=entry=='kenjutsu' and '--classic' in sys.argv
        url=Path(f'candidate/{entry}.html').resolve().as_uri()
        if '--assembly' in sys.argv:url=Path('candidate/combat-study.html').resolve().as_uri()
        if classic:url=Path('candidate/kenjutsu-classic.html').resolve().as_uri()
        call('Page.navigate',url=url)
        def until(condition,timeout=20):return wait_for_dom(js,condition,timeout)
        if '--assembly' in sys.argv:
            until("document.querySelector('output')?.textContent.includes('/')")
            js("""import('three').then(T=>{
                T.Scene.prototype.onBeforeRender=function(){
                    window.blades=[]
                    this.traverseVisible(o=>{if(o.name.includes('Sword'))blades.push(o.name)})
                }
            })""")
            for kind,expected in [('1H',['1H_Sword']),('Dualwield',['1H_Sword','1H_Sword_Offhand']),('2H',['2H_Sword'])]:
                js("""(()=>{const el=document.querySelector('#clip')
                    el.value=[...el.options].find(o=>o.value.startsWith('%s_')).value
                    el.dispatchEvent(new Event('change'))
                })()"""%kind)
                until("window.blades && JSON.stringify(blades.sort())==="+json.dumps(json.dumps(expected,separators=(',',':'))))
                print(kind,js('blades'))
            call('Browser.close')
            sys.exit(0)
        if kama_review:
            from kama_review import record
            record(call,js,until,Path(tmp),'--kama-moves' in sys.argv)
            call('Browser.close')
            sys.exit(0)
        until("document.querySelector('#raid')?.dataset.phase==='ready'" if '--duel' in sys.argv else "document.querySelector('#raid')?.dataset.phase==='camp'" if '--raid' in sys.argv else "document.querySelector('#task')?.textContent.length>0")
        def shot(name):
            if '--shots' in sys.argv:
                Path(out,name+'.jpg').write_bytes(base64.b64decode(call('Page.captureScreenshot',format='jpeg',quality=90)['data']))
        if '--shots' in sys.argv:
            out=tempfile.mkdtemp(prefix='elements-views-')
            print(out,flush=True)
        def click(selector):
            js("document.querySelector("+json.dumps(selector)+").scrollIntoView({block:'nearest'})")
            assert js("document.querySelector("+json.dumps(selector)+").getClientRects().length>0"),selector
            x,y=js("(()=>{const r=document.querySelector("+json.dumps(selector)+").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
            mouse(x,y)
        def mouse(x,y,button='left'):
            for action in ['mouseMoved','mousePressed','mouseReleased']:
                call('Input.dispatchMouseEvent',type=action,x=x,y=y,button=button,clickCount=1)
        print(js("(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()"))
        def press(key):
            for kind in ['keyDown','keyUp']:call('Input.dispatchKeyEvent',type=kind,code='Key'+key.upper(),key=key)
        assert js("import('three').then(m=>m.REVISION)")=='188'
        if '--duel' in sys.argv:
            # Advance the rendered page through the public gamepad interface.
            call('Emulation.setFocusEmulationEnabled',enabled=True)
            # Capture only checksums of buffers that actually reach Web Audio playback.
            import hashlib,wave
            cues={}
            nioh=Path('dojo-local/nioh')
            modern=nioh.is_dir() and not classic
            for directory in [Path('../emberfall/local-audio'),Path('dojo-local')]+([nioh] if modern else []):
                for sample in json.loads((directory/'manifest.json').read_text('utf8'))['samples']:
                    with wave.open(str(directory/sample['file'])) as wav:
                        cues[hashlib.sha256(wav.readframes(wav.getnframes())).hexdigest()]=('nioh/' if directory==nioh else '')+sample['file']
            def heard():
                hashes=js('Promise.all(played.splice(0))')
                assert all(h in cues for h in hashes), 'Unexpected audio source in dojo'
                return [cues[h] for h in hashes]
            def strikes():
                # The approaching master can still take a step during the player's windup.
                return [s for s in heard() if not s.startswith(('nioh/WALK_','nioh/RUN_'))]
            # Provide real browser activation before simulated gamepad input.
            press('H')
            js("""window.played=[]
              const resume=AudioContext.prototype.resume
              AudioContext.prototype.resume=function(){window.soundContext=this;return resume.call(this)}
              const startSource=AudioBufferSourceNode.prototype.start
              AudioBufferSourceNode.prototype.start=function(...args){
                startSource.apply(this,args)
                const pcm=Int16Array.from(this.buffer.getChannelData(0),v=>v*32768)
                played.push(crypto.subtle.digest('SHA-256',pcm).then(h=>
                  Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')))
              }
              window.demo={id:'Xbox',connected:true,index:0,mapping:'standard',
              buttons:Array.from({length:18},()=>({pressed:false})),axes:[0,0,0,0]}
              Object.defineProperty(navigator,'getGamepads',{value:()=>[demo]})
              window.q=[];window.requestAnimationFrame=fn=>q.push(fn)
              window.phase=()=>document.querySelector('#raid').dataset.phase
              window.hp=()=>Number(document.querySelector('.locked .posture')?.dataset.hp)/1.5
              window.step=(n,...buttons)=>{
                demo.buttons.forEach((b,i)=>b.pressed=buttons.includes(i))
                for(let i=0;i<n;i++){
                  sim+=1000/60
                  for(const fn of q.splice(0))fn(sim)
                }
                return phase()
              };true""")
            until("q.length>0")
            assert js("window.sim=performance.now();step(2)")=='ready'
            assert js("document.title==='剑术道馆'&&document.querySelectorAll('#foeHUD>div').length===1")
            shot('ready')
            if '--rivals' in sys.argv:
                for label in ('馆主','足轻','师范'):
                    for kind in ['keyDown','keyUp']:call('Input.dispatchKeyEvent',type=kind,code='F3',key='F3')
                    assert js("step(1);document.querySelector('#result').innerText.includes("+json.dumps(label)+")"),label
                for label in ('馆主','足轻','师范'):
                    assert js("step(1,15);step(1);document.querySelector('#result').innerText.includes("+json.dumps(label)+")"),label
                print('Three rivals, keyboard and gamepad selection OK',flush=True)
            if '--boss' in sys.argv or '--footman' in sys.argv:
                boss='--boss' in sys.argv
                for _ in range(1 if boss else 2):
                    js("step(1,15);step(1)")
                assert js("step(1,0);step(1);step(1,11);step(42)")=='running'
                life="Number(document.querySelector('.locked .posture').dataset.hp)"
                assert js(life)==(240 if boss else 110)
                # Both have committed or are closing at the first contact.
                # The boss can read the second windup after its stagger ends.
                js("step(1,7);step(31)")
                shot('opening')
                assert js(life)==(196 if boss else 66)
                js("step(1,7);step(47)")
                assert js(life)==(196 if boss else 22),js(life)
                sounds=heard()
                if modern:assert any(s.startswith('nioh/roll-') for s in sounds)==boss,sounds
                print('Two heavies against', 'boss' if boss else 'footman',js(life),flush=True)
                shot('response')
                js("step(140)")
                assert js("parseFloat(document.querySelector('#hpText').textContent)")<150
                shot('counter')
                print('Rival answered the player attack',flush=True)
                call('Browser.close')
                sys.exit(0)
            assert js("step(1,0);step(1)")=='running'
            if '--sounds' in sys.argv:
                assert modern,'Run prepare-sound.py and rebuild first'
                js('step(108)')
                sounds=strikes()
                assert any(s.startswith('nioh/hurt-') for s in sounds),sounds
                print('Player hurt',sounds,flush=True)
                js("""window.rackUI=s=>document.querySelector('#armory')?.shadowRoot.querySelector(s)
                    window.selectGroup=k=>{
                      const el=rackUI('#group');el.value=k;el.dispatchEvent(new Event('change'))
                    };true""")
                # Start out of reach. Collect the actual buffers, including the paired
                # layers on 5211 and both different variants of the double cut.
                for group,move,button,n,expected in [
                    ('katana',2100,5,20,['KATANA_S']),('dual',2100,5,22,['KATANA_S','KATANA_S']),
                    ('yari',2300,7,29,['KATANA_STAB']),('axe',2100,5,34,['AXE_S']),
                    ('odachi',2100,5,25,['TACHI_S']),('tonfa',2100,5,20,['spin','TONFA_S']),
                    ('kama',5211,6,36,['KAMA_L','WEIGHT_M','WEIGHT_L']*2)]:
                    js('step(1,8);step(2)')
                    until("!!rackUI('#group')")
                    js(f"selectGroup('{group}')")
                    until("!!rackUI('#apply:enabled')")
                    js(f"""rackUI('#query').value='{move}'
                        rackUI('#query').dispatchEvent(new Event('input'))
                        rackUI('[data-id="{move}"]').click();step(1,0);step(4)""")
                    assert js("phase()")=='running'
                    until("soundContext.state==='running' && !!document.querySelector('#raid').shadowRoot.querySelector('.studyInfo')")
                    js("step(1,11);step(3)")
                    heard()
                    js(f"step(1,{button});step({n})")
                    sounds=strikes()
                    assert [s.rsplit('-',1)[0] for s in sounds]==['nioh/'+cue for cue in expected],(group,sounds,js("document.querySelector('#raid').shadowRoot.querySelector('.studyInfo').innerText"))
                    if group=='dual':assert sounds[0]!=sounds[1]
                    print(group,move,sounds,flush=True)
                js("step(72);step(1,1);step(6)")
                sounds=heard()
                assert any(s.startswith('nioh/roll-') for s in sounds),sounds
                js("step(50);step(1,0);step(38)")
                sounds=heard()
                assert sounds.count('nioh/land-0.wav')==1,sounds
                js("demo.axes[0]=1;step(55);demo.axes[0]=0;step(40)")
                sounds=heard()
                assert any(s.startswith('nioh/RUN_') for s in sounds),sounds
                js("step(45)")
                assert not heard()
                print('Seven live weapon sets, variant rotation, roll, landing, run and stop OK')
                call('Browser.close')
                sys.exit(0)
            if '--save' in sys.argv:
                # Equip a reserve spear without changing the sword used to win.
                js("""window.ui=s=>document.querySelector('#raid').shadowRoot.querySelector(s)
                    window.tapPad=n=>{step(1,n);step(1)}
                    tapPad(9);tapPad(13);tapPad(15);true""")
                assert js("!!ui('[data-act=slot12].focus')")
                assert js("tapPad(0);tapPad(13);tapPad(0);ui('[data-act=slot12] span').innerText")=='长枪'
                js("tapPad(1);true")
                # The menu suspends Web Audio. Await its asynchronous resume
                # before compressing the entire approach into one JS call.
                until("soundContext.state==='running'")
            assert js("step(1,11);step(42)")=='running'
            approach=heard()
            if modern:
                assert approach and all(s.startswith(('nioh/WALK_','nioh/RUN_')) for s in approach),approach
            else:assert not approach,approach
            shot('single')
            if '--break-test' in sys.argv:
                js("window.pressure=()=>parseFloat(document.querySelector('#playerPosture').style.getPropertyValue('--pressure'))")
                js("step(1,7);step(31);step(1,7);step(31)")
                for _ in range(25):
                    if js("step(1);!!document.querySelector('#playerPosture.broken')"):break
                assert js('pressure()')==100,js('pressure()')
                shot('player-break')
                for frame in range(1,91):
                    pressure,broken,life=js("""step(1);[pressure(),!!document.querySelector('#playerPosture.broken'),
                      parseFloat(document.querySelector('#hpText').textContent)]""")
                    if frame==42:shot('player-punished')
                    if not broken:break
                    assert pressure==100,(frame,pressure)
                assert frame==88 and life<150 and pressure==100,(frame,life,pressure)
                assert js('step(5);pressure()')<100
                shot('player-regain')
                print('Player break, 78 locked steps + 10 frozen, follow-up and natural recovery OK',flush=True)
                call('Browser.close')
                sys.exit(0)
            if '--combat-film' in sys.argv:
                import av,cv2,numpy as np
                broken='--break-film' in sys.argv
                film=Path('dojo-local/dojo-break.mp4' if broken else 'dojo-local/dojo-impact.mp4')
                length=180 if broken else 105
                with av.open(str(film),'w') as movie:
                    video=movie.add_stream('libx264',rate=30)
                    video.width,video.height=1920,1080
                    video.pix_fmt='yuv420p'
                    video.options={'crf':'16','preset':'fast'}
                    for frame in range(length):
                        attack=frame in ((0,32) if broken else (0,18,50))
                        js(('step(1,7)' if broken else 'step(1,5)') if attack else 'step(1)')
                        data=base64.b64decode(call('Page.captureScreenshot',format='jpeg',quality=94)['data'])
                        if frame in (17,23,48,86,93) and '--shots' in sys.argv:
                            Path(out,f'film-{frame}.jpg').write_bytes(data)
                        pic=cv2.imdecode(np.frombuffer(data,np.uint8),cv2.IMREAD_COLOR)
                        movie.mux(video.encode(av.VideoFrame.from_ndarray(pic,format='bgr24')))
                    movie.mux(video.encode())
                with av.open(str(film)) as movie:
                    assert sum(1 for _ in movie.decode(video=0))==length
                print(film.resolve(),length,'steps, half speed',flush=True)
                call('Browser.close')
                sys.exit(0)
            if '--combo' in sys.argv:
                # Read the rendered HUD without a debug hook. Release after
                # twelve ticks, then optionally tap again during hit stop.
                use_mouse='--mouse' in sys.argv
                if use_mouse:
                    call('Input.dispatchMouseEvent',type='mousePressed',x=960,y=540,button='left',buttons=1,clickCount=1)
                    js("step(12)")
                    call('Input.dispatchMouseEvent',type='mouseReleased',x=960,y=540,button='left',buttons=0,clickCount=1)
                    js("step(6)")
                else:js("step(12,5);step(6)")
                assert 82 < js("hp()") < 83
                shot('combo-impact')
                tap='--tap' in sys.argv
                if tap:
                    if use_mouse:
                        mouse(960,540)
                        js("step(1)")
                    else:js("step(1,5)")
                js("step(18)")
                cost=js("parseFloat(document.querySelector('#kiBar').style.width)")
                assert cost==(76 if tap else 88),cost
                shot('combo-transfer')
                js("step(16)")
                hp=js("hp()")
                assert (65<hp<66 if tap else 82<hp<83),(hp,cost)
                print('Mouse' if use_mouse else 'RB','release, hit-stop tap' if tap else 'release only',cost,hp,flush=True)
                call('Browser.close')
                sys.exit(0)
            assert js("step(1,5);step(12);hp()") == 100
            sounds=strikes()
            assert len(sounds)==1 and sounds[0].startswith('nioh/KATANA_S-' if modern else 'swing-'),sounds
            shot('before')
            assert 82 < js("step(5);hp()") < 83
            sounds=strikes()
            assert len(sounds)==1 and sounds[0].startswith('nioh/cut-' if modern else 'cut-'),sounds
            shot('contact')
            assert 82 < js("step(13);hp()") < 83
            shot('recoil')
            for _ in range(23):
                if js("step(1,5);step(15)")!='running':break
            assert js('phase()')=='won',js("[phase(),hp(),document.querySelector('#hpText').textContent]")
            assert js('step(68)')=='won'
            shot('win')
            assert js("step(2,0);step(2)")=='running'
            if '--save' in sys.argv:
                assert js("tapPad(9);ui('[data-act=slot12] span').innerText")=='长枪'
                shot('save-retry')
                print('Victory and A retry retained custom right-hand slot III')
                call('Browser.close')
                sys.exit(0)
            sounds=heard()
            assert any(s.startswith('fall-') for s in sounds),sounds
            assert any(s.startswith('nioh/guard-' if modern else 'guard-') for s in sounds),sounds
            assert js('step(1,3,5);step(1);step(1,11);step(38)')=='running'
            shot('two-handed')
            assert js('step(31);step(12,4)')=='running'
            sounds=heard()
            assert 'parry-0.wav' in sounds,sounds
            js("""window.pressure=()=>['#playerPosture','#foeHUD .posture'].map(selector=>
              parseFloat(document.querySelector(selector).style.getPropertyValue('--pressure')));true""")
            assert js('pressure()')==[0,54],js('pressure()')
            # The lens matches the reference extent on this deflection. The life bar stays live.
            palette=Path('dojo-local/hud.rgb').read_bytes()
            strip=js("""Array.from(document.querySelector('.locked canvas').getContext('2d')
                .getImageData(0,14,144,7).data)""")
            for i in range(144*7):
                x,y=i%144,14+i//144
                visible=min(x,143-x)>=[10,8,4,0,4,9,13][y-14]
                assert strip[4*i+3]==(255 if visible else 0),(x,y)
                if visible:
                    offset=(144*y+x)*3
                    assert bytes(strip[4*i:4*i+3])==palette[offset:offset+3],(x,y)
            assert js("!document.querySelector('.locked .lockDot').hidden")
            assert js("['#score','#loadout','#vitals'].every(s=>!document.querySelector(s).getClientRects().length)")
            time.sleep(.10)
            shot('deflect')
            # Keep holding through the next (heavy) blow. Only the first was timed.
            own,foe=js("step(84,4);pressure()")
            assert own==23 and foe>80,(own,foe)
            if modern:
                sounds=heard()
                assert any(s.startswith('nioh/brace-') for s in sounds),sounds
            time.sleep(.12)
            shot('guard')
            assert js('step(32,4);pressure()[0]')==own
            assert js('step(12);pressure()[0]')<own
            for _ in range(24):
                if js("step(10,4);!!document.querySelector('#foeHUD .posture.broken')"):break
            assert js('pressure()[1]')==100
            if modern:
                sounds=heard()
                assert any(s.startswith('nioh/break-') for s in sounds),sounds
            assert js("document.querySelector('#raid').shadowRoot.querySelector('#caption').textContent")== '对手破防'
            time.sleep(.12)
            shot('break')
            for kind in ['keyDown','keyUp']:call('Input.dispatchKeyEvent',type=kind,code='Tab',key='Tab')
            assert js("step(5);document.querySelector('#playerPosture').classList.contains('overhead')&&pressure()[1]===100")
            assert js("""(()=>{
              const ui=document.querySelector('#raid').shadowRoot
              const bar=document.querySelector('#playerPosture').getBoundingClientRect()
              return bar.bottom<ui.querySelector('.fieldTips').getBoundingClientRect().top &&
                bar.top>ui.querySelector('#caption').getBoundingClientRect().bottom
            })()""")
            shot('sky-guard')
            print('duel, posture (deflect, block, hold, release, break, overhead), victory, retry and local audio OK',flush=True)
            call('Browser.close')
            sys.exit(0)
        if '--raid' in sys.argv:
            until("document.querySelector('#raid')?.dataset.phase==='camp'")
            call('Emulation.setFocusEmulationEnabled',enabled=True)
            js("window.ui=s=>document.querySelector('#raid')?.shadowRoot.querySelector(s);window.txt=s=>ui(s)?.innerText||'';true")
            def key(code,down=None):
                for kind in (['keyDown','keyUp'] if down is None else ['keyDown' if down else 'keyUp']):
                    call('Input.dispatchKeyEvent',type=kind,code=code,key=code)
            def frames(n=2):
                js("new Promise(resolve=>{let i="+str(n)+";function step(){if(!--i)resolve(true);else requestAnimationFrame(step)};requestAnimationFrame(step)})")
            def state(expr):
                frames()
                if not js('Boolean('+expr+')'):raise AssertionError((expr,js("txt('main').slice(0,440)")))
            def pointer(x,y):
                call('Input.dispatchMouseEvent',type='mouseMoved',x=x,y=y,button='none')
                frames()
            def tap(button='left',x=960,y=540):
                for kind in ('mousePressed','mouseReleased'):
                    call('Input.dispatchMouseEvent',type=kind,x=x,y=y,button=button,clickCount=1)
                frames()
            js("window.demo={id:'Xbox',connected:true,index:0,mapping:'standard',buttons:Array.from({length:18},()=>({pressed:false})),axes:[0,0,0,0]};Object.defineProperty(navigator,'getGamepads',{value:()=>[demo]});true")
            def buttons(*idx):
                js("demo.buttons.forEach((b,i)=>b.pressed="+json.dumps(idx)+".includes(i))")
                frames()
            def pad(*idx):
                buttons(*idx)
                buttons()
            frames()
            state("getComputedStyle(ui('.cross .relic')).backgroundPositionX!=='0%' && getComputedStyle(ui('.cross [aria-label=打刀]')).backgroundImage!=='none'")
            frames(14)
            shot('camp')
            state("txt('#talk').includes('师范') && txt('.ability').includes('居合')")
            if '--armor' in sys.argv:
                js("""import('three').then(T=>{
                  T.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
                    if(!camera.isPerspectiveCamera||camera.position.y<0)return
                    const parts=this.children.filter(m=>m.geometry?.name?.startsWith('armor/'))
                    if(parts.length!==5)return
                    window.plates=parts.filter(m=>m.geometry.instanceCount).map(m=>{
                      const g=m.geometry
                      return [g.name,g.instanceCount,g.index.count,...Array.from(g.attributes.motion.array.slice(0,4))]
                    })
                  }
                })""")
                frames(6)
                assert js('plates.length')==0
                for phase in ['heavy','light']:
                    pad(9)
                    for zone in range(5):
                        for _ in range(7):
                            if js(f"!!ui('[data-act=zone{zone}].focus')"):break
                            pad(13)
                        state(f"ui('[data-act=zone{zone}].focus')")
                        pad(0)
                        state("ui('.choice.focus')")
                        pad(0)
                    shot(phase+'-menu')
                    pad(1)
                    frames(15)
                    plates=js('plates')
                    print(phase,plates,flush=True)
                    saved=js("JSON.parse(localStorage.getItem('taikou3d.kenjutsu.loadout.v1')).loadout.worn")
                    if phase=='heavy':
                        assert saved==[17,21,19,23,25],saved
                        assert sorted(p[0] for p in plates)==['armor/'+str(i) for i in sorted(saved)]
                        assert all(p[1]==1 and p[2]>0 and p[3:]==plates[0][3:] for p in plates)
                    else:
                        assert saved==[16,20,18,22,24] and not plates,(saved,plates)
                    shot(phase+'-kit')
                call('Browser.close')
                sys.exit(0)
            if '--smooth' in sys.argv:
                # Inspect the real draw instances without exposing game state in the candidate.
                js("""import('three').then(T=>{
                  window.samples=[]
                  T.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
                    if(!camera.isPerspectiveCamera||camera.position.y<0)return
                    const actor=this.children.find(m=>m.geometry?.instanceCount&&m.geometry.attributes.body&&
                      m.material?.defines?.FULL!==undefined&&m.geometry.attributes.motion.getW(0)===0&&
                      m.geometry.attributes.motion.getX(0)>0&&m.geometry.instanceCount===1)
                    if(!actor)return
                    const {body,motion}=actor.geometry.attributes
                    const x=body.getX(0),z=body.getZ(0),p=new T.Vector3(x,1,z).project(camera)
                    const rows=actor.material.uniforms.frames.value.image.data
                    samples.push([x,camera.position.x,p.x*innerWidth/2,rows[(motion.getX(0)*58+9)*16+12],performance.now()])
                  }
                })""")
                import statistics
                def report(data,native=False):
                    assert len(data)>20,len(data)
                    for i,title in enumerate(['x','camera','screen px','chest','ms']):
                        if i==4 and not native:break
                        d=[b[i]-a[i] for a,b in zip(data,data[1:])]
                        print(title,'min/avg/max/sd/repeated',*[round(x,5) for x in
                            [min(d),statistics.mean(d),max(d),statistics.pstdev(d),d.count(0)]],flush=True)
                frames(12)
                key('KeyD',True)
                js('samples.length=0')
                frames(66)
                key('KeyD',False)
                print('Native callbacks')
                report(js('samples.slice(16)'),True)
                frames(20)
                js("window.q=[];window.requestAnimationFrame=f=>q.push(f);true")
                until('q.length>0')
                key('KeyA',True)
                js("""window.sim=performance.now();window.runHz=(n,...rates)=>{
                    samples.length=0
                    for(let i=0;i<n;i++){
                      sim+=1000/rates[i%rates.length]
                      for(const f of q.splice(0))f(sim)
                    }
                  };runHz(108,120)""")
                def check_motion(label,skip,rates,direction):
                    data=js(f'samples.slice({skip})')
                    print(label)
                    report(data)
                    for i,(a,b) in enumerate(zip(data,data[1:]),skip+1):
                        expected=direction*4.18/rates[i%len(rates)]
                        assert abs(b[0]-a[0]-expected)<.00001,(i,a,b)
                        assert b[3]!=a[3],('frozen chest',i)
                    return data
                data=check_motion('Synthetic 120 Hz',60,[120],-1)
                assert max(d[2] for d in data)-min(d[2] for d in data)<.1
                shot('follow-strafe')
                js('runHz(52,144,90,60,120,48)')
                uneven=check_motion('Uneven intervals',0,[144,90,60,120,48],-1)
                assert max(d[2] for d in uneven)-min(d[2] for d in uneven)<.5
                key('KeyA',False)
                js('runHz(40,120)')
                assert len(set(js('samples.slice(-10).map(v=>v[0])')))==1
                key('Enter')
                key('Tab')
                key('KeyD',True)
                js('runHz(116,144)')
                assert js("document.querySelector('#raid').dataset.phase==='running'&&document.querySelector('#playerPosture').classList.contains('overhead')")
                check_motion('Overhead duel 144 Hz',68,[144],1)
                shot('overhead-strafe')
                call('Browser.close')
                sys.exit()
            if '--equipment' in sys.argv or '--kama-dojo' in sys.argv or '--odachi' in sys.argv:
                # Standard loadout only. Never enter the separate practice rack.
                pad(9)
                pad(13)
                if not js("!!ui('[data-act=slot10].focus')"):pad(14)
                state("ui('[data-act=slot10].focus')")
                pad(0)
                js("""window.choices=()=>Array.from(ui('aside').querySelectorAll('.choice > [aria-label]'),i=>i.ariaLabel)
                      window.current=()=>ui('.choice.focus [aria-label]')?.ariaLabel
                      window.stance=()=>Number(ui('.stanceWheel')?.dataset.stance);true""")
                state("choices().join('|')==='打刀|双刀|长枪|锁镰|斧|大太刀|旋棍'")
                shot('seven-picker')
                def choose_weapon(name):
                    for _ in range(13):
                        if js('current()')==name:break
                        pad(13)
                    state(f"current()==='{name}'")
                    pad(0)
                    state(f"txt('.slot.focus span')==='{name}'")
                if '--odachi' in sys.argv:
                    choose_weapon('大太刀')
                    pad(1)
                    state("ui('.pairLocked') && ui('.cross [aria-label=大太刀]')")
                    # Compare the blade socket actually submitted to the renderer,
                    # in actor space, before and after a single RB press.
                    js("""import('three').then(T=>{
                        T.Scene.prototype.onBeforeRender=function(renderer,scene,camera){
                          if(!camera.isPerspectiveCamera||camera.position.y<0)return
                          const m=this.children.find(m=>m.geometry?.instanceCount===1&&m.geometry.attributes.body&&
                            m.geometry.attributes.joints?.getX(0)===57&&m.geometry.attributes.motion.getW(0)===0&&
                            m.geometry.attributes.motion.getX(0)>0)
                          if(!m)return
                          const vertices=m.geometry.attributes.position
                          if(!window.extent){
                            const z=Array.from({length:vertices.count},(_,i)=>vertices.getZ(i))
                            window.extent=[Math.min(...z),Math.max(...z)]
                          }
                          const offset=(m.geometry.attributes.motion.getX(0)*58+57)*16
                          const socket=new T.Matrix4().fromArray(m.material.uniforms.frames.value.image.data,offset)
                          window.bladeTip=new T.Vector3(.067,0,1.34).applyMatrix4(socket)
                        }
                        window.q=[];window.requestAnimationFrame=fn=>q.push(fn)
                    })""")
                    until("q.length>0")
                    js("""window.sim=performance.now();window.step=(n,...buttons)=>{
                      demo.buttons.forEach((b,i)=>b.pressed=buttons.includes(i))
                      for(let i=0;i<n;i++){
                        sim+=1000/60
                        for(const fn of q.splice(0))fn(sim)
                      }
                    };step(1,11);step(8);window.home=bladeTip.clone();true""")
                    assert js("stance()===2000 && document.querySelector('#raid').dataset.phase==='running'")
                    assert js("extent[0]<-.75 && Math.abs(extent[1]-1.34)<.01"),js("extent")
                    shot('odachi-before')
                    swing=js("step(1,5);step(38);bladeTip.distanceTo(home)")
                    assert swing>1,swing
                    shot('odachi-cut')
                    # Rotate the view during recovery. From directly behind,
                    # the middle stance looks almost straight down the blade.
                    rest=js("demo.axes[2]=-1;step(32);demo.axes[2]=0;step(1);bladeTip.distanceTo(home)")
                    assert rest<.12,rest
                    shot('odachi-recovered')
                    print('Odachi blade displacement from ready, swing and recovered (m)',swing,rest)
                    call('Browser.close')
                    sys.exit(0)
                if '--kama-dojo' in sys.argv:
                    from kama_review import record_live
                    choose_weapon('锁镰')
                    state("ui('.pairLocked') && txt('aside').includes('薮斩')")
                    shot('kama-dojo-equipped')
                    pad(1)
                    state("ui('.cross [aria-label=锁镰]') && txt('.ability').includes('薮斩')")
                    frames(12)
                    shot('kama-dojo-camp')
                    pad(15)
                    state("!ui('.pairLocked') && !ui('.cross [aria-label=锁镰]')")
                    frames(8)
                    pad(15)
                    state("ui('.pairLocked') && ui('.cross [aria-label=锁镰]')")
                    frames(12)
                    record_live(call,js,until,dojo=True)
                    state_ok=js("!ui('.studyInfo') && !document.querySelector('#armory') && txt('.ability').includes('薮斩')")
                    assert state_ok
                    assert js("Number(document.querySelector('.locked .posture')?.dataset.hp)<150")
                    shot('kama-dojo-fight')
                    print('Standard kama equip, swap, camp, sparring and hit OK')
                    call('Browser.close')
                    sys.exit(0)
                choose_weapon('长枪')
                state("ui('.pairLocked') && txt('aside').includes('水车')")
                shot('seven-yari')
                for name in ['锁镰','旋棍']:
                    pad(15);pad(0)
                    state("choices().join('|')==='打刀|双刀|长枪|锁镰|斧|大太刀|旋棍'")
                    choose_weapon(name)
                shot('seven-slots')
                pad(5);pad(5);pad(15)
                state("ui('.menu.t2') && txt('.baglist').includes('旋棍') && txt('.baglist').includes('长枪')")
                pad(4);pad(4)
                pad(1)
                for name,art in [('锁镰','薮斩'),('旋棍','乱狮子'),('长枪','水车')]:
                    pad(15)
                    state(f"txt('.ability').includes('{art}') && ui('.cross [aria-label={name}]') && ui('.pairLocked')")
                pad(9);pad(0);choose_weapon('打刀')
                state("!ui('.pairLocked') && ui('.slot.held [aria-label=忍印]')")
                pad(1)
                state("txt('.ability').includes('居合')")
                for name in ['双刀','斧','大太刀','长枪']:
                    pad(9);pad(0);choose_weapon(name)
                    state("ui('.pairLocked')")
                    pad(1)
                pad(11)
                until("document.querySelector('#raid').dataset.phase==='running'")
                state("stance()===2000 && txt('.ability').includes('水车')")
                buttons(3)
                until("!!ui('.stancePick')")
                buttons(3,12);buttons()
                state("stance()===3000")
                buttons(4)
                state("txt('.ability').includes('格挡')")
                buttons()
                shot('seven-yari-live')
                pad(15);state("txt('.ability').includes('薮斩') && stance()===2000")
                frames(9);shot('seven-kama-live')
                pad(15);state("txt('.ability').includes('乱狮子')")
                pad(15);state("txt('.ability').includes('水车') && stance()===3000")
                pad(6);frames(10);shot('seven-skill')
                state("!ui('.studyInfo') && document.querySelector('#raid').dataset.phase==='running'")
                print('Standard equipment, seven weapons, three slots, stance recall, guard and LT OK')
                if '--save' in sys.argv:
                    record="localStorage.getItem('taikou3d.kenjutsu.loadout.v1')"
                    saved=js(record)
                    assert json.loads(saved)['loadout']['rack'][1]==[36,37,40]
                    assert json.loads(saved)['loadout']['stances']['yari']==3000
                    pad(9);pad(4)
                    state("txt('.menu.t3').includes('已保存')")
                    shot('save-status')
                    # Start a different kit in the rack, then reopen the regular duel.
                    call('Page.navigate',url=Path('candidate/arsenal.html').resolve().as_uri())
                    until("!!document.querySelector('#armory')?.shadowRoot.querySelector('#apply:enabled')")
                    key('Enter')
                    until("!!document.querySelector('#raid')?.shadowRoot.querySelector('.studyInfo')")
                    assert js(record)==saved
                    # Reopen a fresh Chrome process with the same isolated profile.
                    call('Browser.close')
                    p.wait(timeout=10)
                    ws.close()
                    open_browser()
                    call('Page.navigate',url=Path('candidate/kenjutsu.html').resolve().as_uri())
                    until("document.querySelector('#raid')?.dataset.phase==='ready'")
                    assert js(record)==saved
                    key('Enter')
                    until("document.querySelector('#raid')?.dataset.phase==='running'")
                    js("window.ui=s=>document.querySelector('#raid').shadowRoot.querySelector(s);true")
                    state("ui('.stanceWheel').dataset.stance==='3000' && ui('.ability').innerText.includes('水车')")
                    key('Escape')
                    state("['长枪','锁镰','旋棍'].every((v,i)=>ui('[data-act=slot1'+i+'] span').innerText===v)")
                    shot('save-reopen')
                    print('Local loadout, stance, study isolation and full Chrome restart OK')
                call('Browser.close')
                sys.exit(0)
            if '--kama-live' in sys.argv or '--kama-inertia' in sys.argv:
                from kama_review import record_live
                pad(8)
                js("window.rackUI=s=>document.querySelector('#armory')?.shadowRoot.querySelector(s);true")
                until("!!rackUI('#group')")
                js("rackUI('#group').value='kama';rackUI('#group').dispatchEvent(new Event('change'));true")
                until("!!rackUI('#apply:enabled')")
                js("""rackUI('#query').value='5211'
                    rackUI('#query').dispatchEvent(new Event('input'))
                    rackUI('[data-id="5211"]').click();true""")
                pad(0)
                until("txt('.studyInfo').startsWith('锁镰')")
                pad(11)
                frames(8)
                record_live(call,js,until,'--kama-inertia' in sys.argv)
                call('Browser.close')
                sys.exit(0)
            if '--kama' in sys.argv:
                pad(8)
                js("window.rackUI=s=>document.querySelector('#armory')?.shadowRoot.querySelector(s);true")
                until("!!rackUI('#group')")
                js("rackUI('#group').value='kama';rackUI('#group').dispatchEvent(new Event('change'));true")
                until("!!rackUI('#apply:enabled')")
                for move,frames_to_check in [(2000,[0,6,12,18,25]),(3000,[0,8]),(4000,[0,27]),(2020,[12]),(5211,[6]),(5010,[56]),(2130,[29]),(2300,[12,24,30,36,52]),(4300,[16]),(2100,[16])]:
                    js(f"""rackUI('#query').value='{move}'
                    rackUI('#query').dispatchEvent(new Event('input'))
                    rackUI('[data-id="{move}"]').click();true""")
                    for frame in frames_to_check:
                        js(f"rackUI('#track').value={frame};rackUI('#track').dispatchEvent(new Event('input'));true")
                        frames(3)
                        state(f"rackUI('#frame').textContent.startsWith('{frame+1} / ')")
                        shot('kama-'+str(move)+'-'+str(frame))
                pad(0)
                until("txt('.studyInfo').startsWith('锁镰')")
                frames(12)
                shot('kama-live')
                pad(11)
                pad(5)
                frames(10)
                shot('kama-cut')
                state("document.querySelector('#raid').dataset.phase==='running'")
                call('Page.navigate',url=Path('candidate/kama.html').resolve().as_uri())
                until("document.querySelector('#armory')?.shadowRoot.querySelector('#code')?.innerText.includes('3673 / 2000') && !!document.querySelector('#armory').shadowRoot.querySelector('#apply:enabled')")
                frames(6)
                shot('kama-entry')
                print('Kusarigama rack playback, seek, equip and live cut OK')
                call('Browser.close')
                sys.exit(0)
            if '--locomotion' in sys.argv:
                def stick(x,y,n=12):
                    js(f'demo.axes[0]={x};demo.axes[1]={y}')
                    frames(n)
                stick(0,.3)
                shot('camp-walk')
                stick(0,0,28)
                pad(11)
                until("document.querySelector('#raid').dataset.phase==='running'")
                frames(8)
                shot('single-idle')
                stick(0,-.3,10)
                shot('single-walk')
                stick(0,0)
                js("window.rackUI=s=>document.querySelector('#armory')?.shadowRoot.querySelector(s);true")
                for group,label in [('katana','刀'),('yari','枪'),('kama','锁镰'),('dual','双刀'),('axe','斧'),('odachi','大太刀'),('tonfa','旋棍')]:
                    pad(8)
                    until("!!rackUI('#group')")
                    js(f"rackUI('#group').value='{group}';rackUI('#group').dispatchEvent(new Event('change'));true")
                    until("!!rackUI('#apply:enabled')")
                    pad(0)
                    until(f"txt('.studyInfo').startsWith('{label}')")
                    frames(10)
                    shot(group+'-idle')
                    pad(11)
                    stick(.33,0)
                    shot(group+'-walk')
                    stick(-1,0)
                    shot(group+'-run')
                    buttons(4)
                    frames(8)
                    shot(group+'-guard')
                    buttons()
                    stick(0,0,26)
                    state("document.querySelector('#raid').dataset.phase==='running' && !!ui('.stanceWheel')")
                print('camp, single blade, seven weapon groups, idle, walking, strafing and moving block OK')
                call('Browser.close')
                sys.exit(0)
            buttons(3)
            if '--stances' in sys.argv:
                time.sleep(.38)
                state("!ui('.stancePick') && !ui('.stanceWheel')")
            state("!ui('main.social')")
            buttons()
            state("ui('main.social') && txt('#talk').includes('开始切磋')")
            shot('talk')
            if '--stances' in sys.argv:
                pad(3)
                until("document.querySelector('#raid').dataset.phase==='running'")
                js("""window.stance=()=>Number(ui('.stanceWheel')?.dataset.stance)
                    window.opacity=s=>Number(getComputedStyle(ui(s)).opacity)
                    window.bar=()=>Array.from(ui('.cross').querySelectorAll('[aria-label]'),e=>e.ariaLabel).join('|')
                    window.initial=bar();true""")
                state("!ui('.stancePrompt') && !txt('main').includes('切段') && !ui('.fieldTips')?.getClientRects().length")
                pad(3)
                state("!ui('.stancePrompt') && !ui('.gripHint') && stance()===0")
                buttons(3)
                until("ui('.stancePick') && opacity('.cross')===0")
                state("['上段','中段','下段'].every(s=>txt('.stancePrompt').includes(s))")
                state("!ui('.both') && stance()===0 && opacity('.vitals')===1")
                shot('choose')
                buttons(3,12)
                state("stance()===3000 && ui('.both')")
                buttons(3)
                buttons(3,14)
                state("stance()===2000")
                buttons(3)
                buttons(3,15)
                state("stance()===2000 && initial===bar()")
                buttons(3)
                buttons(3,13)
                state("stance()===4000 && ui('.stancePick')")
                shot('low')
                buttons(13)
                until("!ui('.stancePick') && opacity('.cross')===1")
                buttons()
                state("stance()===4000 && initial===bar() && !ui('.stancePrompt') && !txt('main').includes('切段')")
                shot('restore')
                buttons(4)
                buttons(4,3)
                until("!!ui('.stancePick')")
                buttons(4,3,14)
                buttons(4)
                state("stance()===2000 && !ui('.stancePick') && txt('.ability').includes('格挡')")
                buttons()
                pad(3,5)
                state("!ui('.both') && stance()===0")
                pad(8)
                until("!!document.querySelector('#armory')?.shadowRoot.querySelector('#apply:enabled')")
                pad(0)
                until("ui('.studyInfo') && stance()===2000")
                state("!ui('.stancePrompt') && !txt('.studyInfo').includes('切段')")
                pad(12)
                state("stance()===2000")
                buttons(3)
                until("ui('.stancePick') && opacity('.studyInfo')===0")
                buttons(3,12)
                buttons()
                until("stance()===3000 && opacity('.studyInfo')===1")
                state("!ui('.stancePrompt')")
                key('KeyE',True)
                until("!!ui('.stancePick')")
                key('ArrowDown')
                key('KeyE',False)
                state("stance()===4000 && !ui('.stancePick')")
                print('NPC focus, three stances, reserved right, shortcut restoration, grip, study and keyboard OK')
                call('Browser.close')
                sys.exit(0)
            pad(2)
            state("txt('#caption').includes('架刀') && ui('main.social')")
            js("demo.axes[2]=.9");frames()
            js("demo.axes[2]=0");frames()
            state("txt('#talk').includes('行商')")
            pad(2)
            state("txt('#talk').includes('20 文') && txt('.tile b')==='4'")
            shot('trade')
            pad(1)
            state("!ui('main.social') && txt('.tile b')==='4'")
            pad(3,5)
            state("ui('.both') && !ui('main.social')")
            pad(4)
            pad(3,5)
            state("!ui('.both') && !ui('main.social')")
            key('Escape')
            state("ui('.menu.t0') && txt('main').includes('忍印')")
            shot('equipment')
            key('KeyE')
            state("ui('.menu.t1')")
            key('KeyE')
            state("ui('.menu.t2')")
            key('Escape')
            key('F1')
            state("ui('.guide') && txt('.guide').includes('跳跃')")
            shot('keys')
            key('Escape')
            key('Tab')
            frames()
            shot('camp-top')
            pointer(835,524)
            state("txt('#talk').includes('军需箱')")
            key('KeyE',True)
            tap('left',835,524)
            key('KeyE',False)
            state("ui('.both') && txt('.tile b')==='4'")
            key('KeyE',True)
            tap('left',835,524)
            key('KeyE',False)
            state("!ui('.both') && txt('.tile b')==='4'")
            key('KeyE')
            state("ui('#talk').hidden && txt('.tile b')==='5'")
            key('KeyE')
            state("txt('.tile b')==='5'")
            key('Tab')
            pad(0)
            state("parseFloat(ui('.vitals section+section i').style.width)<100")
            shot('jump')
            until("txt('#talk').includes('师范')&&!ui('#talk').hidden")
            pad(3)
            state("ui('main.social')")
            pad(3)
            state("document.querySelector('#raid').dataset.phase==='running' && txt('.tile b')==='5'")
            key('KeyQ')
            state("document.querySelector('.locked')")
            state("document.querySelector('#foeHUD').children.length===1 && document.title==='剑术道馆'")
            shot('battle')
            tap('right')
            state("ui('.casting') && txt('.ability').includes('豪火球')")
            key('ArrowUp')
            state("txt('.ability').includes('水龙弹')")
            tap()
            until("!!ui('[data-cool=\"1\"]:not([hidden])') && txt('#caption')==='水龙弹'",4)
            shot('water')
            # Water has a 0.54 s windup. Let it land before requesting a second cast.
            until("Number(document.querySelector('.locked .posture')?.dataset.hp)/1.5<100",4)
            key('Tab')
            state("ui('main.sky') && !ui('.casting') && !!document.querySelector('.locked')")
            tap('right',860,510)
            key('Digit3')
            pointer(765,575)
            state("txt('.ability').includes('土流壁') && ui('.belt')")
            shot('wall')
            tap('left',765,575)
            until("!!ui('[data-cool=\"2\"]:not([hidden])')",4)
            pad(4)
            state("!ui('.casting')")
            pad(4)
            state("!!ui('.casting')")
            pad(4,6)
            state("!ui('.casting') && txt('.ability').includes('居合')")
            js('demo.connected=false')
            state("ui('.menu')")
            key('Escape')
            until("document.querySelector('#raid').dataset.phase==='lost'",42)
            shot('defeat')
            key('Escape')
            state("document.querySelector('#raid').dataset.phase==='camp' && txt('.tile b')==='3'")
            key('Escape')
            key('KeyL')
            until("!document.body.classList.contains('fight') && !document.querySelector('#raid')")
            print('raid camp, menus, combat and disconnect OK',flush=True)
            call('Browser.close')
            sys.exit(0)
        if '--battle' in sys.argv:
            click('#enterBattle')
            until("document.body.classList.contains('fight') && document.querySelector('#defeated').textContent.length>0")
            def key(code,down=None):
                for kind in (['keyDown','keyUp'] if down==None else ['keyDown' if down else 'keyUp']):
                    call('Input.dispatchKeyEvent',type=kind,code=code,key=code.replace('Key','').replace('Digit',''))
            def info():
                print(js("document.querySelector('#battleHud').innerText.slice(0,300)"),flush=True)
            def move(x,y):
                call('Input.dispatchMouseEvent',type='mouseMoved',x=x,y=y,button='none')
            mode="document.querySelector('#viewMode').textContent"
            result="document.querySelector('#result strong').textContent"
            score="document.querySelector('#defeated').textContent"
            hp="document.querySelector('#hpText').textContent"
            shot('start')
            key('Enter')
            key('KeyF')
            until(mode+".includes('已锁定')")
            key('Digit1')
            time.sleep(.79)
            shot('fire')
            key('Tab')
            until(mode+".includes('俯视') && !document.pointerLockElement")
            assert js("document.querySelector('#loadout em').textContent.includes('s')")
            shot('top')
            key('KeyP')
            until("!document.querySelector('#result').hidden")
            snapshot=js("[document.querySelector('#loadout').textContent,"+score+","+hp+"]")
            key('Tab')
            until(mode+".includes('第三人称')")
            assert snapshot==js("[document.querySelector('#loadout').textContent,"+score+","+hp+"]")
            key('Enter')
            key('KeyE')
            key('Space')
            time.sleep(.17)
            shot('roll')
            key('KeyR')
            key('Tab')
            until(mode+".includes('俯视')")
            mouse(1450,705)
            time.sleep(.65)
            shot('walk')
            key('KeyR')
            time.sleep(.08)
            mouse(960,354)
            until("document.querySelector('#foeHUD i').style.width!=='100%' && document.querySelector('#foeHUD i').style.width!==''",5)
            shot('pursuit')
            move(902,336)
            key('Digit7')
            time.sleep(.68)
            shot('wall')
            key('KeyR')
            move(1242,286)
            key('Digit6')
            time.sleep(.76)
            shot('water')
            key('Tab')
            until(mode+".includes('第三人称')")
            key('KeyR')
            until(result+"==='败北'",26)
            info()
            shot('loss')
            key('KeyR')
            until("document.querySelector('#result').hidden && "+hp+"==='150 / 150'")
            key('KeyL')
            until("!document.body.classList.contains('fight')")
            print('battle controls and defeat OK',flush=True)
            call('Browser.close')
            sys.exit(0)
        shot('start')
        def select(control,value):
            js(f"(()=>{{const s=document.getElementById('{control}');s.value='{value}';s.dispatchEvent(new Event('change'))}})()")
        click('#openVFX')
        click('#tracks input')
        assert not js("JSON.parse(document.querySelector('#assetSource').value).tracks.find(t=>t.phase==='flight').enabled")
        click('#restoreAsset')
        js("document.querySelector('#assetSource').value='{}';document.querySelector('#applyAsset').click()")
        assert js("document.querySelector('#workError').value.includes('未应用')")
        js("document.querySelector('#discard').click();document.querySelector('#applyAsset').click()")
        assert not js("document.querySelector('#workError').value")
        click('#phases button:last-child')
        assert js("document.querySelector('#sheetInfo').textContent.includes('55 fps')")
        js("let scrub=document.querySelector('#sheetScrub');scrub.value=15;scrub.oninput()")
        assert js("document.querySelector('#sheetInfo').textContent.includes('16 / 36')")
        assert js("document.querySelector('#sheetFrame').getContext('2d').getImageData(0,0,144,144).data.some((v,i)=>i%4===3&&v>50)")
        select('sheetPick','smoke')
        assert js("document.querySelector('#sheetInfo').textContent.includes('24 fps')")
        select('sheetPick','flare')
        click('#curveOpen')
        click('#holdVFX')
        until("document.querySelector('#pause').textContent==='继续'")
        until("document.querySelector('#workStats').textContent.includes('图集 ')")
        time.sleep(.36)
        shot('curves')
        click('#viewVFX')
        time.sleep(.28)
        shot('low')
        def graphPoint(x,y):
            return js("(()=>{let r=document.querySelector('#curveGraph').getBoundingClientRect();return [r.left+r.width*"+str(x)+",r.top+r.height*"+str(y)+"]})()")
        def channel():
            return js("JSON.parse(document.querySelector('#assetSource').value).tracks.find(t=>t.renderer==='flipbook').settings")
        x,y=graphPoint(.56,.56)
        mouse(x,y)
        assert len(channel()['curves']['opacity']['keys'])==6,channel()
        call('Input.dispatchMouseEvent',type='mousePressed',x=x,y=y,button='left',buttons=1,clickCount=1)
        x,y=graphPoint(.51,.71)
        call('Input.dispatchMouseEvent',type='mouseMoved',x=x,y=y,button='left',buttons=1)
        call('Input.dispatchMouseEvent',type='mouseReleased',x=x,y=y,button='left',clickCount=1)
        moved=channel()['curves']['opacity']['keys'][3]
        assert .48<moved[0]<.54 and moved[1]<.3,moved
        click('#undoVFX')
        assert channel()['curves']['opacity']['keys'][3]!=moved
        click('#redoVFX')
        assert channel()['curves']['opacity']['keys'][3]==moved
        click('#resetCurve')
        assert len(channel()['curves']['opacity']['keys'])==5
        select('curveField','brightness')
        select('curveMode','step')
        select('blendMode','over')
        assert channel()['blend']=='over' and channel()['curves']['brightness']['mode']=='step'
        click('#compareVFX')
        assert js("document.querySelector('#compareVFX').classList.contains('on')")
        click('#compareVFX')
        assert channel()['blend']=='over'
        js("document.querySelector('#seekTime').value=108;document.querySelector('#seekTime').oninput();document.querySelector('#seekTime').onchange()")
        time.sleep(.26)
        shot('smokeLow')
        click('#viewVFX')
        click('#trackOpen')
        click('#restoreAsset')
        click('#reset')
        print('curve editor OK',flush=True)

        select('workSpeed','.25')
        stats="document.querySelector('#workStats').textContent"
        feed="document.querySelector('#feed').textContent"
        for skill,tag in [('fire','fire'),('frost','ice')]:
            select('spellPick',skill)
            click('#playVFX')
            until(feed+f"==='释放 · {skill}'")
            until(stats+".includes('/ 1 组')")
            time.sleep(1.12)
            shot(tag+'Fly')
            until(feed+f"==='命中 · {skill}'")
            time.sleep(.48)
            shot(tag+'Blast')
            until("!/图集 0/.test("+stats+")")
            if skill=='fire':
                time.sleep(.36)
                shot('plume')
                time.sleep(1.56)
                shot('smoke')
            assert js(stats+".includes('丢弃 0')")
        select('workSpeed','1')
        until(stats+".includes('阶段 0　图集 0') && "+stats+".includes('Quarks 0 粒子 / 0 组')")
        for profile in ['native','off']:
            select('backend',profile)
            click('#playVFX')
            until(feed+"==='释放 · frost'")
            until(feed+"==='命中 · frost'")
            assert js(stats+".includes('Quarks 0 粒子 / 0 组')")
        select('backend','mixed')
        click('#closeVFX')
        click('#reset')
        if not js("document.querySelector('#dojo').hidden"):
            click('#dojo')
            until("document.body.classList.contains('dojo')")
            shot('dojo')
            def rehearse(index,frames):
                js(f"document.querySelectorAll('#ninjaBar button')[{index}].click(); for(let i=0;i<{frames};i++)document.querySelector('#once').click()")
                until("document.querySelector('#pause').textContent==='继续'")
            for i,n,frames,hp in [(0,'katon',58,73),(1,'shadow',70,68),(2,'spiral',51,58),(3,'chidori',48,65)]:
                rehearse(i,frames)
                shot(n)
                js("for(let i=0;i<"+str(140-frames if i==1 else 90-frames)+";i++)document.querySelector('#once').click()")
                until(f"document.querySelector('#labels div:nth-child(2)').textContent.includes('· {hp}')")
                shot(n+'Hit')
            click('#openVFX')
            assert js("document.querySelector('#spellPick').value==='chidori'")
            assert js("document.querySelector('#trackTitle').textContent.includes('分叉电弧')")
            select('spellPick','spiral')
            js("document.querySelector('#seekTime').value=49;document.querySelector('#seekTime').oninput()")
            click('#holdVFX')
            until("document.querySelector('#task').textContent.includes('旋流')")
            click('#viewVFX')
            until("document.querySelector('#viewVFX').textContent==='俯看'")
            until("document.querySelector('#trackTitle').textContent.includes('旋涡流线')")
            assert js("document.querySelector('#labels div:nth-child(2)').textContent.includes('· 100')")
            time.sleep(.16)
            shot('spiralClose')
            click('#closeVFX')
            click('#dojo')
            until("!document.body.classList.contains('dojo')")
            print('dojo OK',flush=True)
        print('workshop OK',flush=True)
        for pool in [8192,512,0]:
            js("(()=>{let q=document.querySelector('#quality');q.value='"+str(pool)+"';q.dispatchEvent(new Event('change'))})()")
            js("""(()=>{window.samples=[];window.ms=[];window.start=performance.now()
                function frame(t){
                    if(t>start)samples.push(t)
                    if(t-start<7600)requestAnimationFrame(frame)
                }
                requestAnimationFrame(frame)})()""")
            click('#demo')
            for stage in range(1,6):
                until("document.querySelector('#step').textContent.includes('"+str(stage)+" / 5')")
                if pool==8192 and stage in [2,4,5]:
                    time.sleep(.43)
                    shot('step'+str(stage))
            until("document.querySelector('#step').textContent.includes('自由')")
            assert js("document.querySelector('#labels div').textContent.includes('潮湿')")
            samples=js("samples")
            intervals=sorted(b-a for a,b in zip(samples,samples[1:]))
            print('rAF/s %.2f median %.2f p95 %.2f max %.2f ms' % (
                len(intervals)*1000/(samples[-1]-samples[0]),intervals[len(intervals)//2],intervals[int(.95*len(intervals))],intervals[-1]))
            print(pool,js("[document.querySelector('#stats').textContent,document.querySelector('#perf').innerHTML,document.querySelector('#labels').innerText]"),flush=True)
            if '--short' in sys.argv:break
        if '--shots' in sys.argv:
            js("(()=>{let q=document.querySelector('#quality');q.value='8192';q.dispatchEvent(new Event('change'))})()")
            click('#cinema')
            until("document.body.classList.contains('clean')")
            time.sleep(1.34)
            shot('release')
            time.sleep(1.46)
            shot('blaze')
            time.sleep(1.48)
            shot('inside')
            time.sleep(.94)
            shot('carry')
            until("!document.body.classList.contains('clean')")
            assert js("document.querySelector('#labels div').textContent.includes('潮湿')")
        js("(()=>{let q=document.querySelector('#quality');q.value='8192';q.dispatchEvent(new Event('change'))})()")
        if '--shots' in sys.argv:
            click('#reset')
            click('#panel')
            click('#clear')
            click('#panel')
            mouse(500,565)
            until("document.querySelector('#hint').textContent.startsWith('燃烧')")
            press('f')
            press('h')
            time.sleep(3.03)
            shot('dying')
            until("document.querySelector('#hint').textContent.startsWith('焦土')")
            until("!/图集 0/.test("+stats+")",timeout=2)
            time.sleep(.22)
            shot('embers')
            time.sleep(3.1)
            assert js(stats+".includes('图集 0')")
            shot('char')
            time.sleep(4.6)
            shot('fading')
            until("!document.querySelector('#hint').textContent.includes('秒后消散')")
            assert not js("document.querySelector('#hint').textContent.startsWith('焦土')")
            shot('dry')
            press('h')
            press('f')
            click('#reset')
        click('#compare')
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('中毒')")
        until("document.querySelector('#labels div:nth-child(2)').textContent.includes('麻痹')")
        time.sleep(.48)
        shot('surfaceUI')
        press('h')
        time.sleep(.32)
        shot('surfaces')
        time.sleep(.38)
        shot('current')
        press('h')
        click('#reset')
        press('v')
        mouse(862,386)
        until("document.querySelector('#hint').textContent.startsWith('毒液')")
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('中毒')")
        click('#tools button:nth-child(8)')
        mouse(862,386)
        until("!document.querySelector('#labels div:nth-child(3)').textContent.includes('中毒')")
        assert not js("document.querySelector('#hint').textContent.startsWith('毒液')")
        click('#wade')
        until("document.body.classList.contains('clean')")
        time.sleep(.46)
        shot('bank')
        time.sleep(1.16)
        shot('impact')
        until("document.querySelector('#labels div').textContent.includes('潮湿')")
        time.sleep(.54)
        shot('running')
        time.sleep(.68)
        shot('cross')
        until("!document.body.classList.contains('clean')")
        assert js("document.querySelector('#labels div').textContent.includes('潮湿')")
        click('#reset')
        click('#tools button:nth-child(2)')
        mouse(980,595)
        click('#tools button')
        mouse(980,595)
        until("document.querySelector('#step').textContent.includes('1 / 5')")
        click('#pause')
        click('#once')
        click('#panel')
        shot('panel')
        click('#effects button:nth-child(4)')
        until("document.querySelector('#labels div').textContent.includes('冻结')")
        click('#pause')
        time.sleep(.7)
        shot('frost')
        click('#pause')
        click('#revive')
        click('#conduct')
        click('#pause')
        mouse(862,386)
        until("document.querySelector('#labels div:nth-child(2)').textContent.includes('麻痹')")
        shot('shock')
        click('#reset')
        click('#tools button:nth-child(7)')
        mouse(862,386)
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('中毒')")
        shot('mist')
        click('#reset')
        click('#rain')
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('潮湿')")
        click('#rain')
        click('#tools button:nth-child(5)')
        mouse(862,320)
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('冻结')")
        assert not js("document.querySelector('#labels div:nth-child(2)').textContent.includes('冻结')")
        time.sleep(.7)
        shot('frozen')
        click('#tools button')
        mouse(862,320)
        until("document.querySelector('#labels div:nth-child(3)').textContent.includes('潮湿')")
        assert not js("document.querySelector('#labels div:nth-child(3)').textContent.includes('冻结')")
        click('#reset')
        click('#panel')
        click('#tools button:nth-child(11)')
        for x,y in [(930,487),(879,505),(996,545),(1120,535),(1178,582),(1190,631),(830,468)]:
            mouse(x,y)
        call('Input.dispatchMouseEvent',type='mouseMoved',x=996,y=545)
        until("document.querySelector('#hint').textContent.startsWith('血泊')")
        shot('pool')
        if '--shots' in sys.argv:
            for kind in ['keyDown','keyUp']:call('Input.dispatchKeyEvent',type=kind,code='KeyH',key='h')
            until("document.body.classList.contains('clean')")
            time.sleep(.12)
            shot('liquids')
            for kind in ['keyDown','keyUp']:call('Input.dispatchKeyEvent',type=kind,code='KeyH',key='h')
            until("!document.body.classList.contains('clean')")
        click('#tools button:nth-child(5)')
        mouse(996,545)
        until("document.querySelector('#hint').textContent.startsWith('冻结血泊')")
        shot('poolIce')
        click('#tools button')
        mouse(996,545)
        until("document.querySelector('#hint').textContent.startsWith('血泊')")
        click('#tools button:nth-child(6)')
        mouse(996,545)
        until("document.querySelector('#hint').textContent.startsWith('带电血泊')")
        shot('poolCharge')
        click('#panel')
        click('summary')
        js("document.querySelector('#json').value='{}'")
        js("document.querySelector('#import').click()")
        assert js("document.querySelector('#rateV').value==='0'")
        print('controls OK')
        call('Browser.close')
    finally:
        if p is not None:
            try:p.wait(timeout=3)
            except subprocess.TimeoutExpired:p.terminate()

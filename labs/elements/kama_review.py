"""Capture the actual offline rack, with a fixed animation clock for repeatable playback."""
import base64
from pathlib import Path


def record(call, js, until, tmp, moves=False):
    import av
    import cv2
    import numpy as np

    until("!!document.querySelector('#armory')?.shadowRoot.querySelector('#apply:enabled')", 45)
    js("""window.rackUI=s=>document.querySelector('#armory').shadowRoot.querySelector(s)
        window.queue=[]
        window.requestAnimationFrame=fn=>queue.push(fn)
        window.clock=performance.now()
        window.advanceRack=()=>{
          clock+=1000/60
          for(const fn of queue.splice(0))fn(clock)
          return +rackUI('#track').value
        }
        true""")
    until('queue.length>0')
    assert 'P1400' in js("rackUI('#source').textContent")
    # Hide only the menu for the recording. Keep camera, lights, actual
    # clock-driven animation and the original candidate's WebGL rendering.
    js("document.querySelector('#armory').style.opacity='0';advanceRack()")
    if moves:
        return record_moves(call,js)
    for view, turn in enumerate((0,162)):
        js(f"""rackUI('#drag').dispatchEvent(new PointerEvent('pointermove',{{buttons:1,movementX:{turn}}}))
            rackUI('#track').value=99
            rackUI('#track').dispatchEvent(new Event('input'))
            advanceRack()
            rackUI('#play').click()
            clock+=.001
            true""")
        previous=None
        for i in range(101):
            frame=js('advanceRack()')
            assert frame==i%100,(view,i,frame)
            capture=call('Page.captureScreenshot',format='jpeg',quality=97,
                         clip=dict(x=96,y=78,width=948,height=948,scale=1))
            pixels=base64.b64decode(capture['data'])
            picture=cv2.imdecode(np.frombuffer(pixels,np.uint8),cv2.IMREAD_COLOR)
            if previous is not None:
                assert np.count_nonzero(cv2.absdiff(previous,picture).max(axis=2)>32)>250,(i,view)
            previous=picture
            if i<100:
                (tmp/f'{view}-{i}.jpg').write_bytes(pixels)
        print('100 frames and wrap OK',view,flush=True)

    out=Path('dojo-local/kama-mid-2000.mp4')
    with av.open(str(out),'w') as movie:
        stream=movie.add_stream('libx264',rate=60)
        stream.width,stream.height=1896,1000
        stream.pix_fmt='yuv420p'
        stream.options={'crf':'16','preset':'fast'}
        for speed,repeat in [('1x',1),('1x',1),('1x',1),('0.25x',4)]:
            for i in range(100):
                pair=np.hstack([cv2.imread(str(tmp/f'{view}-{i}.jpg')) for view in range(2)])
                img=cv2.copyMakeBorder(pair,0,52,0,0,cv2.BORDER_CONSTANT,value=(21,20,19))
                img[:,947:949]=[21,20,19]
                for x,label in [(26,'P3673 + P1400    /    2000'),(815,f'{speed}     {i+1:03d} / 100'),
                                (1645,'60 FPS    /    LOCAL')]:
                    cv2.putText(img,label,(x,982),cv2.FONT_HERSHEY_SIMPLEX,.68,(168,205,231),1,cv2.LINE_AA)
                img[-3:,:round(1896*(i+1)/100)]=[100,158,216]
                for _ in range(repeat):
                    movie.mux(stream.encode(av.VideoFrame.from_ndarray(img,format='bgr24')))
        movie.mux(stream.encode())
    with av.open(str(out)) as video:
        assert sum(1 for _ in video.decode(video=0))==700
    print(out.resolve(),flush=True)


def record_moves(call,js):
    import av
    import cv2
    import numpy as np

    out=Path('dojo-local/kama-moves.mp4')
    shots=[(3000,'HIGH'),(4000,'LOW'),(2020,'RUN'),(1090,'DODGE'),
           (2100,'LIGHT'),(2300,'HEAVY'),(3300,'WEIGHT'),(5010,'SICKLE'),(5211,'SKILL')]
    total=0
    with av.open(str(out),'w') as movie:
        stream=movie.add_stream('libx264',rate=30)
        stream.width,stream.height=1152,1136
        stream.pix_fmt='yuv420p'
        stream.options={'crf':'16','preset':'fast'}
        for key,label in shots:
            n=js(f"""rackUI('#query').value='{key}'
                rackUI('#query').dispatchEvent(new Event('input'))
                rackUI('[data-id="{key}"]').click()
                rackUI('#track').value=rackUI('#track').max
                rackUI('#track').dispatchEvent(new Event('input'))
                advanceRack()
                rackUI('#play').click()
                clock+=.001
                1+Number(rackUI('#track').max)""")
            assert 'P1400' in js("rackUI('#source').textContent")
            for i in range(0,n,2):
                frame=js('advanceRack();advanceRack()' if i else 'advanceRack()')
                assert frame==i,(key,i,frame)
                capture=call('Page.captureScreenshot',format='jpeg',quality=96,
                             clip=dict(x=0,y=0,width=1152,height=1080,scale=1))
                img=cv2.imdecode(np.frombuffer(base64.b64decode(capture['data']),np.uint8),cv2.IMREAD_COLOR)
                img=cv2.copyMakeBorder(img,0,56,0,0,cv2.BORDER_CONSTANT,value=(21,20,19))
                for x,text in [(24,f'{key}    /    {label}'),(475,'P3673  +  P1400'),(980,f'{i+1:03d} / {n:03d}')]:
                    cv2.putText(img,text,(x,1116),cv2.FONT_HERSHEY_SIMPLEX,.72,(168,205,231),1,cv2.LINE_AA)
                img[-3:,:round(1152*(i+2)/n)]=[100,158,216]
                movie.mux(stream.encode(av.VideoFrame.from_ndarray(img,format='bgr24')))
                total+=1
            print(key,n,'OK',flush=True)
        movie.mux(stream.encode())
    with av.open(str(out)) as video:
        assert sum(1 for _ in video.decode(video=0))==total
    print(out.resolve(),total,flush=True)


def record_live(call,js,until,inertia=False,dojo=False):
    """Uncut gamepad input through the same controls as local sparring."""
    import av
    import cv2
    import numpy as np

    js("""window.queue=[]
        window.requestAnimationFrame=fn=>queue.push(fn)
        window.clock=performance.now()
        window.stepLive=(x,y,...held)=>{
          demo.axes[0]=x;demo.axes[1]=y
          demo.buttons.forEach((b,i)=>b.pressed=held.includes(i))
          for(let i=0;i<2;i++){
            clock+=1000/60
            for(const fn of queue.splice(0))fn(clock)
          }
          return [document.querySelector('#raid').dataset.phase,Number(ui('.stanceWheel')?.dataset.stance||0)]
        };true""")
    until('queue.length>0')
    out=Path('dojo-local/kama-inertia.mp4' if inertia else 'dojo-local/kama-live.mp4')
    # Each row holds gamepad inputs for a number of output frames.
    sequence=[(18,0,0),(22,.85,0),(15,.6,0,4),(8,0,0),
              (1,0,0,5),(43,0,0),(13,0,0,3),(1,0,0,3,12),(14,0,0),
              (1,0,0,7),(74,0,0),(13,0,0,3),(1,0,0,3,13),(16,0,0),
              (1,0,0,6),(60,0,0)]
    if inertia:
        # Repeat the original strafe and guard before sustained reversals.
        sequence=sequence[:4]+[(38,-.9,0),(37,.95,0),(25,0,0),
                (13,0,0,3),(1,0,0,3,13),(16,0,0),(43,-.95,0),(40,.9,0),(24,0,0)]
    if dojo:
        out=Path('dojo-local/kama-dojo.mp4')
        # Ordinary equipment, freely moving in camp, then a hostile partner.
        # RS starts the match. A second press locks on.
        sequence=[(14,0,0),(24,.9,0),(14,0,0),(1,0,0,11),(5,0,0),(1,0,0,11),
                  (20,.85,0),(9,-.7,0,4),(3,0,0),(1,0,0,6),(54,0,0),
                  (13,0,0,3),(1,0,0,3,12),(3,0,0),(1,0,0,7),(70,0,0)]
    seen=set()
    elapsed=0
    with av.open(str(out),'w') as movie:
        stream=movie.add_stream('libx264',rate=30)
        stream.width,stream.height=1440,810
        stream.pix_fmt='yuv420p'
        stream.options={'crf':'16','preset':'fast'}
        for count,*keys in sequence:
            for _ in range(count):
                phase,stance=js('stepLive('+','.join(map(str,keys))+')')
                assert phase==('camp' if dojo and elapsed<52 else 'running'),(elapsed,phase)
                elapsed+=1
                seen.add(stance)
                capture=call('Page.captureScreenshot',format='jpeg',quality=96,
                             clip=dict(x=0,y=0,width=1920,height=1080,scale=.75))
                img=cv2.imdecode(np.frombuffer(base64.b64decode(capture['data']),np.uint8),cv2.IMREAD_COLOR)
                movie.mux(stream.encode(av.VideoFrame.from_ndarray(img,format='bgr24')))
        movie.mux(stream.encode())
    expected={0,2000,3000} if dojo else {2000,4000} if inertia else {2000,3000,4000}
    assert seen==expected,seen
    with av.open(str(out)) as video:
        assert sum(1 for _ in video.decode(video=0))==sum(row[0] for row in sequence)
    print(out.resolve(),seen,flush=True)

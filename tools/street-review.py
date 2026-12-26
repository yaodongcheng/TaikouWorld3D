"""Build a local, material-only review from town-walk camera reports. No imported game art."""
import json,sys,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
if len(sys.argv)!=4:
    raise SystemExit('usage: python tools/street-review.py DEFAULT COURTS LANE')
sources=[Path(a) for a in sys.argv[1:]]
cameras=[json.loads((p/'cameras.json').read_bytes()) for p in sources]
shots=[
    (1,'kiyosu-dyer','清洲染铺','从临街染架望向土间与后院'),
    (2,'lane-shop','替换开间','改用宽格栅，保留门洞位置'),
    (2,'lane-tiles','瓦口与椽木','两层檐口，筒瓦和阶状瓦当'),
    (2,'lane-plinth','铺面与墙脚','柱础、石脚、排水与过沟板'),
    (1,'kiyosu-vats','染瓮','柜台之后的作业面'),
    (2,'lane-interior','穿屋','沿土间穿至染坊后门'),
    (2,'lane-court','后巷','由后院向北走，到木工铺后门左转'),
    (0,'kiyosu-road','直街','正街对准桥和南门'),
    (2,'kiyosu-road','丁字街','横屋挡住原视线，从右侧绕行'),
    (2,'lane-plan','丁字街俯视','由木工铺出来，沿横屋东侧过街'),
    (2,'lane-gate','北移的门楼','桥面保持原位，门楼北移一米'),
    (0,'valley-hall','谷地','同一套构件，台地与错开的街口')]
out=root/'docs/.local/kiyosu-017'
out.mkdir(parents=True,exist_ok=False)
rows=[]
for i,(k,name,title,note) in enumerate(shots):
    cam=cameras[k][name]
    src=sources[k]/(name+'.jpg')
    if cam['triangles']<=0 or not src.is_file():raise ValueError(name)
    shutil.copyfile(src,out/f'{i}.jpg')
    rows.append(dict(title=title,note=note,x=round(cam['x'],1),y=round(cam['y'],1),faces=cam['triangles'],calls=cam['calls']))
template="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>清洲町 · 街区实走</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#142829;color:#f2e2c3;font:16px/1.6 "Microsoft YaHei",sans-serif}
main{margin:auto;max-width:1220px;padding:24px 4vw}header,footer,aside{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}h1,h2{font-family:KaiTi,serif;letter-spacing:.08em;margin:0}h1{font-size:31px}small,footer{color:#bba883;font-size:13px}
nav{display:flex;gap:8px}button,a{color:inherit;background:none;border:1px solid #918565;padding:6px 12px;text-decoration:none;cursor:pointer;font:inherit}button:hover,a:hover,:focus-visible,button[aria-pressed=true]{background:#e6d6b6;color:#142829}
#photo{display:block;width:100%;margin:16px 0;background:#101c1b;aspect-ratio:1100/650}
#rail{margin:18px 0;display:grid;grid-template-columns:repeat(6,1fr);gap:9px}
#rail img{width:100%;display:block;margin-bottom:5px}#rail button{padding:4px;font-size:14px}
footer{border-top:1px solid #71654e;padding-top:10px}@media(max-width:720px){#rail{grid-template-columns:repeat(3,1fr)}}
</style><main><header><div><small>战国城下町　／　清洲急递　　1560</small><h1>从店前到城门</h1></div><nav><a href="../../../dist/sortie.html">实走与战斗</a><a href="../../../dist/sortie-world.html">沙盘试战</a></nav></header>
<img id="photo" alt=""><aside><div><h2 id="title"></h2><span id="note"></span></div><nav><button id="prev">上一景</button><button id="next">下一景</button></nav></aside>
<section id="rail"></section><footer><span>本机带材质实走　·　1100 × 650　·　演义布局</span><span id="metric"></span></footer></main>
<script>
const shots=__DATA__,el=id=>document.getElementById(id)
let i=0
function show(k){
 i=(k+shots.length)%shots.length
 const s=shots[i]
 el('photo').src=i+'.jpg'
 el('photo').alt=s.title
 el('title').textContent=String(i+1).padStart(2,'0')+'　'+s.title
 el('note').textContent=s.note
 el('metric').textContent='站位 ('+s.x+', '+s.y+') m　·　全景 '+s.faces.toLocaleString()+' 三角形　·　'+s.calls+' 次绘制'
 Array.from(el('rail').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
}
shots.forEach((s,j)=>{
 const b=document.createElement('button'),pic=new Image()
 pic.src=j+'.jpg'
 pic.alt=''
 b.append(pic,s.title)
 b.onclick=()=>show(j)
 el('rail').append(b)
})
el('prev').onclick=()=>show(i-1)
el('next').onclick=()=>show(i+1)
onkeydown=e=>{if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)}
show(0)
</script></html>"""
(out/'index.html').write_text(template.replace('__DATA__',json.dumps(rows,ensure_ascii=False)),'utf8')
print(out,sum(f.stat().st_size for f in out.iterdir()),'bytes')

"""Local-only appearances for the first volume and chronicle. No game-time file access."""
import base64
import hashlib
import json
import os
from pathlib import Path

TABLE_SHA = '9a0ad6f43075662a291f69d1beee93bbcf681041c4891aebb7d7df30148c9577'
# Campaign id, library name, selected look, names used in the scenarios.
CAST = {
    'hideyoshi': ('丰臣秀吉（藤吉郎）', 'J2-a01_1996', ['木下藤吉郎', '羽柴秀吉', '丰臣秀吉']),
    'nobunaga': ('织田信长', 'J2-a01_1936', ['织田信长']),
    'maeda_toshiie': ('前田利家', 'J2-a01_0574', ['前田利家']),
    'shibata': ('柴田胜家', 'J2-a01_0562', ['柴田胜家']),
    'ieyasu': ('德川家康', 'J1-a10_0858', ['松平元康', '德川家康']),
    'yoshimoto': ('今川义元', 'J2-a01_0577', ['今川义元']),
    'kicho': ('浓姬', 'J2-a01_1946', ['归蝶', '浓姬']),
    'mitsuhide': ('明智光秀', 'J2-a01_0565', ['明智光秀']),
}
OPENING = ('hideyoshi', 'nobunaga', 'maeda_toshiie', 'shibata')


def package():
    library = Path(os.environ.get('ASTRA_LIBRARY', 'D:/Astra/ResourceLibrary'))
    return Path(os.environ.get('TAIKOU_GENERAL', library/'characters/jp-sengoku/packages/general-1.1.0/Models')).resolve().parent


def catalogue(root):
    raw = (root/'Metadata/角色表.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != TABLE_SHA:
        raise ValueError('Character library changed. Verify the historical assignments before updating the pin.')
    records = [r for r in json.loads(raw)['characters'] if r['identityGroup'] == '历史人物']
    by_id = {r['id']: r for r in records}
    if len(by_id) != 72:
        raise ValueError('Incomplete historical library')
    for key, (name, asset, _) in CAST.items():
        r = by_id[asset]
        if r['person'] != name or r['identityConfidence'] == '待核':
            raise ValueError('Unverified identity '+key)
    return by_id


def selected_model(key):
    root = package()
    r = catalogue(root)[CAST[key][1]]
    return root/r['models'][0]['entries'][0]


def portraits():
    root = package()
    records = catalogue(root)
    result = {}
    for key in OPENING:
        _, asset, names = CAST[key]
        image = (root/records[asset]['preview']).read_bytes()
        result[key] = dict(id=asset, names=names, url='data:image/webp;base64,'+base64.b64encode(image).decode())
    return result


def inventory(folder):
    root = package()
    records = catalogue(root)
    index = []
    for asset, r in records.items():
        key = next((k for k, (name, _, _) in CAST.items()
                    if r['person'] == name and r['identityConfidence'] != '待核'), None)
        for slot in r['models']:
            for item in slot['files']:
                if hashlib.sha256((root/item['path']).read_bytes()).hexdigest() != item['sha256']:
                    raise ValueError(item['path'])
        image = root/r['preview']
        index.append(dict(id=asset, name=r['person'], character=key,
                          names=CAST[key][2] if key else [], selected=bool(key and CAST[key][1]==asset),
                          confidence=r['identityConfidence'], look=r['appearance'], rig=r['rig'],
                          preview=r['preview'], previewHash=hashlib.sha256(image.read_bytes()).hexdigest(),
                          models=r['models']))
    index.sort(key=lambda row: (not row['selected'], not row['character'], row['name']))
    folder.mkdir(parents=True, exist_ok=True)
    (folder/'characters.json').write_text(json.dumps(dict(package='general-1.1.0', tableHash=TABLE_SHA,
        scope='local', records=index), ensure_ascii=False, indent=2), encoding='utf8')
    cards=[]
    from html import escape
    for r in index:
        key=r['character']
        role=('清洲 · 模型与头像' if key in OPENING else '亲战 · 模型') if r['selected'] else '备选造型' if key else '身份待核' if r['confidence']=='待核' else '未绑定'
        cards.append(f"""<article data-scope="{'primary' if r['selected'] else 'alt' if key else 'other'}" data-names="{escape(' '.join(r['names']))}">
        <img src="{(root/r['preview']).as_uri()}" alt="{escape(r['name'])}">
        <div><small>{role}</small><h2>{escape(r['name'])}</h2>{escape(r['look'])}
        <p>{r['rig']}<br>{key or '—'}</p><a href="{(root/r['models'][0]['root']).as_uri()}/">{escape(r['id'])} ↗</a></div></article>""")
    html="""<!doctype html><meta charset=utf-8><title>太阁世界 · 人物造型</title>
<style>body{margin:4vw;color:#3e3326;background:#eee6d5;font:16px/1.6 'Microsoft YaHei'}h1,h2{font-family:KaiTi,serif;margin:.35em 0}h1{font-size:38px}small,a{color:#8a421d}p{color:#655e54;font-size:14px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(318px,1fr));gap:16px}article{background:#fffaf0;display:grid;grid-template-columns:41% 1fr;align-items:center;border-top:2px solid #926b39}img{width:100%}div{padding:14px}input,select{font:inherit;color:inherit;padding:8px 14px;margin:0 10px 24px 0;background:#fffaef;border:1px solid #948263}article[hidden]{display:none}header{border-bottom:1px solid #b9a889;margin-bottom:24px}</style>
<header>太阁世界　／　人物资料　·　本机参考<h1>历史人物造型</h1>
<p>按剧本人物编号查阅。清洲名册的四位具名人物已接入对应现场模型。家康、义元与光秀已接入亲战包，尚待逐人实机复验。其余造型保留原有识别状态。点击编号浏览模型目录。</p></header>
<input id=q placeholder="姓名、别名或编号" aria-label="查找人物"><select id=s aria-label="使用范围"><option value="">所有造型</option><option value=primary>已选造型</option><option value=alt>同人备选</option><option value=other>未绑定与待核</option></select><output></output><main>"""+''.join(cards)+"""</main>
<script>const q=document.querySelector('input'),s=document.querySelector('select')
function filter(){let n=0;for(const a of document.querySelectorAll('article')){
a.hidden=!!(s.value&&a.dataset.scope!==s.value)||!(a.textContent+a.dataset.names).toLowerCase().includes(q.value.trim().toLowerCase())
if(!a.hidden)n++}document.querySelector('output').value=n+' 套'}
q.oninput=s.onchange=filter;filter()</script>"""
    (folder/'index.html').write_text(html, encoding='utf8')
    print(len(index), 'historical appearances verified')


def wardrobe(folder):
    # Consume the built, locked field package, including the real rig and shaders.
    # Never pull in a second copy of the source models.
    root = Path(__file__).resolve().parents[1]
    source = (root/'dist/太阁世界.html').read_bytes()
    def extract(marker):
        at = source.index(marker)+len(marker)
        return json.loads(source[at:source.index(b'</script>',at)])
    field = extract(b'id="owari-materials">')['field']
    configs = {}
    for key,(name,asset,aliases) in CAST.items():
        model = field['oda'] if key=='nobunaga' else field['people'][key]
        configs[key] = dict(label=aliases[0],asset=model['name'],slots=[s for s in model['pieces'] if s!='body'])
    data = json.dumps(dict(field=field,configs=configs),separators=(',',':'))
    imports = json.dumps(extract(b'type="importmap">'))
    folder.mkdir(parents=True,exist_ok=True)
    doc = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>太阁世界 · 衣甲试装</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#191f24;color:#efe4c9;font:16px "Microsoft YaHei",sans-serif;display:grid;grid-template-columns:320px 1fr;height:100dvh}
aside{padding:32px 26px;background:#202a35;border-right:1px solid #ba9a63;overflow:auto}
small,label,output{color:#d7bb87;font-size:13px}h1{font:bold 28px SimSun;letter-spacing:4px;margin:12px 0 25px}
label{display:flex;align-items:center;justify-content:space-between;margin:10px 0}
button,select{padding:9px;background:#17212c;color:#f7ebd5;border:1px solid #807154;border-radius:3px;font:inherit;cursor:pointer}
button:hover,select:hover{border-color:#fbcc7e}select{width:72%;font-size:15px}
nav{display:flex;gap:8px;margin:16px 0}button{flex:1;font-size:14px}
#slots label{gap:6px}#slots select{width:54%}#slots button{flex:none;padding:8px;font-size:13px}
#slots button:disabled{opacity:.25;cursor:default}#slots .chosen{color:#131d2a;background:#d7bb87}
#reset{background:#c9ab78;color:#1f2730;font-weight:bold}
hr{border:none;border-top:1px solid #5b574d;margin:20px 0}
article{position:relative;min-width:0;min-height:0;background:radial-gradient(ellipse at center,#63635e,#1e252b 80%)}
canvas{position:absolute;inset:0;touch-action:none;cursor:grab}
p{font:13px/1.7 sans-serif;color:#bdc7cd}output{position:absolute;left:22px;bottom:20px;pointer-events:none}
@media(max-width:690px){body{grid-template-columns:1fr;grid-template-rows:55dvh 45dvh}aside{grid-row:2;padding:16px}h1{font-size:20px;margin:6px 0}}
</style>
<aside><small>太阁世界　/　本机美术核查</small><h1>衣甲试装</h1>
<label>人物<select id="who"></select></label>
<label>整套<select id="set"></select></label>
<hr><div id="slots"></div><nav><button id="reset">恢复原装</button><button id="turn">看背面</button></nav>
<p>拖动旋转，滚轮缩放。点单件可看原网格，再点返回试装。整套替换保留本人的面容和发型。单件混搭用于检查接缝，部分衣甲含有连体部件。</p>
<p>仅限本机研究，不写入游戏存档。</p></aside>
<article><canvas></canvas><output>正在准备七套衣甲…</output></article>
<script type="importmap">__IMPORTS__</script><script type="application/json" id="data">__DATA__</script>
<script type="module">
import * as T from 'three'
import {fieldFigures} from '@owari/actors'
const $=s=>document.querySelector(s),out=$('output'),canvas=$('canvas'),el=$('article')
const {field,configs}=JSON.parse($('#data').textContent)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
scene.add(new T.HemisphereLight(0xfff6ee,0xd7ddff,1.67))
for(const [x,y,z,intensity] of [[-3,4,4,2.6],[1,2,-3,3],[3,0,1,.8]]){
 const sun=new T.DirectionalLight(0xfff5e6,intensity);sun.position.set(x,y,z);scene.add(sun)
}
const loader=new T.TextureLoader()
const {fig}=await fieldFigures(scene,field,async url=>{const t=await loader.loadAsync(url);t.colorSpace=T.SRGBColorSpace;return t},()=>true)
const who=$('#who'),set=$('#set'),parts={},slots={head:'头饰',torso:'上衣',arms:'手臂',back:'披挂',legs:'下装',feet:'足具'}
for(const [id,c] of Object.entries(configs)){
 who.add(new Option(c.label,id));set.add(new Option(c.label,id))
}
set.add(new Option('单件混搭','mixed'));set.lastChild.disabled=true
const originals={...field.people,nobunaga:field.oda}
const byAsset=Object.fromEntries(Object.keys(configs).map(id=>[configs[id].asset,id]))
let yaw=0,zoom=1,focus=.98,solo=null,sample=null,partKey=''
function inspect(slot){
 solo=slot;yaw=0;zoom=1;focus=.98;show()
}
for(const [slot,label] of Object.entries(slots)){
 const row=document.createElement('label'),select=document.createElement('select')
 const button=document.createElement('button')
 button.type='button';button.textContent='单件';button.onclick=()=>inspect(slot===solo?null:slot)
 row.append(label,select,button);$('#slots').append(row);select.id=slot;parts[slot]=select
 if(['head','back'].includes(slot))select.add(new Option('卸下',''))
 for(const c of Object.values(configs))if(c.slots.includes(slot))select.add(new Option(c.label,c.asset))
 select.onchange=()=>{set.value='mixed';if(solo)inspect(select.value?slot:null);else show()}
}
function show(){
 const clothes=Object.fromEntries(Object.entries(parts).map(([slot,node])=>[slot,node.value||null]))
 const id=solo?byAsset[clothes[solo]]:who.value,pose=field.clips.stand.data.subarray(0,392)
 fig[0]({id,hp:1,equipment:{melee:null,clothes:solo?undefined:clothes}},{x:0,y:0,yaw,pose},false)
 const active=scene.children.find(o=>o.visible&&o.isGroup)
 const m=active.children[0]
 for(const [slot,input] of Object.entries(parts)){
  const b=input.nextElementSibling;b.disabled=!input.value;b.classList.toggle('chosen',slot===solo)
  b.textContent=slot===solo?'返回':'单件'
 }
 let faces=m.geometry.index.count/3
 if(solo){
  active.visible=false
  const ranges=originals[id].pieces[solo]
  if(partKey!==id+solo){
   if(sample){scene.remove(sample);sample.geometry.dispose()}
   partKey=id+solo
   const g=new T.BufferGeometry(),base=m.geometry,box=new T.Box3(),v=new T.Vector3()
   g.setIndex(base.index)
   for(const [k,a] of Object.entries(base.attributes))g.setAttribute(k,a)
   for(const [group,start,count] of ranges){
    const at=base.groups[group].start+start
    g.addGroup(at,count,group)
    for(let i=at;i<at+count;i++)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,g.index.getX(i)))
   }
   sample=new T.Mesh(g,m.material);sample.frustumCulled=false
   sample.userData.center=box.getCenter(v).clone()
   const d=box.getSize(v)
   sample.scale.setScalar(1.77/Math.max(d.x,d.y,d.z))
   scene.add(sample)
  }
  sample.rotation.y=yaw
  sample.position.copy(sample.userData.center).multiplyScalar(-sample.scale.x).applyQuaternion(sample.quaternion)
  sample.position.y+=.98
  faces=ranges.reduce((sum,p)=>sum+p[2]/3,0)
 }
 if(sample)sample.visible=!!solo
 const ratio=el.clientWidth/el.clientHeight,r=Math.max(1.1,.68/ratio)/zoom
 renderer.setSize(el.clientWidth,el.clientHeight)
 camera.position.set(0,focus,3.8)
 Object.assign(camera,{left:-r*ratio,right:r*ratio,top:r,bottom:-r})
 camera.updateProjectionMatrix()
 renderer.render(scene,camera)
 out.value=configs[id].label+'　·　'+(solo?slots[solo]+'　·　':'')+faces+' 面'
 out.dataset.ready=id
}
function apply(){
 solo=null
 const c=configs[set.value]
 for(const [slot,input] of Object.entries(parts))input.value=c.slots.includes(slot)?c.asset:''
 show()
}
who.onchange=$('#reset').onclick=()=>{yaw=0;zoom=1;focus=.98;set.value=who.value;apply()}
set.onchange=apply
$('#turn').onclick=()=>{yaw+=Math.PI;show()}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.012;focus=Math.min(2,Math.max(0,focus+e.movementY*.003/zoom));show()}}
canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(4,Math.max(.7,zoom*Math.exp(-e.deltaY*.001)));show()}
window.onresize=show
apply()
</script></html>'''
    dest = folder/'wardrobe.html'
    dest.write_text(doc.replace('__IMPORTS__',imports).replace('__DATA__',data),encoding='utf8')
    print(dest)


if __name__ == '__main__':
    import sys
    folder = Path(__file__).resolve().parents[1]/'docs/.local/historical-cast'
    if '--wardrobe' in sys.argv:
        wardrobe(folder)
    else:
        inventory(folder)

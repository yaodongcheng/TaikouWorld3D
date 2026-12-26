from pathlib import Path
import json, html, statistics
def items(folder):
    return json.loads(Path(folder,'index.json').read_text(encoding='utf8'))['items']
original=items('studio')
refs=items('research')
names='盔甲 大斧 单刀 破防 喘息 蓄力 布料 木架 垫步 倒地 格挡 铁炮 马蹄 双刀 弹反 翻滚 衣甲 长枪 崩裂 脚步 风声 木击'.split()
keys=sorted(set(x['path'].split('-')[0] for x in original))
assert len(keys)==len(names)
reference={'blade':'挥刀','guard':'格挡','parry':'完美弹反','step':'走路','cloth':'被砍','rustle':'衣服呼声'}
page=['''<!doctype html><html lang=zh><meta charset=utf-8><title>阵前 · 听音室</title><style>
body{background:#141a1d;color:#ecdfc5;font:16px/1.7 system-ui;max-width:1020px;margin:5vh auto;padding:0 18px}h1,h2{font-family:serif;font-weight:normal;letter-spacing:.13em}small,b{color:#daac6c}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,350px),1fr));gap:22px;padding:20px 0;border-top:1px solid #574331}audio{width:100%;height:40px}p{color:#bfc7c4;font-size:14px}a{color:#eca65d}summary{cursor:pointer}section{min-width:0}</style>
<small>ASTRA　/　SOUND LAB　　 01 — 22</small><h1>阵前 · 听音室</h1>
<p>原创库均为独立合成。右侧参考来自本机商业素材，仅作研究，请勿分发。页面使用参考原文件，响度有差异，建议从低音量开始。统计为单声道分析，尾段从起音后 200 ms 算起。</p>
<p><a href="research/catalog.html">全库检索与相似组</a>　 /　 <a href="research/listen.html">打开 56 条归一化参考试听</a>　 /　 <a href="candidate/index.html">进入战场</a></p>''']
def audio(row,original):
    path='original/'+row['path'] if original else (Path(json.loads(Path('research/index.json').read_text(encoding='utf8'))['source'])/row['path']).as_uri()
    return f"""<p>{row['seconds']:.2f} s　 RMS {row['rms']} dBFS　 频谱重心 {row['centroid']} Hz<br>起音 {row['onsetMs']} ms　 低频 {row['low']:.1%}　 高频 {row['high']:.1%}　 尾段 {row['tail']} dBFS</p>
<audio preload="none" controls src="{html.escape(path)}"></audio>"""
for i,key in enumerate(list(reference)+[x for x in keys if x not in reference]):
    group=[x for x in original if x['path'].startswith(key+'-')]
    page.append(f'<article><section><b>{i+1:02}　原创 · {names[keys.index(key)]} / {key}</b>'+audio(group[0],True)+'<details><summary>另外两种变化</summary>'+''.join(audio(x,True) for x in group[1:])+'</details></section>')
    if key in reference:
        row=next(x for x in refs if x['path'].endswith('/'+reference[key]+' (1).wav'))
        page.append('<section><b>本机参考 · '+reference[key]+'</b>'+audio(row,False)+'</section>')
    page.append('</article>')
page.append("""<script>document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()}),true)</script></html>""")
Path('listen.html').write_text(''.join(page),encoding='utf8')
print(keys)

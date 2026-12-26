// Static drawing shared by the print sheet and offline review. No runtime dependency.
function sheet(t,web=false){
 const s=12.5,X=x=>x*s+80,Y=y=>1380-y*s,p=([x,y])=>X(x)+','+Y(y)
 const line=(a,c,w,d='')=>'<polyline points="'+a.map(p).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+(d||'none')+'"/>'
 const poly=(a,c)=>'<polygon points="'+a.map(p).join(' ')+'" fill="'+c+'"/>'
 const box=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
 const land=(x,n,w,h,c)=>box(X(x),Y(n+h),s*w,s*h,c)
 const text=(x,y,v,f=18,c='#243935',a='start',b=500)=>'<text x="'+x+'" y="'+y+'" font-size="'+f+'" fill="'+c+'" text-anchor="'+a+'" font-weight="'+b+'">'+v+'</text>'
 const dot=(e,n,r,c)=>'<circle cx="'+X(e)+'" cy="'+Y(n)+'" r="'+r+'" fill="'+c+'"/>'
 const note=(x,y,v,c='#374b42',f=17)=>'<g stroke="#fcf8e9" stroke-width="5" stroke-linejoin="round" paint-order="stroke">'+text(X(x),Y(y),v,f,c,'middle',700)+'</g>'
 const num=i=>String(i+1).padStart(2,'0'),ink='#193f39',red='#9c442d',white='#fffdf4',sea='#91b7b0',rule='#c6ccbe'
 let z='<svg xmlns="http://www.w3.org/2000/svg" width="'+(web?'1100':'420mm')+'" height="'+(web?'1250':'297mm')+'" viewBox="'+(web?'80 130 1100 1250':'0 0 2100 1485')+'" font-family="Microsoft YaHei, PingFang SC, sans-serif"><title>清洲町 206 · 町内步行与建筑定位 · 北上</title><defs>'
 for(let [id,r,c,w] of [['field',-8,'#c6cdab',10],['water',0,'#a6c8bd',16],['grid',0,'#4a6c61',62.5],['wood',90,'#a08b6c',6]]){
   z+='<pattern id="'+id+'" patternTransform="translate(80 1380) rotate('+r+')" width="'+w+'" height="'+w+'" patternUnits="userSpaceOnUse"><path d="M0 0H'+w+(id==='grid'?'M0 0V'+w:'')+'" stroke="'+c+'" stroke-width="'+(id==='grid'?1.25:2)+'"/></pattern>'
 }
 z+='</defs>'+box(0,0,2100,1485,'#f8f6ee')
 if(!web)z+=text(80,81,'清洲町',52,ink,'start',800)+text(285,77,'町内步行与建筑定位',31,ink)+text(1180,75,'尾张  /  1560     ·     206     /     灰盒设计   01',22,red,'end',700)
 z+='<clipPath id="site"><rect x="80" y="130" width="1100" height="1250"/></clipPath><g clip-path="url(#site)"><g id="terrain">'+land(0,0,88,100,'#e1e4ca')+land(0,0,88,100,'url(#field)')
 z+=poly([[6,0],[10,21],[15,42],[19,58],[28,83],[29,91],[83,91],[85,58],[81,22],[66,16],[64,0]],'#e5dcc4')
 for(let [x,n,w,h] of [[11,2,27,17],[12,28,11,11],[26,18,13,10],[47,2,12,14],[56,24,18,14],[60,39,14,10],[65,54,19,10],[64,69,20,15],[30,67,19,11],[26,54,12,10],[44,79,12,9],[18,40,12,8]]){
   z+=land(x,n,w,h,'#bbaa89')+land(x+.12,n+.12,w-.24,h-.24,'#efe5cc')
 }
 z+=land(27,87,61,8,sea)+land(27,87,61,8,'url(#water)')+land(27,95,61,5,'#c9cfad')
 z+=line(t.bank,'#759575',18)
 const stream=[...t.bank,[17,100],[15,81],[9,70],[1,57],[0,55],[0,0]]
 z+=poly(stream,sea)+poly(stream,'url(#water)')+line([[39,87],[84,87]],'#748669',4)
 z+=land(29,96,56,1,'#515946')+land(55,95,10,4,'#535448')+note(60,96.3,'城门  81')
 for(let [x,y,w,h] of [[11,78,16,2.7],[12.2,50,4.5,7.5],[9,52.8,5,2]]){
   z+=land(x,y,w,h,'#695b45')+land(x+.2,y+.15,w-.4,h-.3,'#cbaf81')+land(x+.2,y+.15,w-.4,h-.3,'url(#wood)')
 }
 z+=land(2,84,9,6,'#737c66')+note(6.5,86.6,'寺院')+note(18,81.5,'河桥')+note(72,90.4,'城堀  /  远景')+note(7.6,58.7,'五条川')+note(11.4,49,'卸货栈桥')
 for(let [x,y,r] of [[3,77,2],[6,74,3],[12,85,2],[8,95,3],[37,92,2.3],[43,94,3],[47,95,1.9],[31,84,3],[36,83,2],[76,67,1.8],[82,65,1.5],[82,36,2],[82,30,1.2],[62,9,2.1],[59,5,1.7],[23,33,2.8],[26,36,2],[12,24,1.9],[15,27,1.4],[26,65,1.9],[58,39,1.4],[64,36,1.2],[68,25,1.7],[35,19,1.2],[37.8,52.3,2.7]]){

   z+=dot(x,y,s*r,'#7d9472')+dot(x-.1,y+.1,s*r-3,'#b4c692')+dot(x,y,2,'#727f56')
 }
 z+='</g><g id="grid" opacity=".47">'+land(0,0,88,100,'url(#grid)')+'</g>'
 for(let [name,w,net,c,a] of t.paths){
   const b=name==='主街'?[...a.slice(0,-1),[59.7,87]]:a
   z+=line(b,'#bbab8e',w*s+2)+line(b,'#fff6dd',w*s)
 }
 z+=land(56.9,87,6.2,8,'#695b45')+land(57.1,87.15,5.8,7.7,'#cbaf81')+land(57.1,87.15,5.8,7.7,'url(#wood)')
 z+=dot(46,49,56.25,'#fff6dd')
 for(let [name,x,n,r] of t.markers)z+=dot(x,n,s*r,'#4b553f')+dot(x,n,s*r-3,name==='井'?'#92c2bf':'#947453')
 z+='<g id="routes">'
 for(let [name,w,net,c,a] of t.paths){
   z+=line(a,c+'25',net*s)+line(a,c,3.6,name==='里巷'?'9 7':'')
 }
 for(let [a,b] of [[[23.5,6],[23.5,10.4]],[[45,44],[50,44.87]],[[70,51.67],[71,54.4]],[[31,51],[30.83,54.2]],[[42,32],[37.6,32]],[[59.2,82],[54.69,82.7]]])z+=line([a,b],'#816434',3,'4 5')
 for(let [e,n] of [[40,0.6],[42,18.5],[45.5,46],[48,55],[60,90],[16,54],[75,50]])z+=dot(e,n,7,ink)+dot(e,n,3.8,white)
 z+='</g><g id="blocks">'
 t.rows.forEach(([k,n,x,y,a,u],i)=>{
   const [_,m,d,h,c]=t.kits[k],W=m*t.bay*s,D=d*t.bay*s,R=t.overhang*s
   z+='<g class="unit" data-i="'+i+'" transform="translate('+X(x)+' '+Y(y)+') rotate('+a+')"><title>'+num(i)+' '+n+' · '+k+' · '+u+'</title>'
   z+='<rect x="'+(-W/2-R)+'" y="'+(-D/2-R)+'" width="'+(W+2*R)+'" height="'+(D+2*R)+'" fill="#fff9ed" stroke="#6f6c58" stroke-dasharray="4 3"/>'
   z+='<rect class="foot" x="'+(-W/2)+'" y="'+(-D/2)+'" width="'+W+'" height="'+D+'" fill="'+c+'" stroke="#35483e" stroke-width="2"/>'
   for(let j=1;j<m;j++)z+=box(-W/2+22.5*j,-D/2,1,D,'#23393333')
   z+=box(-W/2,-.7,W,1.4,'#24372f66')
   z+='<path d="M-10 '+(D/2+4)+'h20l-10 -12Z" fill="'+(u==='内'?red:ink)+'" stroke="#fff" stroke-width="1.3"/>'
   z+='<g transform="rotate('+(-a)+')">'+box(-19,-13,38,26,u==='内'?red:ink,4)+text(0,6,num(i),17,white,'middle',700)+'</g></g>'
 })
 z+='</g><g id="tags">'
 for(let [x,n,v] of [[27,2.5,'旅宿前院'],[31,48,'米铺前'],[39.5,54.7,'柳  ·  井'],[53,48.8,'布店'],[83,50,'锻冶'],[82,27,'里巷'],[54,22,'回旅宿'],[64,84,'向城桥'],[35,2.5,'南口'],[60.5,35,'后院'],[36,79,'武家院'],[21,38.5,'南仓']])z+=note(x,n,v)
 // Measure actual widths at sections of road with constant direction.
 for(let [x,n,w] of [[42,26,6],[78,29,2.6]]){
   let a=x-w/2,b=x+w/2
   z+=line([[a,n],[b,n]],ink,2)+line([[a,n-.4],[a,n+.4]],ink,2)+line([[b,n-.4],[b,n+.4]],ink,2)+note(x,n+.7,w+' m',ink,15)
 }
 z+='<path d="M1140 180l-12 45 12 -8 12 8Z" fill="'+ink+'"/>'+text(1140,172,'北',21,ink,'middle',700)+'</g>'
 z+='</g><rect x="80" y="130" width="1100" height="1250" stroke="#556659" stroke-width="2" fill="none"/>'
 if(web)return z+'</svg>'
 for(let i=0;i<=100;i+=10){
   z+=text(66,Y(i)+6,i,17,ink,'end')
   if(i<90)z+=text(X(i),1409,i,17,ink,'middle')
 }
 z+=text(80,1454,'E → 东     N ↑ 北      /      单位 m     ·     格网 5 m     ·     A3 横向原寸 1∶400',20,ink)
 for(let j=0;j<4;j++)z+=box(825+j*62.5,1436,62.5,12,j%2?rule:ink)
 z+=text(820,1468,'0',15)+text(942,1468,'10',15)+text(1068,1468,'20 m',15)
 z+=box(1213,45,2,1400,rule)+text(1250,79,'建筑索引',34,ink,'start',800)+text(2028,78,'30 栋    /    6 型    /    2 处室内',21,red,'end',700)
 const cols=[1260,1322,1460,1514,1635,1704,1777,1850,1930]
 z+=box(1246,111,784,40,ink)
 ;['号','用途','型','面宽 × 进深','东 E','北 N','转角','开放','屋脊高'].forEach((v,j)=>z+=text(cols[j],138,v,17,white,'start',600))
 t.rows.forEach(([k,n,x,y,a,u],i)=>{
   const [_,m,d,h,c]=t.kits[k],Y=151+i*27
   z+=box(1246,Y,784,27,i%2?'#eaece2':'#f3f2ea')+box(1450,Y+1,37,25,c)
   ;[num(i),n,k,(m*1.8).toFixed(1)+' × '+(d*1.8).toFixed(1),x,y,a+'°',u,h.toFixed(1)].forEach((v,j)=>z+=text(cols[j],Y+20,v,17,u==='内'?red:ink,'start',u==='内'||j===2?700:500))
 })
 z+=text(1249,997,'结构复用',24,ink,'start',700)+text(2028,996,'1 开间 1.8 m    /    四边出檐 0.45 m',18,ink,'end')
 Object.entries(t.kits).forEach(([k,[n,m,d,h,c]],i)=>{
   let x=1249+(i%3)*264,y=1016+Math.floor(i/3)*40
   z+=box(x,y,32,30,c)+text(x+16,y+22,k,19,ink,'middle',700)+text(x+42,y+22,n+'   '+m+'×'+d+' 间    '+t.rows.filter(r=>r[0]===k).length+' 栋',17,ink)
 })
 z+=text(1249,1116,'三角指向正面，转角从正南顺时针计。表中 E、N 取墙体中心。虚线框为檐口。',18)
 z+=text(1249,1146,'内  可进一间    /    檐  临街服务    /    棚  开敞停留    /    景  仅外观与院景',18)
 z+=box(1249,1169,781,2,rule)+text(1249,1207,'街道与通行',24,ink,'start',700)+text(2028,1206,'彩线为路线，浅色带为净宽，点线接铺面',17,ink,'end')
 t.paths.forEach(([n,w,v,c,a],i)=>{
   let x=1249+(i%2)*397,y=1225+Math.floor(i/2)*39
   let len=a.slice(1).reduce((b,[e,k],j)=>b+Math.hypot(e-a[j][0],k-a[j][1]),0)
   z+=box(x,y+9,24,6,c)+text(x+34,y+19,n+'  '+len.toFixed(1)+' m    路宽 '+w+'   净宽 '+v,18,c,'start',700)
 })
 z+=box(1249,1313,782,93,'#e8e4d6')+text(1264,1342,'01  旅宿偏院停马，12  布店由青帘入土间。井西卸货，东巷绕回南口。',18,ink,'start',600)+text(1264,1377,'北口只提示前往 81，城桥北段、河桥与对岸寺院首轮只作远景。',18)
 z+=text(1249,1450,'TAIKOU 3D    /    KIYOSU     206–01',18,red,'start',700)+text(2030,1450,'游戏关卡尺寸推演   ·   非遗址测绘',18,ink,'end')
 return z+'</svg>'
}
if(typeof module!=='undefined'){
 const t=require('./layout.js')
 require('node:fs').writeFileSync(require('node:path').join(__dirname,'plan.svg'),sheet(t))
}

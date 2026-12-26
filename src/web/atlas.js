// One GPU mesh at a time. The four palettes for a composition retain the camera.
const looks=['原色','晴蓝','暖霞','薄雾'], lights=[3.38,3.73,3.53,1.42];
// Light direction follows the dominant shadow axis for each layout.
const daylights=[[-50.8,38.1],[-16,27],[-50.8,38.1],[-50.8,38.1],[-50.8,38.1],[-50.8,38.1],[121,27],[-103,27],[121,48],[73,27],[-50.8,38.1],[-150,48],[-150,27],[-16,27],[73,27],[-50.8,38.1],[-50.8,38.1],[-16,27],[20,27],[-50.8,38.1],[73,48],[121,27],[-16,27],[-16,27],[-64,27],[-16,27],[161,48],[-64,48],[73,27],[63,43],[121,48],[121,27],[-150,27],[73,27],[20,27],[-64,48],[-50.8,38.1],[-50.8,38.1],[70,35]];
const airDensity={"1":0.013,"2":0.011,"3":0.014,"4":0.02,"5":0.008,"6":0.011,"7":0.011,"8":0.02,"9":0.011,"10":0.02,"11":0.02,"12":0.022,"13":0.02,"14":0.02,"15":0.02,"16":0.02,"17":0.02,"18":0.02,"19":0.02,"20":0.02,"21":0.02,"22":0.006,"23":0.021,"24":0.021,"25":0.022,"26":0.02,"27":0.022,"28":0.014,"29":0.017,"30":0.008,"31":0.013,"32":0.014,"33":0.008,"34":0.02,"35":0.016,"36":0.019,"37":0.022,"38":0.023,"40":0.013,"41":0.011,"42":0.014,"43":0.017,"44":0.005,"45":0.005,"46":0.008,"47":0.02,"48":0.008,"49":0.017,"50":0.02,"51":0.015,"52":0.017,"53":0.02,"54":0.02,"55":0.02,"56":0.02,"57":0.02,"58":0.02,"59":0.017,"60":0.02,"61":0.006,"62":0.021,"63":0.017,"64":0.022,"65":0.02,"66":0.022,"67":0.011,"68":0.017,"69":0.008,"70":0.013,"71":0.014,"72":0.008,"73":0.02,"74":0.016,"75":0.022,"76":0.022,"77":0.023,"79":0.013,"80":0.008,"81":0.014,"82":0.017,"83":0.008,"84":0.008,"85":0.008,"86":0.02,"87":0.008,"88":0.017,"89":0.02,"90":0.015,"91":0.02,"92":0.02,"93":0.02,"94":0.02,"95":0.02,"96":0.02,"97":0.02,"98":0.02,"99":0.02,"100":0.005,"101":0.021,"102":0.021,"103":0.022,"104":0.02,"105":0.022,"106":0.014,"107":0.013,"108":0.008,"109":0.013,"110":0.011,"111":0.011,"112":0.02,"113":0.016,"114":0.019,"115":0.022,"116":0.023,"118":0.013,"119":0.008,"120":0.011,"121":0.014,"122":0.005,"123":0.008,"124":0.014,"125":0.017,"126":0.008,"127":0.017,"128":0.02,"129":0.015,"130":0.017,"131":0.02,"132":0.02,"133":0.02,"134":0.02,"135":0.02,"136":0.02,"137":0.02,"138":0.017,"139":0.006,"140":0.017,"141":0.021,"142":0.022,"143":0.02,"144":0.022,"145":0.008,"146":0.009,"147":0.005,"148":0.013,"149":0.011,"150":0.005,"151":0.014,"152":0.016,"153":0.016,"154":0.022,"155":0.023};
const seasonalSun={"1":[-40,19],"2":[121,31],"3":[-144,38],"4":[-55,26],"5":[-66,50],"6":[-55,26],"7":[154,38],"8":[28,47],"9":[154,38],"10":[-55,26],"11":[111,39],"12":[-81,19],"13":[-144,38],"14":[68,38],"15":[-55,26],"16":[-62,21],"17":[-32,38],"18":[105,33],"19":[-144,38],"20":[154,38],"21":[121,31],"22":[-55,26],"23":[-144,38],"24":[-73,29],"25":[-143,19],"26":[121,31],"27":[-124,25],"28":[-55,26],"29":[-113,43],"30":[-55,26],"31":[-113,43],"32":[-66,50],"33":[121,31],"34":[-66,50],"35":[-96,56],"36":[-32,38],"37":[-32,38],"38":[122,38],"40":[-38.8,31.2],"41":[130.2,38.2],"42":[-134.8,45.2],"43":[-45.8,33.2],"44":[-134.8,45.2],"45":[-45.8,33.2],"46":[163.2,45.2],"47":[147.2,43.2],"48":[163.2,45.2],"49":[-45.8,33.2],"50":[111,39],"51":[-143,31],"52":[-134.8,45.2],"53":[114.2,40.2],"54":[-45.8,33.2],"55":[-52.8,28.2],"56":[-22.8,45.2],"57":[45.2,55.2],"58":[45.2,55.2],"59":[77.2,45.2],"60":[130.2,38.2],"61":[-45.8,33.2],"62":[-144,38],"63":[-73,29],"64":[-133.8,26.2],"65":[114.2,40.2],"66":[-124,25],"67":[-45.8,33.2],"68":[-103.8,50.2],"69":[-45.8,33.2],"70":[-81,27],"71":[-22.8,45.2],"72":[130.2,38.2],"73":[-45.8,33.2],"74":[-96,56],"75":[-45.8,33.2],"76":[-45.8,33.2],"77":[122,38],"79":[-34.4,25.6],"80":[141.6,34.6],"81":[-156.4,34.6],"82":[-156.4,34.6],"83":[-78.4,46.6],"84":[-67.4,22.6],"85":[-156.4,34.6],"86":[15.6,43.6],"87":[141.6,34.6],"88":[-44.4,34.6],"89":[111,39],"90":[-143,31],"91":[-156.4,34.6],"92":[141.6,34.6],"93":[-44.4,34.6],"94":[27.6,28.6],"95":[-44.4,34.6],"96":[92.6,29.6],"97":[-156.4,34.6],"98":[141.6,34.6],"99":[108.6,27.6],"100":[-156.4,34.6],"101":[-144,38],"102":[-73,29],"103":[-136.4,21.6],"104":[108.6,27.6],"105":[-124,25],"106":[-67.4,22.6],"107":[-125.4,39.6],"108":[108.6,27.6],"109":[-113,43],"110":[-78.4,46.6],"111":[108.6,27.6],"112":[-44.4,34.6],"113":[-96,56],"114":[-44.4,34.6],"115":[-44.4,34.6],"116":[122,38],"118":[-43.1,28.7],"119":[102.9,37.7],"120":[-139.1,42.7],"121":[-139.1,42.7],"122":[-50.1,30.7],"123":[-50.1,30.7],"124":[125.9,35.7],"125":[142.9,40.7],"126":[-139.1,42.7],"127":[-50.1,30.7],"128":[68,38],"129":[-81,19],"130":[-50.1,30.7],"131":[109.9,37.7],"132":[-50.1,30.7],"133":[44.9,36.7],"134":[-27.1,42.7],"135":[158.9,42.7],"136":[-139.1,42.7],"137":[72.9,42.7],"138":[125.9,35.7],"139":[125.9,35.7],"140":[-144,38],"141":[-73,29],"142":[-138.1,23.7],"143":[109.9,37.7],"144":[-124,25],"145":[-50.1,30.7],"146":[-108.1,47.7],"147":[-50.1,30.7],"148":[-113,43],"149":[-61.1,54.7],"150":[-139.1,42.7],"151":[-61.1,54.7],"152":[-96,56],"153":[-50.1,30.7],"154":[-50.1,30.7],"155":[122,38]};
const label=n=>String(n).padStart(3,'0');
const src=(town,look)=>'data:image/webp;base64,'+town.refs[look];
const book=$('book');
let edition=0;
function readHash(){
 const match=location.hash.match(/^#(?:town=)?(\d{1,3})$/);
 return match&&Number(match[1])<156 ? Number(match[1]) : 0;
}
function compare(on){
 if(on){
  stopTest();go(1);
  $('source').src=src(towns[current%39],Math.floor(current/39));
  split();
 }
 $('wipe').hidden=!on;
 $('compare').setAttribute('aria-pressed',String(on));
}
function split(){
 $('wipe').style.setProperty('--split',$('split').value+'%')
}
$('split').oninput=split;
$('compare').onclick=()=>compare($('wipe').hidden);
function makeButton(parent,caption,click){
 const item=document.createElement('button');
 item.textContent=caption;item.onclick=click;$(parent).append(item);return item
}
function select(parent,n){
 [...$(parent).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)))
}
function showCards(){
 const q=$('searchTown').value.trim(), byId=/^\d+$/.test(q);
 $('cards').replaceChildren();
 const group=byId&&+q<156?Math.floor(+q/39):edition;
 select('editions',group);
 towns.forEach((town,i)=>{
  const id=i+39*group;
  if(byId ? id!==+q : !town.title.includes(q))return;
  const card=makeButton('cards','',()=>navigate(id));
  card.setAttribute('aria-pressed',String(id===current));
  const pic=document.createElement('img');pic.alt='';pic.loading='lazy';pic.src=src(town,group);
  const title=document.createElement('span');title.textContent=town.title;
  const code=document.createElement('b');code.textContent=label(id);
  title.prepend(code);card.append(pic,title);
 });
 if(!$('cards').children.length)$('cards').textContent='没有匹配的场景。可输入 0 至 155 的原图编号。';
 $('cards').scrollTop=0;
}
$('shelf').onclick=()=>{
 edition=Math.floor(current/39);$('searchTown').value='';
 showCards();book.showModal();
 $('cards').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
$('closeBook').onclick=()=>book.close();
book.onclick=e=>{if(e.target===book){
 const r=book.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)book.close()
}};
$('searchTown').oninput=showCards;
$('searchTown').onkeydown=e=>{if(e.key==='Enter')$('cards').querySelector('button')?.click()};
looks.forEach((name,i)=>{
 makeButton('looks',name,()=>navigate(current%39+i*39));
 makeButton('editions',name+'  '+label(i*39)+'–'+label(i*39+38),()=>{
  edition=i;$('searchTown').value='';showCards()
 });
});
function flip(step){navigate((current+step+156)%156)}
$('prev').onclick=()=>flip(-1);$('next').onclick=()=>flip(1);
function navigate(id){
 if(book.open)book.close();
 if(location.hash==='#town='+id)enter(id).catch(err);
 else location.hash='town='+id
}
window.addEventListener('hashchange',()=>enter(readHash()).catch(err));
async function enter(id){
 const token=++ticket, look=Math.floor(id/39), num=id%39, town=towns[num];
 const reload=current%39!==num, wasComparing=!$('wipe').hidden;
 compare(false);stopTest();if(current>=0)rotate(false);
 $('loading').hidden=false;write('loading','搭建中 · '+town.title);
 if(reload && !await upload(town,token))return;
 if(token!==ticket)return;
 current=id;
 cameras=town.cameras||baseCameras;
 if(reload){nav();go(1)}
 if(wasComparing&&!reload)compare(true);
 select('looks',look);
 write('code','TOWN  '+label(id)+'   /   城镇图录');
 write('sceneName',town.title);
 write('mem',(gpuBytes/1048576).toFixed(1)+' MiB');
 write('score','');
 document.title=town.title+' · '+label(id)+' / Taikou 3D';
 const ratio=town.colors[look].map((c,i)=>clamp(c/town.colors[0][i],.74,1.26));
 const tint=[[1,1,1],[.97,.99,1.038],[1.045,1.014,.944],[.99,1,1.024]][look];
 const gain=ratio.map((v,j)=>tint[j]*(.53+.47*v)*(num===0?1:1.02));
 gl.useProgram(stage);
 gl.uniform1i(loc('secondary'),num!==0);
 gl.uniform3fv(loc('shoalScatter'),num===22?[[.005,.146,.131],[.002,.057,.196],[.026,.091,.077],[.006,.066,.069]][look]:[0,0,0]);
 gl.uniform3fv(loc('waterScatter'),num===22?[[.004,.211,.486],[.002,.071,.552],[.055,.134,.244],[.055,.143,.236]][look]:num===24?[[.009,.159,.266],[.005,.038,.227],[.033,.164,.213],[.078,.126,.159]][look]:num===2?[.049,.345,.213]:num===0?[.02,.218,.253]:[.019,.197,.307]);
 gl.uniform1f(loc('skyFill'),num===1?[.904,.91,.95,.98][look]:1);
 gl.uniform3fv(loc('tintByMaterial[0]'),town.tints[look].map(v=>1+v*.01));
 gl.uniform1f(loc('air'),airDensity[id]??(num===0?.00155:num===1?.0068:[4,5,6,7,10,13,24,28,32,33,34,38].includes(num)?.012:.009)*(look===3?1.38:1));
 gl.uniform3fv(loc('grade'),gain);
 gl.uniform1f(loc('haze'),num===0&&look===0?0:look===3?.5:.18);
 gl.uniform1f(loc('desat'),[0,.014,.035,.34][look]);
 const [azimuth,elevation]=daylights[num];
 const [az,el]=seasonalSun[id]||[num===0?[-50.8,27,-64,-24][look]:azimuth+[0,9.2,-12.4,4.9][look],
                                  num===0?[38.1,50.2,27.8,43][look]:elevation+[0,7.2,-3.4,4.7][look]];
 $('az').value=az;
 $('el').value=el;
 $('power').value=lights[look]*(num===38?1.38:num===14?1.24:num===29?1.29:1);
 updateLight(look===0&&az===-50.8?'am':'');
 draw();
 if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL 绘制异常 · '+id);
 $('loading').hidden=true;document.body.dataset.town=String(id);
}
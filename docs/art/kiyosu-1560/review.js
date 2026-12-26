const $=s=>document.querySelector(s);
function selectButtons(selector,active){
  document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(active(b))));
}
const views={
 street:['从町南入口走向青帘店','清洲町　206　／　由南望北。先沿青帘找到布店。井左通河仓，井右通城前。人马在井边错开。'],
 gate:['城堀南端看门番拦马','清洲城　81　／　直接到桥南，不必先穿过商街。抬头能辨认町里看过的同一棵松。过桥后在门下受检。'],
 bird:['清洲鸟瞰，北城南町','全景　／　左边是五条川，右边是里巷。北边的低矮馆舍和南边的街市共用一条天际线，各有自己的入口。']
};
function angle(v){
 $('#scene').src=$('#full').href=v+'.png';
 $('#scene').alt=views[v][0];$('#desc').textContent=views[v][1];
 selectButtons('#angles button',b=>b.dataset.v===v);
}
document.querySelectorAll('#angles button').forEach(b=>b.onclick=()=>angle(b.dataset.v));
angle('street');
const stops=[
[394,652,'町南口','从旅宿前进町','旅宿与马厩同院分门。客人走檐下，卸鞍的人从左边牵马绕进后院。门侧一张长凳，地上有草料与踩散的泥。','灯放在退进去的门洞里。骑马抵达先在外侧停靠，镜头能看到街口。'],
[357,449,'柳井','挑担人和旅客在这里分路','把井放到路心偏西，井棚只遮辘轳，不遮住通河的缺口。取水人站井西，牵马人走井东。挑担人靠柳树歇脚，给玩家留出望向城门的视线。','挂帘与水光在画面两侧，城门在中远处。转身能从马厩斜檐认出归路。'],
[444,510,'布店','掀帘以后还有一层院子','短布帘分片，让人看见簟席上的样布。过一块沟板，踩进土间。掌柜留在高台上，学徒从侧面抱布经过，后院门只开一线。','首版只开这间店。收货时把布卷挪进檐下，保留柜台前问话的位置。'],
[173,436,'河仓','从水上到米铺的短路','河岸设高低两道踏步，短桩系小舟。前棚秤米，后仓垫木防潮。脚夫从船边上坡，到棚下卸俵，沿米铺后门空手回船。','北边木桥通寺院。河边能看货运，暂不增加航线、换船点或港町功能。'],
[608,445,'里巷','离开热闹街面的一小圈','从布店北侧绕到晒架和菜圃，先见柴垛再见炉火。铁匠铺门口放矮砧、炭筐与水桶，火口避开草顶。竹篱后是住家，尽头留回头路。','窄处留天光和半截井柳。转身不要让近檐吞掉镜头，禁止把民宅后院做成进入城内的捷径。'],
[440,354,'街尽头','让屋面先停下来','最后一处店铺过后，换成武家长墙、少量马粪、拴马横木和一条横过道路的浅沟。玩家走到分岔才看全桥面。','这里提示前往清洲城。取消仍在町内，继续使用已有旅行规则。它没有第三个据点编号。'],
[466,229,'城桥','守卫决定谁可以过门','从大地图选城，直接落在桥南候检处。守卫留在门洞旁，传令人靠边，先留一条能原路退出的路。沟水里只落松影，不堆观赏石。','到达城与获准进门分开。若门禁拒绝，留在门外，允许返回大地图或沿原路去町。'],
[465,143,'主院','从门缝看到主屋','门后把地面放空。左侧为候见廊，右侧为值房与侧门。绕开院心再登木阶。主屋内先做一间接见处，用高差、席位和庭光分主客。','首版桥头至主屋约 45–60 米，绕行另计。拍反向镜头，透过门洞仍能认出町的低屋檐。']
];
function btn(parent,text,action,cls=''){
 const b=document.createElement('button');b.textContent=text;b.onclick=action;b.className=cls;$(parent).append(b);return b;
}
function stopAt(i){
 const p=stops[i];
 $('#focus').innerHTML='<span class="tag">0'+(i+1)+'　／　'+p[2]+'</span><h3>'+p[3]+'</h3><p>'+p[4]+'</p><p><b>试走时看什么　</b>'+p[5]+'</p>';
 selectButtons('#map button,#stops button',b=>+b.dataset.id===i);
}
stops.forEach(([x,y,n],i)=>{
 const b=btn('#map',i+1,()=>stopAt(i),'pin'+(i>4?' r':''));
 b.setAttribute('aria-label',n);b.title=n;b.dataset.id=i;
 b.style.setProperty('--x',x/7.6+'%');b.style.setProperty('--y',y/7+'%');
 btn('#stops',(i+1)+' '+n,()=>stopAt(i),i>4?'r':'').dataset.id=i;
});
stopAt(1);
const byId=new Map(sites.map(x=>[x[0],x]));
const town=n=>n>180;
const presets=[206,81,82,205,78,83,207,213];
const comments={
 206:'清洲町是四城来客共用的市集。清洲城只占其中一条路。对南来的客人，先露青帘与柳井。',
 81:'清洲城独立受命、进出和扩建。向南通町，向小牧山或那古野出发不必先到町里。',
 82:'鸣海一端接清洲町，一端接冈崎町。让玩家顺路选市场，城门外只做小规模聚落。',
 205:'从町向东见冈崎城。保留本地辨识物，与清洲共用店铺木构。',
 78:'西向冈崎町，门桥和市街对望。不能套用清洲城的南向大门。',
 83:'没有直达町的边。能从清洲城一侧过来，可把山道与门前补给棚作为第一眼。',
 207:'井之口町与稻叶山城异名。应另查山城、山麓与街区的实际关系，不能只按最近道路指定配对。',
 213:'京町与四座城直连。按都市自身分区，避免把市街全部挂靠到最近的一座城。'
};
const options=$('#choose');
for(const [id,name,province] of sites)options.add(new Option(id+'　'+name+' · '+province,id));
options.onchange=()=>show(+options.value);
presets.forEach(id=>btn('#quick',byId.get(id)[1],()=>show(id),town(id)?'':'r').dataset.id=id);
function show(id){
 options.value=id;
 const [,name,province,size]=byId.get(id);
 const near=roads.filter(([a,b])=>a===id||b===id).map(([a,b,w])=>[a===id?b:a,w]).sort((a,b)=>a[1]-b[1]);
 $('#here').innerHTML='<span class="tag">'+province+'　／　'+(town(id)?'町':'城')+' '+id+'</span><h3 class="'+(town(id)?'blue':'red')+'">'+name+'</h3><small>初始规模 '+size+'　·　直连 '+near.filter(([n])=>!town(n)).length+' 城、'+near.filter(([n])=>town(n)).length+' 町</small>';
 $('#adj').replaceChildren();
 for(const [n,w] of near){
  const b=btn('#adj',byId.get(n)[1],()=>show(n),town(n)?'blue':'red');
  const s=document.createElement('small');s.textContent='权重 '+w+'　›';b.append(s);
 }
 if(!near.length)$('#adj').textContent='无本图范围内的直连边';
 $('#advice').textContent=comments[id]||'路网提供旅行关系。是否共享街景，需要再核对年代、地形和地标视线。';
 selectButtons('#quick button',b=>+b.dataset.id===id);
}
show(206);

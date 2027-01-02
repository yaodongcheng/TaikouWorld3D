import {buildOwari1560} from '../sim/chronicle/scenarios.mjs'

// Cast and staging are episode data. The same named people keep their campaign IDs.
export const cast={
  retainer:['hideyoshi','木下藤吉郎','足轻组头','hero',-.44,9.45,'候命',[[0,10],[-3.7,3]]],
  lord:['nobunaga','织田信长','大名','oda',0,33.55,'在殿内处理政务',[[0,33.55]]],
  friend:['maeda_toshiie','前田利家','家臣','maeda_toshiie',-1.85,32,'在门前迎候',[[1.5,14],[1.5,19]]],
  guard:['mori_shinsuke','毛利新介','近侍','foot',-1.72,16,'巡视城门',[[-1.72,16],[-1.72,22]]],
  courier:['shinobi','忍者','使者','0840',.52,14,'回城复命',[[2.4,25]]],
  elder:['shibata','柴田胜家','家老','shibata',1.8,15,'入城办事',[[3.5,24]]],
  rival:['sassa','佐佐成政','家臣','0810',1.8,16,'跟随胜家',[[3.6,22]]],
  neighbor:['nene','宁宁','町人','0868',1.2,4,'返回町内',[[2.3,1]]],
  spouse:['kicho','归蝶','正室','kicho',1.2,33.2,'在御殿内候归',[[1.2,33.2]]],
  envoy:['narumi','冈部元信','城代','0808',0,0,'守卫鸣海城',[]],
  merchant:['rice_merchant','米屋老板','町人','0806',4.08,-22.3,'在米屋照料生意',[[4.08,-22.3]]]
}
export function sunriseDate(seconds){
  const days=Math.floor(seconds/86400)
  if(!days)return '二月三十'
  const digits='〇一二三四五六七八九',n=(days-1)%30+1
  const label=n<10?'初'+digits[n]:n===10?'初十':(n>=20?digits[Math.floor(n/10)]:'')+'十'+(digits[n%10]==='〇'?'':digits[n%10])
  return digits[3+Math.floor((days-1)/30)]+'月'+label
}
export function sunrise(map,script={}){
  const sc=buildOwari1560({...map,sites:{}})
  // Mobilisation is relative to the actual departure, never to the February calendar.
  // Offsets are playable scenario estimates, not dates or outcomes from a replay.
  sc.operation={
    hostile:sc.hostile,autonomy:['ieyasu','yoshimoto','rear','maru'],
    objectives:{
      ieyasu:sc.objectives.ieyasu,
      yoshimoto:{...sc.objectives.yoshimoto,after:1200},
      rear:{unit:'rear',goal:'atsuta',legs:[['reinforce','town','atsuta','追上本队，在热田会合']]},
    },
    // The flank's agreed rendezvous and reserve courier road. No tracking
    // a moving commander. The historical homeward destination is optional.
    detachments:{matsu:{post:'maru',via:'look',refuge:'oka',
      succession:{house:'matsudaira',name:'松平家',halt:'大树寺',scoutSeconds:900}}},
    alerts:{maru:{post:'atsuta',unit:'maru',to:'nobunaga',topic:'owari_alarm',rule:'reportMaru'}},
    weather:[{from:9000,to:15300,kind:'rain',label:'骤雨'}]
  }
  Object.assign(sc,{id:'sunrise',title:'日轮之章',version:'sunrise-1',dateLabel:'永禄三年 二月三十日',
    quietCalendar:true,muster:false,objectives:{},opportunities:[{id:'spring-council',title:'清洲评定',window:[86400,5*86400],
      requires:[{type:'personAt',person:cast.lord[0],site:'kiy'}]}],standing:[],autonomy:[],weather:[],hostile:[],initialFacts:{},endAt:null})
  for(const unit of Object.values(sc.units)){unit.goal=unit.home;unit.prep=0}
  sc.addedResidents=[cast.merchant[0],cast.spouse[0]]
  sc.people[cast.envoy[0]].name=cast.envoy[1]
  const local={}
  let next=3
  for(const [role,[id,name,rank,model,x,y,work,stations]] of Object.entries(cast)){
    if(role==='neighbor'||role==='merchant'||role==='spouse'){
      sc.people[id]={name,role:'civilian',side:null,unit:null,authority:[]}
    }else if(!sc.people[id]){
      const unit=sc.units.oda,old=unit.members[next]
      sc.people[id]={...sc.people[old],name,role}
      delete sc.people[old]
      unit.members[next++]=id
    }
    const p=sc.people[id]
    if(role==='friend'){
      p.role='retainer'
      const rear=sc.units[p.unit],i=rear.members.indexOf(id),other=sc.units.oda.members[next]
      rear.members[i]=other;sc.people[other].unit=rear.id
      sc.units.oda.members[next++]=id;p.unit='oda'
    }
    local[id]={id,role,name,rank,model,x,y,heading:role==='retainer'?Math.PI:0,
      duty:{work,stations,interval:24},nextStop:20,station:0,onStage:role!=='guard',
      outside:role==='spouse'||role==='envoy',audience:p.side==='oda'&&!['lord','courier'].includes(role),
      facts:[],relations:{},money:role==='retainer'?20:null}
  }
  local[cast.spouse[0]].relations[cast.lord[0]]='夫君'
  local[cast.lord[0]].relations[cast.spouse[0]]='正室'
  // Scenario assignments. Retain the existing arms and people, not the
  // illustrative quantities or equipment from the muster paper.
  const line=(chief,second)=>[['spear',chief],['spear',second],['bow'],['horse'],['gun']]
  // This local camp has a rear opening opposite the approach road.
  sc.sites.pass.headquarters={unit:'ima',x:0,z:-23,rear:-26.5,width:3.6}
  // DX-play-02 078–080. The battlefield decides whether the blade can be recovered.
  sc.sites.pass.headquarters.heirloom={holder:'yoshimoto',item:'宗三左文字'}
  sc.sites.pass.headquarters.petition={unit:'narumi',envoy:cast.envoy[0],site:'narumi',exit:'kutsu',
    hostUnit:sc.people[cast.lord[0]].unit,herald:cast.guard[0],audienceDay:86400}
  sc.companyPlans={oda:line(sc.units.oda.leader,cast.retainer[0]),ima:line(sc.units.ima.leader)}
  const lines=openingLines.map(([role,text,tag,frame])=>[role,script[frame]??text,tag,frame])
  return {sc,local,lines,script}
}

// A line describes testimony or a private thought. Authority and knowledge are applied on receipt.
export const openingLines=[
  ['courier','木下大人，主公传您到殿上去！','召见'],
  ['retainer','咦，主公找我……？这就去！'],
  ['lord','猴子，你来啦？'],
  ['lord','从今日起，你就以足轻组头的身份替我办事。','任命'],
  ['lord','利家，评定的规矩，你就替这猴子讲讲吧。','评定义务'],
  ['friend','藤吉郎！听说主公正式任你做组头了，恭喜啊！','道贺'],
  ['','我生在尾张农家，和继父处不来，才离家闯荡。总算走到了今天。'],
  ['friend','做了组头，就得和大家一样进城参加评定。'],
  ['friend','评定的规矩，你都知道么？','评定问答'],
  ['retainer','还真说不上来。你给我讲讲吧。','详解'],
  ['friend','家里的大事，定方针、分派主命、任免人事，都要在评定上议。','详解'],
  ['friend','逢单月，初一开评定，最迟初五得进城来。','详解'],
  ['friend','从足轻组头往上，谁也不能无故缺席。','详解'],
  ['friend','误了日子，主公那顿臭骂可少不了。','详解'],
  ['friend','你也能赶在评定之前，向主公提提意见。','详解'],
  ['friend','方针一变，主命也跟着变。你有什么拿手的，何不趁那时说说？','详解'],
  ['friend','至于听不听你的嘛，就看主公的了。','详解'],
  ['friend','领了差事，须在下回评定之前办完，亲自回来复命。','详解'],
  ['friend','那交了差，余下的日子怎么安排，你知道吗？','余暇问答'],
  ['friend','复命后可以自己安排。记得下回按期来就是了。','余暇说明'],
  ['friend','嗬，我倒小瞧你了！这下可没什么好教你的啦。','日程'],
  ['elder','利家，你怎么还在这里同打杂的闲聊？','相遇'],
  ['friend','柴田大人，他已经是足轻组头了。'],
  ['friend','这是主公刚下的任命。'],
  ['rival','就凭这小子的出身，也能和咱们平起平坐？','质疑'],
  ['rival','主公究竟看中了他哪一点？'],
  ['elder','成政，够了。主公的决定，岂容你在这里议论。走吧。'],
  ['retainer','……出身这道坎，果然没那么好过。'],
  ['friend','别把成政的话放在心上。拿出一件功劳给他们看。'],
  ['friend','明天的评定可别迟了。'],
  ['friend','我还有事，先走一步。'],
  ['neighbor','藤吉郎！总算赶上你了。'],
  ['neighbor','听说你当上组头了，我特意来道贺。'],
  ['','要是能立下功劳，往后才好开口提亲……'],
  ['','可现在的我，配得上宁宁吗？'],
  ['neighbor','怎么忽然不说话了？你在想什么呀？'],
  ['','得先做出点成绩来。'],
  ['retainer','这是个秘密。多谢你特意跑来，回头见！'],
  ['','我要立下功劳，娶宁宁为妻。总有一天，还要做一城之主。','立志']
].map(([role,text,tag],i)=>[role,text,tag,i===19?null:i===38?48:i<19?i+10:i+9])

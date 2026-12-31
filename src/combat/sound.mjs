// Local preview audio shared by sparring and field combat. Spatialisation and variant rotation
// are handled by Astra. A contact owns one impact, independent of the swing count.
const swingFamily={katana:'KATANA',dual:'KATANA',kama:'KAMA',yari:'SPEAR',axe:'AXE',odachi:'TACHI',tonfa:'TONFA'}
export function impactCue(hit){
  if(hit.weapon==='kama')return hit.secondary||hit.chainJoint?'weight':'kama'
  if(hit.weapon==='tonfa')return 'tonfa'
  if(hit.weapon==='axe')return hit.secondary?'weight':'axe'
  return hit.thrust?'pierce':'cut'
}

export function dojoSound(tracks,play){
  let lastVoice=-Infinity
  const feet=new WeakMap()
  function feedback(event,a,value,at,age){
    const hard=value===true||value?.heavy
    const send=(cue,volume,priority,group,pitch=1,limit=3)=>play(cue,{position:at,volume,priority,group,pitch,limit,variation:.019})
    if(event==='swing'){
      const family=swingFamily[a.kit?.key]??'KATANA'
      const cue=value?.cue??(a.action?.name==='strong'&&!a.kit?'KATANA_STAB':family+(hard?'_L':'_S'))
      const accent=cue==='spin'||cue==='iai'
      const dense=a.action?.sounds?.length>2
      send(cue,(accent?.22:hard?.45:.36)*(dense?.6:1),1,'swing',hard?.97:1,4)
    }else if((event==='hit'||event==='hurt')&&value?.point){
      send(impactCue(value),hard?.84:.74,2,'contact',hard?.94:1)
      if(event==='hurt'&&a.hp>0&&age-lastVoice>=42){
        lastVoice=age
        send('hurt',.38,1,'reaction',1,1)
      }
    }else if(event==='block'){
      const chain=a.kit?.key==='kama'||value?.weapon==='kama'
      send(chain?'chain':hard?'brace':'guard',hard?.78:.67,3,'contact')
    }else if(event==='guardBreak'){
      lastVoice=age
      send('break',.54,2,'reaction',a.team?.9:1,1)
    }else if(event==='roll')send('roll',.36,0,'cloth')
    else return false
    return true
  }

  // Sample only simulation ticks. A wrap crosses the tail, then frame zero.
  // A new animation may start mid-cycle for leg matching. Never replay its prefix.
  function step(a,age){
    // Departing from camp resets combat age and teleports the player.
    const prior=feet.get(a)
    const foot=prior&&age>=prior.age?prior:{x:a.x,z:a.z,distance:0,last:-100}
    feet.set(a,foot)
    const travel=Math.hypot(a.x-foot.x,a.z-foot.z)
    const previous=foot.gait,g=a.gait
    const landed=foot.air&&!a.lift
    Object.assign(foot,{age,x:a.x,z:a.z,gait:g,air:!!a.lift})
    const moving=g?g.moving&&g.kind!=='turn':['walk','run','sprint','left','right','back'].includes(a.clip)
    const position=[a.x,-a.z,.07]
    if(landed&&a.hp){
      foot.last=age
      play('land',{position,volume:.38,priority:1,group:'step',limit:3})
    }
    if(!moving||!a.hp||a.action||a.lift||travel<.002||travel>.2){
      foot.distance=0
      return
    }
    const track=g&&tracks[g.motion.row[2]+'/'+g.motion.id]
    let cue
    if(track){
      const start=previous?.motion===g.motion?previous.frame:g.frame-.01
      cue=track.find(([f])=>start>g.frame?f>start||f<=g.frame:f>start&&f<=g.frame)?.[1]
    }else{
      // The partner has no native stride clock. Measure actual ground travel.
      const run=a.clip==='run'||a.clip==='sprint'
      foot.distance+=travel
      if(foot.distance>=(run?1.02:.76)){
        foot.distance=0;foot.left=!foot.left
        cue=(run?'RUN_':'WALK_')+(foot.left?'L':'R')
      }
    }
    if(!cue||age-foot.last<7)return
    foot.last=age
    play(cue,{position,volume:(cue.startsWith('WALK')?.18:g?.kind==='sprint'?.34:.26)*(a.team?.72:1),
      priority:0,group:'step',variation:.025,limit:3})
  }
  return {feedback,step}
}

export function registerCues(ac,mixer,bank,prefix='',include=()=>true){
  for(const [key,list] of Object.entries(bank)){
    if(!include(key))continue
    mixer.register(prefix+key,list.map(data=>{
      const rate=data.rate??32000
      data=data.pcm??data
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
      const pcm=new Int16Array(bytes.buffer),b=ac.createBuffer(1,pcm.length,rate),out=b.getChannelData(0)
      for(let i=0;i<pcm.length;i++)out[i]=pcm[i]/32768
      return b
    }))
  }
}

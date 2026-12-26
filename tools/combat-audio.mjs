// Local research inputs only. Both preview builders must check the same manifest.
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const read=p=>readFileSync(p,'utf8')
export function dojoBank(castData){
  const bank={}
  loadBank('../emberfall/local-audio/',{parry:1,fall:2,charge:2,chips:2})
  loadBank('dojo-local/',{swing:3,cut:3,pierce:2,guard:3})
  const dir='dojo-local/nioh/'
  if(existsSync(dir)){
    const {samples,tracks,catalogSHA256}=JSON.parse(read(dir+'manifest.json'))
    assert.equal(createHash('sha256').update(readFileSync('dojo-local/arsenal/catalog.json')).digest('hex'),
      catalogSHA256,'Rebuild with python -B prepare-sound.py')
    const pairs=['KATANA_S','KATANA_L','SPEAR_S','SPEAR_L','AXE_S','AXE_L','KAMA_S','KAMA_L',
      'WEIGHT_S','WEIGHT_M','WEIGHT_L','TACHI_S','TACHI_L','TONFA_S','TONFA_L',
      'KATANA_STAB','TACHI_STAB','TONFA_STAB','spin','pierce','axe','kama','weight','tonfa',
      'brace','chain','roll','break','WALK_L','WALK_R','RUN_L','RUN_R']
    const groups={...Object.fromEntries(pairs.map(c=>[c,2])),iai:1,land:1,hurt:3,cut:3,guard:3}
    assert.equal(samples.length,Object.values(groups).reduce((a,b)=>a+b))
    loadBank(dir,groups,'nioh/')
    for(const seq of Object.values(tracks)){
      assert.ok(seq.length)
      for(const [frame,cue] of seq)assert.ok(Number.isInteger(frame)&&frame>=0&&Object.hasOwn(groups,cue),cue)
    }
    castData.dojoTracks=tracks
    console.error('Dojo local audio:',samples.length,'clips,',Object.keys(tracks).length,'timelines')
  }else console.error('Dojo uses classic audio. Run python -B prepare-sound.py for the local Nioh set.')
  return bank
  function loadBank(dir,groups,prefix=''){
    const manifest=dir+'manifest.json'
    if(!existsSync(manifest))throw Error('Missing '+manifest+' — see labs/elements/README.md')
    const {samples}=JSON.parse(read(manifest))
    for(const [cue,count] of Object.entries(groups)){
      for(let i=0;i<count;i++){
        const file=cue+'-'+i+'.wav'
        const sample=samples.find(s=>s.cue===cue&&s.file===file)
        assert.ok(sample,'Missing local cue: '+file)
        const wav=readFileSync(dir+file)
        assert.equal(createHash('sha256').update(wav).digest('hex'),sample.processedSHA256,file)
        // prepare_audio.py writes a 44-byte PCM header. Refuse other layouts.
        assert.equal(wav.toString('ascii',0,4),'RIFF',file)
        assert.equal(wav.toString('ascii',8,16),'WAVEfmt ',file)
        assert.deepEqual([wav.readUInt32LE(16),wav.readUInt16LE(20),wav.readUInt16LE(22),
          wav.readUInt32LE(24),wav.readUInt16LE(34)],[16,1,1,32000,16],file)
        assert.equal(wav.toString('ascii',36,40),'data',file)
        assert.equal(wav.readUInt32LE(40),wav.length-44,file)
        assert.ok(wav.length>44&&wav.length%2===0,file)
        // Reserve the longer, distinct guard sample for a timed deflection.
        const key=prefix+(cue==='parry'?'deflect':cue)
        bank[key]??=[]
        bank[key].push(wav.toString('base64',44))
      }
    }
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const cast={},all=dojoBank(cast)
  assert.ok(cast.dojoTracks,'Missing field sound tracks')
  const branches=JSON.parse(read('dojo-local/arsenal/catalog.json')).matrix[3664]
  const ids=new Set([...Object.values(branches).flat(2),5003,...[2000,3000,4000].flatMap(n=>[20,24,26,28,30,31,32,33].map(i=>n+i)),1020])
  const tracks=Object.fromEntries(Object.entries(cast.dojoTracks).filter(([id])=>id.startsWith('3664/')&&ids.has(+id.split('/')[1])))
  const keys=new Set(['KATANA_S','KATANA_L','KATANA_STAB','iai','guard','brace','hurt','break','cut','pierce','roll','land','WALK_L','WALK_R','RUN_L','RUN_R'])
  for(const track of Object.values(tracks))for(const [,cue] of track)keys.add(cue)
  const cues=Object.fromEntries([...keys].map(key=>[key,all['nioh/'+key]]))
  for(const name of ['deflect','fall'])cues[name]=all[name]
  for(const [key,list] of Object.entries(cues))assert.ok(list?.length,key)
  process.stdout.write(JSON.stringify({tracks,cues}))
}

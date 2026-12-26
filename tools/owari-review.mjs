// Local review artifacts only. Import individual snapshots from the in-game inspector.
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import survey from '../tests/world-grid.cjs'
import {opening,route,links,day,names} from '../src/web/sim/scenario.mjs'
import {world} from '../src/web/sim/world.mjs'

const folder=resolve(import.meta.dirname,'../docs/.local/owari')
mkdirSync(folder,{recursive:true})
const map=opening(survey.grid,survey.roster,survey.hash)
const write=(file,text)=>writeFileSync(join(folder,file),text)
const roads=[]
for(const [a,b] of links)for(const [from,to] of [[a,b],[b,a]]){
  const start=map.sites[from]
  const {legs,time,status}=route(map,start,[to])
  if(status!=='found')throw Error(from+' → '+to+' '+status)
  roads.push({from:names[from],to:names[to],single:route(map,start,[to],true).time,
    fresh:time,fatigued:route(map,start,[to],false,100).time,legs})
}
write('routes.json',JSON.stringify(roads,null,2))
for(const [key,settings] of Object.entries({A:{},B:{delay:6000},C:{scoutAt:13800},D:{},neutral:{preference:false}})){
  const g=world(map,settings)
  if(key==='A'){
    for(const [at,tag] of [[3600,'南线交锋'],[18000,'召回在途']]){
      g.advance(at-g.time)
      const text=g.save()
      if(world(map,{},text).save()!==text)throw Error('快照恢复差异')
      write(tag+'.json',text)
    }
  }else if(key==='D'){
    g.advance(day,{stop:'机会成立'})
    for(const [action,target] of [['接管','oda'],['行军','town'],['接管',null]]){
      const result=g.act(action,target,true)
      if(!result.ok)throw Error(result.error)
    }
  }
  g.advance(day-g.time)
  const text=g.save()
  write(key+'.json',text)
  console.log(key,g.time,Buffer.byteLength(text),'bytes')
}
// Reproduce the playable relief decision with ordinary requests. Stop on
// actual contact so a route or force change cannot synthesize this result.
const play=world(map)
play.advance(day,{stop:'机会成立'})
for(const [action,target] of [['接管','oda'],['组建',{unit:'zen',goal:'pass'}],['先行']]){
  const result=play.act(action,target)
  if(!result.ok)throw Error(result.error)
}
const leader=()=>play.view().units.find(u=>u.id==='oda')
while(!leader().front&&play.time<day){
  play.pause('decision',false)
  play.advance(day-play.time)
}
if(leader().front?.active!==0||!leader().front.allies.includes('zen'))throw Error('未形成后阵接替机会')
play.pause('manual',true)
const decision=play.save()
if(world(map,{},decision).save()!==decision)throw Error('接替快照恢复差异')
write('信长后阵.json',decision)
console.log(folder)

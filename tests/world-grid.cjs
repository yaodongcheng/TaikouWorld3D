const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const {travelRoutes}=require('../src/web/world/travel.js')
const mapSites=require('../src/web/world/settlements.js')
const roster=mapSites(require('../assets/world/world.json').places,require('../assets/world/settlements-1560.json'))
const load=file=>gunzipSync(readFileSync(__dirname+'/../assets/world/'+file+'.gz'))
const surface=load('surface/far').subarray(3960*2520*3)
for(let i=3;i<surface.length;i++)if(i%(3960*3)>=3)surface[i]+=surface[i-3]
const roads=load('fields').subarray(2200*1400*6)
for(let i=0;i<roads.length;i+=3){
  roads[i+2]=roads[i]&2
  roads[i]&=1
}
const strokes=load('main-roads')
const main=strokes.subarray(64,64+3960*2520)
const grid=travelRoutes(surface,roads,roster,main)
const fingerprint=require('node:crypto').createHash('sha256').update(strokes)
for(const file of ['world.json','settlements-1560.json','surface/manifest.json'])
  fingerprint.update(readFileSync(__dirname+'/../assets/world/'+file))
module.exports={grid,roster,surface,roads,main,strokes,hash:fingerprint.digest('hex')}

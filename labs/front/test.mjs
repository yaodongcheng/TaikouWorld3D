import {createHash} from 'node:crypto'
import * as T from 'three'
import * as animation from '@astra/engine/animation'
import * as input from '@astra/engine/input'
import {createSweep} from '@astra/engine/geometry'
import {turnTowards} from '@astra/engine/motion'
import {createEventTrace} from '@astra/engine/simulation'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>readFileSync(f,'utf8')
const D=JSON.parse(read('assets.json'))
for(const [k,c] of Object.entries(JSON.parse(read('moves.json'))))Object.assign(D.clips[k],c)
const a=read('actors.js')
const source=`
const V=T.Vector3,M=T.Matrix4,pi=Math.PI
const dec=s=>new Float32Array(Uint8Array.from(Buffer.from(s,'base64')).buffer)
const stage=0;function effect(){} function movementSound(){}
`+a.slice(a.indexOf('const clips='),a.indexOf('const vertexShader'))+['rules','combat','controls','camera'].map(p=>read(p+'.js')).join('\n')+read('checks.js')
const apis={createHash,...animation,...input,createSweep,turnTowards,createEventTrace}
new Function('D','T','assert',...Object.keys(apis),source)(D,T,assert,...Object.values(apis))

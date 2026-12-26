// Build / Node tests only. The offline HTML receives just the locked content.
import {library,libraryRoot} from '@astra/resource-kit'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../../',import.meta.url))
const lock=JSON.parse(readFileSync(new URL('../../../architecture.lock.json',import.meta.url)))
const project=JSON.parse(readFileSync(new URL('../../../package-lock.json',import.meta.url)))
const engine=project.packages['node_modules/@astra/engine'].version
const lib=library(libraryRoot(root))
const load=id=>JSON.parse(lib.get(lock,id))
const id='architecture/jp-sengoku/machiya'
const pin=lock.resources.find(r=>r.id===id)
export const kit={engine,...load(id),materials:load('materials/jp-sengoku/finishes'),version:pin.version,hash:pin.sha256}
